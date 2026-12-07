import type { CatalogueSource, Plugin } from '../types';

function formatCapabilities(capabilities: NonNullable<Plugin['metadata']>['capabilities']): string {
  if (!capabilities || capabilities.length === 0) return '';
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

export function formatInfo(plugin: Plugin | null): string {
  if (!plugin) return 'Plugin introuvable dans le catalogue.';
  return [
    `\nNom      : ${plugin.name}`,
    `Version  : ${plugin.version}`,
    `Catégorie: ${plugin.category}`,
    `Desc.    : ${plugin.description}`,
    `Chemin   : ${plugin.path || 'n/a'}`,
    formatCapabilities(plugin.metadata?.capabilities),
  ]
    .filter(Boolean)
    .join('\n');
}

export async function runInfo(name: string, catalogue: CatalogueSource): Promise<void> {
  const { plugins } = await catalogue.fetchCatalogue();
  const plugin = plugins.find((p) => p.name === name) || null;
  console.info(formatInfo(plugin));
}
