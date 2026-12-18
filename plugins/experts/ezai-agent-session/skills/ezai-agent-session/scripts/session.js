#!/usr/bin/env node
// Runtime de session partagée entre deux agents : passage de jeton par fichiers, sans démon.
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

const EXIT = { OK: 0, ERROR: 1, CLOSED: 3, BLOCKED: 4 };
const POLL_MS = 1000;
const RETRIES = 20;
const RETRY_MS = 50;
const AGENT_RE = /^[a-z][a-z0-9-]{0,31}$/;
const MESSAGE_RE = /^messages\/\d{4}-[a-z][a-z0-9-]{0,31}\.json$/;
const MESSAGE_ID_RE = /^\d{4}-[a-z][a-z0-9-]{0,31}$/;
const MESSAGE_TYPES = ['plan', 'handoff', 'question', 'done'];
const PARALLEL_TYPES = ['request', 'answer', 'info', 'done'];
const MODES = ['turns', 'parallel'];
const SEQ_DIGITS = 4;
const DEFAULT_LIMITS = {
  claim_timeout_s: 600,
  max_handoffs: 30,
  budget_min: 120,
  request_timeout_s: 600,
};

// Fixé, pas d'option : un dossier choisi par l'agent ouvrirait l'écriture hors du projet.
const dir = path.resolve('.shared-session');
let values;

class Fail extends Error {
  constructor(message, exit = EXIT.ERROR) {
    super(message);
    this.exit = exit;
  }
}

const now = () => new Date().toISOString();
const file = (name) => path.join(dir, name);

function out(obj, exit = EXIT.OK) {
  console.log(JSON.stringify(obj));
  process.exitCode = exit;
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// Sous Windows, rename et lecture échouent brièvement si l'autre agent tient le fichier ouvert.
function retry(fn) {
  for (let i = 0; ; i++) {
    try {
      return fn();
    } catch (e) {
      if (i >= RETRIES || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      sleepSync(RETRY_MS);
    }
  }
}

const readJson = (name) => retry(() => JSON.parse(fs.readFileSync(file(name), 'utf8')));

function writeJson(name, data) {
  const tmp = `${file(name)}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  retry(() => fs.renameSync(tmp, file(name)));
}

function log(event, extra) {
  fs.appendFileSync(file('events.jsonl'), `${JSON.stringify({ at: now(), event, ...extra })}\n`);
}

function agentArg(name = 'agent') {
  const agent = values[name];
  if (!agent || !AGENT_RE.test(agent)) throw new Fail(`--${name} absent ou invalide`);
  return agent;
}

function loadSession(agent) {
  if (!fs.existsSync(file('session.json')))
    throw new Fail(`aucune session dans ${dir} : lancer init`);
  const session = readJson('session.json');
  if (agent && agent !== session.main && agent !== session.assistant) {
    throw new Fail(`${agent} n'est pas membre de la session`);
  }
  return session;
}

const isParallel = (session) => session.phase === 'PARALLEL';

function notParallel(session) {
  if (isParallel(session)) throw new Fail('phase parallèle : utiliser send, inbox et check');
}

function ownedTurn(agent) {
  const turn = readJson('turn.json');
  if (turn.owner !== agent) throw new Fail(`le jeton appartient à ${turn.owner}`);
  return turn;
}

function init() {
  const agent = agentArg();
  const mode = values.mode;
  if (!MODES.includes(mode)) throw new Fail(`--mode parmi : ${MODES.join(', ')}`);
  fs.mkdirSync(file('messages'), { recursive: true });
  // Le dossier s'exclut lui-même de git : rien à ajouter au .gitignore du projet.
  fs.writeFileSync(file('.gitignore'), '*\n');
  const session = {
    protocol_version: '0.3',
    mode,
    main: agent,
    assistant: null,
    state: 'ACTIVE',
    created_at: now(),
    limits: DEFAULT_LIMITS,
  };
  try {
    fs.writeFileSync(file('session.json'), JSON.stringify(session, null, 2), {
      flag: 'wx',
    });
  } catch (e) {
    if (e.code === 'EEXIST') throw new Fail('une session existe déjà : utiliser join');
    throw e;
  }
  writeJson('turn.json', {
    owner: agent,
    seq: 0,
    claimed: true,
    since: now(),
    message: null,
  });
  log('INIT', { agent });
  out({ event: 'SESSION_CREATED', role: 'main', mode, dir });
}

function join() {
  const agent = agentArg();
  const session = loadSession();
  if (agent === session.main || agent === session.assistant) {
    return out({
      event: 'ALREADY_JOINED',
      role: agent === session.main ? 'main' : 'assistant',
    });
  }
  if (session.assistant) throw new Fail(`la session a déjà un assistant : ${session.assistant}`);
  writeJson('session.json', { ...session, assistant: agent });
  log('JOIN', { agent });
  out({ event: 'JOINED', role: 'assistant', main: session.main });
}

// Renvoie [sortie, code] dès qu'un événement concerne l'agent, sinon null.
function waitOutcome(agent, awaitingJoin) {
  const session = readJson('session.json');
  const turn = readJson('turn.json');
  if (session.state === 'CLOSED') return [{ event: 'SESSION_CLOSED' }, EXIT.CLOSED];
  if (isParallel(session)) return parallelOutcome(agent, session);
  if (awaitingJoin && session.assistant) {
    return [{ event: 'ASSISTANT_JOINED', assistant: session.assistant, next: 'handoff' }, EXIT.OK];
  }
  if (!awaitingJoin && turn.owner === agent) {
    const event = turn.claimed ? 'TOKEN_HELD' : 'TOKEN_RECEIVED';
    return [{ event, seq: turn.seq, next: 'claim' }, EXIT.OK];
  }
  const heldMs = Date.now() - Date.parse(turn.since);
  if (!turn.claimed && heldMs > session.limits.claim_timeout_s * 1000) {
    const waited_s = Math.round(heldMs / 1000);
    return [{ event: 'RECEIVER_SILENT', receiver: turn.owner, waited_s }, EXIT.BLOCKED];
  }
  return budgetOutcome(session);
}

function budgetOutcome(session) {
  if (Date.now() - Date.parse(session.created_at) > session.limits.budget_min * 60_000) {
    return [{ event: 'BUDGET_EXCEEDED' }, EXIT.BLOCKED];
  }
  return null;
}

function wait() {
  const agent = agentArg();
  // Sans assistant, seul le main est membre : il attend la jonction avant son premier handoff.
  const awaitingJoin = !loadSession(agent).assistant;
  return new Promise((resolve, reject) => {
    const poll = () => {
      try {
        const outcome = waitOutcome(agent, awaitingJoin);
        if (!outcome) return setTimeout(poll, POLL_MS);
        out(...outcome);
        resolve();
      } catch (e) {
        reject(e);
      }
    };
    poll();
  });
}

function claim() {
  const agent = agentArg();
  notParallel(loadSession(agent));
  const turn = ownedTurn(agent);
  if (turn.message && !MESSAGE_RE.test(turn.message))
    throw new Fail(`chemin de message refusé : ${turn.message}`);
  if (!turn.claimed) {
    writeJson('turn.json', { ...turn, claimed: true });
    log('CLAIM', { agent, seq: turn.seq });
  }
  out({
    event: 'CLAIMED',
    seq: turn.seq,
    message: turn.message ? readJson(turn.message) : null,
  });
}

function handoff() {
  const agent = agentArg();
  const to = agentArg('to');
  const session = loadSession(agent);
  notParallel(session);
  if (!session.assistant) throw new Fail('aucun assistant n’a rejoint : lancer wait d’abord');
  if (to === agent || (to !== session.main && to !== session.assistant))
    throw new Fail(`destinataire invalide : ${to}`);
  if (!MESSAGE_TYPES.includes(values.type))
    throw new Fail(`--type parmi : ${MESSAGE_TYPES.join(', ')}`);
  if (!values.summary) throw new Fail('--summary requis');
  const turn = ownedTurn(agent);
  if (!turn.claimed) throw new Fail('jeton pas encore réclamé : lancer claim');
  if (turn.seq >= session.limits.max_handoffs)
    throw new Fail('max_handoffs atteint : prévenir l’utilisateur', EXIT.BLOCKED);
  const seq = turn.seq + 1;
  const name = `messages/${String(seq).padStart(SEQ_DIGITS, '0')}-${agent}.json`;
  const message = {
    seq,
    from: agent,
    to,
    type: values.type,
    summary: values.summary,
    files_touched: values.files ? values.files.split(',') : [],
    next: values.next ?? null,
    at: now(),
  };
  // Message d'abord, jeton ensuite : un handoff interrompu laisse un message orphelin, jamais un jeton sans message.
  fs.writeFileSync(file(name), JSON.stringify(message, null, 2), {
    flag: 'wx',
  });
  writeJson('turn.json', {
    owner: to,
    seq,
    claimed: false,
    since: now(),
    message: name,
  });
  log('HANDOFF', { from: agent, to, seq, message: name });
  out({ event: 'HANDED_OFF', to, seq, next: 'wait' });
}

function status() {
  loadSession();
  out({ session: readJson('session.json'), turn: readJson('turn.json') });
}

function close() {
  const agent = agentArg();
  const session = loadSession(agent);
  if (!isParallel(session)) ownedTurn(agent);
  else if (agent !== session.main) throw new Fail('phase parallèle : seul le leader ferme');
  writeJson('session.json', { ...session, state: 'CLOSED', closed_at: now() });
  log('CLOSE', { agent });
  out({ event: 'SESSION_CLOSED' });
}

// --- Mode parallèle : plus de jeton après start, des messages et un scope pour le second.

function listMessages() {
  return fs
    .readdirSync(file('messages'))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => ({ id: f.slice(0, -'.json'.length), ...readJson(`messages/${f}`) }));
}

function nextSeq() {
  const seqs = fs.readdirSync(file('messages')).map((f) => Number.parseInt(f, 10) || 0);
  return Math.max(0, ...seqs) + 1;
}

// Deux send simultanés peuvent prendre le même seq : le nom porte l'agent, l'id reste unique.
function writeMessage(agent, fields, limits) {
  const seq = nextSeq();
  if (seq > limits.max_handoffs)
    throw new Fail('max_handoffs atteint : prévenir l’utilisateur', EXIT.BLOCKED);
  const id = `${String(seq).padStart(SEQ_DIGITS, '0')}-${agent}`;
  const message = { seq, from: agent, ...fields, at: now() };
  // L'autre agent lit messages/ en même temps : le fichier apparaît complet (link), jamais à moitié écrit.
  const tmp = file(`${id}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(message, null, 2));
  try {
    fs.linkSync(tmp, file(`messages/${id}.json`));
  } finally {
    retry(() => fs.unlinkSync(tmp));
  }
  log('SEND', { from: agent, to: fields.to, type: fields.type, id });
  return id;
}

const other = (session, agent) => (agent === session.main ? session.assistant : session.main);
const inboxFile = (agent) => `inbox-${agent}.json`;
const handled = (agent) =>
  fs.existsSync(file(inboxFile(agent))) ? readJson(inboxFile(agent)).handled : [];

function pending(agent, session) {
  const done = new Set(handled(agent));
  const all = listMessages();
  const answered = new Set(all.map((m) => m.reply_to).filter(Boolean));
  const messages = all.filter((m) => m.seq > session.start_seq && !done.has(m.id));
  const timeoutMs = session.limits.request_timeout_s * 1000;
  return {
    unread: messages.filter((m) => m.to === agent),
    unanswered: messages.filter(
      (m) =>
        m.from === agent &&
        m.type === 'request' &&
        !answered.has(m.id) &&
        Date.now() - Date.parse(m.at) > timeoutMs
    ),
  };
}

function parallelOutcome(agent, session) {
  const { unread, unanswered } = pending(agent, session);
  if (unread.length) return [{ event: 'MESSAGE_RECEIVED', count: unread.length, next: 'inbox' }, EXIT.OK];
  if (unanswered.length) {
    const ids = unanswered.map((m) => m.id);
    return [{ event: 'REQUEST_UNANSWERED', requests: ids, next: 'inbox' }, EXIT.BLOCKED];
  }
  return budgetOutcome(session);
}

function parallelSession(agent) {
  const session = loadSession(agent);
  if (!isParallel(session)) throw new Fail('phase parallèle pas démarrée : le leader lance start');
  return session;
}

function splitList(raw, name) {
  const items = (raw ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!items.length) throw new Fail(`--${name} requis`);
  return items;
}

function normalizeRel(f) {
  const rel = f.replaceAll('\\', '/').replace(/^(\.\/)+/, '');
  if (path.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel) || rel.split('/').includes('..'))
    throw new Fail(`chemin refusé (relatif à la racine, sans ..) : ${f}`);
  return rel;
}

// Le second n'écrit que dans son scope ; le leader possède tout le reste, fichiers transverses compris.
function outOfScope(agent, session, files) {
  const fold = (x) => (process.platform === 'win32' ? x.toLowerCase() : x);
  const inScope = (f) => session.scope.some((g) => path.posix.matchesGlob(fold(f), fold(g)));
  const isSecond = agent === session.assistant;
  return files.map(normalizeRel).filter((f) => inScope(f) !== isSecond);
}

function start() {
  const agent = agentArg();
  const session = loadSession(agent);
  if (session.mode !== 'parallel') throw new Fail('session en mode tours : start indisponible');
  notParallel(session);
  if (agent !== session.main) throw new Fail('seul le leader lance start');
  if (!session.assistant) throw new Fail('aucun assistant n’a rejoint : lancer wait d’abord');
  if (!ownedTurn(agent).claimed) throw new Fail('jeton pas encore réclamé : lancer claim');
  const scope = splitList(values.scope, 'scope').map(normalizeRel);
  if (!values.summary) throw new Fail('--summary requis');
  const startSeq = nextSeq() - 1;
  // Message d'abord : si max_handoffs le refuse, la session reste en phase plan, pas bloquée.
  const fields = { to: session.assistant, type: 'start', summary: values.summary, scope };
  const id = writeMessage(agent, fields, session.limits);
  writeJson('session.json', { ...session, phase: 'PARALLEL', scope, start_seq: startSeq });
  log('START', { agent, scope });
  out({ event: 'PARALLEL_STARTED', scope, id, next: 'wait' });
}

function send() {
  const agent = agentArg();
  const session = parallelSession(agent);
  if (!PARALLEL_TYPES.includes(values.type))
    throw new Fail(`--type parmi : ${PARALLEL_TYPES.join(', ')}`);
  if (!values.summary) throw new Fail('--summary requis');
  const files = values.files ? values.files.split(',') : [];
  const replyTo = values['reply-to'] ?? null;
  if (values.type === 'answer') {
    if (!replyTo || !MESSAGE_ID_RE.test(replyTo)) throw new Fail('--reply-to <id> requis');
    const request = listMessages().find((m) => m.id === replyTo);
    if (request?.type !== 'request' || request.to !== agent)
      throw new Fail(`aucune requête ${replyTo} adressée à ${agent}`);
  }
  if (values.type === 'done') {
    if (!files.length) throw new Fail('--files requis avec done : tous les fichiers modifiés');
    const outside = outOfScope(agent, session, files);
    if (outside.length) return out({ event: 'OUT_OF_SCOPE', files: outside }, EXIT.BLOCKED);
  }
  const to = other(session, agent);
  const fields = {
    to,
    type: values.type,
    summary: values.summary,
    files_touched: files,
    reply_to: replyTo,
    next: values.next ?? null,
  };
  out({ event: 'SENT', to, id: writeMessage(agent, fields, session.limits), next: 'wait' });
}

function inbox() {
  const agent = agentArg();
  const session = parallelSession(agent);
  const { unread, unanswered } = pending(agent, session);
  const ids = [...unread, ...unanswered].map((m) => m.id);
  if (ids.length) writeJson(inboxFile(agent), { handled: [...handled(agent), ...ids] });
  out({ event: 'INBOX', messages: unread, unanswered: unanswered.map((m) => m.id) });
}

function check() {
  const agent = agentArg();
  const session = parallelSession(agent);
  const outside = outOfScope(agent, session, splitList(values.files, 'files'));
  if (outside.length) return out({ event: 'OUT_OF_SCOPE', files: outside }, EXIT.BLOCKED);
  out({ event: 'IN_SCOPE' });
}

const COMMANDS = { init, join, wait, claim, handoff, status, close, start, send, inbox, check };

// Toutes les erreurs sont capturées dans le try : la promesse ne peut pas être rejetée.
void (async () => {
  try {
    const parsed = parseArgs({
      allowPositionals: true,
      options: {
        agent: { type: 'string' },
        to: { type: 'string' },
        type: { type: 'string', default: 'handoff' },
        mode: { type: 'string', default: 'turns' },
        scope: { type: 'string' },
        'reply-to': { type: 'string' },
        summary: { type: 'string' },
        next: { type: 'string' },
        files: { type: 'string' },
      },
    });
    values = parsed.values;
    const command = COMMANDS[parsed.positionals[0]];
    if (!command)
      throw new Fail(`commande inconnue ; commandes : ${Object.keys(COMMANDS).join(', ')}`);
    await command();
  } catch (e) {
    out({ event: 'ERROR', error: e.message }, e instanceof Fail ? e.exit : EXIT.ERROR);
  }
})();
