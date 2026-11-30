// The depth of the decor. A piece of decor is a flat picture; the relief wants to know how far each of its pixels
// stands out of the wall. That is a second picture of the piece, a depth picture, made here from its shape by a rule
// its kind names (KINDS, `relief`): the further a pixel is inside the outline, the further out it stands, as the
// section of a column (round) or as a flat face with bevelled edges (square). The depth pictures of a level's decor
// are painted into one depth map of the room, as its pictures are painted into the backdrop.
import { KINDS, type Relief } from '../level/kinds';
import type { Level } from '../level/tiled';
import type { Assets } from './assets';
import { paintWallDecor } from './scene';

export type Profile = 'round' | 'square';
/** A grey step of a depth picture is an eighth of a pixel of depth. */
export const DEPTH_UNIT = 8;
// How far inside the outline a round piece reaches its full depth, and a square one (its bevel), in pixels.
const ROUND_IN = 14, BEVEL = 4;

/**
 * How far each pixel of a shape stands out, in pixels (0 where the shape is not, `out` at most). `mask` is the shape,
 * row by row (1 where the piece is). The small holes of a picture (the joints of the stone) are the piece's.
 */
export function heights(mask: Uint8Array, w: number, h: number, profile: Profile, out: number): Float32Array {
  // The holes: a clear pixel with the piece within three pixels on both sides of it, or above and below it.
  let m = mask.slice();
  for (let pass = 0; pass < 2; pass++) {
    const n = m.slice(), has = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (m[y * w + x]) continue;
      const near = (dx: number, dy: number): boolean => has(x + dx, y + dy) || has(x + 2 * dx, y + 2 * dy) || has(x + 3 * dx, y + 3 * dy);
      if ((near(-1, 0) && near(1, 0)) || (near(0, -1) && near(0, 1))) n[y * w + x] = 1;
    }
    m = n;
  }
  // How far inside the outline, in pixels: two sweeps, a straight step 1, a diagonal one 1.4.
  const d = new Float32Array(w * h), at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = m[y * w + x] ? Math.min(1e6, at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4) : 0;
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) if (m[y * w + x]) d[y * w + x] = Math.min(d[y * w + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
  const rise = (inside: number): number => {
    if (profile === 'square') return Math.min(inside, BEVEL) / BEVEL;
    const u = Math.min(inside, ROUND_IN) / ROUND_IN;
    return Math.sqrt(1 - (1 - u) * (1 - u));
  };
  return d.map(inside => (inside > 0 ? out * rise(inside) : 0));
}

/**
 * How far each pixel of a picture (rgba, row by row) stands out, made piece by piece: each piece its box, its section,
 * how far; if `warm`, only what is warmer than blue in its box (wood, brass; not the cold wall painted behind). Where
 * two pieces meet, the one that stands out further.
 */
export function partsHeights(rgba: Uint8ClampedArray, w: number, h: number, parts: readonly { at: readonly [number, number, number, number]; profile: Profile; out: number; warm?: boolean }[]): Float32Array {
  const all = new Float32Array(w * h);
  for (const p of parts) {
    const [px, py, pw, ph] = p.at, mask = new Uint8Array(w * h);
    for (let y = Math.max(0, py); y < Math.min(h, py + ph); y++) for (let x = Math.max(0, px); x < Math.min(w, px + pw); x++) {
      const i = (y * w + x) * 4;
      if (rgba[i + 3] > 40 && (!p.warm || rgba[i] > rgba[i + 2] - 12)) mask[y * w + x] = 1;      // the wall behind is plainly blue; dark wood is near grey
    }
    const deep = heights(mask, w, h, p.profile, p.out);
    for (let i = 0; i < w * h; i++) if (deep[i] > all[i]) all[i] = deep[i];
  }
  return all;
}

const made = new Map<string, HTMLCanvasElement>();

/** The depth picture of a piece of decor (a part of an image), made once: grey, DEPTH_UNIT steps a pixel of depth, clear where the piece is not. */
export function depthPicture(image: CanvasImageSource, key: string, src: readonly [number, number, number, number], relief: Relief): HTMLCanvasElement {
  const name = `${key}:${src.join(',')}:${JSON.stringify(relief)}`, kept = made.get(name);
  if (kept) return kept;
  const [sx, sy, w, h] = src, canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), k = canvas.getContext('2d', { willReadFrequently: true })!;
  k.drawImage(image, sx, sy, w, h, 0, 0, w, h);
  const im = k.getImageData(0, 0, w, h), mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = im.data[i * 4 + 3] > 40 ? 1 : 0;
  const deep = 'parts' in relief ? partsHeights(im.data, w, h, relief.parts) : heights(mask, w, h, relief.profile, relief.out);
  for (let i = 0; i < w * h; i++) { const v = Math.min(255, Math.round(deep[i] * DEPTH_UNIT)); im.data.set([v, v, v, deep[i] > 0 ? 255 : 0], i * 4); }
  k.putImageData(im, 0, 0);
  made.set(name, canvas);
  return canvas;
}

/** How far a decor's shadow on the wall can fall from it, in pixels: the relief looks for shadows only so near decor. */
export const NEAR = 54;

/** Marks in the green of a depth map where decor that stands out is within `reach` pixels (255), and not (0): a square round each, two sweeps. */
function markNear(canvas: HTMLCanvasElement, reach: number): void {
  const W = canvas.width, H = canvas.height, k = canvas.getContext('2d', { willReadFrequently: true })!, im = k.getImageData(0, 0, W, H), d = im.data;
  const across = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { if (d[(y * W + x) * 4] > 0) last = x; if (x - last <= reach) across[y * W + x] = 1; } last = 1e9; for (let x = W - 1; x >= 0; x--) { if (d[(y * W + x) * 4] > 0) last = x; if (last - x <= reach) across[y * W + x] = 1; } }
  for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (across[y * W + x]) last = y; d[(y * W + x) * 4 + 1] = y - last <= reach ? 255 : 0; } last = 1e9; for (let y = H - 1; y >= 0; y--) { if (across[y * W + x]) last = y; if (last - y <= reach) d[(y * W + x) * 4 + 1] = 255; } }
  for (let i = 0; i < W * H; i++) d[i * 4 + 3] = 255;
  k.globalCompositeOperation = 'copy'; k.putImageData(im, 0, 0);
}

/** The depth map of a room: black (the wall), and the depth picture of each piece of decor that has one, where the piece is painted. */
export function paintDepths(level: Level, assets: Assets): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: level.width, height: level.height }), k = canvas.getContext('2d')!;
  k.fillStyle = '#000'; k.fillRect(0, 0, level.width, level.height);
  k.globalCompositeOperation = 'lighten';                 // where two pieces meet, the one that stands out further
  const painted = new Map<string, typeof level.objects>();
  for (const o of level.objects) {
    const kind = KINDS[o.kind];
    if (!kind || kind.role !== 'decor' || !('relief' in kind) || !kind.relief) continue;
    if ('image' in kind) k.drawImage(depthPicture(assets.image(kind.image), kind.image, kind.src, kind.relief), o.x - kind.anchor[0], o.y - kind.anchor[1]);
    else if ('painter' in kind) painted.set(o.kind, [...(painted.get(o.kind) ?? []), o]);
  }
  // The decor drawn by code: each kind's pieces drawn alone on a clear sheet; their shape is what the sheet holds.
  const W = level.width, H = level.height;
  for (const [name, pieces] of painted) {
    const relief = (KINDS[name] as { relief: Relief }).relief;
    if ('parts' in relief) continue;                    // pieces are for pictures
    const sheet = Object.assign(document.createElement('canvas'), { width: W, height: H }), sk = sheet.getContext('2d', { willReadFrequently: true })!;
    for (const o of pieces) paintWallDecor(sk, o, assets.image('tiles'));
    const im = sk.getImageData(0, 0, W, H), mask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) mask[i] = im.data[i * 4 + 3] > 40 ? 1 : 0;
    const deep = heights(mask, W, H, relief.profile, relief.out);
    for (let i = 0; i < W * H; i++) { const v = Math.min(255, Math.round(deep[i] * DEPTH_UNIT)); im.data.set([v, v, v, deep[i] > 0 ? 255 : 0], i * 4); }
    sk.putImageData(im, 0, 0);
    k.drawImage(sheet, 0, 0);
  }
  markNear(canvas, NEAR);
  return canvas;
}
