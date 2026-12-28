// Makes the pictures of the game: models everything in Blender, renders it and packs it.
//   npm run art               everything (a few minutes)
//   npm run art -- cart rock0 only these sprites, then packs again
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..');
const cache = join(root, 'node_modules/.cache/art'), out = join(root, 'src/art');
const blender = process.env.BLENDER ?? ['/Applications/Blender.app/Contents/MacOS/Blender'].find(existsSync) ?? 'blender';

function run(script: string, args: string[], threads: number): Promise<string> {
  return new Promise((done, fail) => {
    const child = spawn(blender, ['-b', '-t', String(threads), '--python-exit-code', '1', '-P', join(here, script), '--', ...args], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PYTHONUNBUFFERED: '1' } });
    let text = '';
    const hear = (chunk: Buffer): void => {
      text += chunk;
      for (const line of String(chunk).split('\n')) if (/^(RENDERED|PACKED)/.test(line)) console.log(line);
    };
    child.stdout.on('data', hear);
    child.stderr.on('data', hear);
    child.on('error', () => fail(new Error(`Cannot start Blender (${blender}). Install Blender 5 or set BLENDER to its path.`)));
    child.on('close', (code) => (code === 0 ? done(text) : fail(new Error(text.slice(-3000)))));
  });
}

const all = /^SPRITES (.*)$/m.exec(await run('render.py', [cache, 'list'], 1))![1].split(' ');
const asked = process.argv.slice(2);
const unknown = asked.filter((name) => name !== 'pack' && !all.includes(name));
if (unknown.length) throw new Error(`Unknown sprites: ${unknown.join(', ')}. Known: ${all.join(' ')}`);
const names = asked.length ? asked.filter((name) => name !== 'pack') : all;

// The big pictures first, one queue per worker; every worker keeps a few cores.
const big = ['ground', 'hillFar', 'hillMid', 'hillNear', 'peaks', 'crags', 'castle', 'viaduct', 'oldBeacon', 'overhang', 'house2', 'house0', 'cart', 'house1', 'tree0'];
const order = [...names].sort((a, b) => (big.indexOf(a) + 1 || 99) - (big.indexOf(b) + 1 || 99));
const cores = Math.max(1, cpus().length - 1), workers = Math.min(3, cores, order.length);
const queues = Array.from({ length: workers }, (_, i) => order.filter((_, k) => k % workers === i));
await Promise.all(queues.map((queue) => run('render.py', [cache, ...queue], Math.max(1, Math.floor(cores / workers)))));
await run('pack.py', [cache, out], cores);
