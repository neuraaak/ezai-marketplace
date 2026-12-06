import fs from 'node:fs';
import path from 'node:path';
import type { Catalogue, Plugin } from './types';

const LOCAL_CATALOGUE = path.resolve(__dirname, '..', '.claude-plugin', 'marketplace.json');
const FETCH_TIMEOUT_MS = 10_000;

export async function fetchCatalogue(): Promise<Catalogue> {
  const url = process.env.EZAI_CATALOGUE_URL;
  if (url) {
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) {
      throw new Error(`Impossible de récupérer le catalogue (HTTP ${res.status})`);
    }
    const data = (await res.json()) as Partial<Catalogue>;
    if (!Array.isArray(data.plugins)) {
      throw new TypeError('Catalogue distant invalide : champ "plugins" manquant ou non-tableau');
    }
    return data as Catalogue;
  }
  return JSON.parse(fs.readFileSync(LOCAL_CATALOGUE, 'utf8')) as Catalogue;
}

export function filterPlugins(plugins: Plugin[], term?: string): Plugin[] {
  if (!term) return plugins;
  const lower = term.toLowerCase();
  return plugins.filter(
    (p) =>
      p.name.toLowerCase().includes(lower) ||
      (p.category || '').toLowerCase().includes(lower) ||
      p.description.toLowerCase().includes(lower)
  );
}
