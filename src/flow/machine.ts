/**
 * The question flow, from the owner's flow diagram (2026-11-25).
 *
 * Start -> for you, theoretical, or explore the data
 *   Explore the data: no more questions. It goes straight to a screen where the first birth data (from his or her side,
 *   with both ages chosen on the page) and the conception data can be looked at, each for any age.
 * For you or theoretical -> female or male -> age (to 50 for a woman, to 86 for a man)
 *   Female: pregnant?  (a theoretical woman is not asked: she is assumed not to be pregnant yet)
 *     yes -> how far along -> tests had -> past / future / chances screen
 *     no  -> fertility results ("Chances to conceive"), with the age default filled in and open to being overwritten,
 *            and a "Compare with" age (her own age to begin with) that sets what it is compared with. There is no "when do you
 *            want to start trying?" question and no "actively trying?" question.
 *   Male: currently single?  (the answer is stored as hasPartner)
 *     no  -> her age -> talk to the partner (voice "she") -> pregnant? ...
 *     yes -> what the birth records show for his age, with a box at the top to choose her age (there is no separate
 *            "ages when starting to conceive" question) -> fertility results for her age (no pregnancy questions)
 *
 * Assumptions where the diagram was ambiguous are listed in docs/flow-assumptions.md.
 */
import { FATHER_MAX } from '../model/parents.ts';
import { MILESTONES } from '../model/anchors.ts';
import { MAX_AGE, MIN_AGE } from '../model/types.ts';
import type { MilestoneId } from '../model/types.ts';

export type Voice = 'you' | 'subject' | 'partner';
export type Mode = 'you' | 'theoretical' | 'explore';
export type Sex = 'female' | 'male';

export type StepId =
  | 'mode'
  | 'age'
  | 'sex'
  | 'hasPartner'
  | 'partnerAge'
  | 'birthShares'
  | 'pregnant'
  | 'gestation'
  | 'tests'
  | 'chances'
  | 'resultsTrying'
  /** Explore the data: first birth and conception figures for any ages, with no questions about a person. */
  | 'explore';

export const TERMINAL_STEPS: readonly StepId[] = ['chances', 'resultsTrying', 'explore'];

export interface FlowState {
  step: StepId;
  voice: Voice;
  mode?: Mode;
  /** The age given at the first age question. */
  age?: number;
  sex?: Sex;
  /** Age of the person who would carry the pregnancy. */
  femaleAge?: number;
  /** Age of the man, when the user is male. */
  maleAge?: number;
  hasPartner?: boolean;
  pregnant?: boolean;
  gestationDays?: number;
  testsDone: MilestoneId[];
  history: Snapshot[];
  /**
   * The last answer given to each question. Going back restores the earlier step but keeps these,
   * so a form can show what was entered before (for example the old age) instead of starting empty.
   */
  drafts: Drafts;
}

export type Snapshot = Omit<FlowState, 'history' | 'drafts'>;

export type Answer =
  | { step: 'mode'; mode: Mode }
  | { step: 'age'; age: number }
  | { step: 'sex'; sex: Sex }
  | { step: 'hasPartner'; hasPartner: boolean }
  | { step: 'partnerAge'; age: number }
  /** The birth records screen, with the box at the top for her age. Continuing from it answers her age. */
  | { step: 'birthShares'; femaleAge: number }
  | { step: 'pregnant'; pregnant: boolean }
  | { step: 'gestation'; weeks: number; days: number }
  | { step: 'tests'; tests: MilestoneId[] };

export type Drafts = { [K in Answer['step']]?: Extract<Answer, { step: K }> };

export type Result = { ok: true; state: FlowState } | { ok: false; error: string };

export function start(): FlowState {
  return { step: 'mode', voice: 'you', testsDone: [], history: [], drafts: {} };
}

const isWhole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);
const fail = (error: string): Result => ({ ok: false, error });

function snapshot(state: FlowState): Snapshot {
  const { history: _history, drafts: _drafts, ...rest } = state;
  return rest;
}

function advance(state: FlowState, changes: Partial<Snapshot>): Result {
  return {
    ok: true,
    state: { ...state, ...changes, testsDone: changes.testsDone ?? state.testsDone, history: [...state.history, snapshot(state)] },
  };
}

/**
 * Once the woman's age is known: "currently pregnant?" is asked of a real person, but it makes no sense for a
 * theoretical one, who is assumed not to be pregnant yet. She goes straight to the fertility results.
 */
function afterWomanAge(state: FlowState, changes: Partial<Snapshot>): Result {
  return state.mode === 'theoretical'
    ? advance(state, { ...changes, step: 'resultsTrying', pregnant: false })
    : advance(state, { ...changes, step: 'pregnant' });
}

function transition(state: FlowState, a: Answer): Result {
  if (TERMINAL_STEPS.includes(state.step)) return fail('This is the last step.');
  if (a.step !== state.step) return fail('That answer is for a different question.');

  switch (a.step) {
    case 'mode':
      if (a.mode !== 'you' && a.mode !== 'theoretical' && a.mode !== 'explore') return fail('Choose one of the three options.');
      // Exploring the data asks nothing more about a person, so it goes straight to the explorer.
      if (a.mode === 'explore') return advance(state, { step: 'explore', mode: 'explore', voice: 'subject' });
      return advance(state, { step: 'sex', mode: a.mode, voice: a.mode === 'you' ? 'you' : 'subject' });

    // Female or male is asked before age, so the age list can stop at 50 for a woman and run to 86 for a man.
    case 'sex':
      if (a.sex !== 'female' && a.sex !== 'male') return fail('Choose one of the two options.');
      return advance(state, { step: 'age', sex: a.sex });

    case 'age': {
      if (!isWhole(a.age)) return fail('Enter a whole number.');
      if (state.sex === 'male') {
        if (a.age < MIN_AGE || a.age > FATHER_MAX) return fail(`Choose an age from ${MIN_AGE} to ${FATHER_MAX}.`);
        return advance(state, { step: 'hasPartner', age: a.age, maleAge: a.age });
      }
      if (a.age < MIN_AGE || a.age > MAX_AGE) {
        return fail(`The model covers ages ${MIN_AGE} to ${MAX_AGE} for the person who would carry the pregnancy.`);
      }
      return afterWomanAge(state, { age: a.age, femaleAge: a.age });
    }

    case 'hasPartner':
      if (typeof a.hasPartner !== 'boolean') return fail('Choose yes or no.');
      return a.hasPartner
        ? advance(state, { step: 'partnerAge', hasPartner: true, voice: 'partner' })
        : advance(state, { step: 'birthShares', hasPartner: false });

    case 'partnerAge':
      if (!isWhole(a.age) || a.age < MIN_AGE || a.age > MAX_AGE) {
        return fail(`Enter a whole number from ${MIN_AGE} to ${MAX_AGE}.`);
      }
      return afterWomanAge(state, { femaleAge: a.age });

    case 'birthShares':
      if (!isWhole(a.femaleAge) || a.femaleAge < MIN_AGE || a.femaleAge > MAX_AGE) {
        return fail(`Her age must be a whole number from ${MIN_AGE} to ${MAX_AGE}.`);
      }
      // With no partner there is no pregnancy to ask about and her age is the age at the start of trying, so the
      // answer to "currently pregnant" is already known (no pregnancy): go straight to the fertility results for her age.
      return advance(state, { step: 'resultsTrying', femaleAge: a.femaleAge });

    case 'pregnant':
      if (typeof a.pregnant !== 'boolean') return fail('Choose yes or no.');
      return advance(state, { step: a.pregnant ? 'gestation' : 'resultsTrying', pregnant: a.pregnant });

    case 'gestation': {
      if (!isWhole(a.weeks) || !isWhole(a.days) || a.days < 0 || a.days > 6) {
        return fail('Enter whole weeks, and days from 0 to 6.');
      }
      const total = a.weeks * 7 + a.days;
      if (total < 28 || total > 294) return fail('The model covers 4 weeks to 42 weeks.');
      return advance(state, { step: 'tests', gestationDays: total });
    }

    case 'tests': {
      const days = state.gestationDays ?? 0;
      const seen = new Set<MilestoneId>();
      for (const id of a.tests) {
        const m = MILESTONES.find((x) => x.id === id);
        if (!m || m.kind !== 'test') return fail('One of those is not a test the model uses.');
        if (m.days > days) return fail('A test can only be recorded once that stage has been reached.');
        seen.add(id);
      }
      return advance(state, { step: 'chances', testsDone: [...seen] });
    }
  }
}

/** Apply an answer. An accepted answer is also remembered as the draft for its question. */
export function answer(state: FlowState, a: Answer): Result {
  const result = transition(state, a);
  if (!result.ok) return result;
  const drafts = { ...state.drafts, [a.step]: a } as Drafts;
  // Her age on the birth records screen is suggested from his age (the most common mother age for fathers of that
  // age), so a new age for him starts the suggestion again rather than keeping an age chosen for the old one.
  if (a.step === 'age' && state.drafts.age?.age !== a.age) delete drafts.birthShares;
  return { ok: true, state: { ...result.state, drafts } };
}

/** Go back one step. The earlier step is restored, but every answer given so far is remembered as a draft. */
export function back(state: FlowState): FlowState {
  const previous = state.history[state.history.length - 1];
  if (!previous) return state;
  return { ...previous, history: state.history.slice(0, -1), drafts: state.drafts };
}

/** Whether a question has been answered on the way to the current screen. */
export function wasAnswered(state: FlowState, step: StepId): boolean {
  return state.history.some((s) => s.step === step);
}

/**
 * Go back to a question answered earlier, however many steps ago. The question is shown again with every answer
 * given so far remembered as a draft. If the question was answered more than once (changing the ages loops back),
 * the most recent time is used. A question that has not been answered leaves the state as it is.
 */
export function rewindTo(state: FlowState, step: StepId): FlowState {
  let i = state.history.length - 1;
  while (i >= 0 && state.history[i].step !== step) i--;
  if (i < 0) return state;
  return { ...state.history[i], history: state.history.slice(0, i), drafts: state.drafts };
}

/**
 * From the current question, carry on using the remembered answers until a question needs a new answer, the screen
 * of birth records (which is shown, never skipped), or the results. An answer that no longer fits stops the replay
 * on its own question, which is then shown without that answer.
 */
function replay(state: FlowState): FlowState {
  let current = state;
  // The route is at most a dozen steps long; the limit only guards against a loop.
  for (let guard = 0; guard < 40; guard++) {
    if (TERMINAL_STEPS.includes(current.step) || current.step === 'birthShares') return current;
    const remembered = (current.drafts as Record<string, Answer | undefined>)[current.step];
    if (!remembered) return current;
    const next = transition(current, remembered);
    if (!next.ok) return current;
    current = next.state;
  }
  return current;
}

/**
 * Show a page named by a web address. A question answered earlier is rewound to. A page further on is reached by
 * carrying on through the remembered answers (the browser's Forward button), stopping at the screen of birth
 * records, which is shown and never skipped. Returns null when the page cannot be reached with the answers held,
 * for example a results page from a link opened where nothing has been answered.
 */
export function goTo(state: FlowState, step: StepId): FlowState | null {
  if (state.step === step) return state;
  // Exploring the data needs no answers, so it can be opened from anywhere (a typed address, the Forward button).
  if (step === 'explore') {
    const atMode = wasAnswered(state, 'mode') ? rewindTo(state, 'mode') : state;
    if (atMode.step !== 'mode') return null;
    const r = answer(atMode, { step: 'mode', mode: 'explore' });
    return r.ok ? r.state : null;
  }
  if (wasAnswered(state, step)) return rewindTo(state, step);
  let current = state;
  for (let guard = 0; guard < 40; guard++) {
    if (current.step === step) return current;
    if (TERMINAL_STEPS.includes(current.step) || current.step === 'birthShares') return null;
    const remembered = (current.drafts as Record<string, Answer | undefined>)[current.step];
    if (!remembered) return null;
    const next = transition(current, remembered);
    if (!next.ok) return null;
    current = next.state;
  }
  return null;
}

/**
 * Change an answer given earlier. The flow goes back to that question, takes the new answer, and then carries on
 * through the answers given afterwards for as long as they still fit. It stops at the first question that needs a
 * new answer, so a change that alters the route (female to male, say) lands on the screen that is now needed, and a
 * change that does not (a different age) lands on the results again. Nothing changes if the new answer is rejected.
 */
export function revise(state: FlowState, a: Answer): Result {
  if (!wasAnswered(state, a.step)) return fail('That question has not been answered yet.');
  const result = answer(rewindTo(state, a.step), a);
  if (!result.ok) return result;
  return { ok: true, state: replay(result.state) };
}
