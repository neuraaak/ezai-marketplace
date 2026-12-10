# Package Managers — JavaScript / TypeScript

Load when the project uses a manager other than pnpm, or when choosing or pinning one.

## Rule — detect, then respect

The manager already in place wins. Detect it from its lockfile, and write every command
for that manager. Never migrate a project to another one unless asked.

| Manager | Detect via                            | Frozen install (CI)                | Run a script      |
| :------ | :------------------------------------ | :--------------------------------- | :---------------- |
| pnpm    | `pnpm-lock.yaml`                      | `pnpm install --frozen-lockfile`   | `pnpm <script>`   |
| npm     | `package-lock.json`                   | `npm ci`                           | `npm run <script>`|
| Yarn 4  | `yarn.lock` + `.yarnrc.yml`           | `yarn install --immutable`         | `yarn <script>`   |
| Bun     | `bun.lock` (`bun.lockb` before 1.2)   | `bun install --frozen-lockfile`    | `bun run <script>`|
| Deno    | `deno.json` / `deno.lock`             | `deno install --frozen`            | `deno task <task>`|

A `yarn.lock` without `.yarnrc.yml` is Yarn 1 (classic): keep its commands, and propose
Yarn 4 or pnpm only if asked.

For a new project: **pnpm**.

## Pinning the manager — after Corepack

Corepack is not bundled with Node.js from 25 on, so `corepack enable` no longer works on
current Node images and runners.

- Keep `"packageManager": "pnpm@<version>"` in `package.json` — the single source of the
  version.
- Install that exact version explicitly: `pnpm/action-setup` with `version:` in GitHub
  Actions, `npm install --global pnpm@<version>` in a Dockerfile.
- Corepack is still installable (`npm install --global corepack`) for projects that
  depend on it; don't add it to new ones.

## pnpm — default

Current majors: 12 (latest), with 11 and 10 still maintained. Defaults that change how a
project is set up:

- **Settings live in `pnpm-workspace.yaml`** (or the global `config.yaml`). `.npmrc` is
  read only for auth, registry, TLS and proxy settings.
- **Dependency build scripts are blocked** until reviewed. List each allowed one:

  ```yaml
  # pnpm-workspace.yaml
  allowBuilds:
    esbuild: true
    core-js: false
  ```

  `onlyBuiltDependencies` was replaced by `allowBuilds` in pnpm 11. Never set
  `dangerouslyAllowAllBuilds`.
- **`minimumReleaseAge`** defaults to 1440 minutes: a version published less than a day
  ago is not installed — a guard against compromised releases. Lower it per package only
  for an urgent fix, never globally.
- **Frozen lockfile** is the default in CI when a lockfile exists; keep
  `--frozen-lockfile` explicit anyway.

## npm

- `npm ci` in CI — never `npm install`.
- Publishing: trusted publishing (OIDC) needs npm ≥ 11.5.1 and Node ≥ 22.14; from GitHub
  Actions or GitLab it adds the provenance attestation automatically. Self-hosted runners
  are not supported.

## Yarn 4

- Since 4.14, dependency scripts are off by default (`enableScripts: false`); since 4.15,
  `npmMinimalAgeGate: 1d` delays freshly published versions — the same protections as
  pnpm.
- Commit `.yarnrc.yml` and the `.yarn/releases/` binary if the project uses it.

## Bun

- Text lockfile `bun.lock` since Bun 1.2 — commit it.
- Bun is also a runtime: a project on Bun may rely on Bun-only APIs (`Bun.serve`,
  `bun:sqlite`). Don't assume the code runs on Node.

## Deno

- Deno 2 reads `package.json` and installs from npm; `deno.json` holds tasks and imports.
- Code using `Deno.*` APIs doesn't run on Node — keep runtime-specific code behind an
  adapter if the project targets both.
