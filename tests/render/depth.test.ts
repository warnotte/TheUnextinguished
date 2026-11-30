// How far a piece of decor stands out of the wall, worked out from its shape alone.
import { describe, expect, it } from 'vitest';
import { heights } from '../../src/render/depth';

// A shape from rows of text: '#' is the decor, '.' is clear.
const shape = (rows: string[]): { mask: Uint8Array; w: number; h: number } => ({ mask: Uint8Array.from(rows.join(''), c => (c === '#' ? 1 : 0)), w: rows[0].length, h: rows.length });
const bar = (wide: number, high: number): string[] => Array.from({ length: high }, () => '..' + '#'.repeat(wide) + '..');

describe('the depth of a piece of decor', () => {
  it('is nothing where the decor is not, little at its edge, most in its middle', () => {
    const { mask, w, h } = shape(bar(30, 40)), out = heights(mask, w, h, 'round', 20);
    const at = (x: number, y: number): number => out[y * w + x];
    expect(at(0, 20)).toBe(0);
    expect(at(2, 20)).toBeGreaterThan(0);
    expect(at(2, 20)).toBeLessThan(at(6, 20));
    expect(at(17, 20)).toBeCloseTo(20, 1);
    expect(Math.max(...out)).toBeLessThanOrEqual(20);
  });

  it('round, rises as the section of a column does: fast at the edge, level in the middle', () => {
    const { mask, w, h } = shape(bar(30, 40)), out = heights(mask, w, h, 'round', 20), row = (x: number): number => out[20 * w + x];
    expect(row(4) - row(2)).toBeGreaterThan(row(16) - row(14));
  });

  it('square, is a flat face with bevelled edges', () => {
    const { mask, w, h } = shape(bar(30, 40)), out = heights(mask, w, h, 'square', 20), row = (x: number): number => out[20 * w + x];
    expect(row(8)).toBeCloseTo(20, 1);
    expect(row(17)).toBeCloseTo(20, 1);
    expect(row(2)).toBeLessThan(10);
  });

  it('takes the small holes of a picture (the joints of the stone) for the decor, not for its edge', () => {
    const rows = bar(30, 40);
    rows[20] = rows[20].slice(0, 16) + '..' + rows[20].slice(18);
    const { mask, w, h } = shape(rows), out = heights(mask, w, h, 'round', 20);
    expect(out[20 * w + 16]).toBeGreaterThan(15);
    expect(out[19 * w + 16]).toBeGreaterThan(15);
  });
});
