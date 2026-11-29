import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cumulativeChance, cyclesToTarget, tryingResults } from '../src/model/odds.ts';
import { parsePercent, ratePerCycle } from '../src/model/ownRate.ts';
import { range } from '../src/ui/format.ts';

const near = (actual: number, expected: number, tol: number) =>
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected} +/- ${tol}, got ${actual}`);

describe('own rate as a percentage', () => {
  it('accepts the ways people type a percentage', () => {
    assert.equal(parsePercent('28'), 28);
    assert.equal(parsePercent('28%'), 28);
    assert.equal(parsePercent(' 28 % '), 28);
    assert.equal(parsePercent('28,5'), 28.5);
    assert.equal(parsePercent('100'), 100);
  });

  it('rejects values that are not a chance above 0 and up to 100', () => {
    for (const bad of ['', '0', '101', 'abc', '-5', '2.8.1', '%', '28 percent']) {
      assert.equal(parsePercent(bad), null, `"${bad}"`);
    }
  });
});

describe('own rate as conceptions out of cycles', () => {
  it('5 conceptions in 17 cycles is about 29.4% per cycle', () => {
    near(ratePerCycle(5, 17), 29.41, 0.01);
  });

  it('allows none, and all', () => {
    assert.equal(ratePerCycle(0, 12), 0);
    assert.equal(ratePerCycle(12, 12), 100);
  });

  it('rejects impossible counts', () => {
    assert.throws(() => ratePerCycle(6, 5), RangeError);
    assert.throws(() => ratePerCycle(1, 0), RangeError);
    assert.throws(() => ratePerCycle(-1, 5), RangeError);
    assert.throws(() => ratePerCycle(1.5, 5), RangeError);
  });
});

describe('using an own rate in the results', () => {
  it('a higher own rate shortens the cycles to live birth, a zero rate never reaches it', () => {
    const standard = tryingResults(33);
    const high = tryingResults(33, { ownPerCyclePregnancyPct: ratePerCycle(5, 17) });
    assert.ok(high.perCycleLiveBirth > standard.perCycleLiveBirth);
    assert.ok(high.cyclesToLiveBirth[1].cycles < standard.cyclesToLiveBirth[1].cycles);
    const zero = tryingResults(33, { ownPerCyclePregnancyPct: 0 });
    assert.equal(zero.cyclesToLiveBirth[1].cycles, Infinity);
  });

  it('live birth within the cycles entered: 5 conceptions in 17 cycles at age 33, yours and standard', () => {
    const mine = tryingResults(33, { ownPerCyclePregnancyPct: ratePerCycle(5, 17) });
    const standard = tryingResults(33);
    near(mine.perCycleLiveBirth, 23.41, 0.01);
    near(standard.perCycleLiveBirth, 8.915, 0.001);
    near(cumulativeChance(mine.perCycleLiveBirth, 17), 98.93, 0.05);
    near(cumulativeChance(standard.perCycleLiveBirth, 17), 79.56, 0.05);
    assert.ok(cumulativeChance(mine.perCycleLiveBirth, 17) > cumulativeChance(standard.perCycleLiveBirth, 17));
    // One cycle is just the per-cycle chance.
    near(cumulativeChance(standard.perCycleLiveBirth, 1), standard.perCycleLiveBirth, 1e-9);
  });

  it('a live birth figure built on an own rate is labelled an assumption, the standard is not', () => {
    assert.equal(tryingResults(33, { ownPerCyclePregnancyPct: 28 }).liveBirthStatus, 'assumption');
    assert.equal(tryingResults(33).liveBirthStatus, 'derived');
  });

  it('a certain pregnancy each cycle takes one cycle to a positive test', () => {
    assert.equal(cyclesToTarget(100, 95), 1);
    assert.equal(tryingResults(30, { ownPerCyclePregnancyPct: 100 }).cyclesToPregnancy[4].cycles, 1);
  });
});

describe('dropdown options', () => {
  it('builds inclusive ranges', () => {
    assert.deepEqual(range(3, 6), [3, 4, 5, 6]);
    assert.equal(range(18, 86).length, 69);
    assert.equal(range(1, 1).length, 1);
  });
});
