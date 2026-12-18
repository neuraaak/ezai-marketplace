# Config & Toolchain — JavaScript / TypeScript

## Rules

- **VERSION**: Node.js 26 (Active LTS) for new projects; an existing project keeps its `engines.node`. Gate every feature on that floor — see `versions.md`.
- **ESM**: always `"type": "module"` in `package.json`. Never CommonJS for new projects.
- **MANAGER**: `pnpm` as the package manager; commit `pnpm-lock.yaml`. A project already on npm, Yarn, Bun or Deno keeps it — see `package-managers.md`.
- **DETERMINISM**: `pnpm install --frozen-lockfile` in CI.

## Version pinning

Pin the package manager in `package.json` with `packageManager`. Corepack is no longer
bundled with Node.js from 25 on: don't rely on `corepack enable` — install pnpm explicitly
(`npm install --global pnpm@<version>`, or `pnpm/action-setup` in CI).

```json
{
  "packageManager": "pnpm@12.29.0",
  "engines": { "node": ">=26" }
}
```

Pin the Node version separately via `.nvmrc`:

```text
# .nvmrc
26
```

Volta remains an alternative that pins both Node and pnpm in one place:

```json
{
  "volta": {
    "node": "26.15.0",
    "pnpm": "12.29.0"
  }
}
```

## `package.json` — essentials

```json
{
  "type": "module",
  "engines": { "node": ">=26" },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "lint": "eslint src/",
    "format": "prettier --write src/",
    "test": "node --test",
    "typecheck": "tsc --noEmit"
  }
}
```

## `tsconfig.json` (TypeScript 6 / 7)

```json
{
  "compilerOptions": {
    "target": "ES2025",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "types": [],
    "outDir": "dist",
    "rootDir": "src"
  }
}
```

- `strict: true` non-negotiable (the default since TS 6.0 — keep it explicit)
- `types: []` disables automatic type inclusion (also the TS 6.0 default)
- `noUncheckedIndexedAccess` catches array-index bugs
- `target` stops at `ES2025` in TS 6.0 and 7.0 — `ES2026` is rejected; use `ESNext` to
  emit newer syntax unchanged

TypeScript 7.0 (July 2026) is the Go compiler, as `typescript` on npm — ~10× faster, same
`tsc` commands. It removes every option TS 6.0 deprecated (`target: ES5`,
`moduleResolution: node10`, `baseUrl`, AMD/UMD/System, `esModuleInterop: false`): clear
TS 6.0 deprecation warnings before upgrading. Tools calling the compiler API stay on 6.x
until the 7.1 API ships.

## Linting & formatting — pick one toolchain

| Toolchain         | When                                                                 |
| :---------------- | :------------------------------------------------------------------- |
| **Biome**         | New projects — one fast (Rust) tool for lint + format, single config |
| ESLint + Prettier | Existing setups, or when you need a plugin only ESLint provides      |

Don't run both as blocking gates — choose one.

### Biome (recommended for new projects)

```jsonc
// biome.json
{
  "$schema": "https://biomejs.dev/schemas/2.0.0/schema.json",
  "linter": { "enabled": true, "rules": { "recommended": true } },
  "formatter": { "enabled": true, "indentStyle": "space" }
}
```

```json
// package.json scripts
{
  "scripts": {
    "lint": "biome check src/",
    "format": "biome format --write src/"
  }
}
```

`biome check` runs lint + format checks in one pass; `biome check --write` applies fixes.

### ESLint — config (flat config, ESLint 9+)

```javascript
// eslint.config.js
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/explicit-function-return-type": "error",
    },
  },
);
```

## Modern syntax (Node 26+)

```typescript
// Temporal — enabled by default from Node 26; not yet Baseline in browsers,
// so front-end code needs a polyfill or Date
const now = Temporal.Now.plainDateTimeISO();

// Explicit Resource Management — automatic cleanup at end of scope
await using conn = await getConnection();  // [Symbol.asyncDispose]() called automatically

// Array by Copy — no mutation
const sorted = original.toSorted();
const reversed = original.toReversed();

// AbortController — standard for cancellable async ops
const controller = new AbortController();
const result = await fetch(url, { signal: controller.signal });
```

## Environment variables

```typescript
// Startup validation — fail fast if a required var is missing
function getEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Required environment variable '${key}' is not set`);
  return value;
}

const DATABASE_URL = getEnv("DATABASE_URL");
const API_KEY = getEnv("API_KEY");
```

- `.env` local only — always in `.gitignore`.
- In CI: inject via the platform's secrets.
- For Next.js projects: `@t3-oss/env-nextjs` for typed env-var validation.

## Docker multi-stage (Node.js)

```dockerfile
# Build stage
FROM node:26-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install --global pnpm@12.29.0 && pnpm install --frozen-lockfile   # same version as packageManager
COPY src/ src/ tsconfig.json ./
RUN pnpm run build

# Runtime stage
FROM node:26-alpine
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser
WORKDIR /app
COPY --from=builder /app/dist dist/
COPY --from=builder /app/node_modules node_modules/
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://localhost:3000/health').then(r => process.exit(r.ok ? 0 : 1))"
CMD ["node", "dist/index.js"]
```

## Node.js Permission Model (stable since Node 22.13)

```bash
node --permission --allow-fs-read="./data" --allow-fs-write="./output" app.js
```

## Success criteria

- `"type": "module"` in `package.json`.
- `strict: true` in `tsconfig.json`.
- `pnpm-lock.yaml` committed; `--frozen-lockfile` in CI.
- One lint/format toolchain: Biome (recommended) or ESLint flat config + Prettier.
- `Temporal` over `Date` for new server code on Node 26+; front-end code needs a polyfill.
- `using` / `await using` for resource management.
- Secrets via environment variables — validated at startup.
- Multi-stage Docker images, non-root, pinned tags.
