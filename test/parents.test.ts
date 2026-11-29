import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NCHS_FIRST_BIRTHS_2025 as D } from '../src/data/nchsFirstBirths.generated.ts';
import { ALL_FIRST_BIRTHS, KNOWN_FATHER_BIRTHS, births, firstBirthShares, motherAgeDistribution } from '../src/model/parents.ts';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('NCHS 2025 first births table', () => {
  it('has the expected shape', () => {
    assert.equal(D.fatherAges.length, 70);
    assert.equal(D.motherAges.length, 34);
    assert.equal(D.counts.length, 70);
    assert.ok(D.counts.every((row) => row.length === 34));
  });

  it('every row sums to the total stated in the source file', () => {
    D.counts.forEach((row, i) => assert.equal(sum(row), D.statedRowTotals[i], `father age ${D.fatherAges[i]}`));
  });

  it('matches the totals read from the sheet and the CSV', () => {
    assert.equal(KNOWN_FATHER_BIRTHS, 1_297_323);
    assert.equal(D.unrecordedFather.total, 132_378);
    assert.equal(sum(D.unrecordedFather.byMotherAge), 132_378);
    assert.equal(ALL_FIRST_BIRTHS, 1_429_701);
  });

  it('matches spot values from the source file', () => {
    assert.equal(births(30, 30), 15174);
    assert.equal(births(30, 29), 13870);
    assert.equal(births(40, 36), 2150);
    assert.equal(births(40, 37), 2120);
    assert.equal(births(18, 18), 4349);
  });
});

describe('first-birth shares', () => {
  it('gives shares of first births, not rates', () => {
    const r = firstBirthShares(30, 30);
    assert.ok(Math.abs(r.fatherAgeShare - (100 * 77426) / KNOWN_FATHER_BIRTHS) < 1e-9);
    assert.ok(r.fatherAgeOrOlderShare > r.fatherAgeShare);
    assert.ok(r.fatherAgeOrOlderShare < 100);
  });

  it('the share of first-time fathers aged 40 or older matches an independent sum of the table', () => {
    const olderRows = D.counts.filter((_, i) => D.fatherAges[i] >= 40);
    const expected = (100 * sum(olderRows.map(sum))) / KNOWN_FATHER_BIRTHS;
    const r = firstBirthShares(40, 35);
    assert.ok(Math.abs(r.fatherAgeOrOlderShare - expected) < 1e-9);
    assert.ok(r.fatherAgeOrOlderShare > 5 && r.fatherAgeOrOlderShare < 12);
    // Older ages are rarer: the share of first-time fathers aged 50 or older is smaller than 40 or older.
    assert.ok(firstBirthShares(50, 35).fatherAgeOrOlderShare < r.fatherAgeOrOlderShare);
    // And at the youngest age, everyone with a recorded age is that age or older.
    assert.ok(Math.abs(firstBirthShares(18, 20).fatherAgeOrOlderShare - (100 * (KNOWN_FATHER_BIRTHS - sum(D.counts[0]))) / KNOWN_FATHER_BIRTHS) < 1e-9);
  });

  it('computes the share of mothers of an exact age with a father of the chosen age', () => {
    const r = firstBirthShares(30, 30);
    const col = sum(D.counts.map((row) => row[D.motherAges.indexOf(30)]));
    assert.ok(Math.abs(r.motherAgeWithFatherAtAge.percent - (100 * 15174) / col) < 1e-9);
    assert.equal(r.motherAgeWithFatherAtAge.births, 15174);
  });

  it('uses a five-year range around her age for the "that age or older" share', () => {
    const r = firstBirthShares(40, 35);
    assert.equal(r.motherRangeWithFatherAtLeast.fromAge, 33);
    assert.equal(r.motherRangeWithFatherAtLeast.toAge, 37);
    assert.ok(r.motherRangeWithFatherAtLeast.percent > 0 && r.motherRangeWithFatherAtLeast.percent < 100);
    // A younger man should be at least as common as an older one in the same range.
    assert.ok(firstBirthShares(30, 35).motherRangeWithFatherAtLeast.percent >= r.motherRangeWithFatherAtLeast.percent);
  });

  it('clips the range at the edges of the table', () => {
    assert.equal(firstBirthShares(30, 18).motherRangeWithFatherAtLeast.fromAge, 18);
    assert.equal(firstBirthShares(30, 50).motherRangeWithFatherAtLeast.toAge, 50);
  });

  it('reports the most common mother age with its percentage of that father age', () => {
    assert.equal(firstBirthShares(30, 30).commonMother?.age, 30);
    assert.equal(firstBirthShares(40, 35).commonMother?.age, 36);
    // Men aged 45: the most common mother age is 37, 544 of 6,777 first births.
    const r = firstBirthShares(45, 37);
    assert.equal(r.commonMother?.age, 37);
    assert.equal(r.commonMother?.births, 544);
    assert.equal(r.fatherAgeBirths, 6777);
    assert.ok(Math.abs((r.commonMother?.percent ?? 0) - (100 * 544) / 6777) < 1e-9);
  });

  it('gives the share of fathers of a chosen age (and of that age or older) whose baby was with a mother in her five-year range', () => {
    const r = firstBirthShares(45, 37);
    assert.equal(r.fatherAgeWithMotherInRange.fromAge, 35);
    assert.equal(r.fatherAgeWithMotherInRange.toAge, 39);
    // Row for fathers aged 45, mother columns 35 to 39: 466 + 531 + 544 + 500 + 489 = 2,530 of 6,777.
    assert.equal(r.fatherAgeWithMotherInRange.births, 2530);
    assert.equal(r.fatherAgeWithMotherInRange.total, 6777);
    assert.ok(Math.abs(r.fatherAgeWithMotherInRange.percent - (100 * 2530) / 6777) < 1e-9);

    // Independent sums for "45 or older".
    const mi = (a: number) => D.motherAges.indexOf(a);
    let inRange = 0;
    let total = 0;
    D.counts.forEach((row, i) => {
      if (D.fatherAges[i] >= 45) {
        total += sum(row);
        for (let m = 35; m <= 39; m++) inRange += row[mi(m)];
      }
    });
    assert.equal(r.fatherAgeOrOlderWithMotherInRange.births, inRange);
    assert.equal(r.fatherAgeOrOlderWithMotherInRange.total, total);
    assert.ok(Math.abs(r.fatherAgeOrOlderWithMotherInRange.percent - (100 * inRange) / total) < 1e-9);

    // The numerator is the same births counted from the mothers' side as the existing "father aged 45 or older" figure.
    assert.equal(r.fatherAgeOrOlderWithMotherInRange.births, r.motherRangeWithFatherAtLeast.births);
  });

  it('has no common mother age where no births were recorded', () => {
    assert.equal(firstBirthShares(83, 35).fatherAgeBirths, 0);
    assert.equal(firstBirthShares(83, 35).commonMother, null);
  });

  it('rejects ages outside the table', () => {
    assert.throws(() => firstBirthShares(17, 30), RangeError);
    assert.throws(() => firstBirthShares(87, 30), RangeError);
    assert.throws(() => firstBirthShares(30, 17), RangeError);
    assert.throws(() => firstBirthShares(30, 51), RangeError);
    assert.throws(() => firstBirthShares(30.5, 30), RangeError);
  });
});

describe('ages of mothers for a father age group', () => {
  it('covers 17 or under, 18 to 49 and 50 or over, and adds up to 100%', () => {
    const d = motherAgeDistribution(45, 2);
    assert.equal(d.shares.length, 34);
    assert.equal(d.shares[0].motherAge, 17);
    assert.equal(d.shares[1].motherAge, 18);
    assert.equal(d.shares[d.shares.length - 1].motherAge, 50);
    assert.ok(Math.abs(d.shares.reduce((a, s) => a + s.percent, 0) - 100) < 1e-9);
    assert.equal(d.shares.reduce((a, s) => a + s.births, 0), d.total);
  });

  it('for fathers aged exactly 45, mothers aged 37 are the most common at 544 of 6,777', () => {
    const d = motherAgeDistribution(45, 0);
    assert.equal(d.fromAge, 45);
    assert.equal(d.toAge, 45);
    assert.equal(d.total, 6777);
    const best = d.shares.reduce((a, b) => (b.births > a.births ? b : a));
    assert.equal(best.motherAge, 37);
    assert.equal(best.births, 544);
    assert.ok(Math.abs(best.percent - (100 * 544) / 6777) < 1e-9);
  });

  it('the age group is the father age plus or minus the half width, summed from the table', () => {
    const d = motherAgeDistribution(45, 2);
    assert.equal(d.fromAge, 43);
    assert.equal(d.toAge, 47);
    let expectedTotal = 0;
    let expectedAt37 = 0;
    D.fatherAges.forEach((age, row) => {
      if (age >= 43 && age <= 47) {
        expectedTotal += sum(D.counts[row]);
        expectedAt37 += D.counts[row][D.motherAges.indexOf(37)];
      }
    });
    assert.equal(d.total, expectedTotal);
    assert.equal(d.shares.find((s) => s.motherAge === 37)?.births, expectedAt37);
  });

  it('clips the group at the ends of the table and handles an age with no births', () => {
    assert.equal(motherAgeDistribution(18, 2).fromAge, 18);
    assert.equal(motherAgeDistribution(86, 2).toAge, 86);
    const none = motherAgeDistribution(83, 0);
    assert.equal(none.total, 0);
    assert.ok(none.shares.every((s) => s.percent === 0));
  });

  it('rejects ages and widths outside the table', () => {
    assert.throws(() => motherAgeDistribution(17), RangeError);
    assert.throws(() => motherAgeDistribution(87), RangeError);
    assert.throws(() => motherAgeDistribution(40.5), RangeError);
    assert.throws(() => motherAgeDistribution(40, -1), RangeError);
    assert.throws(() => motherAgeDistribution(40, 11), RangeError);
  });
});
