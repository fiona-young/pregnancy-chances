import { NCHS_FIRST_BIRTHS_2025 as D } from '../data/nchsFirstBirths.generated.ts';

/** Father ages in the table run 17 (17 or under) to 86. Mother ages run 17 (17 or under) to 50 (50 or over). */
export const FATHER_MIN = 18;
export const FATHER_MAX = 86;
export const MOTHER_MIN = 18;
export const MOTHER_MAX = 50;

const fatherIdx = (age: number): number => {
  const i = D.fatherAges.indexOf(age);
  if (i < 0) throw new RangeError(`Father age must be ${FATHER_MIN} to ${FATHER_MAX}`);
  return i;
};
const motherIdx = (age: number): number => {
  const i = D.motherAges.indexOf(age);
  if (i < 0) throw new RangeError(`Mother age must be ${MOTHER_MIN} to ${MOTHER_MAX}`);
  return i;
};

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

/** First births with a recorded father age. */
export const KNOWN_FATHER_BIRTHS: number = sum(D.counts.map(sum));
/** All first births, including those where the father's age was not recorded. */
export const ALL_FIRST_BIRTHS: number = KNOWN_FATHER_BIRTHS + D.unrecordedFather.total;

export function births(fatherAge: number, motherAge: number): number {
  return D.counts[fatherIdx(fatherAge)][motherIdx(motherAge)];
}

const rowTotal = (fatherAge: number): number => sum(D.counts[fatherIdx(fatherAge)]);

export interface FirstBirthShares {
  fatherAge: number;
  motherAge: number;
  /** Out of every 100 first births with a recorded father age, how many are to fathers of exactly this age. */
  fatherAgeShare: number;
  /** Same, for fathers of this age or older. */
  fatherAgeOrOlderShare: number;
  /** Of first births to mothers of this exact age, the percent with a father of the chosen age. */
  motherAgeWithFatherAtAge: { percent: number; births: number };
  /** Of first births to mothers within five years of the chosen age, the percent with a father of the chosen age or older. */
  motherRangeWithFatherAtLeast: { percent: number; births: number; fromAge: number; toAge: number };
  /** Of first births with a father of exactly the chosen age, the percent whose mother is in the five-year range around her age. */
  fatherAgeWithMotherInRange: { percent: number; births: number; total: number; fromAge: number; toAge: number };
  /** Same, for fathers of the chosen age or older. */
  fatherAgeOrOlderWithMotherInRange: { percent: number; births: number; total: number; fromAge: number; toAge: number };
  /** First births with a father of exactly this age. */
  fatherAgeBirths: number;
  /**
   * The most common mother age for first births to fathers of this age, and how many of their first births that is.
   * An age of 17 means "17 or under" and 50 means "50 or over". Null when no first births with a father this age were recorded.
   */
  commonMother: { age: number; births: number; percent: number } | null;
}

/**
 * What the NCHS 2025 first-births table says for a man of a given age and a partner of a given age.
 * This is a share of recorded births, not a rate per man or per woman. A rate needs population counts by age.
 */
export function firstBirthShares(fatherAge: number, motherAge: number): FirstBirthShares {
  if (!Number.isInteger(fatherAge) || fatherAge < FATHER_MIN || fatherAge > FATHER_MAX) {
    throw new RangeError(`His age must be a whole number from ${FATHER_MIN} to ${FATHER_MAX}`);
  }
  if (!Number.isInteger(motherAge) || motherAge < MOTHER_MIN || motherAge > MOTHER_MAX) {
    throw new RangeError(`Her age must be a whole number from ${MOTHER_MIN} to ${MOTHER_MAX}`);
  }

  const known = KNOWN_FATHER_BIRTHS;
  const atAge = rowTotal(fatherAge);
  const orOlder = sum(D.fatherAges.filter((a) => a >= fatherAge).map(rowTotal));

  const motherColumnTotal = (m: number): number => sum(D.counts.map((row) => row[motherIdx(m)]));

  const exactMotherTotal = motherColumnTotal(motherAge);
  const exactBirths = births(fatherAge, motherAge);

  const fromAge = Math.max(MOTHER_MIN, motherAge - 2);
  const toAge = Math.min(MOTHER_MAX, motherAge + 2);
  let rangeTotal = 0;
  let rangeAtLeast = 0;
  let exactInRange = 0;
  for (let m = fromAge; m <= toAge; m++) {
    const mi = motherIdx(m);
    for (let f = 0; f < D.fatherAges.length; f++) {
      const c = D.counts[f][mi];
      rangeTotal += c;
      if (D.fatherAges[f] >= fatherAge) rangeAtLeast += c;
      if (D.fatherAges[f] === fatherAge) exactInRange += c;
    }
  }

  const row = D.counts[fatherIdx(fatherAge)];
  let best = 0;
  for (let i = 1; i < row.length; i++) if (row[i] > row[best]) best = i;

  return {
    fatherAge,
    motherAge,
    fatherAgeShare: (100 * atAge) / known,
    fatherAgeOrOlderShare: (100 * orOlder) / known,
    motherAgeWithFatherAtAge: {
      percent: exactMotherTotal === 0 ? 0 : (100 * exactBirths) / exactMotherTotal,
      births: exactBirths,
    },
    motherRangeWithFatherAtLeast: {
      percent: rangeTotal === 0 ? 0 : (100 * rangeAtLeast) / rangeTotal,
      births: rangeAtLeast,
      fromAge,
      toAge,
    },
    fatherAgeWithMotherInRange: {
      percent: atAge === 0 ? 0 : (100 * exactInRange) / atAge,
      births: exactInRange,
      total: atAge,
      fromAge,
      toAge,
    },
    fatherAgeOrOlderWithMotherInRange: {
      percent: orOlder === 0 ? 0 : (100 * rangeAtLeast) / orOlder,
      births: rangeAtLeast,
      total: orOlder,
      fromAge,
      toAge,
    },
    fatherAgeBirths: atAge,
    commonMother: atAge === 0 ? null : { age: D.motherAges[best], births: row[best], percent: (100 * row[best]) / atAge },
  };
}

export interface MotherAgeShare {
  /** 17 means "17 or under" and 50 means "50 or over". */
  motherAge: number;
  births: number;
  /** Percent of the first births counted, with a mother of this age. */
  percent: number;
}

export interface MotherAgeDistribution {
  fromAge: number;
  toAge: number;
  /** First births with a father in this range. */
  total: number;
  shares: MotherAgeShare[];
}

/**
 * Of first births to fathers aged `fatherAge` (plus or minus `halfWidth` years), the share with a mother of each age,
 * from 17 or under up to 50 or over.
 */
export function motherAgeDistribution(fatherAge: number, halfWidth = 0): MotherAgeDistribution {
  return distributionFor(fatherAge, halfWidth);
}

/**
 * The most common age of the mother at a first birth when the father is exactly `fatherAge` (37 for a father of 45),
 * as an age she can be chosen at: "17 or under" becomes 18 and "50 or over" stays 50. It is the age suggested for her
 * before anything is chosen. With no first births recorded for that age it falls back to his own age, kept from 18 to 50.
 */
export function suggestedMotherAge(fatherAge: number): number {
  const { shares, total } = distributionFor(fatherAge, 0);
  if (total === 0) return Math.min(MOTHER_MAX, Math.max(MOTHER_MIN, fatherAge));
  const best = shares.reduce((a, b) => (b.percent > a.percent ? b : a));
  return Math.min(MOTHER_MAX, Math.max(MOTHER_MIN, best.motherAge));
}

/** A group of ages for a plot: "Under 20", "20 to 24" and so on up to the oldest group ("50 or over" for mothers). */
export interface AgeGroup {
  label: string;
  /** The youngest and oldest age in the group; 17 stands for "17 or under", and the oldest group ends at the last age. */
  fromAge: number;
  toAge: number;
  births: number;
  /** Percent of the first births counted, in this group. */
  percent: number;
}

/** Kept for the mothers' plot: the same groups, named for mothers. */
export type MotherAgeGroup = AgeGroup;

/**
 * Ages in five-year groups, the way birth tables group them: under 20 (17 or under, 18 and 19), 20 to 24, 25 to 29 and
 * so on, and an "or over" group from `oldestFrom` to `lastAge`. The shares of the groups add up to the shares of the ages.
 */
function groupByFiveYears(items: readonly { age: number; births: number; percent: number }[], oldestFrom: number, lastAge: number): AgeGroup[] {
  const groups: AgeGroup[] = [{ label: 'Under 20', fromAge: 17, toAge: 19, births: 0, percent: 0 }];
  for (let from = 20; from < oldestFrom; from += 5) {
    groups.push({ label: `${from} to ${from + 4}`, fromAge: from, toAge: from + 4, births: 0, percent: 0 });
  }
  groups.push({ label: `${oldestFrom} or over`, fromAge: oldestFrom, toAge: lastAge, births: 0, percent: 0 });
  for (const item of items) {
    const g = groups.find((x) => item.age >= x.fromAge && item.age <= x.toAge);
    if (!g) throw new RangeError(`No group for age ${item.age}`);
    g.births += item.births;
    g.percent += item.percent;
  }
  return groups;
}

/** Mothers' ages in five-year groups: under 20, 20 to 24 ... 45 to 49, and 50 or over. */
export function groupMotherAges(shares: readonly MotherAgeShare[]): AgeGroup[] {
  return groupByFiveYears(shares.map((x) => ({ age: x.motherAge, births: x.births, percent: x.percent })), 50, 50);
}

function distributionFor(fatherAge: number, halfWidth: number): MotherAgeDistribution {
  if (!Number.isInteger(fatherAge) || fatherAge < FATHER_MIN || fatherAge > FATHER_MAX) {
    throw new RangeError(`His age must be a whole number from ${FATHER_MIN} to ${FATHER_MAX}`);
  }
  if (!Number.isInteger(halfWidth) || halfWidth < 0 || halfWidth > 10) {
    throw new RangeError('The half width must be a whole number from 0 to 10');
  }
  const fromAge = Math.max(FATHER_MIN, fatherAge - halfWidth);
  const toAge = Math.min(FATHER_MAX, fatherAge + halfWidth);
  const totals = D.motherAges.map(() => 0);
  D.fatherAges.forEach((age, row) => {
    if (age >= fromAge && age <= toAge) D.counts[row].forEach((c, col) => (totals[col] += c));
  });
  const total = sum(totals);
  return {
    fromAge,
    toAge,
    total,
    shares: D.motherAges.map((motherAge, i) => ({
      motherAge,
      births: totals[i],
      percent: total === 0 ? 0 : (100 * totals[i]) / total,
    })),
  };
}

export interface FatherAgeShare {
  /** 17 means "17 or under". */
  fatherAge: number;
  births: number;
  /** Percent of the first births counted, with a father of this age. */
  percent: number;
}

export interface FatherAgeDistribution {
  fromAge: number;
  toAge: number;
  /** First births (with a recorded father age) with a mother in this range. */
  total: number;
  shares: FatherAgeShare[];
}

function checkMotherAge(motherAge: number): void {
  if (!Number.isInteger(motherAge) || motherAge < MOTHER_MIN || motherAge > MOTHER_MAX) {
    throw new RangeError(`Her age must be a whole number from ${MOTHER_MIN} to ${MOTHER_MAX}`);
  }
}

/**
 * The other way round from `motherAgeDistribution`: of first births to mothers aged `motherAge` (plus or minus
 * `halfWidth` years), the share with a father of each age, from 17 or under up to 86. Only births with a recorded
 * father age can be counted.
 */
export function fatherAgeDistribution(motherAge: number, halfWidth = 0): FatherAgeDistribution {
  checkMotherAge(motherAge);
  if (!Number.isInteger(halfWidth) || halfWidth < 0 || halfWidth > 10) {
    throw new RangeError('The half width must be a whole number from 0 to 10');
  }
  const fromAge = Math.max(MOTHER_MIN, motherAge - halfWidth);
  const toAge = Math.min(MOTHER_MAX, motherAge + halfWidth);
  const columns = D.motherAges.map((a, i) => ({ a, i })).filter((c) => c.a >= fromAge && c.a <= toAge);
  const totals = D.fatherAges.map((_, row) => sum(columns.map((c) => D.counts[row][c.i])));
  const total = sum(totals);
  return {
    fromAge,
    toAge,
    total,
    shares: D.fatherAges.map((fatherAge, i) => ({
      fatherAge,
      births: totals[i],
      percent: total === 0 ? 0 : (100 * totals[i]) / total,
    })),
  };
}

/** Fathers' ages in five-year groups: under 20, 20 to 24 ... 80 to 84, and 85 or over (85 and 86). */
export function groupFatherAges(shares: readonly FatherAgeShare[]): AgeGroup[] {
  return groupByFiveYears(shares.map((x) => ({ age: x.fatherAge, births: x.births, percent: x.percent })), 85, FATHER_MAX);
}

export interface FirstBirthSharesFromHer {
  motherAge: number;
  /** Out of every 100 first births (the father's age recorded or not), how many are to mothers of exactly this age. */
  motherAgeShare: number;
  /** Same, for mothers of this age or older ("50 or over" for 50). */
  motherAgeOrOlderShare: number;
  /** First births to mothers of exactly this age, the father's age recorded or not. */
  motherAgeBirths: number;
  /** First births to mothers of exactly this age with a recorded father age. */
  motherAgeKnownFatherBirths: number;
  /**
   * The most common father age for first births to mothers of exactly this age, among births with a recorded father
   * age. An age of 17 means "17 or under". Null when there are none.
   */
  commonFather: { age: number; births: number; percent: number } | null;
}

/**
 * The first-births table read from her side, as `firstBirthShares` reads it from his: where a mother's age sits among
 * mothers at a first birth, and the most common father age for her age. These are shares of recorded births, not a
 * rate per woman.
 */
export function firstBirthSharesFromHer(motherAge: number): FirstBirthSharesFromHer {
  checkMotherAge(motherAge);
  const mi = motherIdx(motherAge);
  const knownInColumn = (col: number): number => sum(D.counts.map((row) => row[col]));
  const allInColumn = (col: number): number => knownInColumn(col) + D.unrecordedFather.byMotherAge[col];
  const olderCols = D.motherAges.map((_, i) => i).filter((i) => D.motherAges[i] >= motherAge);

  const motherAgeBirths = allInColumn(mi);
  const known = knownInColumn(mi);
  let best = 0;
  for (let r = 1; r < D.fatherAges.length; r++) if (D.counts[r][mi] > D.counts[best][mi]) best = r;
  const bestBirths = D.counts[best][mi];
  const pctOf = (part: number, whole: number): number => (whole === 0 ? 0 : (100 * part) / whole);

  return {
    motherAge,
    motherAgeShare: pctOf(motherAgeBirths, ALL_FIRST_BIRTHS),
    motherAgeOrOlderShare: pctOf(sum(olderCols.map(allInColumn)), ALL_FIRST_BIRTHS),
    motherAgeBirths,
    motherAgeKnownFatherBirths: known,
    commonFather: bestBirths === 0 ? null : { age: D.fatherAges[best], births: bestBirths, percent: pctOf(bestBirths, known) },
  };
}

export interface FatherAgeFigures {
  fatherAge: number;
  /** Out of every 100 first births with a recorded father age, how many are to fathers of exactly this age. */
  fatherAgeShare: number;
  /** Same, for fathers of this age or older. */
  fatherAgeOrOlderShare: number;
  /** First births with a father of exactly this age. */
  fatherAgeBirths: number;
  /**
   * The most common mother age for first births to fathers of this age. An age of 17 means "17 or under" and 50 means
   * "50 or over". Null when no first births with a father this age were recorded.
   */
  commonMother: { age: number; births: number; percent: number } | null;
}

/** What the table says for fathers of one age, whoever the mother is: the father's side of `firstBirthShares`. */
export function fatherAgeFigures(fatherAge: number): FatherAgeFigures {
  if (!Number.isInteger(fatherAge) || fatherAge < FATHER_MIN || fatherAge > FATHER_MAX) {
    throw new RangeError(`His age must be a whole number from ${FATHER_MIN} to ${FATHER_MAX}`);
  }
  const row = D.counts[fatherIdx(fatherAge)];
  const atAge = sum(row);
  const orOlder = sum(D.fatherAges.filter((a) => a >= fatherAge).map(rowTotal));
  let best = 0;
  for (let i = 1; i < row.length; i++) if (row[i] > row[best]) best = i;
  return {
    fatherAge,
    fatherAgeShare: (100 * atAge) / KNOWN_FATHER_BIRTHS,
    fatherAgeOrOlderShare: (100 * orOlder) / KNOWN_FATHER_BIRTHS,
    fatherAgeBirths: atAge,
    commonMother: atAge === 0 ? null : { age: D.motherAges[best], births: row[best], percent: (100 * row[best]) / atAge },
  };
}

/** All first births with a recorded father age, by the father's age (17 means "17 or under"): the whole of the male data. */
export function overallFatherAges(): { total: number; shares: FatherAgeShare[] } {
  const totals = D.counts.map(sum);
  const total = sum(totals);
  return {
    total,
    shares: D.fatherAges.map((fatherAge, i) => ({ fatherAge, births: totals[i], percent: (100 * totals[i]) / total })),
  };
}

/**
 * All first births, the father's age recorded or not, by the mother's age (17 means "17 or under" and 50 "50 or over"):
 * the whole of the female data.
 */
export function overallMotherAges(): { total: number; shares: MotherAgeShare[] } {
  const totals = D.motherAges.map((_, col) => sum(D.counts.map((row) => row[col])) + D.unrecordedFather.byMotherAge[col]);
  const total = sum(totals);
  return {
    total,
    shares: D.motherAges.map((motherAge, i) => ({ motherAge, births: totals[i], percent: (100 * totals[i]) / total })),
  };
}

/** The age at which fathers most often have a first child, and its share of first births with a recorded father age. */
export function mostCommonFatherAge(): { age: number; births: number; percent: number; total: number } {
  const { shares, total } = overallFatherAges();
  const best = shares.reduce((a, b) => (b.births > a.births ? b : a));
  return { age: best.fatherAge, births: best.births, percent: best.percent, total };
}

/** The age at which mothers most often have a first child, and its share of all first births. */
export function mostCommonMotherAge(): { age: number; births: number; percent: number; total: number } {
  const { shares, total } = overallMotherAges();
  const best = shares.reduce((a, b) => (b.births > a.births ? b : a));
  return { age: best.motherAge, births: best.births, percent: best.percent, total };
}
