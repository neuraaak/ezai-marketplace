"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatInfo = formatInfo;
exports.runInfo = runInfo;
function formatCapabilities(capabilities) {
    if (!capabilities || capabilities.length === 0)
        return '';
    const lines = capabilities
        .map((c) => {
        if (typeof c === 'string') {
            return `  - ${c}`;
        }
        return `  - ${c.id}: ${c.description}`;
    })
        .join('\n');
    return `Capacités:\n${lines}\n`;
}
function formatInfo(plugin) {
    if (!plugin)
        return 'Plugin introuvable dans le catalogue.';
    const source = typeof plugin.source === 'string' ? plugin.source : plugin.source?.path;
    const composes = plugin.metadata?.composes;
    return [
        `\nNom      : ${plugin.name}`,
        `Version  : ${plugin.version}`,
        `Catégorie: ${plugin.category}`,
        `Desc.    : ${plugin.description}`,
        `Chemin   : ${source || plugin.path || 'n/a'}`,
        composes?.length ? `Composé de : ${composes.join(', ')}` : '',
        formatCapabilities(plugin.metadata?.capabilities),
    ]
        .filter(Boolean)
        .join('\n');
}
async function runInfo(name, catalogue) {
    const { plugins } = await catalogue.fetchCatalogue();
    const plugin = plugins.find((p) => p.name === name);
    if (!plugin)
        throw new Error(formatInfo(null));
    console.info(formatInfo(plugin));
}
