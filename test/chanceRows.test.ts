import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { tryingResults } from '../src/model/odds.ts';
import { eachCycleRows, stageRows } from '../src/ui/chanceRows.ts';

const standard33 = tryingResults(33);
const standard38 = tryingResults(38);
const own33 = tryingResults(33, { ownPerCyclePregnancyPct: 30 });

describe('the lines of "Each cycle"', () => {
  it('has the four lines asked for, in order, with one point for each column', () => {
    const rows = eachCycleRows([own33, standard33, standard38]);
    assert.deepEqual(rows.map((r) => r.label), [
      'Chance of a positive test each cycle',
      'Chance a 4-week positive pregnancy test leads to a live birth',
      'Chance of a live birth each cycle',
      'Live birth within 12 cycles',
    ]);
    for (const r of rows) assert.equal(r.points.length, 3, r.label);
  });

  it('takes its figures from the model, column by column: your figure, then the standard for each age', () => {
    const [positive, leads, birth, within12] = eachCycleRows([own33, standard33, standard38]);
    assert.deepEqual(positive.points.map((p) => p.chance), [own33.perCyclePregnancy, standard33.perCyclePregnancy, standard38.perCyclePregnancy]);
    assert.equal(positive.points[0].chance, 30);
    assert.deepEqual(leads.points.map((p) => p.chance), [own33, standard33, standard38].map((r) => r.milestones[0].chance));
    assert.deepEqual(birth.points.map((p) => p.chance), [own33, standard33, standard38].map((r) => r.perCycleLiveBirth));
    assert.deepEqual(within12.points.map((p) => p.chance), [own33, standard33, standard38].map((r) => r.within12.liveBirth));
  });

  it('marks your own figure as an assumption and the standard as derived or published, as the table did', () => {
    const [positive, , birth] = eachCycleRows([own33, standard33]);
    assert.equal(positive.points[0].status, 'assumption');
    assert.equal(positive.points[1].status, standard33.perCycleStatus);
    assert.equal(birth.points[0].status, 'assumption');
    assert.equal(birth.points[1].status, standard33.liveBirthStatus);
  });

  it('shows a chance within a number of cycles as a whole number, and the others to one decimal place', () => {
    const rows = eachCycleRows([standard33], 17);
    const digits = Object.fromEntries(rows.map((r) => [r.key, r.points[0].digits]));
    assert.deepEqual(digits, { positive: undefined, leadsToBirth: undefined, birth: undefined, within12: 0, withinN: 0 });
  });

  it('adds a line for the cycles entered, unless that is 12, and never one for none', () => {
    assert.equal(eachCycleRows([standard33]).length, 4);
    assert.equal(eachCycleRows([standard33], 12).length, 4);
    const rows = eachCycleRows([own33, standard33], 17);
    assert.equal(rows.length, 5);
    assert.equal(rows[4].label, 'Live birth within 17 cycles');
    assert.equal(eachCycleRows([standard33], 1).at(-1)?.label, 'Live birth within 1 cycle');
  });

  it('gives your figure a better chance of a live birth within 17 cycles than the standard, at 30% against 11.2%', () => {
    const [mine, usual] = eachCycleRows([own33, standard33], 17)[4].points;
    assert.ok(mine.chance > usual.chance);
  });

  it('has a single point for each line when there is a single column', () => {
    for (const r of eachCycleRows([standard33], 17)) assert.equal(r.points.length, 1);
  });
});

describe('the lines of the live birth stages', () => {
  it('have a point for now and one for the other age on every stage', () => {
    const rows = stageRows(standard33.milestones, standard38.milestones);
    assert.equal(rows.length, standard33.milestones.length);
    assert.equal(rows[0].key, standard33.milestones[0].milestone.id);
    assert.deepEqual(rows[1].points.map((p) => p.chance), [standard33.milestones[1].chance, standard38.milestones[1].chance]);
  });
});
