import { describe, expect, it } from 'vitest';
import { createLinearScale, createLogScale } from '../../utils/scales';
import { computeClipAffineFromContinuousScale, computePackedXAffineFromScale } from '../packedXAffine';

describe('computePackedXAffineFromScale', () => {
  it('maps a deeply zoomed epoch-ms range far from the packing origin', () => {
    const origin = Date.UTC(2024, 0, 1);
    const total = 730 * 86_400_000;
    const center = origin + total * 0.75;
    const span = total * 0.0001;
    const scale = createLinearScale()
      .domain(center - span / 2, center + span / 2)
      .range(-1 + (2 * 60) / 900, 1 - (2 * 60) / 900);
    const { a, b } = computePackedXAffineFromScale(scale, origin);

    // The CPU annotation position is scale(x); line vertices use the packed affine.
    for (const x of [center - span / 2, center, center + span / 2]) {
      expect(a * (x - origin) + b).toBeCloseTo(scale.scale(x), 8);
    }
  });

  it.each([
    [2, 10, -1, 1],
    [10, 2, -1, 1],
    [2, 10, 1, -1],
    [10, 2, 1, -1],
    [4, 4, -1, 1],
    [2, 10, 3, 3],
  ])('matches linear scale for domain [%s, %s], range [%s, %s]', (d0, d1, r0, r1) => {
    const scale = createLinearScale().domain(d0, d1).range(r0, r1);
    const origin = -10;
    const { a, b } = computePackedXAffineFromScale(scale, origin);
    // Include out-of-range values: linear scales extrapolate, not clamp.
    for (const x of [-20, d0, 5, d1, 20]) {
      expect(a * (x - origin) + b).toBeCloseTo(scale.scale(x), 12);
    }
  });

  it('uses zero as the origin if the supplied offset is not finite', () => {
    const scale = createLinearScale().domain(-10, 10).range(-1, 1);
    const expected = computePackedXAffineFromScale(scale, 0);
    for (const origin of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(computePackedXAffineFromScale(scale, origin)).toEqual(expected);
    }
  });

  it('keeps the existing finite fallback when the origin cannot be mapped', () => {
    const scale = createLinearScale().domain(0, 1e-300).range(-1, 1);
    expect(computePackedXAffineFromScale(scale, 1e300)).toEqual({ a: 0, b: 0 });
  });

  it('preserves the log-axis projection path independently of the packing origin', () => {
    const scale = createLogScale(2).domain(1, 64).range(1, -1);
    const expected = computeClipAffineFromContinuousScale(scale);
    expect(computePackedXAffineFromScale(scale, 0)).toEqual(expected);
    expect(computePackedXAffineFromScale(scale, 1000)).toEqual(expected);
    for (const x of [1, 2, 8, 64]) {
      expect(expected.a * Math.log2(x) + expected.b).toBeCloseTo(scale.scale(x), 12);
    }
  });
});
