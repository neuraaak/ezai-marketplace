"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_PLATFORMS = void 0;
exports.resolveAgentsSkillsDir = resolveAgentsSkillsDir;
exports.resolvePlatforms = resolvePlatforms;
const node_fs_1 = __importDefault(require("node:fs"));
const node_os_1 = __importDefault(require("node:os"));
const node_path_1 = __importDefault(require("node:path"));
// Codex, Gemini CLI, Copilot CLI, Vibe et Kimi Code découvrent ~/.agents/skills/
// nativement : leur lien n'apporte rien. Claude Code ne lit que ~/.claude/skills/,
// d'où le seul lien à créer.
exports.DEFAULT_PLATFORMS = [
    { name: 'Claude Code', dir: node_path_1.default.join(node_os_1.default.homedir(), '.claude') },
];
// `--dest` vient de la ligne de commande et sert de racine à des rmSync/mkdirSync :
// il est résolu en absolu et doit désigner un dossier existant, pour qu'une faute
// de frappe ne fabrique pas une arborescence ailleurs sur le disque.
function isWithin(parent, child) {
    const relative = node_path_1.default.relative(parent, child);
    return (relative === '' ||
        (relative !== '..' && !relative.startsWith(`..${node_path_1.default.sep}`) && !node_path_1.default.isAbsolute(relative)));
}
function resolveAgentsSkillsDir(dest) {
    if (dest === undefined || dest === null) {
        return node_path_1.default.join(node_os_1.default.homedir(), '.agents', 'skills');
    }
    if (typeof dest !== 'string' || dest.length === 0) {
        throw new Error('--dest : chemin invalide');
    }
    const root = node_path_1.default.resolve(dest);
    const extraRoot = process.env.EZAI_ALLOWED_DEST_ROOT;
    if (extraRoot && !node_path_1.default.isAbsolute(extraRoot)) {
        throw new Error('EZAI_ALLOWED_DEST_ROOT : chemin absolu requis');
    }
    const allowedRoots = [node_os_1.default.homedir(), process.cwd(), extraRoot]
        .filter((value) => Boolean(value))
        .map((value) => node_path_1.default.resolve(value));
    if (!allowedRoots.some((value) => isWithin(value, root))) {
        throw new Error(`--dest : dossier hors des emplacements autorisés — ${root}`);
    }
    if (!node_fs_1.default.statSync(root, { throwIfNoEntry: false })?.isDirectory()) {
        throw new Error(`--dest : dossier introuvable — ${root}`);
    }
    const canonicalRoot = node_fs_1.default.realpathSync(root);
    if (!allowedRoots.some((value) => isWithin(value, root) && isWithin(node_fs_1.default.realpathSync(value), canonicalRoot))) {
        throw new Error(`--dest : dossier hors des emplacements autorisés — ${root}`);
    }
    const agentsDir = node_path_1.default.join(root, '.agents');
    const skillsDir = node_path_1.default.join(agentsDir, 'skills');
    for (const dir of [agentsDir, skillsDir]) {
        if (node_fs_1.default.statSync(dir, { throwIfNoEntry: false }) &&
            !isWithin(canonicalRoot, node_fs_1.default.realpathSync(dir))) {
            throw new Error(`--dest : dossier hors des emplacements autorisés — ${dir}`);
        }
    }
    return skillsDir;
}
function resolvePlatforms(options = {}) {
    if (options.links === false) {
        if (options.claude) {
            throw new Error('--no-links : incompatible avec --claude');
        }
        return [];
    }
    return [...exports.DEFAULT_PLATFORMS];
}
