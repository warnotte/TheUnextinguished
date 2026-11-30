// The relief sets the room in planes (the wall, the standing decor, the ladders, the stone in front, each as
// big as the room and drawn only where its pixels are), and raises the stone of the grid into blocks: a face on
// each side where the stone stops, so that a block has a top, an underside and sides; its front is the stone's plane.
import { describe, expect, it } from 'vitest';
import { blocks, PLANE_FACES } from '../../src/render/relief';
import { AIR, Grid, LADDER, PLATFORM, STONE } from '../../src/sim/grid';

const FLOATS = 8, PER_FACE = 6 * FLOATS;
const faces = (cells: number[], cols: number, rows: number) => blocks(new Grid(cols, rows, Uint8Array.from(cells))).length / PER_FACE;

describe('the stone in relief', () => {
  it('is the planes alone where there is no stone', () => {
    expect(faces([AIR, AIR, AIR, AIR], 2, 2)).toBe(PLANE_FACES);
  });

  it('gives a stone alone in the air its top, underside and two sides', () => {
    expect(faces([AIR, AIR, AIR, AIR, STONE, AIR, AIR, AIR, AIR], 3, 3)).toBe(PLANE_FACES + 4);
  });

  it('hides the faces between two stones side by side: one top and one underside each, the sides only at the ends', () => {
    expect(faces([AIR, AIR, AIR, AIR, AIR, STONE, STONE, AIR, AIR, AIR, AIR, AIR], 4, 3)).toBe(PLANE_FACES + 2 * 2 + 2);
  });

  it('folds the game\'s picture of a block round its top edge: its top reads the block downwards from its top row', () => {
    const data = blocks(new Grid(3, 3, Uint8Array.from([AIR, AIR, AIR, AIR, STONE, AIR, AIR, AIR, AIR])));
    const top = data.slice(PLANE_FACES * PER_FACE, (PLANE_FACES + 1) * PER_FACE);   // the planes, then the top
    for (let v = 0; v < 6; v++) {
      expect(top[v * FLOATS + 1]).toBe(-16);                             // at the height of the top of the cell
      expect(top[v * FLOATS + 4]).toBe(16);                              // reading from the top row of the picture
      expect([top[v * FLOATS + 6], top[v * FLOATS + 7]]).toEqual([0, 15]); // downwards, over the cell
    }
  });

  it('sets the planes at their depths: the wall at the back, the standing decor, the ladders where their climber is, the stone in front', () => {
    const data = blocks(new Grid(2, 2, Uint8Array.from([AIR, LADDER, AIR, LADDER])));
    expect(data.length / PER_FACE).toBe(PLANE_FACES);
    const at = (f: number) => ({ z: data[f * PER_FACE + 2], as: data[f * PER_FACE + 5] });
    expect(at(0)).toEqual({ z: -56, as: 2 });                                   // the wall
    expect(at(1)).toEqual({ z: -16, as: -2 });                                  // the standing decor, its front slice
    const ladder = [...Array(PLANE_FACES).keys()].map(at).find(f => f.as === -3);
    expect(ladder).toEqual({ z: 4, as: -3 });                                   // the ladders, one sheet
    expect(at(PLANE_FACES - 1).z).toBeLessThan(26);                             // the stone's slices, from the front backwards
    expect(Math.max(...[...Array(PLANE_FACES).keys()].map(f => at(f).z))).toBe(26);
  });

  it('gives the standing decor and the stone a thickness: slices from the front backwards, each darker', () => {
    const data = blocks(new Grid(1, 1, Uint8Array.from([AIR])));
    const standing = [...Array(PLANE_FACES).keys()].map(f => ({ z: data[f * PER_FACE + 2], as: data[f * PER_FACE + 5] })).filter(f => f.as <= -2 && f.as > -2.5);
    expect(standing.length).toBeGreaterThan(3);
    for (let i = 1; i < standing.length; i++) { expect(standing[i].z).toBeLessThan(standing[i - 1].z); expect(standing[i].as).toBeLessThan(standing[i - 1].as); }
    expect(standing[standing.length - 1].as).toBeGreaterThan(-2.4);              // still read as the standing decor
  });

  it('raises a platform as a ledge, not a slab: its face, its top, its underside and its back, short of the wall', () => {
    expect(faces([AIR, AIR, AIR, AIR, PLATFORM, AIR, AIR, AIR, AIR], 3, 3)).toBe(PLANE_FACES + 4);
    const data = blocks(new Grid(3, 3, Uint8Array.from([AIR, AIR, AIR, AIR, PLATFORM, AIR, AIR, AIR, AIR])));
    const zs: number[] = [];
    for (let i = PLANE_FACES * PER_FACE; i < data.length; i += FLOATS) zs.push(data[i + 2]);
    expect(Math.min(...zs)).toBeGreaterThan(-56 + 20);     // the wall is at -56: the ledge stops well before it
  });

  it('raises the hills along the line the walkers follow, down to the stone under them', () => {
    const grid = new Grid(2, 3, Uint8Array.from([AIR, AIR, AIR, AIR, STONE, STONE]));
    grid.terrain = new Float32Array(32).fill(NaN);
    for (let x = 4; x < 9; x++) grid.terrain[x] = 30 - x;               // a slope from x 4 to 8
    const data = blocks(grid), hill = data.slice(PER_FACE * (PLANE_FACES + 2));   // after the planes and the tops of the two stones of the floor
    expect(hill.length / PER_FACE).toBe(2);                              // two steps of 2 px: a top each (their face is the stone's plane)
    expect(hill[1]).toBe(-(30 - 4));                                      // the top follows the line: at x 4
    expect(hill[FLOATS + 1]).toBe(-(30 - 6));                             // and at x 6
  });

  it('lays the surface of the water across the room, at its height, from the front to the wall', () => {
    const plain = blocks(new Grid(2, 2, Uint8Array.from([AIR, AIR, AIR, AIR])));
    const wet = blocks(new Grid(2, 2, Uint8Array.from([AIR, AIR, AIR, AIR])), 20);
    expect((wet.length - plain.length) / PER_FACE).toBe(1);
    const surface = wet.slice(plain.length);
    for (let v = 0; v < 6; v++) { expect(surface[v * FLOATS + 1]).toBe(-20); expect(surface[v * FLOATS + 5]).toBe(-4); }
    expect(new Set([0, 1, 2, 3, 4, 5].map(v => surface[v * FLOATS + 2]))).toEqual(new Set([26, -56]));
  });
});
