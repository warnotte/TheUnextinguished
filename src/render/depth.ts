// The depth of the decor. A piece of decor is a flat picture; the relief wants to know how far each of its pixels
// stands out of the wall. That is a second picture of the piece, a depth picture, made here from its shape by a rule
// its kind names (KINDS, `relief`): the further a pixel is inside the outline, the further out it stands, as the
// section of a column (round) or as a flat face with bevelled edges (square). The depth pictures of a level's decor
// are painted into one depth map of the room, as its pictures are painted into the backdrop.
import { KINDS } from '../level/kinds';
import type { Level } from '../level/tiled';
import type { Assets } from './assets';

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

const made = new Map<string, HTMLCanvasElement>();

/** The depth picture of a piece of decor (a part of an image), made once: grey, DEPTH_UNIT steps a pixel of depth, clear where the piece is not. */
export function depthPicture(image: CanvasImageSource, key: string, src: readonly [number, number, number, number], profile: Profile, out: number): HTMLCanvasElement {
  const name = `${key}:${src.join(',')}:${profile}:${out}`, kept = made.get(name);
  if (kept) return kept;
  const [sx, sy, w, h] = src, canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), k = canvas.getContext('2d', { willReadFrequently: true })!;
  k.drawImage(image, sx, sy, w, h, 0, 0, w, h);
  const im = k.getImageData(0, 0, w, h), mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = im.data[i * 4 + 3] > 40 ? 1 : 0;
  const deep = heights(mask, w, h, profile, out);
  for (let i = 0; i < w * h; i++) { const v = Math.min(255, Math.round(deep[i] * DEPTH_UNIT)); im.data.set([v, v, v, deep[i] > 0 ? 255 : 0], i * 4); }
  k.putImageData(im, 0, 0);
  made.set(name, canvas);
  return canvas;
}

/** The depth map of a room: black (the wall), and the depth picture of each piece of decor that has one, where the piece is painted. */
export function paintDepths(level: Level, assets: Assets): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: level.width, height: level.height }), k = canvas.getContext('2d')!;
  k.fillStyle = '#000'; k.fillRect(0, 0, level.width, level.height);
  k.globalCompositeOperation = 'lighten';                 // where two pieces meet, the one that stands out further
  for (const o of level.objects) {
    const kind = KINDS[o.kind];
    if (!kind || !('image' in kind) || !('relief' in kind) || !kind.relief) continue;
    k.drawImage(depthPicture(assets.image(kind.image), kind.image, kind.src, kind.relief.profile, kind.relief.out), o.x - kind.anchor[0], o.y - kind.anchor[1]);
  }
  return canvas;
}
