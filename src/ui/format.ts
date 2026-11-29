import type { SourceStatus } from '../model/types.ts';

export const pct = (v: number, digits = 1): string => `${v.toFixed(digits)}%`;

/** Cycle counts can be very large for older ages; show them plainly and handle "never". */
export const cycleCount = (n: number): string => (Number.isFinite(n) ? String(n) : 'more than 1,000');

/** Whole numbers from `from` to `to`, inclusive. */
export const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Lowercase only the first letter, so acronyms like NIPT stay intact. */
export const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

/** 65 days becomes "9w2d". */
export const weeksDays = (days: number): string => `${Math.floor(days / 7)}w${days % 7}d`;

export const STATUS_LABEL: Record<SourceStatus, string> = {
  published: 'Published data',
  derived: 'Derived',
  extrapolated: 'Extrapolated',
  assumption: 'Assumption',
};

export const STATUS_MEANING: Record<SourceStatus, string> = {
  published: 'Reported directly in a study.',
  derived: 'Calculated from published study results.',
  extrapolated: 'Extended beyond the ages or population that were studied.',
  assumption: 'A provisional modelling choice with no direct supporting data.',
};
