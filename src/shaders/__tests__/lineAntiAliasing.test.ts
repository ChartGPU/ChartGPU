import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const PADDING = 1.5;

function smoothstep(low: number, high: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

// Mirror the shader for GPU-independent checks, like decimationMulDiv.test.ts.
function coverage(distance: number, width: number, aa: number): number {
  const halfAA = 0.5 * aa;
  return smoothstep(-halfAA, halfAA, distance) - smoothstep(-halfAA, halfAA, distance - width);
}

function integral(width: number, aa: number): number {
  const step = (width + 2 * PADDING) / 4096;
  let sum = 0;
  for (let i = 0; i < 4096; i++) {
    sum += coverage(-PADDING + (i + 0.5) * step, width, aa) * step;
  }
  return sum;
}

describe('line.wgsl nominal line width (#236)', () => {
  it('uses a centered interval-coverage ramp in the actual shader', () => {
    const source = readFileSync(new URL('../line.wgsl', import.meta.url), 'utf8');
    const fragment = source.slice(source.indexOf('fn fsMain('), source.indexOf('fn vsMainHairline('));
    expect(fragment).toContain('let fromLeftEdge = in.acrossDevice - AA_PADDING;');
    expect(fragment).toContain('let halfAA = 0.5 * aa;');
    expect(fragment).toMatch(
      /let coverage = smoothstep\(-halfAA, halfAA, fromLeftEdge\)\s*-\s*smoothstep\(-halfAA, halfAA, fromLeftEdge - in.widthDevice\);/
    );
    expect(fragment).toContain('color.a * coverage');
  });

  it('preserves the integrated device-pixel width for thin and wide lines at DPR 1 and 2', () => {
    for (const dpr of [1, 2]) {
      for (const width of [1, 2, 6]) {
        // fwidth of the screen-space perpendicular: axis-aligned and 45 degrees.
        for (const derivative of [1, Math.SQRT2]) {
          expect(integral(width * dpr, 1.25 * derivative)).toBeCloseTo(width * dpr, 6);
        }
      }
    }
  });

  it('keeps coverage symmetric and bounded when the two AA transitions overlap', () => {
    const aa = 1.25 * Math.SQRT2;
    for (const width of [1, 2, 6]) {
      for (let x = -PADDING; x <= width + PADDING; x += 0.125) {
        const value = coverage(x, width, aa);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
        expect(value).toBeCloseTo(coverage(width - x, width, aa), 10);
      }
      expect(coverage(-PADDING, width, aa)).toBe(0);
      expect(coverage(width + PADDING, width, aa)).toBe(0);
    }
    expect(coverage(0.5, 1, aa)).toBeGreaterThan(0.5);
    expect(coverage(3, 6, aa)).toBe(1);
    expect(coverage(0, 6, aa)).toBeCloseTo(0.5);
  });
});
