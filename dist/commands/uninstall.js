"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolvePlatforms = void 0;
exports.unlinkFromPlatforms = unlinkFromPlatforms;
exports.runUninstall = runUninstall;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const platforms_1 = require("../platforms");
Object.defineProperty(exports, "resolvePlatforms", { enumerable: true, get: function () { return platforms_1.resolvePlatforms; } });
const install_1 = require("./install");
function unlinkFromPlatforms(skillNames, platformDirs = platforms_1.DEFAULT_PLATFORMS) {
    for (const name of skillNames)
        (0, install_1.assertSafePluginName)(name);
    for (const platform of platformDirs) {
        const skillsDir = node_path_1.default.join(platform.dir, 'skills');
        for (const skillName of skillNames) {
            const dest = node_path_1.default.join(skillsDir, skillName);
            try {
                node_fs_1.default.readlinkSync(dest);
                node_fs_1.default.rmSync(dest, { recursive: true, force: true });
                console.info(`  ✕ ${platform.name.padEnd(12)} → ${dest}`);
            }
            catch (err) {
                const code = err.code;
                if (code === 'ENOENT')
                    continue;
                if (code === 'EINVAL') {
                    console.warn(`  [warn] ${platform.name} : ${dest} est un dossier réel, non supprimé`);
                    continue;
                }
                console.warn(`  [warn] ${platform.name} : impossible de supprimer le lien pour ${skillName} — ${err.message}`);
            }
        }
    }
}
async function runUninstall(skillName, options, catalogue) {
    const agentsSkillsDir = (0, platforms_1.resolveAgentsSkillsDir)(options.dest);
    // Source de vérité : seuls les skills du catalogue peuvent être désinstallés
    const { plugins } = await catalogue.fetchCatalogue();
    const catalogueNames = new Set(plugins.map((p) => p.name));
    let targets;
    if (skillName) {
        if (!catalogueNames.has(skillName)) {
            console.error(`"${skillName}" n'est pas un skill du catalogue ezai.`);
            console.error('Utilisez `ezai list` pour voir les skills disponibles.');
            throw new Error(`"${skillName}" n'est pas un skill du catalogue ezai`);
        }
        (0, install_1.assertSafePluginName)(skillName);
        const skillDir = node_path_1.default.join(agentsSkillsDir, skillName);
        if (!node_fs_1.default.existsSync(skillDir)) {
            console.error(`Skill "${skillName}" non installé dans ${agentsSkillsDir}`);
            throw new Error(`Skill "${skillName}" non installé`);
        }
        targets = [skillName];
    }
    else {
        if (!node_fs_1.default.existsSync(agentsSkillsDir)) {
            console.info('Aucun skill installé (dossier .agents/skills/ introuvable).\n');
            return;
        }
        // Intersection : installés ET dans le catalogue
        const installed = node_fs_1.default
            .readdirSync(agentsSkillsDir, { withFileTypes: true })
            .filter((d) => d.isDirectory())
            .map((d) => d.name);
        targets = installed.filter((name) => catalogueNames.has(name));
        if (targets.length === 0) {
            console.info('Aucun skill ezai installé.\n');
            return;
        }
    }
    for (const name of targets)
        (0, install_1.assertSafePluginName)(name);
    const platformDirs = options._platformDirs || (0, platforms_1.resolvePlatforms)(options);
    // 1. Supprimer les symlinks plateformes en premier
    unlinkFromPlatforms(targets, platformDirs);
    // 2. Supprimer les fichiers dans .agents/skills/
    console.info('');
    for (const name of targets) {
        const skillDir = node_path_1.default.join(agentsSkillsDir, name);
        node_fs_1.default.rmSync(skillDir, { recursive: true, force: true });
        console.info(`  - ${name}`);
    }
    const label = targets.length === 1 ? `"${targets[0]}"` : `${targets.length} skills`;
    console.info(`\n${label} désinstallé(s) de ${agentsSkillsDir}\n`);
}
