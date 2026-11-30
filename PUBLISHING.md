# Publishing checklist

Repository layout after the publishing pass:

| File | Purpose |
| --- | --- |
| package.json | dsh.bundle.patch + dsh.bundle.platforms: win32, dsh.client.platform: web, engines.dsh, icon, exports for `.` / `./client` / `./locale/*.json` / `./package.json` |
| cordis.patch.yml | the plugin row inserted into the profile config layer |
| lib/index.js | host half (six HTTP routes), no third-party dependencies |
| lib/client.js | browser half, pre-bundled for window.__ModuleLoader__ |
| locale/en.json, locale/zh.json | display title / description shown by the plugin manager |
| icon.svg | package icon (<=256 KiB, must stay inside the package directory) |
| marketplace/jjb60505-dev__dsh-skill-scope.yml | entry for the curated list, ready to copy |
| README.md, README.zh.md | English / Chinese docs |
| .gitattributes | force LF in the working tree and the tarball |

Nothing in the tree references a machine-specific path: the test scripts take a workspace argument,
or create a throwaway one under the OS temp dir.

## 0. Before the first push

1. Replace jjb60505-dev everywhere (repository, homepage, bugs, README, marketplace entry):

   ```bash
   cd "$USERPROFILE/.dsh/profiles/desktop/local-plugins/dsh-skill-scope"
   grep -rl jjb60505-dev . --exclude-dir=node_modules --exclude-dir=.git \
     | xargs sed -i 's/jjb60505-dev/<your-account>/g'
   mv marketplace/jjb60505-dev__dsh-skill-scope.yml marketplace/<your-account>__dsh-skill-scope.yml
   ```

2. Confirm no packaging leftovers or secrets are staged: `git status --short`, `git check-ignore -v x.zip`.
3. Run the suites once on a real workspace:

   ```bash
   node scripts/smoke.mjs "%USERPROFILE%"
   node scripts/ui-test.mjs
   node --check lib/client.js
   ```

4. `private` must stay absent and `version` must be semver: the plugin manager refuses anything else
   (`unexpected-package`), and refuses packages without `dsh.bundle` (`not-a-bundle`).

## 1. Create the repository and push

Create it empty - no README, no .gitignore, no license - otherwise the first push conflicts:

1. https://github.com/new -> name `dsh-skill-scope` -> Public -> Create.
2. Then:

   ```bash
   git config user.name  "<your-account>"
   git config user.email "<you@example.com>"
   git branch -M main
   git remote add origin https://github.com/<your-account>/dsh-skill-scope.git
   git push -u origin main
   ```

   With the `gh` CLI the same is `gh auth login && gh repo create dsh-skill-scope --public --source . --push`.

## 2. Add the topic

The curated list only picks up repositories carrying the `dsh-plugin` topic:

- Web: repository page -> Topics -> add `dsh-plugin`.
- CLI: `gh repo edit <your-account>/dsh-skill-scope --add-topic dsh-plugin`.

## 3. Tag the release

```bash
git add -A && git commit -m "release: 0.6.0"
git tag -a v0.6.0 -m "v0.6.0"
git push && git push --tags
git rev-parse HEAD        # 40-hex commit, needed by a git source entry in an index
```

Installers that pin a git dependency only see an update when the spec points at a full 40-character commit;
a branch or tag saved as a spec is reported as `not-updatable`.

## 4. Submit to the curated list

`dsh-market` is the market *application*; its catalog comes from `awesome-dsh-plugin` ->
`data/plugins/*.yml`. So "listing" means one pull request to that repository.

CI checks, before any human reads it: the repository has a `dsh.bundle` manifest (this one does),
the repository is at least one day old, and the code is real.

```bash
git clone https://github.com/<your-account>/awesome-dsh-plugin
cd awesome-dsh-plugin
git checkout -b add-dsh-skill-scope
cp ~/.dsh/profiles/desktop/local-plugins/dsh-skill-scope/marketplace/<your-account>__dsh-skill-scope.yml \
   data/plugins/<your-account>__dsh-skill-scope.yml
npm ci && node scripts/generate-readme.mjs   # same validation as CI, non-zero exit on failure
git add data/plugins/<your-account>__dsh-skill-scope.yml
git commit -m "Add dsh-skill-scope"
git push -u origin add-dsh-skill-scope
```

Then open the PR. Rules enforced there: one PR adds exactly one file, the file name equals the slug derived
from `url`, `url` is `https://github.com/owner/repo`, `category` comes from the enum (`skill` qualifies),
`description.en` is a non-empty single line, and the file contains no comments. A maintainer reads the code
and checks the description against it - keep numbers and unimplemented APIs out of it.

Two other entry points (optional, different coverage):

- https://www.dsh.so/submit/ - a third-party registry that also scans the `dsh-plugin` topic.
- The issue template of `2BingLing/dsh-market` (new issue, plugin name as title, repository URL in the body).

## 5. Publish to npm (optional)

The market prefers an npm package matching the repository, then a GitHub Release tarball, then source.
Without an npm package the plugin still installs, but `dsh plugin --profile web add dsh-skill-scope`
only works when the name exists on the registry.

```bash
npm login
npm publish --access public
```

`files` already ships `lib`, `locale`, `cordis.patch.yml`, `icon.svg`, both READMEs, `CHANGELOG.md`,
`LICENSE` and `PUBLISHING.md`; backups, tests and the `marketplace/` directory stay out of the tarball.

## 6. Post-publish checks

```bash
npm view dsh-skill-scope version
curl -s https://api.github.com/repos/<your-account>/dsh-skill-scope | grep -i topics -A4
```

Install it once for real, ideally into a clean profile:

```bash
dsh plugin --profile web add dsh-skill-scope
```

Restart the GUI; right-clicking a workspace must offer the skill scope panel.
