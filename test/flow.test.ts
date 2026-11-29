import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TERMINAL_STEPS, answer, back, rewindTo, start } from '../src/flow/machine.ts';
import type { Answer, FlowState, StepId } from '../src/flow/machine.ts';
import { compareLabel, comparedSeriesLabel, gapText, promptFor } from '../src/flow/wording.ts';

/** Apply answers in order, asserting each one is accepted. Returns the final state and the steps visited. */
function walk(answers: Answer[]): { state: FlowState; steps: StepId[] } {
  let state = start();
  const steps: StepId[] = [state.step];
  for (const a of answers) {
    const r = answer(state, a);
    assert.ok(r.ok, `step ${a.step} rejected: ${r.ok ? '' : r.error}`);
    state = r.state;
    steps.push(state.step);
  }
  return { state, steps };
}

describe('female paths', () => {
  it('pregnant: age, how far along, tests, then the chances screen', () => {
    const { state, steps } = walk([
      { step: 'mode', mode: 'you' },
      { step: 'sex', sex: 'female' },
      { step: 'age', age: 33 },
      { step: 'pregnant', pregnant: true },
      { step: 'gestation', weeks: 9, days: 2 },
      { step: 'tests', tests: ['heartbeat6w'] },
    ]);
    assert.deepEqual(steps, ['mode', 'sex', 'age', 'pregnant', 'gestation', 'tests', 'chances']);
    assert.equal(state.voice, 'you');
    assert.equal(state.femaleAge, 33);
    assert.equal(state.gestationDays, 65);
    assert.deepEqual(state.testsDone, ['heartbeat6w']);
  });

  it('not pregnant goes straight to the fertility results: no "when" and no "actively trying?"', () => {
    const { state, steps } = walk([
      { step: 'mode', mode: 'you' },
      { step: 'sex', sex: 'female' },
      { step: 'age', age: 30 },
      { step: 'pregnant', pregnant: false },
    ]);
    assert.deepEqual(steps, ['mode', 'sex', 'age', 'pregnant', 'resultsTrying']);
    assert.equal(state.voice, 'you');
    assert.equal(state.pregnant, false);
    assert.ok(TERMINAL_STEPS.includes(state.step));
  });

  it('a theoretical woman is not asked if she is pregnant: it is assumed no, and she goes straight to the fertility results', () => {
    const { state, steps } = walk([
      { step: 'mode', mode: 'theoretical' },
      { step: 'sex', sex: 'female' },
      { step: 'age', age: 30 },
    ]);
    assert.deepEqual(steps, ['mode', 'sex', 'age', 'resultsTrying']);
    assert.equal(state.pregnant, false);
    assert.equal(state.voice, 'subject');
    assert.ok(TERMINAL_STEPS.includes(state.step));
    // That question cannot be answered on this route, and nothing can be answered after the end.
    assert.equal(answer(state, { step: 'pregnant', pregnant: true }).ok, false);
  });

  it('going back from the fertility results returns to the question before it', () => {
    const real = walk([
      { step: 'mode', mode: 'you' },
      { step: 'sex', sex: 'female' },
      { step: 'age', age: 30 },
      { step: 'pregnant', pregnant: false },
    ]).state;
    assert.equal(back(real).step, 'pregnant');
    const theoretical = walk([{ step: 'mode', mode: 'theoretical' }, { step: 'sex', sex: 'female' }, { step: 'age', age: 30 }]).state;
    assert.equal(back(theoretical).step, 'age');
  });
});

describe('male paths', () => {
  it('with a partner: asks her age, then speaks about her', () => {
    const { state, steps } = walk([
      { step: 'mode', mode: 'you' },
      { step: 'sex', sex: 'male' },
      { step: 'age', age: 38 },
      { step: 'hasPartner', hasPartner: true },
      { step: 'partnerAge', age: 34 },
    ]);
    assert.deepEqual(steps, ['mode', 'sex', 'age', 'hasPartner', 'partnerAge', 'pregnant']);
    assert.equal(state.voice, 'partner');
    assert.equal(state.femaleAge, 34);
    assert.equal(state.maleAge, 38);
  });

  it('without a partner: no "ages when starting to conceive" question, the birth records choose her age, then the fertility results', () => {
    const { state, steps } = walk([
      { step: 'mode', mode: 'you' },
      { step: 'sex', sex: 'male' },
      { step: 'age', age: 40 },
      { step: 'hasPartner', hasPartner: false },
      { step: 'birthShares', femaleAge: 36 },
    ]);
    // No "currently pregnant?" or "actively trying?": with no partner the answers are already known.
    assert.deepEqual(steps, ['mode', 'sex', 'age', 'hasPartner', 'birthShares', 'resultsTrying']);
    assert.equal(state.maleAge, 40, 'his age is the one given at the age question');
    assert.equal(state.femaleAge, 36);
    assert.equal(state.hasPartner, false);
    assert.ok(TERMINAL_STEPS.includes(state.step));
  });

  it('her age on the birth records screen must be a whole number from 18 to 50', () => {
    const base = walk([
      { step: 'mode', mode: 'you' },
      { step: 'sex', sex: 'male' },
      { step: 'age', age: 40 },
      { step: 'hasPartner', hasPartner: false },
    ]).state;
    assert.equal(base.step, 'birthShares');
    for (const bad of [17, 51, 36.5, Number.NaN]) {
      assert.equal(answer(base, { step: 'birthShares', femaleAge: bad }).ok, false, String(bad));
    }
    assert.equal(answer(base, { step: 'birthShares', femaleAge: 18 }).ok, true);
    assert.equal(answer(base, { step: 'birthShares', femaleAge: 50 }).ok, true);
  });

  it('the same shortcut applies to a theoretical man with no partner', () => {
    const { state, steps } = walk([
      { step: 'mode', mode: 'theoretical' },
      { step: 'sex', sex: 'male' },
      { step: 'age', age: 45 },
      { step: 'hasPartner', hasPartner: false },
      { step: 'birthShares', femaleAge: 37 },
    ]);
    assert.equal(state.step, 'resultsTrying');
    assert.equal(state.femaleAge, 37);
    assert.equal(state.voice, 'subject');
    assert.ok(!steps.includes('pregnant'));
  });

  it('going back from those results returns to the first-birth shares', () => {
    const { state } = walk([
      { step: 'mode', mode: 'theoretical' },
      { step: 'sex', sex: 'male' },
      { step: 'age', age: 45 },
      { step: 'hasPartner', hasPartner: false },
      { step: 'birthShares', femaleAge: 37 },
    ]);
    assert.equal(back(state).step, 'birthShares');
  });

  it('a man with a partner still gets the pregnancy questions, unless the case is theoretical (then she goes to the results)', () => {
    const real = walk([
      { step: 'mode', mode: 'you' },
      { step: 'sex', sex: 'male' },
      { step: 'age', age: 40 },
      { step: 'hasPartner', hasPartner: true },
      { step: 'partnerAge', age: 35 },
    ]).state;
    assert.equal(real.step, 'pregnant');

    const theoretical = walk([
      { step: 'mode', mode: 'theoretical' },
      { step: 'sex', sex: 'male' },
      { step: 'age', age: 40 },
      { step: 'hasPartner', hasPartner: true },
      { step: 'partnerAge', age: 35 },
    ]).state;
    assert.equal(theoretical.step, 'resultsTrying');
    assert.equal(theoretical.pregnant, false);
    assert.equal(theoretical.voice, 'partner');
  });
});

describe('validation', () => {
  const to = (answers: Answer[]) => walk(answers).state;

  it('asks female or male before age, and the age range follows the answer', () => {
    const afterMode = to([{ step: 'mode', mode: 'you' }]);
    assert.equal(afterMode.step, 'sex');

    const woman = to([{ step: 'mode', mode: 'you' }, { step: 'sex', sex: 'female' }]);
    assert.equal(woman.step, 'age');
    for (const bad of [17, 51, 86, 30.5]) assert.equal(answer(woman, { step: 'age', age: bad }).ok, false, `woman ${bad}`);
    for (const good of [18, 50]) assert.equal(answer(woman, { step: 'age', age: good }).ok, true, `woman ${good}`);

    const man = to([{ step: 'mode', mode: 'you' }, { step: 'sex', sex: 'male' }]);
    for (const bad of [17, 87, 30.5]) assert.equal(answer(man, { step: 'age', age: bad }).ok, false, `man ${bad}`);
    for (const good of [18, 55, 86]) assert.equal(answer(man, { step: 'age', age: good }).ok, true, `man ${good}`);
  });

  it('tells a woman over 50 that the model stops at 50', () => {
    const woman = to([{ step: 'mode', mode: 'you' }, { step: 'sex', sex: 'female' }]);
    const r = answer(woman, { step: 'age', age: 55 });
    assert.equal(r.ok, false);
    assert.match(r.ok ? '' : r.error, /18 to 50/);
  });

  it('checks gestation range and days', () => {
    const s = to([
      { step: 'mode', mode: 'you' }, { step: 'sex', sex: 'female' }, { step: 'age', age: 30 }, { step: 'pregnant', pregnant: true },
    ]);
    assert.equal(answer(s, { step: 'gestation', weeks: 3, days: 6 }).ok, false);
    assert.equal(answer(s, { step: 'gestation', weeks: 4, days: 0 }).ok, true);
    assert.equal(answer(s, { step: 'gestation', weeks: 9, days: 7 }).ok, false);
    assert.equal(answer(s, { step: 'gestation', weeks: 42, days: 0 }).ok, true);
    assert.equal(answer(s, { step: 'gestation', weeks: 42, days: 1 }).ok, false);
  });

  it('only accepts tests the model uses, and only once reached', () => {
    const s = to([
      { step: 'mode', mode: 'you' }, { step: 'sex', sex: 'female' }, { step: 'age', age: 30 }, { step: 'pregnant', pregnant: true },
      { step: 'gestation', weeks: 7, days: 0 },
    ]);
    assert.equal(answer(s, { step: 'tests', tests: ['heartbeat6w'] }).ok, true);
    assert.equal(answer(s, { step: 'tests', tests: ['nipt10w'] }).ok, false);
    assert.equal(answer(s, { step: 'tests', tests: ['viability24w'] }).ok, false);
    assert.equal(answer(s, { step: 'tests', tests: ['bogus' as never] }).ok, false);
  });

  it('rejects an answer for the wrong step and answers after the end', () => {
    const s = start();
    assert.equal(answer(s, { step: 'age', age: 30 }).ok, false);
    const end = walk([
      { step: 'mode', mode: 'you' }, { step: 'sex', sex: 'female' }, { step: 'age', age: 30 }, { step: 'pregnant', pregnant: false },
    ]).state;
    assert.ok(TERMINAL_STEPS.includes(end.step));
    assert.equal(answer(end, { step: 'mode', mode: 'you' }).ok, false);
  });
});

describe('going back', () => {
  it('restores the earlier step and answers', () => {
    const { state } = walk([{ step: 'mode', mode: 'theoretical' }, { step: 'sex', sex: 'female' }]);
    assert.equal(state.step, 'age');
    const b = back(state);
    assert.equal(b.step, 'sex');
    assert.equal(b.sex, undefined);
    assert.equal(b.voice, 'subject');
    assert.equal(back(b).step, 'mode');
    assert.equal(back(start()).step, 'mode');
  });
});

describe('remembering answers', () => {
  it('going back keeps the old age as a draft', () => {
    const { state } = walk([{ step: 'mode', mode: 'you' }, { step: 'sex', sex: 'female' }, { step: 'age', age: 33 }]);
    assert.equal(state.step, 'pregnant');
    const atAge = back(state);
    assert.equal(atAge.step, 'age');
    assert.equal(atAge.age, undefined, 'the answered value is not in the restored state');
    assert.deepEqual(atAge.drafts.age, { step: 'age', age: 33 }, 'but it is kept as a draft');
    assert.deepEqual(atAge.drafts.sex, { step: 'sex', sex: 'female' });
    assert.equal(back(atAge).step, 'sex');
  });

  it('answering again replaces the draft', () => {
    const { state } = walk([{ step: 'mode', mode: 'you' }, { step: 'sex', sex: 'female' }, { step: 'age', age: 33 }]);
    const atAge = back(state);
    const r = answer(atAge, { step: 'age', age: 36 });
    assert.ok(r.ok);
    assert.deepEqual(r.state.drafts.age, { step: 'age', age: 36 });
    assert.equal(r.state.age, 36);
  });

  it('going back to the birth records brings the age chosen for her back as a draft', () => {
    const { state } = walk([
      { step: 'mode', mode: 'you' },
      { step: 'sex', sex: 'male' },
      { step: 'age', age: 40 },
      { step: 'hasPartner', hasPartner: false },
      { step: 'birthShares', femaleAge: 35 },
    ]);
    const back1 = back(state);
    assert.equal(back1.step, 'birthShares');
    assert.deepEqual(back1.drafts.birthShares, { step: 'birthShares', femaleAge: 35 });
  });

  it('a new age for him starts her suggested age again, but the same age keeps what was chosen', () => {
    const { state } = walk([
      { step: 'mode', mode: 'you' },
      { step: 'sex', sex: 'male' },
      { step: 'age', age: 40 },
      { step: 'hasPartner', hasPartner: false },
      { step: 'birthShares', femaleAge: 35 },
    ]);
    const atAge = rewindTo(state, 'age');
    const same = answer(atAge, { step: 'age', age: 40 });
    assert.ok(same.ok);
    assert.deepEqual(same.state.drafts.birthShares, { step: 'birthShares', femaleAge: 35 });
    const changed = answer(atAge, { step: 'age', age: 45 });
    assert.ok(changed.ok);
    assert.equal(changed.state.drafts.birthShares, undefined, 'her age is suggested afresh for a father of 45');
    assert.equal(changed.state.maleAge, 45);
  });

  it('changing female or male after going back re-checks the remembered age', () => {
    const { state } = walk([{ step: 'mode', mode: 'you' }, { step: 'sex', sex: 'male' }, { step: 'age', age: 70 }]);
    assert.equal(state.step, 'hasPartner');
    const atSex = back(back(state));
    assert.equal(atSex.step, 'sex');
    const asWoman = answer(atSex, { step: 'sex', sex: 'female' });
    assert.ok(asWoman.ok);
    assert.deepEqual(asWoman.state.drafts.age, { step: 'age', age: 70 }, 'the old age is remembered');
    assert.equal(answer(asWoman.state, { step: 'age', age: 70 }).ok, false, 'but it is not valid for a woman');
  });

  it('drafts do not leak into the history snapshots', () => {
    const { state } = walk([{ step: 'mode', mode: 'you' }, { step: 'sex', sex: 'female' }, { step: 'age', age: 33 }]);
    assert.ok(state.history.every((h) => !('drafts' in h) && !('history' in h)));
  });

  it('a fresh start has no drafts', () => {
    assert.deepEqual(start().drafts, {});
  });
});

describe('wording', () => {
  const steps: StepId[] = [
    'mode', 'age', 'sex', 'hasPartner', 'partnerAge', 'birthShares', 'pregnant', 'gestation', 'tests', 'chances',
    'resultsTrying', 'explore',
  ];

  it('has a prompt for every step in every voice', () => {
    for (const step of steps) {
      for (const voice of ['you', 'subject', 'partner'] as const) {
        assert.ok(promptFor(step, voice).title.length > 0, `${step}/${voice}`);
      }
    }
  });

  it('names the age being compared with, later or earlier', () => {
    assert.equal(compareLabel(37, 42), 'Five years older (age 42)');
    assert.equal(compareLabel(33, 38), 'Five years older (age 38)');
    assert.equal(compareLabel(33, 34), 'One year older (age 34)');
    assert.equal(compareLabel(33, 33), 'Same age (age 33)');
    assert.equal(compareLabel(33, 30), 'Three years younger (age 30)');
    assert.equal(compareLabel(33, 32), 'One year younger (age 32)');
  });

  it('spells out every gap the dropdown can show, 1 to 32 years, in words', () => {
    assert.equal(compareLabel(18, 50), 'Thirty-two years older (age 50)');
    assert.equal(compareLabel(50, 18), 'Thirty-two years younger (age 18)');
    assert.equal(compareLabel(18, 38), 'Twenty years older (age 38)');
    assert.equal(compareLabel(18, 39), 'Twenty-one years older (age 39)');
    assert.equal(compareLabel(30, 41), 'Eleven years older (age 41)');
    for (let age = 18; age <= 50; age++) {
      for (let other = 18; other <= 50; other++) {
        assert.match(compareLabel(age, other), /^(Same age|[A-Z][a-z]+(-[a-z]+)? years? (older|younger)) \(age \d+\)$/, `${age} vs ${other}`);
      }
    }
  });

  it('names an age as a gap from hers, in words, one way everywhere', () => {
    assert.equal(gapText(5), 'Five years older');
    assert.equal(gapText(1), 'One year older');
    assert.equal(gapText(-3), 'Three years younger');
    assert.equal(gapText(-1), 'One year younger');
    assert.equal(gapText(0), 'Same age');
    assert.equal(compareLabel(33, 38), `${gapText(5)} (age 38)`);
    assert.equal(comparedSeriesLabel(33, 38), `${gapText(5)} (age 38)`);
  });

  it('names a series by the age being compared with', () => {
    assert.equal(comparedSeriesLabel(33, 33), 'Now (age 33)');
    assert.equal(comparedSeriesLabel(33, 38), 'Five years older (age 38)');
    assert.equal(comparedSeriesLabel(33, 30), 'Three years younger (age 30)');
    assert.equal(comparedSeriesLabel(33, 34), 'One year older (age 34)');
  });

  it('the subject voice never says "you" and the partner voice says she', () => {
    for (const step of steps.filter((s) => s !== 'mode')) {
      assert.ok(!/\byou(r)?\b/i.test(promptFor(step, 'subject').title), `subject voice for ${step}`);
    }
    assert.match(promptFor('pregnant', 'partner').title, /she/i);
    assert.match(promptFor('gestation', 'partner').title, /she/i);
  });
});

describe('the third path: explore the data', () => {
  it('goes straight from the first question to the explorer, with no questions about a person', () => {
    const { state, steps } = walk([{ step: 'mode', mode: 'explore' }]);
    assert.deepEqual(steps, ['mode', 'explore']);
    assert.equal(state.mode, 'explore');
    assert.equal(state.voice, 'subject');
    assert.ok(TERMINAL_STEPS.includes(state.step));
    assert.equal(state.sex, undefined);
    assert.equal(state.femaleAge, undefined);
    assert.equal(state.pregnant, undefined);
  });

  it('accepts only the three choices at the first question', () => {
    const base = start();
    for (const mode of ['you', 'theoretical', 'explore'] as const) assert.equal(answer(base, { step: 'mode', mode }).ok, true, mode);
    assert.equal(answer(base, { step: 'mode', mode: 'other' as never }).ok, false);
  });

  it('is the last step, and back returns to the first question with the choice remembered', () => {
    const { state } = walk([{ step: 'mode', mode: 'explore' }]);
    assert.equal(answer(state, { step: 'mode', mode: 'you' }).ok, false, 'no answer is taken at the last step');
    const atMode = back(state);
    assert.equal(atMode.step, 'mode');
    assert.deepEqual(atMode.drafts.mode, { step: 'mode', mode: 'explore' });
  });

  it('has its own prompt', () => {
    assert.equal(promptFor('explore', 'you').title, 'Explore the data');
    assert.match(promptFor('mode', 'you').hint ?? '', /explore the data/i);
  });
});
