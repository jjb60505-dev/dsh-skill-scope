## 0.6.0

修两个会让人不再相信面板结论的缺口，顺便补几处低成本体验。列表仍然按磁盘规则解析（
`parsedBy` 恒为 `"disk"`），但现在会顺手对一次宿主技能注册表，把差异摊开写清楚；
面板不再假装自己会自动跟随外部改动。

宿主（`lib/index.js`）：

- 新增 `registryAudit(ctx, data)`：从 `ctx.get('skills')` 拿注册表（拿不到退回 `ctx.skills`），
  调一次 `snapshot()`，返回 `{ available, complete, count, onlyInRegistry, onlyOnDisk }`，两个数组都排过序。
- 注册表不存在 → `{ available: false }`；`snapshot()` 抛错 → `{ available: true, complete: false, error }`，
  两种情况都不影响 GET 的状态码和列表内容——审计是旁证，不是前置条件。
- `report()` 多一个 `registry` 字段；`describe()` 多一个 `parsedBy: 'disk'`。

界面（`lib/client.js`）：

- 标题栏最左新增 **刷新**（`refresh()`）：重读磁盘、保留搜索框内容，成功后提示「已读取 N 个技能」。
  面板本来只在自身写操作后重绘，外部改动看不见——现在至少有一处显式入口。
- 搜索口径从「名字 / 说明 / 何时使用」扩到正文前 20000 字符，placeholder 同步改写。
- 卡片可键盘聚焦：`tabIndex = 0`，`Enter` / `Space` 展开收起正文，`ContextMenu` 或 `Shift+F10` 开 ⋯ 菜单，
  配 `.card:focus-visible` 描边；卡片内的按钮事件不再冒泡到卡片。
- 菜单新增 **复制文件路径**（`copyPath()`）：有 `navigator.clipboard` 就写剪贴板，失败或没有就把路径直接显示在提示条里。
- 注册表差异做成灰色 chip「注册表另含 N」（只算 `onlyInRegistry`，tooltip 列名字），footer 改成
  「解析来源：磁盘规则 · 宿主注册表 N 个技能（仅全局层，差异仅供参考）」。
- 停用项目级技能的确认框补一句「改名会出现在 git 工作树里」。
- 导入完成后若新技能被更高优先级的同名技能压住，提示条追加「被更高优先级技能遮挡，未生效：…」。

关于为什么差异只作参考：真机验证（`D:\work\demo-workspace`）里磁盘 12 个技能，GUI 进程的注册表
只答 10 个、且全是另一批（`guizang-*` / `office*` / `humanizer-zh` 这类），项目级技能一个都不在。
注册表返回的是「回答这条请求那个进程加载的层」的赢家，不带 `rootKey`/`rank`，也不区分作用域——
所以它没法接管列表，只能当旁证；把差异标红会让每一次打开都误报。

测试：`scripts/smoke.mjs` 103 → 110 条（`parsedBy`、注册表缺失、审计差异计算、注册表抛错仍 200）；
`scripts/ui-test.mjs` 59 → 74 条（刷新保留搜索词、注册表 chip 与 footer、正文搜索、卡片键盘、复制路径、导入遮挡提示）。

发布元数据（随 0.6.0 一并整理）：

- `dsh.bundle.platforms: ["win32"]`——客户端半边用 `String.fromCharCode(92)` 拼路径，只支持 Windows；
  其它平台的 Loader 会跳过这个 bundle，而不是装上一个半坏的界面。
- 补 `engines.dsh`、`icon`、`locale/{en,zh}.json`、`exports` 的 `"./package.json"` 与 `"./locale/*.json"`；
  README 拆成 `README.md`（英）与 `README.zh.md`（中），`files` 同步收录图标与本地化文件。
- 清掉全部机器相关路径与占位账号：`scripts/smoke.mjs` 不再有默认工作区（不给参数就在系统临时目录建一个），
  文档与测试里的示例路径统一成 `D:\work\...` / `C:\Users\demo\...`。

## 0.5.0

新增本地导入：「新建技能」旁边多一个「导入技能」，把已经躺在磁盘上的技能整份搬进技能根，
不用再把正文抄进表单。

宿主（`lib/index.js`）：

- 新接口 `POST /skill-scope/import`：`{ workspacePath, rootKey, sourcePath, overwrite }`，
  `sourcePath` 必须是绝对路径的目录或文件。目录本身是技能就当单个 bundle；否则扫一层子目录取
  bundle（跳过 `.` 开头）加散放的 `*.md`（跳过 `README.md`）；单个文件 `SKILL.md` 按它所在目录
  当 bundle，其它 `*.md` 当 flat。单批上限 100 项。
- 名字一律取自源文件 frontmatter，复用宿主解析：缺 `name`、不匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*$`、
  超 64 字符、缺 `description` 的候选记 `failed` 并继续下一项，不中断整批。
- 冲突默认跳过同名技能（不动原文件）；`overwrite: true` 才整份替换（旧的是 bundle 就删整个目录）。
- 半成品防护：bundle 先 `cp` 到同级 `.importing-xxxx` 临时目录，失败即删；`SKILL.md.disabled`
  在临时目录里改名成 `SKILL.md`（导入即启用）；最后一步才 `rename` 到真实目录。flat 用
  `COPYFILE_EXCL` 写入，写完 `realpath` 再校验一次是否仍在技能根内。
- 返回 `{ action: 'imported', rootKey, items, imported, skipped, failed, report }`，
  `items` 逐项带 `status` / `from` / `to` / `reason`，`report` 是刷新后的完整发现结果。

界面（`lib/client.js`）：

- 标题栏新增 **导入技能**（与「新建技能」并列），弹框里填路径、选目标根、勾「覆盖同名的已有技能」，
  实时显示 `写入 <dir>\<技能名>\SKILL.md`（技能名在宿主解析源文件之后才确定）。
- 支持从资源管理器把文件夹拖进输入框（读 `File.path`，Electron 外壳才有）。
- 空路径 / 相对路径在本地就拦下并给出示例；提交后按结果提示「导入 N 个，跳过 M 个，失败 K 个」，
  附前三项原因，`failed > 0` 或一个都没导入时提示标红。
- `Esc` 先关导入弹框，面板不受影响。

测试：`scripts/smoke.mjs` 85 → 103 条断言（批量导入、侧车文件、停用源落地为启用、flat 落地、
无 `.importing-` 残留、重复导入全部跳过、覆盖替换正文、单文件导入到另一根、被覆盖提示、404/400 边界、
自身导入跳过、GET 405）；`scripts/ui-test.mjs` 40 → 59 条（导入按钮、弹框、空/相对路径拦截、
POST body、结果提示与标红、Esc）。

## 0.4.1

「新建技能」这一条链上的缺陷修复，宿主与界面同时动。用户报的现象是"新建技能这个功能有问题"，
实测复现出六类问题：flat 同名冲突静默成功、超长技能名放行、并发双写互相覆盖、413 不带数字、
保存按钮初始灰且不说为什么、以及没有编辑入口。

宿主（`lib/index.js`）：

- **flat 同名冲突不再静默**：根里已有 `x.md` 时再建 bundle `x`，以前返回 200 但列表里只有被压掉的那份。
  现在 409「同名技能已存在（x.md），先移除它再新建：name」。
- **技能名上限 64 字符**：超过报 400「技能名最长 64 个字符，当前 N 个」，不再写出可能撞 Windows MAX_PATH 的目录名。
- **并发创建只成功一个**：新建走 `flag: 'wx'` 原子创建，撞车 409「同名技能刚刚被创建：name」；
  以前两次同名并发的 `overwrite: false` 都会 200，后写的直接盖掉前一个。
- **413 带数字**：`正文过长：N 字符，上限 40000 字符`，界面可原样展示。
- **覆盖/停用冲突分档**：`同名技能已存在：name（覆盖只替换描述与正文，其它 frontmatter 键保留）`、
  `同名技能处于停用状态：name（先启用，或在它上面覆盖）`、`同名目录已存在且不是技能`。
- **编辑停用中的技能不会把它偷偷启用**：目标文件取 `.disabled`，返回值带 `disabled: true`。

界面（`lib/client.js`）：

- 新增菜单项 **编辑 SKILL.md…**：名字与技能根锁定，描述、何时使用、正文预填；表单实时显示目标文件
  （停用时显示 `SKILL.md.disabled`）。
- 保存按钮不再初始禁用——点下去才在出错字段下方给红字（名字不合法 / 超 64 / 描述为空 / 正文超 40000），
  不再出现"按钮是死的但不说原因"。
- 同名冲突在表单顶部显示黄色横幅，按钮变「覆盖保存」，点击后再确认一次并打印将被覆盖的文件路径。
- 保存后列表就地刷新、新卡片滚动到视野内闪一下；若该技能被更高优先级的同名技能压住，
  明确提示「已保存，但它被同名的更高优先级技能遮挡，当前不会生效」。
- `Enter` 提交（正文框内换行，`Ctrl/Cmd+Enter` 提交）；`Esc` 逐层退出：菜单 → 确认框 → 表单 → 面板。
- 新建时正文标题 `# <name>` 跟随技能名，直到用户自己改过正文。
- 停用中的技能保存后提示「已保存（仍处于停用状态，启用后才会加载）」。

测试：

- **编辑 flat 技能本来就存不下**（回归）：`save` 一律写 `<name>/SKILL.md`，于是编辑 `x.md` 必被 flat 冲突守卫挡成 409。
  现在按名字找到真正拥有它的文件并原地写回（flat 写 `x.md`、停用写 `x.md.disabled`），新建才写 bundle 目录；
  写入前对目标文件本身也做 realpath 校验，挡住指向根外的文件符号链接。
- `scripts/smoke.mjs` 62 → 85 条断言：flat 冲突、超长名、413 数字、并发双写、编辑停用技能保持停用、
  编辑 flat 技能原地写回 / 停用中编辑不复活 / 编辑后只列一次（符号链接用例在无权限时跳过）。
- 新增 `scripts/ui-test.mjs`：自带 mini DOM，`vm` 里跑 `lib/client.js`，40 条断言覆盖表单校验、
  覆盖确认、遮挡提示、菜单、Esc 分层。`npm run ui`。
- README 整篇重写（0.4.0 那版有一段重复粘贴、句子从中间断开）。

## 0.4.0

卡片右下角原本并排的「展开 SKILL.md / 移除」换成一颗 **⋯** 按钮，点开是一个单选下拉菜单，五项操作：

- **停用 / 启用技能**：把 `SKILL.md` 改名成 `SKILL.md.disabled`（flat 技能是 `x.md` ↔ `x.md.disabled`）。
  宿主的 `discoverRoot` 只认 `SKILL.md` 与 `*.md`，改名后这个技能对 DSH 彻底不存在——所以停用是全机的，
  不只是界面上的灰显。停用项仍留在列表里（灰显 + 「已停用」角标），点一下就能启用回来；全局技能停用时
  确认框会写明「影响所有工作区」。
- **切到全局 / 切到本项目**：在项目级 `.dsh/skills` 与全局 `~/.dsh/skills` 之间**移动**文件（源删除），
  不是复制——否则项目级 rank 100 会继续压着全局那份，看起来像没生效。
- **转移到其他项目**：项目级技能可以搬到另一个 DSH 工作区，目标从 `ctx.get('workspaceRegistry').list()`
  自动列出（标题 + 技能目录），也可以手填绝对路径；同样移动而非复制。
- **复制到当前项目**：全局技能专用，保留全局那一份，在项目里放一份同名副本供本地改。
- **移除**：进确认框，文案区分「只影响本工作区」与「会影响所有工作区」。

配套的宿主改动：

- `describe()` 把停用项放进独立的 `inactive` 列表，**不参与 rank 竞争**——宿主根本没发现它们，
  它们也不应该去压掉别人。因此停用项目级同名技能后，会看到全局那份重新成为生效项。
- 新增 `POST /skill-scope/toggle`：幂等（`disabled` 与现状一致时返回 `action: 'unchanged'`），
  目标文件已存在报 409，realpath + 「在技能根之内」校验与删除一致。
- 新增 `POST /skill-scope/move`：`mode` 为 `move`（默认）或 `copy`，目标可以是同工作区的另一个根
  （`toRootKey`）或另一个工作区（`targetWorkspacePath`，落到该工作区的 `<项目根>/.dsh/skills`）。
  目标已存在同名技能一律 409「目标已存在同名技能，已跳过」，不覆盖、不改名；跨盘符 `EXDEV` 回退
  `cp` + 删除。
- `report` 新增 `workspaces`（其他工作区列表，用于「转移到其他项目」），每个根新增 `count` /
  `disabledCount`，`shadowed` 行新增 `byFile`。
- 前端所有破坏性操作统一走确认框，框里打印**完整路径**（`源 → 目标`），失败信息也留在框内，
  不关框、不吞错。
- 冒烟测试从 34 项扩到 62 项：停用/启用的幂等与改名、停用不 shadow、`.disabled` 存在时 save 报 409、
  同根移动 400、跨根移动/复制、目标冲突 409、跨工作区转移、`workspaces` 不包含自身、`toggle` 与
  `move` 的 405 方法守卫。

## 0.3.1

首次公开发布。相对 v0.3.0 的改动全部是 P0 缺陷修复：

- **写入路径补 realpath 校验**：`saveSkill()` 原来只有 `rootKey` 白名单 + 技能名正则，技能根里若有人放了
  指向根外的符号链接目录，新建/覆盖会顺着链接写到根外。现在先 `realpath(`技能根`)`，再对目标目录做
  「必须在其内」的校验，与 `deleteSkill()` 原有的保证一致。
- **覆盖不再洗掉未知 frontmatter 键**：`renderSkillFile()` 原来只写 `name`/`description`/`whenToUse`，
  覆盖一个带 `allowed-tools`、`license`、`metadata` 的技能会把那些键删掉。现在把其余键的原始行原样搬回，
  只替换这三个受管键。
- **折叠标量补全**：`parseFrontmatter()` 原来只认 `|`、`>`、`|-`，遇到 `>-` 会把块内容当字面量。
  现在接受 `| >` 加 `+ - ` 与缩进数字，`+` 保留行尾换行；认不出的块头仍按字面量处理。
- **正文截断不再静默**：超过 40000 字符时 `readSkill()` 会截断，以前只在正文尾部加一句，前端不提示。
  现在返回 `truncated` 与 `bodyChars`，卡片上显示「正文共 N 字符，超过上限，只显示前 40000 字符」。

## 0.3.0

- 插件 id 与包名从 `workspace-skills` / `dsh-workspace-skills` 改为 `skill-scope` / `dsh-skill-scope`，
  三条路由同步改为 `/skill-scope`、`/skill-scope/save`、`/skill-scope/delete`。
- 重写 README（旧版有一段重复粘贴、句子从中间断开）。
- 冒烟测试不再断言「恰好 5 个项目技能」，改为不依赖数量的三条断言：项目技能非空、每项有
  `name`+`description`、同名的生效项唯一。

## 0.2.0

- 四根扫描按 rank 归并，被覆盖的同名技能进 `shadowed`。
- 写操作补 `realpath` 校验（删除侧）、`inside()` 大小写不敏感前缀比较、坏技能进 `errors[]`。
- 客户端改 Shadow DOM 自绘，不再依赖 React；两步确认移除（4 秒窗口）。

## 0.1.0

- 右键工作区读取项目级/全局技能根并列出。