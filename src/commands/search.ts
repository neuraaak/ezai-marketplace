import { filterPlugins } from '../catalogue';
import type { CatalogueSource, Plugin } from '../types';

export function formatSearch(plugins: Plugin[], term: string): string {
  const results = filterPlugins(plugins, term);
  if (results.length === 0) return `Aucun résultat pour "${term}".`;
  return results.map((p) => `  ${p.name.padEnd(30)} [${p.category}]  ${p.description}`).join('\n');
}

export async function runSearch(term: string, catalogue: CatalogueSource): Promise<void> {
  const { plugins } = await catalogue.fetchCatalogue();
  console.info(`\nRésultats pour "${term}" :\n`);
  console.info(formatSearch(plugins, term));
  console.info();
}
