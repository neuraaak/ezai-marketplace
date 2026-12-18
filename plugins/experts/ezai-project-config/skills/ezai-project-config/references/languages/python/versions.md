# Python Versions & PEPs

Load with `config.md` for any task that writes Python syntax, typing, or chooses a
concurrency or packaging feature.

## The rule — the floor gates the feature

A feature is usable only if the project's **floor** (`requires-python`) is at least the
version that introduced it. The dev interpreter (`.python-version`, latest stable) never
decides: code written against it breaks on the floor the CI matrix still runs.

- **New project** — floor `>=3.13`.
- **Existing project** — keep its floor. Raising it is a breaking change for its users:
  propose it, never do it silently.
- **Below the floor of a feature** — use the fallback in the table, or `typing_extensions`
  for typing constructs.

## Lifecycle (PEP 602)

One feature release a year, in October; 5 years of support (2 years of bugfixes from 3.13
on, then security fixes only). Source: `devguide.python.org/versions`.

| Version | First release | End of life | Status (2026-12) |
| :------ | :------------ | :---------- | :--------------- |
| 3.15    | 2026-10-09    | 2031-10     | bugfix           |
| 3.14    | 2025-10-07    | 2030-10     | bugfix           |
| 3.13    | 2024-10-07    | 2029-10     | security         |
| 3.12    | 2023-10-02    | 2028-10     | security         |
| 3.11    | 2022-10-24    | 2027-10     | security         |
| 3.10    | 2021-10-04    | 2026-10-01  | end of life      |

Never target an end-of-life version as a floor. The CI matrix runs from the floor up to the
latest stable.

## Features by floor

### 3.11

- PEP 654 — `ExceptionGroup` and `except*`.
- PEP 678 — `exc.add_note()`.
- PEP 673 — `typing.Self` (fallback: a bound `TypeVar`).
- PEP 655 — `Required` / `NotRequired` on `TypedDict` keys.
- PEP 680 — `tomllib` (fallback: `tomli`).
- `asyncio.TaskGroup` and `asyncio.timeout()` (no PEP) — replace `gather` and `wait_for`.

### 3.12

- PEP 695 — `def first[T](xs: list[T]) -> T`, `class Box[T]`, `type Alias = ...`
  (fallback: `TypeVar` / `TypeAlias`).
- PEP 698 — `@typing.override`.
- PEP 692 — `**kwargs: Unpack[Options]` with a `TypedDict`.
- PEP 701 — f-strings accept same-type quotes, backslashes and comments inside `{}`.
- PEP 632 — `distutils` removed.

### 3.13 — default floor

- PEP 696 — defaults for type parameters (`class Box[T = int]`).
- PEP 702 — `@warnings.deprecated` (seen by type checkers and at runtime).
- PEP 742 — `typing.TypeIs`; prefer it over `TypeGuard`.
- PEP 705 — `ReadOnly` `TypedDict` items.
- PEP 594 — 19 legacy modules removed (`cgi`, `telnetlib`, `audioop`, `uu`…).
- PEP 667 — `locals()` returns a snapshot in functions.
- PEP 703 / 744 — free-threaded build and JIT: **experimental**, never rely on them.

### 3.14

- PEP 649 / 749 — annotations are deferred by default (`annotationlib`).
  `from __future__ import annotations` is deprecated: keep it while the floor is below 3.14,
  stop adding it from a 3.14 floor. It keeps working until at least 2029-10.
- PEP 750 — t-strings: `t"..."` gives a `string.templatelib.Template` — use for SQL, HTML,
  shell templating instead of f-strings.
- PEP 758 — `except A, B:` without parentheses (no `as`).
- PEP 765 — `return` / `break` / `continue` leaving a `finally` is a `SyntaxWarning`.
- PEP 734 — `concurrent.interpreters` and `InterpreterPoolExecutor`.
- PEP 784 — `compression.zstd`.
- PEP 779 — free-threaded build supported but **optional** (separate `python3.14t` binary).
  Not the default build: see the performance skill before choosing threads for CPU work.

### 3.15

- PEP 810 — `lazy import json` / `lazy from x import y`, module scope only. For older
  floors, `__lazy_modules__` keeps the code valid.
- PEP 814 — `frozendict` builtin (not a `dict` subclass: check against `Mapping`).
- PEP 798 — `[*xs for xs in groups]`, `{**d for d in dicts}`.
- PEP 799 — `profiling.sampling` (sampling profiler) and `profiling.tracing`
  (`cProfile` stays an alias).
- PEP 686 — UTF-8 is the default encoding. Still pass `encoding=` explicitly while the floor
  is below 3.15.
- PEP 661 — `sentinel` builtin.
- PEP 728 — `TypedDict(closed=True)` / `extra_items=`.
- PEP 747 — `typing.TypeForm`.
- PEP 791 — `math.integer`.

## Scheduled removals that hit current code

| Removed in | What                                         | Replace with                                    |
| :--------- | :------------------------------------------- | :---------------------------------------------- |
| 3.16       | asyncio policies (`set_event_loop_policy`…)  | `asyncio.run()` / `asyncio.Runner(loop_factory=)` |
| 3.17       | `profile` module                             | `profiling.tracing` (or `cProfile`)             |
| 3.17       | `ByteString`                                 | `collections.abc.Buffer` (PEP 688)              |
| 3.18       | `import` lines in `.pth` files (PEP 829)     | `.start` files                                  |

## Packaging PEPs — independent of the floor

These depend on the tooling, not the interpreter. All are Final.

| PEP | What                                                       | Apply                                                   |
| :-- | :--------------------------------------------------------- | :------------------------------------------------------ |
| 621 | `[project]` metadata in `pyproject.toml`                   | Always — every backend and manager reads it             |
| 517 / 518 | `[build-system]` and build backends                  | Always                                                  |
| 639 | SPDX `license = "MIT"` + `license-files = ["LICENSE*"]`    | Always; the table form `{ text = ... }` is deprecated   |
| 735 | `[dependency-groups]` for dev/test/docs dependencies       | Dev tooling — never in `optional-dependencies`          |
| 723 | `# /// script` inline metadata in single-file scripts      | Standalone scripts (`uv run script.py`)                 |
| 751 | `pylock.toml` standard lockfile                            | Export for tools without the native lock (`uv export --format pylock.toml`) |
| 561 | `py.typed` marker                                          | Every typed library                                     |
| 740 | Attestations on upload                                     | Trusted publishing to PyPI (cicd skill)                 |
| 770 | SBOM in `.dist-info/sboms/`                                | Wheels bundling non-Python binaries                     |
| 668 | `EXTERNALLY-MANAGED` system interpreters                   | Never `pip install` into the system Python — use a venv |
