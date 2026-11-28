// How much the picture is worked on: all of it; lighter, on a machine that struggles; barer still, if that is
// not enough. The game finds out by itself, from how long its frames take, and never goes back up in a session.
import { describe, expect, it } from 'vitest';
import { BARE, FULL, LIGHT, nextDetail } from '../src/render/detail';
import { DEFAULT_OPTIONS, loadOptions } from '../src/options';
import { MAX_FRAME, stepsFor } from '../src/loop';
import { STEP } from '../src/sim/world';

describe('the detail of the picture', () => {
  it('stays whole on a machine that keeps up', () => {
    expect(nextDetail(FULL, { work: 3, between: 16.7, touch: false })).toBe(FULL);
    expect(nextDetail(FULL, { work: 5, between: 16.7, touch: true })).toBe(FULL);
  });

  it('goes down a step when the work of a frame takes too long', () => {
    expect(nextDetail(FULL, { work: 14, between: 30, touch: false })).toBe(LIGHT);
    expect(nextDetail(LIGHT, { work: 14, between: 30, touch: false })).toBe(BARE);
    expect(nextDetail(BARE, { work: 14, between: 30, touch: false })).toBe(BARE);
  });

  it('goes down on a phone whose frames come slowly, even when the work the game sees is short: the drawing is done elsewhere', () => {
    expect(nextDetail(FULL, { work: 3, between: 33, touch: true })).toBe(LIGHT);
  });

  it('does not take a computer whose frames are held back for a slow one: a tab in the background, a browser that is driven', () => {
    expect(nextDetail(FULL, { work: 3, between: 42, touch: false })).toBe(FULL);
  });
});

describe('the speed of the game on a slow machine', () => {
  it('stays true down to ten frames a second: a slow frame is caught up, not played slowly', () => {
    expect(MAX_FRAME).toBeGreaterThanOrEqual(0.1);
    const { steps } = stepsFor(0.08, 0);               // a frame of 80 ms
    expect(steps).toBe(Math.floor(0.08 / STEP + 1e-9));
  });

  it('still does not run away after a long halt', () => {
    expect(stepsFor(3, 0).steps).toBeLessThanOrEqual(Math.ceil(MAX_FRAME / STEP));
  });
});

describe('a first game on a screen that is touched', () => {
  const store = (kept: Record<string, string> = {}) => ({ get: (k: string) => kept[k] ?? null, set: (k: string, v: string) => { kept[k] = v; } });
  it('starts in the easy mode: fingers on glass are not keys', () => {
    expect(loadOptions(store(), true).difficulty).toBe('easy');
    expect(loadOptions(store(), false).difficulty).toBe('normal');
    expect(loadOptions(store()).difficulty).toBe(DEFAULT_OPTIONS.difficulty);
  });

  it('keeps what the player chose, once he has chosen', () => {
    expect(loadOptions(store({ 'unextinguished.options': '{"difficulty":"normal"}' }), true).difficulty).toBe('normal');
  });
});
