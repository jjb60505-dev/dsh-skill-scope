#!/usr/bin/env node
/**
 * Restart the dsh-skill-scope Loader entry inside the running GUI.
 *
 * Editing the plugin's source does NOT hot-reload the host half, but the
 * profile patch file is watched. Removing the mount row and writing it back
 * disposes and re-creates the entry - provided the two writes are far enough
 * apart that the watcher sees two distinct states.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const MARKER = '# Workspace-scoped skill browser'
const patchFile = join(homedir(), '.dsh', 'profiles', 'desktop', 'cordis.patch.yml')
const full = readFileSync(patchFile, 'utf8')
const at = full.indexOf(MARKER)
if (at === -1) {
  console.error('mount row not found in ' + patchFile)
  process.exit(1)
}
const head = full.slice(0, at)
const block = full.slice(at)
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

writeFileSync(patchFile, head)
await wait(6000)
writeFileSync(patchFile, head + block)
console.log('dsh-skill-scope reloaded (entry restarted)')
