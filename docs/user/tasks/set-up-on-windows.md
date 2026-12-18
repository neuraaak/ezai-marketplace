# Set up on Windows

Install the skills on Windows, with or without Node.js.

## 🔧 Prerequisites

- Node.js 24.22.1 or later, for the first route
- Git, for the second route

No administrator rights are needed either way.

## 📝 Steps — with Node.js

1. Install the CLI and run it, exactly as on Linux or macOS:

   ```powershell
   npm install -g ezai-marketplace
   ezai install
   ```

## 📝 Steps — without Node.js

1. Clone the repository:

   ```powershell
   git clone https://github.com/neuraaak/ezai-marketplace.git
   cd ezai-marketplace
   ```

2. Run the bundled batch script, which reproduces `ezai install`:

   ```bat
   scripts\install.bat                   REM all skills
   scripts\install.bat <skill>           REM a single skill
   scripts\install.bat <skill> <dest>    REM into a custom destination
   scripts\install.bat "" <dest>         REM all skills, custom destination
   ```

   When `<dest>` is omitted, `%USERPROFILE%` is used. Like `ezai install --dest`, a
   custom `<dest>` must already exist and sit under `%USERPROFILE%`, under the current
   folder, or under the absolute path in `EZAI_ALLOWED_DEST_ROOT`; any other destination
   is refused before anything is deleted.

## ✅ Result

The skills are installed in `%USERPROFILE%\.agents\skills\`, and a junction is created in
`.claude\skills\` when that directory exists. The other agents read the shared store
directly and get no junction.

With a custom `<dest>`, the store goes under `<dest>` but the junction stays in
`%USERPROFILE%\.claude\skills\`, as with `ezai install`. The script stops at the first
copy that fails and exits with an error.

Windows cannot create symbolic links without elevated rights, so `ezai` uses directory
junctions instead, automatically and with no configuration. The agents cannot tell the
difference.

The batch script copies the same files as `ezai install` — `SKILL.md`, `references\` and `scripts\` —
but it has no `list`, `search`, `info`, `uninstall` or `purge` counterpart. For those,
install Node.js and use the CLI.

## ➡️ Next steps

- [Install skills](./install-skills.md)
- [Choose whether a platform link is created](./choose-platform-links.md)
