---
name: ezai-project-config
description: >
  Toolchain setup, project configuration, and infrastructure standards for Python,
  JS/TS and PHP projects. Covers pyproject.toml / package.json / composer.json
  structure, runtime version floors (which features a Python, Node or PHP version
  allows), package managers, build backends, linters, type checkers, Docker
  multi-stage builds, lockfiles, env vars, and observability setup.

  Load from ezai-senior-dev-persona or directly for any config task.

  Triggers on: "set up the project", "configure ruff/ty/uv", "write a Dockerfile",
  "set up pre-commit", "configure tsconfig", "add OpenTelemetry", "lockfile issue",
  "configure eslint", "monorepo setup", "env vars", "environment variable",
  "pyproject.toml", "package.json", "composer.json", "configure the project",
  "which Python/Node/PHP version", "can I use this feature", "poetry", "conda",
  "yarn", "composer install in CI".
---

Toolchain, configuration, and project infrastructure. Follows a 4-step workflow: scope the request with the user, identify the language and task type, load the matching language file, then apply the standards with complete config.

## Local rules precedence

Any rule declared in the user's `.claude/` (rules files, CLAUDE.md) takes
precedence over this skill. When a local rule covers the same domain, apply it
**in addition and in priority** over the defaults described here. This skill
ships only the general default; context-specific overrides live in the user's
rules.

## Capabilities

| Key                            | Description                                                                                          |
| :----------------------------- | :--------------------------------------------------------------------------------------------------- |
| `pyproject-toml-structure`     | Initialize or audit a Python project's pyproject.toml                                                |
| `package-json-structure`       | Initialize or audit a JS/TS project's package.json                                                   |
| `composer-json-structure`      | Initialize or audit a PHP project's composer.json                                                    |
| `linting-formatting-typecheck` | Configure ruff, ty (Python), Biome or ESLint, tsc (JS/TS), PHPStan, PHP-CS-Fixer (PHP)               |
| `docker-multistage`            | Write a production-ready multi-stage Dockerfile for Python, Node.js or PHP                           |
| `lockfile-reproducibility`     | Set up uv.lock, pnpm-lock.yaml, composer.lock, and deterministic CI installs                         |
| `runtime-version-floor`        | Gate language and runtime features on the project floor (requires-python, engines.node, require.php) |
| `package-manager-detection`    | Detect and keep the package manager in place (uv, Poetry, conda, pnpm, npm, Yarn, Bun)               |
| `env-vars-secrets`             | Configure .env, vault patterns, and secure secret handling                                           |
| `observability-opentelemetry`  | Add OpenTelemetry structured logs and traces                                                         |
| `monorepo-tooling`             | Set up uv (Python) or pnpm workspaces (JS/TS)                                                        |
| `pre-commit-setup`             | Configure pre-commit hooks with lint-staged or husky                                                 |

## Scope

Before loading any other reference, settle the scope with the user.

1. Read `references/common/scoping.md` and walk its questions in order.
2. Drop every question the request or the repository already answers.
3. Ask the first three remaining questions in **one** call to the harness's question tool: `AskUserQuestion` (Claude Code), `request_user_input` (Codex), `ask_user` (Gemini CLI, Copilot CLI). If none is available, ask them as a numbered list of multiple-choice questions and wait for the answer.
4. Keep the `header`, the option order and the `(Recommended)` suffix as written: at most 3 options, recommended first, no hand-written "Other". Phrase the question and the options in the user's language.
5. For every question left unasked, apply its recommended option and list these assumptions at the top of the response.

Ask once. Never open a second round of questions, and skip this step entirely when nothing remains to ask.

**Under a persona.** Skip this step when the skill runs in a subagent of a persona pipeline: the persona settled the scope before dispatch and wrote it to the pipeline's `00-context.json`. When a persona hands the task over inline, run this step but drop every question the persona already asked.

## Workflow

1. **Scope** — settle the scope with the user (see above)
2. **Identify** — detected language(s) (`pyproject.toml` → Python, `package.json` → JS/TS, `composer.json` → PHP), optional framework (see Framework routing), and task type (init / audit / Docker / CI)
3. **Load** — `references/common/config.md` (cross-cutting principles) + the language file below + the framework delta file if one is detected
4. **Apply** — complete config with verifiable success criteria

## Language routing

| Language                | File                                        |
| :---------------------- | :------------------------------------------ |
| Python                  | `references/languages/python/config.md` + `versions.md` (+ `package-managers.md` when not on uv) |
| JavaScript / TypeScript | `references/languages/javascript/config.md` + `versions.md` (+ `package-managers.md` when not on pnpm) |
| PHP                     | `references/languages/php/config.md` + `versions.md` (+ `tooling.md` for CI, extensions, servers) |

For monorepos spanning both languages, load both files and apply each to its respective subdirectory. If a file is inaccessible, notify the user and fall back to `references/common/config.md`.

## Standards checks for audits

Use the language configuration and version references for every in-scope
package. Compare the declared floor, development pin, lint and type-check
targets, CI matrix and documented support. Gate language features on the
declared floor. Check the package manager and lockfile against the project's
tooling references where applicable.

For Python, load `references/languages/python/config.md` and
`references/languages/python/versions.md` before assessing version or packaging
standards. For an in-scope Python package, check applicable PEPs individually,
including build and project metadata (517/518 and 621), SPDX license metadata
(639), development dependency groups (735), and the typed-library marker (561).
Inspect distribution metadata when available. For PyPI publishing in scope,
inspect the workflow's Trusted Publishing and attestation settings separately
(740), using the platform guidance from `ezai-cicd-expert`.

Record each applicable check with its reference, status and repository evidence.
Under the senior review pipeline, use its `standards_checks` contract. For a
standalone audit, include the same results in the report. Record checks that
require an unavailable tool or platform as unverified, with the reason.

## Framework routing

Framework files are **deltas**: load them *in addition to* the language file, never instead of it. Cascade is `common → language → framework`.

| Framework | Detection signal                                                        | File                                                  |
| :-------- | :---------------------------------------------------------------------- | :---------------------------------------------------- |
| React     | `react` dep, or `vite` + `@vitejs/plugin-react`                         | `references/languages/javascript/frameworks/react.md` |
| Vue       | `vue` dep, or `vite` + `@vitejs/plugin-vue`                             | `references/languages/javascript/frameworks/vue.md`   |
| FastAPI   | `fastapi` dep, or a uvicorn/ASGI entrypoint                             | `references/languages/python/frameworks/fastapi.md`   |
| Django    | `django` dep, or `manage.py` / `DJANGO_SETTINGS_MODULE`                 | `references/languages/python/frameworks/django.md`    |
| Symfony   | `symfony/framework-bundle` dep, or `bin/console` + `config/bundles.php` | `references/languages/php/frameworks/symfony.md`      |
| Laravel   | `laravel/framework` dep, or `artisan` + `bootstrap/app.php`             | `references/languages/php/frameworks/laravel.md`      |

If no framework is detected, or the detected one has no delta file, stop at the language file — do not invent framework-specific config.

## Output format

- **Config files**: complete copy-paste-ready blocks, with commented sections
- **Tool choice**: comparison table when several options are valid
- **Success criteria**: verifiable checklist at the end of the response
- **Secrets**: always flag if a config exposes sensitive values
