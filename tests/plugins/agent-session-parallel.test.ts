import { spawn } from 'node:child_process';
import { editJson, harness, run, SCRIPT, startWait, useTempProject } from './session-harness';

useTempProject();

const SCOPE = 'src/back/**';

function openParallel() {
  run('init', '--agent', 'claude', '--mode', 'parallel');
  run('join', '--agent', 'codex');
}

function startParallel() {
  openParallel();
  return run('start', '--agent', 'claude', '--scope', SCOPE, '--summary', 'plan final');
}

const send = (agent: string, type: string, ...extra: string[]) =>
  run('send', '--agent', agent, '--type', type, '--summary', `${type} de ${agent}`, ...extra);

describe('init / start', () => {
  it('enregistre le mode, tours par défaut', () => {
    expect(run('init', '--agent', 'claude', '--mode', 'parallel').out.mode).toBe('parallel');
    expect(run('status').out.session).toMatchObject({ mode: 'parallel', protocol_version: '0.3' });
  });

  it('refuse un mode inconnu', () => {
    expect(run('init', '--agent', 'claude', '--mode', 'x').code).toBe(1);
  });

  it('refuse start en mode tours, par le second, sans scope ou sans jeton réclamé', () => {
    run('init', '--agent', 'claude');
    run('join', '--agent', 'codex');
    expect(run('start', '--agent', 'claude', '--scope', SCOPE, '--summary', 'x').code).toBe(1);
    editJson('session.json', (s) => ({ ...s, mode: 'parallel' }));
    expect(run('start', '--agent', 'codex', '--scope', SCOPE, '--summary', 'x').code).toBe(1);
    expect(run('start', '--agent', 'claude', '--summary', 'x').code).toBe(1);
    run('handoff', '--agent', 'claude', '--to', 'codex', '--type', 'plan', '--summary', 'p');
    expect(run('start', '--agent', 'claude', '--scope', SCOPE, '--summary', 'x').code).toBe(1);
  });

  it('démarre la phase parallèle et prévient le second', async () => {
    expect(startParallel()).toMatchObject({
      code: 0,
      out: { event: 'PARALLEL_STARTED', scope: [SCOPE] },
    });
    expect(await startWait('codex')).toMatchObject({
      code: 0,
      out: { event: 'MESSAGE_RECEIVED', count: 1 },
    });
    expect(run('inbox', '--agent', 'codex').out.messages).toMatchObject([
      { type: 'start', from: 'claude', scope: [SCOPE], summary: 'plan final' },
    ]);
    expect(run('inbox', '--agent', 'codex').out.messages).toEqual([]);
  });

  it('ferme les commandes du jeton pendant la phase parallèle', () => {
    startParallel();
    expect(run('claim', '--agent', 'claude').code).toBe(1);
    expect(run('handoff', '--agent', 'claude', '--to', 'codex', '--summary', 'x').code).toBe(1);
  });

  it('refuse send et inbox avant start', () => {
    openParallel();
    expect(send('claude', 'info').code).toBe(1);
    expect(run('inbox', '--agent', 'codex').code).toBe(1);
  });
});

describe('check', () => {
  it.each([
    ['codex', 'src/back/api.ts', 0],
    ['codex', 'src/front/app.ts', 4],
    ['codex', 'package.json', 4],
    ['claude', 'src/front/app.ts', 0],
    ['claude', 'package.json', 0],
    ['claude', '.\\src\\back\\api.ts', 4],
  ])('%s sur %s → code %i', (agent, f, code) => {
    startParallel();
    expect(run('check', '--agent', agent, '--files', f).code).toBe(code);
  });

  it('rend la liste des fichiers hors scope', () => {
    startParallel();
    expect(run('check', '--agent', 'codex', '--files', 'src/back/a.ts,b.json').out).toEqual({
      event: 'OUT_OF_SCOPE',
      files: ['b.json'],
    });
  });

  it.each(['../x.ts', '/etc/passwd', 'C:/x.ts', 'src/../../x'])('refuse le chemin %s', (f) => {
    startParallel();
    expect(run('check', '--agent', 'codex', '--files', f).code).toBe(1);
  });
});

describe('send / inbox', () => {
  it('bloque un done hors scope, accepte un done dans le scope', () => {
    startParallel();
    expect(send('codex', 'done', '--files', 'package.json')).toMatchObject({
      code: 4,
      out: { event: 'OUT_OF_SCOPE', files: ['package.json'] },
    });
    expect(send('codex', 'done', '--files', 'src/back/a.ts').out.event).toBe('SENT');
  });

  it('refuse un done sans --files', () => {
    startParallel();
    expect(send('codex', 'done').code).toBe(1);
  });

  it('livre deux messages envoyés en même temps', async () => {
    startParallel();
    run('inbox', '--agent', 'codex');
    const sendAsync = (agent: string) =>
      new Promise<void>((resolve) => {
        const args = ['send', '--agent', agent, '--type', 'info', '--summary', `de ${agent}`];
        spawn(process.execPath, [SCRIPT, ...args], { cwd: harness.cwd }).on('close', () =>
          resolve()
        );
      });
    await Promise.all([sendAsync('claude'), sendAsync('codex')]);
    expect(run('inbox', '--agent', 'codex').out.messages).toMatchObject([{ from: 'claude' }]);
    expect(run('inbox', '--agent', 'claude').out.messages).toMatchObject([{ from: 'codex' }]);
  });

  it('associe une réponse à sa requête', () => {
    startParallel();
    run('inbox', '--agent', 'codex');
    const { id } = send('codex', 'request').out;
    expect(send('claude', 'answer').code).toBe(1);
    expect(send('codex', 'answer', '--reply-to', id).code).toBe(1);
    expect(send('claude', 'answer', '--reply-to', id).out.event).toBe('SENT');
    expect(run('inbox', '--agent', 'codex').out.messages).toMatchObject([
      { type: 'answer', reply_to: id },
    ]);
  });

  it('refuse un type inconnu', () => {
    startParallel();
    expect(send('codex', 'plan').code).toBe(1);
  });

  it('remonte une requête sans réponse, une seule fois', async () => {
    startParallel();
    run('inbox', '--agent', 'codex');
    editJson('session.json', (s) => ({ ...s, limits: { ...s.limits, request_timeout_s: 0 } }));
    const { id } = send('codex', 'request').out;
    expect(await startWait('codex')).toMatchObject({
      code: 4,
      out: { event: 'REQUEST_UNANSWERED', requests: [id] },
    });
    expect(run('inbox', '--agent', 'codex').out.unanswered).toEqual([id]);
    expect(run('inbox', '--agent', 'codex').out.unanswered).toEqual([]);
  });

  it('bloque au-delà de max_handoffs', () => {
    startParallel();
    editJson('session.json', (s) => ({ ...s, limits: { ...s.limits, max_handoffs: 1 } }));
    expect(send('codex', 'info').code).toBe(4);
  });
});

describe('close', () => {
  it('réserve la clôture au leader, sans jeton', async () => {
    startParallel();
    expect(run('close', '--agent', 'codex').code).toBe(1);
    run('inbox', '--agent', 'codex');
    const waiting = startWait('codex');
    expect(run('close', '--agent', 'claude').code).toBe(0);
    expect(await waiting).toMatchObject({ code: 3, out: { event: 'SESSION_CLOSED' } });
  });
});
