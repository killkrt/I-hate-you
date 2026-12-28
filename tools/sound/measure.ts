import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, normalize, sep } from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { VILLAGE_IDS } from '../../src/sim/campaign.ts';
import type { Verdict } from './measures.ts';

// Makes every sound of the game without playing it, in a windowless Chrome, and
// measures it: one line per sound, and a failure if any of them does not work. Then
// the Song of each Village, at the moments the author chose the Music on, and the most crowded
// Night of each Village: what must be heard there has to stand out.
// It says that a sound works, not that it sounds good.
// Usage: npm run sounds
// Chrome is looked for where it is usually installed; CHROME=/path/to/chrome names another.
// What is measured is in measures.ts, of which sounds in stage.ts and night.ts, and render.ts makes them.
// Nothing is installed and nothing is left behind: Chrome is driven over the DevTools
// protocol through a pipe, so it stops with this command, however this command ends.

const ROOT = normalize(join(import.meta.dirname, '..', '..'));
const TIME_LIMIT = 120; // seconds; the whole run takes less than half of them, unless the computer is busy
const CHROMES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

/** Serves this project's recordings, and its TypeScript without its types: no build, and no development server to start or to find. */
function serveCode(): Promise<Server> {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname, file = normalize(join(ROOT, path));
    if (path === '/') { response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>Sounds</title>'); return; }
    if (!file.startsWith(ROOT + sep) || !/\.(ts|wav)$/.test(file) || !existsSync(file)) { response.writeHead(404).end(); return; }
    if (file.endsWith('.wav')) { response.writeHead(200, { 'content-type': 'audio/wav' }).end(readFileSync(file)); return; }
    response.writeHead(200, { 'content-type': 'text/javascript' }).end(stripTypeScriptTypes(readFileSync(file, 'utf8')));
  });
  return new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', () => resolve(server)));
}

/** A windowless, muted Chrome with a profile of its own, thrown away at the end. */
class Chrome {
  private readonly profile = mkdtempSync(join(tmpdir(), 'i-hate-you-sounds-'));
  private readonly process: ChildProcess;
  private readonly commands: Writable; // to Chrome, in the DevTools protocol
  private readonly waiting = new Map<number, { resolve: (result: any) => void; reject: (error: Error) => void }>();
  private readonly events: Array<(method: string, sessionId?: string) => void> = [];
  private lastId = 0;
  private gone = ''; // why Chrome answers no more, once it does not
  private stopped = false;

  constructor() {
    const path = process.env.CHROME ?? CHROMES.find((candidate) => existsSync(candidate));
    if (!path || !existsSync(path)) throw new Error(`Chrome was not found${path ? ` at ${path}` : ''}: set CHROME to where it is`);
    // Its own process group, so that its helpers can be stopped with it; commands go in through the fourth pipe and answers come out of the fifth.
    this.process = spawn(path, [
      '--headless=new', '--mute-audio', '--remote-debugging-pipe', `--user-data-dir=${this.profile}`,
      '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking',
      '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', // the pages work side by side, and only one of them is in front
    ], { detached: true, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
    const fail = (why: string): void => {
      this.gone ||= why;
      for (const { reject } of this.waiting.values()) reject(new Error(this.gone));
      this.waiting.clear();
    };
    this.process.once('error', (error) => fail(`Chrome did not start: ${error.message}`));
    this.process.once('exit', () => fail('Chrome stopped before answering'));
    this.commands = this.process.stdio[3] as Writable;
    this.commands.on('error', () => { /* Chrome is gone: the exit says so */ });
    let unread = '';
    (this.process.stdio[4] as Readable).setEncoding('utf8').on('data', (text: string) => {
      const messages = (unread + text).split('\0');
      unread = messages.pop()!;
      for (const message of messages) this.receive(JSON.parse(message));
    });
  }

  private receive(message: { id?: number; method?: string; sessionId?: string; result?: unknown; error?: { message: string } }): void {
    if (message.id === undefined) { for (const heard of this.events) heard(message.method!, message.sessionId); return; }
    const asked = this.waiting.get(message.id);
    this.waiting.delete(message.id);
    if (message.error) asked?.reject(new Error(message.error.message));
    else asked?.resolve(message.result);
  }

  /** One command of the DevTools protocol, to the browser or to the page of a session. */
  send(method: string, params: object = {}, sessionId?: string): Promise<any> {
    const id = ++this.lastId;
    return new Promise((resolve, reject) => {
      if (this.gone) { reject(new Error(this.gone)); return; }
      this.waiting.set(id, { resolve, reject });
      this.commands.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
  }

  /** Resolves the next time the page of this session reports this. */
  next(method: string, sessionId: string): Promise<void> {
    return new Promise((resolve) => { this.events.push((reported, from) => { if (reported === method && from === sessionId) resolve(); }); });
  }

  /** Stops Chrome and all its helpers at once and removes its profile. Safe to call twice, and where nothing can be waited for. */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    try { process.kill(-this.process.pid!, 'SIGKILL'); } catch { this.process.kill('SIGKILL'); } // where there are no process groups, or it is gone already
    rmSync(this.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

/** What is measured, each part in a page of its own, all at the same time: a page does one thing at a time. */
const PARTS = [...['short', 'continuous', 'shades'].map((group) => `measureSounds('${group}')`), ...VILLAGE_IDS.flatMap((village) => [`measureMusic('${village}')`, `measureCrowdedNights('${village}')`])];

/** Opens a page on the code served and has it measure one part. */
async function measure(chrome: Chrome, address: string, part: string): Promise<Verdict[]> {
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  await chrome.send('Page.enable', {}, sessionId);
  const loaded = chrome.next('Page.loadEventFired', sessionId);
  await chrome.send('Page.navigate', { url: address }, sessionId);
  await loaded;
  const { result, exceptionDetails } = await chrome.send('Runtime.evaluate', {
    expression: `import('/tools/sound/render.ts').then((made) => made.${part})`, awaitPromise: true, returnByValue: true,
  }, sessionId);
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

let chrome: Chrome | undefined;
process.once('exit', () => chrome?.stop()); // however this ends
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.once(signal, () => process.exit(1));

const server = await serveCode();
try {
  chrome = new Chrome();
  const late = new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`no answer from Chrome after ${TIME_LIMIT} seconds`)), TIME_LIMIT * 1000).unref());
  const verdicts = (await Promise.race([Promise.all(PARTS.map((part) => measure(chrome!, `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, part))), late])).flat();
  if (verdicts.length === 0) throw new Error('the game has no sound to measure');
  for (const verdict of verdicts) console.log(verdict.line);
  const failed = verdicts.filter((verdict) => !verdict.ok).length;
  console.log(failed ? `${failed} of ${verdicts.length} checks fail` : `${verdicts.length} checks, all of them pass`);
  process.exitCode = failed ? 1 : 0;
} catch (error) {
  console.error(`The sounds could not be measured: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  chrome?.stop();
  server.close();
  server.closeAllConnections();
}
