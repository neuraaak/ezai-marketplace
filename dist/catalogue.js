"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchCatalogue = fetchCatalogue;
exports.filterPlugins = filterPlugins;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const LOCAL_CATALOGUE = node_path_1.default.resolve(__dirname, '..', '.claude-plugin', 'marketplace.json');
const FETCH_TIMEOUT_MS = 10_000;
async function fetchCatalogue() {
    const url = process.env.EZAI_CATALOGUE_URL;
    if (url) {
        const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
        if (!res.ok) {
            throw new Error(`Impossible de récupérer le catalogue (HTTP ${res.status})`);
        }
        const data = (await res.json());
        if (!Array.isArray(data.plugins)) {
            throw new TypeError('Catalogue distant invalide : champ "plugins" manquant ou non-tableau');
        }
        return data;
    }
    return JSON.parse(node_fs_1.default.readFileSync(LOCAL_CATALOGUE, 'utf8'));
}
function filterPlugins(plugins, term) {
    if (!term)
        return plugins;
    const lower = term.toLowerCase();
    return plugins.filter((p) => p.name.toLowerCase().includes(lower) ||
        (p.category || '').toLowerCase().includes(lower) ||
        p.description.toLowerCase().includes(lower));
}
