import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FATHER_MAX, FATHER_MIN, groupMotherAges, motherAgeDistribution, suggestedMotherAge } from '../src/model/parents.ts';

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

describe('the age suggested for her', () => {
  it('is 37 for a father of 45, the most common mother age for fathers of that age', () => {
    assert.equal(suggestedMotherAge(45), 37);
  });

  it('is the age with the largest share among first births to fathers of exactly that age', () => {
    for (const father of [18, 25, 30, 35, 40, 45, 50, 60]) {
      const { shares } = motherAgeDistribution(father, 0);
      const top = Math.max(...shares.map((s) => s.percent));
      const winners = shares.filter((s) => s.percent === top).map((s) => Math.min(50, Math.max(18, s.motherAge)));
      assert.ok(winners.includes(suggestedMotherAge(father)), `father ${father}`);
    }
  });

  it('is always an age she can be chosen at, 18 to 50, for every father age', () => {
    for (let father = FATHER_MIN; father <= FATHER_MAX; father++) {
      const her = suggestedMotherAge(father);
      assert.ok(Number.isInteger(her) && her >= 18 && her <= 50, `father ${father} gave ${her}`);
    }
  });

  it('rises with his age at first and is never "17 or under"', () => {
    assert.ok(suggestedMotherAge(30) > suggestedMotherAge(20));
    assert.ok(suggestedMotherAge(45) > suggestedMotherAge(30));
    assert.equal(suggestedMotherAge(18), 18, 'the "17 or under" group becomes 18');
  });

  it('rejects a father age outside the table', () => {
    assert.throws(() => suggestedMotherAge(17), RangeError);
    assert.throws(() => suggestedMotherAge(87), RangeError);
  });
});

describe("mothers' ages in five-year groups", () => {
  const dist = motherAgeDistribution(45, 2);
  const groups = groupMotherAges(dist.shares);

  it('are under 20, then 20 to 24 up to 45 to 49, then 50 or over', () => {
    assert.deepEqual(groups.map((g) => g.label), [
      'Under 20', '20 to 24', '25 to 29', '30 to 34', '35 to 39', '40 to 44', '45 to 49', '50 or over',
    ]);
  });

  it('add up to the same births and the same shares as the single years', () => {
    const births = dist.shares.reduce((n, s) => n + s.births, 0);
    assert.equal(groups.reduce((n, g) => n + g.births, 0), births);
    near(groups.reduce((n, g) => n + g.percent, 0), dist.shares.reduce((n, s) => n + s.percent, 0), 1e-9);
    near(groups.reduce((n, g) => n + g.percent, 0), 100, 1e-9);
  });

  it('put every single year in the right group', () => {
    const only = (age: number) => groupMotherAges([{ motherAge: age, births: 1, percent: 1 }]).find((g) => g.births === 1)!.label;
    assert.equal(only(17), 'Under 20');
    assert.equal(only(18), 'Under 20');
    assert.equal(only(19), 'Under 20');
    assert.equal(only(20), '20 to 24');
    assert.equal(only(24), '20 to 24');
    assert.equal(only(25), '25 to 29');
    assert.equal(only(37), '35 to 39');
    assert.equal(only(49), '45 to 49');
    assert.equal(only(50), '50 or over');
  });

  it('each group covers five ages so her own age falls in exactly one', () => {
    for (let her = 18; her <= 50; her++) {
      assert.equal(groups.filter((g) => g.fromAge <= her && her <= g.toAge).length, 1, `age ${her}`);
    }
  });

  it('the most common group holds the most common age', () => {
    const topAge = dist.shares.reduce((a, b) => (b.percent > a.percent ? b : a)).motherAge;
    const topGroup = groups.reduce((a, b) => (b.percent > a.percent ? b : a));
    assert.ok(topGroup.fromAge <= topAge && topAge <= topGroup.toAge);
  });
});
