// The relief of the painted stone: the room as the game paints it, its brightness taken for a height, gives at
// each pixel the way the stone faces; the light laid by the graphics card (lightgl.ts) brings it out under the lamps.

/**
 * The slope of a painted room at each pixel, made from its brightness taken for a height: x and y of the slope in
 * red and green (half grey is flat), its height out of the wall in blue. Where nothing is painted, flat.
 */
export function normalMap(room: HTMLCanvasElement): HTMLCanvasElement {
  const W = room.width, H = room.height, src = room.getContext('2d')!.getImageData(0, 0, W, H).data;
  const height = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) height[i] = src[i * 4 + 3] < 8 ? 0 : (0.3 * src[i * 4] + 0.59 * src[i * 4 + 1] + 0.11 * src[i * 4 + 2]) / 255;
  const out = new ImageData(W, H), o = out.data, at = (x: number, y: number): number => height[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  const STEEP = 2.2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
    const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
    let nx = -dx * STEEP, ny = -dy * STEEP, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * W + x) * 4;
    o[i] = Math.round((nx * 0.5 + 0.5) * 255); o[i + 1] = Math.round((ny * 0.5 + 0.5) * 255); o[i + 2] = Math.round((nz * 0.5 + 0.5) * 255); o[i + 3] = 255;
  }
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  c.getContext('2d')!.putImageData(out, 0, 0);
  return c;
}
