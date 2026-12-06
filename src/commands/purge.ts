import fs from 'node:fs';
import path from 'node:path';
import { resolveAgentsSkillsDir, resolvePlatforms } from '../platforms';
import type { CatalogueSource, Platform, TargetOptions } from '../types';
import { unlinkFromPlatforms } from './uninstall';

export const MANAGED_PREFIX = 'ezai-';

// Recense tous les skills « gérés » (préfixe ezai-) actuellement présents, qu'ils
// soient encore dans le catalogue ou devenus obsolètes (renommés / retirés). On
// scanne .agents/skills/ ET chaque dossier skills/ de plateforme pour attraper
// aussi un symlink dont la cible .agents a déjà disparu.
export function collectManagedSkills(agentsSkillsDir: string, platformDirs: Platform[]): string[] {
  const managed = new Set<string>();

  const scan = (dir: string): void => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(MANAGED_PREFIX)) managed.add(entry.name);
    }
  };

  scan(agentsSkillsDir);
  for (const platform of platformDirs) {
    scan(path.join(platform.dir, 'skills'));
  }

  return [...managed].sort((a, b) => a.localeCompare(b));
}

export async function runPurge(options: TargetOptions, catalogue: CatalogueSource): Promise<void> {
  const agentsSkillsDir = resolveAgentsSkillsDir(options.dest);
  const platformDirs = options._platformDirs || resolvePlatforms(options);

  // Obsolète = skill géré (ezai-) présent en local mais absent du catalogue courant.
  const { plugins } = await catalogue.fetchCatalogue();
  const catalogueNames = new Set(plugins.map((p) => p.name));
  const managed = collectManagedSkills(agentsSkillsDir, platformDirs);
  const stale = managed.filter((name) => !catalogueNames.has(name));

  if (stale.length === 0) {
    console.info('Aucun skill obsolète à purger.\n');
    return;
  }

  // 1. Supprimer les symlinks plateformes en premier.
  console.info('Purge des skills obsolètes :');
  unlinkFromPlatforms(stale, platformDirs);

  // 2. Supprimer les dossiers dans .agents/skills/.
  console.info('');
  for (const name of stale) {
    const skillDir = path.join(agentsSkillsDir, name);
    if (fs.existsSync(skillDir)) {
      fs.rmSync(skillDir, { recursive: true, force: true });
    }
    console.info(`  - ${name}`);
  }

  const label = stale.length === 1 ? `"${stale[0]}"` : `${stale.length} skills obsolètes`;
  console.info(`\n${label} purgé(s).\n`);
}
