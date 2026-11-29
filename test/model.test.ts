import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MILESTONES, PER_CYCLE_PREGNANCY, natural4wAnchors } from '../src/model/anchors.ts';
import { interpolate } from '../src/model/interp.ts';
import {
  chanceAtMilestone,
  liveBirthWithinCycles,
  startingAges,
  cumulativeChance,
  cyclesToTarget,
  liveBirthAtDay,
  milestoneChances,
  perCycleLiveBirth,
  perCyclePregnancy,
  compareAges,
  pregnancyChances,
  statusFor,
  tryingResults,
} from '../src/model/odds.ts';

const near = (actual: number, expected: number, tol: number, msg?: string) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg ?? ''} expected ${expected} +/- ${tol}, got ${actual}`);

describe('adopted natural 4w row', () => {
  it('reproduces the anchors recorded in the source register', () => {
    const expected = [71.6, 78.8, 81.3, 79.6, 70.2, 49.9, 29.0];
    natural4wAnchors().forEach((v, i) => near(v, expected[i], 0.06, `anchor ${i}`));
  });

  it('gives about 80.6% at age 30 by interpolation', () => {
    near(chanceAtMilestone(30, 'positive4w').chance, 80.6, 0.1);
  });
});

describe('interpolation matches the source sheet', () => {
  // Values read from the sheet's milestones and full matrix tabs.
  it('5w row at ages 18 and 50 (extrapolated)', () => {
    near(chanceAtMilestone(18, 'reach5w').chance, 85.3, 0.06);
    near(chanceAtMilestone(50, 'reach5w').chance, 37.8, 0.06);
  });
  it('6w, 7w and 12w3d rows at interior and end ages', () => {
    near(chanceAtMilestone(30, 'heartbeat6w').chance, 93.8, 0.06);
    near(chanceAtMilestone(50, 'heartbeat7w').chance, 66.8, 0.06);
    near(chanceAtMilestone(40, 'scan12w3d').chance, 96.8, 0.06);
    near(chanceAtMilestone(50, 'scan12w3d').chance, 90.8, 0.06);
  });
  it('interpolate extends the end segments', () => {
    near(interpolate([0, 10], [0, 100], 15), 150, 1e-9);
    near(interpolate([0, 10, 20], [0, 100, 100], 5), 50, 1e-9);
  });
});

describe('milestone chances', () => {
  it('has the source sheet row count and per-cycle row length', () => {
    assert.equal(MILESTONES.length, 11);
    assert.equal(PER_CYCLE_PREGNANCY.length, 33);
  });

  it('never fall as the pregnancy advances, for every age', () => {
    for (let age = 18; age <= 50; age++) {
      const chances = milestoneChances(age);
      for (let i = 1; i < chances.length; i++) {
        assert.ok(chances[i].chance >= chances[i - 1].chance, `age ${age} milestone ${i}`);
      }
      assert.ok(chances.every((c) => c.chance >= 0 && c.chance <= 100));
    }
  });

  it('rejects ages outside the model', () => {
    assert.throws(() => milestoneChances(17), RangeError);
    assert.throws(() => milestoneChances(51), RangeError);
    assert.throws(() => milestoneChances(30.5), RangeError);
  });
});

describe('cycles', () => {
  it('per-cycle numbers at anchor ages match the register', () => {
    near(perCyclePregnancy(33), 11.2, 1e-9);
    near(perCycleLiveBirth(33), 8.92, 0.01);
    near(perCycleLiveBirth(48), 1.04, 0.01);
  });

  it('cycles to a 50% and 90% chance of live birth match the register', () => {
    const ages = [23, 28, 33, 38, 43, 48];
    const to50 = [8, 7, 8, 11, 22, 66];
    const to90 = [25, 23, 25, 36, 73, 220];
    ages.forEach((age, i) => {
      const r = tryingResults(age);
      assert.equal(r.cyclesToLiveBirth.find((t) => t.target === 50)?.cycles, to50[i], `50% at ${age}`);
      assert.equal(r.cyclesToLiveBirth.find((t) => t.target === 90)?.cycles, to90[i], `90% at ${age}`);
    });
  });

  it('cumulative chance and cycles are consistent', () => {
    near(cumulativeChance(10, 7), 52.17, 0.01);
    const n = cyclesToTarget(9.31, 50);
    assert.ok(cumulativeChance(9.31, n) >= 50);
    assert.ok(cumulativeChance(9.31, n - 1) < 50);
    assert.equal(cyclesToTarget(0, 50), Infinity);
  });

  it('an own per-cycle chance replaces the age-based one and is labelled an assumption', () => {
    const r = tryingResults(30, { ownPerCyclePregnancyPct: 5 });
    assert.equal(r.perCyclePregnancy, 5);
    assert.equal(r.perCycleStatus, 'assumption');
    assert.ok(r.perCycleLiveBirth < tryingResults(30).perCycleLiveBirth);
  });
});

describe('comparing two starting ages', () => {
  it('a later age lowers the chance within 12 cycles, an earlier age raises it, and the same age changes nothing', () => {
    const later = compareAges(33, 38);
    assert.equal(later.now.age, 33);
    assert.equal(later.other.age, 38);
    assert.ok(later.liveBirthWithin12Change < 0);
    const earlier = compareAges(33, 30);
    assert.equal(earlier.other.age, 30);
    assert.ok(earlier.liveBirthWithin12Change > 0);
    assert.equal(compareAges(33, 33).liveBirthWithin12Change, 0);
  });
  it('accepts every age from 18 to 50 on both sides, and rejects anything else', () => {
    for (const other of [18, 33, 50]) assert.equal(compareAges(33, other).other.age, other);
    assert.throws(() => compareAges(33, 17), RangeError);
    assert.throws(() => compareAges(33, 51), RangeError);
    assert.throws(() => compareAges(33, 38.5), RangeError);
    assert.throws(() => compareAges(51, 33), RangeError);
  });
});

describe('current pregnancy', () => {
  const day = (w: number, d = 0) => w * 7 + d;

  it('with no recorded tests, uses the latest stage passed by time alone', () => {
    const p = pregnancyChances(33, day(9), []);
    assert.equal(p.current.milestone.id, 'reach5w');
    near(p.current.chance, 89.2, 0.06);
    assert.equal(p.next?.milestone.id, 'nipt10w');
    assert.equal(p.entries.find((e) => e.milestone.id === 'heartbeat6w')?.state, 'notRecorded');
  });

  it('a recorded scan raises the current chance to that milestone', () => {
    near(pregnancyChances(33, day(9), ['heartbeat6w']).current.chance, 92.0, 0.06);
    near(pregnancyChances(33, day(9), ['growth8w3d']).current.chance, 98.0, 0.06);
  });

  it('a test that has not happened yet does not count', () => {
    const p = pregnancyChances(33, day(5), ['nipt10w']);
    assert.equal(p.entries.find((e) => e.milestone.id === 'nipt10w')?.state, 'upcoming');
    assert.equal(p.current.milestone.id, 'reach5w');
  });

  it('is at the positive test at exactly four weeks', () => {
    const p = pregnancyChances(33, day(4), []);
    assert.equal(p.current.milestone.id, 'positive4w');
  });

  it('rejects gestations outside 4 to 42 weeks', () => {
    assert.throws(() => pregnancyChances(33, day(3, 6), []), RangeError);
    assert.throws(() => pregnancyChances(33, day(43), []), RangeError);
  });

  it('interpolates between milestones and is null before four weeks', () => {
    assert.equal(liveBirthAtDay(33, 27), null);
    near(liveBirthAtDay(33, 28)!, chanceAtMilestone(33, 'positive4w').chance, 1e-9);
    const mid = liveBirthAtDay(33, 31)!;
    assert.ok(mid > chanceAtMilestone(33, 'positive4w').chance && mid < chanceAtMilestone(33, 'reach5w').chance);
    near(liveBirthAtDay(33, 300)!, chanceAtMilestone(33, 'term37w').chance, 1e-9);
  });
});

describe('source status labels', () => {
  it('flags values outside the evidence range', () => {
    assert.equal(statusFor('perCycle', 20), 'extrapolated');
    assert.equal(statusFor('perCycle', 30), 'derived');
    assert.equal(statusFor('perCycle', 46), 'extrapolated');
    assert.equal(statusFor('natural4w', 19), 'extrapolated');
    assert.equal(statusFor('natural4w', 28), 'derived');
    assert.equal(statusFor('natural4w', 48), 'extrapolated');
    assert.equal(statusFor('magnus5w', 18), 'extrapolated');
    assert.equal(statusFor('magnus5w', 40), 'derived');
    assert.equal(statusFor('assumption', 30), 'assumption');
  });

  it('marks every row from 6 weeks to term as an assumption', () => {
    const later = milestoneChances(30).slice(2);
    assert.ok(later.every((c) => c.status === 'assumption'));
  });
});

describe('comparing two starting ages', () => {
  it('the same age compared with itself has no change, and any two ages give the same stages', () => {
    for (let age = 18; age <= 50; age++) {
      const same = compareAges(age, age);
      assert.equal(same.liveBirthWithin12Change, 0);
      const c = compareAges(age, 50);
      assert.equal(c.now.milestones.length, c.other.milestones.length);
    }
  });
});

describe('live birth within a chosen number of cycles, by starting age', () => {
  it('matches the 12-cycle figure in the results, and grows with the cycles', () => {
    for (const age of [18, 25, 33, 42, 50]) {
      near(liveBirthWithinCycles(age, 12), tryingResults(age).within12.liveBirth, 1e-9, `age ${age}`);
    }
    near(liveBirthWithinCycles(30, 1), perCycleLiveBirth(30), 1e-9);
    let last = 0;
    for (let n = 1; n <= 60; n++) {
      const v = liveBirthWithinCycles(30, n);
      assert.ok(v > last && v < 100, `cycle ${n}`);
      last = v;
    }
  });

  it('is lower for older ages at the same number of cycles', () => {
    for (const n of [1, 6, 12, 24]) {
      assert.ok(liveBirthWithinCycles(25, n) > liveBirthWithinCycles(40, n));
      assert.ok(liveBirthWithinCycles(40, n) > liveBirthWithinCycles(48, n));
    }
  });

  it('rejects ages outside the model and cycles that are not whole numbers of at least 1', () => {
    assert.throws(() => liveBirthWithinCycles(17, 12), RangeError);
    assert.throws(() => liveBirthWithinCycles(30, 0), RangeError);
    assert.throws(() => liveBirthWithinCycles(30, 2.5), RangeError);
  });
});

describe('live birth within cycles using an own fertility rate', () => {
  it('an own rate equal to the standard gives the standard, and a higher own rate gives more', () => {
    near(liveBirthWithinCycles(30, 12, perCyclePregnancy(30)), liveBirthWithinCycles(30, 12), 1e-9);
    assert.ok(liveBirthWithinCycles(30, 12, 25) > liveBirthWithinCycles(30, 12));
    assert.ok(liveBirthWithinCycles(30, 12, 5) < liveBirthWithinCycles(30, 12));
  });

  it('matches the own-rate results: 5 conceptions in 17 cycles at 33 gives 98.9% within 17 cycles', () => {
    const own = (5 / 17) * 100;
    near(liveBirthWithinCycles(33, 17, own), cumulativeChance(tryingResults(33, { ownPerCyclePregnancyPct: own }).perCycleLiveBirth, 17), 1e-9);
    near(liveBirthWithinCycles(33, 17, own), 98.93, 0.01);
    near(liveBirthWithinCycles(33, 17), 79.56, 0.01);
  });
});

describe('which starting ages are listed', () => {
  it('opens with her age, then 2 years and 5 years from now, and not the years in between', () => {
    assert.deepEqual(startingAges(25, false), [25, 27, 30]);
    assert.deepEqual(startingAges(18, false), [18, 20, 23]);
    assert.deepEqual(startingAges(45, false), [45, 47, 50]);
  });

  it('leaves out a year that would pass 50', () => {
    assert.deepEqual(startingAges(46, false), [46, 48]);
    assert.deepEqual(startingAges(48, false), [48, 50]);
    assert.deepEqual(startingAges(49, false), [49]);
    assert.deepEqual(startingAges(50, false), [50]);
  });

  it('expands to every age from 18 to 50, including her own', () => {
    for (const age of [18, 25, 50]) {
      const all = startingAges(age, true);
      assert.equal(all.length, 33);
      assert.equal(all[0], 18);
      assert.equal(all[all.length - 1], 50);
      assert.ok(all.includes(age));
    }
  });

  it('adds the age compared with, in order, when it is not already listed', () => {
    // The usual comparison, 5 years on, is already listed.
    assert.deepEqual(startingAges(33, false, 38), [33, 35, 38]);
    // A later age goes below the others, an earlier age above them, and one in between sits in order.
    assert.deepEqual(startingAges(33, false, 42), [33, 35, 38, 42]);
    assert.deepEqual(startingAges(33, false, 30), [30, 33, 35, 38]);
    assert.deepEqual(startingAges(33, false, 36), [33, 35, 36, 38]);
    // The same age, or one already listed, adds nothing.
    assert.deepEqual(startingAges(33, false, 33), startingAges(33, false));
    assert.deepEqual(startingAges(33, false, 35), startingAges(33, false));
    // Near 50 the usual comparison (50) is below the others.
    assert.deepEqual(startingAges(47, false, 50), [47, 49, 50]);
    assert.deepEqual(startingAges(33, true, 42), startingAges(33, true));
    assert.throws(() => startingAges(33, false, 51), RangeError);
  });

  it('rejects an age outside the model', () => {
    assert.throws(() => startingAges(17, false), RangeError);
    assert.throws(() => startingAges(51, true), RangeError);
  });
});
