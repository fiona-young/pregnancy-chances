import type { Milestone } from './types.ts';

/**
 * Natural-conception model, adopted 2026-11-25 (see docs/source-register.md).
 *
 * Live birth given a positive test around the expected period (about 4 weeks):
 * PRESTO's 20.4% loss (Yland 2024; Wesselink 2026) is taken as the 30-34 baseline,
 * and its odds are scaled by Magnus 2019's age odds ratios.
 */
export const PRESTO_BASELINE_LOSS = 0.204;

/**
 * Magnus et al. 2019 (BMJ 364:l869), Table 1: risk of miscarriage corrected for induced abortions,
 * by maternal age band, in the order of ANCHOR_AGES:
 * under 20, 20-24, 25-29, 30-34, 35-39, 40-44, 45 and over.
 */
export const MAGNUS_RISK_BY_ANCHOR: readonly number[] = [0.158, 0.113, 0.098, 0.108, 0.167, 0.322, 0.536];

/** The 30-34 band is the baseline, and its anchor age is 33. */
export const MAGNUS_REFERENCE_INDEX = 3;

const odds = (p: number): number => p / (1 - p);

/** Chance of a live birth (percent) given a positive test, at each anchor age. */
export function natural4wAnchors(): number[] {
  const refOdds = odds(MAGNUS_RISK_BY_ANCHOR[MAGNUS_REFERENCE_INDEX]);
  return MAGNUS_RISK_BY_ANCHOR.map((risk) => {
    const lossOdds = odds(PRESTO_BASELINE_LOSS) * (odds(risk) / refOdds);
    const loss = lossOdds / (1 + lossOdds);
    return 100 * (1 - loss);
  });
}

/**
 * Chance of a live birth (percent) per cycle of trying: PRESTO-derived chance of a positive test.
 * Index 0 is age 18 and index 32 is age 50. Source: the Fertility sheet (conception tab).
 */
export const PER_CYCLE_PREGNANCY: readonly number[] = [
  11.6, 11.6, 11.6, 11.6, 11.6, 11.6, 11.6, 11.6, 12.3, 12.1, 12.0, 11.8, 11.7, 11.5, 11.4, 11.2, 11.0, 10.9, 10.2, 9.6,
  8.9, 8.4, 7.9, 7.3, 6.8, 6.3, 5.7, 5.2, 4.7, 4.1, 3.6, 3.1, 2.5,
];

/** Milestones in order. Anchor values come from the sheet's stages tab, apart from the natural 4w row. */
export const MILESTONES: readonly Milestone[] = [
  {
    id: 'positive4w',
    label: 'Positive pregnancy test',
    days: 28,
    kind: 'test',
    evidence: 'natural4w',
    anchors: natural4wAnchors(),
  },
  {
    id: 'reach5w',
    label: 'Reaching 5 weeks',
    days: 35,
    kind: 'gestation',
    evidence: 'magnus5w',
    anchors: [86.0, 89.0, 90.2, 89.2, 83.3, 67.8, 46.4],
  },
  {
    id: 'heartbeat6w',
    label: 'Scan with a heartbeat at 6 weeks',
    days: 42,
    kind: 'test',
    evidence: 'assumption',
    anchors: [95.0, 95.0, 95.0, 92.0, 87.0, 70.0, 60.0],
  },
  {
    id: 'heartbeat7w',
    label: 'Scan with a heartbeat at 7 weeks',
    days: 49,
    kind: 'test',
    evidence: 'assumption',
    anchors: [95.0, 95.0, 95.0, 94.0, 90.0, 78.0, 70.0],
  },
  {
    id: 'growth8w3d',
    label: 'Scan with normal growth and heartbeat (8 to 9 weeks)',
    days: 59,
    kind: 'test',
    evidence: 'assumption',
    anchors: [98.0, 98.0, 98.0, 98.0, 95.0, 85.0, 78.0],
  },
  {
    id: 'nipt10w',
    label: 'Low-risk NIPT result (10 weeks)',
    days: 70,
    kind: 'test',
    evidence: 'assumption',
    anchors: [99.0, 99.0, 99.0, 99.0, 97.0, 92.0, 87.0],
  },
  {
    id: 'scan12w3d',
    label: 'Normal 12 to 13 week scan',
    days: 87,
    kind: 'test',
    evidence: 'assumption',
    anchors: [99.9, 99.9, 99.9, 99.9, 98.0, 95.0, 92.0],
  },
  {
    id: 'anatomy20w',
    label: 'Normal 20-week anatomy scan',
    days: 140,
    kind: 'test',
    evidence: 'assumption',
    anchors: [99.9, 99.9, 99.9, 99.9, 99.0, 98.0, 96.0],
  },
  {
    id: 'viability24w',
    label: 'Reaching 24 weeks',
    days: 168,
    kind: 'gestation',
    evidence: 'assumption',
    anchors: [99.9, 99.9, 99.9, 99.9, 99.5, 99.0, 98.0],
  },
  {
    id: 'complications28w',
    label: 'Reaching 28 weeks without major complications',
    days: 196,
    kind: 'gestation',
    evidence: 'assumption',
    anchors: [99.9, 99.9, 99.9, 99.9, 99.9, 99.5, 98.5],
  },
  {
    id: 'term37w',
    label: 'Reaching term (37 weeks)',
    days: 259,
    kind: 'gestation',
    evidence: 'assumption',
    anchors: [99.9, 99.9, 99.9, 99.9, 99.9, 99.9, 99.0],
  },
];
