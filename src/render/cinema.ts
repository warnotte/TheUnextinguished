// The little films of the relief, played while the game waits or slows: when one comes into a level, the whole level
// seen as a model from above and aside, the view then coming down to the hero, where the game begins; and on a
// finishing blow, the view turning round it while the game is slowed. Here is only their camera: where it looks
// from, and how it hands over to the game's own. The game's rules are not touched: the level waits for the hero's
// first move anyway, and a finishing blow is slowed anyway. And when a level is won, the view draws back from the
// game to the model, behind the time it was won in, and stays on it, until the next level.

/** A view: what it looks at (x, y up, z towards the eye), how far from it, how wide (radians), how far turned aside and down. */
export interface Pose { aim: [number, number, number]; dist: number; fov: number; yaw: number; pitch: number }

/** The coming in: so long on the model (seconds), so long coming down to the game; a key brings it down so many times faster. */
export const INTRO = { hold: 1.2, fly: 3.0, hurry: 5 } as const;

/**
 * How wide the view is (degrees): in relief, and at its flat end. Flat, it is so narrow, and so the eye so far, that
 * what is behind or before the picture's plane sits where the flat game draws it, to a fraction of a pixel: the
 * relief can then hand over to the flat game without a jump.
 */
export const FOV = { flat: 0.6, deep: 36 } as const;

/** The width of the view (radians) as the relief comes in: `e` from 0 (the flat game) to 1 (the relief). */
export function viewFov(e: number): number { return ((FOV.flat + (FOV.deep - FOV.flat) * e) * Math.PI) / 180; }

/**
 * How much of the relief is seen (0 flat, 1 in relief) `dt` seconds later. It comes in ever more slowly, as a thing
 * that settles; it goes out the same way but never slower than a pace that ends: the flat game is reached, and
 * exactly, in a little over a second.
 */
export function easeRelief(k: number, on: boolean, dt: number): number {
  const step = ((on ? 1 : 0) - k) * Math.min(1, dt * 1.6);
  return on ? k + step : Math.max(0, k + Math.min(step, -dt * 0.45));
}

/**
 * A view between two: `a` at 0, `b` at 1. What the view holds (its height where it looks) goes by its ratio, so that
 * the move is even from wide to close; the distance follows from it and from the width of view, so that a very narrow
 * view (the flat game's) does not make the picture draw back on the way.
 */
export function mixPose(a: Pose, b: Pose, w: number): Pose {
  if (w <= 0) return a;
  if (w >= 1) return b;
  const lerp = (x: number, y: number): number => x + (y - x) * w;
  const held = (p: Pose): number => p.dist * Math.tan(p.fov / 2), fov = lerp(a.fov, b.fov);
  return {
    aim: [lerp(a.aim[0], b.aim[0]), lerp(a.aim[1], b.aim[1]), lerp(a.aim[2], b.aim[2])],
    dist: Math.exp(lerp(Math.log(held(a)), Math.log(held(b)))) / Math.tan(fov / 2),
    fov, yaw: lerp(a.yaw, b.yaw), pitch: lerp(a.pitch, b.pitch),
  };
}

/** A level so much wider than high is not shown whole: the model would be a thread. The view travels along it. */
export const PANORAMA = 4;

/**
 * The whole level as a model, its middle in the middle of the view, all of it inside, seen from above and aside.
 * A level wider than PANORAMA times its height shows its height only, the view looking at `along` (x).
 */
export function wholeView(width: number, height: number, aspect: number, along = width / 2): Pose {
  const fov = (34 * Math.PI) / 180, wide = width / height > PANORAMA;
  const half = wide ? height * 0.75 : Math.max(height / 2, width / 2 / aspect) * (width / height > aspect ? 1.24 : 1.08);   // a wide one turned aside comes nearer at its end
  return { aim: [wide ? along : width / 2, -height / 2, 0], dist: half / Math.tan(fov / 2), fov, yaw: wide ? -0.38 : -0.5, pitch: 0.3 };
}

/** How far the coming in has handed over to the game, `t` seconds after it began: 0 on the model, 1 in the game. */
export function introWeight(t: number): number {
  const u = Math.max(0, Math.min(1, (t - INTRO.hold) / INTRO.fly));
  return u * u * u * (u * (u * 6 - 15) + 10);
}

/** Leaving a level won: so long on the game (seconds), so long drawing back to the model, where the view then stays. */
export const OUTRO = { hold: 0.6, fly: 3.2 } as const;

/** How much of the game is still seen, `t` seconds after the level was won: 1 in the game, 0 on the model. */
export function outroWeight(t: number): number {
  const u = Math.max(0, Math.min(1, (t - OUTRO.hold) / OUTRO.fly));
  return 1 - u * u * u * (u * (u * 6 - 15) + 10);
}

/** How far the view turns round a finishing blow: as much as the game closes in on it (`zoom`, up to `most`). */
export function bulletTime(zoom: number, most: number): number {
  return Math.max(0, Math.min(1, (zoom - 1) / (most - 1)));
}
