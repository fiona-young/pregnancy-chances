/** How well supported a number is. See docs/source-register.md. */
export type SourceStatus = 'published' | 'derived' | 'extrapolated' | 'assumption';

/** Female ages the model covers. */
export const MIN_AGE = 18;
export const MAX_AGE = 50;

/** Ages at which the source sheet gives values; every other age is interpolated. */
export const ANCHOR_AGES: readonly number[] = [19, 23, 28, 33, 38, 43, 48];

export type MilestoneId =
  | 'positive4w'
  | 'reach5w'
  | 'heartbeat6w'
  | 'heartbeat7w'
  | 'growth8w3d'
  | 'nipt10w'
  | 'scan12w3d'
  | 'anatomy20w'
  | 'viability24w'
  | 'complications28w'
  | 'term37w';

/** Which evidence a row rests on. */
export type RowKind = 'perCycle' | 'natural4w' | 'magnus5w' | 'assumption';

export interface Milestone {
  id: MilestoneId;
  label: string;
  /** Gestational age in days, counted from the last period. */
  days: number;
  /** A test or scan the user records, or a stage that is passed by time alone. */
  kind: 'test' | 'gestation';
  evidence: RowKind;
  /** Chance of a live birth (percent) at each of ANCHOR_AGES, given this milestone is reached normally. */
  anchors: readonly number[];
}

export interface MilestoneChance {
  milestone: Milestone;
  /** Percent, 0 to 100. */
  chance: number;
  status: SourceStatus;
}

export const TARGETS: readonly number[] = [25, 50, 75, 90, 95];
