#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Reconstruit docs/versions/<x.y.z>/ depuis les tags de release, au format de
// vitepress-versioning-plugin : le dernier patch de chaque minor publié, sauf
// le minor courant, servi à la racine. Les tags sont immuables, donc le
// résultat est déterministe et rien n'est commité (docs/versions est ignoré).
const ROOT = path.resolve(import.meta.dirname, '..');
const DOCS = path.join(ROOT, 'docs');
const VERSIONS = path.join(DOCS, 'versions');
const SIDEBARS = path.join(DOCS, '.vitepress', 'sidebars');
const TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

// stderr ignoré : un `git show` sans sidebar.json échoue normalement pour un tag ancien.
function git(args: string[], env: NodeJS.ProcessEnv = process.env): Buffer {
  return execFileSync('git', args, {
    cwd: ROOT,
    env,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
}

// Extrait docs/ d'un tag par un index git temporaire : ni worktree à nettoyer,
// ni dépendance à `tar` (absent de certains postes Windows).
function extractDocs(tag: string, dir: string): void {
  const env = { ...process.env, GIT_INDEX_FILE: path.join(dir, '.index') };
  git(['read-tree', `${tag}:docs`], env);
  git(['checkout-index', '--all', `--prefix=${dir}${path.sep}`], env);
  fs.rmSync(env.GIT_INDEX_FILE);
}

const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
  version: string;
};
const currentMinor = version.split('.').slice(0, 2).join('.');

const latestPatchByMinor = new Map<string, number[]>();
for (const tag of git(['tag', '-l', 'v*']).toString().split('\n')) {
  const match = TAG.exec(tag.trim());
  if (!match) continue;
  const parts = match.slice(1).map(Number);
  const minor = `${parts[0]}.${parts[1]}`;
  const best = latestPatchByMinor.get(minor);
  if (minor !== currentMinor && (!best || (parts[2] ?? 0) > (best[2] ?? 0))) {
    latestPatchByMinor.set(minor, parts);
  }
}

// Les sidebars antérieures à 1.14 vivaient dans config.mjs : elles sont figées
// dans sidebars/legacy/. Depuis, chaque tag porte la sienne dans sidebar.json.
function sidebarFor(tag: string, archived: string): string {
  try {
    return git(['show', `${tag}:docs/.vitepress/sidebar.json`]).toString();
  } catch (error) {
    const legacy = path.join(SIDEBARS, 'legacy', `${archived}.json`);
    if (!fs.existsSync(legacy))
      throw new Error(`Sidebar introuvable pour ${tag}`, { cause: error });
    return fs.readFileSync(legacy, 'utf8');
  }
}

for (const entry of fs.existsSync(VERSIONS) ? fs.readdirSync(VERSIONS) : []) {
  if (entry !== '.gitkeep') fs.rmSync(path.join(VERSIONS, entry), { recursive: true });
}
fs.rmSync(path.join(SIDEBARS, 'versioned'), { recursive: true, force: true });
fs.mkdirSync(path.join(SIDEBARS, 'versioned'), { recursive: true });

const tmp = fs.mkdtempSync(path.join(ROOT, '.docs-archive-'));
try {
  for (const parts of latestPatchByMinor.values()) {
    const archived = parts.join('.');
    const tag = `v${archived}`;
    const extractDir = path.join(tmp, archived);
    fs.mkdirSync(extractDir);
    extractDocs(tag, extractDir);
    for (const entry of fs.readdirSync(extractDir)) {
      if (entry === '.vitepress' || entry === 'versions') continue;
      fs.cpSync(path.join(extractDir, entry), path.join(VERSIONS, archived, entry), {
        recursive: true,
      });
    }
    fs.writeFileSync(
      path.join(SIDEBARS, 'versioned', `${archived}.json`),
      sidebarFor(tag, archived)
    );
    console.info(`  ${tag} → docs/versions/${archived}/`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.info(`${latestPatchByMinor.size} version(s) archivée(s) ; ${version} reste à la racine.`);
