import { EventEmitter } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { apply } from '../lib/index.js'

// Pass a workspace path, or the script makes a throwaway one under the OS temp dir.
const WORKSPACE = process.argv[2] || (await mkdtemp(join(tmpdir(), 'skill-scope-smoke-')))
const routes = new Map()
apply({
  effect: (fn) => { fn() },
  webServer: { register: (shape) => { routes.set(shape.path, shape); return () => {} } }
})

let failed = 0
function check(label, condition, detail) {
  if (condition) { console.log('  ok   ' + label); return }
  failed += 1
  console.log('  FAIL ' + label + (detail === undefined ? '' : ' -> ' + JSON.stringify(detail)))
}

function fakeReq(method, body) {
  const req = new EventEmitter()
  req.method = method
  req.destroy = () => {}
  setImmediate(() => {
    if (body !== undefined) req.emit('data', Buffer.from(body, 'utf8'))
    req.emit('end')
  })
  return req
}

function fakeRes() {
  const res = { statusCode: 0, headers: {}, body: '' }
  res.writeHead = (status, headers) => { res.statusCode = status; Object.assign(res.headers, headers || {}) }
  res.end = (chunk) => { if (chunk) res.body += chunk; res.done = true }
  return res
}

async function post(path, payload) {
  const res = fakeRes()
  await routes.get(path).handler(fakeReq('POST', JSON.stringify(payload)), res)
  return { status: res.statusCode, json: JSON.parse(res.body || '{}') }
}

async function discover(path) {
  const request = new Request('http://localhost/skill-scope?path=' + encodeURIComponent(path))
  const response = await routes.get('/skill-scope').resource(request)
  return { status: response.status, json: await response.json() }
}

const TEMP = 'zz-smoke-temp'
const FLAT = 'zz-flat-temp'
const skillsDir = join(WORKSPACE, '.dsh', 'skills')
const agentsRoot = join(WORKSPACE, '.agents', 'skills')

// A generated workspace starts empty; seed one project skill so discovery has something to list.
if (!process.argv[2]) {
  await mkdir(join(skillsDir, 'zz-baseline'), { recursive: true })
  await writeFile(join(skillsDir, 'zz-baseline', 'SKILL.md'),
    ['---', 'name: zz-baseline', 'description: smoke fixture', '---', '', '# zz-baseline', ''].join('\n'), 'utf8')
}
// a crashed earlier run can leave fixtures behind; clear them before asserting
for (const leftover of [
  join(skillsDir, 'zz-move-temp'),
  join(agentsRoot, 'zz-move-temp'),
  join(skillsDir, 'zz-toggle-temp'),
  join(skillsDir, 'zz-shadow-temp'),
  join(agentsRoot, 'zz-shadow-temp.md'),
  join(tmpdir(), 'zz-other-ws-temp'),
  join(skillsDir, 'zz-clash-temp.md'),
  join(skillsDir, 'zz-race-temp')
]) {
  await rm(leftover, { recursive: true, force: true })
}

try {
  console.log('discovery')
  const before = await discover(WORKSPACE)
  check('GET 200', before.status === 200, before)
  const project = before.json.skills.filter((s) => s.scope === 'project')
  check('lists project skills', project.length > 0, before.json.skills.map((s) => s.name))
  check('every skill has name + description', before.json.skills.every((s) => s.name && s.description), before.json.skills)
  check('no duplicate winners', new Set(before.json.skills.map((s) => s.name)).size === before.json.skills.length, before.json.skills.map((s) => s.name))
  check('report names its parsing source', before.json.parsedBy === 'disk', before.json.parsedBy)
  check('registry audit degrades when the service is absent', before.json.registry && before.json.registry.available === false, before.json.registry)

  console.log('create')
  const created = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: TEMP,
    description: 'smoke test skill', whenToUse: 'only during tests',
    body: '# ' + TEMP + '\n\nhello\n'
  })
  check('200 saved', created.status === 200 && created.json.action === 'saved', created)
  const file = join(skillsDir, TEMP, 'SKILL.md')
  check('file exists', existsSync(file))
  const text = await readFile(file, 'utf8')
  check('frontmatter name quoted', text.startsWith('---\nname: "' + TEMP + '"'), text.slice(0, 120))
  check('report includes it', created.json.report.skills.some((s) => s.name === TEMP))

  console.log('conflict')
  const dup = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: TEMP, description: 'again', body: 'x'
  })
  check('409 on duplicate', dup.status === 409, dup)

  console.log('validation')
  const bad = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: '../evil', description: 'x', body: 'y'
  })
  check('400 on traversal name', bad.status === 400, bad)
  const badRoot = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'nope', name: 'fine-name', description: 'x', body: 'y'
  })
  check('400 on unknown root', badRoot.status === 400, badRoot)
  const badWs = await post('/skill-scope/save', {
    workspacePath: 'relative/path', rootKey: 'project-dsh', name: 'fine-name', description: 'x', body: 'y'
  })
  check('400 on relative workspace', badWs.status === 400, badWs)

  console.log('flat skill')
  const flatFile = join(skillsDir, FLAT + '.md')
  await writeFile(flatFile, '---\nname: "' + FLAT + '"\ndescription: "flat smoke"\n---\n\nbody\n', 'utf8')
  const withFlat = await discover(WORKSPACE)
  check('flat listed', withFlat.json.skills.some((s) => s.name === FLAT))
  const flatDelete = await post('/skill-scope/delete', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: FLAT
  })
  check('flat delete 200', flatDelete.status === 200, flatDelete)
  check('flat file gone', !existsSync(flatFile))
  check('skill dir untouched', existsSync(skillsDir))

  console.log('delete bundle')
  const removed = await post('/skill-scope/delete', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: TEMP
  })
  check('200 deleted', removed.status === 200 && removed.json.action === 'deleted', removed)
  check('dir gone', !existsSync(join(skillsDir, TEMP)))
  check('report no longer lists it', !removed.json.report.skills.some((s) => s.name === TEMP))

  console.log('delete missing')
  const again = await post('/skill-scope/delete', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: TEMP
  })
  check('404 on missing skill', again.status === 404, again)

  console.log('frontmatter preserved on overwrite')
  const EXTRA = 'zz-extra-temp'
  const extraDir = join(skillsDir, EXTRA)
  await mkdir(extraDir, { recursive: true })
  await writeFile(join(extraDir, 'SKILL.md'),
    '---\nname: "' + EXTRA + '"\ndescription: "before"\nallowed-tools: Read, Grep\nmetadata:\n  owner: smoke\n---\n\nold body\n', 'utf8')
  const overwritten = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: EXTRA,
    description: 'after', whenToUse: 'never', body: 'new body', overwrite: true
  })
  const extraText = await readFile(join(extraDir, 'SKILL.md'), 'utf8')
  check('200 on overwrite', overwritten.status === 200, overwritten)
  check('overwritten flag set', overwritten.json.overwritten === true, overwritten.json.overwritten)
  check('managed key updated', extraText.includes('description: "after"'), extraText.slice(0, 200))
  check('allowed-tools kept', extraText.includes('allowed-tools: Read, Grep'), extraText.slice(0, 260))
  check('nested block kept', extraText.includes('  owner: smoke'), extraText.slice(0, 260))

  console.log('folded scalar >-')
  const FOLD = 'zz-fold-temp'
  await writeFile(join(skillsDir, FOLD + '.md'),
    '---\nname: "' + FOLD + '"\ndescription: >-\n  folded across\n  two lines\n---\n\nbody\n', 'utf8')
  const folded = await discover(WORKSPACE)
  const foldedSkill = folded.json.skills.find((s) => s.name === FOLD)
  check('>- joins lines with spaces', foldedSkill !== undefined && foldedSkill.description === 'folded across two lines', foldedSkill && foldedSkill.description)

  console.log('truncation flag')
  const BIG = 'zz-big-temp'
  await writeFile(join(skillsDir, BIG + '.md'),
    '---\nname: "' + BIG + '"\ndescription: "big"\n---\n\n' + 'x'.repeat(41000) + '\n', 'utf8')
  const big = await discover(WORKSPACE)
  const bigSkill = big.json.skills.find((s) => s.name === BIG)
  check('truncated flagged', bigSkill !== undefined && bigSkill.truncated === true, bigSkill && bigSkill.truncated)
  check('bodyChars is the real length', bigSkill !== undefined && bigSkill.bodyChars >= 41000, bigSkill && bigSkill.bodyChars)
  check('body capped at the limit', bigSkill !== undefined && bigSkill.body.length <= 40050, bigSkill && bigSkill.body.length)

  console.log('symlink escape')
  const LINK = 'zz-link-temp'
  const outside = join(WORKSPACE, 'zz-outside-temp')
  await mkdir(outside, { recursive: true })
  let linked = true
  try {
    await symlink(outside, join(skillsDir, LINK), 'junction')
  } catch {
    linked = false
  }
  if (linked) {
    const escaped = await post('/skill-scope/save', {
      workspacePath: WORKSPACE, rootKey: 'project-dsh', name: LINK, description: 'escape', body: 'x'
    })
    check('400 on skill dir symlinked outside the root', escaped.status === 400, escaped)
    check('nothing written outside the root', !existsSync(join(outside, 'SKILL.md')))
  } else {
    console.log('  skip symlink escape (no junction privilege)')
  }

  console.log('toggle (disable / enable)')
  const TOG = 'zz-toggle-temp'
  const togDir = join(skillsDir, TOG)
  await mkdir(togDir, { recursive: true })
  await writeFile(join(togDir, 'SKILL.md'), '---\nname: "' + TOG + '"\ndescription: "toggle smoke"\n---\n\nbody\n', 'utf8')
  const off = await post('/skill-scope/toggle', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: TOG, disabled: true
  })
  check('200 on disable', off.status === 200 && off.json.action === 'disabled', off)
  check('file renamed to .disabled', !existsSync(join(togDir, 'SKILL.md')) && existsSync(join(togDir, 'SKILL.md.disabled')))
  const offSkill = off.json.report.skills.find((s) => s.name === TOG)
  check('report flags disabled', offSkill !== undefined && offSkill.disabled === true, offSkill)
  check('report keeps the skill listed', off.json.report.skills.some((s) => s.name === TOG))
  check('roots count disabledCount', off.json.report.roots.some((r) => r.disabledCount === 1), off.json.report.roots)
  const offAgain = await post('/skill-scope/toggle', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: TOG, disabled: true
  })
  check('toggle is idempotent', offAgain.status === 200 && offAgain.json.action === 'unchanged', offAgain)
  const offDiscover = await discover(WORKSPACE)
  check('disabled skill still discovered', offDiscover.json.skills.some((s) => s.name === TOG && s.disabled === true))
  const on = await post('/skill-scope/toggle', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: TOG, disabled: false
  })
  check('200 on enable', on.status === 200 && on.json.action === 'enabled', on)
  check('file restored', existsSync(join(togDir, 'SKILL.md')) && !existsSync(join(togDir, 'SKILL.md.disabled')))
  const toggMissing = await post('/skill-scope/toggle', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: 'zz-nope-temp', disabled: true
  })
  check('404 on toggling a missing skill', toggMissing.status === 404, toggMissing)

  console.log('disabled does not shadow')
  const SHADOW = 'zz-shadow-temp'
  const shadowDir = join(skillsDir, SHADOW)
  await mkdir(shadowDir, { recursive: true })
  await writeFile(join(shadowDir, 'SKILL.md'), '---\nname: "' + SHADOW + '"\ndescription: "project layer"\n---\n\nbody\n', 'utf8')
  await mkdir(agentsRoot, { recursive: true })
  await writeFile(join(agentsRoot, SHADOW + '.md'), '---\nname: "' + SHADOW + '"\ndescription: "agents layer"\n---\n\nbody\n', 'utf8')
  const shadowBefore = await discover(WORKSPACE)
  const winnerBefore = shadowBefore.json.skills.find((s) => s.name === SHADOW && !s.disabled)
  check('project layer wins while enabled', winnerBefore !== undefined && winnerBefore.rootKey === 'project-dsh', winnerBefore)
  await post('/skill-scope/toggle', { workspacePath: WORKSPACE, rootKey: 'project-dsh', name: SHADOW, disabled: true })
  const shadowAfter = await discover(WORKSPACE)
  const winnerAfter = shadowAfter.json.skills.find((s) => s.name === SHADOW && !s.disabled)
  check('agents layer wins after disabling project one', winnerAfter !== undefined && winnerAfter.rootKey === 'project-agents', winnerAfter)
  check('disabled copy stays visible', shadowAfter.json.skills.some((s) => s.name === SHADOW && s.disabled === true && s.rootKey === 'project-dsh'))

  console.log('save refuses a disabled duplicate')
  const dupDisabled = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: SHADOW, description: 'x', body: 'y'
  })
  check('409 when SKILL.md.disabled exists', dupDisabled.status === 409, dupDisabled)

  console.log('editing a disabled skill keeps it disabled')
  const editedOff = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: SHADOW,
    description: 'edited while off', body: 'edited', overwrite: true
  })
  check('200 when overwriting a disabled skill', editedOff.status === 200, editedOff)
  check('response says it is still disabled', editedOff.json.disabled === true, editedOff.json.disabled)
  check('the .disabled file was the target', existsSync(join(skillsDir, SHADOW, 'SKILL.md.disabled')) && !existsSync(join(skillsDir, SHADOW, 'SKILL.md')))
  const offText = await readFile(join(skillsDir, SHADOW, 'SKILL.md.disabled'), 'utf8')
  check('description updated in place', offText.includes('edited while off'), offText.slice(0, 160))

  console.log('move / copy between roots')
  const MOVE = 'zz-move-temp'
  const moveDir = join(skillsDir, MOVE)
  await mkdir(moveDir, { recursive: true })
  await writeFile(join(moveDir, 'SKILL.md'), '---\nname: "' + MOVE + '"\ndescription: "move smoke"\n---\n\nbody\n', 'utf8')
  const moved = await post('/skill-scope/move', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: MOVE, toRootKey: 'project-agents'
  })
  check('200 on move', moved.status === 200 && moved.json.action === 'moved', moved)
  check('source removed after move', !existsSync(moveDir))
  check('target created after move', existsSync(join(agentsRoot, MOVE, 'SKILL.md')))
  const sameRoot = await post('/skill-scope/move', {
    workspacePath: WORKSPACE, rootKey: 'project-agents', name: MOVE, toRootKey: 'project-agents'
  })
  check('400 when moving within one root', sameRoot.status === 400, sameRoot)
  const copied = await post('/skill-scope/move', {
    workspacePath: WORKSPACE, rootKey: 'project-agents', name: MOVE, toRootKey: 'project-dsh', mode: 'copy'
  })
  check('200 on copy', copied.status === 200 && copied.json.action === 'copied', copied)
  check('copy keeps the source', existsSync(join(agentsRoot, MOVE, 'SKILL.md')) && existsSync(join(moveDir, 'SKILL.md')))
  const clash = await post('/skill-scope/move', {
    workspacePath: WORKSPACE, rootKey: 'project-agents', name: MOVE, toRootKey: 'project-dsh'
  })
  check('409 when the target already has the skill', clash.status === 409, clash)
  check('clash left the target untouched', existsSync(join(moveDir, 'SKILL.md')))
  const moveBadRoot = await post('/skill-scope/move', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: MOVE, toRootKey: 'nope'
  })
  check('400 on unknown target root', moveBadRoot.status === 400, moveBadRoot)

  console.log('transfer to another workspace')
  const otherWs = join(tmpdir(), 'zz-other-ws-temp')
  await rm(otherWs, { recursive: true, force: true })
  await mkdir(join(otherWs, '.dsh', 'skills'), { recursive: true })
  const transferred = await post('/skill-scope/move', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: MOVE, targetWorkspacePath: otherWs
  })
  check('200 on transfer', transferred.status === 200 && transferred.json.action === 'transferred', transferred)
  check('transfer removed the source', !existsSync(moveDir))
  check('transfer wrote into the other workspace', existsSync(join(otherWs, '.dsh', 'skills', MOVE, 'SKILL.md')))
  const transferredAgain = await post('/skill-scope/move', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: MOVE, targetWorkspacePath: otherWs
  })
  check('404 once the source is gone', transferredAgain.status === 404, transferredAgain)

  console.log('report carries workspace targets')
  const withTargets = await discover(WORKSPACE)
  check('workspaces is an array', Array.isArray(withTargets.json.workspaces), typeof withTargets.json.workspaces)
  check('targets never include the current workspace', !withTargets.json.workspaces.some((w) => w.path === WORKSPACE), withTargets.json.workspaces)

  console.log('create safety')
  const CLASH = 'zz-clash-temp'
  await writeFile(join(skillsDir, CLASH + '.md'), '---\nname: "' + CLASH + '"\ndescription: "flat first"\n---\n\nbody\n', 'utf8')
  const flatClash = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: CLASH, description: 'bundle second', body: 'x'
  })
  check('409 when a flat skill owns the name', flatClash.status === 409, flatClash)
  check('409 names the flat file', /zz-clash-temp\.md/.test(flatClash.json.error || ''), flatClash.json)
  check('no bundle written next to the flat skill', !existsSync(join(skillsDir, CLASH)))

  // Editing used to always target <name>/SKILL.md, so "edit SKILL.md" on a flat skill hit the
  // flat guard above and could never save. It must write the owning file in place instead.
  const flatEdit = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: CLASH, description: 'flat edited',
    whenToUse: 'when edited', body: '# edited\n\nnew body', overwrite: true
  })
  check('editing a flat skill succeeds', flatEdit.status === 200, flatEdit)
  check('it reports the flat kind', flatEdit.json.skill && flatEdit.json.skill.kind === 'flat', flatEdit.json)
  const flatText = await readFile(join(skillsDir, CLASH + '.md'), 'utf8')
  check('flat file kept its path and new body', /new body/.test(flatText) && /flat edited/.test(flatText), flatText.slice(0, 200))
  check('still no bundle beside the flat skill', !existsSync(join(skillsDir, CLASH)))
  const flatOff = await post('/skill-scope/toggle', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: CLASH, disabled: true
  })
  check('flat skill toggles off', flatOff.status === 200 && existsSync(join(skillsDir, CLASH + '.md.disabled')), flatOff)
  const flatEditOff = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: CLASH, description: 'while off', body: '# off\n\nstill off', overwrite: true
  })
  check('editing a disabled flat skill stays disabled', flatEditOff.status === 200 && flatEditOff.json.disabled === true, flatEditOff)
  check('no SKILL.md appeared while editing the disabled flat skill', !existsSync(join(skillsDir, CLASH)))
  await post('/skill-scope/toggle', { workspacePath: WORKSPACE, rootKey: 'project-dsh', name: CLASH, disabled: false })
  const flatOnce = (await discover(WORKSPACE)).json.skills.filter((s) => s.name === CLASH)
  check('the edited flat skill lists exactly once', flatOnce.length === 1, flatOnce)

  const linkName = 'zz-filelink-temp'
  const outsideFlat = join(WORKSPACE, 'zz-outside-flat.md')
  await writeFile(outsideFlat, '---\nname: "' + linkName + '"\ndescription: "outside"\n---\n\noutside body\n', 'utf8')
  let linkSave = null
  try {
    await symlink(outsideFlat, join(skillsDir, linkName + '.md'), 'file')
    linkSave = await post('/skill-scope/save', {
      workspacePath: WORKSPACE, rootKey: 'project-dsh', name: linkName, description: 'x', body: 'hacked', overwrite: true
    })
  } catch (error) {
    console.log('  skip symlinked flat file (needs symlink privilege): ' + (error && error.code))
  }
  if (linkSave) {
    check('400 writing through a symlinked flat file', linkSave.status === 400, linkSave)
    check('the file outside the root is untouched', !/hacked/.test(await readFile(outsideFlat, 'utf8')))
  }

    // Junction fallback: creating a file symlink needs a privilege the runner may withhold,
  // but a junction needs none and still gives a write-through target named <name>.md.
  const jName = 'zz-junction-flat'
  const jOutside = join(WORKSPACE, 'zz-outside-junction')
  await mkdir(jOutside, { recursive: true })
  let junctioned = true
  try {
    await symlink(jOutside, join(skillsDir, jName + '.md'), 'junction')
  } catch (error) {
    junctioned = false
    console.log('  skip junction flat skill: ' + (error && error.code))
  }
  if (junctioned) {
    const jSave = await post('/skill-scope/save', {
      workspacePath: WORKSPACE, rootKey: 'project-dsh', name: jName, description: 'x', body: 'hacked'
    })
    check('400 on a flat name that is a junction out of the root', jSave.status === 400, jSave)
    check('nothing written into the junction target', !existsSync(join(jOutside, 'SKILL.md')))
  }

  const longName = 'zz-' + 'a'.repeat(80)
  const tooLong = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: longName, description: 'x', body: 'y'
  })
  check('400 on an over-long name', tooLong.status === 400, tooLong)
  check('name limit is explained', /64/.test(tooLong.json.error || ''), tooLong.json)

  const tooBig = await post('/skill-scope/save', {
    workspacePath: WORKSPACE, rootKey: 'project-dsh', name: 'zz-huge-temp',
    description: 'x', body: 'x'.repeat(40001)
  })
  check('413 on an over-long body', tooBig.status === 413, tooBig)
  check('413 carries the numbers', /40001/.test(tooBig.json.error || '') && /40000/.test(tooBig.json.error || ''), tooBig.json)
  check('nothing written on 413', !existsSync(join(skillsDir, 'zz-huge-temp')))

  const RACE = 'zz-race-temp'
  const race = await Promise.all([
    post('/skill-scope/save', { workspacePath: WORKSPACE, rootKey: 'project-dsh', name: RACE, description: 'one', body: 'first body' })
      .then((row) => ({ row, body: 'first body' })),
    post('/skill-scope/save', { workspacePath: WORKSPACE, rootKey: 'project-dsh', name: RACE, description: 'two', body: 'second body' })
      .then((row) => ({ row, body: 'second body' }))
  ])
  const won = race.filter((item) => item.row.status === 200)
  const lost = race.filter((item) => item.row.status === 409)
  check('exactly one concurrent create wins', won.length === 1 && lost.length === 1, race.map((item) => item.row.status))
  const raceText = existsSync(join(skillsDir, RACE, 'SKILL.md')) ? await readFile(join(skillsDir, RACE, 'SKILL.md'), 'utf8') : ''
  check('the file keeps the winner body', won.length === 1 && raceText.includes(won[0].body), raceText.slice(0, 160))
  console.log('import from a local path')
  const src = join(tmpdir(), 'zz-import-src')
  const emptyDir = join(tmpdir(), 'zz-import-empty')
  await rm(src, { recursive: true, force: true })
  await rm(emptyDir, { recursive: true, force: true })
  await mkdir(join(src, 'one'), { recursive: true })
  await writeFile(join(src, 'one', 'SKILL.md'), '---\nname: "zz-import-one"\ndescription: "imported bundle"\n---\n\n# one\n', 'utf8')
  await writeFile(join(src, 'one', 'extra.txt'), 'sidecar\n', 'utf8')
  await mkdir(join(src, 'two'), { recursive: true })
  await writeFile(join(src, 'two', 'SKILL.md'), '---\nname: "zz-import-two"\ndescription: "second bundle"\n---\n\n# two\n', 'utf8')
  await mkdir(join(src, 'off'), { recursive: true })
  await writeFile(join(src, 'off', 'SKILL.md.disabled'), '---\nname: "zz-import-off"\ndescription: "was disabled"\n---\n\n# off\n', 'utf8')
  await writeFile(join(src, 'flat.md'), '---\nname: "zz-import-flat"\ndescription: "flat import"\n---\n\n# flat\n', 'utf8')
  await mkdir(join(src, 'bad'), { recursive: true })
  await writeFile(join(src, 'bad', 'SKILL.md'), '---\ndescription: "no name here"\n---\n\nbody\n', 'utf8')
  await mkdir(emptyDir, { recursive: true })

  const bulk = await post('/skill-scope/import', { workspacePath: WORKSPACE, rootKey: 'project-dsh', sourcePath: src })
  check('200 on bulk import', bulk.status === 200 && bulk.json.action === 'imported', bulk.status)
  check('three bundles and one flat imported', bulk.json.imported === 4, bulk.json.items)
  check('one bad candidate is reported, not fatal', bulk.json.failed === 1 && /name/.test((bulk.json.items.find((row) => row.status === 'failed') || {}).reason || ''), bulk.json.items)
  check('bundle sidecar came along', existsSync(join(skillsDir, 'zz-import-one', 'extra.txt')))
  check('disabled source lands enabled', existsSync(join(skillsDir, 'zz-import-off', 'SKILL.md')) && !existsSync(join(skillsDir, 'zz-import-off', 'SKILL.md.disabled')))
  check('flat source lands as <name>.md', existsSync(join(skillsDir, 'zz-import-flat.md')))
  const leftovers = (await readdir(skillsDir)).filter((name) => name.includes('.importing-'))
  check('no staging directory left behind', leftovers.length === 0, leftovers)

  const reimport = await post('/skill-scope/import', { workspacePath: WORKSPACE, rootKey: 'project-dsh', sourcePath: src })
  check('re-import skips what is already there', reimport.status === 200 && reimport.json.imported === 0 && reimport.json.skipped === 4, reimport.json)
  check('skip reason names the root', /项目/.test((reimport.json.items.find((row) => row.status === 'skipped') || {}).reason || ''), reimport.json.items)

  await writeFile(join(src, 'one', 'SKILL.md'), '---\nname: "zz-import-one"\ndescription: "updated by overwrite"\n---\n\n# one v2\n', 'utf8')
  const replaced = await post('/skill-scope/import', { workspacePath: WORKSPACE, rootKey: 'project-dsh', sourcePath: join(src, 'one'), overwrite: true })
  check('200 on overwrite import', replaced.status === 200 && replaced.json.imported === 1, replaced.json)
  const oneText = await readFile(join(skillsDir, 'zz-import-one', 'SKILL.md'), 'utf8')
  check('overwrite replaced the bundle body', oneText.includes('# one v2'), oneText.slice(0, 120))

  const flatOnly = await post('/skill-scope/import', { workspacePath: WORKSPACE, rootKey: 'project-agents', sourcePath: join(src, 'flat.md') })
  check('single file import lands in the chosen root', flatOnly.status === 200 && existsSync(join(agentsRoot, 'zz-import-flat.md')), flatOnly.json)
  const shadowReport = await discover(WORKSPACE)
  check('lower-priority import shows up as shadowed', shadowReport.json.shadowed.some((row) => row.name === 'zz-import-flat'), shadowReport.json.shadowed)

  const missingSrc = await post('/skill-scope/import', { workspacePath: WORKSPACE, rootKey: 'project-dsh', sourcePath: join(tmpdir(), 'zz-import-nope') })
  check('404 when the source does not exist', missingSrc.status === 404, missingSrc)
  const relative = await post('/skill-scope/import', { workspacePath: WORKSPACE, rootKey: 'project-dsh', sourcePath: 'src/skills' })
  check('400 on a relative source path', relative.status === 400, relative)
  const nothing = await post('/skill-scope/import', { workspacePath: WORKSPACE, rootKey: 'project-dsh', sourcePath: emptyDir })
  check('400 on a folder with no skills', nothing.status === 400, nothing)

  const selfImport = await post('/skill-scope/import', { workspacePath: WORKSPACE, rootKey: 'project-dsh', sourcePath: join(skillsDir, 'zz-import-one', 'SKILL.md'), overwrite: true })
  check('importing a skill onto itself is skipped, not destructive', selfImport.status === 200 && selfImport.json.skipped === 1 && existsSync(join(skillsDir, 'zz-import-one', 'SKILL.md')), selfImport.json)

  console.log('registry audit')
  const auditRoutes = new Map()
  apply({
    effect: (fn) => { fn() },
    webServer: { register: (shape) => { auditRoutes.set(shape.path, shape); return () => {} } },
    get: (label) => (label === 'skills'
      ? {
          snapshot: async () => ({
            complete: true,
            skills: [{ name: 'zz-import-one' }, { name: 'zz-registry-only' }]
          })
        }
      : undefined)
  })
  const auditedResponse = await auditRoutes.get('/skill-scope').resource(new Request('http://localhost/skill-scope?path=' + encodeURIComponent(WORKSPACE)))
  const audited = await auditedResponse.json()
  check('registry audit reports availability', audited.registry.available === true && audited.registry.complete === true, audited.registry)
  check('registry-only skills are listed', audited.registry.onlyInRegistry.includes('zz-registry-only'), audited.registry)
  check('disk-only skills are listed', audited.registry.onlyOnDisk.length > 0 && !audited.registry.onlyOnDisk.includes('zz-import-one'), audited.registry.onlyOnDisk)
  check('agreement is empty when both sides match', audited.registry.onlyInRegistry.length === 1 && audited.registry.count === 2, audited.registry)

  const brokenRoutes = new Map()
  apply({
    effect: (fn) => { fn() },
    webServer: { register: (shape) => { brokenRoutes.set(shape.path, shape); return () => {} } },
    get: (label) => (label === 'skills' ? { snapshot: async () => { throw new Error('registry down') } } : undefined)
  })
  const brokenResponse = await brokenRoutes.get('/skill-scope').resource(new Request('http://localhost/skill-scope?path=' + encodeURIComponent(WORKSPACE)))
  const broken = await brokenResponse.json()
  check('a failing registry never breaks the panel', brokenResponse.status === 200 && broken.skills.length > 0 && broken.registry.error === 'registry down', broken.registry)

  console.log('method guard')
  const res = fakeRes()
  await routes.get('/skill-scope/save').handler(fakeReq('GET'), res)
  check('405 on GET mutation', res.statusCode === 405, res.statusCode)
  for (const path of ['/skill-scope/toggle', '/skill-scope/move', '/skill-scope/import']) {
    const guarded = fakeRes()
    await routes.get(path).handler(fakeReq('GET'), guarded)
    check('405 on GET ' + path, guarded.statusCode === 405, guarded.statusCode)
  }
} finally {
  await rm(join(skillsDir, TEMP), { recursive: true, force: true })
  await rm(join(skillsDir, FLAT + '.md'), { force: true })
  await rm(join(skillsDir, 'zz-extra-temp'), { recursive: true, force: true })
  await rm(join(skillsDir, 'zz-fold-temp.md'), { force: true })
  await rm(join(skillsDir, 'zz-big-temp.md'), { force: true })
  await rm(join(skillsDir, 'zz-link-temp'), { force: true })
  await rm(join(WORKSPACE, 'zz-outside-temp'), { recursive: true, force: true })
  await rm(join(skillsDir, 'zz-toggle-temp'), { recursive: true, force: true })
  await rm(join(skillsDir, 'zz-shadow-temp'), { recursive: true, force: true })
  await rm(join(agentsRoot, 'zz-shadow-temp.md'), { force: true })
  await rm(join(agentsRoot, 'zz-move-temp'), { recursive: true, force: true })
  await rm(join(skillsDir, 'zz-clash-temp.md'), { force: true })
  await rm(join(skillsDir, 'zz-clash-temp.md.disabled'), { force: true })
  await rm(join(skillsDir, 'zz-clash-temp'), { recursive: true, force: true })
  await rm(join(skillsDir, 'zz-filelink-temp.md'), { force: true })
  await rm(join(WORKSPACE, 'zz-outside-flat.md'), { force: true })
  await rm(join(skillsDir, 'zz-move-temp'), { recursive: true, force: true })
  await rm(join(tmpdir(), 'zz-other-ws-temp'), { recursive: true, force: true })
  await rm(join(skillsDir, 'zz-clash-temp.md'), { force: true })
  await rm(join(skillsDir, 'zz-race-temp'), { recursive: true, force: true })
  await rm(join(tmpdir(), 'zz-import-src'), { recursive: true, force: true })
  await rm(join(tmpdir(), 'zz-import-empty'), { recursive: true, force: true })
  await rm(join(skillsDir, 'zz-import-one'), { recursive: true, force: true })
  await rm(join(skillsDir, 'zz-import-two'), { recursive: true, force: true })
  await rm(join(skillsDir, 'zz-import-off'), { recursive: true, force: true })
  await rm(join(skillsDir, 'zz-import-flat.md'), { force: true })
  await rm(join(agentsRoot, 'zz-import-flat.md'), { force: true })
  await rm(join(skillsDir, 'zz-import-flat.md.disabled'), { force: true })
}

console.log(failed === 0 ? '\nALL PASS' : '\n' + failed + ' FAILED')
process.exit(failed === 0 ? 0 : 1)
