import fs from 'node:fs';
import path from 'node:path';

// Un plugin = tout dossier contenant `.claude-plugin/plugin.json`. Les dossiers
// de regroupement sous plugins/ (personas/, experts/) sont purement
// organisationnels : on les traverse sans jamais les nommer en dur.
export function findPluginDirs(pluginsDir: string): string[] {
  if (!fs.existsSync(pluginsDir)) return [];

  const found: string[] = [];
  for (const entry of fs.readdirSync(pluginsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(pluginsDir, entry.name);
    if (fs.existsSync(path.join(dir, '.claude-plugin', 'plugin.json'))) {
      found.push(dir);
    } else {
      found.push(...findPluginDirs(dir));
    }
  }
  return found.sort((a, b) => a.localeCompare(b));
}
