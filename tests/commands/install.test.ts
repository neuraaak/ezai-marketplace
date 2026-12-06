import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  assertSafeRelPath,
  collectRuntimeFiles,
  linkToPlatforms,
  RUNTIME_INCLUDE,
  runInstall,
} from '../../src/commands/install';
import { resolvePlatforms } from '../../src/platforms';
import type { TargetOptions } from '../../src/types';

const originalAllowedRoot = process.env.EZAI_ALLOWED_DEST_ROOT;
beforeAll(() => {
  process.env.EZAI_ALLOWED_DEST_ROOT = os.tmpdir();
});
afterAll(() => {
  if (originalAllowedRoot === undefined) delete process.env.EZAI_ALLOWED_DEST_ROOT;
  else process.env.EZAI_ALLOWED_DEST_ROOT = originalAllowedRoot;
});

// --- assertSafeRelPath ---

describe('assertSafeRelPath', () => {
  it('accepte un chemin relatif normal', () => {
    expect(() => assertSafeRelPath('skills/test/SKILL.md')).not.toThrow();
  });
  it('rejette un chemin absolu', () => {
    expect(() => assertSafeRelPath('/etc/passwd')).toThrow('chemin non sûr');
  });
  it('rejette une traversée parent (..)', () => {
    expect(() => assertSafeRelPath('../../etc/passwd')).toThrow('chemin non sûr');
  });
  it('rejette une chaîne vide', () => {
    expect(() => assertSafeRelPath('')).toThrow('chemin invalide');
  });
});

// --- collectRuntimeFiles ---

describe('collectRuntimeFiles', () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ezai-collect-test-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  function makePluginDir() {
    const pluginDir = path.join(tmpDir, 'ezai-fake');
    fs.mkdirSync(path.join(pluginDir, 'references', 'python'), {
      recursive: true,
    });
    fs.mkdirSync(path.join(pluginDir, 'evals'), { recursive: true });
    fs.mkdirSync(path.join(pluginDir, 'graphify-out'), { recursive: true });
    fs.mkdirSync(path.join(pluginDir, '.claude-plugin'), { recursive: true });
    fs.writeFileSync(path.join(pluginDir, 'SKILL.md'), '# skill');
    fs.writeFileSync(path.join(pluginDir, 'references', 'index.md'), 'idx');
    fs.writeFileSync(path.join(pluginDir, 'references', 'python', 'standards.md'), 'std');
    fs.mkdirSync(path.join(pluginDir, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(pluginDir, 'scripts', 'run.js'), '');
    fs.writeFileSync(path.join(pluginDir, 'evals', 'eval_set.json'), '{}');
    fs.writeFileSync(path.join(pluginDir, 'graphify-out', 'graph.json'), '{}');
    fs.writeFileSync(path.join(pluginDir, '.claude-plugin', 'plugin.json'), '{}');
    return pluginDir;
  }

  it('inclut SKILL.md et tout references/ récursivement', () => {
    const dests = collectRuntimeFiles(makePluginDir()).map((f) => f.dest);
    expect(dests).toContain('SKILL.md');
    expect(dests).toContain('references/index.md');
    expect(dests).toContain('references/python/standards.md');
  });

  it('inclut scripts/ pour les plugins qui embarquent un runtime', () => {
    expect(collectRuntimeFiles(makePluginDir()).map((f) => f.dest)).toContain('scripts/run.js');
  });

  it('exclut evals/, graphify-out/ et .claude-plugin/', () => {
    const dests = collectRuntimeFiles(makePluginDir()).map((f) => f.dest);
    expect(dests.some((d) => d.startsWith('evals/'))).toBe(false);
    expect(dests.some((d) => d.startsWith('graphify-out/'))).toBe(false);
    expect(dests.some((d) => d.startsWith('.claude-plugin/'))).toBe(false);
  });

  it('ignore sans erreur une entrée whitelistée absente', () => {
    const pluginDir = path.join(tmpDir, 'ezai-minimal');
    fs.mkdirSync(pluginDir, { recursive: true });
    fs.writeFileSync(path.join(pluginDir, 'SKILL.md'), '# skill');
    const dests = collectRuntimeFiles(pluginDir).map((f) => f.dest);
    expect(dests).toEqual(['SKILL.md']);
  });

  it('expose une whitelist runtime minimale', () => {
    expect(RUNTIME_INCLUDE).toEqual(['SKILL.md', 'references', 'scripts']);
  });
});

// --- runInstall ---

describe('runInstall', () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ezai-install-test-'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  it("échoue sans toucher à l'install existante si le plugin est absent du paquet", async () => {
    const existing = path.join(tmpDir, '.agents', 'skills', 'ezai-ghost', 'SKILL.md');
    fs.mkdirSync(path.dirname(existing), { recursive: true });
    fs.writeFileSync(existing, '# ancienne version');
    const catalogue = {
      fetchCatalogue: async () => ({
        plugins: [{ name: 'ezai-ghost', description: '', source: './plugins/experts/ezai-ghost' }],
      }),
    };

    await expect(
      runInstall('ezai-ghost', { dest: tmpDir, _platformDirs: [] }, catalogue)
    ).rejects.toThrow('absent du paquet local');
    expect(fs.readFileSync(existing, 'utf8')).toBe('# ancienne version');
  });

  it('installe un plugin présent dans le paquet', async () => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    const catalogue = {
      fetchCatalogue: async () => ({
        plugins: [
          {
            name: 'ezai-docs-writer',
            description: '',
            source: './plugins/experts/ezai-docs-writer',
          },
        ],
      }),
    };

    await runInstall('ezai-docs-writer', { dest: tmpDir, _platformDirs: [] }, catalogue);

    const skillFile = path.join(tmpDir, '.agents', 'skills', 'ezai-docs-writer', 'SKILL.md');
    expect(fs.existsSync(skillFile)).toBe(true);
  });

  it('rejette un nom de plugin qui sort du dossier des skills', async () => {
    const outside = path.join(tmpDir, '.agents', 'important.txt');
    fs.mkdirSync(path.dirname(outside), { recursive: true });
    fs.writeFileSync(outside, 'à conserver');
    const catalogue = {
      fetchCatalogue: async () => ({
        plugins: [
          {
            name: '../important.txt',
            description: '',
            source: './plugins/experts/ezai-docs-writer',
          },
        ],
      }),
    };

    await expect(runInstall(null, { dest: tmpDir, _platformDirs: [] }, catalogue)).rejects.toThrow(
      'nom de plugin invalide'
    );
    expect(fs.readFileSync(outside, 'utf8')).toBe('à conserver');
  });
});

// --- linkToPlatforms ---

describe('linkToPlatforms', () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ezai-link-test-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  function makeSkillInAgents(agentsDir, skillName) {
    const skillDir = path.join(agentsDir, skillName);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), `# ${skillName}`);
    return skillDir;
  }

  it('crée un symlink dans chaque plateforme détectée', () => {
    const agentsDir = path.join(tmpDir, 'agents');
    makeSkillInAgents(agentsDir, 'ezai-code-formatter');

    const platformA = path.join(tmpDir, 'platformA');
    const platformB = path.join(tmpDir, 'platformB');
    fs.mkdirSync(platformA);
    fs.mkdirSync(platformB);

    linkToPlatforms(['ezai-code-formatter'], agentsDir, [
      { name: 'Platform A', dir: platformA },
      { name: 'Platform B', dir: platformB },
    ]);

    expect(fs.existsSync(path.join(platformA, 'skills', 'ezai-code-formatter', 'SKILL.md'))).toBe(
      true
    );
    expect(fs.existsSync(path.join(platformB, 'skills', 'ezai-code-formatter', 'SKILL.md'))).toBe(
      true
    );
  });

  it("crée le dossier skills/ s'il n'existe pas", () => {
    const agentsDir = path.join(tmpDir, 'agents');
    makeSkillInAgents(agentsDir, 'ezai-docs-writer');

    const platform = path.join(tmpDir, 'platform');
    fs.mkdirSync(platform);

    linkToPlatforms(['ezai-docs-writer'], agentsDir, [{ name: 'P', dir: platform }]);

    expect(fs.existsSync(path.join(platform, 'skills', 'ezai-docs-writer', 'SKILL.md'))).toBe(true);
  });

  it('écrase un symlink existant', () => {
    const agentsDir = path.join(tmpDir, 'agents');
    makeSkillInAgents(agentsDir, 'ezai-code-formatter');

    const platform = path.join(tmpDir, 'platform');
    const skillsDir = path.join(platform, 'skills');
    const dest = path.join(skillsDir, 'ezai-code-formatter');
    fs.mkdirSync(skillsDir, { recursive: true });
    const decoy = path.join(tmpDir, 'decoy');
    fs.mkdirSync(decoy);
    const symlinkType = process.platform === 'win32' ? 'junction' : 'dir';
    fs.symlinkSync(decoy, dest, symlinkType);

    linkToPlatforms(['ezai-code-formatter'], agentsDir, [{ name: 'P', dir: platform }]);

    expect(fs.existsSync(path.join(dest, 'SKILL.md'))).toBe(true);
  });

  it('ignore les plateformes dont le répertoire racine est absent', () => {
    const agentsDir = path.join(tmpDir, 'agents');
    makeSkillInAgents(agentsDir, 'ezai-code-formatter');

    const missingPlatform = path.join(tmpDir, 'does-not-exist');

    expect(() =>
      linkToPlatforms(['ezai-code-formatter'], agentsDir, [{ name: 'Ghost', dir: missingPlatform }])
    ).not.toThrow();

    expect(fs.existsSync(path.join(missingPlatform, 'skills'))).toBe(false);
  });

  it("continue sur les autres plateformes si l'une échoue", () => {
    const agentsDir = path.join(tmpDir, 'agents');
    makeSkillInAgents(agentsDir, 'ezai-code-formatter');

    const goodPlatform = path.join(tmpDir, 'good');
    fs.mkdirSync(goodPlatform);

    const badPlatform = path.join(tmpDir, 'bad');
    fs.mkdirSync(badPlatform);
    fs.writeFileSync(path.join(badPlatform, 'skills'), 'not-a-dir');

    expect(() =>
      linkToPlatforms(['ezai-code-formatter'], agentsDir, [
        { name: 'Bad', dir: badPlatform },
        { name: 'Good', dir: goodPlatform },
      ])
    ).not.toThrow();

    expect(
      fs.existsSync(path.join(goodPlatform, 'skills', 'ezai-code-formatter', 'SKILL.md'))
    ).toBe(true);
  });
});

// --- resolvePlatforms ---

describe('resolvePlatforms', () => {
  it('ne retourne que Claude Code, seule plateforme qui dépend de son lien', () => {
    const result = resolvePlatforms({});
    expect(result.map((p) => p.name)).toEqual(['Claude Code']);
  });

  it('retourne Claude Code avec --claude', () => {
    const result = resolvePlatforms({ claude: true });
    expect(result.map((p) => p.name)).toEqual(['Claude Code']);
  });

  it('ne retourne aucune plateforme avec --no-links', () => {
    expect(resolvePlatforms({ links: false })).toEqual([]);
  });

  it('retourne Claude Code quand --no-links est absent', () => {
    const result = resolvePlatforms({ links: true });
    expect(result.map((p) => p.name)).toEqual(['Claude Code']);
  });

  it('refuse --no-links combiné à --claude', () => {
    expect(() => resolvePlatforms({ links: false, claude: true })).toThrow('--no-links');
  });

  it('ignore les anciens flags --gemini et --copilot', () => {
    const result = resolvePlatforms({ gemini: true, copilot: true } as TargetOptions);
    expect(result.map((p) => p.name)).toEqual(['Claude Code']);
  });
});
