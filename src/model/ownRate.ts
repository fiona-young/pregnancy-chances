/**
 * A person's own chance of a positive test per cycle, entered either as a percentage
 * or as conceptions out of cycles (for example 5 conceptions in 17 cycles).
 */

/** Accepts "28", "28%", " 28 % " and "28,5". Returns null unless the value is above 0 and at most 100. */
export function parsePercent(text: string): number | null {
  const cleaned = text.trim().replace(/%$/, '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value > 0 && value <= 100 ? value : null;
}

function assertCounts(conceptions: number, cycles: number): void {
  if (!Number.isInteger(conceptions) || !Number.isInteger(cycles) || cycles < 1 || conceptions < 0 || conceptions > cycles) {
    throw new RangeError('Conceptions must be a whole number from 0 up to the number of cycles, and cycles at least 1');
  }
}

/** Chance of a positive test per cycle (percent) from conceptions out of cycles trying. */
export function ratePerCycle(conceptions: number, cycles: number): number {
  assertCounts(conceptions, cycles);
  return (100 * conceptions) / cycles;
}
