import fs from 'node:fs';
import path from 'node:path';

type Json = Record<string, unknown>;

export const PORTABLE_SCHEMA = 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json';

export interface PluginMeta {
  name: string;
  description?: string;
  version?: string;
  author?: unknown;
}

export interface PackageMeta {
  homepage?: string;
  license?: string;
  repository?: { url?: string } | string;
}

export interface CodexEntryInput {
  name: string;
  source: string;
  category: string;
}

// Manifeste portable Agent Plugins, lu par Codex (et les clients du même format) à
// la racine du plugin. `.claude-plugin/plugin.json` reste la source : celui-ci en
// est dérivé, sans les champs propres à ezai (`metadata`), que Codex ignorerait.
export function portableManifest(meta: PluginMeta, pkg: PackageMeta): Json {
  const repository = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
  const manifest: Json = { $schema: PORTABLE_SCHEMA, name: meta.name };
  if (meta.version) manifest.version = meta.version;
  manifest.description = meta.description || '';
  if (meta.author) manifest.author = meta.author;
  if (pkg.homepage) manifest.homepage = pkg.homepage;
  if (repository) manifest.repository = repository.replace(/^git\+/, '');
  if (pkg.license) manifest.license = pkg.license;
  return manifest;
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// Catalogue natif de Codex (`.agents/plugins/marketplace.json`). Codex exige
// `policy` et `category` sur chaque entrée ; les skills sont des instructions
// sans service tiers, d'où une authentification jamais sollicitée en pratique.
export function codexMarketplace(name: string, entries: CodexEntryInput[]): Json {
  return {
    name,
    interface: { displayName: 'ezai marketplace' },
    plugins: entries.map((entry) => ({
      name: entry.name,
      source: { source: 'local', path: entry.source },
      policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
      category: titleCase(entry.category),
    })),
  };
}

// Règles agentskills.io : `skills/<nom>/SKILL.md`, et le `name` du frontmatter
// identique au dossier. Retourne les anomalies au lieu de lever : build-index
// les affiche comme le reste de ses avertissements.
export function validateSkillLayout(pluginDir: string, pluginName: string): string[] {
  const skillFile = path.join(pluginDir, 'skills', pluginName, 'SKILL.md');
  const label = `  [skill] ${pluginName}`;
  if (!fs.existsSync(skillFile)) return [`${label} : skills/${pluginName}/SKILL.md introuvable`];
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(skillFile, 'utf8'));
  const name = frontmatter?.[1] && /^name:\s*["']?([^"'\s]+)/m.exec(frontmatter[1])?.[1];
  if (name !== pluginName) {
    return [`${label} : name "${name ?? '?'}" du frontmatter ≠ dossier "${pluginName}"`];
  }
  return [];
}

export function writeJson(file: string, data: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}
