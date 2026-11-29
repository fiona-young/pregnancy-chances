import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { answer, rewindTo, revise, start, wasAnswered } from '../src/flow/machine.ts';
import type { Answer, FlowState } from '../src/flow/machine.ts';
import { MAN_AGES, WOMAN_AGES, trail } from '../src/flow/trail.ts';
import type { TrailControl } from '../src/flow/trail.ts';

function walk(answers: Answer[]): FlowState {
  let state = start();
  for (const a of answers) {
    const r = answer(state, a);
    assert.ok(r.ok, `step ${a.step} rejected: ${r.ok ? '' : r.error}`);
    state = r.state;
  }
  return state;
}

const pregnantWoman: Answer[] = [
  { step: 'mode', mode: 'you' },
  { step: 'sex', sex: 'female' },
  { step: 'age', age: 33 },
  { step: 'pregnant', pregnant: true },
  { step: 'gestation', weeks: 9, days: 2 },
  { step: 'tests', tests: ['heartbeat6w'] },
];

const triedNowWoman: Answer[] = [
  { step: 'mode', mode: 'you' },
  { step: 'sex', sex: 'female' },
  { step: 'age', age: 30 },
  { step: 'pregnant', pregnant: false },
];

const theoreticalWoman: Answer[] = [
  { step: 'mode', mode: 'theoretical' },
  { step: 'sex', sex: 'female' },
  { step: 'age', age: 25 },
];

const singleMan: Answer[] = [
  { step: 'mode', mode: 'you' },
  { step: 'sex', sex: 'male' },
  { step: 'age', age: 40 },
  { step: 'hasPartner', hasPartner: false },
  { step: 'birthShares', femaleAge: 35 },
];

const single = (state: FlowState) => state.history.map((s) => s.step);
const control = (state: FlowState, step: string, index = 0): TrailControl => {
  const row = trail(state).find((r) => r.step === step);
  assert.ok(row, `no trail row for ${step}`);
  return row.controls[index];
};

describe('the trail of choices', () => {
  it('is empty at the start and lists each answered question in order', () => {
    assert.deepEqual(trail(start()), []);
    assert.deepEqual(
      trail(walk(pregnantWoman)).map((r) => r.step),
      ['mode', 'sex', 'age', 'pregnant', 'gestation', 'tests'],
    );
    assert.deepEqual(
      trail(walk(triedNowWoman)).map((r) => r.step),
      ['mode', 'sex', 'age', 'pregnant'],
    );
  });

  it('does not list the question being asked now', () => {
    const atAge = walk(pregnantWoman.slice(0, 2));
    assert.equal(atAge.step, 'age');
    assert.deepEqual(trail(atAge).map((r) => r.step), ['mode', 'sex']);
  });

  it('a theoretical woman has no pregnant row, because that is assumed', () => {
    assert.deepEqual(
      trail(walk(theoreticalWoman)).map((r) => r.step),
      ['mode', 'sex', 'age'],
    );
  });

  it('shows the answers given: toggles for two choices, dropdowns for ages and numbers', () => {
    const state = walk(pregnantWoman);
    const mode = control(state, 'mode');
    assert.ok(mode.kind === 'toggle' && mode.value === 'you');
    const age = control(state, 'age');
    assert.ok(age.kind === 'dropdown' && age.value === 33);
    assert.deepEqual(age.kind === 'dropdown' && age.options, WOMAN_AGES);
    const weeks = control(state, 'gestation', 0);
    const days = control(state, 'gestation', 1);
    assert.ok(weeks.kind === 'dropdown' && weeks.value === 9);
    assert.ok(days.kind === 'dropdown' && days.value === 2);
    const tests = control(state, 'tests');
    assert.ok(tests.kind === 'text' && /heartbeat/i.test(tests.value));
  });

  it('a man gets the longer age list', () => {
    const state = walk([{ step: 'mode', mode: 'you' }, { step: 'sex', sex: 'male' }, { step: 'age', age: 60 }]);
    const age = control(state, 'age');
    assert.deepEqual(age.kind === 'dropdown' && age.options, MAN_AGES);
  });

  it('"currently single" reads Yes when there is no partner and No when there is one', () => {
    const base: Answer[] = [{ step: 'mode', mode: 'you' }, { step: 'sex', sex: 'male' }, { step: 'age', age: 40 }];
    const noPartner = walk([...base, { step: 'hasPartner', hasPartner: false }]);
    const hasPartner = walk([...base, { step: 'hasPartner', hasPartner: true }]);
    assert.equal(control(noPartner, 'hasPartner').kind === 'toggle' && (control(noPartner, 'hasPartner') as { value: string }).value, 'yes');
    assert.equal((control(hasPartner, 'hasPartner') as { value: string }).value, 'no');
    // Choosing Yes (single) applies hasPartner: false, and No applies hasPartner: true.
    const toggle = control(noPartner, 'hasPartner');
    assert.ok(toggle.kind === 'toggle');
    assert.deepEqual(toggle.apply('yes'), { step: 'hasPartner', hasPartner: false });
    assert.deepEqual(toggle.apply('no'), { step: 'hasPartner', hasPartner: true });
  });

  it('a man with no partner has one "Her age" row, chosen on the birth records, and no "ages when starting to conceive" row', () => {
    const state = walk(singleMan);
    const steps = trail(state).map((r) => r.step);
    assert.deepEqual(steps, ['mode', 'sex', 'age', 'hasPartner', 'birthShares']);
    const her = control(state, 'birthShares');
    assert.ok(her.kind === 'dropdown' && her.value === 35 && her.label === 'Her age');
    assert.deepEqual(her.kind === 'dropdown' && her.options, WOMAN_AGES);
    assert.deepEqual(her.kind === 'dropdown' && her.apply(40), { step: 'birthShares', femaleAge: 40 });
    assert.ok(!trail(state).some((r) => /starting to conceive/i.test(r.title)));
  });

  it('the birth records are not a row while they are the screen being shown', () => {
    const atRecords = walk(singleMan.slice(0, 4));
    assert.equal(atRecords.step, 'birthShares');
    assert.deepEqual(trail(atRecords).map((r) => r.step), ['mode', 'sex', 'age', 'hasPartner']);
  });

  it('has no "when to start trying" row: the age to compare with is chosen on the results page, not in the trail', () => {
    for (const route of [triedNowWoman, theoreticalWoman]) {
      assert.ok(!trail(walk(route)).some((r) => r.title.toLowerCase().includes('when')));
    }
  });
});

describe('going back to an answered question', () => {
  it('rewinds to it and keeps every later answer as a draft', () => {
    const state = walk(pregnantWoman);
    const atAge = rewindTo(state, 'age');
    assert.equal(atAge.step, 'age');
    assert.deepEqual(single(atAge), ['mode', 'sex']);
    assert.deepEqual(atAge.drafts.gestation, { step: 'gestation', weeks: 9, days: 2 });
  });

  it('leaves the state alone for a question that was not answered', () => {
    const state = walk(pregnantWoman.slice(0, 3));
    assert.equal(wasAnswered(state, 'tests'), false);
    assert.equal(rewindTo(state, 'tests'), state);
  });
});

describe('changing an earlier choice', () => {
  it('a new age carries on through the remembered answers to the same results', () => {
    const state = walk(triedNowWoman);
    assert.equal(state.step, 'resultsTrying');
    const r = revise(state, { step: 'age', age: 36 });
    assert.ok(r.ok);
    assert.equal(r.state.step, 'resultsTrying');
    assert.equal(r.state.femaleAge, 36);
    assert.deepEqual(trail(r.state).map((t) => t.step), ['mode', 'sex', 'age', 'pregnant']);
  });

  it('a change that alters the route stops at the question that now needs an answer', () => {
    const state = walk(triedNowWoman);
    // Not pregnant to pregnant: how far along is a new question.
    const r = revise(state, { step: 'pregnant', pregnant: true });
    assert.ok(r.ok);
    assert.equal(r.state.step, 'gestation');
    assert.deepEqual(trail(r.state).map((t) => t.step), ['mode', 'sex', 'age', 'pregnant']);
  });

  it('then replays the answers given the last time on that route', () => {
    const state = walk(pregnantWoman);
    const notPregnant = revise(state, { step: 'pregnant', pregnant: false });
    assert.ok(notPregnant.ok);
    assert.equal(notPregnant.state.step, 'resultsTrying');
    // Flip back: the weeks, days and tests given before are remembered, so it lands on the chances screen again.
    const again = revise(notPregnant.state, { step: 'pregnant', pregnant: true });
    assert.ok(again.ok);
    assert.equal(again.state.step, 'chances');
    assert.equal(again.state.gestationDays, 65);
    assert.deepEqual(again.state.testsDone, ['heartbeat6w']);
  });

  it('female to male lands on the first question the male route needs', () => {
    const state = walk(triedNowWoman);
    const r = revise(state, { step: 'sex', sex: 'male' });
    assert.ok(r.ok);
    // The age of 30 is valid for a man, so it is reused, and "currently single?" is new.
    assert.equal(r.state.step, 'hasPartner');
    assert.equal(r.state.maleAge, 30);
  });

  it('an age that no longer fits stops on the age question', () => {
    const man = walk([{ step: 'mode', mode: 'you' }, { step: 'sex', sex: 'male' }, { step: 'age', age: 70 }, { step: 'hasPartner', hasPartner: false }]);
    const r = revise(man, { step: 'sex', sex: 'female' });
    assert.ok(r.ok);
    assert.equal(r.state.step, 'age');
    assert.deepEqual(r.state.drafts.age, { step: 'age', age: 70 }, 'the old age is remembered but is not offered to a woman');
  });

  it('a shorter pregnancy stops on the tests that cannot have happened yet', () => {
    const state = walk(pregnantWoman);
    const r = revise(state, { step: 'gestation', weeks: 5, days: 0 });
    assert.ok(r.ok);
    assert.equal(r.state.step, 'tests', 'a heartbeat at 6 weeks has not happened at 5 weeks');
  });

  it('a new age for him shows the birth records again, with her age suggested afresh, not skipped', () => {
    const state = walk(singleMan);
    assert.equal(state.step, 'resultsTrying');
    const r = revise(state, { step: 'age', age: 42 });
    assert.ok(r.ok);
    assert.equal(r.state.step, 'birthShares');
    assert.equal(r.state.maleAge, 42);
    assert.equal(r.state.drafts.birthShares, undefined, 'her age was chosen for a father of 40, so it is suggested again');
  });

  it('a new age for her from the panel goes straight to the results for that age', () => {
    const state = walk(singleMan);
    const r = revise(state, { step: 'birthShares', femaleAge: 41 });
    assert.ok(r.ok);
    assert.equal(r.state.step, 'resultsTrying');
    assert.equal(r.state.femaleAge, 41);
    assert.equal(r.state.maleAge, 40);
  });

  it('theoretical to real asks the pregnancy question that theoretical skipped', () => {
    const state = walk(theoreticalWoman);
    const r = revise(state, { step: 'mode', mode: 'you' });
    assert.ok(r.ok);
    assert.equal(r.state.step, 'pregnant');
    assert.equal(r.state.voice, 'you');
  });

  it('real to theoretical drops the pregnancy question and goes straight to the results', () => {
    const state = walk(triedNowWoman);
    const r = revise(state, { step: 'mode', mode: 'theoretical' });
    assert.ok(r.ok);
    assert.equal(r.state.step, 'resultsTrying');
    assert.equal(r.state.pregnant, false);
    assert.equal(r.state.voice, 'subject');
    assert.deepEqual(trail(r.state).map((t) => t.step), ['mode', 'sex', 'age']);
  });

  it('a rejected answer changes nothing', () => {
    const state = walk(pregnantWoman);
    const r = revise(state, { step: 'gestation', weeks: 50, days: 0 });
    assert.equal(r.ok, false);
    assert.ok(state.step === 'chances');
  });

  it('refuses a question that has not been answered', () => {
    const state = walk(pregnantWoman.slice(0, 3));
    assert.equal(revise(state, { step: 'tests', tests: [] }).ok, false);
  });

  it('every row of every route has controls that produce answers the machine accepts', () => {
    for (const route of [pregnantWoman, triedNowWoman, theoreticalWoman]) {
      const state = walk(route);
      for (const row of trail(state)) {
        for (const c of row.controls) {
          if (c.kind === 'toggle') {
            const a = c.apply(c.value);
            assert.equal(a.step, row.step);
            assert.ok(revise(state, a).ok, `${row.step} toggle`);
          } else if (c.kind === 'dropdown') {
            assert.ok(c.options.includes(c.value), `${row.step} value is on its own list`);
            const a = c.apply(c.value);
            assert.equal(a.step, row.step);
            assert.ok(revise(state, a).ok, `${row.step} dropdown`);
          }
        }
      }
    }
  });
});

describe('the choices when exploring the data', () => {
  const explore: Answer[] = [{ step: 'mode', mode: 'explore' }];

  it('has the one row, with Explore among the three choices', () => {
    const state = walk(explore);
    assert.deepEqual(trail(state).map((r) => r.step), ['mode']);
    const mode = control(state, 'mode');
    assert.ok(mode.kind === 'toggle' && mode.value === 'explore');
    assert.deepEqual(mode.kind === 'toggle' && mode.options.map((o) => o.value), ['you', 'theoretical', 'explore']);
    assert.deepEqual(mode.kind === 'toggle' && mode.apply('explore'), { step: 'mode', mode: 'explore' });
  });

  it('changing to "Me" or "Theoretical" asks the questions, and Explore from them goes straight to the explorer', () => {
    const state = walk(explore);
    const you = revise(state, { step: 'mode', mode: 'you' });
    assert.ok(you.ok);
    assert.equal(you.state.step, 'sex');
    const theoretical = revise(state, { step: 'mode', mode: 'theoretical' });
    assert.ok(theoretical.ok);
    assert.equal(theoretical.state.step, 'sex');
    assert.equal(theoretical.state.voice, 'subject');
    const back = revise(walk(triedNowWoman), { step: 'mode', mode: 'explore' });
    assert.ok(back.ok);
    assert.equal(back.state.step, 'explore');
  });
});
