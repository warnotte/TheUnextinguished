// The light laid on the picture by the graphics card. An experiment: the maps of the light are still drawn by
// the canvas (each lamp inside what it can see, the shadows of the bodies cut out of it), but everything done
// with them afterwards (softening them, adding them up, multiplying the picture, the stone lit past its colour
// near a flame, the edge of the floors that catches the light, the light that hangs in the air) is done here,
// in a few passes of a shader, instead of a dozen passes of the canvas with its filters and its blend modes,
// which cost a phone dear. The result is meant to be the same picture: see lighting.ts for what each step is.
//
// One context serves every level (a page may hold only a few): a level hands it its grid when it first draws.
// Should anything fail (no WebGL, a context lost, a picture the browser will not hand over), `ok` turns false
// and the canvas takes the light back.

import { VIEW_H, VIEW_W } from './camera';
import { TILE } from '../sim/grid';

/** Which of the two lays the light: the graphics card (the experiment), or the canvas. Changed by the page. */
export const lightMode = { gl: true, bumps: true };
/** How much the relief of the stone shows under the lamps, and how high over the wall a lamp is taken to be (px). */
const BUMPS = { strength: 0.7, height: 22, lamps: 16 } as const;

/**
 * The same blur read in pairs: the card's own interpolation between two neighbouring texels reads both at once,
 * if read at the right place between them. The middle's weight, then each pair's weight and its distance.
 */
export function pairs(sigma: number): { middle: number; weights: number[]; offsets: number[] } {
  const w = gaussian(sigma), weights: number[] = [], offsets: number[] = [];
  for (let k = 1; k < w.length; k += 2) {
    const a = w[k], b = w[k + 1] ?? 0;
    weights.push(a + b); offsets.push((k * a + (k + 1) * b) / (a + b));
  }
  return { middle: w[0], weights, offsets };
}

/** The weights of a blur of standard deviation `sigma`, from the middle outwards, adding up to one over both sides. */
export function gaussian(sigma: number): number[] {
  const reach = Math.ceil(sigma * 3), w: number[] = [];
  for (let i = 0; i <= reach; i++) w.push(Math.exp(-(i * i) / (2 * sigma * sigma)));
  const sum = w.reduce((s, x, i) => s + (i ? 2 * x : x), 0);
  return w.map(x => x / sum);
}

/** What the canvas hands over for one frame. */
export interface LightFrame {
  picture: HTMLCanvasElement;              // the picture before the light
  fire: HTMLCanvasElement;                 // what the lamps of fire add, on black, at a RES-th of the size
  cool: HTMLCanvasElement;                 // what the cool lamps add
  base: HTMLCanvasElement;                 // the ambient light, the moon out of doors; its alpha cut by the deep shadows of the bodies
  camX: number; camY: number;
  margin: number; res: number;
  soft: number; airSoft: number;           // the blurs: of the maps, of the light in the air, in px of the maps
  over: number; wash: number; coolWash: number; sheen: number; wet: boolean;
  /** The relief of the painted room (bumps.ts), and the lamps of the frame: the stone brought out under them. */
  normals: HTMLCanvasElement | null;
  lamps: readonly { x: number; y: number; radius: number; strength: number; color: readonly number[] }[];
}

const HEAD = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
const VERTEX = `attribute vec2 a_pos; void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

// A blur along one direction, read in pairs, of a texture or (TWO) of the sum of two, clamped. It works in the
// texels of what it writes: what it reads may be larger (the light in the air is written at half its size).
// Outside what it reads is black.
const blurShader = (count: number, two: boolean): string => `${HEAD}
#define PAIRS ${count}
uniform sampler2D u_a;
${two ? 'uniform sampler2D u_b;' : ''}
uniform vec2 u_out;
uniform vec2 u_dir;
uniform float u_w0;
uniform float u_w[PAIRS];
uniform float u_o[PAIRS];
uniform float u_flip;       // 1: written to the page's canvas, its rows from the top of the viewport
uniform vec2 u_origin;
vec4 at(vec2 p) {
  if (p.x < 0.0 || p.y < 0.0 || p.x > u_out.x || p.y > u_out.y) return vec4(0.0);
  vec2 uv = p / u_out;
  return ${two ? 'min(texture2D(u_a, uv) + texture2D(u_b, uv), 1.0)' : 'texture2D(u_a, uv)'};
}
void main() {
  vec2 p = gl_FragCoord.xy - u_origin;
  if (u_flip > 0.5) p.y = u_out.y - p.y;
  vec4 s = at(p) * u_w0;
  for (int i = 0; i < PAIRS; i++) { vec2 d = u_dir * u_o[i]; s += (at(p + d) + at(p - d)) * u_w[i]; }
  gl_FragColor = s;
}`;

// At the size of the maps: the light that multiplies the picture, or the lamps of fire squared (their light close to the flame).
const COMBINE = `${HEAD}
uniform sampler2D u_base;
uniform sampler2D u_keep;
uniform sampler2D u_fire;
uniform sampler2D u_cool;
uniform vec2 u_size;
uniform float u_which;
void main() {
  vec2 uv = gl_FragCoord.xy / u_size;
  vec3 fire = texture2D(u_fire, uv).rgb;
  if (u_which > 0.5) { gl_FragColor = vec4(fire * fire, 1.0); return; }
  vec4 b = texture2D(u_base, uv);
  vec3 base = b.a > 0.0 ? b.rgb / b.a : vec3(0.0);
  gl_FragColor = vec4(min(base + fire + texture2D(u_cool, uv).rgb, 1.0) * texture2D(u_keep, uv).a, 1.0);
}`;

// At the size of the picture: the picture multiplied by the light, the stone lit past its colour near a flame,
// the air round a flame, the moon in the air, the edge of the floors.
const FINAL = `${HEAD}
uniform sampler2D u_pic;
uniform sampler2D u_lit;
uniform sampler2D u_hot;
uniform sampler2D u_cool;
uniform sampler2D u_grid;
uniform vec2 u_view;
uniform vec2 u_map;
uniform float u_margin;
uniform float u_originY;
uniform float u_over;
uniform float u_wash;
uniform float u_coolWash;
uniform float u_sheen;
uniform float u_wet;
uniform vec2 u_camTile;
uniform vec2 u_camIn;
uniform vec2 u_cells;
uniform sampler2D u_normals;
uniform vec2 u_room;
uniform vec2 u_cam;
uniform float u_bumps;
uniform vec4 u_lamp[${BUMPS.lamps}];
uniform vec3 u_glow[${BUMPS.lamps}];
// The stone brought out under the lamps: what faces a lamp more than flat stone would takes more of its light, what
// turns from it less. Flat stone is left as the light has it.
float bumps(vec2 p) {
  vec2 w = p + u_cam;
  vec3 n = texture2D(u_normals, (floor(w) + 0.5) / u_room).xyz * 2.0 - 1.0;
  n = normalize(vec3(n.xy, max(n.z, 0.2)));
  float more = 0.0;
  for (int i = 0; i < ${BUMPS.lamps}; i++) {
    float r = u_lamp[i].z;
    if (r <= 0.0) continue;
    vec3 d = vec3(u_lamp[i].xy - w, ${BUMPS.height.toFixed(1)});
    float q = clamp(1.0 - dot(d.xy, d.xy) / (r * r), 0.0, 1.0);
    vec3 l = normalize(d);
    more += dot(u_glow[i], vec3(0.33)) * q * q * (max(dot(n, l), 0.0) - l.z);
  }
  return clamp(1.0 + ${BUMPS.strength.toFixed(2)} * more, 0.82, 1.22);
}
float stone(vec2 c) { return step(0.5, texture2D(u_grid, (c + 0.5) / u_cells).r); }
// How much of the light the edge of the stone catches at this pixel: the line over a floor, and fainter the line under it.
float edge(vec2 p) {
  vec2 q = p + u_camIn, c = u_camTile + floor(q / ${TILE.toFixed(1)});
  float y = q.y - floor(q / ${TILE.toFixed(1)}).y * ${TILE.toFixed(1)};
  if (c.x < 0.0 || c.x >= u_cells.x) return 0.0;
  if (y > ${(TILE - 1.5).toFixed(1)}) { vec2 b = c + vec2(0.0, 1.0); return b.y >= 1.0 && b.y < u_cells.y ? stone(b) * (1.0 - stone(c)) : 0.0; }
  if (y < 0.5) return c.y >= 1.0 && c.y < u_cells.y ? 0.4 * stone(c) * (1.0 - stone(c - vec2(0.0, 1.0))) : 0.0;
  return 0.0;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, u_view.y - (gl_FragCoord.y - u_originY));
  vec3 pic = texture2D(u_pic, p / u_view).rgb;
  vec2 m = (p + u_margin) / u_map;
  vec3 lit = texture2D(u_lit, m).rgb, hot = texture2D(u_hot, m).rgb, cool = texture2D(u_cool, m).rgb;
  vec3 o = pic * lit;
  if (u_bumps > 0.5) o *= bumps(floor(p));
  o += u_over * pic * hot * (1.0 - o);
  o += u_wash * hot * (1.0 - o);
  o += u_coolWash * cool * (1.0 - o);
  float e = edge(floor(p));
  if (e > 0.0) o += u_sheen * e * min(hot + u_wet * 0.6 * cool, 1.0) * (1.0 - o);
  gl_FragColor = vec4(o, 1.0);
}`;

interface Program { p: WebGLProgram; u: Map<string, WebGLUniformLocation | null> }
interface Target { tex: WebGLTexture; fb: WebGLFramebuffer }

class LightGL {
  ok = true;
  readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGLRenderingContext;
  private readonly w: number;
  private readonly h: number;
  private readonly progs: Record<'soft' | 'airSum' | 'air' | 'combine' | 'final', Program>;
  private readonly aw: number;                 // the light in the air: half the size of the maps
  private readonly ah: number;
  private readonly inputs: Record<'picture' | 'fire' | 'cool' | 'base' | 'black' | 'grid' | 'normals', WebGLTexture>;
  private readonly sized = new Map<WebGLTexture, string>();
  private targets: Target[] = [];
  private grid: Uint8Array | null = null;
  private normalsFrom: HTMLCanvasElement | null = null;
  private cells: [number, number] = [1, 1];
  private weights = new Map<string, number[]>();

  constructor(private readonly margin: number, private readonly res: number) {
    this.w = (VIEW_W + margin * 2) / res; this.h = (VIEW_H + margin * 2) / res;
    this.aw = this.w / 2; this.ah = this.h / 2;
    this.canvas = Object.assign(document.createElement('canvas'), { width: VIEW_W, height: VIEW_H + this.ah });
    const gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('no WebGL');
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', () => { this.ok = false; });
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.progs = {
      soft: this.program(blurShader(pairs(1.5).weights.length, false)),
      airSum: this.program(blurShader(pairs(3).weights.length, true)), air: this.program(blurShader(pairs(3).weights.length, false)),
      combine: this.program(COMBINE), final: this.program(FINAL),
    };
    const tex = (): WebGLTexture => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    this.inputs = { picture: tex(), fire: tex(), cool: tex(), base: tex(), black: tex(), grid: tex(), normals: tex() };
    for (const t of [this.inputs.picture, this.inputs.grid, this.inputs.normals]) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.inputs.black);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    // The maps worked on, at their own size: three softened along x, three along y, the light, the hot lamps, the air along x.
    for (let i = 0; i < 9; i++) {
      const t = tex();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, i === 8 ? this.aw : this.w, i === 8 ? this.ah : this.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer incomplete');
      this.targets.push({ tex: t, fb });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL error while setting up');
  }

  private program(fragment: string): Program {
    const gl = this.gl;
    const shader = (type: number, src: string): WebGLShader => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(p, 0, 'a_pos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program');
    return { p, u: new Map() };
  }

  private use(prog: Program, values: Record<string, number | number[] | WebGLTexture>): void {
    const gl = this.gl;
    gl.useProgram(prog.p);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    let unit = 0;
    for (const [name, v] of Object.entries(values)) {
      if (!prog.u.has(name)) prog.u.set(name, gl.getUniformLocation(prog.p, name));
      const at = prog.u.get(name)!;
      if (at === null) continue;
      if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(at, unit++); }
      else if (typeof v === 'number') gl.uniform1f(at, v);
      else if (name === 'u_lamp[0]') gl.uniform4fv(at, v);
      else if (name === 'u_glow[0]') gl.uniform3fv(at, v);
      else if (name.endsWith('[0]')) gl.uniform1fv(at, v);
      else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
      else gl.uniform1fv(at, v);
    }
  }

  private draw(target: Target | null, x: number, y: number, w: number, h: number): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(x, y, w, h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private upload(t: WebGLTexture, source: HTMLCanvasElement): void {
    const gl = this.gl, size = `${source.width}x${source.height}`;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (this.sized.get(t) === size) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); this.sized.set(t, size); }
  }

  /** The stone of the level, a cell to a texel: where the edge of the floors is. Sent again only for a new level. */
  useGrid(cells: Uint8Array, cols: number, rows: number): void {
    if (this.grid === cells) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.inputs.grid);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, cols, rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, cells);
    this.grid = cells; this.cells = [cols, rows];
  }

  /** Lays the light on the picture of one frame. The result is in `canvas`: the picture on top, the light in the air under it. */
  compose(f: LightFrame): void {
    const gl = this.gl, { w, h } = this, T = this.targets;
    this.upload(this.inputs.picture, f.picture);
    this.upload(this.inputs.fire, f.fire);
    this.upload(this.inputs.cool, f.cool);
    this.upload(this.inputs.base, f.base);
    const soft = pairs(f.soft), air = pairs(f.airSoft / 2);
    const blur = (prog: Program, p: ReturnType<typeof pairs>, a: WebGLTexture, b: WebGLTexture | null, dir: [number, number], to: Target | null, size: [number, number]): void => {
      this.use(prog, { u_a: a, ...(b ? { u_b: b } : {}), u_out: size, u_dir: dir, u_w0: p.middle, 'u_w[0]': p.weights, 'u_o[0]': p.offsets, u_flip: to ? 0 : 1, u_origin: [0, 0] });
      this.draw(to, 0, 0, size[0], size[1]);
    };
    // The maps softened: the fire, the cool, and the alpha of the base (where the deep shadows are).
    blur(this.progs.soft, soft, this.inputs.fire, null, [1, 0], T[0], [w, h]);
    blur(this.progs.soft, soft, this.inputs.cool, null, [1, 0], T[1], [w, h]);
    blur(this.progs.soft, soft, this.inputs.base, null, [1, 0], T[2], [w, h]);
    blur(this.progs.soft, soft, T[0].tex, null, [0, 1], T[3], [w, h]);
    blur(this.progs.soft, soft, T[1].tex, null, [0, 1], T[4], [w, h]);
    blur(this.progs.soft, soft, T[2].tex, null, [0, 1], T[5], [w, h]);
    // The light that multiplies the picture; the lamps of fire squared.
    this.use(this.progs.combine, { u_base: this.inputs.base, u_keep: T[5].tex, u_fire: T[3].tex, u_cool: T[4].tex, u_size: [w, h], u_which: 0 });
    this.draw(T[6], 0, 0, w, h);
    this.use(this.progs.combine, { u_base: this.inputs.base, u_keep: T[5].tex, u_fire: T[3].tex, u_cool: T[4].tex, u_size: [w, h], u_which: 1 });
    this.draw(T[7], 0, 0, w, h);
    // All the lamps, spread wide: the light in the air, at half the size of the maps, written under the picture in the page's canvas.
    blur(this.progs.airSum, air, T[3].tex, T[4].tex, [1, 0], T[8], [this.aw, this.ah]);
    blur(this.progs.air, air, T[8].tex, null, [0, 1], null, [this.aw, this.ah]);
    // The relief of the stone: the room's normal map, sent again only for a new room; the lamps nearest the view.
    const bumping = !!f.normals && lightMode.bumps;
    if (f.normals && f.normals !== this.normalsFrom) {
      gl.bindTexture(gl.TEXTURE_2D, this.inputs.normals);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.normals);
      this.normalsFrom = f.normals;
    }
    const cx = f.camX + VIEW_W / 2, cy = f.camY + VIEW_H / 2;
    const near = [...f.lamps].sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)).slice(0, BUMPS.lamps);
    const lamp = new Float32Array(BUMPS.lamps * 4), glow = new Float32Array(BUMPS.lamps * 3);
    near.forEach((l, i) => { lamp.set([l.x, l.y, l.radius * 1.2, 0], i * 4); glow.set([l.color[0] / 255 * l.strength, l.color[1] / 255 * l.strength, l.color[2] / 255 * l.strength], i * 3); });
    // The picture, lit.
    const camTile = [Math.floor(f.camX / TILE), Math.floor(f.camY / TILE)];
    this.use(this.progs.final, {
      u_pic: this.inputs.picture, u_lit: T[6].tex, u_hot: T[7].tex, u_cool: T[4].tex, u_grid: this.inputs.grid,
      u_view: [VIEW_W, VIEW_H], u_map: [VIEW_W + f.margin * 2, VIEW_H + f.margin * 2], u_margin: f.margin, u_originY: this.ah,
      u_over: f.over, u_wash: f.wash, u_coolWash: f.coolWash, u_sheen: f.sheen, u_wet: f.wet ? 1 : 0,
      u_camTile: camTile, u_camIn: [f.camX - camTile[0] * TILE, f.camY - camTile[1] * TILE], u_cells: this.cells,
      u_normals: this.inputs.normals, u_room: f.normals ? [f.normals.width, f.normals.height] : [1, 1], u_cam: [f.camX, f.camY], u_bumps: bumping ? 1 : 0,
      'u_lamp[0]': Array.from(lamp), 'u_glow[0]': Array.from(glow),
    });
    this.draw(null, 0, this.ah, VIEW_W, VIEW_H);
    if (gl.isContextLost()) this.ok = false;
  }

  /** Where the light in the air is in `canvas`. */
  get airRect(): [number, number, number, number] { return [0, VIEW_H, this.aw, this.ah]; }
}

let shared: LightGL | null | undefined;
/** The one context that lays the light, made at the first call; null where it cannot be. */
export function lightGL(margin: number, res: number): LightGL | null {
  if (shared === undefined) {
    try { shared = new LightGL(margin, res); } catch (err) { console.warn('the light stays with the canvas:', err); shared = null; }
  }
  return shared && shared.ok ? shared : null;
}
