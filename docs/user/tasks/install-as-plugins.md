# Install as plugins in Claude Code or Codex

Add the repository as a plugin marketplace, then install skills from the client itself,
without the `ezai` CLI. Each skill is a plugin with the same name.

## 🔧 Prerequisites

- Claude Code or the Codex CLI
- Network access to GitHub

## 📝 Steps — Claude Code

1. In a Claude Code session, add the marketplace:

   ```text
   /plugin marketplace add neuraaak/ezai-marketplace
   ```

2. Install a skill by name:

   ```text
   /plugin install ezai-docs-writer@ezai-marketplace
   ```

## 📝 Steps — Codex

1. Add the marketplace:

   ```bash
   codex plugin marketplace add neuraaak/ezai-marketplace
   ```

2. List the plugins, then install one:

   ```bash
   codex plugin list
   codex plugin add ezai-docs-writer@ezai-marketplace
   ```

## ✅ Result

The client copies the plugin into its own cache and loads the skill from
`skills/<skill-name>/SKILL.md`. Updates come from the client's marketplace update command,
not from `ezai install`.

::: tip Plugins or the CLI, not both
A skill installed both as a plugin and through `ezai install` appears twice in Claude Code.
Pick one route per client.
:::

## ➡️ Next steps

- [Find a skill before installing](./find-a-skill.md)
- [Install skills](./install-skills.md) with the CLI, for Gemini CLI, Copilot CLI, Vibe
  and Kimi Code
