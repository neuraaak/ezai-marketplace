import type { CatalogueSource, Plugin } from '../types';

export function formatList(plugins: Plugin[]): string {
  if (plugins.length === 0) return 'Aucun plugin disponible dans le catalogue.';
  return plugins.map((p) => `  ${p.name.padEnd(30)} [${p.category}]  ${p.description}`).join('\n');
}

export async function runList(catalogue: CatalogueSource): Promise<void> {
  const { plugins } = await catalogue.fetchCatalogue();
  console.info('\nPlugins disponibles :\n');
  console.info(formatList(plugins));
  console.info();
}
