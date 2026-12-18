# JavaScript / TypeScript Versions

Load with `config.md` for any task that writes JS/TS syntax, uses a runtime API, or sets
`tsconfig.json`.

JS has no PEP equivalent; three sources decide what a project may use:

| Source     | Decides                         | Gate                                          |
| :--------- | :------------------------------ | :-------------------------------------------- |
| TC39       | The language (ECMA-262)         | Proposal stage, then the yearly ES edition    |
| Node.js    | What actually runs server-side  | `engines.node` floor + each API's stability   |
| TypeScript | Types and compilation           | The installed `typescript` major              |

## The rule — the floor gates the feature

A feature is usable only if the project's **floor** (`engines.node`, or the browser
targets for front-end code) ships it. The dev runtime never decides.

- **New project** — `"engines": { "node": ">=26" }`.
- **Existing project** — keep its floor; raising it is a breaking change for its users.
- **Browser code** — check MDN compatibility / Baseline, not the Node version.

## TC39 — what a stage means

| Stage | Meaning                                                    | Production use                                  |
| :---- | :--------------------------------------------------------- | :---------------------------------------------- |
| 0–2   | Idea to draft; may change significantly                    | Never                                           |
| 2.7   | Approved in principle, being validated (tests, prototypes) | Never                                           |
| 3     | Recommended for implementation; changes still possible     | Only behind a transpiler, and say so            |
| 4     | Finished — goes into the next yearly edition               | Yes, once the floor's runtime ships it          |

Not usable natively today: decorators (stage 2.7 — TypeScript's `experimentalDecorators`
is a different, legacy design), `import defer` (stage 3), type annotations in JS (stage 1).

## ECMAScript editions

ES2026 is the 17th edition (June 2026). Stage 4 proposals by publication year:

| Edition | Features                                                                                     |
| :------ | :------------------------------------------------------------------------------------------- |
| ES2022  | Class fields and `#private`, static blocks, top-level `await`, `.at()`, `Object.hasOwn`, `Error` `cause` |
| ES2023  | `toSorted` / `toReversed` / `toSpliced` / `with`, `findLast`, hashbang                      |
| ES2024  | `Object.groupBy` / `Map.groupBy`, `Promise.withResolvers`, RegExp `v` flag, resizable `ArrayBuffer`, `String.prototype.isWellFormed` |
| ES2025  | Iterator helpers, new `Set` methods, `Promise.try`, `RegExp.escape`, import attributes + JSON modules, `Float16Array` |
| ES2026  | `Map` / `WeakMap` upsert (`getOrInsert`), `Math.sumPrecise`, `Error.isError`, `Array.fromAsync`, `Uint8Array` base64/hex, `JSON.parse` source text, `Iterator.concat` |
| ES2027  | **Temporal**, **`using` / `await using`**, `Atomics.pause`, iterator chunking / join / includes |

An edition lists what is standard, not what a runtime ships: on a floor below Node 26,
check the API's MDN compatibility row for Node before using an ES2025+ feature.

## Node.js

### Lifecycle

| Line | Status (2026-12)  | Release    | End of life |
| :--- | :---------------- | :--------- | :---------- |
| 26   | Active LTS        | 2026-05-05 | 2029-04-30  |
| 24   | Maintenance LTS   | 2025-05-06 | 2028-04-30  |
| 22   | Maintenance LTS   | 2024-04-24 | 2027-04-30  |
| 20   | End of life       | 2023-04-18 | 2026-04-30  |

Up to 26, even lines become LTS and odd lines die after six months (25 reached end of life
on 2026-06-01). From 27 on, one major a year — released in April, LTS in October, 36
months of support — and every line becomes LTS. Never target an odd or end-of-life line.

### Features by floor

| Feature                                   | Usable from                     | Notes                                                          |
| :---------------------------------------- | :------------------------------ | :------------------------------------------------------------- |
| `node --run <script>`                     | 22.0                            | Runs `package.json` scripts without a package manager          |
| `require(esm)`                            | 22.12 (stable 25.4)             | Synchronous ES modules only (no top-level `await`)             |
| Permission model `--permission`           | 22.13 (stable)                  | `--allow-fs-read`, `--allow-fs-write`, `--permission-audit`    |
| TypeScript type stripping                 | 22.18 by default (stable 24.12) | Erasable syntax only — see below                               |
| `--env-file` / `--env-file-if-exists`     | 24.10 (stable)                  | Replaces `dotenv` for local runs                               |
| `Temporal`                                | 26.0 (on by default)            | Not Baseline in browsers — front-end code needs a polyfill     |
| `node:sqlite`                             | Release candidate (25.7)        | Not stable: don't build on it without saying so                |
| Corepack                                  | Not bundled from 25.0           | Install the package manager explicitly                          |

### Running TypeScript directly

Node strips types without type-checking and ignores `tsconfig.json`. It rejects syntax with
runtime semantics: `enum`, `namespace` with code, constructor parameter properties,
`import =` / `export =`. `--experimental-transform-types`, which handled them, is removed
in Node 26. A project run this way sets:

```json
{
  "compilerOptions": {
    "erasableSyntaxOnly": true,
    "verbatimModuleSyntax": true,
    "module": "NodeNext",
    "allowImportingTsExtensions": true,
    "noEmit": true
  }
}
```

Type imports need `import type`; relative imports keep their `.ts` extension. `tsc` only
type-checks. If `tsc` must also emit JS (a published library), replace
`allowImportingTsExtensions` + `noEmit` with `rewriteRelativeImportExtensions: true`.

## TypeScript

| Version | Date       | What matters                                                                                       |
| :------ | :--------- | :------------------------------------------------------------------------------------------------- |
| 5.0     | 2023       | `verbatimModuleSyntax`                                                                             |
| 5.5     | 2024       | `isolatedDeclarations`                                                                             |
| 5.7     | 2024       | `rewriteRelativeImportExtensions`                                                                  |
| 5.8     | 2025       | `erasableSyntaxOnly`; `--module nodenext` allows `require()` of ES modules                         |
| 6.0     | 2026-03-06 | Last JS-based compiler. New defaults: `strict: true`, `module: esnext`, `target: es2025`, `types: []`, `noUncheckedSideEffectImports: true` |
| 7.0     | 2026-07-08 | Go compiler (~10× faster), published as `typescript`. No compiler API until 7.1                    |

TypeScript 6.0 deprecates and 7.0 removes: `target: ES5`, `downlevelIteration`,
`moduleResolution: node` / `node10` / `classic`, `module: amd | umd | system | none`,
`baseUrl`, `esModuleInterop: false`, `allowSyntheticDefaultImports: false`,
`alwaysStrict: false`, `module` as a namespace keyword, import `asserts`.

- **Upgrading to 7** — clear every 6.0 deprecation first (`ignoreDeprecations: "6.0"` only
  silences them in 6.0). Tools using the compiler API (some ESLint, bundler or docs
  plugins) stay on 6.x until 7.1.
- **`target`** stops at `ES2025` in 6.0 and 7.0; `ES2026` is rejected. Use `ESNext` to emit
  newer syntax unchanged.
- **`moduleResolution`** — `NodeNext` for Node code, `bundler` for code built by Vite or a
  bundler.
