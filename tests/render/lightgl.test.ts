// The blur the graphics card softens the maps of the light with: the same as the canvas's, a Gaussian.
import { describe, expect, it } from 'vitest';
import { gaussian, pairs } from '../../src/render/lightgl';

describe('the blur of the light on the graphics card', () => {
  it('weighs its taps as a Gaussian of the deviation asked, three deviations out each way', () => {
    const w = gaussian(1.5);
    expect(w).toHaveLength(6);                                   // the middle, and five taps each way
    expect(w[1] / w[0]).toBeCloseTo(Math.exp(-1 / (2 * 1.5 * 1.5)), 6);
    expect(gaussian(6)).toHaveLength(19);
  });

  it('neither darkens nor brightens: its weights over both sides add up to one', () => {
    for (const sigma of [1.5, 6]) {
      const w = gaussian(sigma);
      expect(w[0] + 2 * w.slice(1).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    }
  });

  it('falls off from the middle', () => {
    const w = gaussian(6);
    for (let i = 1; i < w.length; i++) expect(w[i]).toBeLessThan(w[i - 1]);
  });

  it('read in pairs, weighs the same: the middle and the pairs add up to one, each pair between its two taps', () => {
    for (const sigma of [1.5, 3]) {
      const w = gaussian(sigma), p = pairs(sigma);
      expect(p.middle + 2 * p.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
      expect(p.weights).toHaveLength(Math.ceil((w.length - 1) / 2));
      p.offsets.forEach((o, i) => { expect(o).toBeGreaterThanOrEqual(1 + 2 * i); expect(o).toBeLessThanOrEqual(2 + 2 * i); });
    }
  });
});
