"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MANAGED_PREFIX = void 0;
exports.collectManagedSkills = collectManagedSkills;
exports.runPurge = runPurge;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const platforms_1 = require("../platforms");
const uninstall_1 = require("./uninstall");
exports.MANAGED_PREFIX = 'ezai-';
// Recense tous les skills « gérés » (préfixe ezai-) actuellement présents, qu'ils
// soient encore dans le catalogue ou devenus obsolètes (renommés / retirés). On
// scanne .agents/skills/ ET chaque dossier skills/ de plateforme pour attraper
// aussi un symlink dont la cible .agents a déjà disparu.
function collectManagedSkills(agentsSkillsDir, platformDirs) {
    const managed = new Set();
    const scan = (dir) => {
        if (!node_fs_1.default.existsSync(dir))
            return;
        for (const entry of node_fs_1.default.readdirSync(dir, { withFileTypes: true })) {
            if (entry.name.startsWith(exports.MANAGED_PREFIX))
                managed.add(entry.name);
        }
    };
    scan(agentsSkillsDir);
    for (const platform of platformDirs) {
        scan(node_path_1.default.join(platform.dir, 'skills'));
    }
    return [...managed].sort((a, b) => a.localeCompare(b));
}
async function runPurge(options, catalogue) {
    const agentsSkillsDir = (0, platforms_1.resolveAgentsSkillsDir)(options.dest);
    const platformDirs = options._platformDirs || (0, platforms_1.resolvePlatforms)(options);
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
    (0, uninstall_1.unlinkFromPlatforms)(stale, platformDirs);
    // 2. Supprimer les dossiers dans .agents/skills/.
    console.info('');
    for (const name of stale) {
        const skillDir = node_path_1.default.join(agentsSkillsDir, name);
        if (node_fs_1.default.existsSync(skillDir)) {
            node_fs_1.default.rmSync(skillDir, { recursive: true, force: true });
        }
        console.info(`  - ${name}`);
    }
    const label = stale.length === 1 ? `"${stale[0]}"` : `${stale.length} skills obsolètes`;
    console.info(`\n${label} purgé(s).\n`);
}
