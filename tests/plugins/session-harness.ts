import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SCRIPT = path.resolve(
  __dirname,
  '../../plugins/experts/ezai-agent-session/skills/ezai-agent-session/scripts/session.js'
);
export const WAIT_TEST_TIMEOUT_MS = 15_000;
export const WAIT_STARTUP_MS = 1_000;

export const harness = { cwd: '' };

// Un hook git (pre-commit lancé par git commit -a) exporte GIT_INDEX_FILE et consorts :
// sans ce nettoyage, git lancé dans le dossier temporaire lirait l'index du dépôt parent.
export const cleanEnv = () =>
  Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

export function run(...args: string[]) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: harness.cwd, encoding: 'utf8' });
  return { code: r.status, out: JSON.parse(r.stdout) };
}

export function startWait(agent: string) {
  const child = spawn(process.execPath, [SCRIPT, 'wait', '--agent', agent], { cwd: harness.cwd });
  let stdout = '';
  child.stdout.on('data', (d) => {
    stdout += d;
  });
  return new Promise<{ code: number; out: Record<string, unknown> }>((resolve) => {
    child.on('close', (code) => resolve({ code, out: JSON.parse(stdout) }));
  });
}

export function editJson(name: string, patch: (data: any) => unknown) {
  const file = path.join(harness.cwd, '.shared-session', name);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify(patch(data)));
}

export function useTempProject() {
  jest.setTimeout(WAIT_TEST_TIMEOUT_MS);
  beforeEach(() => {
    harness.cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ezai-session-test-'));
  });
  afterEach(() => {
    fs.rmSync(harness.cwd, { recursive: true, force: true });
  });
}
