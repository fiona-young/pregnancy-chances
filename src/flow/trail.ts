/**
 * The trail of choices: every question answered on the way to the current screen, each with the control that
 * changes it (a toggle for two choices, a dropdown for an age or a number). Changing one goes back to that question
 * and carries on from there (see `revise` in machine.ts). Plain data, so it is tested without a screen.
 */
import { MILESTONES } from '../model/anchors.ts';
import { FATHER_MAX } from '../model/parents.ts';
import { MAX_AGE, MIN_AGE } from '../model/types.ts';
import { range } from '../ui/format.ts';
import type { Answer, FlowState, Mode, Sex, StepId } from './machine.ts';

/** The age lists depend on the answer to female or male, which is asked first. */
export const WOMAN_AGES: readonly number[] = range(MIN_AGE, MAX_AGE);
export const MAN_AGES: readonly number[] = range(MIN_AGE, FATHER_MAX);
export const GESTATION_WEEKS: readonly number[] = range(4, 42);
export const GESTATION_DAYS: readonly number[] = range(0, 6);

export type TrailControl =
  | {
      kind: 'toggle';
      label: string;
      value: string;
      options: { value: string; label: string }[];
      apply: (value: string) => Answer;
    }
  | {
      kind: 'dropdown';
      label: string;
      value: number;
      options: readonly number[];
      format?: (n: number) => string;
      apply: (value: number) => Answer;
    }
  /** Something shown but not edited in place, such as the tests ticked. Its title opens the question. */
  | { kind: 'text'; label: string; value: string };

export interface TrailRow {
  /** The question this row answers. Its title opens that question again. */
  step: StepId;
  title: string;
  controls: TrailControl[];
}

const yesNo = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
];

function rowFor(state: FlowState, step: StepId): TrailRow | null {
  const d = state.drafts;
  switch (step) {
    case 'mode': {
      const a = d.mode;
      if (!a) return null;
      return {
        step,
        title: 'Who it is for',
        controls: [
          {
            kind: 'toggle',
            label: 'Who it is for',
            value: a.mode,
            options: [
              { value: 'you', label: 'Me' },
              { value: 'theoretical', label: 'Theoretical' },
              { value: 'explore', label: 'Explore' },
            ],
            apply: (v) => ({ step: 'mode', mode: v as Mode }),
          },
        ],
      };
    }
    case 'sex': {
      const a = d.sex;
      if (!a) return null;
      return {
        step,
        title: 'Female or male',
        controls: [
          {
            kind: 'toggle',
            label: 'Female or male',
            value: a.sex,
            options: [
              { value: 'female', label: 'Female' },
              { value: 'male', label: 'Male' },
            ],
            apply: (v) => ({ step: 'sex', sex: v as Sex }),
          },
        ],
      };
    }
    case 'age': {
      const a = d.age;
      if (!a) return null;
      return {
        step,
        title: 'Age',
        controls: [
          {
            kind: 'dropdown',
            label: 'Age',
            value: a.age,
            options: state.sex === 'male' ? MAN_AGES : WOMAN_AGES,
            apply: (v) => ({ step: 'age', age: v }),
          },
        ],
      };
    }
    case 'hasPartner': {
      const a = d.hasPartner;
      if (!a) return null;
      // Asked as "currently single?", so Yes is no partner.
      return {
        step,
        title: 'Currently single',
        controls: [
          {
            kind: 'toggle',
            label: 'Currently single',
            value: a.hasPartner ? 'no' : 'yes',
            options: yesNo,
            apply: (v) => ({ step: 'hasPartner', hasPartner: v === 'no' }),
          },
        ],
      };
    }
    case 'partnerAge': {
      const a = d.partnerAge;
      if (!a) return null;
      return {
        step,
        title: 'Her age',
        controls: [
          {
            kind: 'dropdown',
            label: 'Her age',
            value: a.age,
            options: WOMAN_AGES,
            apply: (v) => ({ step: 'partnerAge', age: v }),
          },
        ],
      };
    }
    // The birth records screen is where her age is chosen when he has no partner, so it is a choice once passed.
    case 'birthShares': {
      const a = d.birthShares;
      if (!a) return null;
      return {
        step,
        title: 'Her age',
        controls: [
          {
            kind: 'dropdown',
            label: 'Her age',
            value: a.femaleAge,
            options: WOMAN_AGES,
            apply: (v) => ({ step: 'birthShares', femaleAge: v }),
          },
        ],
      };
    }
    case 'pregnant': {
      const a = d.pregnant;
      if (!a) return null;
      return {
        step,
        title: 'Currently pregnant',
        controls: [
          {
            kind: 'toggle',
            label: 'Currently pregnant',
            value: a.pregnant ? 'yes' : 'no',
            options: yesNo,
            apply: (v) => ({ step: 'pregnant', pregnant: v === 'yes' }),
          },
        ],
      };
    }
    case 'gestation': {
      const a = d.gestation;
      if (!a) return null;
      return {
        step,
        title: 'How far along',
        controls: [
          {
            kind: 'dropdown',
            label: 'Weeks',
            value: a.weeks,
            options: GESTATION_WEEKS,
            apply: (v) => ({ step: 'gestation', weeks: v, days: a.days }),
          },
          {
            kind: 'dropdown',
            label: 'Days',
            value: a.days,
            options: GESTATION_DAYS,
            apply: (v) => ({ step: 'gestation', weeks: a.weeks, days: v }),
          },
        ],
      };
    }
    case 'tests': {
      if (!d.tests) return null;
      const names = state.testsDone.map((id) => MILESTONES.find((m) => m.id === id)?.label ?? id);
      return {
        step,
        title: 'Tests had',
        controls: [{ kind: 'text', label: 'Tests had', value: names.length === 0 ? 'None ticked' : names.join(', ') }],
      };
    }
    // The results screens are the end.
    default:
      return null;
  }
}

/**
 * The questions answered on the way to the current screen, in the order they were asked, each once. The question
 * being shown now is not in the trail, and neither is anything that was answered on a route since left behind.
 */
export function trail(state: FlowState): TrailRow[] {
  const asked = state.history.map((s) => s.step);
  // A question answered twice (changing the ages loops back) appears where it was last answered.
  const steps = asked.filter((step, i) => !asked.includes(step, i + 1));
  const rows: TrailRow[] = [];
  for (const step of steps) {
    const row = rowFor(state, step);
    if (row) rows.push(row);
  }
  return rows;
}
