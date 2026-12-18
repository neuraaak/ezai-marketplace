#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

// Fige la doc courante sous docs/versions/<version>/ avec sa sidebar, au format
// de vitepress-versioning-plugin. À lancer avant chaque bump : la version
// archivée est celle de package.json, la racine passe ensuite à la nouvelle.
const ROOT = path.resolve(import.meta.dirname, '..');
const DOCS = path.join(ROOT, 'docs');
const EXCLUDED = new Set(['.vitepress', 'versions']);
const SEMVER = /^\d+\.\d+\.\d+$/;

const version =
  process.argv[2] ??
  (JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string })
    .version;
if (!SEMVER.test(version)) {
  console.error(`Version invalide : ${version}`);
  process.exit(1);
}

const target = path.join(DOCS, 'versions', version);
if (fs.existsSync(target)) {
  console.error(`docs/versions/${version}/ existe déjà : version déjà archivée.`);
  process.exit(1);
}

for (const entry of fs.readdirSync(DOCS)) {
  if (EXCLUDED.has(entry)) continue;
  fs.cpSync(path.join(DOCS, entry), path.join(target, entry), { recursive: true });
}

const sidebarDir = path.join(DOCS, '.vitepress', 'sidebars', 'versioned');
fs.mkdirSync(sidebarDir, { recursive: true });
fs.copyFileSync(
  path.join(DOCS, '.vitepress', 'sidebar.json'),
  path.join(sidebarDir, `${version}.json`)
);

console.info(`Doc ${version} archivée dans docs/versions/${version}/.`);
