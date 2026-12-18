import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_PLATFORMS, resolveAgentsSkillsDir, resolvePlatforms } from '../platforms';
import type { CatalogueSource, Platform, Plugin, TargetOptions } from '../types';

interface RuntimeFile {
  src: string;
  dest: string;
}

// Entrées (fichier ou dossier) du dossier du skill qui sont copiées chez
// l'utilisateur. Tout le reste (`assets/`, fichiers de travail, …) reste dans le
// paquet ; les manifestes et `evals/` vivent à la racine du plugin, hors du skill.
export const RUNTIME_INCLUDE: readonly string[] = ['SKILL.md', 'references', 'scripts'];

export function assertSafeRelPath(p: unknown): asserts p is string {
  if (typeof p !== 'string' || p.length === 0) throw new Error('chemin invalide');
  if (path.isAbsolute(p) || p.split(/[\\/]/).includes('..')) {
    throw new Error(`chemin non sûr détecté : ${p}`);
  }
}

export function assertSafePluginName(name: unknown): asserts name is string {
  if (typeof name !== 'string' || !/^ezai-[a-z0-9-]+$/.test(name)) {
    throw new Error(`nom de plugin invalide : ${name}`);
  }
  assertSafeRelPath(name);
}

function collectFiles(dir: string, baseDir: string, result: RuntimeFile[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, baseDir, result);
    } else {
      const dest = path.relative(baseDir, fullPath).replaceAll('\\', '/');
      result.push({ src: fullPath, dest });
    }
  }
}

// Construit la liste des fichiers à installer en ne retenant que les entrées
// présentes dans la whitelist RUNTIME_INCLUDE (fichiers copiés tels quels,
// dossiers parcourus récursivement).
export function collectRuntimeFiles(
  pluginDir: string,
  include: readonly string[] = RUNTIME_INCLUDE
): RuntimeFile[] {
  const files: RuntimeFile[] = [];
  for (const name of include) {
    const entryPath = path.join(pluginDir, name);
    let stat: fs.Stats;
    try {
      stat = fs.statSync(entryPath);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw e;
    }
    if (stat.isDirectory()) {
      collectFiles(entryPath, pluginDir, files);
    } else {
      files.push({ src: entryPath, dest: name });
    }
  }
  return files;
}

// Libère `dest` avant la pose du lien. Retourne false si la place est prise par
// un vrai dossier : on ne supprime jamais autre chose qu'un lien.
function clearLinkTarget(dest: string, platformName: string): boolean {
  try {
    fs.readlinkSync(dest);
    fs.rmSync(dest, { recursive: true, force: true });
    return true;
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') return true;
    if (code === 'EINVAL') {
      console.warn(
        `  [warn] ${platformName} : ${dest} est un dossier réel, non remplacé — supprimez-le manuellement si nécessaire`
      );
      return false;
    }
    throw e;
  }
}

export function linkToPlatforms(
  skillNames: string[],
  agentsDir: string,
  platformDirs: Platform[] = DEFAULT_PLATFORMS
): void {
  const symlinkType = process.platform === 'win32' ? 'junction' : 'dir';
  let linked = 0;

  for (const platform of platformDirs) {
    if (!fs.existsSync(platform.dir)) continue;

    const skillsDir = path.join(platform.dir, 'skills');
    try {
      fs.mkdirSync(skillsDir, { recursive: true });
    } catch {
      console.warn(`  [warn] ${platform.name} : impossible de créer ${skillsDir}`);
      continue;
    }

    for (const skillName of skillNames) {
      assertSafePluginName(skillName);
      const src = path.resolve(path.join(agentsDir, skillName));
      const dest = path.join(skillsDir, skillName);
      try {
        if (!clearLinkTarget(dest, platform.name)) continue;
        fs.symlinkSync(src, dest, symlinkType);
        console.info(`  ↔ ${platform.name.padEnd(12)} → ${dest}`);
        linked++;
      } catch (err) {
        console.warn(
          `  [warn] ${platform.name} : impossible de créer le lien pour ${skillName} — ${(err as Error).message}`
        );
      }
    }
  }

  if (linked > 0) console.info('');
}

// Disposition agentskills.io, lue aussi par Claude Code et Codex : le skill d'un
// plugin vit dans `<plugin>/skills/<nom>/`, et son nom est celui de son dossier.
function resolveSkillDir(plugin: Plugin): string {
  const rawSource = plugin.source;
  const pluginRelPath = (
    typeof rawSource === 'string' ? rawSource : rawSource?.path || plugin.path || ''
  ).replace(/^\.\//, '');
  assertSafeRelPath(pluginRelPath);
  return path.join(path.resolve(__dirname, '..', '..'), pluginRelPath, 'skills', plugin.name);
}

export async function runInstall(
  pluginName: string | undefined,
  options: TargetOptions,
  catalogue: CatalogueSource
): Promise<void> {
  const { plugins } = await catalogue.fetchCatalogue();

  const targets = pluginName ? plugins.filter((p) => p.name === pluginName) : plugins;

  if (pluginName && targets.length === 0) {
    console.error(`Plugin "${pluginName}" introuvable dans le catalogue.`);
    console.error('Utilisez `ezai list` pour voir les plugins disponibles.');
    throw new Error(`Plugin "${pluginName}" introuvable`);
  }

  const agentsSkillsDir = resolveAgentsSkillsDir(options.dest);
  const platformDirs = options._platformDirs || resolvePlatforms(options);
  const installedNames: string[] = [];

  // Tout est vérifié avant la première suppression : un catalogue distant peut
  // référencer un plugin absent de ce paquet, et l'install existante doit survivre.
  const sources = targets.map((plugin) => {
    assertSafePluginName(plugin.name);
    const skillDir = resolveSkillDir(plugin);
    if (!fs.existsSync(path.join(skillDir, 'SKILL.md'))) {
      console.error(`Plugin "${plugin.name}" absent du paquet local — mettez à jour ezai.`);
      throw new Error(`Plugin "${plugin.name}" absent du paquet local`);
    }
    return { plugin, skillDir };
  });

  for (const { plugin, skillDir } of sources) {
    const destDir = path.join(agentsSkillsDir, plugin.name);
    // Purge le dossier du skill avant copie : une nouvelle version ne doit pas
    // hériter des fichiers d'une install antérieure (ex. evals/ ou graphify-out/
    // retirés de la whitelist, ou une référence supprimée en amont).
    fs.rmSync(destDir, { recursive: true, force: true });
    fs.mkdirSync(destDir, { recursive: true });

    const files = collectRuntimeFiles(skillDir);

    for (const { src, dest } of files) {
      const destFile = path.join(destDir, dest);
      const resolved = path.resolve(destFile);
      if (!resolved.startsWith(path.resolve(destDir) + path.sep)) {
        throw new Error(`tentative d'écriture hors du répertoire cible : ${resolved}`);
      }
      fs.mkdirSync(path.dirname(destFile), { recursive: true });
      fs.copyFileSync(src, destFile);
      console.info(`  + ${plugin.name}/${dest}`);
    }
    installedNames.push(plugin.name);
  }

  console.info('');
  linkToPlatforms(installedNames, agentsSkillsDir, platformDirs);

  const label =
    installedNames.length === 1 ? `"${installedNames[0]}"` : `${installedNames.length} plugins`;
  console.info(`${label} installé(s) dans ${agentsSkillsDir}\n`);
}
