import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const TOOL = fileURLToPath(new URL('../tools/balance.ts', import.meta.url));

/** Runs the balance report as from the command line and returns what it prints. */
const balance = (...words: string[]): string =>
  execFileSync(process.execPath, [TOOL, ...words], { encoding: 'utf8', stdio: 'pipe' });

test('the balance report plays Ashford unless another Village is chosen', () => {
  assert.match(balance('2'), /Ashford, 2 Journeys/);
  assert.match(balance('hollowmere', '2'), /Hollowmere, 2 Journeys/);
  assert.match(balance('2', 'hollowmere', 'hollowmere.emberDrop=0.3'), /Hollowmere, 2 Journeys/);
});

test('the balance report refuses a word it does not know', () => {
  const complaint = (...words: string[]): string => {
    try { balance(...words); } catch (error) { return String((error as { stderr: string }).stderr); }
    return '';
  };
  assert.match(complaint('cairnwick', '2'), /no Village called cairnwick/);
  assert.match(complaint('toString', '2'), /no Village called toString/);
  assert.match(complaint('hollowmere', '0'), /at least one Journey/);
  assert.match(complaint('2', 'hollowmere.embers=1'), /no numeric setting called hollowmere\.embers/);
});

test('in the balance report the same Night costs more Followers in a Hollow than on High ground', () => {
  const line = /High ground: \S+ Fire, (\S+) Followers, out \d+%.+Hollow: \S+ Fire, (\S+) Followers, out \d+%\s+\((\d+) Nights\)/;
  for (const village of ['ashford', 'hollowmere']) {
    const nights = balance(village, '12').split('\n').filter((text) => /^\s*Night \d/.test(text)).map((text) => line.exec(text));
    assert.ok(nights.length >= 3, village);
    for (const night of nights) {
      assert.ok(night, village);
      const [high, hollow, count] = night.slice(1).map(Number);
      if (count >= 10) assert.ok(hollow > high, `${village}: ${night[0]}`);
    }
  }
});
