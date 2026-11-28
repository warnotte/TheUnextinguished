// The race against one's own shade: the best run of a level is kept, pose by pose, and shown again beside the
// hero the next time the level is played. Poses are kept, not keys: the same whatever the dice of the game do.
import { describe, expect, it } from 'vitest';
import { bestRun, decodeRun, encodeRun, keepBest, type Pose, poseAt, RATE, Recorder, type Run } from '../src/replay';

const store = (kept: Record<string, string> = {}) => ({ get: (k: string) => kept[k] ?? null, set: (k: string, v: string) => { kept[k] = v; }, kept });
const pose = (x: number, y = 100, frame = 3, left = false): Pose => ({ x, y, frame, left });
// A run that walks to the right, two pixels a sample, for so many seconds.
const walk = (seconds: number, time = seconds): Run => ({ time, poses: Array.from({ length: Math.round(seconds * RATE) }, (_, i) => pose(i * 2)) });

describe('the recorder', () => {
  it('keeps so many poses a second, however often it is told', () => {
    const r = new Recorder();
    for (let step = 0; step < 240; step++) r.sample(step / 120, pose(step));         // told 120 times a second, for two seconds
    expect(r.poses.length).toBe(2 * RATE);
    expect(r.poses[0].x).toBe(0);
    expect(r.poses[1].x).toBe(120 / RATE);
  });

  it('holds the last pose through what it was not told: a machine that draws slowly leaves no hole', () => {
    const r = new Recorder();
    r.sample(0, pose(10));
    r.sample(0.5, pose(50));                                                         // half a second later
    expect(r.poses.length).toBe(Math.floor(0.5 * RATE) + 1);
    expect(r.poses[1].x).toBe(10);
    expect(r.poses[r.poses.length - 1].x).toBe(50);
  });

  it('stops after ten minutes: a run that long is not one to race against', () => {
    const r = new Recorder();
    r.sample(0, pose(0)); r.sample(1000, pose(5));
    expect(r.poses.length).toBeLessThanOrEqual(600 * RATE);
  });
});

describe('a run kept', () => {
  it('comes back as it was written: places, pictures, the way faced', () => {
    const run: Run = { time: 12.345, poses: [pose(0, 144, 0), pose(1023, -5, 35, true), pose(3000, 479, 17)] };
    expect(decodeRun(encodeRun(run))).toEqual(run);
  });

  it('is nothing when what is kept cannot be read', () => {
    for (const bad of ['', 'nonsense', '{"v":1}', '{"v":1,"t":5,"p":"@@@"}', '{"v":99,"t":5,"p":""}']) expect(decodeRun(bad), bad).toBeNull();
  });

  it('is the best one: a first run is kept, a faster one takes its place, a slower one does not', () => {
    const s = store();
    expect(bestRun(s, 'salle3')).toBeNull();
    expect(keepBest(s, 'salle3', walk(2, 40))).toBe(true);
    expect(bestRun(s, 'salle3')?.time).toBe(40);
    expect(keepBest(s, 'salle3', walk(2, 55))).toBe(false);
    expect(bestRun(s, 'salle3')?.time).toBe(40);
    expect(keepBest(s, 'salle3', walk(2, 31.5))).toBe(true);
    expect(bestRun(s, 'salle3')?.time).toBe(31.5);
    expect(bestRun(s, 'crypte')).toBeNull();                                         // each level its own
  });

  it('is not kept when it holds nothing', () => {
    expect(keepBest(store(), 'salle3', { time: 10, poses: [] })).toBe(false);
  });
});

describe('the shade of the best run', () => {
  const run = walk(2);
  it('is where the run was at that moment, and between two poses, between their places', () => {
    expect(poseAt(run, 0)).toMatchObject({ x: 0 });
    expect(poseAt(run, 1)).toMatchObject({ x: RATE * 2 });
    expect(poseAt(run, 0.5 / RATE)?.x).toBeCloseTo(1);
  });

  it('is gone once its run is over', () => {
    expect(poseAt(run, 2.2)).toBeNull();
    expect(poseAt(run, -1)).toBeNull();
  });
});
