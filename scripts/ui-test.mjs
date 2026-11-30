import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

/*
 * A tiny DOM is enough to drive lib/client.js without a browser: the bundle only touches
 * createElement / appendChild / classList / addEventListener / a little geometry. This lets
 * the panel's own behaviour (validation, edit mode, Esc, confirm) be asserted in CI instead
 * of being checked by hand in the GUI.
 */

const here = dirname(fileURLToPath(import.meta.url))
const source = await readFile(join(here, '..', 'lib', 'client.js'), 'utf8')

let failures = 0
function check(label, condition, detail) {
  if (condition) { console.log('  ok   ' + label); return }
  failures += 1
  console.log('  FAIL ' + label + (detail === undefined ? '' : ' -> ' + JSON.stringify(String(detail))))
}

class Node {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase()
    this.children = []
    this.childNodes = this.children
    this.parentNode = null
    this.attributes = new Map()
    this.className = ''
    this._text = ''
    this.style = { cssText: '', display: '' }
    this.hidden = false
    this.value = ''
    this.disabled = false
    this.readOnly = false
    this.spellcheck = true
    this.type = ''
    this.placeholder = ''
    this._listeners = new Map()
    this.classList = {
      add: (name) => { const set = new Set(this.className.split(' ').filter(Boolean)); set.add(name); this.className = [...set].join(' ') },
      remove: (name) => { const set = new Set(this.className.split(' ').filter(Boolean)); set.delete(name); this.className = [...set].join(' ') },
      contains: (name) => this.className.split(' ').includes(name)
    }
  }
  get textContent() {
    if (this.children.length === 0) return this._text
    return this.children.map((child) => child.textContent).join('')
  }
  set textContent(value) {
    this._text = String(value === undefined || value === null ? '' : value)
    for (const child of this.children) child.parentNode = null
    this.children.length = 0
  }
  appendChild(child) {
    if (this.textContent && this.children.length === 0) { /* keep text node semantics simple */ }
    child.parentNode = this
    this.children.push(child)
    return child
  }
  insertBefore(child, before) {
    const index = this.children.indexOf(before)
    child.parentNode = this
    if (index < 0) this.children.push(child)
    else this.children.splice(index, 0, child)
    return child
  }
  remove() {
    if (this.parentNode) {
      const index = this.parentNode.children.indexOf(this)
      if (index >= 0) this.parentNode.children.splice(index, 1)
      this.parentNode = null
    }
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)) }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null }
  removeAttribute(name) { this.attributes.delete(name) }
  addEventListener(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, [])
    this._listeners.get(type).push(fn)
  }
  removeEventListener(type, fn) {
    const list = this._listeners.get(type) || []
    const index = list.indexOf(fn)
    if (index >= 0) list.splice(index, 1)
  }
  dispatch(type, event) {
    const payload = Object.assign({ type, target: this, preventDefault() {}, stopPropagation() {} }, event)
    for (const fn of [...(this._listeners.get(type) || [])]) fn.call(this, payload)
    if (this.parentNode && payload.bubbles !== false) { /* no parent bubbling needed */ }
    return payload
  }
  click() { this.dispatch('click', {}) }
  attachShadow() {
    const root = new Node('#shadow-root')
    root.host = this
    this.shadowRoot = root
    return root
  }
  focus() { document.activeElement = this }
  blur() { if (document.activeElement === this) document.activeElement = null }
  scrollIntoView() {}
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 100, height: 20 } }
  get isConnected() {
    let node = this
    while (node.parentNode) node = node.parentNode
    return node === document.body || node === document
  }
  querySelectorAll(selector) {
    const text = selector.trim()
    const byClass = text.startsWith('.')
    const wanted = byClass ? text.slice(1).split('.') : text.toUpperCase()
    const hits = []
    const walk = (node) => {
      for (const child of node.children) {
        if (byClass ? wanted.every((name) => child.className.split(' ').includes(name)) : child.tagName === wanted) hits.push(child)
        walk(child)
      }
    }
    walk(this)
    return hits
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null }
}

const document = new Node('#document')
document.body = new Node('body')
document.body.parentNode = document
document.createElement = (tag) => new Node(tag)
document.createTextNode = (text) => { const node = new Node('#text'); node.textContent = String(text); return node }
document.activeElement = null

const state = {
  report: null,
  calls: []
}

const fetch = async (url, init) => {
  const method = (init && init.method) || 'GET'
  state.calls.push({ url, method, body: init && init.body ? JSON.parse(init.body) : null })
  if (method === 'GET') return { ok: true, status: 200, json: async () => state.report }
  const payload = JSON.parse(init.body)
  const reply = url.endsWith('/import')
    ? (state.onImport
      ? state.onImport(payload)
      : { action: 'imported', items: [], imported: 0, skipped: 0, failed: 0, report: state.report })
    : (state.onSave ? state.onSave(payload) : { action: 'saved', report: state.report })
  if (reply.status && reply.status >= 400) {
    return { ok: false, status: reply.status, json: async () => ({ error: reply.error }) }
  }
  return { ok: true, status: 200, json: async () => reply }
}

const sandbox = {
  window: {
    innerWidth: 1400,
    innerHeight: 900,
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    __ModuleLoader__: { load: (definition) => { sandbox.loaded = definition } }
  },
  document,
  navigator: {},
  fetch,
  setTimeout,
  clearTimeout,
  console,
  Request,
  Response,
  URL
}
sandbox.window.document = document
vm.createContext(sandbox)
vm.runInContext(source, sandbox, { filename: 'client.js' })

const mod = sandbox.loaded.factory(() => { throw new Error('no requires expected') })
let registration = null
mod.apply({
  get: (name) => (name === 'contextMenus' ? { register: (shape) => { registration = shape; return () => {} } } : undefined),
  effect: (fn) => fn()
})

const skill = (name, extra) => Object.assign({
  name,
  description: name + ' does things',
  whenToUse: '',
  body: '# ' + name + '\n\nbody of ' + name,
  root: '项目 .dsh/skills',
  rootKey: 'project-dsh',
  scope: 'project',
  kind: 'bundle',
  file: 'E:\\demo\\proj\\.dsh\\skills\\' + name + '\\SKILL.md',
  disabled: false
}, extra || {})

const baseReport = {
  workspace: { path: 'E:\\demo\\proj', title: 'proj' },
  projectRoot: 'E:\\demo\\proj',
  projectIsWorkspace: true,
  roots: [
    { key: 'project-dsh', dir: 'E:\\demo\\proj\\.dsh\\skills', label: '项目 .dsh/skills', scope: 'project', exists: true, count: 2, disabledCount: 1 },
    { key: 'user-dsh', dir: 'C:\\Users\\demo\\.dsh\\skills', label: '全局 .dsh/skills', scope: 'user', exists: true, count: 1, disabledCount: 0 }
  ],
  skills: [skill('alpha'), skill('beta', { disabled: true }), skill('gamma', { rootKey: 'user-dsh', scope: 'user', root: '全局 .dsh/skills', file: 'C:\\Users\\demo\\.dsh\\skills\\gamma\\SKILL.md' })],
  shadowed: [],
  errors: [],
  workspaces: []
}
state.report = baseReport

const shadow = () => document.body.children[0].shadowRoot
const list = () => shadow().querySelector('.list')
const byText = (root, selector, text) => root.querySelectorAll(selector).find((node) => node.textContent === text)
const formOf = () => shadow().querySelector('.form')
const inputsOf = (root) => root.querySelectorAll('input')
const textareaOf = (root) => root.querySelectorAll('textarea')[0]
const saveButton = (root) => root.querySelectorAll('button').find((node) => /保存|覆盖保存/.test(node.textContent))

console.log('open panel from the context menu entry')
const entry = registration.resolve({ path: 'E:\\demo\\proj', displayTitle: 'proj' })[0]
entry.run()
await new Promise((resolve) => setTimeout(resolve, 30))
check('panel is visible', document.body.children[0].style.display === '', document.body.children[0].style.display)
check('one card per skill', list().querySelectorAll('.card').length === 3, list().querySelector('.card') && list().querySelectorAll('.card').length)
check('chips mention counts', /项目/.test(shadow().querySelector('.chips').textContent), shadow().querySelector('.chips').textContent)

console.log('card menu')
const cardZero = list().querySelectorAll('.card')[0]
const trigger = cardZero.querySelector('.more') || cardZero.querySelectorAll('button').at(-1)
trigger.click()
const menu = shadow().querySelector('.menu')
check('menu opens', menu !== null)
const labels = menu ? menu.querySelectorAll('.mi').map((node) => node.textContent) : []
check('menu offers edit', labels.some((text) => text.includes('编辑 SKILL.md')), labels)
check('menu offers toggle', labels.some((text) => text.includes('停用技能')), labels)
check('menu still offers remove', labels.some((text) => text.includes('移除')), labels)

console.log('edit mode')
menu.querySelectorAll('.mi').find((node) => node.textContent.includes('编辑 SKILL.md')).click()
const form = formOf()
check('form opens in edit mode', form !== null && /编辑 alpha/.test(form.querySelector('h3').textContent), form && form.querySelector('h3').textContent)
const nameInput = inputsOf(form)[0]
check('name is prefilled', nameInput.value === 'alpha', nameInput.value)
check('name is locked', nameInput.readOnly === true)
check('description is prefilled', inputsOf(form)[1].value === 'alpha does things', inputsOf(form)[1].value)
check('body is prefilled', textareaOf(form).value.includes('body of alpha'), textareaOf(form).value)
const destText = form.querySelector('.dest').textContent
check('destination is shown', /SKILL\.md/.test(destText), destText)
check('destination is the file that owns the skill', destText === '写入 ' + baseReport.skills[0].file, destText)
const noWarn = form.querySelector('.note.warn')
check('edit form has no clash banner', noWarn === null || noWarn.hidden === true, noWarn && noWarn.hidden)

console.log('save in edit mode')
state.onSave = (payload) => {
  const next = JSON.parse(JSON.stringify(baseReport))
  next.skills[0].description = payload.description
  return { action: 'saved', overwritten: true, report: next }
}
inputsOf(form)[1].value = 'changed description'
inputsOf(form)[1].dispatch('input', {})
saveButton(form).click()
await new Promise((resolve) => setTimeout(resolve, 30))
const saveCall = state.calls.filter((call) => call.url.endsWith('/save')).at(-1)
check('save posted', saveCall !== undefined, state.calls)
check('edit save asks to overwrite', saveCall && saveCall.body.overwrite === true, saveCall && saveCall.body.overwrite)
check('form closes after save', formOf() === null)
check('card list is fresh', list().querySelectorAll('.card').length === 3)
check('notice confirms the save', /已保存/.test(shadow().querySelector('.notice').textContent), shadow().querySelector('.notice').textContent)

console.log('create mode validation')
shadow().querySelector('.addbtn').click()
const createForm = formOf()
check('create form opens', createForm !== null && /新建技能/.test(createForm.querySelector('h3').textContent))
const cName = inputsOf(createForm)[0]
const cDesc = inputsOf(createForm)[1]
const cHint = createForm.querySelectorAll('.hint')[0]
check('body heading follows the default name', textareaOf(createForm).value.startsWith('# my-skill'), textareaOf(createForm).value)
cName.value = 'Bad_Name'
cName.dispatch('input', {})
check('bad name is explained in place', cHint.className.includes('bad') && /只能用/.test(cHint.textContent), cHint.textContent)
check('save stays clickable', saveButton(createForm).disabled === false)
saveButton(createForm).click()
check('saving a bad name explains why', /只能用/.test(createForm.querySelector('.err').textContent), createForm.querySelector('.err').textContent)
cName.value = 'delta'
cName.dispatch('input', {})
check('hint clears when the name is valid', !cHint.className.includes('bad'), cHint.className)
check('body heading follows the typed name', textareaOf(createForm).value.startsWith('# delta'), textareaOf(createForm).value)
saveButton(createForm).click()
check('empty description is refused', /描述不能为空/.test(createForm.querySelector('.err').textContent), createForm.querySelector('.err').textContent)
cName.value = 'x'.repeat(70)
cName.dispatch('input', {})
saveButton(createForm).click()
check('over-long name is refused with the limit', /64/.test(createForm.querySelector('.err').textContent), createForm.querySelector('.err').textContent)

console.log('clash banner')
cName.value = 'alpha'
cName.dispatch('input', {})
const clashNote = createForm.querySelector('.note.warn')
check('clash banner appears', clashNote !== null && clashNote.hidden === false, clashNote && clashNote.textContent)
check('clash explains the overwrite', /其它 frontmatter 键保留/.test(clashNote.textContent), clashNote.textContent)
check('save button relabels', /覆盖保存/.test(saveButton(createForm).textContent), saveButton(createForm).textContent)
cDesc.value = 'replaced'
cDesc.dispatch('input', {})
saveButton(createForm).click()
const dialog = shadow().querySelector('.dialog')
check('overwrite asks before writing', dialog !== null && /覆盖已有技能/.test(dialog.textContent), dialog && dialog.textContent)
const dialogGo = dialog.querySelectorAll('button').find((node) => /覆盖保存/.test(node.textContent))
state.onSave = (payload) => {
  const next = JSON.parse(JSON.stringify(baseReport))
  next.skills[0].description = payload.description
  return { action: 'saved', overwritten: true, report: next }
}
dialogGo.click()
await new Promise((resolve) => setTimeout(resolve, 30))
const overwriteCall = state.calls.filter((call) => call.url.endsWith('/save')).at(-1)
check('confirmed overwrite posts overwrite:true', overwriteCall.body.overwrite === true, overwriteCall.body)
check('list is back after the overwrite', list().querySelectorAll('.card').length === 3)

console.log('shadowed save is reported')
shadow().querySelector('.addbtn').click()
const shadowForm = formOf()
inputsOf(shadowForm)[0].value = 'delta'
inputsOf(shadowForm)[0].dispatch('input', {})
inputsOf(shadowForm)[1].value = 'delta desc'
inputsOf(shadowForm)[1].dispatch('input', {})
state.onSave = () => ({ action: 'saved', overwritten: false, report: baseReport })
saveButton(shadowForm).click()
await new Promise((resolve) => setTimeout(resolve, 30))
check('invisible save is called out', /遮挡/.test(shadow().querySelector('.notice').textContent), shadow().querySelector('.notice').textContent)
check('the notice is styled as an error', shadow().querySelector('.notice').className.includes('err'), shadow().querySelector('.notice').className)

console.log('import dialog')
const SEPX = String.fromCharCode(92)
const importBtn = shadow().querySelector('.importbtn')
check('import button sits next to create', importBtn !== null && importBtn.textContent === '导入技能', importBtn && importBtn.textContent)
importBtn.click()
const importDialog = shadow().querySelector('.dialog')
check('import dialog opens', importDialog !== null && /导入技能/.test(importDialog.textContent))
const importForm = importDialog.querySelector('.form')
const importInputs = inputsOf(importForm)
const importPath = importInputs[0]
const importOverwrite = importInputs[1]
check('one path box and one overwrite box', importInputs.length === 2, importInputs.length)
check('overwrite is off by default', importOverwrite.checked !== true)
check('destination preview names the directory', importForm.querySelector('.dest').textContent.includes('（名字取自源文件的 name 字段）'), importForm.querySelector('.dest').textContent)
const importGo = () => importForm.querySelectorAll('button').find((node) => node.textContent === '导入')
importGo().click()
check('empty path is refused', /目录或文件路径/.test(importForm.querySelector('.err').textContent), importForm.querySelector('.err').textContent)
importPath.value = 'src/my-skill'
importPath.dispatch('input', {})
importGo().click()
check('relative path is refused', /完整路径/.test(importForm.querySelector('.err').textContent), importForm.querySelector('.err').textContent)

const importSource = 'D:' + SEPX + 'skills' + SEPX + 'alpha'
importPath.value = importSource
importPath.dispatch('input', {})
importOverwrite.checked = true
state.onImport = (payload) => {
  const next = JSON.parse(JSON.stringify(baseReport))
  next.skills.push(skill('delta'))
  return {
    action: 'imported',
    rootKey: payload.rootKey,
    imported: 1,
    skipped: 1,
    failed: 1,
    items: [
      { name: 'delta', status: 'imported', kind: 'bundle', from: payload.sourcePath + SEPX + 'SKILL.md', to: 'E:' + SEPX + 'demo' + SEPX + 'proj' + SEPX + '.dsh' + SEPX + 'skills' + SEPX + 'delta' + SEPX + 'SKILL.md' },
      { name: 'alpha', status: 'skipped', from: payload.sourcePath, to: baseReport.skills[0].file, reason: '同名技能已存在于 项目 .dsh/skills' },
      { name: 'bad', status: 'failed', from: payload.sourcePath + SEPX + 'bad' + SEPX + 'SKILL.md', reason: 'frontmatter 里没有 name' }
    ],
    report: next
  }
}
importGo().click()
await new Promise((resolve) => setTimeout(resolve, 30))
const importCall = state.calls.filter((call) => call.url.endsWith('/import')).at(-1)
check('import posted the path', importCall && importCall.body.sourcePath === importSource, importCall && importCall.body)
check('import posted the chosen root', importCall && importCall.body.rootKey === 'project-dsh', importCall && importCall.body)
check('import posted overwrite:true', importCall && importCall.body.overwrite === true, importCall && importCall.body)
check('dialog closes after import', shadow().querySelector('.dialog') === null)
const importNotice = shadow().querySelector('.notice').textContent
check('notice counts imported, skipped and failed', /导入 1 个，跳过 1 个，失败 1 个/.test(importNotice), importNotice)
check('notice explains the failures', /bad — frontmatter 里没有 name/.test(importNotice), importNotice)
check('notice is styled as an error when something failed', shadow().querySelector('.notice').className.includes('err'))
check('the imported skill is in the list', list().querySelectorAll('.card').length === 4, list().querySelectorAll('.card').length)

console.log('import with nothing imported')
state.onImport = () => ({ action: 'imported', rootKey: 'project-dsh', imported: 0, skipped: 2, failed: 0, items: [], report: baseReport })
shadow().querySelector('.importbtn').click()
const emptyForm = shadow().querySelector('.dialog').querySelector('.form')
const emptyPath = inputsOf(emptyForm)[0]
emptyPath.value = importSource
emptyPath.dispatch('input', {})
emptyForm.querySelectorAll('button').find((node) => node.textContent === '导入').click()
await new Promise((resolve) => setTimeout(resolve, 30))
check('nothing imported is called out', /导入 0 个/.test(shadow().querySelector('.notice').textContent), shadow().querySelector('.notice').textContent)
check('it is styled as an error too', shadow().querySelector('.notice').className.includes('err'))

console.log('import shadow hint')
state.onImport = () => {
  const next = JSON.parse(JSON.stringify(baseReport))
  next.shadowed = [{ name: 'beta', file: 'x', root: '项目 .agents/skills', by: '项目 .dsh/skills', byFile: 'y' }]
  return {
    action: 'imported', rootKey: 'project-agents', imported: 1, skipped: 0, failed: 0,
    items: [{ name: 'beta', status: 'imported', kind: 'bundle' }], report: next
  }
}
shadow().querySelector('.importbtn').click()
const hintForm = shadow().querySelector('.dialog').querySelector('.form')
const hintPath = inputsOf(hintForm)[0]
hintPath.value = importSource
hintPath.dispatch('input', {})
hintForm.querySelectorAll('button').find((node) => node.textContent === '导入').click()
await new Promise((resolve) => setTimeout(resolve, 30))
check('a shadowed import is called out', /遮挡/.test(shadow().querySelector('.notice').textContent), shadow().querySelector('.notice').textContent)

console.log('import dialog escape')
shadow().querySelector('.importbtn').click()
check('dialog is open again', shadow().querySelector('.dialog') !== null)
document.activeElement = document.body
document.dispatch('keydown', { key: 'Escape' })
check('Esc closes only the dialog', shadow().querySelector('.dialog') === null && document.body.children[0].style.display === '')

console.log('refresh, search and keyboard')
const searchBox = shadow().querySelectorAll('input')[0]
const visibleCards = () => list().querySelectorAll('.card').filter((node) => node.style.display !== 'none')
state.report = Object.assign({}, baseReport, {
  skills: baseReport.skills.slice(0, 2),
  registry: { available: true, complete: true, count: 2, onlyInRegistry: ['ghost-skill'], onlyOnDisk: [] }
})
shadow().querySelector('.refreshbtn').click()
await new Promise((resolve) => setTimeout(resolve, 30))
check('refresh rereads the catalog', list().querySelectorAll('.card').length === 2, list().querySelectorAll('.card').length)
check('refresh reports the new count', /已读取 2 个技能/.test(shadow().querySelector('.notice').textContent), shadow().querySelector('.notice').textContent)
check('registry extras become a chip', /注册表另含 1/.test(shadow().querySelector('.chips').textContent), shadow().querySelector('.chips').textContent)
check('footer names the parsing source', /宿主注册表 2 个技能/.test(shadow().querySelector('footer').textContent), shadow().querySelector('footer').textContent)

state.report = baseReport
shadow().querySelector('.refreshbtn').click()
await new Promise((resolve) => setTimeout(resolve, 30))
check('without an audit the footer still names the source', /磁盘规则/.test(shadow().querySelector('footer').textContent), shadow().querySelector('footer').textContent)

searchBox.value = 'body of gamma'
searchBox.dispatch('input', {})
check('search reaches into the body', visibleCards().length === 1 && /gamma/.test(visibleCards()[0].textContent), visibleCards().length)
searchBox.value = ''
searchBox.dispatch('input', {})
check('clearing the query restores every card', visibleCards().length === 3, visibleCards().length)

const firstCard = list().querySelectorAll('.card')[0]
check('cards are keyboard focusable', firstCard.tabIndex === 0, firstCard.tabIndex)
const bodyPre = firstCard.querySelector('.body')
check('body starts collapsed', bodyPre.hidden === true)
firstCard.dispatch('keydown', { key: 'Enter' })
check('Enter expands the body', bodyPre.hidden === false)
firstCard.dispatch('keydown', { key: 'Enter' })
check('Enter collapses it again', bodyPre.hidden === true)
firstCard.dispatch('keydown', { key: 'ContextMenu' })
const keyboardMenu = shadow().querySelector('.menu')
check('the menu key opens actions', keyboardMenu !== null)
const copyItem = keyboardMenu ? keyboardMenu.querySelectorAll('.mi').find((node) => node.textContent.includes('复制文件路径')) : undefined
check('menu offers copying the path', copyItem !== undefined)
copyItem.click()
await new Promise((resolve) => setTimeout(resolve, 10))
check('copy falls back to showing the path', /路径：E:/.test(shadow().querySelector('.notice').textContent), shadow().querySelector('.notice').textContent)

console.log('escape handling')
shadow().querySelector('.addbtn').click()
check('form is open again', formOf() !== null)
document.activeElement = document.body
document.dispatch('keydown', { key: 'Escape' })
check('Esc leaves the form but keeps the panel', formOf() === null && document.body.children[0].style.display === '')
document.dispatch('keydown', { key: 'Escape' })
check('Esc then closes the panel', document.body.children[0].style.display === 'none', document.body.children[0].style.display)

console.log(failures === 0 ? '\nALL PASS' : '\n' + failures + ' FAILED')
process.exit(failures === 0 ? 0 : 1)