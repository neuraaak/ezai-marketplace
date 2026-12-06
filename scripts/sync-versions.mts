#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { findPluginDirs } from './lib/find-plugins.mts';

const ROOT = path.resolve(import.meta.dirname, '..');
const PLUGINS_DIR = path.join(ROOT, 'plugins');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

let updated = 0;

for (const pluginDir of findPluginDirs(PLUGINS_DIR)) {
  const pluginJsonPath = path.join(pluginDir, '.claude-plugin', 'plugin.json');
  const meta = JSON.parse(fs.readFileSync(pluginJsonPath, 'utf8'));
  if (meta.version === version) continue;

  meta.version = version;
  fs.writeFileSync(pluginJsonPath, `${JSON.stringify(meta, null, 2)}\n`, 'utf8');
  console.info(`  version ${path.basename(pluginDir)} → ${version}`);
  updated++;
}

if (updated > 0) console.info(`\n${updated} plugin(s) mis à jour.`);
