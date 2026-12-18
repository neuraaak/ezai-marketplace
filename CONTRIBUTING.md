# Contributing to ezai-marketplace

All contributors must open a **pull request** targeting `main`, including for
documentation changes. Only the repository owner may commit or push directly
to `main`.

## Start a change

1. Check existing issues and pull requests for related work. For a large
   change, such as a new skill or a new CLI command, discuss the proposed
   behavior in an issue before implementing it.
2. Fork the repository if you need write access. In your clone, create a
   branch from the latest `main` and keep it focused on one change.
3. Install Node.js 24.22.1 or later (the version in `.nvmrc`) and pnpm 11.22
   or later, then run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm lint && pnpm format:check && pnpm lint:security
pnpm typecheck && pnpm build:check && pnpm test:coverage
```

`pnpm install` also sets up the Husky hooks. Before each commit, they sync the
plugin versions, regenerate `.claude-plugin/marketplace.json`, run lint-staged,
rebuild `dist/` and run the tests. Fix the cause when a hook fails: do not
bypass it with `--no-verify`.

Only `.husky/pre-commit` is shared. Hooks for personal tools stay out of the
repository: for example, install graphify's hooks with `graphify hook install`
into your own `.git/hooks/`, never into `.husky/`, since they embed paths from
your machine.

## Follow the project conventions

[AGENTS.md](AGENTS.md) is the reference for the layout and the rules. The ones
that most often matter in a review:

- **CLI**: edit the TypeScript sources in `src/`. Never edit `dist/` by hand:
  it is committed so that git installs work without a build, and CI fails when
  it does not match a fresh build.
- **Paths**: every plugin path goes through `assertSafeRelPath()` before any
  `fs` call.
- **Language**: CLI messages and code comments are in French; documentation,
  `AGENTS.md`, plugin descriptions and commit messages are in English.
- **Skills**: plugin names start with `ezai-`. The skill lives in
  `skills/<name>/` inside its plugin, and its frontmatter `name` matches that
  folder (agentskills.io layout). `SKILL.md` stays a thin router; the content
  lives in `references/common/` or, only when it is language-specific, in
  `references/<lang>/`. Eval files stay in the plugin's `evals/` and use a
  `skill_name` prefixed with `ezai-`.
- **Manifests**: edit only `.claude-plugin/plugin.json`. The pre-commit hook
  regenerates the portable `plugin.json` and both marketplaces (Claude Code
  and Codex).
- **Versions**: do not change the version of a plugin by hand. The pre-commit
  hook aligns every `plugin.json` on the version in `package.json`, which the
  maintainer bumps at release time. Past versions of the documentation site
  are rebuilt from the release tags by `pnpm docs:archive`, which the docs
  workflow runs on every build: run it locally (after `git fetch --tags`)
  only to preview the version switcher.

## Verify your change

Add a regression test for a bug fix. Tests that touch the file system use a
temporary directory and in-memory fixtures; do not commit test plugins under
`plugins/`. Update the documentation in `docs/` when behavior changes, and run
`pnpm docs:build` when you change the documentation site.

## Open a pull request

Use English and [Conventional Commits](https://www.conventionalcommits.org/)
for commit messages. Push your branch and open a pull request against `main`.
Include the following so reviewers can reproduce your results.

- The problem, the proposed change and any related issue.
- Steps to verify the behavior, including the expected result.
- Checks you ran, their results and any checks you skipped with the reason.

Follow [SECURITY.md](SECURITY.md) for private vulnerability reports. Remove
credentials, tokens and personal paths from logs and examples before sharing
them.
