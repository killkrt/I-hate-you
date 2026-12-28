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
  assert.match(balance('cairnwick', '2'), /Cairnwick, 2 Journeys/);
  assert.match(balance('2', 'hollowmere', 'hollowmere.emberDrop=0.3'), /Hollowmere, 2 Journeys/);
});

test('the balance report plays with the Improvements it is given', () => {
  assert.match(balance('2'), /Ashford, 2 Journeys per style, no Improvements/);
  assert.match(balance('torch', '2', 'hollowmere', 'barricades'), /Hollowmere, 2 Journeys per style, with Larger Torch and Sturdier barricades/);
  assert.match(balance('wheels', '2', 'cairnwick', 'throw'), /Cairnwick, 2 Journeys per style, with Better wheels and Stronger Throw/);
  const gathered = (...words: string[]): number => Number(/^does nothing(?:\s+\S+){5}\s+(\S+)/m.exec(balance('2', ...words))![1]);
  assert.equal(gathered('torch') - gathered(), 3); // a fuller Torch at the start is all the difference to who does nothing
});

test('the balance report plays with the Companion it is given', () => {
  const alone = balance('2'), guard = balance('2', 'companion'), slinger = balance('torch', '2', 'slinger');
  assert.match(guard, /Ashford, 2 Journeys per style, with Companion \(guard\)/);
  assert.match(slinger, /Ashford, 2 Journeys per style, with Larger Torch and Companion \(slinger\)/, 'its kind is enough to have it');
  assert.equal(balance('2', 'companion', 'guard'), guard);
  const idle = (text: string): string => /^does nothing.+/m.exec(text)![0];
  assert.notEqual(idle(guard), idle(alone));
  assert.notEqual(idle(balance('2', 'slinger')), idle(guard));
});

test('the balance report says how often a Lamplighter survives a Night, for those who hire', () => {
  const line = /^ +Lamplighters alive at dawn: Night 1 \d+% of (\d+)(?:, Night \d \d+% of \d+)*(?:; \d+ were there when the Fire went out)?$/gm;
  const hired = [...balance('8', 'lamplighters').matchAll(line)].map((m) => Number(m[1]));
  assert.ok(hired.length >= 2, 'the skilled and the average, at least');
  assert.ok(hired.every((lamplighters) => lamplighters > 0));
  assert.match(balance('8', 'lamplighters'), /when the Fire went out/, 'those Nights have no dawn, and are counted apart');
  assert.doesNotMatch(balance('2'), /Lamplighter/);
});

test('a Lamplighter as the Companion comes with both Improvements', () => {
  assert.match(balance('2', 'lamplighter'), /with Companion \(lamplighter\) and Lamplighters/);
});

test('the balance report refuses a word it does not know', () => {
  const complaint = (...words: string[]): string => {
    try { balance(...words); } catch (error) { return String((error as { stderr: string }).stderr); }
    return '';
  };
  assert.match(complaint('atlantis', '2'), /no Village, Improvement or Follower called atlantis/);
  assert.match(complaint('toString', '2'), /no Village, Improvement or Follower called toString/);
  assert.match(complaint('hollowmere', '0'), /at least one Journey/);
  assert.match(complaint('2', 'hollowmere.embers=1'), /no numeric setting called hollowmere\.embers/);
});

test('in the balance report the same Night costs more Followers in a Hollow than on High ground', () => {
  const line = /High ground: \S+ Fire, (\S+) Followers, out \d+%.+Hollow: \S+ Fire, (\S+) Followers, out \d+%\s+\((\d+) Nights\)/;
  for (const village of ['ashford', 'hollowmere', 'cairnwick']) {
    const nights = balance(village, '12').split('\n').filter((text) => /^\s*Night \d/.test(text)).map((text) => line.exec(text));
    assert.ok(nights.length >= 3, village);
    for (const night of nights) {
      assert.ok(night, village);
      const [high, hollow, count] = night.slice(1).map(Number);
      if (count >= 10) assert.ok(hollow > high, `${village}: ${night[0]}`);
    }
  }
});

test('the balance report says what a Shelter is worth, where there are any', () => {
  const line = /^ +With a Rain (.+): \S+ Fire without stopping, \S+ stopping, a gain of \S+ \(give or take \S+\)/gm;
  assert.deepEqual([...balance('hollowmere', '2').matchAll(line)].map((m) => m[1]), ['as it is', 'that takes nothing']);
  assert.doesNotMatch(balance('2'), /Shelter/);
});

test('the balance report tells apart the Journeys by how many Rains they meet, where it rains', () => {
  const met = [...balance('hollowmere', '12').matchAll(/^ +Arrives by number of Rains: (.+)$/gm)].map((m) => [...m[1].matchAll(/ of (\d+)/g)].reduce((sum, n) => sum + Number(n[1]), 0));
  assert.ok(met.length > 1 && met.every((all) => all === 12), 'every Journey is counted once, for every style');
  assert.doesNotMatch(balance('2'), /Rains/);
});
