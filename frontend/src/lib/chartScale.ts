/**
 * Axis maths for charts: neat steps (1, 2, 2.5 or 5 times a power of ten) and a fixed range that
 * rounds the minimum down and the maximum up, so small changes do not look dramatic.
 */

/** The smallest neat step at or above `raw`. */
export function niceStep(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= raw - 1e-9 * pow) return m * pow;
  return 10 * pow;
}

export type Scale = { min: number; max: number; step: number; ticks: number[] };

/**
 * A fixed range around [lo, hi] with about `count` intervals. The span is at least `minSpanShare`
 * of the larger magnitude, so a line that barely moves stays nearly flat instead of filling the box.
 */
export function niceScale(lo: number, hi: number, count = 3, minSpanShare = 0): Scale {
  let a = Math.min(lo, hi);
  let b = Math.max(lo, hi);
  const floorSpan = Math.max(Math.abs(a), Math.abs(b)) * minSpanShare;
  if (b - a < floorSpan) {
    const mid = (a + b) / 2;
    a = mid - floorSpan / 2;
    b = mid + floorSpan / 2;
  }
  if (b === a) b = a + (a === 0 ? 1 : Math.abs(a) * 0.1);
  let step = niceStep((b - a) / count);
  let min = Math.floor(a / step) * step;
  let max = Math.ceil(b / step) * step;
  // Rounding both ends can add intervals; widen the step until it fits the count again.
  while ((max - min) / step > count + 1) {
    step = niceStep(step * 1.01);
    min = Math.floor(a / step) * step;
    max = Math.ceil(b / step) * step;
  }
  if (lo >= 0 && min < 0) min = 0;
  const ticks: number[] = [];
  for (let v = min; v <= max + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return { min, max, step, ticks };
}

/** A zero-based scale whose top is a neat value at or above `max`. */
export function niceTop(max: number, count = 3): Scale {
  return niceScale(0, Math.max(max, 1), count);
}

/** The p-th percentile (0..1) of the values, by linear interpolation. 0 for an empty list. */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((x, y) => x - y);
  const at = Math.min(1, Math.max(0, p)) * (s.length - 1);
  const i = Math.floor(at);
  return i + 1 < s.length ? s[i] + (s[i + 1] - s[i]) * (at - i) : s[i];
}
