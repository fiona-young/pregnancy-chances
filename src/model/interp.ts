/**
 * Linear interpolation across anchor points, the same method the source sheet uses.
 * Outside the anchors the nearest end segment is extended (extrapolation).
 */
export function interpolate(xs: readonly number[], ys: readonly number[], x: number): number {
  if (xs.length !== ys.length || xs.length < 2) throw new Error('Need at least two matching anchors');
  let i = 0;
  while (i < xs.length - 2 && x > xs[i + 1]) i++;
  const x0 = xs[i];
  const x1 = xs[i + 1];
  const y0 = ys[i];
  const y1 = ys[i + 1];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

export function clampPct(v: number): number {
  return Math.min(100, Math.max(0, v));
}
