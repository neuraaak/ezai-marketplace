"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RUNTIME_INCLUDE = void 0;
exports.assertSafeRelPath = assertSafeRelPath;
exports.assertSafePluginName = assertSafePluginName;
exports.collectRuntimeFiles = collectRuntimeFiles;
exports.linkToPlatforms = linkToPlatforms;
exports.runInstall = runInstall;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const platforms_1 = require("../platforms");
// Entrées (fichier ou dossier) du dossier du skill qui sont copiées chez
// l'utilisateur. Tout le reste (`assets/`, fichiers de travail, …) reste dans le
// paquet ; les manifestes et `evals/` vivent à la racine du plugin, hors du skill.
exports.RUNTIME_INCLUDE = ['SKILL.md', 'references', 'scripts'];
function assertSafeRelPath(p) {
    if (typeof p !== 'string' || p.length === 0)
        throw new Error('chemin invalide');
    if (node_path_1.default.isAbsolute(p) || p.split(/[\\/]/).includes('..')) {
        throw new Error(`chemin non sûr détecté : ${p}`);
    }
}
function assertSafePluginName(name) {
    if (typeof name !== 'string' || !/^ezai-[a-z0-9-]+$/.test(name)) {
        throw new Error(`nom de plugin invalide : ${name}`);
    }
    assertSafeRelPath(name);
}
function collectFiles(dir, baseDir, result) {
    for (const entry of node_fs_1.default.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = node_path_1.default.join(dir, entry.name);
        if (entry.isDirectory()) {
            collectFiles(fullPath, baseDir, result);
        }
        else {
            const dest = node_path_1.default.relative(baseDir, fullPath).replaceAll('\\', '/');
            result.push({ src: fullPath, dest });
        }
    }
}
// Construit la liste des fichiers à installer en ne retenant que les entrées
// présentes dans la whitelist RUNTIME_INCLUDE (fichiers copiés tels quels,
// dossiers parcourus récursivement).
function collectRuntimeFiles(pluginDir, include = exports.RUNTIME_INCLUDE) {
    const files = [];
    for (const name of include) {
        const entryPath = node_path_1.default.join(pluginDir, name);
        let stat;
        try {
            stat = node_fs_1.default.statSync(entryPath);
        }
        catch (e) {
            if (e.code === 'ENOENT')
                continue;
            throw e;
        }
        if (stat.isDirectory()) {
            collectFiles(entryPath, pluginDir, files);
        }
        else {
            files.push({ src: entryPath, dest: name });
        }
    }
    return files;
}
// Libère `dest` avant la pose du lien. Retourne false si la place est prise par
// un vrai dossier : on ne supprime jamais autre chose qu'un lien.
function clearLinkTarget(dest, platformName) {
    try {
        node_fs_1.default.readlinkSync(dest);
        node_fs_1.default.rmSync(dest, { recursive: true, force: true });
        return true;
    }
    catch (e) {
        const code = e.code;
        if (code === 'ENOENT')
            return true;
        if (code === 'EINVAL') {
            console.warn(`  [warn] ${platformName} : ${dest} est un dossier réel, non remplacé — supprimez-le manuellement si nécessaire`);
            return false;
        }
        throw e;
    }
}
function linkToPlatforms(skillNames, agentsDir, platformDirs = platforms_1.DEFAULT_PLATFORMS) {
    const symlinkType = process.platform === 'win32' ? 'junction' : 'dir';
    let linked = 0;
    for (const platform of platformDirs) {
        if (!node_fs_1.default.existsSync(platform.dir))
            continue;
        const skillsDir = node_path_1.default.join(platform.dir, 'skills');
        try {
            node_fs_1.default.mkdirSync(skillsDir, { recursive: true });
        }
        catch {
            console.warn(`  [warn] ${platform.name} : impossible de créer ${skillsDir}`);
            continue;
        }
        for (const skillName of skillNames) {
            assertSafePluginName(skillName);
            const src = node_path_1.default.resolve(node_path_1.default.join(agentsDir, skillName));
            const dest = node_path_1.default.join(skillsDir, skillName);
            try {
                if (!clearLinkTarget(dest, platform.name))
                    continue;
                node_fs_1.default.symlinkSync(src, dest, symlinkType);
                console.info(`  ↔ ${platform.name.padEnd(12)} → ${dest}`);
                linked++;
            }
            catch (err) {
                console.warn(`  [warn] ${platform.name} : impossible de créer le lien pour ${skillName} — ${err.message}`);
            }
        }
    }
    if (linked > 0)
        console.info('');
}
// Disposition agentskills.io, lue aussi par Claude Code et Codex : le skill d'un
// plugin vit dans `<plugin>/skills/<nom>/`, et son nom est celui de son dossier.
function resolveSkillDir(plugin) {
    const rawSource = plugin.source;
    const pluginRelPath = (typeof rawSource === 'string' ? rawSource : rawSource?.path || plugin.path || '').replace(/^\.\//, '');
    assertSafeRelPath(pluginRelPath);
    return node_path_1.default.join(node_path_1.default.resolve(__dirname, '..', '..'), pluginRelPath, 'skills', plugin.name);
}
async function runInstall(pluginName, options, catalogue) {
    const { plugins } = await catalogue.fetchCatalogue();
    const targets = pluginName ? plugins.filter((p) => p.name === pluginName) : plugins;
    if (pluginName && targets.length === 0) {
        console.error(`Plugin "${pluginName}" introuvable dans le catalogue.`);
        console.error('Utilisez `ezai list` pour voir les plugins disponibles.');
        throw new Error(`Plugin "${pluginName}" introuvable`);
    }
    const agentsSkillsDir = (0, platforms_1.resolveAgentsSkillsDir)(options.dest);
    const platformDirs = options._platformDirs || (0, platforms_1.resolvePlatforms)(options);
    const installedNames = [];
    // Tout est vérifié avant la première suppression : un catalogue distant peut
    // référencer un plugin absent de ce paquet, et l'install existante doit survivre.
    const sources = targets.map((plugin) => {
        assertSafePluginName(plugin.name);
        const skillDir = resolveSkillDir(plugin);
        if (!node_fs_1.default.existsSync(node_path_1.default.join(skillDir, 'SKILL.md'))) {
            console.error(`Plugin "${plugin.name}" absent du paquet local — mettez à jour ezai.`);
            throw new Error(`Plugin "${plugin.name}" absent du paquet local`);
        }
        return { plugin, skillDir };
    });
    for (const { plugin, skillDir } of sources) {
        const destDir = node_path_1.default.join(agentsSkillsDir, plugin.name);
        // Purge le dossier du skill avant copie : une nouvelle version ne doit pas
        // hériter des fichiers d'une install antérieure (ex. evals/ ou graphify-out/
        // retirés de la whitelist, ou une référence supprimée en amont).
        node_fs_1.default.rmSync(destDir, { recursive: true, force: true });
        node_fs_1.default.mkdirSync(destDir, { recursive: true });
        const files = collectRuntimeFiles(skillDir);
        for (const { src, dest } of files) {
            const destFile = node_path_1.default.join(destDir, dest);
            const resolved = node_path_1.default.resolve(destFile);
            if (!resolved.startsWith(node_path_1.default.resolve(destDir) + node_path_1.default.sep)) {
                throw new Error(`tentative d'écriture hors du répertoire cible : ${resolved}`);
            }
            node_fs_1.default.mkdirSync(node_path_1.default.dirname(destFile), { recursive: true });
            node_fs_1.default.copyFileSync(src, destFile);
            console.info(`  + ${plugin.name}/${dest}`);
        }
        installedNames.push(plugin.name);
    }
    console.info('');
    linkToPlatforms(installedNames, agentsSkillsDir, platformDirs);
    const label = installedNames.length === 1 ? `"${installedNames[0]}"` : `${installedNames.length} plugins`;
    console.info(`${label} installé(s) dans ${agentsSkillsDir}\n`);
}
