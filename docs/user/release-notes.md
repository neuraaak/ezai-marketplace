# Release notes

User-visible changes, newest version first. Upgrade with
`npm install -g ezai-marketplace`, then run
[Update installed skills](./tasks/update-skills.md).

For the full commit-level history, see the
[developer changelog](../changelog.md).

## 1.14.1 — 2027-01-01

### Changed

- The project has a logo, shown in the README and on the documentation site. No change to
  the CLI or the skills.

## 1.14.0 — 2026-12-18

### New

- The repository is now a plugin marketplace for Claude Code and Codex. Add it with
  `/plugin marketplace add neuraaak/ezai-marketplace` in Claude Code or
  `codex plugin marketplace add neuraaak/ezai-marketplace` in Codex, then install each
  skill as a plugin: see [Install as plugins](./tasks/install-as-plugins.md). The `ezai`
  CLI keeps working as before.

### Changed

- `EZAI_CATALOGUE_URL` must use `https://` (plain `http://` only for `localhost`). A
  remote list larger than 1 MiB, or with an invalid entry, is rejected as a whole and
  nothing on disk changes: see [Use a remote catalogue](./tasks/use-a-remote-catalogue.md).
- Commands now reject extra arguments: `ezai info a b` stops with an error instead of
  ignoring `b`.
- `scripts\install.bat` now behaves like `ezai install`: with a custom destination, the
  Claude Code junction stays under `%USERPROFILE%`, the destination must sit under your
  profile, the current folder or `EZAI_ALLOWED_DEST_ROOT`, and the script stops at the
  first failed copy.

## 1.13.0 — 2026-12-11

### Changed

- Senior Dev reviews record the declared runtime floor, development pin and CI targets.
  Each assigned standards check reports evidence or explains what remains unverified.
- Python configuration audits explicitly cover applicable packaging standards, including
  SPDX license metadata (PEP 639) and PyPI attestations (PEP 740).

## 1.12.0 — 2026-12-11

### New

- `ezai-project-config` now checks which language features your project may use. It reads
  the minimum version the project declares (`requires-python`, `engines.node` or
  `require.php`) and only suggests what that version supports: no t-strings on a Python
  3.12 project, no `Temporal` on Node 22, no pipe operator on PHP 8.2. Each language has a
  version reference with its support calendar, features by version and scheduled
  removals: PEPs for Python, TC39, Node.js and TypeScript for JS, RFCs and PSR/PER for PHP.
- The skill also respects the package manager already in place instead of moving the
  project to the default one: Poetry, PDM, conda or pixi for Python; npm, Yarn, Bun or
  Deno for JS. For PHP, a tooling reference covers Composer in CI and its security
  policies, PIE for extensions, and application servers (FPM, FrankenPHP, Octane).

### Changed

- New projects now default to Python 3.13, Node.js 26 and PHP 8.5.
- Docker and CI examples no longer use Corepack, which Node.js stopped bundling in
  version 25. They install pnpm at the version pinned in `packageManager`.
- Examples follow current releases: TypeScript 6 and 7, pnpm 12, Symfony 8, Laravel 13,
  PHPUnit 13 and Composer 2.11.

### Fixed

- Python: `frozendict` is listed for 3.15, not 3.14. `from __future__ import annotations`
  is recommended only below 3.14. Threads for CPU-bound work are advised only on the
  free-threaded build. `poetry install --sync`, now deprecated, is replaced by
  `poetry sync`.
- JS/TS: `tsconfig` examples use `target: "ES2025"`, because TypeScript 6 and 7 reject
  `ES2026`. `Temporal` is listed from Node.js 26, not 24.
- PHP: the CI instructions no longer use `composer install --frozen-lockfile`, which does
  not exist. They run `composer validate --strict --check-lock` before
  `composer install`. Dockerfiles no longer install OPcache, which is built into PHP 8.5.

Run [Update installed skills](./tasks/update-skills.md) after upgrading.

## 1.11.1 — 2026-12-07

### Fixed

- The Claude marketplace manager no longer warns, for every skill, that `plugin.json` has
  unrecognized keys `capabilities` and `category`. Those fields now sit under `metadata`,
  where Claude Code expects data of its own. Nothing changes in how the skills work.

## 1.11.0 — 2026-12-06

### New

- `ezai-agent-session` has a parallel mode. Ask for it when opening the session ("open a
  parallel session with Codex: you take the front, it takes the back"): the two agents
  settle the plan by taking turns as before, then the main agent gives the other one a
  scope (a set of files) and both work at the same time. The second agent only changes
  files in its scope; everything else, including `package.json`, lockfiles and shared
  config, stays with the main agent. They ask each other for changes through messages, and
  a request left unanswered for 10 minutes (configurable) comes back to you. At the end the
  main agent runs the full tests and build, then closes the session. Turn mode stays the
  default. [Agent session modes](../concepts/agent-session-modes.md) compares the two.
  Run [Update installed skills](./tasks/update-skills.md) after upgrading.

## 1.10.1 — 2026-12-06

### Fixed

- `ezai-agent-session`: an agent that tries to hand the token over before the other agent
  has joined now gets an error that tells it to wait for the join, instead of a misleading
  "invalid recipient" error. Run [Update installed skills](./tasks/update-skills.md) after upgrading.
- The git install examples now point at `v1-latest`, which always follows the newest v1
  release, instead of the old `v1.6.3` tag.

### Changed

- The CLI is now written in TypeScript. Nothing changes for you: the commands, options and
  messages are the same, and installing from git still works without a build step, with or
  without `--ignore-scripts`.

## 1.10.0 — 2026-11-27

### New

- `ezai-agent-session`, bringing the catalogue to twelve. Two coding agents open on the
  same project — Claude Code and Codex, or any other pair — take turns on one task: the
  first one you ask opens the session and proposes the plan, the second joins it, and a
  single token passed through a `.shared-session/` folder decides which of them may change
  the project. There is no daemon and no external service. Whenever the session is stuck —
  the other agent stopped answering, the time budget ran out — the agent tells you instead
  of taking over. See the [catalogue](../skills/).
- `.shared-session/` keeps itself out of git: it holds its own `.gitignore`, so there is
  nothing to add to yours.

### Changed

- `ezai install` also copies a skill's `scripts/` folder, for skills that ship a script
  their agent runs. `ezai-agent-session` is the first. Run
  [Update installed skills](./tasks/update-skills.md) after upgrading so the copy is
  complete.

## 1.9.0 — 2026-10-30

### New

- Two skills for interface work, bringing the catalogue to eleven. `ezai-uiux-expert`
  handles one screen, flow, form or component: a usability review against the Nielsen
  heuristics, a WCAG 2.2 check, a conformance fix, a deceptive-design check on a flow, or
  the visual direction a sector implies. `ezai-uiux-specialist-persona` runs the same
  ground over a whole product, through a six-stage pipeline that stops for your approval
  before changing anything. See the [catalogue](../skills/).
- Both skills say what they could not check. Contrast, focus visibility, target size and
  reflow cannot be judged from source code, so a review that could not run your interface
  lists them as unverified rather than reporting them as failures.
- Neither skill redesigns your interface. They apply the corrections that need no visual
  decision — accessible names, focus order, form semantics, error copy — and for anything
  that does, they name the skill that should do it and the prompt to give it. If you have
  no UI skill installed, you get the direction and the name of the one that would fit.

### Fixed

- The documentation version switcher offers 1.9.0. It had stayed at 1.8.1 through one
  release.

## 1.8.0 — 2026-10-27

### New

- Vibe and Kimi Code are supported. Both read the shared `~/.agents/skills/` store
  directly, so an `ezai install` you have already run covers them: there is nothing new to
  type and no new flag. See
  [How skill installation works](../concepts/how-skills-work.md) for the directory each
  agent reads, and for the version caveat — support for the shared store arrived at
  different times in each CLI.

### Fixed

- The documentation version switcher offers 1.8.0. It had stayed at 1.6.3 through two
  releases.

## 1.7.0 — 2026-10-27

::: warning Action may be required
The `--gemini` and `--copilot` flags are removed. A command that passes one now fails with
`error: unknown option`. Drop the flag: a plain `ezai install` already covers both agents.
:::

### Changed

- `ezai` no longer creates links in `~/.gemini/skills/` or `~/.copilot/skills/`. Both
  agents read the shared `~/.agents/skills/` store natively, so those links never made a
  skill visible that was not already. Claude Code is the only agent that needs a link, and
  the only one `ezai` still creates. Nothing becomes invisible — unless you run a release
  of Gemini CLI or Copilot CLI old enough not to read the shared store, in which case stay
  on 1.6.3.
- The Windows batch wrapper `scripts\install.bat` creates a junction for Claude Code only,
  matching the CLI.

### New

- `ezai install --no-links` writes the shared store and creates no link at all. It is the
  only way to install without touching `~/.claude/skills/`, and it is rejected together
  with `--claude`.

## 1.6.3 — 2026-10-27

::: warning Action may be required
If you install into a directory outside your home directory, the command now fails unless
you also set `EZAI_ALLOWED_DEST_ROOT`. See
[Install to a shared directory](./tasks/install-to-a-shared-directory.md).
:::

### Fixed

- `--dest` is confined to your home directory, the directory you run the command from, or
  the absolute root named in `EZAI_ALLOWED_DEST_ROOT`. A mistyped or hostile path can no
  longer make `install`, `uninstall` or `purge` write elsewhere on the disk. A `.agents`
  entry that is a link redirecting out of the allowed root is rejected as well.

## 1.6.2 — 2026-10-27

### Fixed

- `uninstall` removes only links. A real directory that happens to share a skill's name is
  left in place with a warning instead of being deleted with everything inside it.
- Skill names coming from a catalogue are checked before any file path is built, so a
  crafted name can no longer make a command act outside the skills directory.

### Improved

- The documentation version switcher shows the released version again.

## 1.6.1 — 2026-10-26

### Improved

- The supported Node.js version is 24.22.1 or later, aligned across the project.

## 1.6.0 — 2026-10-21

### New

- `ezai-docs-writer` also writes product documentation for end users — get-started, task,
  troubleshooting, FAQ and release-notes pages — alongside developer documentation.

### Improved

- Skills ask up to three short questions before they start, so they no longer guess at what
  you want. Unasked questions fall back to a stated default.
- The documentation audit skill checks each part of a site against the kind of
  documentation that part is, rather than assuming one layout for everything.
