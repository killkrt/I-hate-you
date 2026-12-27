import assert from 'node:assert/strict';
import { test } from 'node:test';
import { judge, judgeCrowd, judgeMusic, notMade, secondsToMake, type Recording } from '../tools/sound/measures.ts';

const RATE = 8000; // samples per second: enough for these tests

/** Some seconds of sound, from how loud it is at each moment on the left and on the right. */
function recording(seconds: number, loud: (t: number) => number | [left: number, right: number]): Recording {
  const left = new Float32Array(Math.round(seconds * RATE)), right = new Float32Array(left.length);
  for (let i = 0; i < left.length; i++) {
    const t = i / RATE, wave = Math.sin(2 * Math.PI * 440 * t), level = loud(t), [l, r] = typeof level === 'number' ? [level, level] : level;
    left[i] = wave * l;
    right[i] = wave * r;
  }
  return { rate: RATE, left, right };
}

/** A short sound that stops after `lasts` seconds, followed by half a second of nothing. */
const blow = (lasts: number, left = 0.5, right = left): Recording => recording(lasts + 0.5, (t) => (t < lasts ? [left, right] : 0));
/** A blow at the centre of the screen, at its left edge and at its right edge. */
const blows = (lasts: number, level = 0.5) => ({ centre: blow(lasts, level), left: blow(lasts, level, level / 4), right: blow(lasts, level / 4, level) });

test('a short sound that is heard, does not distort, ends in time and comes from its side works, and says so in one line', () => {
  const verdict = judge({ name: 'strike', lasts: 0.2 }, blows(0.18));
  assert.equal(verdict.ok, true);
  assert.match(verdict.line, /^ok +strike /);
  assert.doesNotMatch(verdict.line, /\n/);
});

test('a sound nobody could hear fails as silent', () => {
  for (const level of [0, 0.002]) {
    const verdict = judge({ name: 'strike', lasts: 0.2 }, blows(0.18, level));
    assert.equal(verdict.ok, false, `level ${level}`);
    assert.match(verdict.line, /^FAIL +strike .*silent/);
  }
});

test('a sound louder than the speakers can take fails as distorted', () => {
  const verdict = judge({ name: 'burst', lasts: 0.2 }, blows(0.18, 1.2));
  assert.equal(verdict.ok, false);
  assert.match(verdict.line, /^FAIL +burst .*distorted/);
  assert.equal(judge({ name: 'burst', lasts: 0.2 }, blows(0.18, 0.98)).ok, true, 'just below the most they can take is fine');
});

test('a sound that is not a number at some moment fails as broken', () => {
  const takes = blows(0.18);
  takes.left.right[100] = NaN;
  const verdict = judge({ name: 'burst', lasts: 0.2 }, takes);
  assert.equal(verdict.ok, false);
  assert.match(verdict.line, /^FAIL +burst .*broken/);
});

test('a short sound still heard after its time fails, and one that ends in time says when', () => {
  const late = judge({ name: 'throw', lasts: 0.3 }, blows(0.4));
  assert.equal(late.ok, false);
  assert.match(late.line, /^FAIL +throw .*ends at 0\.40 s, not within 0\.30/);
  assert.match(judge({ name: 'throw', lasts: 0.3 }, blows(0.25)).line, /^ok +throw .*ends at 0\.25 s/);
});

test('what is left of a short sound below what an ear would notice does not count', () => {
  const fading = recording(1, (t) => (t < 0.25 ? 0.5 : 0.0004)); // a breath of it goes on
  assert.equal(judge({ name: 'throw', lasts: 0.3 }, { centre: fading }).ok, true);
});

/** A continuous sound, as long as the measures want it, from how loud it is at each moment. */
const lasting = (loud: (t: number) => number): Recording => recording(secondsToMake({ name: 'wind' }), loud);

test('a continuous sound that goes on works, even if it sways', () => {
  const verdict = judge({ name: 'wind' }, { centre: lasting((t) => 0.2 + 0.08 * Math.sin(t)) });
  assert.equal(verdict.ok, true);
  assert.match(verdict.line, /^ok +wind .*holds its level/);
});

test('a continuous sound that dies away fails', () => {
  const verdict = judge({ name: 'wind' }, { centre: lasting((t) => 0.3 * Math.exp(-t / 2)) });
  assert.equal(verdict.ok, false);
  assert.match(verdict.line, /^FAIL +wind .*does not hold its level/);
});

test('a continuous sound that stops and starts fails', () => {
  assert.equal(judge({ name: 'wind' }, { centre: lasting((t) => (t > 6 && t < 8 ? 0 : 0.3)) }).ok, false);
});

test('a sound that works in one Village and not in another, or not at Night, fails', () => {
  const centre = lasting(() => 0.2);
  assert.equal(judge({ name: 'wind' }, { centre, elsewhere: [lasting(() => 0.1)] }).ok, true);
  assert.match(judge({ name: 'wind' }, { centre, elsewhere: [centre, lasting(() => 0)] }).line, /^FAIL +wind .*silent in some Village/);
  assert.match(judge({ name: 'wind' }, { centre, elsewhere: [lasting((t) => 0.3 * Math.exp(-t / 2))] }).line, /^FAIL +wind .*does not hold its level/);
  assert.match(judge({ name: 'strike', lasts: 0.2 }, { ...blows(0.18), elsewhere: [blow(0.4)] }).line, /^FAIL +strike .*ends at 0\.40 s/);
});

test('the time a continuous sound takes to come up is not held against it', () => {
  assert.equal(judge({ name: 'wind' }, { centre: lasting((t) => (t < 1.5 ? 0 : 0.2)) }).ok, true);
});

test('a sound that works on both sides says that left is left and right is right', () => {
  assert.match(judge({ name: 'strike', lasts: 0.2 }, blows(0.18)).line, /left on the left, right on the right/);
});

test('a sound heard on the wrong side fails', () => {
  const { centre, left, right } = blows(0.18);
  const swapped = judge({ name: 'strike', lasts: 0.2 }, { centre, left: right, right: left });
  assert.equal(swapped.ok, false);
  assert.match(swapped.line, /^FAIL +strike .*left is louder on the right.*right is louder on the left/);
  assert.match(judge({ name: 'strike', lasts: 0.2 }, { centre, left, right: left }).line, /^FAIL +strike .*right is louder on the left/);
});

test('a sound heard in the middle wherever it happens fails', () => {
  const { centre } = blows(0.18), verdict = judge({ name: 'strike', lasts: 0.2 }, { centre, left: centre, right: centre });
  assert.equal(verdict.ok, false);
  assert.match(verdict.line, /left is not louder on the left.*right is not louder on the right/);
});

test('a sound only ever heard on one side is asked for that side alone', () => {
  const { centre, left, right } = blows(0.18);
  assert.match(judge({ name: 'strike', lasts: 0.2 }, { centre, left }).line, /^ok .*left on the left$/);
  assert.match(judge({ name: 'strike', lasts: 0.2 }, { centre, left: right }).line, /^FAIL .*left is louder on the right/);
});

test('a sound that has no place is not asked for a side', () => {
  const verdict = judge({ name: 'wind' }, { centre: lasting(() => 0.2) });
  assert.equal(verdict.ok, true);
  assert.doesNotMatch(verdict.line, /left|right/);
});

test('a sound that could not be made at all fails, and its line says why', () => {
  const verdict = notMade({ name: 'burst', lasts: 0.9 }, new Error('no such filter'));
  assert.equal(verdict.ok, false);
  assert.match(verdict.line, /^FAIL +burst .*could not be made: no such filter/);
  assert.match(notMade({ name: 'burst' }, 'who knows').line, /could not be made: who knows/);
});

test('a sound that follows the Load must be louder and deeper with a large one than with a small one', () => {
  /** A steady hum this loud and this high. */
  const hum = (level: number, pitch: number): Recording => {
    const samples = Float32Array.from({ length: 14 * RATE }, (_, i) => level * Math.sin(2 * Math.PI * pitch * i / RATE));
    return { rate: RATE, left: samples, right: samples };
  };
  const verdict = (small: Recording, large: Recording) => judge({ name: 'cartFire' }, { centre: hum(0.2, 300), small, large });
  assert.equal(verdict(hum(0.1, 600), hum(0.4, 200)).ok, true);
  assert.match(verdict(hum(0.4, 600), hum(0.1, 200)).line, /^FAIL .*not louder/);
  assert.match(verdict(hum(0.1, 200), hum(0.4, 600)).line, /^FAIL .*not deeper/);
  assert.match(verdict(hum(0, 600), hum(0.4, 200)).line, /^FAIL .*silent with a small Load/);
});

test('in a crowd, what must be heard has to stand out every time, and nothing may be held back', () => {
  /** A hum of 1000 Hz for four seconds, this loud at each moment. */
  const hum = (level: (second: number) => number): Recording => {
    const samples = Float32Array.from({ length: 4 * RATE }, (_, i) => level(i / RATE) * Math.sin(2 * Math.PI * 1000 * i / RATE));
    return { rate: RATE, left: samples, right: samples };
  };
  const moments = [{ at: 1, lasts: 0.4 }, { at: 3, lasts: 0.4 }], alone = hum(() => 0.2);
  const verdict = (others: Recording, together = hum(() => 0.5), when = moments) => judgeCrowd('steal', { alone, others, together, moments: when, unbent: 0.9 });
  assert.match(verdict(hum(() => 0.1)).line, /^ok +steal .*heard 2 times, 6\.0 to 6\.0 dB/);
  assert.match(verdict(hum((second) => (second < 2 ? 0.1 : 0.4))).line, /^FAIL .*lost in the crowd: -6\.0 dB/, 'once is enough');
  assert.match(verdict(hum(() => 0.1), hum(() => 0.95)).line, /^FAIL .*distorted: peak 0\.95/);
  assert.match(verdict(hum(() => 0.1), undefined, []).line, /^FAIL .*it never happens/);
});

test('the Music works at a moment when it is heard, does not distort, is louder than when it is calm, and is muffled when it has to be', () => {
  const tone = (level: number, frequency = 200): Recording => {
    const samples = Float32Array.from({ length: 4 * RATE }, (_, i) => level * Math.sin(2 * Math.PI * frequency * i / RATE));
    return { rate: RATE, left: samples, right: samples };
  };
  assert.match(judgeMusic('battle', tone(0.4), { calmer: tone(0.2) }).line, /^ok +battle /);
  assert.match(judgeMusic('battle', tone(0.2), { calmer: tone(0.2) }).line, /^FAIL .*not louder/);
  assert.match(judgeMusic('battle', tone(0.001)).line, /^FAIL .*silent/);
  assert.match(judgeMusic('battle', tone(1.2)).line, /^FAIL .*distorted/);
  assert.equal(judgeMusic('low', tone(0.4), { muffled: true }).ok, true);
  assert.match(judgeMusic('low', tone(0.4, 1500), { muffled: true }).line, /^FAIL .*not muffled/);
});
