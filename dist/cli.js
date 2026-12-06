"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const commander_1 = require("commander");
const catalogue = __importStar(require("./catalogue"));
const info_1 = require("./commands/info");
const install_1 = require("./commands/install");
const list_1 = require("./commands/list");
const purge_1 = require("./commands/purge");
const search_1 = require("./commands/search");
const uninstall_1 = require("./commands/uninstall");
const { version } = JSON.parse(node_fs_1.default.readFileSync(node_path_1.default.resolve(__dirname, '..', 'package.json'), 'utf8'));
const program = new commander_1.Command();
const BASE_DIR_HELP = 'Répertoire de base (défaut : répertoire home)';
function addTargetOptions(command, destHelp, platformVerb) {
    return command
        .option('--dest <chemin>', destHelp)
        .option('--claude', `${platformVerb} ~/.claude/skills/`);
}
program
    .name('ezai')
    .description('Installer des skills partagés avec Codex, Claude Code, Gemini CLI, Copilot, Vibe et Kimi Code')
    .version(version);
program
    .command('list')
    .description('Lister tous les plugins disponibles')
    .action(() => (0, list_1.runList)(catalogue));
program
    .command('search <terme>')
    .description('Rechercher un plugin par nom ou catégorie')
    .action((terme) => (0, search_1.runSearch)(terme, catalogue));
program
    .command('info <plugin>')
    .description("Afficher les détails d'un plugin")
    .action((plugin) => (0, info_1.runInfo)(plugin, catalogue));
addTargetOptions(program.command('install [plugin]'), 'Répertoire de destination (défaut : répertoire home)', 'Déployer les symlinks vers')
    .option('--no-links', 'Écrire uniquement dans .agents/skills/, sans créer aucun lien')
    .description('Installer dans .agents/skills/ (Codex et autres) et créer le lien Claude Code')
    .action((plugin, options) => (0, install_1.runInstall)(plugin, options, catalogue));
addTargetOptions(program.command('purge'), BASE_DIR_HELP, 'Sélectionner les liens dans')
    .description('Supprimer les skills obsolètes du stockage partagé et leurs liens')
    .action((options) => (0, purge_1.runPurge)(options, catalogue));
addTargetOptions(program.command('uninstall [skill]'), BASE_DIR_HELP, 'Sélectionner les liens à supprimer dans')
    .description('Supprimer du stockage partagé un skill (ou tous) et son lien')
    .action((skill, options) => (0, uninstall_1.runUninstall)(skill, options, catalogue));
program.parseAsync().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
});
