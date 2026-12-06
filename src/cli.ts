import fs from 'node:fs';
import path from 'node:path';
import { Command } from 'commander';
import * as catalogue from './catalogue';
import { runInfo } from './commands/info';
import { runInstall } from './commands/install';
import { runList } from './commands/list';
import { runPurge } from './commands/purge';
import { runSearch } from './commands/search';
import { runUninstall } from './commands/uninstall';
import type { TargetOptions } from './types';

const { version } = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '..', 'package.json'), 'utf8')
) as { version: string };

const program = new Command();

const BASE_DIR_HELP = 'Répertoire de base (défaut : répertoire home)';

function addTargetOptions(command: Command, destHelp: string, platformVerb: string): Command {
  return command
    .option('--dest <chemin>', destHelp)
    .option('--claude', `${platformVerb} ~/.claude/skills/`);
}

program
  .name('ezai')
  .description(
    'Installer des skills partagés avec Codex, Claude Code, Gemini CLI, Copilot, Vibe et Kimi Code'
  )
  .version(version);

program
  .command('list')
  .description('Lister tous les plugins disponibles')
  .action(() => runList(catalogue));

program
  .command('search <terme>')
  .description('Rechercher un plugin par nom ou catégorie')
  .action((terme: string) => runSearch(terme, catalogue));

program
  .command('info <plugin>')
  .description("Afficher les détails d'un plugin")
  .action((plugin: string) => runInfo(plugin, catalogue));

addTargetOptions(
  program.command('install [plugin]'),
  'Répertoire de destination (défaut : répertoire home)',
  'Déployer les symlinks vers'
)
  .option('--no-links', 'Écrire uniquement dans .agents/skills/, sans créer aucun lien')
  .description('Installer dans .agents/skills/ (Codex et autres) et créer le lien Claude Code')
  .action((plugin: string | undefined, options: TargetOptions) =>
    runInstall(plugin, options, catalogue)
  );

addTargetOptions(program.command('purge'), BASE_DIR_HELP, 'Sélectionner les liens dans')
  .description('Supprimer les skills obsolètes du stockage partagé et leurs liens')
  .action((options: TargetOptions) => runPurge(options, catalogue));

addTargetOptions(
  program.command('uninstall [skill]'),
  BASE_DIR_HELP,
  'Sélectionner les liens à supprimer dans'
)
  .description('Supprimer du stockage partagé un skill (ou tous) et son lien')
  .action((skill: string | undefined, options: TargetOptions) =>
    runUninstall(skill, options, catalogue)
  );

program.parseAsync().catch((err: Error) => {
  console.error(err.message);
  process.exitCode = 1;
});
