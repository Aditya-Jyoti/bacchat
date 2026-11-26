import { niceScale, niceStep, niceTop, percentile } from '../chartScale';

describe('niceStep', () => {
  it('rounds up to 1, 2, 2.5 or 5 times a power of ten', () => {
    expect(niceStep(1)).toBe(1);
    expect(niceStep(1.3)).toBe(2);
    expect(niceStep(2.2)).toBe(2.5);
    expect(niceStep(3)).toBe(5);
    expect(niceStep(7)).toBe(10);
    expect(niceStep(4.67e6)).toBe(5e6);
    expect(niceStep(0.03)).toBeCloseTo(0.05);
  });
  it('falls back to 1 for zero, negative or non-finite input', () => {
    expect(niceStep(0)).toBe(1);
    expect(niceStep(-5)).toBe(1);
    expect(niceStep(Infinity)).toBe(1);
    expect(niceStep(NaN)).toBe(1);
  });
});

describe('niceScale', () => {
  it('gives 0 / 50k / 1L / 1.5L for 0 to 1.4L (paise)', () => {
    const s = niceScale(0, 1.4e7, 3);
    expect(s.min).toBe(0);
    expect(s.max).toBe(1.5e7);
    expect(s.step).toBe(5e6);
    expect(s.ticks).toEqual([0, 5e6, 1e7, 1.5e7]);
  });
  it('rounds the minimum down and the maximum up', () => {
    const s = niceScale(14.2, 18.3, 3);
    expect(s.min).toBeLessThanOrEqual(14.2);
    expect(s.max).toBeGreaterThanOrEqual(18.3);
    expect(s.ticks[0]).toBe(s.min);
    expect(s.ticks[s.ticks.length - 1]).toBe(s.max);
    expect((s.max - s.min) / s.step).toBeLessThanOrEqual(4);
  });
  it('accepts the ends in either order', () => {
    expect(niceScale(10, 0, 3)).toEqual(niceScale(0, 10, 3));
  });
  it('keeps a tiny move flat when minSpanShare is set', () => {
    const tight = niceScale(1000, 1010, 3);
    expect(tight.max - tight.min).toBeLessThanOrEqual(15);
    const flat = niceScale(1000, 1010, 3, 0.1);
    expect(flat.max - flat.min).toBeGreaterThanOrEqual(100);
    expect(flat.min).toBeLessThanOrEqual(1000);
    expect(flat.max).toBeGreaterThanOrEqual(1010);
  });
  it('never dips below zero for non-negative data', () => {
    expect(niceScale(2, 4, 3, 5).min).toBe(0);
  });
  it('handles a single value', () => {
    const s = niceScale(5, 5, 3);
    expect(s.max).toBeGreaterThan(s.min);
    const z = niceScale(0, 0, 3);
    expect(z.min).toBe(0);
    expect(z.max).toBeGreaterThan(0);
  });
  it('works with negative values', () => {
    const s = niceScale(-30, -10, 3);
    expect(s.min).toBeLessThanOrEqual(-30);
    expect(s.max).toBeGreaterThanOrEqual(-10);
  });
});

describe('niceTop', () => {
  it('is zero based with a neat top', () => {
    const s = niceTop(2900);
    expect(s.min).toBe(0);
    expect(s.max).toBeGreaterThanOrEqual(2900);
    expect(s.ticks[0]).toBe(0);
  });
  it('copes with zero', () => {
    expect(niceTop(0).max).toBeGreaterThan(0);
  });
});

describe('percentile', () => {
  it('interpolates between sorted values', () => {
    expect(percentile([4, 1, 3, 2], 0.5)).toBe(2.5);
    expect(percentile([1, 2, 3, 4], 1)).toBe(4);
    expect(percentile([1, 2, 3, 4], 0)).toBe(1);
    expect(percentile([0, 100], 0.95)).toBeCloseTo(95);
  });
  it('is 0 for an empty list and clamps p', () => {
    expect(percentile([], 0.5)).toBe(0);
    expect(percentile([1, 2], 2)).toBe(2);
    expect(percentile([1, 2], -1)).toBe(1);
  });
});
