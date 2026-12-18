import fs from 'node:fs';
import path from 'node:path';
import type { Catalogue, Plugin } from './types';

const LOCAL_CATALOGUE = path.resolve(__dirname, '..', '.claude-plugin', 'marketplace.json');
const FETCH_TIMEOUT_MS = 10_000;
export const MAX_CATALOGUE_BYTES = 1024 * 1024;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const PLUGIN_NAME_PATTERN = /^ezai-[a-z0-9-]+$/;

// Le catalogue pilote `purge` : altéré en transit (http://), une liste vide
// supprimerait tous les skills ezai- installés. Seul le loopback reste en clair.
function assertSecureUrl(raw: string): void {
  let url: URL;
  try {
    url = new URL(raw);
  } catch (err) {
    throw new Error(`EZAI_CATALOGUE_URL invalide : ${raw}`, { cause: err });
  }
  const loopback = url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname);
  if (url.protocol !== 'https:' && !loopback) {
    throw new Error(`EZAI_CATALOGUE_URL doit utiliser https:// — ${url.protocol}//${url.host}`);
  }
}

async function readBoundedBody(res: Response): Promise<string> {
  const tooLarge = `Catalogue distant trop volumineux (plus de ${MAX_CATALOGUE_BYTES} octets)`;
  if (Number(res.headers.get('content-length')) > MAX_CATALOGUE_BYTES) {
    throw new Error(tooLarge);
  }
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_CATALOGUE_BYTES) {
      await reader.cancel();
      throw new Error(tooLarge);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

// Rejette le catalogue entier plutôt que d'écarter une entrée : une entrée
// écartée ferait passer le skill correspondant pour obsolète auprès de `purge`.
function assertValidEntry(entry: unknown, index: number): asserts entry is Plugin {
  const p = entry as Partial<Plugin> | null;
  const label = `Catalogue distant invalide : entrée ${index}`;
  if (typeof p !== 'object' || p === null) throw new TypeError(`${label} n'est pas un objet`);
  if (typeof p.name !== 'string' || !PLUGIN_NAME_PATTERN.test(p.name)) {
    throw new TypeError(`${label} : nom de plugin invalide (${String(p.name)})`);
  }
  if (typeof p.description !== 'string') {
    throw new TypeError(`${label} (${p.name}) : champ "description" manquant`);
  }
  if (p.category !== undefined && typeof p.category !== 'string') {
    throw new TypeError(`${label} (${p.name}) : champ "category" non textuel`);
  }
}

export async function fetchCatalogue(): Promise<Catalogue> {
  const url = process.env.EZAI_CATALOGUE_URL;
  if (url) {
    assertSecureUrl(url);
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) {
      throw new Error(`Impossible de récupérer le catalogue (HTTP ${res.status})`);
    }
    const data = JSON.parse(await readBoundedBody(res)) as Partial<Catalogue>;
    if (!Array.isArray(data.plugins)) {
      throw new TypeError('Catalogue distant invalide : champ "plugins" manquant ou non-tableau');
    }
    for (const [index, entry] of data.plugins.entries()) assertValidEntry(entry, index);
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
