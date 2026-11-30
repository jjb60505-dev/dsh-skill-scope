/**
 * dsh-skill-scope — host half.
 *
 * Mirrors the Host's own skill discovery for one Workspace directory and lets
 * the browser half add, remove, disable and relocate skills:
 *
 *   <project>/.dsh/skills      rank 100  (project, highest precedence)
 *   <project>/.agents/skills   rank 200
 *   <HOME>/.dsh/skills         rank 400  (global)
 *   <HOME>/.agents/skills      rank 500
 *
 * The project root is the nearest ancestor of the Workspace directory holding
 * a .git entry, or the directory itself when there is none - the same rule the
 * Host uses for AGENTS.md and skill roots. Within a root, a subdirectory with a
 * SKILL.md is a bundle skill and a loose *.md file is a flat skill.
 *
 * Disabling is the only mechanism the Host understands: it loads a directory
 * skill from SKILL.md and a flat skill from *.md, so renaming the file to
 * SKILL.md.disabled / <name>.md.disabled hides the skill from every workspace
 * while keeping the bytes in place. A disabled file never takes part in
 * precedence, because the Host never sees it.
 *
 * Routes (the listener answers GET/HEAD on resource routes only, so the
 * mutating routes are node:http handlers):
 *
 *   GET  /skill-scope?path=<dir>          discovery report
 *   POST /skill-scope/save                create or overwrite one skill
 *   POST /skill-scope/delete              remove one skill
 *   POST /skill-scope/toggle              disable or enable one skill
 *   POST /skill-scope/move                move (or copy) one skill between roots
 *   POST /skill-scope/import              copy skills in from a local path on this machine
 *
 * Every write is confined to a skill root that this module derives from the
 * Workspace path itself; a client-supplied absolute path is never trusted.
 * @module dsh-skill-scope
 */
import { copyFile, cp, mkdir, readdir, readFile, realpath, rename, rm, stat, unlink, writeFile } from 'node:fs/promises'
import { constants, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve, basename, dirname, sep } from 'node:path'

/** Cordis plugin name. */
export const name = 'skill-scope'

/** Loader dependency: the HTTP listener that hosts the routes. */
export const inject = ['webServer']

/** Discovery endpoint path claimed on the shared listener. */
const ROUTE_PATH = '/skill-scope'

/** Mutating routes (node:http handlers - resource routes answer GET/HEAD only). */
const SAVE_PATH = '/skill-scope/save'
const DELETE_PATH = '/skill-scope/delete'
const TOGGLE_PATH = '/skill-scope/toggle'
const MOVE_PATH = '/skill-scope/move'
const IMPORT_PATH = '/skill-scope/import'

/** Skill names the Host accepts: lower-kebab-case, no leading/trailing dash. */
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Name length that still fits a Windows path once the skill root prefix is prepended. */
const MAX_NAME_CHARS = 64

/** Suffix that hides a skill file from the Host. */
const DISABLED = '.disabled'

/** Cap on the SKILL.md body echoed to the browser, in characters. */
const MAX_BODY_CHARS = 40000

/** Cap on a mutating request body, in bytes. */
const MAX_REQUEST_BYTES = 512 * 1024

/** How many skills one import request may carry. */
const MAX_IMPORT_ITEMS = 100

/** copyFile flag: never clobber a file that appeared between the check and the write. */
const COPY_EXCL = constants.COPYFILE_EXCL

/**
 * Nearest ancestor of start that looks like a project root (holds .git),
 * or start itself when the walk reaches the filesystem root.
 */
function findProjectRoot(start) {
  let current = resolve(start)
  for (;;) {
    if (existsSync(join(current, '.git'))) return current
    const parent = dirname(current)
    if (parent === current) return resolve(start)
    current = parent
  }
}

/** The four skill roots that apply to one Workspace, highest rank first. */
function skillRoots(workspacePath) {
  const projectRoot = findProjectRoot(workspacePath)
  const home = homedir()
  return [
    { key: 'project-dsh', dir: join(projectRoot, '.dsh', 'skills'), label: '项目 .dsh/skills', scope: 'project', skip: [] },
    { key: 'project-agents', dir: join(projectRoot, '.agents', 'skills'), label: '项目 .agents/skills', scope: 'project', skip: [] },
    { key: 'user-dsh', dir: join(home, '.dsh', 'skills'), label: '全局 ~/.dsh/skills', scope: 'user', skip: ['.system'] },
    { key: 'user-agents', dir: join(home, '.agents', 'skills'), label: '全局 ~/.agents/skills', scope: 'user', skip: ['.system'] }
  ]
}

/** The rows of skillRoots for one workspace, looked up by key. */
function rootFor(workspacePath, key) {
  const root = skillRoots(workspacePath).find((row) => row.key === key)
  if (root === undefined) throw failure(400, '未知的技能根：' + String(key))
  return root
}

/** Undo the YAML scalar spellings a SKILL.md frontmatter realistically uses. */
function scalar(raw) {
  const text = raw.trim()
  if (text.startsWith("'") && text.endsWith("'") && text.length > 1) {
    return text.slice(1, -1).replace(/''/g, "'")
  }
  if (text.startsWith('"') && text.endsWith('"') && text.length > 1) {
    return text.slice(1, -1).replace(/\\(["\\])/g, '$1').replace(/\\n/g, '\n')
  }
  const comment = text.indexOf(' #')
  return (comment === -1 ? text : text.slice(0, comment)).trim()
}

/**
 * Split a SKILL.md into frontmatter fields and body. Deliberately small: the
 * Host only reads flat key: value pairs plus | and > block scalars.
 */
function parseFrontmatter(text) {
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const lines = source.split('\n')
  if (lines[0]?.trim() !== '---') return { fields: {}, body: source, fenced: false }
  let end = -1
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '---') { end = i; break }
  }
  if (end === -1) return { fields: {}, body: source, fenced: false }
  const fields = {}
  for (let i = 1; i < end; i += 1) {
    const line = lines[i]
    if (!line.trim() || line.startsWith('#')) continue
    const match = /^([A-Za-z][\w-]*):(?:[ \t]*(.*))?$/.exec(line)
    if (match === null) continue
    const key = match[1]
    const rest = (match[2] ?? '').trim()
    if (/^[|>][+-]?\d*$/.test(rest)) {
      const block = []
      let j = i + 1
      for (; j < end; j += 1) {
        const row = lines[j]
        if (row.trim() !== '' && !/^\s/.test(row)) break
        block.push(row.trim())
      }
      const joiner = rest.startsWith('|') ? '\n' : ' '
      const joined = block.join(joiner)
      // '-' strips trailing newlines, '+' keeps them, default clips to one.
      fields[key] = rest.endsWith('+') ? joined.replace(/[ \t]+$/, '') : joined.trim()
      i = j - 1
      continue
    }
    // Any other header (including a block indicator we do not fold) stays literal.
    fields[key] = scalar(rest)
  }
  return { fields, body: lines.slice(end + 1).join('\n').replace(/^\n+/, ''), fenced: true }
}

/** Read one candidate skill file. */
async function readSkill(file, label, scope, rootKey, kind, disabled) {
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    return { rejected: true, file, reason: 'unreadable: ' + (error?.code ?? error) }
  }
  const parsed = parseFrontmatter(text)
  const fields = parsed.fields
  const skillName = typeof fields.name === 'string' ? fields.name.trim() : ''
  const description = typeof fields.description === 'string' ? fields.description.trim() : ''
  if (!skillName) return { rejected: true, file, reason: 'frontmatter has no name' }
  if (!SKILL_NAME.test(skillName)) return { rejected: true, file, reason: 'invalid skill name "' + skillName + '"' }
  if (!description) return { rejected: true, file, reason: 'frontmatter has no description' }
  const truncated = parsed.body.length > MAX_BODY_CHARS
  return {
    name: skillName,
    description,
    whenToUse: typeof fields.whenToUse === 'string' ? fields.whenToUse.trim() : '',
    body: truncated ? parsed.body.slice(0, MAX_BODY_CHARS) + '\n\n…(truncated)' : parsed.body,
    truncated,
    bodyChars: parsed.body.length,
    file,
    kind,
    disabled: disabled === true,
    /** Where the same skill lives once it is toggled. */
    toggleTo: disabled === true ? file.slice(0, -DISABLED.length) : file + DISABLED,
    scope,
    root: label,
    rootKey
  }
}

/** The file that makes a directory a skill, whether the skill is enabled or disabled. */
function skillFileIn(dir) {
  const plain = join(dir, 'SKILL.md')
  if (existsSync(plain)) return { file: plain, disabled: false }
  const off = join(dir, 'SKILL.md' + DISABLED)
  if (existsSync(off)) return { file: off, disabled: true }
  return undefined
}

/** Enumerate one skill root. */
async function scanRoot(dir, label, scope, rootKey, skip) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return { skills: [], errors: [], missing: true }
    return { skills: [], errors: [{ file: dir, reason: 'unreadable root: ' + (error?.code ?? error) }], missing: false }
  }
  const skills = []
  const errors = []
  for (const entry of entries) {
    if (skip.includes(entry.name)) continue
    if (entry.isDirectory()) {
      const found = skillFileIn(join(dir, entry.name))
      if (found === undefined) continue
      const skill = await readSkill(found.file, label, scope, rootKey, 'bundle', found.disabled)
      if (skill.rejected) errors.push(skill)
      else skills.push(skill)
      continue
    }
    if (!entry.isFile()) continue
    const lower = entry.name.toLowerCase()
    const disabled = lower.endsWith('.md' + DISABLED)
    const skillFile = disabled ? entry.name.slice(0, -DISABLED.length) : entry.name
    if (!/\.md$/i.test(skillFile) || skillFile.toLowerCase() === 'readme.md') continue
    const skill = await readSkill(join(dir, entry.name), label, scope, rootKey, 'flat', disabled)
    if (skill.rejected) errors.push(skill)
    else skills.push(skill)
  }
  return { skills, errors, missing: false }
}

/** Find one skill by name inside one root (disabled entries included). */
async function findSkill(root, skillName) {
  const scan = await scanRoot(root.dir, root.label, root.scope, root.key, root.skip)
  return scan.skills.find((row) => row.name === skillName)
}

/** Every Workspace the Host knows about, minus the one being inspected. */
async function listWorkspaces(ctx, currentPath) {
  const rows = []
  let registry
  try {
    registry = ctx && (typeof ctx.get === 'function' ? ctx.get('workspaceRegistry') : ctx.workspaceRegistry)
  } catch {
    registry = undefined
  }
  if (registry && typeof registry.list === 'function') {
    try {
      for (const row of (await registry.list()) ?? []) {
        const dir = typeof row?.path === 'string' ? row.path : typeof row?.cwd === 'string' ? row.cwd : ''
        if (!dir) continue
        rows.push({ title: String(row.title ?? row.name ?? basename(dir)), path: resolve(dir) })
      }
    } catch {
      // Registry missing or not ready: the picker falls back to a typed path.
    }
  }
  const self = resolve(currentPath).toLowerCase()
  const seen = new Set()
  const targets = []
  for (const row of rows) {
    const key = row.path.toLowerCase()
    if (key === self || seen.has(key)) continue
    seen.add(key)
    const projectRoot = findProjectRoot(row.path)
    targets.push({
      title: row.title,
      path: row.path,
      projectRoot,
      skillDir: join(projectRoot, '.dsh', 'skills')
    })
  }
  targets.sort((a, b) => a.title.localeCompare(b.title) || a.path.localeCompare(b.path))
  return targets
}

/** Build the payload for one Workspace directory. */
async function describe(workspacePath) {
  const projectRoot = findProjectRoot(workspacePath)
  const roots = skillRoots(workspacePath)
  const byName = new Map()
  const inactive = []
  const shadowed = []
  const errors = []
  const rootRows = []
  for (const root of roots) {
    const result = await scanRoot(root.dir, root.label, root.scope, root.key, root.skip)
    errors.push(...result.errors)
    rootRows.push({
      key: root.key,
      dir: root.dir,
      label: root.label,
      scope: root.scope,
      exists: !result.missing,
      count: result.skills.filter((row) => !row.disabled).length,
      disabledCount: result.skills.filter((row) => row.disabled).length
    })
    for (const skill of result.skills) {
      // A disabled file is invisible to the Host, so it neither wins nor shadows.
      if (skill.disabled) {
        inactive.push(skill)
        continue
      }
      const winner = byName.get(skill.name)
      if (winner === undefined) {
        byName.set(skill.name, skill)
        continue
      }
      shadowed.push({ name: skill.name, file: skill.file, root: skill.root, by: winner.root, byFile: winner.file })
    }
  }
  const skills = [...byName.values(), ...inactive].sort(
    (a, b) => a.name.localeCompare(b.name) || Number(a.disabled) - Number(b.disabled) || a.rootKey.localeCompare(b.rootKey)
  )
  return {
    workspace: { path: resolve(workspacePath), title: basename(resolve(workspacePath)) },
    projectRoot,
    projectIsWorkspace: projectRoot === resolve(workspacePath),
    roots: rootRows,
    skills,
    shadowed,
    errors,
    /** How this catalog was produced: 'disk' means the Host registry was not consulted. */
    parsedBy: 'disk'
  }
}

/**
 * Compare the disk-derived catalog with the Host skill registry, when one is
 * reachable. The registry only reports winners, so a difference means either a
 * provider this plugin does not scan or a scan rule that drifted from the Host.
 */
async function registryAudit(ctx, data) {
  let registry
  try {
    registry = ctx && (typeof ctx.get === 'function' ? ctx.get('skills') : ctx.skills)
  } catch {
    registry = undefined
  }
  if (!registry || typeof registry.snapshot !== 'function') return { available: false }
  try {
    const snapshot = await registry.snapshot({ cwd: data.workspace.path })
    const live = new Set()
    for (const row of snapshot?.skills ?? []) {
      if (typeof row?.name === 'string') live.add(row.name)
    }
    const disk = new Set()
    for (const row of data.skills) {
      if (!row.disabled) disk.add(row.name)
    }
    return {
      available: true,
      complete: snapshot?.complete === true,
      count: live.size,
      onlyInRegistry: [...live].filter((label) => !disk.has(label)).sort(),
      onlyOnDisk: [...disk].filter((label) => !live.has(label)).sort()
    }
  } catch (error) {
    return { available: true, complete: false, error: String(error?.message ?? error) }
  }
}

/** describe() plus the cross-workspace transfer targets. */
async function report(workspace, ctx) {
  const data = await describe(workspace)
  data.workspaces = await listWorkspaces(ctx, workspace)
  data.registry = await registryAudit(ctx, data)
  return data
}

/** ---- request plumbing ------------------------------------------------ */

function jsonResponse(res, payload, status) {
  const body = JSON.stringify(payload)
  res.writeHead(status ?? 200, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-length': Buffer.byteLength(body)
  })
  res.end(body)
}

function failure(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

/** Read and parse a JSON request body, refusing anything oversized. */
function readJsonBody(req) {
  return new Promise((done, fail) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_REQUEST_BYTES) {
        fail(failure(413, '请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim()
      if (!text) return done({})
      try {
        done(JSON.parse(text))
      } catch {
        fail(failure(400, '请求体不是合法 JSON'))
      }
    })
    req.on('error', (error) => fail(failure(400, String(error?.message ?? error))))
  })
}

/** Resolve and validate the Workspace directory a mutation targets. */
async function resolveWorkspace(raw) {
  const target = typeof raw === 'string' ? raw.trim() : ''
  if (!target) throw failure(400, '缺少 workspacePath')
  if (!/^(?:[A-Za-z]:[\\/]|\\\\|\/)/.test(target)) throw failure(400, 'workspacePath 必须是绝对路径')
  let real
  try {
    real = await realpath(target)
  } catch {
    throw failure(404, '工作区目录不存在：' + target)
  }
  const info = await stat(real)
  if (!info.isDirectory()) throw failure(400, 'workspacePath 不是目录：' + target)
  return real
}

/** True when child resolves inside parent (Windows paths compare case-insensitively). */
function inside(parent, child) {
  const a = resolve(parent).toLowerCase().replace(/[\\/]+$/, '')
  const b = resolve(child).toLowerCase()
  return b === a || b.startsWith(a + sep) || b.startsWith(a + '/')
}

/** Quote one YAML scalar so the Host's small reader gets the exact string back. */
function yamlString(value) {
  return '"' + String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n') + '"'
}

/**
 * Raw frontmatter lines for every key renderSkillFile does not own (allowed-tools,
 * license, metadata...), so an overwrite edits the three managed keys instead of
 * rewriting the whole header. Continuation lines of a kept key come along.
 */
function frontmatterExtras(text) {
  const source = String(text ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const lines = source.split('\n')
  if (lines[0]?.trim() !== '---') return []
  let end = -1
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '---') { end = i; break }
  }
  if (end === -1) return []
  const owned = new Set(['name', 'description', 'whenToUse'])
  const extras = []
  let keep = false
  for (let i = 1; i < end; i += 1) {
    const row = lines[i]
    const head = /^([A-Za-z][\w-]*):/.exec(row)
    if (head !== null) {
      keep = !owned.has(head[1])
      if (keep) extras.push(row)
      continue
    }
    if (keep && (row.trim() === '' || /^\s/.test(row))) extras.push(row)
  }
  while (extras.length > 0 && extras[extras.length - 1].trim() === '') extras.pop()
  return extras
}

/** Compose a SKILL.md the Host will accept. */
function renderSkillFile(fields) {
  const lines = ['---', 'name: ' + yamlString(fields.name), 'description: ' + yamlString(fields.description)]
  if (fields.whenToUse) lines.push('whenToUse: ' + yamlString(fields.whenToUse))
  for (const extra of fields.extras ?? []) lines.push(extra)
  lines.push('---', '')
  const body = String(fields.body ?? '').replace(/\r\n?/g, '\n').replace(/^\n+/, '').trimEnd()
  lines.push(body || '# ' + fields.name, '')
  return lines.join('\n')
}

/** ---- mutations ------------------------------------------------------- */

async function saveSkill(payload, ctx) {
  const workspace = await resolveWorkspace(payload.workspacePath)
  const root = rootFor(workspace, payload.rootKey)
  const skillName = String(payload.name ?? '').trim()
  if (!SKILL_NAME.test(skillName)) throw failure(400, '技能名只能包含小写字母、数字和连字符，例如 my-skill')
  if (skillName.length > MAX_NAME_CHARS) throw failure(400, '技能名最长 ' + MAX_NAME_CHARS + ' 个字符，当前 ' + skillName.length + ' 个')
  const description = String(payload.description ?? '').trim()
  if (!description) throw failure(400, 'description 不能为空')
  const whenToUse = String(payload.whenToUse ?? '').trim()
  const body = String(payload.body ?? '')
  if (body.length > MAX_BODY_CHARS) throw failure(413, '正文过长：' + body.length + ' 字符，上限 ' + MAX_BODY_CHARS + ' 字符')

  // One name, one file: edit whatever already owns the name (a flat x.md included), otherwise
  // create <root>/<name>/SKILL.md. Writing a bundle next to a flat skill of the same name would
  // leave two entries fighting over one name, and editing a flat skill used to be impossible —
  // the "edit SKILL.md" menu item always tried to create a bundle and hit the flat guard.
  const existingSkill = await findSkill(root, skillName)
  if (existingSkill !== undefined && payload.overwrite !== true) {
    const where = existingSkill.kind === 'flat' ? '（' + basename(existingSkill.file) + '）' : ''
    throw failure(409, existingSkill.disabled
      ? '同名技能处于停用状态：' + skillName + where + '（先启用，或在它上面覆盖）'
      : '同名技能已存在：' + skillName + where + '（覆盖只替换描述与正文，其它 frontmatter 键保留）')
  }
  const bundleDir = join(root.dir, skillName)
  const file = existingSkill !== undefined ? existingSkill.file : join(bundleDir, 'SKILL.md')
  if (existingSkill === undefined && existsSync(bundleDir)) {
    const entries = await readdir(bundleDir).catch(() => [])
    if (entries.length > 0) throw failure(409, '同名目录已存在且不是技能：' + skillName)
  }

  const targetDir = dirname(file)
  await mkdir(targetDir, { recursive: true })
  const realRoot = await realpath(root.dir)
  const realDir = await realpath(targetDir)
  if (!inside(realRoot, realDir)) throw failure(400, '拒绝写入技能根之外的路径')
  const creating = existingSkill === undefined
    if (creating) {
    // A flat skill (x.md) pointing outside the root is invisible to the scan (it is a
    // symlink, not a file), so the guard below never runs for it. Refuse the name while
    // it is still free instead of leaving a write-through target behind.
    const flatCandidate = join(root.dir, skillName + '.md')
    if (existsSync(flatCandidate)) {
      const realFlat = await realpath(flatCandidate).catch(() => flatCandidate)
      if (!inside(realRoot, realFlat)) throw failure(400, '拒绝写入技能根之外的路径')
    }
  }
  if (!creating && existsSync(file)) {
    // A skill file that is a symlink out of the root would write through it.
    const realFile = await realpath(file)
    if (!inside(realRoot, realFile)) throw failure(400, '拒绝写入技能根之外的路径')
  }
  // Editing a disabled skill must not silently re-enable it: write back to the same file.
  const existing = creating ? '' : await readFile(file, 'utf8').catch(() => '')

  const text = renderSkillFile({ name: skillName, description, whenToUse, body, extras: frontmatterExtras(existing) })
  try {
    // 'wx' keeps "create only" atomic: two concurrent saves of one name would both pass the
    // findSkill check above and the second would silently replace the first.
    await writeFile(file, text, creating ? { encoding: 'utf8', flag: 'wx' } : 'utf8')
  } catch (error) {
    if (error && error.code === 'EEXIST') throw failure(409, '同名技能刚刚被创建：' + skillName)
    throw error
  }

  return {
    action: 'saved',
    overwritten: existing !== '',
    disabled: file.endsWith(DISABLED),
    skill: {
      name: skillName,
      rootKey: root.key,
      kind: existingSkill !== undefined ? existingSkill.kind : 'bundle',
      file
    },
    report: await report(workspace, ctx)
  }
}

async function deleteSkill(payload, ctx) {
  const workspace = await resolveWorkspace(payload.workspacePath)
  const root = rootFor(workspace, payload.rootKey)
  const skillName = String(payload.name ?? '').trim()
  if (!SKILL_NAME.test(skillName)) throw failure(400, '技能名不合法：' + skillName)

  const skill = await findSkill(root, skillName)
  if (skill === undefined) throw failure(404, '没有找到技能：' + skillName + '（' + root.label + '）')

  const realRoot = await realpath(root.dir)
  const realFile = await realpath(skill.file)
  if (!inside(realRoot, realFile)) throw failure(400, '拒绝删除技能根之外的路径')

  if (!existsSync(realFile)) throw failure(404, '技能文件已不存在：' + skill.file)
  if (skill.kind === 'bundle') {
    const bundleDir = dirname(realFile)
    if (!inside(realRoot, bundleDir) || resolve(bundleDir).toLowerCase() === resolve(realRoot).toLowerCase()) {
      throw failure(400, '拒绝删除技能根本身')
    }
    await rm(bundleDir, { recursive: true, force: false })
  } else {
    await unlink(realFile)
  }

  return { action: 'deleted', skill: { name: skillName, rootKey: root.key, file: skill.file }, report: await report(workspace, ctx) }
}

async function toggleSkill(payload, ctx) {
  const workspace = await resolveWorkspace(payload.workspacePath)
  const root = rootFor(workspace, payload.rootKey)
  const skillName = String(payload.name ?? '').trim()
  if (!SKILL_NAME.test(skillName)) throw failure(400, '技能名不合法：' + skillName)

  const skill = await findSkill(root, skillName)
  if (skill === undefined) throw failure(404, '没有找到技能：' + skillName + '（' + root.label + '）')

  const want = payload.disabled === undefined ? !skill.disabled : payload.disabled === true
  if (want === skill.disabled) {
    return { action: 'unchanged', skill: { name: skillName, rootKey: root.key, file: skill.file }, report: await report(workspace, ctx) }
  }

  const realRoot = await realpath(root.dir)
  const realFile = await realpath(skill.file)
  if (!inside(realRoot, realFile)) throw failure(400, '拒绝改动技能根之外的路径')
  if (skill.kind === 'bundle' && resolve(dirname(realFile)).toLowerCase() === resolve(realRoot).toLowerCase()) {
    throw failure(400, '拒绝改动技能根本身')
  }
  if (existsSync(skill.toggleTo)) throw failure(409, '同名文件已存在：' + skill.toggleTo)

  await rename(realFile, skill.toggleTo)
  return {
    action: want ? 'disabled' : 'enabled',
    skill: { name: skillName, rootKey: root.key, file: skill.toggleTo },
    from: skill.file,
    to: skill.toggleTo,
    report: await report(workspace, ctx)
  }
}

/**
 * Move (or copy) one skill into another skill root, or into another
 * Workspace's project root. The destination is always derived here, never
 * taken from the request, and an occupied destination is a 409 instead of an
 * overwrite.
 */
async function moveSkill(payload, ctx) {
  const workspace = await resolveWorkspace(payload.workspacePath)
  const root = rootFor(workspace, payload.rootKey)
  const skillName = String(payload.name ?? '').trim()
  if (!SKILL_NAME.test(skillName)) throw failure(400, '技能名不合法：' + skillName)

  const skill = await findSkill(root, skillName)
  if (skill === undefined) throw failure(404, '没有找到技能：' + skillName + '（' + root.label + '）')

  const copy = payload.mode === 'copy'
  const manualTarget = typeof payload.targetWorkspacePath === 'string' ? payload.targetWorkspacePath.trim() : ''
  let destination
  if (manualTarget !== '') {
    const targetWorkspace = await resolveWorkspace(manualTarget)
    destination = skillRoots(targetWorkspace)[0]
  } else {
    destination = rootFor(workspace, payload.toRootKey)
  }
  if (resolve(destination.dir).toLowerCase() === resolve(root.dir).toLowerCase()) {
    throw failure(400, '源和目标是同一个技能根')
  }

  const fileName = basename(skill.file)
  const destDir = skill.kind === 'bundle' ? join(destination.dir, skillName) : destination.dir
  const destFile = skill.kind === 'bundle'
    ? join(destDir, fileName)
    : join(destination.dir, skillName + '.md' + (skill.disabled ? DISABLED : ''))

  await mkdir(destination.dir, { recursive: true })
  const realDestRoot = await realpath(destination.dir)
  if (!inside(realDestRoot, resolve(destFile))) throw failure(400, '拒绝写入技能根之外的路径')
  if (existsSync(destFile)) throw failure(409, '目标已存在同名技能，已跳过：' + destFile)
  if (skill.kind === 'bundle' && existsSync(destDir)) {
    const leftover = await readdir(destDir).catch(() => [])
    if (leftover.length > 0) throw failure(409, '目标已存在同名目录，已跳过：' + destDir)
    // An empty placeholder directory would make rename() fail; drop it first.
    await rm(destDir, { recursive: true, force: true })
  }

  const realRoot = await realpath(root.dir)
  const realFile = await realpath(skill.file)
  if (!inside(realRoot, realFile)) throw failure(400, '拒绝搬动技能根之外的路径')
  if (resolve(destDir).toLowerCase().startsWith(resolve(dirname(realFile)).toLowerCase() + sep)) {
    throw failure(400, '目标不能是源技能的子目录')
  }

  if (copy) {
    if (skill.kind === 'bundle') await cp(dirname(realFile), destDir, { recursive: true, errorOnExist: true, force: false })
    else await cp(realFile, destFile, { errorOnExist: true, force: false })
  } else {
    try {
      if (skill.kind === 'bundle') await rename(dirname(realFile), destDir)
      else await rename(realFile, destFile)
    } catch (error) {
      if (error?.code !== 'EXDEV') throw error
      if (skill.kind === 'bundle') {
        await cp(dirname(realFile), destDir, { recursive: true, errorOnExist: true, force: false })
        await rm(dirname(realFile), { recursive: true, force: false })
      } else {
        await cp(realFile, destFile, { errorOnExist: true, force: false })
        await unlink(realFile)
      }
    }
  }

  const action = copy ? 'copied' : (manualTarget === '' ? 'moved' : 'transferred')
  return {
    action,
    skill: { name: skillName, rootKey: destination.key, file: destFile },
    from: skill.file,
    to: destFile,
    report: await report(workspace, ctx)
  }
}

/** ---- import ---------------------------------------------------------- */

/**
 * Skills found at one source path. A directory that is itself a skill imports as that one
 * bundle (its scripts and references come along); a directory of skills imports each child;
 * a *.md file imports as one flat skill. A SKILL.md picked on its own is treated as its
 * parent directory, because a bundle without its siblings is usually not what was wanted.
 */
async function importCandidates(real, info) {
  if (info.isDirectory()) {
    const single = skillFileIn(real)
    if (single !== undefined) return [{ file: single.file, kind: 'bundle', dir: real }]
    const entries = await readdir(real, { withFileTypes: true })
    const found = []
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      if (entry.isDirectory()) {
        const inner = skillFileIn(join(real, entry.name))
        if (inner !== undefined) found.push({ file: inner.file, kind: 'bundle', dir: join(real, entry.name) })
        continue
      }
      if (!entry.isFile()) continue
      const lower = entry.name.toLowerCase()
      const plain = lower.endsWith('.md' + DISABLED) ? entry.name.slice(0, -DISABLED.length) : entry.name
      if (!/\.md$/i.test(plain) || plain.toLowerCase() === 'readme.md') continue
      found.push({ file: join(real, entry.name), kind: 'flat' })
    }
    return found
  }
  if (info.isFile()) {
    const base = basename(real)
    if (/^skill\.md(?:\.disabled)?$/i.test(base)) return [{ file: real, kind: 'bundle', dir: dirname(real) }]
    if (/\.md$/i.test(base)) return [{ file: real, kind: 'flat' }]
  }
  return []
}

/** Read one candidate's frontmatter and decide whether the Host would accept it. */
async function inspectCandidate(candidate) {
  let text
  try {
    text = await readFile(candidate.file, 'utf8')
  } catch (error) {
    return { reason: '读不到文件：' + (error?.code ?? error) }
  }
  const fields = parseFrontmatter(text).fields
  const name = typeof fields.name === 'string' ? fields.name.trim() : ''
  const description = typeof fields.description === 'string' ? fields.description.trim() : ''
  if (!name) return { reason: 'frontmatter 里没有 name' }
  if (!SKILL_NAME.test(name)) return { name, reason: '技能名不合法："' + name + '"（只能小写字母、数字、连字符）' }
  if (name.length > MAX_NAME_CHARS) return { name, reason: '技能名 ' + name.length + ' 个字符，超过上限 ' + MAX_NAME_CHARS + ' 个' }
  if (!description) return { name, reason: 'frontmatter 里没有 description' }
  return { name, description, file: candidate.file, kind: candidate.kind, dir: candidate.dir }
}

/**
 * Copy skills from a path on this machine into one skill root.
 *
 * Imports are pure copies: the source is left untouched, a bundle keeps every file it had,
 * and a skill that is already present is skipped unless overwrite is set. Nothing is ever
 * written outside the root this module derived from the Workspace path.
 */
async function importSkill(payload, ctx) {
  const workspace = await resolveWorkspace(payload.workspacePath)
  const root = rootFor(workspace, payload.rootKey)
  const raw = String(payload.sourcePath ?? '').trim().replace(/^"(.*)"$/, '$1').trim()
  if (!raw) throw failure(400, 'sourcePath 不能为空')
  if (!/^(?:[A-Za-z]:[\\/]|\\\\|\/)/.test(raw)) throw failure(400, '源路径必须是绝对路径，例如 C:\\skills\\my-skill')
  let real
  try {
    real = await realpath(raw)
  } catch {
    throw failure(404, '源路径不存在：' + raw)
  }
  const info = await stat(real)
  const candidates = await importCandidates(real, info)
  if (candidates.length === 0) {
    throw failure(400, info.isDirectory()
      ? '这个目录里没有找到技能：需要 SKILL.md，或若干 *.md 文件，或包含技能的子目录'
      : '只能导入 SKILL.md、*.md 文件，或包含技能的目录')
  }
  if (candidates.length > MAX_IMPORT_ITEMS) {
    throw failure(400, '一次最多导入 ' + MAX_IMPORT_ITEMS + ' 个技能，当前 ' + candidates.length + ' 个')
  }

  await mkdir(root.dir, { recursive: true })
  const realRoot = await realpath(root.dir)
  const overwrite = payload.overwrite === true
  const items = []
  const seen = new Set()

  for (const candidate of candidates) {
    const found = await inspectCandidate(candidate)
    const label = found.name || basename(candidate.dir ?? candidate.file)
    if (found.reason) {
      items.push({ name: label, status: 'failed', from: candidate.file, reason: found.reason })
      continue
    }
    if (seen.has(found.name)) {
      items.push({ name: found.name, status: 'skipped', from: candidate.file, reason: '同一批里重名，只导入第一个' })
      continue
    }
    seen.add(found.name)

    const destDir = found.kind === 'bundle' ? join(root.dir, found.name) : root.dir
    const destFile = found.kind === 'bundle' ? join(destDir, 'SKILL.md') : join(root.dir, found.name + '.md')
    const existing = await findSkill(root, found.name)
    // Importing from the root you are importing into would delete the source before copying it.
    if (existing !== undefined && resolve(existing.file).toLowerCase() === resolve(found.file).toLowerCase()) {
      items.push({ name: found.name, status: 'skipped', from: found.file, to: existing.file, reason: '源和目标就是同一个文件' })
      continue
    }
    if (existing !== undefined && !overwrite) {
      const where = existing.kind === 'flat' ? '（' + basename(existing.file) + '）' : ''
      items.push({ name: found.name, status: 'skipped', from: found.file, to: existing.file, reason: '同名技能已存在于 ' + root.label + where })
      continue
    }

    try {
      // Only the parent is created here: creating destDir would make the swap below fail.
      await mkdir(root.dir, { recursive: true })
      if (found.kind === 'bundle') {
        // Copy beside the target and swap at the end: a half-copied bundle must never be left
        // looking like a skill, and a failed import must not have deleted the old one first.
        const stage = destDir + '.importing-' + Math.random().toString(36).slice(2, 8)
        try {
          await cp(found.dir, stage, { recursive: true, errorOnExist: true, force: false, dereference: true })
          // Imported skills land enabled: the Host only loads SKILL.md.
          if (found.file.endsWith(DISABLED)) await rename(join(stage, 'SKILL.md' + DISABLED), join(stage, 'SKILL.md'))
          if (existing !== undefined) await rm(dirname(existing.file), { recursive: true, force: true })
          await rename(stage, destDir)
        } catch (error) {
          await rm(stage, { recursive: true, force: true }).catch(() => {})
          throw error
        }
      } else {
        // Overwrite means replace the whole skill, whichever shape it had.
        if (existing !== undefined) {
          await rm(existing.kind === 'bundle' ? dirname(existing.file) : existing.file, { recursive: true, force: true })
        }
        await copyFile(found.file, destFile, COPY_EXCL)
      }
      const realDest = await realpath(destFile)
      if (!inside(realRoot, realDest)) {
        await rm(found.kind === 'bundle' ? destDir : destFile, { recursive: true, force: true })
        throw failure(400, '拒绝写入技能根之外的路径')
      }
      items.push({
        name: found.name,
        status: 'imported',
        kind: found.kind,
        from: found.file,
        to: destFile,
        overwritten: existing !== undefined
      })
    } catch (error) {
      const reason = error?.code === 'EEXIST' || error?.code === 'ENOTEMPTY'
        ? '目标位置已经存在同名文件或目录'
        : String(error?.message ?? error)
      items.push({ name: found.name, status: 'failed', from: found.file, to: destFile, reason })
    }
  }

  const count = (status) => items.filter((row) => row.status === status).length
  return {
    action: 'imported',
    rootKey: root.key,
    items,
    imported: count('imported'),
    skipped: count('skipped'),
    failed: count('failed'),
    report: await report(workspace, ctx)
  }
}

/** ---- routes ---------------------------------------------------------- */

/** GET /skill-scope?path=<absolute directory> -> JSON discovery report. */
function discover(ctx) {
  return async (request) => {
    const json = (payload, status) =>
      new Response(JSON.stringify(payload), {
        status: status ?? 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff'
        }
      })
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method not allowed' }, 405)
    const url = new URL(request.url, 'http://localhost')
    const target = url.searchParams.get('path') ?? ''
    if (!target) return json({ error: 'missing ?path=' }, 400)
    if (!/^(?:[A-Za-z]:[\\/]|\\\\|\/)/.test(target)) return json({ error: 'path must be absolute' }, 400)
    try {
      const real = await realpath(target)
      const info = await stat(real)
      if (!info.isDirectory()) return json({ error: 'not a directory: ' + target }, 400)
      return json(await report(real, ctx))
    } catch (error) {
      if (error?.code === 'ENOENT') return json({ error: 'workspace directory not found: ' + target }, 404)
      return json({ error: String(error?.message ?? error) }, 500)
    }
  }
}

/** Shared POST plumbing for the mutating routes. */
function mutation(ctx, handler) {
  return async (req, res) => {
    if (req.method !== 'POST') {
      jsonResponse(res, { error: 'method not allowed' }, 405)
      return
    }
    try {
      const payload = await readJsonBody(req)
      jsonResponse(res, await handler(payload ?? {}, ctx), 200)
    } catch (error) {
      const status = typeof error?.status === 'number' ? error.status : 500
      jsonResponse(res, { error: String(error?.message ?? error) }, status)
    }
  }
}

/** Register the routes for the lifetime of this plugin entry. */
export function apply(ctx) {
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: ROUTE_PATH,
        resource: discover(ctx)
      }),
    'skill-scope: discovery endpoint'
  )
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: SAVE_PATH,
        handler: mutation(ctx, saveSkill)
      }),
    'skill-scope: save endpoint'
  )
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: DELETE_PATH,
        handler: mutation(ctx, deleteSkill)
      }),
    'skill-scope: delete endpoint'
  )
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: TOGGLE_PATH,
        handler: mutation(ctx, toggleSkill)
      }),
    'skill-scope: toggle endpoint'
  )
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: MOVE_PATH,
        handler: mutation(ctx, moveSkill)
      }),
    'skill-scope: move endpoint'
  )
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: IMPORT_PATH,
        handler: mutation(ctx, importSkill)
      }),
    'skill-scope: import endpoint'
  )
}
