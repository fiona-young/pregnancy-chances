import { MILESTONES, PER_CYCLE_PREGNANCY } from './anchors.ts';
import { clampPct, interpolate } from './interp.ts';
import { ANCHOR_AGES, MAX_AGE, MIN_AGE, TARGETS } from './types.ts';
import type { Milestone, MilestoneChance, MilestoneId, RowKind, SourceStatus } from './types.ts';

export function assertModelAge(age: number): void {
  if (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE) {
    throw new RangeError(`Age must be a whole number from ${MIN_AGE} to ${MAX_AGE}`);
  }
}

/** How well supported a value is at this age. PRESTO covers ages 21 to 45; the sheet's anchors run 19 to 48. */
export function statusFor(kind: RowKind, age: number): SourceStatus {
  const beyondAnchors = age < ANCHOR_AGES[0] || age > ANCHOR_AGES[ANCHOR_AGES.length - 1];
  const beyondPresto = age < 21 || age > 45;
  switch (kind) {
    case 'assumption':
      return 'assumption';
    case 'perCycle':
      return beyondPresto ? 'extrapolated' : 'derived';
    case 'natural4w':
      return beyondAnchors || beyondPresto ? 'extrapolated' : 'derived';
    case 'magnus5w':
      return beyondAnchors ? 'extrapolated' : 'derived';
  }
}

/** Chance of a live birth (percent) given each milestone, never falling as the pregnancy advances. */
export function milestoneChances(age: number): MilestoneChance[] {
  assertModelAge(age);
  let floor = 0;
  return MILESTONES.map((milestone) => {
    const chance = Math.max(floor, clampPct(interpolate(ANCHOR_AGES, milestone.anchors, age)));
    floor = chance;
    return { milestone, chance, status: statusFor(milestone.evidence, age) };
  });
}

export function chanceAtMilestone(age: number, id: MilestoneId): MilestoneChance {
  const found = milestoneChances(age).find((c) => c.milestone.id === id);
  if (!found) throw new Error(`Unknown milestone ${id}`);
  return found;
}

/** Chance of a positive test per cycle of trying (percent). */
export function perCyclePregnancy(age: number): number {
  assertModelAge(age);
  return PER_CYCLE_PREGNANCY[age - MIN_AGE];
}

/** Chance of a live birth per cycle (percent): a positive test, then live birth given that test. */
export function perCycleLiveBirth(age: number): number {
  return (perCyclePregnancy(age) * chanceAtMilestone(age, 'positive4w').chance) / 100;
}

/** Smallest number of cycles giving at least `targetPct` cumulative chance. Infinity if the per-cycle chance is zero. */
export function cyclesToTarget(perCyclePct: number, targetPct: number): number {
  if (perCyclePct <= 0) return Infinity;
  if (perCyclePct >= 100) return 1;
  const p = perCyclePct / 100;
  // The small epsilon stops an exact hit being pushed up a cycle by floating point error.
  return Math.ceil(Math.log(1 - targetPct / 100) / Math.log(1 - p) - 1e-9);
}

/** Cumulative chance (percent) after `cycles` cycles. */
export function cumulativeChance(perCyclePct: number, cycles: number): number {
  return 100 * (1 - Math.pow(1 - perCyclePct / 100, cycles));
}

/**
 * Chance (percent) of a live birth within `cycles` cycles of trying, starting at `age`. It uses the standard for that
 * age unless an own chance of a positive test each cycle is given, which is an assumption.
 */
export function liveBirthWithinCycles(age: number, cycles: number, ownPerCyclePregnancyPct?: number): number {
  assertModelAge(age);
  if (!Number.isInteger(cycles) || cycles < 1) throw new RangeError('Cycles must be a whole number of at least 1');
  const perCycle =
    ownPerCyclePregnancyPct === undefined ? perCycleLiveBirth(age) : tryingResults(age, { ownPerCyclePregnancyPct }).perCycleLiveBirth;
  return cumulativeChance(perCycle, cycles);
}

/** The years after her own age that the list of starting ages shows before it is expanded: 2 years and 5 years from now. */
export const YEARS_AHEAD_SHOWN: readonly number[] = [2, 5];

/**
 * The starting ages to list. Until the list is expanded: her own age, then 2 years and 5 years from now (leaving out
 * any past 50), and not the years in between. Expanded: every age from 18 to 50. An age to compare with (`include`)
 * is added in its place if it is not already listed, so an earlier age sits above hers and a later one below.
 */
export function startingAges(age: number, expanded: boolean, include?: number): number[] {
  assertModelAge(age);
  const ages = expanded
    ? Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => MIN_AGE + i)
    : [age, ...YEARS_AHEAD_SHOWN.map((y) => age + y).filter((a) => a <= MAX_AGE)];
  if (include === undefined || ages.includes(include)) return ages;
  assertModelAge(include);
  return [...ages, include].sort((a, b) => a - b);
}

export interface CycleTarget {
  target: number;
  cycles: number;
}

export interface TryingResults {
  age: number;
  perCyclePregnancy: number;
  perCycleLiveBirth: number;
  cyclesToPregnancy: CycleTarget[];
  cyclesToLiveBirth: CycleTarget[];
  /** Cumulative chance (percent) within 12 cycles. */
  within12: { pregnancy: number; liveBirth: number };
  milestones: MilestoneChance[];
  perCycleStatus: SourceStatus;
  liveBirthStatus: SourceStatus;
}

export interface TryingOptions {
  /** Replace the age-based per-cycle chance of a positive test (percent), for example from a clinician. */
  ownPerCyclePregnancyPct?: number;
}

export function tryingResults(age: number, options: TryingOptions = {}): TryingResults {
  assertModelAge(age);
  const pregnancy = options.ownPerCyclePregnancyPct ?? perCyclePregnancy(age);
  const milestones = milestoneChances(age);
  const lbGivenTest = milestones[0].chance;
  const liveBirth = (pregnancy * lbGivenTest) / 100;
  return {
    age,
    perCyclePregnancy: pregnancy,
    perCycleLiveBirth: liveBirth,
    cyclesToPregnancy: TARGETS.map((target) => ({ target, cycles: cyclesToTarget(pregnancy, target) })),
    cyclesToLiveBirth: TARGETS.map((target) => ({ target, cycles: cyclesToTarget(liveBirth, target) })),
    within12: { pregnancy: cumulativeChance(pregnancy, 12), liveBirth: cumulativeChance(liveBirth, 12) },
    milestones,
    perCycleStatus: options.ownPerCyclePregnancyPct === undefined ? statusFor('perCycle', age) : 'assumption',
    // A live birth each cycle built on someone's own figure is only as firm as that figure.
    liveBirthStatus: options.ownPerCyclePregnancyPct === undefined ? statusFor('natural4w', age) : 'assumption',
  };
}

export interface AgeComparison {
  /** The standard results for the age she starts at. */
  now: TryingResults;
  /** The standard results for the age compared with, which may be older or younger. */
  other: TryingResults;
  /** Other minus now, in percentage points of the chance of a live birth within 12 cycles. */
  liveBirthWithin12Change: number;
}

/** Compare starting at `age` with starting at `otherAge` (any age from 18 to 50), using the standard for each. */
export function compareAges(age: number, otherAge: number): AgeComparison {
  assertModelAge(age);
  assertModelAge(otherAge);
  const now = tryingResults(age);
  const other = tryingResults(otherAge);
  return { now, other, liveBirthWithin12Change: other.within12.liveBirth - now.within12.liveBirth };
}

/** Chance of a live birth (percent) at a gestational age in days, assuming the pregnancy is still ongoing. Null before 4 weeks. */
export function liveBirthAtDay(age: number, days: number): number | null {
  const chances = milestoneChances(age);
  if (days < chances[0].milestone.days) return null;
  const last = chances[chances.length - 1];
  if (days >= last.milestone.days) return last.chance;
  for (let i = 0; i < chances.length - 1; i++) {
    const a = chances[i];
    const b = chances[i + 1];
    if (days <= b.milestone.days) {
      const t = (days - a.milestone.days) / (b.milestone.days - a.milestone.days);
      return a.chance + (b.chance - a.chance) * t;
    }
  }
  return last.chance;
}

export type TimelineState = 'done' | 'notRecorded' | 'upcoming';

export interface TimelineEntry extends MilestoneChance {
  state: TimelineState;
}

export interface PregnancyChances {
  entries: TimelineEntry[];
  /** Chance of a live birth (percent) given the latest milestone that is confirmed. */
  current: TimelineEntry;
  /** The next milestone still ahead, if any. */
  next: TimelineEntry | null;
}

/**
 * Past, present and future chances for a current pregnancy.
 * Stages passed by time alone count as done. Tests count as done only if the user recorded a normal result.
 * A positive test is always done, because the user is pregnant.
 */
export function pregnancyChances(age: number, gestationDays: number, testsDone: readonly MilestoneId[]): PregnancyChances {
  if (!Number.isInteger(gestationDays) || gestationDays < 28 || gestationDays > 294) {
    throw new RangeError('Gestational age must be between 4 and 42 weeks');
  }
  const done = new Set<MilestoneId>(testsDone);
  done.add('positive4w');
  const entries: TimelineEntry[] = milestoneChances(age).map((c) => {
    const m: Milestone = c.milestone;
    let state: TimelineState;
    if (m.days > gestationDays) state = 'upcoming';
    else if (m.kind === 'gestation' || done.has(m.id)) state = 'done';
    else state = 'notRecorded';
    return { ...c, state };
  });
  const doneEntries = entries.filter((e) => e.state === 'done');
  const current = doneEntries[doneEntries.length - 1];
  const next = entries.find((e) => e.state === 'upcoming') ?? null;
  return { entries, current, next };
}
