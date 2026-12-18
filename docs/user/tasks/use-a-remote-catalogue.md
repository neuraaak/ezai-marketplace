# Use a remote catalogue

Replace the skill list bundled with the package by one published at a URL — for example a
list your team maintains.

## 🔧 Prerequisites

- The `ezai` command is available ([Get started](../get-started.md))
- An `https://` URL returning a JSON document with a `plugins` array, no larger than 1 MiB
- Network access from your machine

## 📝 Steps

1. Set `EZAI_CATALOGUE_URL` in the command you run:

   ```bash
   EZAI_CATALOGUE_URL=https://example.com/catalogue.json ezai install
   ```

2. The same variable applies to every command that reads the catalogue — `list`, `search`,
   `info`, `install`, `uninstall` and `purge`:

   ```bash
   EZAI_CATALOGUE_URL=https://example.com/catalogue.json ezai list
   ```

## ✅ Result

The command uses the remote list instead of the bundled one. The request times out after
10 seconds.

`ezai` rejects the whole list, and changes nothing on disk, when any of these rules fails:

- The URL uses `https://`. Plain `http://` is accepted only for `localhost`, `127.0.0.1`
  and `[::1]`, for local testing.
- The response is 1 MiB or smaller.
- Every entry has a `name` that starts with `ezai-` and contains only lowercase letters,
  digits and hyphens, and a `description` string. A `category`, when present, is a string.

The list is rejected rather than trimmed because `purge` removes every installed `ezai-`
skill the list does not name: a dropped entry would delete that skill.

::: warning A remote list does not ship the skill files
`install` still copies from the skill files bundled inside your installed
`ezai-marketplace` package. If the remote list names a skill that is not in your package,
the installation stops with `Plugin "<name>" absent du paquet local` and nothing already
installed is removed. Upgrade the package to get the files.
:::

If the URL cannot be read, see [Troubleshooting](../troubleshooting.md).

## ➡️ Next steps

- [Install skills](./install-skills.md)
- [Install to a shared directory](./install-to-a-shared-directory.md)
