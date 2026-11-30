// The little films of the relief: the whole level as a model when one comes in, the view turning round a
// finishing blow. Their camera, worked out apart from any drawing.
import { describe, expect, it } from 'vitest';
import { bulletTime, easeRelief, INTRO, introWeight, mixPose, OUTRO, outroWeight, type Pose, viewFov, wholeView } from '../../src/render/cinema';

const pose = (over: Partial<Pose> = {}): Pose => ({ aim: [0, 0, 0], dist: 100, fov: 0.5, yaw: 0, pitch: 0, ...over });

describe('the camera of the little films', () => {
  it('blends two views: the one at 0, the other at 1, half way between them at a half', () => {
    const a = pose({ aim: [0, 0, 0], dist: 100, fov: 0.2, yaw: -0.4, pitch: 0.3 }), b = pose({ aim: [200, -100, 0], dist: 400, fov: 0.6, yaw: 0, pitch: 0.1 });
    expect(mixPose(a, b, 0)).toEqual(a);
    expect(mixPose(a, b, 1)).toEqual(b);
    const half = mixPose(a, b, 0.5);
    expect(half.aim).toEqual([100, -50, 0]);
    expect(half.fov).toBeCloseTo(0.4, 9);
    // What the view holds (its height where it looks) blends by its ratio; the distance follows from it and the width.
    const held = (p: Pose): number => p.dist * Math.tan(p.fov / 2);
    expect(held(half)).toBeCloseTo(Math.sqrt(held(a) * held(b)), 6);
  });

  it('never shows more than the wider of two views on the way from one to the other, however narrow one is', () => {
    // From the model (near, wide) to the flat game (very far, very narrow): the picture only grows, it does not draw back first.
    const model = pose({ dist: 1500, fov: 34 * Math.PI / 180 }), game = pose({ dist: 180 / Math.tan(viewFov(0) / 2), fov: viewFov(0) });
    const held = (p: Pose): number => p.dist * Math.tan(p.fov / 2);
    let last = held(model);
    for (let w = 0.05; w < 1; w += 0.05) { const h = held(mixPose(model, game, w)); expect(h).toBeLessThanOrEqual(last + 1e-6); last = h; }
  });

  it('is flat to a fraction of a pixel at its flat end: what is 56 px behind sits where the flat game draws it', () => {
    const dist = 180 / Math.tan(viewFov(0) / 2);
    expect(180 * 56 / (dist + 56)).toBeLessThan(1 / 3);       // at the top and bottom edges of the picture, in its pixels
    expect(viewFov(1)).toBeCloseTo(36 * Math.PI / 180, 9);    // in relief, as wide as it was
  });

  it('goes back to flat in a time that ends, and comes into relief as before', () => {
    let k = 1, t = 0;
    while (k > 0 && t < 10) { k = easeRelief(k, false, 1 / 60); t += 1 / 60; }
    expect(k).toBe(0);
    expect(t).toBeLessThan(1.6);
    expect(t).toBeGreaterThan(0.8);                            // not a cut either
    expect(easeRelief(0, true, 1 / 60)).toBeCloseTo(1.6 / 60, 9);
    expect(easeRelief(0.5, true, 1 / 60)).toBeCloseTo(0.5 + 0.5 * 1.6 / 60, 9);
    expect(easeRelief(0.2, false, 5)).toBe(0);                 // a long frame does not send it below flat
  });

  it('shows a level much wider than high by its height, looking along it where asked', () => {
    const v = wholeView(3840, 368, 16 / 9, 900);
    expect(v.aim[0]).toBe(900);
    const halfHigh = Math.tan(v.fov / 2) * v.dist;
    expect(halfHigh).toBeGreaterThanOrEqual(368 / 2);
    expect(halfHigh * 16 / 9).toBeLessThan(3840 / 2);             // not the whole of it: it would be a thread
  });

  it('frames a whole level, wide or tall, in the view, seen from above and aside', () => {
    for (const [w, h] of [[1280, 480], [960, 400], [640, 1600]]) {
      const v = wholeView(w, h, 16 / 9);
      expect(v.aim).toEqual([w / 2, -h / 2, 0]);
      const halfHigh = Math.tan(v.fov / 2) * v.dist, halfWide = halfHigh * 16 / 9;
      expect(halfWide).toBeGreaterThanOrEqual(w / 2);
      expect(halfHigh).toBeGreaterThanOrEqual(h / 2);
      expect(v.yaw).toBeLessThan(-0.2);
      expect(v.pitch).toBeGreaterThan(0.15);
    }
  });

  it('holds on the model, then comes down to the game, all of it in a few seconds', () => {
    expect(introWeight(0)).toBe(0);
    expect(introWeight(INTRO.hold)).toBe(0);
    expect(introWeight(INTRO.hold + INTRO.fly)).toBe(1);
    expect(introWeight(99)).toBe(1);
    let last = 0;
    for (let t = 0; t <= INTRO.hold + INTRO.fly; t += 0.05) { const w = introWeight(t); expect(w).toBeGreaterThanOrEqual(last); last = w; }
    expect(INTRO.hold + INTRO.fly).toBeLessThan(5);
  });

  it('leaving a level won, goes from the game back to the model, after a breath, and stays on it', () => {
    expect(outroWeight(0)).toBe(1);
    expect(outroWeight(OUTRO.hold)).toBe(1);
    expect(outroWeight(OUTRO.hold + OUTRO.fly)).toBe(0);
    expect(outroWeight(60)).toBe(0);
    let last = 1;
    for (let t = 0; t <= OUTRO.hold + OUTRO.fly; t += 0.05) { const w = outroWeight(t); expect(w).toBeLessThanOrEqual(last); last = w; }
  });

  it('turns round a finishing blow as much as the game closes in on it, and not at all when it does not', () => {
    expect(bulletTime(1, 1.5)).toBe(0);
    expect(bulletTime(1.5, 1.5)).toBe(1);
    expect(bulletTime(1.25, 1.5)).toBeCloseTo(0.5, 9);
    expect(bulletTime(2, 1.5)).toBe(1);
  });
});
