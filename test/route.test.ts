import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { crumbs, pathTo } from '../src/flow/crumbs.ts';
import { answer, goTo, rewindTo, start } from '../src/flow/machine.ts';
import type { Answer, FlowState, StepId } from '../src/flow/machine.ts';
import { PAGES, hashFor, pageTitle, parseHash } from '../src/flow/route.ts';
import type { Page } from '../src/flow/route.ts';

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

const triedNowWoman: Answer[] = pregnantWoman.slice(0, 3).concat({ step: 'pregnant', pregnant: false });

const singleMan: Answer[] = [
  { step: 'mode', mode: 'you' },
  { step: 'sex', sex: 'male' },
  { step: 'age', age: 40 },
  { step: 'hasPartner', hasPartner: false },
  { step: 'birthShares', femaleAge: 35 },
];

const labels = (state: FlowState, onSources = false) => crumbs(state, onSources).map((c) => c.label);

describe('the address of each page', () => {
  it('gives every page its own readable name, in lower-case letters and hyphens', () => {
    const slugs = Object.values(PAGES).map((p) => p.slug);
    assert.equal(new Set(slugs).size, slugs.length, 'no two pages share an address');
    for (const slug of slugs) assert.match(slug, /^[a-z]+(-[a-z]+)*$/);
  });

  it('reads back the address it made, for every page', () => {
    for (const page of Object.keys(PAGES) as Page[]) {
      assert.equal(parseHash(hashFor(page)), page);
    }
    assert.equal(hashFor('age'), '#/age');
    assert.equal(hashFor('resultsTrying'), '#/chances-to-conceive');
  });

  it('is lenient about a missing or trailing slash', () => {
    assert.equal(parseHash('#age'), 'age');
    assert.equal(parseHash('#/age/'), 'age');
  });

  it('refuses anything that is not exactly the name of a page', () => {
    for (const bad of ['', '#', '#/', '#/nope', '#/AGE', '#/age?x=1', '#/age/extra', '#/../age', '#/constructor', '#/__proto__', '#/toString', '#/<script>', 'age', '#/' + 'a'.repeat(200)]) {
      assert.equal(parseHash(bad), null, JSON.stringify(bad));
    }
  });

  it('puts no answer in an address: it is the same whatever was answered', () => {
    const a = walk(pregnantWoman);
    const b = walk(pregnantWoman.map((x) => (x.step === 'age' ? { step: 'age', age: 41 } : x)) as Answer[]);
    assert.equal(hashFor(a.step), hashFor(b.step));
    for (const page of Object.keys(PAGES) as Page[]) assert.doesNotMatch(hashFor(page), /\d/);
  });

  it('names the page in the tab title', () => {
    assert.equal(pageTitle('age'), 'Age – Pregnancy Chances');
  });
});

describe('the breadcrumb trail', () => {
  it('is one page at the start, ending on the page shown', () => {
    const c = crumbs(start());
    assert.deepEqual(c.map((x) => x.page), ['mode']);
    assert.ok(c[0].current);
  });

  it('lists every page passed through, in order, and marks only the last as current', () => {
    const state = walk(pregnantWoman);
    assert.deepEqual(labels(state), [
      'Who it is for',
      'Female or male',
      'Age',
      'Currently pregnant',
      'How far along',
      'Tests had',
      'Past and future chances',
    ]);
    const c = crumbs(state);
    assert.deepEqual(c.map((x) => x.current), [false, false, false, false, false, false, true]);
    assert.deepEqual(c.slice(0, 3).map((x) => x.href), ['#/who', '#/female-or-male', '#/age']);
  });

  it('follows the route taken: not pregnant goes straight to the chances to conceive', () => {
    assert.deepEqual(labels(walk(triedNowWoman)), ['Who it is for', 'Female or male', 'Age', 'Currently pregnant', 'Chances to conceive']);
  });

  it('includes the birth records, which are a page but not a choice', () => {
    assert.deepEqual(labels(walk(singleMan)), [
      'Who it is for',
      'Female or male',
      'Age',
      'Currently single',
      'Birth records',
      'Chances to conceive',
    ]);
  });

  it('has no "ages when conceiving" page: her age is chosen on the birth records', () => {
    for (const c of crumbs(walk(singleMan))) assert.ok(!/ages/i.test(c.label), c.label);
    assert.ok(!Object.values(PAGES).some((p) => p.slug === 'ages'));
  });

  it('shows a page once even if it was passed through twice', () => {
    // A loop is not reachable now that there is no "change the ages" step, but the trail still collapses one.
    const state = walk(singleMan);
    const passed: StepId[] = ['mode', 'sex', 'age', 'hasPartner', 'birthShares', 'age', 'hasPartner', 'birthShares'];
    const looped: FlowState = { ...state, history: passed.map((step) => ({ ...state.history[0], step })) };
    assert.deepEqual(pathTo(looped), ['mode', 'sex', 'age', 'hasPartner', 'birthShares', 'resultsTrying']);
  });

  it('on the sources screen every page passed through is a link and Sources is current', () => {
    const state = walk(triedNowWoman);
    const c = crumbs(state, true);
    assert.deepEqual(c.map((x) => x.label).at(-1), 'Sources');
    assert.deepEqual(c.map((x) => x.current), [false, false, false, false, false, true]);
    assert.equal(c.at(-1)?.href, '#/sources');
    assert.equal(c.at(-2)?.page, 'resultsTrying', 'a way back to the page that was open');
  });

  it('every crumb that is a link opens a page the machine can reach', () => {
    for (const route of [pregnantWoman, triedNowWoman, singleMan]) {
      const state = walk(route);
      for (const c of crumbs(state)) {
        if (c.page === 'sources') continue;
        assert.ok(goTo(state, c.page as StepId), `${c.page} can be opened`);
      }
    }
  });
});

describe('going to a page named by an address', () => {
  it('stays put for the page already shown', () => {
    const state = walk(pregnantWoman);
    assert.equal(goTo(state, 'chances'), state);
  });

  it('rewinds to a question answered earlier, with every answer kept', () => {
    const state = walk(pregnantWoman);
    const next = goTo(state, 'age');
    assert.ok(next);
    assert.equal(next.step, 'age');
    assert.deepEqual(next, rewindTo(state, 'age'));
    assert.deepEqual(next.drafts.gestation, { step: 'gestation', weeks: 9, days: 2 });
  });

  it('goes forward again through the remembered answers (the browser Forward button)', () => {
    const atAge = goTo(walk(pregnantWoman), 'age');
    assert.ok(atAge);
    const forward = goTo(atAge, 'gestation');
    assert.ok(forward);
    assert.equal(forward.step, 'gestation');
    assert.equal(forward.femaleAge, 33);
    const end = goTo(atAge, 'chances');
    assert.ok(end);
    assert.equal(end.step, 'chances');
    assert.deepEqual(end.testsDone, ['heartbeat6w']);
  });

  it('cannot go to a page that needs answers nobody has given', () => {
    assert.equal(goTo(start(), 'resultsTrying'), null);
    assert.equal(goTo(start(), 'chances'), null);
    assert.equal(goTo(start(), 'age'), null);
    assert.equal(goTo(walk(pregnantWoman.slice(0, 2)), 'tests'), null);
  });

  it('cannot reach a page on another route', () => {
    // A woman cannot be sent to the "currently single?" question a man is asked.
    assert.equal(goTo(walk(triedNowWoman), 'hasPartner'), null);
    assert.equal(goTo(walk(singleMan), 'gestation'), null);
  });

  it('goes forward to the birth records but not past them: that screen is shown, never skipped', () => {
    const atSingle = goTo(walk(singleMan), 'hasPartner');
    assert.ok(atSingle);
    assert.equal(goTo(atSingle, 'birthShares')?.step, 'birthShares');
    assert.deepEqual(goTo(atSingle, 'birthShares')?.drafts.birthShares, { step: 'birthShares', femaleAge: 35 }, 'her age is remembered for the screen');
    assert.equal(goTo(atSingle, 'resultsTrying'), null);
  });
});

describe('exploring the data has its own page', () => {
  const explore: Answer[] = [{ step: 'mode', mode: 'explore' }];

  it('has the address #/explore', () => {
    assert.equal(hashFor('explore'), '#/explore');
    assert.equal(parseHash('#/explore'), 'explore');
    assert.equal(pageTitle('explore'), 'Explore the data – Pregnancy Chances');
  });

  it('has a trail of the first question and the explorer', () => {
    const c = crumbs(walk(explore));
    assert.deepEqual(c.map((x) => x.label), ['Who it is for', 'Explore the data']);
    assert.deepEqual(c.map((x) => x.href), ['#/who', '#/explore']);
    assert.deepEqual(c.map((x) => x.current), [false, true]);
  });

  it('opens from an address with no answers held, because it needs none', () => {
    const state = goTo(start(), 'explore');
    assert.ok(state);
    assert.equal(state.step, 'explore');
    assert.equal(state.mode, 'explore');
  });

  it('opens from the middle of another route too, and the first question is still a way back', () => {
    const fromWoman = goTo(walk(triedNowWoman), 'explore');
    assert.ok(fromWoman);
    assert.equal(fromWoman.step, 'explore');
    const back = goTo(fromWoman, 'mode');
    assert.ok(back);
    assert.equal(back.step, 'mode');
  });

  it('is the page already shown when it is the current one', () => {
    const state = walk(explore);
    assert.equal(goTo(state, 'explore'), state);
  });
});
