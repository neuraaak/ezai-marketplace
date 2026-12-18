# Project Config — Languages Index

Route to the correct language subdirectory. For monorepos using both languages, load both files.

## Supported languages

| Language              | Detect via       | File                             |
| :-------------------- | :--------------- | :------------------------------- |
| Python                | `pyproject.toml` | `languages/python/config.md` + `versions.md`; `package-managers.md` when not on uv |
| JavaScript/TypeScript | `package.json`   | `languages/javascript/config.md` + `versions.md`; `package-managers.md` when not on pnpm |
| PHP                   | `composer.json`  | `languages/php/config.md` + `versions.md`; `tooling.md` for CI, extensions, servers |

## What each file owns

- **`python/config.md`** — uv, ruff, ty, hatchling, pyproject.toml structure, 3.13+ syntax rules, Docker multi-stage pattern.
- **`python/versions.md`** — features gated by the `requires-python` floor (PEPs 3.11 → 3.15), lifecycle, scheduled removals, packaging PEPs.
- **`python/package-managers.md`** — detecting and respecting the manager in place: uv, Poetry 2.x, PDM, conda, pixi.
- **`javascript/config.md`** — pnpm, TypeScript 6–7, ESM, Node.js 26, package.json, tsconfig.json, Docker multi-stage pattern.
- **`javascript/versions.md`** — features gated by the `engines.node` floor: TC39 stages, ES2022 → ES2027, Node.js lines and feature stability, TypeScript 6 → 7.
- **`javascript/package-managers.md`** — detecting and respecting the manager in place: pnpm, npm, Yarn, Bun, Deno; pinning without Corepack.
- **`php/config.md`** — Composer 2, PHP-CS-Fixer (@PER-CS), PHPStan (level 8+), composer.json structure, PHP 8.5 syntax rules, Docker multi-stage pattern.
- **`php/versions.md`** — features gated by the `require.php` floor (RFCs 8.1 → 8.6), lifecycle, ecosystem floors (Symfony, Laravel, PHPUnit, Pest), PSR/PER.
- **`php/tooling.md`** — Composer in CI and its security policies, PIE for extensions, application servers (FPM, FrankenPHP, Octane).

## Frameworks (delta-only)

A framework only exists on top of a language, so its file is nested under the
language: `<lang>/frameworks/<framework>.md`. It is a **delta** — load it *in
addition to* the language file (cascade `common → language → framework`), and it
repeats nothing from the base.

| Framework | Detect via                                                              | File                             |
| :-------- | :---------------------------------------------------------------------- | :------------------------------- |
| React     | `react` dep, or `vite` + `@vitejs/plugin-react`                         | `javascript/frameworks/react.md` |
| Vue       | `vue` dep, or `vite` + `@vitejs/plugin-vue`                             | `javascript/frameworks/vue.md`   |
| FastAPI   | `fastapi` dep, or a uvicorn/ASGI entrypoint                             | `python/frameworks/fastapi.md`   |
| Django    | `django` dep, or `manage.py` / `DJANGO_SETTINGS_MODULE`                 | `python/frameworks/django.md`    |
| Symfony   | `symfony/framework-bundle` dep, or `bin/console` + `config/bundles.php` | `php/frameworks/symfony.md`      |
| Laravel   | `laravel/framework` dep, or `artisan` + `bootstrap/app.php`             | `php/frameworks/laravel.md`      |

## Adding a new language

1. Create `<language>/` here with `config.md`.
2. Register in the table above and in `references/index.md`.
