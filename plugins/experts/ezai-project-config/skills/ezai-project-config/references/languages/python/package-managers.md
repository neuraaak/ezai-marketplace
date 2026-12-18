# Package Managers — Python

Load when the project uses a manager other than uv, or when choosing one.

## Rule — detect, then respect

The manager already in place wins. Detect it from its lockfile or config, and write every
command for that manager. Never migrate a project to another one unless asked.

| Manager    | Detect via                                       | Lockfile                         |
| :--------- | :----------------------------------------------- | :------------------------------- |
| uv         | `uv.lock` or `[tool.uv]`                         | `uv.lock`                        |
| Poetry     | `poetry.lock` or `[tool.poetry]`                 | `poetry.lock`                    |
| PDM        | `pdm.lock` or `[tool.pdm]`                       | `pdm.lock`                       |
| conda      | `environment.yml`                                | `conda-lock.yml` (conda-lock)    |
| pixi       | `pixi.toml` or `[tool.pixi]`                     | `pixi.lock`                      |

For a new project: **uv**, unless it needs non-Python binaries (below).

## uv — default

Covered by `config.md`. Two additions:

- `uv export --format pylock.toml` produces the standard PEP 751 lockfile for tools that
  cannot read `uv.lock`.
- The `uv_build` backend only builds pure Python; keep `hatchling` as the default backend.

## Poetry 2.x

Poetry 2 reads the standard `[project]` table (PEP 621); `[tool.poetry]` keeps only what
the standard lacks.

```toml
[build-system]
requires = ["poetry-core>=2.0"]
build-backend = "poetry.core.masonry.api"

[project]
name = "my-project"
version = "0.1.0"
requires-python = ">=3.13"
license = "MIT"                  # PEP 639 — SPDX expression (Poetry ≥ 2.2)
dependencies = ["httpx>=0.28"]

[dependency-groups]              # PEP 735 (Poetry ≥ 2.2)
dev = ["pytest", "ruff"]
```

| Task                    | Command                                                    |
| :---------------------- | :--------------------------------------------------------- |
| Install from the lock   | `poetry sync` (`poetry install --sync` is deprecated)      |
| Run a tool              | `poetry run <tool>`                                        |
| Add a dev dependency    | `poetry add --group dev <pkg>`                             |
| Build                   | `poetry build`                                             |
| Export requirements     | `poetry-plugin-export` — not bundled since Poetry 2.0      |

- New Poetry projects use `[project]` + `[dependency-groups]`. On a Poetry 1.x layout
  (`[tool.poetry.dependencies]`), keep it unless the user asks to migrate.
- Commit `poetry.lock`.

## conda — when Python is not the only dependency

Use conda (or pixi) when the project needs binaries pip cannot provide cleanly: CUDA, GDAL,
MKL, compilers, R or C libraries. Otherwise uv is simpler and faster.

```yaml
# environment.yml
name: my-project
channels:
  - conda-forge
dependencies:
  - python=3.13
  - numpy
  - gdal
  - pip
  - pip:
      - my-pure-python-dep
```

Rules from the conda documentation:

- Install everything possible with conda **first**; pip only for what conda lacks.
- Never run conda again after pip in the same environment — recreate the environment.
- Never `pip install --user`.

And:

- One channel, `conda-forge` — mixing it with `defaults` causes solver conflicts.
- Lock it: `conda-lock` (or `conda export --file conda-lock.yaml` with conda ≥ 26.5), and
  commit the lockfile.

## pixi — conda environments with a project workflow

pixi resolves conda-forge packages and PyPI packages (through uv) into one lockfile. It is
the better choice for a new project that needs conda packages.

- Manifest: `pixi.toml`, or `[tool.pixi]` in `pyproject.toml` for a Python project.
- Lockfile: `pixi.lock` — commit it.
- Commands: `pixi install`, `pixi run <task>`, `pixi add <pkg>`, `pixi add --pypi <pkg>`.
- `[project].dependencies` are read as PyPI dependencies; `[tool.uv.sources]` is ignored.
