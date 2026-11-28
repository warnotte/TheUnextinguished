// The race against one's own shade. The best run of a level is kept in the browser, pose by pose (where the
// hero was, which of his pictures he wore, which way he faced), and the next time the level is played it is
// shown again beside him, as a small pale light that goes where he went: he sees where he loses time. Poses
// are kept and not the keys pressed: what was seen is seen again whatever the dice of the game do this time.

import type { Store } from './records';

/** Poses kept a second. */
export const RATE = 30;
/** A run longer than this is not kept past it: seconds. */
const LONGEST = 600;
/** Where a level's best run is kept. */
const KEY = 'unextinguished.shade.';

/** Where the hero was (the middle of his feet), which picture of his he wore (its place in MONK_FRAMES), which way he faced. */
export interface Pose { x: number; y: number; frame: number; left: boolean }
/** A run: how long it took, and its poses, RATE of them a second from the first step of the level. */
export interface Run { time: number; poses: Pose[] }

/** Keeps the poses of the run being played, RATE of them a second by the clock of the level. */
export class Recorder {
  readonly poses: Pose[] = [];

  /** Told as often as one likes, with the clock of the level: it keeps what falls on its own beat. */
  sample(clock: number, pose: Pose): void {
    const slot = Math.min(Math.floor(clock * RATE + 1e-6), LONGEST * RATE - 1);
    if (slot < this.poses.length) return;
    // What it was not told (a machine that draws slowly) is the last pose, held.
    const held = this.poses[this.poses.length - 1] ?? pose;
    while (this.poses.length < slot) this.poses.push({ ...held });
    this.poses.push({ x: Math.round(pose.x), y: Math.round(pose.y), frame: pose.frame, left: pose.left });
  }
}

/** Where the shade of a run is at this moment of the level, between two of its poses; null once its run is over. */
export function poseAt(run: Run, clock: number): Pose | null {
  const at = clock * RATE, i = Math.floor(at);
  if (clock < 0 || i >= run.poses.length) return null;
  const a = run.poses[i], b = run.poses[i + 1] ?? a, k = at - i;
  // A jump from one place to another (a door, a fall caught up) is not slid through.
  const far = Math.abs(b.x - a.x) > 40 || Math.abs(b.y - a.y) > 40;
  return far ? a : { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, frame: a.frame, left: a.left };
}

// Five bytes a pose: x and y as two bytes each (they may be a little under nought), then the picture and the way faced.
const BYTES = 5;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63] + (i + 1 < bytes.length ? ALPHABET[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? ALPHABET[n & 63] : '=');
  }
  return out;
}

function fromBase64(text: string): Uint8Array | null {
  if (text.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(text)) return null;
  const pad = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0, out = new Uint8Array((text.length / 4) * 3 - pad);
  for (let i = 0, o = 0; i < text.length; i += 4) {
    const n = [0, 1, 2, 3].reduce((sum, k) => (sum << 6) | Math.max(0, ALPHABET.indexOf(text[i + k])), 0);
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

/** A run as text, to be kept. */
export function encodeRun(run: Run): string {
  const bytes = new Uint8Array(run.poses.length * BYTES);
  run.poses.forEach((p, i) => {
    const x = Math.round(p.x) & 0xffff, y = Math.round(p.y) & 0xffff, o = i * BYTES;
    bytes[o] = x & 255; bytes[o + 1] = x >> 8; bytes[o + 2] = y & 255; bytes[o + 3] = y >> 8;
    bytes[o + 4] = (p.frame & 127) | (p.left ? 128 : 0);
  });
  return JSON.stringify({ v: 1, t: run.time, p: toBase64(bytes) });
}

/** The run a text holds, or null if it holds none that can be read. */
export function decodeRun(text: string): Run | null {
  let kept: unknown = null;
  try { kept = JSON.parse(text); } catch { return null; }
  const o = (kept && typeof kept === 'object' ? kept : {}) as { v?: unknown; t?: unknown; p?: unknown };
  if (o.v !== 1 || typeof o.t !== 'number' || !(o.t > 0) || typeof o.p !== 'string') return null;
  const bytes = fromBase64(o.p);
  if (!bytes || bytes.length % BYTES !== 0) return null;
  const signed = (lo: number, hi: number): number => { const n = lo | (hi << 8); return n >= 0x8000 ? n - 0x10000 : n; };
  const poses: Pose[] = [];
  for (let i = 0; i < bytes.length; i += BYTES) poses.push({ x: signed(bytes[i], bytes[i + 1]), y: signed(bytes[i + 2], bytes[i + 3]), frame: bytes[i + 4] & 127, left: (bytes[i + 4] & 128) !== 0 });
  return { time: o.t, poses };
}

/** The best run kept for a level, if any. */
export function bestRun(store: Store, level: string): Run | null {
  const text = store.get(KEY + level);
  return text ? decodeRun(text) : null;
}

/** Keeps this run of a level if none is kept yet, or if it is faster than the one that is; says whether it was kept. */
export function keepBest(store: Store, level: string, run: Run): boolean {
  if (!run.poses.length || !(run.time > 0)) return false;
  const best = bestRun(store, level);
  if (best && best.time <= run.time) return false;
  store.set(KEY + level, encodeRun(run));
  return true;
}
