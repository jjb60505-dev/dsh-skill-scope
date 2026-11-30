# dsh-skill-scope

[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![topic](https://img.shields.io/badge/topic-dsh--plugin-6f42c1.svg)](https://github.com/topics/dsh-plugin)

**English** · [简体中文](README.zh.md)

**See which skills a single DSH workspace actually loads, which one wins a name collision, and create, edit, disable, move or retarget them in place.**

Right-click a workspace in the DSH sidebar: the panel lists the skill roots that apply to that directory,
marks which skill wins every name collision, and gives each card a **⋯** menu - expand the body, edit it,
copy the file path, disable the skill, move it between project and user roots, hand it to another workspace,
or remove it. Writes stay inside the skill roots, so project skills travel with the repository.

> Formerly `dsh-workspace-skills` v0.2.0. Same code, renamed: plugin id `workspace-skills` -> `skill-scope`,
> HTTP routes `/workspace-skills` -> `/skill-scope`.

The panel lists only what that workspace itself loads: the project-level `.dsh/skills` and `.agents/skills`,
plus the global `~/.dsh/skills` and `~/.agents/skills` (marked *global*). When a project-level skill shadows
a global one with the same name, only the effective copy is shown; the loser is recorded in `shadowed`.

## What you get

Every card has a **⋯** menu:

| Item | Effect |
| --- | --- |
| Expand / collapse SKILL.md | Read the body in place |
| Copy file path | Put the absolute path of `SKILL.md` on the clipboard, ready to paste into a terminal |
| Edit SKILL.md… | Change description, whenToUse and body; the name and the root are locked. Flat skills (`x.md`) are written back to their own file |
| Disable / enable | `SKILL.md` <-> `SKILL.md.disabled` (flat: `x.md` <-> `x.md.disabled`) |
| Move to global / to this project | Move the files between the project and user roots (source is removed) |
| Move to another project… | Send a project skill to another DSH workspace (listed automatically, or type an absolute path) |
| Copy to this project | Global skills only; the global copy stays |
| Remove | Delete the skill |

Disabling really disables: the host only recognises `SKILL.md` and `*.md`, so a renamed file no longer exists
as far as DSH is concerned and stops competing for the name - disabling a project skill therefore lets a
same-named global skill take effect. Destructive actions confirm first and print the full `source -> target`
path; a target that already holds a skill with that name is skipped with an error, never overwritten or renamed.

- **Refresh** in the header: the panel is a snapshot, it does not follow external edits. Change a `SKILL.md`
  in your editor, move a skill in a terminal, then hit refresh. The current search term survives.
- **Search** matches the name, `description`, `whenToUse` and the first 20000 characters of the body.
- **Keyboard**: cards are focusable (Tab, Enter / Space to expand, the context-menu key or Shift+F10 opens the
  menu); arrow keys move inside the menu, Home / End jump to the ends, Esc closes it.
- **Registry audit**: each read also asks the host skill registry (`ctx.skills.snapshot()`) and shows skills
  that exist there but were not found on disk as a grey chip (`registry +N`). The difference is evidence, not
  an error: the registry returns winners only, without `rootKey`/`rank`, and it reflects whichever process
  answered the request (the GUI's global layer usually has no project skills).

## Create and edit

**New skill** in the header and **Edit SKILL.md…** in the menu share one form:

- **Where**: the four skill roots, defaulting to the project-level `.dsh/skills`; the target file is shown live
  (`writing …\<name>\SKILL.md`, `.disabled` while the skill is disabled).
- **Name**: lower-case letters, digits and single hyphens, up to 64 characters (it is the directory name).
  While creating, the body heading `# <name>` follows the name until you edit the body yourself. In edit mode
  the name is read-only - rename via move / scope switch.
- **Validation on submit**, not dead buttons: saving is always possible; errors appear in red under the field
  (invalid name, name too long, empty description, body over 40000 characters).
- **Name collision**: if the same root already has that skill (disabled ones included), a yellow banner explains
  the consequence and the button becomes **Overwrite**. A second confirmation prints the file that will be
  replaced. Only `description`, `whenToUse` and the body are replaced; every other frontmatter key
  (`allowed-tools`, custom metadata) is preserved.
- **After saving**: the list refreshes in place and scrolls the new card into view. If the skill is shadowed by
  a higher-priority namesake, the panel says so instead of pretending it worked.
- **Keyboard**: `Enter` submits (`Ctrl/Cmd + Enter` inside the body); `Esc` unwinds one layer at a time - menu,
  confirmation, form, then the panel - so a stray keypress never throws away what you typed.
- Disabled skills are editable: the write goes to `SKILL.md.disabled` and does not silently re-enable it.

## Import skills

**Import skills** moves skills that already exist on disk into a skill root:

- **Source**: a skill directory (with `SKILL.md` or `SKILL.md.disabled`), a directory holding several skill
  folders, a bag of loose `*.md` files, or a single file. Directories are scanned one level deep, skipping
  dot-directories and `README.md`. Absolute paths only; drag a folder from Explorer into the field and the
  Electron shell fills `File.path`.
- **Target**: any of the four roots, default project-level `.dsh/skills`. The name comes from the source
  frontmatter, so the preview can only show the directory (`writing …\<name>\SKILL.md`).
- **Whole-copy**: a bundle skill brings its directory (sidecar files, scripts, references); a flat skill brings
  that one file. A `SKILL.md.disabled` source lands as `SKILL.md` - importing enables it.
- **Collisions**: same-name skills are skipped by default; tick *overwrite existing skills with the same name*
  to replace them wholesale (an old bundle directory is deleted, no mixed shapes left behind).
- **Result**: one response carries a per-item list (`imported` / `skipped` / `failed`); the panel reports
  `imported N, skipped M, failed K` with the first three reasons. A source without `name`, with an invalid
  name, or without `description` fails on its own without aborting the batch.
- **No half-written skills**: a bundle is copied into a sibling `.importing-xxxx` directory, renamed only when
  the copy is complete, and moved into place as the last step; any failure removes the temporary directory.
  Flat skills are written with `COPYFILE_EXCL` and re-checked with `realpath` afterwards.

## Install

`dsh plugin` just forwards its arguments to the pnpm inside the profile, so a registry name, a GitHub source and
a local directory all work:

```bash
# from npm
dsh plugin --profile web add dsh-skill-scope

# from GitHub source (replace jjb60505-dev)
dsh plugin --profile web add github:jjb60505-dev/dsh-skill-scope

# local directory, for development (then reload, see below)
dsh plugin --profile desktop add ~/.dsh/profiles/desktop/local-plugins/dsh-skill-scope
```

Restart the GUI, right-click any workspace, pick the skill scope panel.

Marketplace: install the market app first (`dsh plugin --profile web add dshmarket`, DSH web >= 0.1.0-rc.6),
reopen, then search for **dsh-skill-scope** under Settings -> Plugin market. Its catalogue is the curated list
[awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin).

## Name and scope

*Scope* means the scope of a skill: inside one workspace a skill may come from the project root or from the
user root, and only one of them can be effective. This plugin observes that scope - four roots, the winner per
name, the losers in `shadowed`. It does **not** manage a machine-wide skill library, does not run a market,
does not sync across tools, and never writes outside the current workspace.

## Platform and security

**Platform: Windows only.** The client half builds separators with `String.fromCharCode(92)` and
`package.json` declares `dsh.bundle.platforms: ["win32"]`, so a Loader on Linux or macOS skips the bundle
instead of mounting a half-broken panel.

**Write authentication.** All six routes hang off the host web server, so browser requests already carry the
host session; the server relies on that and nothing else. `mutation()` checks `method === 'POST'` and does not
validate `Origin` / `Host` - same-origin pages (including the host UI) can call it, and a cross-site form post
could in principle reach it too. If you expose this profile to untrusted pages, add an Origin allowlist in
front of it. On the file layer there are three further constraints: the client sends only a `rootKey` (never an
absolute path), `name` must match `^[a-z0-9]+(?:-[a-z0-9]+)*$` (which also blocks traversal), and every write
re-checks `realpath` before touching anything to prove the target is still inside the skill root.

## Where it lives

| Role | Path |
| --- | --- |
| Plugin source | `%USERPROFILE%\.dsh\profiles\desktop\local-plugins\dsh-skill-scope` |
| Package entry (junction) | `%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-skill-scope` |
| Mount point | the `- insert: [- id: skill-scope]` row in `%USERPROFILE%\.dsh\profiles\desktop\cordis.patch.yml` |

Two halves:

- `lib/index.js` (host) registers six routes with `ctx.webServer.register`:

  | Method | Path | Purpose |
  | --- | --- | --- |
  | GET | `/skill-scope?path=<absolute workspace path>` | Read-only discovery: roots, skills, shadowed, inactive, other workspaces |
  | POST | `/skill-scope/save` | Create / overwrite a skill |
  | POST | `/skill-scope/delete` | Remove a skill |
  | POST | `/skill-scope/toggle` | Disable / enable (rename to `.disabled`) |
  | POST | `/skill-scope/move` | Change root / workspace, or copy |
  | POST | `/skill-scope/import` | Import from a local directory or file |

  Body shapes:

  ```text
  save   { workspacePath, rootKey, name, description, whenToUse, body, overwrite }
  delete { workspacePath, rootKey, name }
  toggle { workspacePath, rootKey, name, disabled }
  move   { workspacePath, rootKey, name, toRootKey | targetWorkspacePath, mode: 'move' | 'copy' }
  import { workspacePath, rootKey, sourcePath, overwrite }
  ```

  Success returns `{ action, from, to, report }`; `save` adds `overwritten` and `disabled`, `import` returns
  `{ action: 'imported', rootKey, items, imported, skipped, failed, report }` with
  `items: [{ name, status, kind?, from, to?, reason?, overwritten? }]`; `report` is the refreshed discovery
  result (including `workspaces`), so the client gets the new list without a second request. `toggle` is
  idempotent (`action: 'unchanged'`). Writes use handler routes; resource routes accept GET/HEAD only.

  Creation uses `flag: 'wx'` so a collision returns 409 instead of overwriting; a move onto an existing name
  is a 409 as well; a cross-volume `EXDEV` falls back to copy-then-delete, never leaving a half-written skill.
  Roots are resolved with the host's own rules: walk up to `.git` for the project root (else the directory
  itself), directories holding `SKILL.md` are bundle skills, loose `*.md` files are flat skills, collisions are
  decided by rank, disabled skills move to `inactive` and stop competing.
- `lib/client.js` (browser) registers the context-menu item
  (`ctx.contextMenus.register({ target: 'workspace', order: 150 })`) and draws the panel in its own Shadow DOM
  (no React, immune to shell styling): search field, project / global / disabled counters, cards, the per-card
  **⋯** menu, *Import skills* and *New skill* in the header, and an empty state with a SKILL.md template.
  Menus and dialogs live in the same shadow root: the menu is a fixed-position radio list (`role="menu"`,
  arrow keys / Home / End, Esc and outside-click close), confirmations are `role="alertdialog"` and print the
  full `source -> target` path.

## Making a code change take effect in a running GUI

**Editing files does not hot-reload the host half.** The verified trick is to unmount and remount the row, which
restarts the loader entry:

```bash
node "$USERPROFILE/.dsh/profiles/desktop/local-plugins/dsh-skill-scope/scripts/reload.mjs"
```

The script removes the block from the patch, waits 6 seconds and writes it back. (Two writes too close together
are coalesced by the loader into one change, i.e. no restart - hence the pause.)

For the browser half (`lib/client.js`) run the same reload and then **refresh the page**: client bundle URLs
carry a content hash, so only a refresh makes `window.__DSH_BOOT__` point at the new composition.

## Tests

Three suites, no GUI needed, non-zero exit on failure:

```bash
# host smoke: create / update / disable / move / import / concurrency / path escape / registry audit, 110 assertions
node scripts/smoke.mjs D:\\work\\demo-workspace

# client UI: bundled mini DOM, 74 assertions (validation, overwrite confirm, menus, import dialog, refresh, search, keyboard, Esc layering)
node scripts/ui-test.mjs

# syntax
node --check lib/client.js
```

The smoke suite creates a handful of `zz-*` skills and removes them afterwards. The workspace argument is
optional - without it the script makes a throwaway workspace under the OS temp directory.

Live probe against a running host (port from `dsh web`, 50350 in this setup):

```bash
curl "http://127.0.0.1:50350/skill-scope?path=D:\work\demo-workspace"
```

A body of `{"workspace":…,"projectRoot":…,"parsedBy":"disk","roots":[…],"skills":[…],"shadowed":[…],"inactive":[…],"workspaces":[…],"registry":{…}}`
means the host half is healthy (`workspaces` is an empty array when no workspace registry is available;
`parsedBy` is always `"disk"`). `registry` is the side evidence described above:
`{ available, complete, count, onlyInRegistry, onlyOnDisk }`, with `available: false` when the service is
absent and an extra `error` field when `snapshot()` throws - the route still answers 200.

## Migrating from dsh-workspace-skills

Since v0.3.0 both the package name and the plugin id changed; the old mount row has to change with them:

1. In the profile `cordis.patch.yml`, replace `- id: workspace-skills / name: 'dsh-workspace-skills'` with
   `- id: skill-scope / name: 'dsh-skill-scope'`.
2. Remove the `node_modules\dsh-workspace-skills` junction and point a new one at the new directory name.
3. Uninstall the old package so two halves never load at once.

## Uninstall

```bash
dsh plugin --profile web remove dsh-skill-scope
```

Then delete the leftover `- insert:` row from `cordis.patch.yml` if the profile keeps one, and restart.

## Troubleshooting

- **Panel says `HTTP 404` while reading skills**: the host entry is not mounted. Check that the `name` in the
  `cordis.patch.yml` insert row matches the junction directory under `node_modules`.
- **Saving a new skill does nothing**: read the red text under the field. Names allow `[a-z0-9-]` only, up to
  64 characters, and the description may not be empty.
- **"Saved, but shadowed by a higher-priority skill"**: a project-level namesake exists, so the global copy
  never takes effect - edit the project one, or disable / remove it first.
- **No project skills**: the workspace has no `.dsh/skills`, or a skill there lacks `name` / `description`
  or has a name that does not match `^[a-z0-9]+(?:-[a-z0-9]+)*$` (the host skips those as well).
- **Re-enabling by hand**: rename `SKILL.md.disabled` back to `SKILL.md` (same for flat skills).
- **"Move to another project" list is empty**: the host has no `workspaceRegistry` (no workspace opened yet).
  Type an absolute path; the skill lands in `<project root>/.dsh/skills`.
- **Wrong project root**: the host picks the nearest `.git`; without one the directory itself is the project
  root, which is why `.dsh/skills` directly under the workspace directory is the safe place.
