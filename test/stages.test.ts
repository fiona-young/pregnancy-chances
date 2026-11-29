import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { tryingResults } from '../src/model/odds.ts';
import { LIVE_BIRTH_AFTER_TEST_LABEL, eachCycleRows, stageName, stageRows } from '../src/ui/chanceRows.ts';

describe('the first stage of a live birth: a positive test at 4 weeks', () => {
  it('is the first of the stages, as the chance a 4-week positive test leads to a live birth', () => {
    for (const age of [18, 33, 50]) {
      const r = tryingResults(age);
      assert.equal(r.milestones[0].milestone.id, 'positive4w');
      assert.equal(stageName(r.milestones[0]), 'Chance a 4-week positive pregnancy test leads to a live birth');
      const rows = stageRows(r.milestones, tryingResults(Math.min(50, age + 5)).milestones);
      assert.equal(rows.length, r.milestones.length, 'every stage is listed, with the test first');
      assert.equal(rows[0].label, LIVE_BIRTH_AFTER_TEST_LABEL);
      assert.equal(rows[1].label, 'Reaching 5 weeks');
    }
  });

  it('is named plainly as a live birth chance, never just "Positive pregnancy test"', () => {
    const rows = stageRows(tryingResults(33).milestones, tryingResults(38).milestones);
    assert.ok(rows.every((r) => r.label !== 'Positive pregnancy test'));
    assert.match(rows[0].label, /live birth/);
  });

  it('keeps the name of every other stage', () => {
    for (const m of tryingResults(33).milestones.slice(1)) assert.equal(stageName(m), m.milestone.label);
  });

  it('shows the same figure here as in "Each cycle", under the same name', () => {
    const r = tryingResults(33);
    const inEachCycle = eachCycleRows([r])[1];
    assert.equal(inEachCycle.label, LIVE_BIRTH_AFTER_TEST_LABEL);
    assert.equal(inEachCycle.points[0].chance, r.milestones[0].chance);
    assert.equal(stageRows(r.milestones, r.milestones)[0].points[0].chance, r.milestones[0].chance);
    assert.ok(r.milestones[0].chance > 0 && r.milestones[0].chance < 100);
  });
});
