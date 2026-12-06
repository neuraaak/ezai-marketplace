"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatSearch = formatSearch;
exports.runSearch = runSearch;
const catalogue_1 = require("../catalogue");
function formatSearch(plugins, term) {
    const results = (0, catalogue_1.filterPlugins)(plugins, term);
    if (results.length === 0)
        return `Aucun résultat pour "${term}".`;
    return results.map((p) => `  ${p.name.padEnd(30)} [${p.category}]  ${p.description}`).join('\n');
}
async function runSearch(term, catalogue) {
    const { plugins } = await catalogue.fetchCatalogue();
    console.info(`\nRésultats pour "${term}" :\n`);
    console.info(formatSearch(plugins, term));
    console.info();
}
