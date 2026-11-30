# dsh-skill-scope

[English](README.md) · **简体中文**

[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![topic](https://img.shields.io/badge/topic-dsh--plugin-6f42c1.svg)](https://github.com/topics/dsh-plugin)

**See which skills a single DSH workspace actually loads — then create, edit, disable, move or retarget them in place.**

Right-click a workspace in the DSH sidebar: the popup lists the skill roots that apply to that directory,
marks which skill wins every name collision, and gives every card a **⋯** menu — expand the body, edit it,
disable the skill, move it between project and user roots, hand it to another workspace, or remove it.
Writes stay inside the skill roots, so project skills travel with the repository.

> 前身：`dsh-workspace-skills` v0.2.0。同一份代码改名，插件 id 从 `workspace-skills` 改为 `skill-scope`，
> HTTP 路由同步从 `/workspace-skills` 改为 `/skill-scope`。

在 DSH 左侧工作区列表里**右键某个工作区 → 「查看技能作用域」**，弹层只列出这个工作区自己会加载的 skill：
项目级的 `.dsh/skills`、`.agents/skills`，以及全局的 `~/.dsh/skills`、`~/.agents/skills`（全局部分标注为「全局」，
同名技能按 DSH 的优先级被项目级覆盖时，只显示真正生效的那一个）。

## 能做什么

每张卡片右下角有一颗 **⋯**，点开是单选下拉菜单：

| 菜单项 | 做什么 |
| --- | --- |
| 展开 / 收起 SKILL.md | 就地看正文 |
| 复制文件路径 | 把 `SKILL.md` 的绝对路径写进剪贴板，排错时直接粘进终端 |
| 编辑 SKILL.md… | 改描述、何时使用、正文；技能名与所在根锁定，flat 技能（`x.md`）直接写回原文件 |
| 停用 / 启用技能 | `SKILL.md` ↔ `SKILL.md.disabled`（flat 技能 `x.md` ↔ `x.md.disabled`） |
| 切到全局 / 切到本项目 | 在项目级与全局技能根之间移动文件（源删除） |
| 转移到其他项目… | 项目级技能搬到另一个 DSH 工作区（自动列出，也可手填绝对路径） |
| 复制到当前项目 | 全局技能专用，全局那一份保留 |
| 移除 | 删除这个技能 |

停用是真的停用：宿主只认 `SKILL.md` 和 `*.md`，改名之后这个技能对 DSH 就不存在了，也不再参与同名竞争——
所以停用一个项目级技能，会让同名的全局那份重新生效。破坏性操作都先弹确认框并打印完整路径
（`源 → 目标`），目标已存在同名技能时直接跳过并报错，不覆盖、不改名。

写入只发生在技能根里：项目条目落在该工作区目录本身，不同工作区互不影响。

标题栏还有一颗 **刷新**：面板是快照，不自动跟随外部改动（在编辑器里改了 `SKILL.md`、在终端里搬走技能），
改完点一下重读磁盘，搜索框里已输入的关键词会保留。

- **搜索** 匹配技能名、`description`、`whenToUse` 和正文前 20000 字符，不只是名字。
- **键盘**：卡片本身可聚焦（Tab 到卡片，Enter / Space 展开收起，上下文菜单键或 Shift+F10 打开 ⋯ 菜单）；
  菜单里方向键移动、Home / End 到两端、Esc 关闭。
- **注册表审计**：每次读取顺手问一次宿主技能注册表 `ctx.skills.snapshot()`，把「宿主有、磁盘没扫到」
  的技能显示成灰色 chip「注册表另含 N」。差异只作参考、不当错误——注册表只返回赢家、不带 `rootKey`/`rank`，
  且它反映的是回答这条请求那个进程加载的层（GUI 的全局层通常不含项目技能）。

## 新建与编辑

标题栏的 **新建技能** 和菜单里的 **编辑 SKILL.md…** 共用一个表单：

- **写到哪里**：列出四个技能根，默认项目级 `.dsh/skills`；表单里实时显示目标文件
  （`写入 …\<name>\SKILL.md`，技能处于停用状态时显示 `.disabled`）。
- **技能名**：小写字母、数字、单个连字符，最长 64 字符（也就是目录名）。新建时名字边输入边同步正文标题
  `# <name>`，直到你自己改过正文。编辑模式下名字只读——改名请用卡片菜单的转移 / 切换作用域。
- **校验不再靠灰按钮**：保存一直可点，点下去才在出错字段下方给红字（名字不合法、名字过长、描述为空、
  正文超过 40000 字符），不会出现"按钮是死的但不说为什么"。
- **同名冲突**：表单发现同根已有同名技能（含停用中的）时，会在顶部显示黄色横幅并说明后果，按钮变成
  **覆盖保存**，点击后再走一次确认框，框里打印将被覆盖的文件路径。覆盖只替换 `description`、
  `whenToUse`、正文，其它 frontmatter 键（`allowed-tools`、自定义 metadata 等）原样保留。
- **保存之后**：列表就地刷新并把新卡片滚动到视野内闪一下；如果这个技能因为同名被更高优先级的那份压住
  （比如你在全局根建了一个项目里已有的同名技能），会明确提示「已保存，但它被同名的更高优先级技能遮挡，
  当前不会生效」，而不是假装成功。
- **键盘**：`Enter` 提交（正文框内是换行，`Ctrl/Cmd + Enter` 提交）；`Esc` 逐层退出——
  先关菜单，再关确认框，再退出表单，最后才关整个面板，已填内容不会因为误按一下全丢。
- 停用中的技能可以直接编辑：写回的是 `SKILL.md.disabled`，不会顺手把它启用回来（保存后会提示仍处于停用状态）。

## 导入技能

标题栏的 **导入技能** 用于把已经在磁盘上的技能搬进某个技能根，不用手抄正文：

- **源**：一个技能目录（内含 `SKILL.md` 或 `SKILL.md.disabled`）、一个装着多个技能文件夹的目录、
  一个或多个散放的 `*.md`，或单个文件。目录只扫一层，跳过 `.` 开头的目录和 `README.md`。
  路径必须是绝对路径，也可以把文件夹从资源管理器直接拖进输入框（Electron 外壳会填 `File.path`）。
- **目标**：四个技能根任选，默认项目级 `.dsh/skills`；名字由源文件 frontmatter 的 `name` 决定，
  所以预览只能显示目录（`写入 …\<技能名>\SKILL.md`，名字取自源文件的 `name` 字段）。
- **整份复制**：bundle 技能连目录一起拷（侧车文件、脚本、参考文档都在），flat 技能只拷那一个文件；
  源文件是 `SKILL.md.disabled` 的，落地成 `SKILL.md`——导入即启用。
- **冲突**：默认跳过同名技能（不动原文件）；勾选「覆盖同名的已有技能」才替换，替换是整份换掉
  （旧的是 bundle 就删整个目录），不会留下两种形状混在一起。
- **结果**：一次请求返回逐项清单（`imported` / `skipped` / `failed`），面板提示「导入 N 个，跳过 M 个，
  失败 K 个」并附前三项原因；`name` 缺失、名字不合规、没有 `description` 的源只报错不中断整批。
- **半成品防护**：bundle 先复制到同级的 `.importing-xxxx` 临时目录，复制成功且源为停用状态时改名，
  最后一步才 `rename` 到真实目录；任何一步失败都会删掉临时目录，不会让半份技能看起来像个技能。
  flat 用 `COPYFILE_EXCL` 写入，写完再 realpath 校验一次是否仍在技能根内。

## 安装

`dsh plugin` 只是把参数转发给 profile 目录里的 pnpm，所以包名、GitHub 来源、本地目录都接受：

```bash
# 从 npm
dsh plugin --profile web add dsh-skill-scope

# 从 GitHub 源码
dsh plugin --profile web add github:jjb60505-dev/dsh-skill-scope   # 换成你的账号

# 本地目录（改代码时用，配合下面的 reload）
dsh plugin --profile desktop add C:\Users\you\.dsh\profiles\desktop\local-plugins\dsh-skill-scope
```

装完重启 GUI，右键任意工作区 →「查看技能作用域」。

插件市场：先装市场本体 `dsh plugin --profile web add dshmarket`（DSH web ≥ 0.1.0-rc.6），
重开后在 设置 → 插件市场 里搜 **dsh-skill-scope**；市场列表来自精选目录
[awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)。

## 名字与边界

`scope` 指技能的**作用域**：同一份工作区里，技能可能来自项目根、也可能来自用户根，同名时只有一个生效。
这个插件就是那个作用域的观测器——列出四个根、指出赢家、把被覆盖的记在 `shadowed` 里。
它**不**做全机技能库管理、不做市场、不做跨工具同步，写入永远落在当前工作区内。

## 平台与安全边界

**平台**：只有 Windows。客户端半边用 `String.fromCharCode(92)` 拼路径分隔符，`package.json` 里声明了
`dsh.bundle.platforms: ["win32"]`，Linux / macOS 上的 Loader 会直接跳过这个 bundle，而不是装上一个半坏的界面。

**写入鉴权**：六个接口都挂在宿主 webServer 上，浏览器里的请求本来就带着宿主的登录态；服务端只依赖这层鉴权，
`mutation()` 只检查 `method === 'POST'`，不校验 `Origin` / `Host`——同源页面能调它，跨站表单理论上也能触发。
如果你把 profile 暴露给不受信的页面，请在反代或宿主侧补 Origin 白名单。文件层面另有三道约束：
客户端只传 `rootKey` 不传绝对路径、`name` 必须匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*$`（同时挡掉路径穿越）、
所有写操作都对源文件做一次 realpath 必须仍在技能根内的校验。

## 装在哪

| 角色 | 路径 |
| --- | --- |
| 插件源码 | `%USERPROFILE%\.dsh\profiles\desktop\local-plugins\dsh-skill-scope` |
| 包入口（junction） | `%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-skill-scope` |
| 挂载点 | `%USERPROFILE%\.dsh\profiles\desktop\cordis.patch.yml` 末尾的 `- insert: [- id: skill-scope]` |

两个半边：

- `lib/index.js`（宿主）：`ctx.webServer.register` 注册六个接口——

  | 方法 | 路径 | 作用 |
  | --- | --- | --- |
  | GET | `/skill-scope?path=<工作区绝对路径>` | 只读发现：技能根、技能、被覆盖的同名技能、停用技能、其他工作区 |
  | POST | `/skill-scope/save` | 新建 / 覆盖技能 |
  | POST | `/skill-scope/delete` | 移除技能 |
  | POST | `/skill-scope/toggle` | 停用 / 启用（改名 `.disabled`） |
  | POST | `/skill-scope/move` | 换技能根 / 换工作区 / 复制 |
  | POST | `/skill-scope/import` | 从本地目录 / 文件导入技能 |

  body 形状：

  ```text
  save   { workspacePath, rootKey, name, description, whenToUse, body, overwrite }
  delete { workspacePath, rootKey, name }
  toggle { workspacePath, rootKey, name, disabled }
  move   { workspacePath, rootKey, name, toRootKey | targetWorkspacePath, mode: 'move' | 'copy' }
  import { workspacePath, rootKey, sourcePath, overwrite }
  ```

  写接口成功都返回 `{ action, from, to, report }`，`save` 另有 `overwritten` 与 `disabled`，
  `import` 返回 `{ action: 'imported', rootKey, items, imported, skipped, failed, report }`，
  `items` 每项是 `{ name, status, kind?, from, to?, reason?, overwritten? }`；
  `report` 是刷新后的完整发现结果（含 `workspaces`），客户端一次拿到新列表，不用二次请求。
  `toggle` 幂等：`disabled` 与现状一致时返回 `action: 'unchanged'`。
  写操作走 handler 路由（资源路由只接受 GET/HEAD，其它方法 405 且不读 body）。

  写安全：客户端只传 `rootKey`（`project-dsh` / `project-agents` / `user-dsh` / `user-agents`），
  真实目录由宿主自己算，绝不接受客户端给的绝对路径；`name` 必须匹配
  `^[a-z0-9]+(?:-[a-z0-9]+)*$` 且不超过 64 字符（顺带挡掉路径穿越）；
  `save` / `delete` / `toggle` / `move` 都对源文件 realpath 再做一次「必须在技能根之内」的校验，
  bundle 技能动整个目录、flat 技能只动那个 `.md` 文件。新建用 `flag: 'wx'` 原子创建，
  撞车直接 409 而不是覆盖；移动目标已存在同名技能时一律 409（`目标已存在同名技能，已跳过`），
  跨盘符 `EXDEV` 回退成「复制 + 删除」，不会留下半成品。

  用与宿主相同的规则解析技能根：
  从工作区目录向上找 `.git` 作为项目根（找不到就用目录本身）；根下带 `SKILL.md` 的子目录是
  bundle 技能，散放的 `*.md` 是 flat 技能；同名按 rank 先到先得，被压掉的记在 `shadowed` 里；
  被停用的技能进 `inactive`，不参与竞争。
- `lib/client.js`（浏览器）：`ctx.contextMenus.register({ target: 'workspace', order: 150 })`
  注册右键项，点开后用 Shadow DOM 自绘浮层（不依赖 React，不会被外壳样式污染），
  含搜索框、项目/全局/停用计数、技能卡片、每张卡片右下角的 **⋯** 菜单、标题栏的「导入技能」与「新建技能」
  与空状态（带 SKILL.md 模板、复制模板和新建按钮）。菜单、确认框、新建/编辑表单都渲染在同一个
  Shadow DOM 里：菜单是 `position: fixed` 的单选列表（`role="menu"`、方向键 / Home / End 移动、
  Esc 关闭、点外面关闭），确认框是 `role="alertdialog"`，打印 `源 → 目标` 的完整路径，失败信息留在框内。

## 改完代码怎么让它在跑的 GUI 里生效

**编辑器里改文件不会热重载宿主半边。** 已验证可行的办法是把挂载行「摘掉再挂回」，Loader 会重启该条目：

```bash
node "$USERPROFILE/.dsh/profiles/desktop/local-plugins/dsh-skill-scope/scripts/reload.mjs"
```

脚本做的事：删掉 patch 里这段块 → 等 6 秒 → 原样写回。（两次写入间隔太短会被 Loader 当成一次变更，
等于没重启，所以脚本里留了 6 秒。）

浏览器半边（`lib/client.js`）改完：同样跑一次 reload，然后 **刷新页面**——客户端 bundle 的 URL 带内容哈希，
刷新时 index.html 的 `window.__DSH_BOOT__` 才会指向新的组合包。

## 自检

三套，都不需要 GUI，退出码非 0 即失败：

```bash
# 宿主侧冒烟：增删 / 改 / 停用 / 移动 / 导入 / 并发 / 路径逃逸 / 注册表审计，110 条断言
node scripts/smoke.mjs D:\work\demo-workspace

# 客户端界面：自带 mini DOM，跑 74 条断言（表单校验、覆盖确认、菜单、导入弹窗、刷新、搜索、键盘、Esc 分层）
node scripts/ui-test.mjs

# 语法
node --check lib/client.js
```

冒烟测试会临时建一批 `zz-*` 技能，跑完删掉。工作区参数可以省略——省略时脚本在系统临时目录建一个临时工作区。

真机接口探活（端口以 GUI 实际地址为准，`dsh web` 打印的那串；当前是 50350）：

```bash
curl "http://127.0.0.1:50350/skill-scope?path=D:\work\demo-workspace"
```

返回 `{"workspace":…,"projectRoot":…,"parsedBy":"disk","roots":[…],"skills":[…],"shadowed":[…],"inactive":[…],"workspaces":[…],"registry":{…}}`
即为宿主半边正常（`workspaces` 在拿不到工作区注册表时是空数组；`parsedBy` 恒为 `"disk"`，表示列表按磁盘规则解析）。
`registry` 是宿主技能注册表的旁证：`{ available, complete, count, onlyInRegistry, onlyOnDisk }`——
注册表服务不存在时 `available: false`，`snapshot()` 抛错时多一个 `error` 字段，接口照样 200。
浏览器打开 `/` 需要 URL 上的鉴权参数，curl 直接打会被 401 挡掉，这不影响上面两个接口。

## 从 dsh-workspace-skills 迁移

v0.3.0 起包名与插件 id 都变了，旧挂载行必须一并替换，否则 Loader 会找不到 `dsh-workspace-skills`：

1. profile 的 `cordis.patch.yml` 里把 `- id: workspace-skills / name: 'dsh-workspace-skills'`
   改成 `- id: skill-scope / name: 'dsh-skill-scope'`（已改）。
2. `node_modules\dsh-workspace-skills` 这个 junction 删掉，改指向新目录名（已改）。
3. 旧备份文件 `lib/*.bak*` 保留原样，不参与加载，可以随时删。

数据不用迁移：技能本身在 `<worktree>/.dsh/skills` 与 `~/.dsh/skills` 里，与插件名无关。

## 卸载

删掉 `cordis.patch.yml` 末尾那段 `# Workspace-scoped skill browser` 块即可（热生效），
再删 `node_modules\dsh-skill-scope` junction 和 `local-plugins\dsh-skill-scope` 目录。

## 排错

- **启动报 `web boot: 1 entry did not activate` / `pending (waiting for service: @deepseek-ai/dsh-client-ui-context-menu)`**：
  `lib/client.js` 的运行时 `inject` 必须写 Cordis **服务名** `contextMenus`，不能写包名。
  包名只放在 `package.json` 的 `dsh.client.inject`（构建期依赖声明）；服务本身由 web-app bundle 里
  `id: ui-context-menu` 的插件通过 `ctx.provide("contextMenus", ...)` 提供。写错时 Loader 会一直等一个
  不存在的服务，启动检查判定该条目未激活并直接抛错。改完 `client.js` 需**完全退出并重启 GUI**
  （客户端组合包 URL 带内容哈希，热重载不生效）。
- **右键没有这一项**：先刷新页面；仍没有就看 DevTools Console 是否有 `dsh-skill-scope` 的加载错误。
- **面板里还是旧列表**：面板是快照，不订阅文件变化。在编辑器里改了 `SKILL.md`、在终端里搬了技能之后，
  点标题栏的 **刷新**（重新打开浮层也会重读）。
- **footer 说「注册表另含 N」**：宿主注册表里有、磁盘四根里扫不到的技能，多半来自别的 provider 或别的层，
  属正常现象；它不影响列表——列表说的是这个工作区实际会加载什么。
- **弹层说"读取技能失败 HTTP 404"**：宿主条目没挂上，检查 `cordis.patch.yml` 里那段 insert 的
  `name` 与 `node_modules` 里的 junction 目录名是否一致。
- **新建时保存没反应**：看字段下方红字。名字只能是 `[a-z0-9-]` 且不超过 64 字符，描述不能为空。
- **保存后提示"被更高优先级的同名技能遮挡"**：同名的项目级技能已存在，全局那份不会生效——
  改项目里那份，或先用卡片菜单停用/移除它。
- **项目技能为空**：工作区目录里没有 `.dsh/skills`（或里面的技能缺 `name`/`description` 字段、
  或 name 不满足 `^[a-z0-9]+(?:-[a-z0-9]+)*$`——这类文件宿主也会跳过）。
- **停用后想手工恢复**：把 `SKILL.md.disabled` 改回 `SKILL.md`（flat 技能同理）即可，界面里的「启用技能」
  做的就是这件事。
- **「转移到其他项目」列表是空的**：宿主没拿到 `workspaceRegistry`（例如 GUI 还没打开任何工作区），
  这时在对话框里手填一个绝对路径，落到对方的 `<项目根>/.dsh/skills`。
- **项目根不对**：宿主按最近的 `.git` 定项目根；目录没 `.git` 时项目根就是该目录本身，
  所以把技能放在工作区目录下的 `.dsh/skills` 才最稳。
