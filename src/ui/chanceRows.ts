/**
 * The lines of the bar plots on the fertility results ("Each cycle", the positive test, and the stages of a live
 * birth). Plain data built from the model, so what each plot says is tested without a screen.
 */
import { cumulativeChance } from '../model/odds.ts';
import type { TryingResults } from '../model/odds.ts';
import type { MilestoneChance, SourceStatus } from '../model/types.ts';

/** One bar: a chance and, when it has one, its evidence label (Published, Derived, Extrapolated or Assumption). */
export interface ChancePoint {
  chance: number;
  status?: SourceStatus;
  /** Decimal places shown. One by default; a chance within a number of cycles is shown as a whole number. */
  digits?: number;
}

/** One line of a plot: what it is, and its value for each series. */
export interface ChanceRow {
  key: string;
  label: string;
  /** One point for each series, in the same order as the series. */
  points: ChancePoint[];
}

/** The name of the chance that a positive test at 4 weeks leads to a live birth, wherever that figure is shown. */
export const LIVE_BIRTH_AFTER_TEST_LABEL = 'Chance a 4-week positive pregnancy test leads to a live birth';

/**
 * The name of a stage in the list of live birth chances. The first stage's figure is the chance of a live birth after
 * a positive test at 4 weeks, not the chance of the test, so it says so; "Positive pregnancy test" on its own reads
 * like the chance of getting one. The other stages keep their names.
 */
export const stageName = (m: MilestoneChance): string =>
  m.milestone.id === 'positive4w' ? LIVE_BIRTH_AFTER_TEST_LABEL : m.milestone.label;

/** The live birth stages for two ages: one line for each stage, with a point for now and one for the other age. */
export const stageRows = (now: MilestoneChance[], later: MilestoneChance[]): ChanceRow[] =>
  now.map((m, i) => ({
    key: m.milestone.id,
    label: stageName(m),
    points: [
      { chance: m.chance, status: m.status },
      { chance: later[i].chance, status: later[i].status },
    ],
  }));

/**
 * The lines of "Each cycle", for any number of sets of results (one series each): the chance of a positive test,
 * the chance that a positive test leads to a live birth, the chance of a live birth each cycle, and the chance of a
 * live birth within 12 cycles. When a number of cycles was entered (conceptions and cycles), the chance within
 * exactly that many cycles follows as a fifth line.
 */
export function eachCycleRows(results: TryingResults[], withinCycles?: number): ChanceRow[] {
  const rows: ChanceRow[] = [
    {
      key: 'positive',
      label: 'Chance of a positive test each cycle',
      points: results.map((r) => ({ chance: r.perCyclePregnancy, status: r.perCycleStatus })),
    },
    {
      key: 'leadsToBirth',
      label: LIVE_BIRTH_AFTER_TEST_LABEL,
      // The first stage is the positive test, so its chance is the live birth chance given that test.
      points: results.map((r) => ({ chance: r.milestones[0].chance, status: r.milestones[0].status })),
    },
    {
      key: 'birth',
      label: 'Chance of a live birth each cycle',
      points: results.map((r) => ({ chance: r.perCycleLiveBirth, status: r.liveBirthStatus })),
    },
    {
      key: 'within12',
      label: 'Live birth within 12 cycles',
      points: results.map((r) => ({ chance: r.within12.liveBirth, digits: 0 })),
    },
  ];
  if (withinCycles !== undefined && withinCycles !== 12) {
    rows.push({
      key: 'withinN',
      label: `Live birth within ${withinCycles} ${withinCycles === 1 ? 'cycle' : 'cycles'}`,
      points: results.map((r) => ({ chance: cumulativeChance(r.perCycleLiveBirth, withinCycles), digits: 0 })),
    });
  }
  return rows;
}
