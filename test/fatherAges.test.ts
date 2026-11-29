import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NCHS_FIRST_BIRTHS_2025 as D } from '../src/data/nchsFirstBirths.generated.ts';
import {
  ALL_FIRST_BIRTHS,
  KNOWN_FATHER_BIRTHS,
  births,
  fatherAgeDistribution,
  fatherAgeFigures,
  firstBirthShares,
  firstBirthSharesFromHer,
  groupFatherAges,
  mostCommonFatherAge,
  mostCommonMotherAge,
  overallFatherAges,
  overallMotherAges,
} from '../src/model/parents.ts';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const col = (m: number) => D.motherAges.indexOf(m);
const columnKnown = (m: number) => sum(D.counts.map((row) => row[col(m)]));

describe("ages of fathers for a mother's age group", () => {
  it('covers 17 or under to 86 and adds up to 100%', () => {
    const d = fatherAgeDistribution(37, 2);
    assert.equal(d.shares.length, 70);
    assert.equal(d.shares[0].fatherAge, 17);
    assert.equal(d.shares[d.shares.length - 1].fatherAge, 86);
    near(sum(d.shares.map((s) => s.percent)), 100);
    assert.equal(sum(d.shares.map((s) => s.births)), d.total);
  });

  it('for mothers aged exactly 37 the total is the births to mothers of that age with a recorded father', () => {
    const d = fatherAgeDistribution(37, 0);
    assert.equal(d.fromAge, 37);
    assert.equal(d.toAge, 37);
    assert.equal(d.total, columnKnown(37));
    assert.equal(d.shares.find((s) => s.fatherAge === 45)?.births, births(45, 37));
  });

  it('for her age group (plus or minus two years) sums the five mother ages', () => {
    const d = fatherAgeDistribution(37, 2);
    assert.equal(d.fromAge, 35);
    assert.equal(d.toAge, 39);
    assert.equal(d.total, sum([35, 36, 37, 38, 39].map(columnKnown)));
  });

  it('clips the range at the edges of the table', () => {
    assert.equal(fatherAgeDistribution(18, 2).fromAge, 18);
    assert.equal(fatherAgeDistribution(50, 2).toAge, 50);
  });

  it('rejects an age outside the table', () => {
    assert.throws(() => fatherAgeDistribution(17), RangeError);
    assert.throws(() => fatherAgeDistribution(51), RangeError);
    assert.throws(() => fatherAgeDistribution(37, -1), RangeError);
  });
});

describe("fathers' ages in five-year groups", () => {
  const dist = fatherAgeDistribution(37, 2);
  const groups = groupFatherAges(dist.shares);

  it('are under 20, then 20 to 24 up to 80 to 84, then 85 or over', () => {
    assert.equal(groups.length, 15);
    assert.equal(groups[0].label, 'Under 20');
    assert.equal(groups[1].label, '20 to 24');
    assert.equal(groups[13].label, '80 to 84');
    assert.equal(groups[14].label, '85 or over');
  });

  it('add up to the same births and shares as the single years', () => {
    assert.equal(sum(groups.map((g) => g.births)), dist.total);
    near(sum(groups.map((g) => g.percent)), 100);
  });

  it("put every father's age in exactly one group, 17 to 86", () => {
    for (let age = 17; age <= 86; age++) {
      assert.equal(groups.filter((g) => g.fromAge <= age && age <= g.toAge).length, 1, `age ${age}`);
    }
  });
});

describe('first-birth shares from her side', () => {
  const r = firstBirthSharesFromHer(37);

  it('gives the share of all first births (father age recorded or not) to mothers of her age and to that age or older', () => {
    const exact = columnKnown(37) + D.unrecordedFather.byMotherAge[col(37)];
    assert.equal(r.motherAgeBirths, exact);
    near(r.motherAgeShare, (100 * exact) / ALL_FIRST_BIRTHS);
    const older = D.motherAges.filter((a) => a >= 37).reduce((n, a) => n + columnKnown(a) + D.unrecordedFather.byMotherAge[col(a)], 0);
    near(r.motherAgeOrOlderShare, (100 * older) / ALL_FIRST_BIRTHS);
    assert.ok(r.motherAgeOrOlderShare > r.motherAgeShare);
    // Everyone except the mothers aged 17 or under (about 2%) is 18 or older.
    const under18 = columnKnown(17) + D.unrecordedFather.byMotherAge[col(17)];
    near(firstBirthSharesFromHer(18).motherAgeOrOlderShare, 100 - (100 * under18) / ALL_FIRST_BIRTHS);
  });

  it('counts the births with a recorded father age separately, as the base for the most common father age', () => {
    assert.equal(r.motherAgeKnownFatherBirths, columnKnown(37));
    assert.ok(r.motherAgeKnownFatherBirths < r.motherAgeBirths);
  });

  it('finds the most common father age for mothers aged 37: 37, 3,970 of 28,276', () => {
    const column = D.counts.map((row) => row[col(37)]);
    const top = Math.max(...column);
    assert.equal(r.commonFather?.births, top);
    assert.equal(r.commonFather?.age, 37);
    assert.equal(r.commonFather?.births, 3970);
    assert.equal(r.motherAgeKnownFatherBirths, 28276);
    assert.equal(D.counts[D.fatherAges.indexOf(r.commonFather!.age)][col(37)], top);
    near(r.commonFather!.percent, (100 * top) / columnKnown(37));
  });

  it('is the counterpart of the father figures: the same kind of share for mothers as for fathers', () => {
    const fathers = firstBirthShares(45, 37);
    // Fathers: the share aged 45 or older, out of fathers with a recorded age. Mothers: out of all first births.
    assert.ok(fathers.fatherAgeOrOlderShare > 0 && r.motherAgeOrOlderShare > 0);
    assert.equal(births(45, 37), fathers.motherAgeWithFatherAtAge.births);
  });

  it('rejects ages outside the table', () => {
    assert.throws(() => firstBirthSharesFromHer(17), RangeError);
    assert.throws(() => firstBirthSharesFromHer(51), RangeError);
    assert.throws(() => firstBirthSharesFromHer(30.5), RangeError);
  });
});

describe('all ages: the whole of the male and the female data', () => {
  it('the fathers of all first births with a recorded father age add up to 100%', () => {
    const d = overallFatherAges();
    assert.equal(d.total, KNOWN_FATHER_BIRTHS);
    assert.equal(d.shares.length, 70);
    assert.equal(sum(d.shares.map((s) => s.births)), d.total);
    near(sum(d.shares.map((s) => s.percent)), 100);
    assert.equal(d.shares.find((s) => s.fatherAge === 45)?.births, 6777);
  });

  it('the mothers of all first births, father age recorded or not, add up to 100%', () => {
    const d = overallMotherAges();
    assert.equal(d.total, ALL_FIRST_BIRTHS);
    assert.equal(d.shares.length, 34);
    assert.equal(sum(d.shares.map((s) => s.births)), ALL_FIRST_BIRTHS);
    near(sum(d.shares.map((s) => s.percent)), 100);
    const at37 = d.shares.find((s) => s.motherAge === 37)!;
    assert.equal(at37.births, firstBirthSharesFromHer(37).motherAgeBirths);
  });

  it('finds the age at which most first births happen, for fathers and for mothers', () => {
    const f = mostCommonFatherAge();
    const rows = D.counts.map(sum);
    assert.equal(f.births, Math.max(...rows));
    assert.equal(D.fatherAges[rows.indexOf(f.births)], f.age);
    near(f.percent, (100 * f.births) / KNOWN_FATHER_BIRTHS);
    assert.equal(f.total, KNOWN_FATHER_BIRTHS);
    const m = mostCommonMotherAge();
    const cols = D.motherAges.map((_, c) => columnKnown(D.motherAges[c]) + D.unrecordedFather.byMotherAge[c]);
    assert.equal(m.births, Math.max(...cols));
    assert.equal(D.motherAges[cols.indexOf(m.births)], m.age);
    near(m.percent, (100 * m.births) / ALL_FIRST_BIRTHS);
    // Most first births are in the late twenties to early thirties, and mothers are younger than fathers.
    assert.ok(m.age >= 24 && m.age <= 33, `mothers ${m.age}`);
    assert.ok(f.age >= 25 && f.age <= 35, `fathers ${f.age}`);
    assert.ok(m.age <= f.age);
  });

  it("gives the father's figures on their own, as the full table does for a pair of ages", () => {
    const f = fatherAgeFigures(45);
    const pair = firstBirthShares(45, 37);
    assert.equal(f.fatherAgeBirths, 6777);
    near(f.fatherAgeShare, pair.fatherAgeShare);
    near(f.fatherAgeOrOlderShare, pair.fatherAgeOrOlderShare);
    assert.deepEqual(f.commonMother, pair.commonMother);
    assert.equal(fatherAgeFigures(83).commonMother, null);
    assert.throws(() => fatherAgeFigures(17), RangeError);
    assert.throws(() => fatherAgeFigures(87), RangeError);
  });
});
