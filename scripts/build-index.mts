#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import {
  codexMarketplace,
  type PackageMeta,
  portableManifest,
  validateSkillLayout,
  writeJson,
} from './lib/agent-manifests.mts';
import { findPluginDirs } from './lib/find-plugins.mts';

type Json = Record<string, unknown>;

interface CatalogueEntry {
  name: string;
  description: string;
  source: string;
  category: string;
  version?: string;
  author?: unknown;
  metadata?: { capabilities?: unknown; composes?: unknown };
}

// Clés de premier niveau reconnues par Claude Code dans plugin.json
// (https://code.claude.com/docs/en/plugins/manifest-reference). Toute autre clé
// est retirée au chargement, avec un avertissement dans l'interface des
// marketplaces : nos données propres vont dans `metadata`.
const PLUGIN_JSON_KEYS = new Set([
  '$schema',
  'name',
  'displayName',
  'version',
  'description',
  'author',
  'homepage',
  'repository',
  'license',
  'keywords',
  'metadata',
  'icon',
  'documentationUrl',
  'supportUrl',
  'privacyPolicyUrl',
  'termsOfServiceUrl',
  'defaultEnabled',
  'engines',
  'dependencies',
  'network',
  'userConfig',
  'types',
  'channels',
  'skills',
  'commands',
  'agents',
  'hooks',
  'mcpServers',
  'lspServers',
  'outputStyles',
  'workflows',
  'experimental',
]);

interface Assertion {
  id?: string;
  type?: string;
  value?: unknown;
}

interface EvalCase {
  id?: unknown;
  prompt?: unknown;
  assertions?: Assertion[];
}

const ROOT = path.resolve(import.meta.dirname, '..');
const PLUGINS_DIR = path.join(ROOT, 'plugins');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as PackageMeta & {
  version: string;
};
const PKG_VERSION = PKG.version;
const OUTPUT = path.join(ROOT, '.claude-plugin', 'marketplace.json');
const CODEX_OUTPUT = path.join(ROOT, '.agents', 'plugins', 'marketplace.json');
const skillWarnings: string[] = [];

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function buildIndex(): Json & { plugins: CatalogueEntry[] } {
  if (!fs.existsSync(PLUGINS_DIR)) {
    console.info('Dossier plugins/ introuvable. Catalogue vide généré.');
    return {
      $schema: 'https://json.schemastore.org/claude-code-marketplace.json',
      name: 'ezai-marketplace',
      version: PKG_VERSION,
      description: 'Marketplace of AI skills for developers',
      owner: { name: 'ezai', email: 'floriansalort@outlook.fr' },
      updatedAt: today(),
      plugins: [],
    };
  }

  const entries = findPluginDirs(PLUGINS_DIR)
    .map((pluginDir) => {
      const pluginJsonPath = path.join(pluginDir, '.claude-plugin', 'plugin.json');
      const meta = JSON.parse(fs.readFileSync(pluginJsonPath, 'utf8'));
      const unknownKeys = Object.keys(meta).filter((k) => !PLUGIN_JSON_KEYS.has(k));
      if (unknownKeys.length > 0) {
        console.warn(
          `  [plugin.json] ${meta.name} : clé(s) non reconnue(s) par Claude Code : ${unknownKeys.join(', ')} (à déplacer dans metadata)`
        );
      }
      skillWarnings.push(...validateSkillLayout(pluginDir, meta.name));
      writeJson(path.join(pluginDir, 'plugin.json'), portableManifest(meta, PKG));
      const custom = meta.metadata ?? {};
      const relSource = path.relative(ROOT, pluginDir).replaceAll('\\', '/');
      const entry: CatalogueEntry = {
        name: meta.name,
        description: meta.description || '',
        source: `./${relSource}`,
        category: custom.category || 'development',
      };
      if (meta.version) entry.version = meta.version;
      if (meta.author) entry.author = meta.author;
      // `capabilities` et `composes` ne sont pas des champs d'entrée de marketplace :
      // ils vont dans `metadata`, objet libre que Claude Code ne lit pas.
      const entryMeta: NonNullable<CatalogueEntry['metadata']> = {};
      if (custom.capabilities) entryMeta.capabilities = custom.capabilities;
      if (custom.composes) entryMeta.composes = custom.composes;
      if (Object.keys(entryMeta).length > 0) entry.metadata = entryMeta;
      return entry;
    })
    .filter(Boolean);

  return {
    $schema: 'https://json.schemastore.org/claude-code-marketplace.json',
    name: 'ezai-marketplace',
    version: PKG_VERSION,
    description: 'Curated marketplace of AI skills for senior developers (Python / JS/TS)',
    owner: { name: 'ezai', email: 'floriansalort@outlook.fr' },
    updatedAt: today(),
    plugins: entries,
  };
}

const VALID_ASSERTION_TYPES = new Set<string | undefined>([
  'contains',
  'regex',
  'not_contains',
  'import_order',
  'no_logic_change',
]);

// Chaque niveau retourne ses messages au lieu d'incrémenter un compteur partagé :
// le comptage et l'affichage restent à la charge de validateEvals.
function validateAssertion(a: Assertion, loc: string): string[] {
  const warnings: string[] = [];
  if (!VALID_ASSERTION_TYPES.has(a.type)) {
    warnings.push(
      `${loc} assertion "${a.id ?? '?'}" : type "${a.type}" inconnu (valides : ${[...VALID_ASSERTION_TYPES].join(', ')})`
    );
  }
  if (typeof a.value !== 'string' || a.value.trim() === '') {
    warnings.push(`${loc} assertion "${a.id ?? '?'}" : value manquante`);
  }
  return warnings;
}

function validateEval(ev: EvalCase, prefix: string): string[] {
  const loc = `${prefix}#${ev.id ?? '?'}`;
  const warnings: string[] = [];
  if (typeof ev.id !== 'number') warnings.push(`${loc} : id doit être un number`);
  if (typeof ev.prompt !== 'string' || ev.prompt.trim() === '') {
    warnings.push(`${loc} : prompt manquant`);
  }
  if (!Array.isArray(ev.assertions)) {
    warnings.push(`${loc} : assertions[] absent (requis depuis Phase 4)`);
    return warnings;
  }
  for (const a of ev.assertions) warnings.push(...validateAssertion(a, loc));
  return warnings;
}

function validateEvalFile(filePath: string, prefix: string): string[] {
  let data: { skill_name?: unknown; evals?: EvalCase[] };
  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return [`${prefix} : JSON invalide`];
  }

  const warnings: string[] = [];
  if (typeof data.skill_name !== 'string') {
    warnings.push(`${prefix} : champ skill_name manquant ou non-string`);
  }
  if (!Array.isArray(data.evals)) {
    warnings.push(`${prefix} : champ evals[] manquant`);
    return warnings;
  }

  for (const ev of data.evals) warnings.push(...validateEval(ev, prefix));

  if (typeof data.skill_name === 'string' && !data.skill_name.startsWith('ezai-')) {
    warnings.push(`${prefix} : skill_name "${data.skill_name}" ne commence pas par "ezai-"`);
  }
  return warnings;
}

function validateEvals(pluginsDir: string): void {
  if (!fs.existsSync(pluginsDir)) return;
  const warnings: string[] = [];

  for (const pluginDir of findPluginDirs(pluginsDir)) {
    const evalsDir = path.join(pluginDir, 'evals');
    if (!fs.existsSync(evalsDir)) continue;

    for (const file of fs.readdirSync(evalsDir)) {
      if (!file.startsWith('eval_set_') || !file.endsWith('.json')) continue;
      const prefix = `  [eval] ${path.basename(pluginDir)}/${file}`;
      warnings.push(...validateEvalFile(path.join(evalsDir, file), prefix));
    }
  }

  for (const warning of warnings) console.warn(warning);
  if (warnings.length === 0) {
    console.info('  Evals : OK (aucune anomalie de schéma détectée)');
  } else {
    console.warn(`  Evals : ${warnings.length} avertissement(s) de schéma`);
  }
}

function preserveCatalogueDate(catalogue: Json): void {
  let previous: unknown;
  try {
    previous = JSON.parse(fs.readFileSync(OUTPUT, 'utf8'));
  } catch (error) {
    if (error instanceof SyntaxError || (error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw error;
  }
  if (!previous || typeof previous !== 'object' || Array.isArray(previous)) return;

  const { updatedAt } = previous as Json;
  if (
    typeof updatedAt === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(updatedAt) &&
    isDeepStrictEqual(previous, { ...catalogue, updatedAt })
  ) {
    catalogue.updatedAt = updatedAt;
  }
}

const catalogue = buildIndex();
preserveCatalogueDate(catalogue);
fs.writeFileSync(OUTPUT, JSON.stringify(catalogue, null, 2), 'utf8');
console.info(`\nCatalogue régénéré : ${catalogue.plugins.length} plugin(s) indexé(s).`);
console.info(`Fichier : ${OUTPUT}`);
writeJson(CODEX_OUTPUT, codexMarketplace(String(catalogue.name), catalogue.plugins));
console.info(`Catalogue Codex : ${CODEX_OUTPUT} (+ plugin.json portable par plugin)`);
for (const warning of skillWarnings) console.warn(warning);
validateEvals(PLUGINS_DIR);
console.info();
