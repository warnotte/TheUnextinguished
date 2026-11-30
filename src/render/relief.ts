// A trial: the game seen in relief. The game draws its picture as it always does, whole (its light, its
// shadows, every body, every effect, its words), but in three layers instead of one: the room lit; the bodies
// and what flies about them; what lies on the glass (the words, the vignette, the blood on the lens). The
// graphics card then sets them in depth: the room's wall at the back, its stone raised into blocks that stand
// out of the wall (their faces are the game's own picture of them, their tops the picture's top row drawn out
// in depth), the bodies in front, the glass over all. The game itself, its world and its rules, is untouched.

import { VIEW_H, VIEW_W } from './camera';
import { type Grid, TILE } from '../sim/grid';
import { bulletTime, easeRelief, INTRO, introWeight, mixPose, outroWeight, type Pose, viewFov, wholeView } from './cinema';

const WALL = -56, FRONT = 26, BODY = 6, LADDER = 4, SKY = -900, SKY_MIDDLE = -520, SKY_NEAR = -260, STANDING = -22, AIR = -12, RAIN_FAR = -40, RAIN_NEAR = 44;
/** How the view looks into the room: down, towards where the hero is on the screen, leaning with his run (radians). */
const VIEW = { down: 0.13, towards: 0.09, lean: 0.11 } as const;
/** How much finer than the game's picture the relief is drawn: the art's pixels move smoothly in the depth. */
const FINE = 3;
/**
 * How a face is drawn, in place of how much light it keeps: the wall (where something stood out of it, the wall
 * beside); or one plane of the room, drawn where its pixels are and nowhere else: the stone, the standing decor,
 * the ladders.
 */
const AS_WALL = 2, AS_STONE = -1, AS_STANDING = -2, AS_LADDER = -3, AS_WATER = -4, AS_OUT = -5;
// The decor that stands out of the wall (its depth map): so many shells before the wall, so far apart.
const OUT = { shells: 10, apart: 2 } as const;
/**
 * A plane given a thickness: so many slices, so far apart, from its front backwards. A slice's code is its
 * plane's, less 0.4 times how far back it is (0 at the front, nearly 1 at the back): the shader darkens it so.
 */
const THICK: Record<number, { slices: number; apart: number }> = { [AS_STANDING]: { slices: 7, apart: 2 }, [AS_STONE]: { slices: 7, apart: 3 } };
/** The faces every room has, whatever its grid: the wall, the standing decor's slices, the ladders, the stone's slices. */
export const PLANE_FACES = 1 + THICK[AS_STANDING].slices + 1 + THICK[AS_STONE].slices + OUT.shells;

// A face takes its colour from the game's picture at a point of the room (`at`). A face that goes into the depth
// (a top, an underside, a side) folds the picture round its edge: the deeper, the further from the edge it
// reads, back and forth over `fold` px, so that it shows the pattern of the stone it goes on from.
const VERTEX = `
attribute vec3 a_pos; attribute vec2 a_at; attribute float a_shade; attribute vec2 a_fold;
uniform mat4 u_vp;
varying vec2 v_at; varying float v_shade; varying vec2 v_fold; varying float v_depth;
varying vec3 v_pos;
void main() {
  v_pos = a_pos;
  v_at = a_at; v_shade = a_shade; v_fold = a_fold; v_depth = ${FRONT.toFixed(1)} - a_pos.z;
  gl_Position = u_vp * vec4(a_pos, 1.0);
}`;
const FRAGMENT = `
precision highp float;
uniform sampler2D u_tex;
uniform sampler2D u_ladders;   // the plane of each pixel of the room (src/render/frame.ts, planes)
uniform sampler2D u_holes;     // where the room is open on the sky
uniform float u_open;
uniform float u_water;         // the height of the water's surface in the room, from its top
uniform sampler2D u_painted;   // the room as painted, unlit: what is seen past the game's picture
uniform vec3 u_ambient;
uniform sampler2D u_whole;     // the whole level lit, for the model seen when one comes in
uniform float u_live;          // 1: the game's own picture; less, the whole level in its place
uniform vec3 u_eye;            // where the eye is, in the room
uniform vec4 u_floor;          // the flagstones: times narrower than the slab's stones, a course's depth, a joint's dark, a course set aside
uniform float u_deep;          // how much the stone stands out of itself (0: not at all)
uniform float u_time;
uniform vec2 u_cam;
uniform vec2 u_room;
varying vec2 v_at; varying float v_shade; varying vec2 v_fold; varying float v_depth;
varying vec3 v_pos;
#define LAMPS 16
uniform vec4 u_lamp[LAMPS];    // where each of the game's lamps is in the room (x, y, z) and how far it reaches
uniform vec3 u_glow[LAMPS];    // its colour, as strong as it is
uniform sampler2D u_depths;    // how far each pixel of the room's decor stands out of the wall (an eighth of a pixel a step)
float outAt(vec2 p) { return texture2D(u_depths, (p + 0.5) / u_room).r * 255.0 / 8.0; }
// How much light a face takes from the lamps, as it faces them: a lamp counts as much as it is near and faced.
float faced(vec3 n) {
  float sum = 0.12;
  for (int i = 0; i < LAMPS; i++) {
    float r = u_lamp[i].w;
    if (r <= 0.0) continue;
    vec3 d = u_lamp[i].xyz - v_pos;
    float q = clamp(1.0 - dot(d, d) / (r * r), 0.0, 1.0);
    sum += dot(u_glow[i], vec3(0.33)) * q * q * max(dot(n, normalize(d)), 0.0);
  }
  return sum;
}
void main() {
  vec2 at = v_at;
  float shade = v_shade;
  if (shade < -3.5 && shade > -4.5) {
    // The surface of the water, lying in the depth of the room: near the eye it mirrors the wall high above it,
    // near the wall the wall just above the water; shaken by ripples; tinted as the water is.
    float back = ${(FRONT - WALL).toFixed(1)} - v_depth;
    vec2 seen = vec2(at.x + sin(at.y * 0.33 + v_depth * 0.5 + u_time * 2.4) * 1.5, u_water - 1.0 - (${(FRONT - WALL).toFixed(1)} - back) * 0.8);
    vec3 mirrored = texture2D(u_tex, clamp((seen - u_cam) / vec2(${VIEW_W.toFixed(1)}, ${VIEW_H.toFixed(1)}), 0.0, 1.0)).rgb;
    gl_FragColor = vec4(mix(mirrored * 0.75, vec3(0.08, 0.2, 0.3), 0.5), 1.0);
    return;
  }
  float plane = floor(texture2D(u_ladders, (floor(at) + 0.5) / u_room).r * 255.0 + 0.5);
  float shadow = 0.0;            // how much the decor's shadow darkens this point of the wall
  if (shade < -4.5) {
    // A shell of the decor: it keeps what stands out of the wall this far, lit as its surface slopes there.
    vec2 q = floor(at);
    if (outAt(q) < (-shade - 5.0) * 100.0) discard;
    vec3 slope = normalize(vec3(outAt(q - vec2(1.0, 0.0)) - outAt(q + vec2(1.0, 0.0)), outAt(q + vec2(0.0, 1.0)) - outAt(q - vec2(0.0, 1.0)), 1.6));
    shade = mix(1.0, clamp(faced(slope) / faced(vec3(0.0, 0.0, 1.0)), 0.4, 1.7), min(1.0, u_deep * 1.25));
  }
  else if (shade < 0.0) {
    if (abs(plane + shade) > 0.5) discard;
    // A slice of the stone behind the first: not the top rows of the stone, which would stand up above the floor's top.
    if (plane < 1.5 && -v_shade - plane > 0.01 && abs(texture2D(u_ladders, (floor(at) + vec2(0.0, -5.0) + 0.5) / u_room).r * 255.0 - 1.0) > 0.5) discard;
    shade = 1.0 - 0.55 * (-v_shade - plane) / 0.4;
  }
  else if (shade > 1.5) {
    // Where the room is open, the wall is not: the sky far behind shows through.
    if (u_open > 0.5 && texture2D(u_holes, (floor(at) + 0.5) / u_room).a > 0.5) discard;
    // Where something stands out of the wall, the wall behind it is the wall nearest to it: beside it, above or below
    // (behind a rung, the wall between two rungs).
    if (plane > 0.5) {
      for (int i = 1; i <= 48; i++) {
        float d = float(i);
        if (texture2D(u_ladders, (floor(at) + vec2(-d, 0.0) + 0.5) / u_room).r < 0.002) { at.x -= d; break; }
        if (texture2D(u_ladders, (floor(at) + vec2(d, 0.0) + 0.5) / u_room).r < 0.002) { at.x += d; break; }
        if (texture2D(u_ladders, (floor(at) + vec2(0.0, -d) + 0.5) / u_room).r < 0.002) { at.y -= d; break; }
        if (texture2D(u_ladders, (floor(at) + vec2(0.0, d) + 0.5) / u_room).r < 0.002) { at.y += d; break; }
      }
    }
    shade = 1.0;
    // The decor's shadows on the wall. Every lamp that lights this point is asked: from the point towards the lamp, the
    // light rises from the wall to the lamp; what stands out of the wall higher than the light there is in its way
    // (the nearer, the darker). The point keeps the share of its light that reaches it; a little comes from all round.
    if (u_deep > 0.0 && outAt(floor(v_at)) < 1.0) {
      float got = 0.12, would = 0.12;
      for (int i = 0; i < LAMPS; i++) {
        float r = u_lamp[i].w;
        if (r <= 0.0) continue;
        vec3 d = u_lamp[i].xyz - v_pos;
        float q = clamp(1.0 - dot(d, d) / (r * r), 0.0, 1.0), lit = dot(u_glow[i], vec3(0.33)) * q * q;
        if (lit < 0.004) continue;
        vec2 to = vec2(d.x, -d.y);
        float far = length(to), seen = 1.0;
        vec2 way = to / max(far, 0.001);
        for (int k = 1; k <= 12; k++) {
          float t = float(k) * 4.0;
          if (t > far) break;
          if (outAt(floor(v_at + way * t)) > 1.0 + t * max(d.z, 4.0) / far) { seen = t / 52.0; break; }
        }
        would += lit; got += lit * seen;
      }
      shadow = (1.0 - got / would) * 0.85 * min(1.0, u_deep * 1.25);
    }
  }
  float l = length(v_fold);
  // A top is laid in courses of flagstones, seven pixels deep: each reads the heart of its stone's picture (below
  // its bumps, above its ragged underside) and is set aside from the course before, where the stone goes on. The
  // other faces fold the picture to and fro.
  bool top = v_fold.y > 0.0 && abs(v_fold.x) < 0.01;
  if (top) {
    // At half the slab's scale, so that the flagstones are of a size with the bricks of the wall.
    at.x = floor(at.x / 16.0) * 16.0 + mod(at.x * u_floor.x, 16.0);
    at.y += 2.0 + mod(v_depth, u_floor.y) * 5.0 / u_floor.y;      // a course ten pixels deep: seen from so low, it looks about as deep as a stone is wide
    vec2 aside = at + vec2(mod(floor(v_depth / u_floor.y) * u_floor.w, 16.0) - 8.0, 0.0);
    if (abs(texture2D(u_ladders, (floor(aside) + 0.5) / u_room).r * 255.0 - 1.0) < 0.5) at = aside;
  }
  else if (l > 0.0) at += (v_fold / l) * (l - abs(mod(v_depth, 2.0 * l) - l));
  // A face that looks at the eye (the wall, the front of the stone and of the decor): the bright of the painted stone
  // stands out of it, read aside as the eye looks at it aslant.
  if (u_deep > 0.0 && length(v_fold) == 0.0 && (v_shade > 1.5 || abs(v_shade - floor(v_shade + 0.5)) < 0.01)) {
    vec2 r = (floor(at) + 0.5) / u_room;
    float height = dot(texture2D(u_painted, r).rgb, vec3(0.3, 0.59, 0.11)) * 2.2 - 0.5;
    vec3 view = normalize(u_eye - v_pos);
    vec2 shift = vec2(-view.x, view.y) / max(view.z, 0.6) * height * u_deep;
    vec2 moved = at + shift * min(1.0, 2.0 / max(length(shift), 0.0001));
    // Only within its own plane: read from aside, a ladder's rail would take the wall, and the wall the rail.
    float there = floor(texture2D(u_ladders, (floor(moved) + 0.5) / u_room).r * 255.0 + 0.5);
    if (abs(there - (v_shade > 1.5 ? 0.0 : plane)) < 0.5) at = moved;
  }
  vec2 uv = (at - u_cam) / vec2(${VIEW_W.toFixed(1)}, ${VIEW_H.toFixed(1)});
  vec3 c;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) {
    // Past the game's picture: the room as painted, in its ambient light; past the room, the dark.
    vec2 r = at / u_room;
    c = (r.x < 0.0 || r.y < 0.0 || r.x > 1.0 || r.y > 1.0) ? vec3(0.0) : texture2D(u_painted, r).rgb * u_ambient;
  } else c = texture2D(u_tex, uv).rgb;
  c *= 1.0 - shadow;
  if (u_live < 1.0) c = mix(texture2D(u_whole, clamp(at / u_room, 0.0, 1.0)).rgb, c, u_live);
  vec3 sheen = vec3(0.0);
  // Where a floor meets the wall, the light gathers less: a face that goes into the depth darkens towards the wall.
  if (length(v_fold) > 0.0) {
    // A face that goes into the depth takes the colour of the face in front of it, lit as it faces the lamps: what
    // it takes against what the face in front takes, at this very point.
    vec3 n = abs(v_fold.y) > 0.0 ? vec3(0.0, sign(v_fold.y), 0.0) : vec3(-sign(v_fold.x), 0.0, 0.0);
    shade = clamp(faced(n) / faced(vec3(0.0, 0.0, 1.0)), 0.22, 1.5) * (v_shade > 0.9 ? 1.0 : 0.85);
    // Where a floor meets the wall, the light gathers less.
    c *= mix(1.0, 0.5, smoothstep(0.5, 1.0, v_depth / ${(FRONT - WALL).toFixed(1)}));
    // A joint between two courses of flagstones.
    if (top) c *= 1.0 - u_floor.z * step(mod(v_depth, u_floor.y), 1.2);
    // The top of a floor, worn smooth: it mirrors the wall above it (near the wall what is just above the floor, near
    // the eye what is higher), the more as that is bright; a little shaken, as stone is not glass.
    if (n.y > 0.5 && u_live > 0.5) {
      vec2 seen = vec2(v_at.x + sin(v_at.x * 0.9 + v_depth * 0.7) * 0.8, v_at.y - 2.0 - (${(FRONT - WALL).toFixed(1)} - v_depth) * 1.3);
      vec2 m = (seen - u_cam) / vec2(${VIEW_W.toFixed(1)}, ${VIEW_H.toFixed(1)});
      if (m.x > 0.0 && m.y > 0.0 && m.x < 1.0 && m.y < 1.0) {
        vec3 above = texture2D(u_tex, m).rgb;
        sheen = above * smoothstep(0.22, 0.75, dot(above, vec3(0.3, 0.59, 0.11))) * 0.42 * min(1.0, u_deep * 2.0);
      }
    }
  }
  gl_FragColor = vec4(c * shade + sheen, 1.0);
}`;
// A layer laid flat: the bodies, at their depth, or the glass, over all.
const LAYER_VERTEX = `
attribute vec3 a_pos; attribute vec2 a_at;
uniform mat4 u_vp; uniform float u_glass;
varying vec2 v_uv;
void main() { v_uv = a_at; gl_Position = u_glass > 0.5 ? vec4(a_pos.xy, 0.0, 1.0) : u_vp * vec4(a_pos, 1.0); }`;
const LAYER_FRAGMENT = `
precision mediump float;
uniform sampler2D u_tex;
uniform float u_alpha;
varying vec2 v_uv;
void main() { gl_FragColor = texture2D(u_tex, v_uv) * u_alpha; }`;

// Dust: a point in the depth of the room, seen where the game's picture is bright at its place (the light falls on it).
const DUST_VERTEX = `
attribute vec3 a_pos; attribute vec2 a_at; attribute float a_size;
uniform mat4 u_vp;
varying vec2 v_at; varying float v_size;
void main() { v_at = a_at; v_size = a_size; gl_Position = u_vp * vec4(a_pos, 1.0); gl_PointSize = a_size * ${FINE.toFixed(1)}; }`;
const DUST_FRAGMENT = `
precision mediump float;
uniform sampler2D u_tex; uniform vec2 u_cam;
varying vec2 v_at; varying float v_size;
void main() {
  vec3 light = texture2D(u_tex, clamp((v_at - u_cam) / vec2(${VIEW_W.toFixed(1)}, ${VIEW_H.toFixed(1)}), 0.0, 1.0)).rgb;
  float lit = smoothstep(0.22, 0.85, dot(light, vec3(0.3, 0.59, 0.11)));
  gl_FragColor = vec4(mix(vec3(1.0, 0.78, 0.5), light, 0.35) * lit * (0.55 + 0.25 * v_size), 1.0);
}`;
/** Motes of dust in the room, as many as for a view: where they are, how they drift. */
// The model photographed: the picture of the room, sharp in a band (`u_focus`, its height on the screen), softer the
// further from it, its colours a little deeper; `u_amount` from 0 (the game as it is) to 1.
const POST_VERTEX = `
attribute vec3 a_pos;
varying vec2 v_uv;
void main() { v_uv = a_pos.xy * 0.5 + 0.5; gl_Position = vec4(a_pos.xy, 0.0, 1.0); }`;
const POST_FRAGMENT = `
precision highp float;
uniform sampler2D u_tex; uniform vec2 u_px; uniform float u_amount; uniform float u_focus;
varying vec2 v_uv;
void main() {
  float r = u_amount * 12.0 * smoothstep(0.14, 0.5, abs(v_uv.y - u_focus));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 32; i++) {
    float k = float(i) + 0.5;
    sum += texture2D(u_tex, v_uv + vec2(cos(k * 2.39996), sin(k * 2.39996)) * sqrt(k / 32.0) * r * u_px).rgb;
  }
  vec3 c = sum / 32.0;
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  gl_FragColor = vec4(max(mix(vec3(l), c, 1.0 + 0.3 * u_amount), 0.0), 1.0);
}`;

const DUST = 260;

type M4 = number[];
function perspective(fov: number, aspect: number, near: number, far: number): M4 { const f = 1 / Math.tan(fov / 2), r = 1 / (near - far); return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * r, -1, 0, 0, 2 * far * near * r, 0]; }
const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
function lookAt(e: number[], c: number[], up: number[]): M4 { const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; }
function mul(a: M4, b: M4): M4 { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; }

/**
 * The stone of a grid as blocks, the hills and the platforms raised with it: for each face, its corners in the
 * world (y up), the point of the game's picture each takes its colour from, how much light it keeps, and how it
 * folds the picture into the depth (the way to read, and over how many px).
 */
/** A window as a niche, in its picture (160 x 192): the box of its glass, and how wide the stone surround that stands out round it. */
export const NICHE = { glass: [56, 62, 86, 132], rim: 8 } as const;

export function blocks(grid: Grid, water = 0, windows: readonly { x: number; y: number }[] = []): number[] {
  const out: number[] = [];
  const face = (corners: number[][], at: number[][], shade: number, fold: [number, number] = [0, 0]): void => {
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(corners[i][0], corners[i][1], corners[i][2], at[i][0], at[i][1], shade, fold[0], fold[1]);
  };
  const W = grid.cols * TILE, H = grid.rows * TILE, F = TILE - 1;
  // The windows: the stone surround of each stands out of the wall, its glass stays at the back. So deep that the
  // picture folded round its edges begins at the edge (a fifth of the room's depth).
  const D = (FRONT - WALL) / 5, zf = WALL + D;
  for (const w of windows) {
    const ix0 = w.x + NICHE.glass[0], iy0 = w.y + NICHE.glass[1], ix1 = w.x + NICHE.glass[2], iy1 = w.y + NICHE.glass[3];
    const ox0 = ix0 - NICHE.rim, oy0 = iy0 - NICHE.rim, ox1 = ix1 + NICHE.rim, oy1 = iy1 + NICHE.rim;
    const front = (x0: number, y0: number, x1: number, y1: number): void => face([[x0, -y1, zf], [x1, -y1, zf], [x1, -y0, zf], [x0, -y0, zf]], [[x0, y1], [x1, y1], [x1, y0], [x0, y0]], 1);
    front(ox0, oy0, ox1, iy0); front(ox0, iy1, ox1, oy1); front(ox0, iy0, ix0, iy1); front(ix1, iy0, ox1, iy1);
    // A side: along an edge, from the surround's face back to the wall, the picture folded into the surround's stone.
    const side = (ax: number, ay: number, bx: number, by: number, fold: [number, number]): void => face([[ax, -ay, zf], [bx, -by, zf], [bx, -by, WALL], [ax, -ay, WALL]], [[ax, ay], [bx, by], [bx, by], [ax, ay]], 1, fold);
    side(ix0, iy0, ix0, iy1, [-D, 0]); side(ix1, iy0, ix1, iy1, [D, 0]); side(ix0, iy0, ix1, iy0, [0, -D]); side(ix0, iy1, ix1, iy1, [0, D]);     // round the glass
    side(ox0, oy0, ox0, oy1, [D, 0]); side(ox1, oy0, ox1, oy1, [-D, 0]); side(ox0, oy0, ox1, oy0, [0, D]); side(ox0, oy1, ox1, oy1, [0, -D]);     // its outer edge
  }
  // The wall at the back, and the planes that stand out of it, each the whole room, drawn only where it has pixels.
  const sheet = (z: number, as: number): void => face([[0, -H, z], [W, -H, z], [W, 0, z], [0, 0, z]], [[0, H], [W, H], [W, 0], [0, 0]], as);
  sheet(WALL, AS_WALL);
  for (const [front, as] of [[STANDING + 6, AS_STANDING], [LADDER, AS_LADDER], [FRONT, AS_STONE]]) {
    const thick = THICK[as];
    if (!thick) { sheet(front, as); continue; }
    for (let i = 0; i < thick.slices; i++) sheet(front - i * thick.apart, as - (0.4 * i) / thick.slices);
  }
  // The shells of the decor that stands out of the wall: each says how far out it is (hundredths), and keeps what stands out that far.
  for (let j = 1; j <= OUT.shells; j++) sheet(WALL + j * OUT.apart, AS_OUT - (j * OUT.apart) / 100);
  for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) {
    const x0 = c * TILE, x1 = x0 + TILE, top = r * TILE, bottom = top + TILE;
    if (grid.platformAt(c, r)) {
      // A platform: a plank as thick as the top of its cell, standing out like the stone.
      const t = 5, low = top + t;
      face([[x0, -low, FRONT], [x1, -low, FRONT], [x1, -top, FRONT], [x0, -top, FRONT]], [[x0, low], [x1, low], [x1, top], [x0, top]], 1);
      face([[x0, -top, FRONT], [x1, -top, FRONT], [x1, -top, WALL], [x0, -top, WALL]], [[x0, top], [x1, top], [x1, top], [x0, top]], 0.92, [0, t - 1]);
      face([[x0, -low, WALL], [x1, -low, WALL], [x1, -low, FRONT], [x0, -low, FRONT]], [[x0, low], [x1, low], [x1, low], [x0, low]], 0.45, [0, -(t - 1)]);
      continue;
    }
    if (!grid.solidAt(c, r)) continue;
    if (r > 0 && !grid.solidAt(c, r - 1)) face([[x0, -top, FRONT], [x1, -top, FRONT], [x1, -top, WALL], [x0, -top, WALL]], [[x0, top], [x1, top], [x1, top], [x0, top]], 0.92, [0, F]);
    if (r < grid.rows - 1 && !grid.solidAt(c, r + 1)) face([[x0, -bottom, WALL], [x1, -bottom, WALL], [x1, -bottom, FRONT], [x0, -bottom, FRONT]], [[x0, bottom], [x1, bottom], [x1, bottom], [x0, bottom]], 0.45, [0, -F]);
    if (c > 0 && !grid.solidAt(c - 1, r)) face([[x0, -bottom, WALL], [x0, -bottom, FRONT], [x0, -top, FRONT], [x0, -top, WALL]], [[x0, bottom], [x0, bottom], [x0, top], [x0, top]], 0.62, [F, 0]);
    if (c < grid.cols - 1 && !grid.solidAt(c + 1, r)) face([[x1, -bottom, FRONT], [x1, -bottom, WALL], [x1, -top, WALL], [x1, -top, FRONT]], [[x1, bottom], [x1, bottom], [x1, top], [x1, top]], 0.62, [-F, 0]);
  }
  // The surface of the water, across the room, from the front to the wall (the stone hides it where it stands).
  if (water > 0) face([[0, -water, FRONT], [W, -water, FRONT], [W, -water, WALL], [0, -water, WALL]], [[0, water], [W, water], [W, water], [0, water]], AS_WATER);
  // The hills: their slope stands out like the stone, from the line the walkers follow down to the stone under it.
  const t = grid.terrain, STEP = 2;
  if (t) for (let x = 0; x + STEP < t.length; x += STEP) {
    const y0 = t[x], y1 = t[x + STEP];
    if (Number.isNaN(y0) || Number.isNaN(y1)) continue;
    const c = Math.floor(x / TILE);
    let r = Math.floor(Math.max(y0, y1) / TILE);
    while (r < grid.rows && !grid.solidAt(c, r)) r++;
    const base = r * TILE, xa = x, xb = x + STEP;
    face([[xa, -y0, FRONT], [xb, -y1, FRONT], [xb, -y1, WALL], [xa, -y0, WALL]], [[xa, y0], [xb, y1], [xb, y1], [xa, y0]], 0.92, [0, 12]);
  }
  return out;
}

/** The rails and rungs of the ladders, as the game paints them (src/render/scene.ts): rails in red, rungs in green. */
export function ladderMask(grid: Grid): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: grid.cols * TILE, height: grid.rows * TILE });
  const k = canvas.getContext('2d')!;
  for (let row = 0; row < grid.rows; row++) for (let c = 0; c < grid.cols; c++) {
    if (!grid.ladderAt(c, row)) continue;
    const x = c * TILE, y = row * TILE, leftRail = !grid.ladderAt(c - 1, row);
    const rx = leftRail ? x + 2 : x + TILE - 5, sx = leftRail ? x + 5 : x;
    k.fillStyle = '#f00'; k.fillRect(rx, y, 3, TILE);
    k.fillStyle = '#0f0'; for (const ry of [3, 11]) k.fillRect(sx, y + ry, TILE - 5, 2);
  }
  return canvas;
}

export class Relief {
  ok = true;
  on = false;
  drew = false;
  readonly canvas: HTMLCanvasElement;
  /** Where the game draws its layers while the relief is on. */
  readonly layers: { room: HTMLCanvasElement; bodies: HTMLCanvasElement; sky: HTMLCanvasElement; skyMiddle: HTMLCanvasElement; skyNear: HTMLCanvasElement; air: HTMLCanvasElement; water: HTMLCanvasElement; rainFar: HTMLCanvasElement; rainNear: HTMLCanvasElement; glow: HTMLCanvasElement; shine: HTMLCanvasElement };
  private readonly gl: WebGLRenderingContext;
  private readonly room: { p: WebGLProgram; vp: WebGLUniformLocation; cam: WebGLUniformLocation; size: WebGLUniformLocation; ladders: WebGLUniformLocation; tex: WebGLUniformLocation; holes: WebGLUniformLocation; open: WebGLUniformLocation; water: WebGLUniformLocation; time: WebGLUniformLocation; painted: WebGLUniformLocation; ambient: WebGLUniformLocation; whole: WebGLUniformLocation; live: WebGLUniformLocation; lamp: WebGLUniformLocation; glow: WebGLUniformLocation; eye: WebGLUniformLocation; deep: WebGLUniformLocation; depths: WebGLUniformLocation; floor: WebGLUniformLocation };
  private time = 0;
  private readonly paintedTex: WebGLTexture;
  private paintedFrom: HTMLCanvasElement | null = null;
  private holes: { from: HTMLCanvasElement; tex: WebGLTexture } | null = null;
  private ladders: WebGLTexture | null = null;
  private readonly flat: { p: WebGLProgram; vp: WebGLUniformLocation; glass: WebGLUniformLocation; alpha: WebGLUniformLocation };
  /** The little film being played, if any: coming in (how long since it began, whether a key hurries it). */
  cinema: { t: number; hurry: boolean; out?: boolean } | null = null;
  /** A view set from outside (a film made of the game): used instead of the game's, as long as it is set. */
  directed: Pose | null = null;
  private wholeTex: WebGLTexture | null = null;
  private wholeFrom: HTMLCanvasElement | null = null;
  /** The whole level lit, for coming in (Stage.paintLitRoom). */
  whole: HTMLCanvasElement | null = null;
  private readonly tex: Record<'room' | 'bodies' | 'glass' | 'sky' | 'skyMiddle' | 'skyNear' | 'air' | 'water' | 'rainFar' | 'rainNear' | 'glow' | 'shine', WebGLTexture>;
  private readonly quad: WebGLBuffer;
  private readonly footTex: WebGLTexture;
  private stone: { grid: Grid; buf: WebGLBuffer; n: number } | null = null;
  private k = 0;

  private still = 0;                    // how long the hero has stood still: the view drifts round the room
  private readonly dust: { x: number; y: number; z: number; drift: number; phase: number; size: number }[] = [];
  private readonly dustProgram: { p: WebGLProgram; vp: WebGLUniformLocation; cam: WebGLUniformLocation };
  private readonly dustBuf: WebGLBuffer;
  private lean = 0;
  private towards = 0;
  private side = 0;                     // which way the view turns round a finishing blow                  // where the hero is on the screen, from -1 (left) to 1 (right), eased
  private look = [0, 0];
  private lookTo = [0, 0];
  private stayed: { x: number; y: number; frames: number }[] = [];     // the lamps of the last picture, and for how many pictures each has stayed where it is
  /** The flagstones of the floors' tops: times narrower than the slab's stones, a course's depth (px), a joint's dark (0 to 1), a course set aside from the one before (px). */
  floor = { narrow: 0.5, course: 22, joint: 0.48, aside: 9 };       // set by eye, in the game
  private depthsTex: WebGLTexture | null = null;          // the room's depth map (how far its decor stands out of the wall)
  /** Where the room is drawn first when it is photographed as a model (made when first wanted). */
  private post: { fb: WebGLFramebuffer; tex: WebGLTexture; p: WebGLProgram; amount: WebGLUniformLocation; focus: WebGLUniformLocation; px: WebGLUniformLocation } | null = null;

  constructor(host: HTMLElement) {
    this.canvas = Object.assign(document.createElement('canvas'), { width: VIEW_W * FINE, height: VIEW_H * FINE });
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', imageRendering: 'auto', display: 'none', pointerEvents: 'none' });
    host.appendChild(this.canvas);
    const make = (): HTMLCanvasElement => Object.assign(document.createElement('canvas'), { width: VIEW_W, height: VIEW_H });
    this.layers = { room: make(), bodies: make(), sky: make(), skyMiddle: make(), skyNear: make(), air: make(), water: make(), rainFar: make(), rainNear: make(), glow: make(), shine: make() };
    const gl = this.canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: true, preserveDrawingBuffer: true, stencil: true });
    if (!gl) throw new Error('no WebGL');
    this.gl = gl;
    const program = (vs: string, fs: string): WebGLProgram => {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, 'a_pos'); gl.bindAttribLocation(p, 1, 'a_at'); gl.bindAttribLocation(p, 2, 'a_shade'); gl.bindAttribLocation(p, 3, 'a_fold');
      gl.bindAttribLocation(p, 2, 'a_size');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program');
      return p;
    };
    const rp = program(VERTEX, FRAGMENT), fp = program(LAYER_VERTEX, LAYER_FRAGMENT), dp = program(DUST_VERTEX, DUST_FRAGMENT);
    this.dustProgram = { p: dp, vp: gl.getUniformLocation(dp, 'u_vp')!, cam: gl.getUniformLocation(dp, 'u_cam')! };
    this.dustBuf = gl.createBuffer()!;
    this.room = { p: rp, vp: gl.getUniformLocation(rp, 'u_vp')!, cam: gl.getUniformLocation(rp, 'u_cam')!, size: gl.getUniformLocation(rp, 'u_room')!, ladders: gl.getUniformLocation(rp, 'u_ladders')!, tex: gl.getUniformLocation(rp, 'u_tex')!, holes: gl.getUniformLocation(rp, 'u_holes')!, open: gl.getUniformLocation(rp, 'u_open')!, water: gl.getUniformLocation(rp, 'u_water')!, time: gl.getUniformLocation(rp, 'u_time')!, painted: gl.getUniformLocation(rp, 'u_painted')!, ambient: gl.getUniformLocation(rp, 'u_ambient')!, whole: gl.getUniformLocation(rp, 'u_whole')!, live: gl.getUniformLocation(rp, 'u_live')!,
      lamp: gl.getUniformLocation(rp, 'u_lamp[0]')!, glow: gl.getUniformLocation(rp, 'u_glow[0]')!, eye: gl.getUniformLocation(rp, 'u_eye')!, deep: gl.getUniformLocation(rp, 'u_deep')!, depths: gl.getUniformLocation(rp, 'u_depths')!, floor: gl.getUniformLocation(rp, 'u_floor')! };
    this.paintedTex = gl.createTexture()!;
    this.flat = { p: fp, vp: gl.getUniformLocation(fp, 'u_vp')!, glass: gl.getUniformLocation(fp, 'u_glass')!, alpha: gl.getUniformLocation(fp, 'u_alpha')! };
    const tex = (): WebGLTexture => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    this.tex = { room: tex(), bodies: tex(), glass: tex(), sky: tex(), skyMiddle: tex(), skyNear: tex(), air: tex(), water: tex(), rainFar: tex(), rainNear: tex(), glow: tex(), shine: tex() };
    this.quad = gl.createBuffer()!;
    // The dark under the feet: soft, darkest in its middle (premultiplied: black, its alpha alone).
    const foot = Object.assign(document.createElement('canvas'), { width: 32, height: 16 }), fk = foot.getContext('2d')!;
    const fall = fk.createRadialGradient(16, 8, 0, 16, 8, 16);
    fall.addColorStop(0, 'rgba(0,0,0,0.72)'); fall.addColorStop(0.6, 'rgba(0,0,0,0.38)'); fall.addColorStop(1, 'rgba(0,0,0,0)');
    fk.setTransform(1, 0, 0, 0.5, 0, 4); fk.fillStyle = fall; fk.fillRect(0, 0, 32, 32);
    this.footTex = tex();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, foot);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.canvas.addEventListener('webglcontextlost', () => { this.ok = false; });
    addEventListener('mousemove', e => { this.lookTo = [(e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2]; });
  }

  private upload(t: WebGLTexture, from: HTMLCanvasElement): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
  }

  private attribs(stride: number, three: boolean): void {
    const gl = this.gl;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 12);
    if (three) {
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 20);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 24);
    } else { gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3); }
  }

  /** The frame the game has just drawn in layers (the glass: what is left on its own canvas), set in depth. */
  draw(grid: Grid, camX: number, camY: number, heroVx: number, heroX: number, glass: HTMLCanvasElement, elapsed: number, openings: HTMLCanvasElement | null, planes: HTMLCanvasElement, water: number, painted: { room: HTMLCanvasElement; ambient: readonly number[] }, closing: { x: number; y: number; zoom: number } | null = null, rain = false, feet: readonly { x: number; feet: number; from: number; to: number; dark: number }[] = [], lamps: readonly { x: number; y: number; radius: number; strength: number; color: readonly number[]; cool?: boolean }[] = [], windows: readonly { x: number; y: number }[] = [], depths: HTMLCanvasElement | null = null): void {
    const gl = this.gl, dt = Math.min(0.1, Math.max(0, elapsed));
    if (!this.stone || this.stone.grid !== grid) {
      const data = blocks(grid, water, windows), buf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      this.stone = { grid, buf, n: data.length / 8 };
      this.ladders ??= gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, this.ladders);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, planes);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      // The room's depth map, with the room: smooth, its slopes are read from it.
      this.depthsTex ??= gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, this.depthsTex);
      if (depths) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, depths);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    this.upload(this.tex.room, this.layers.room);
    this.upload(this.tex.bodies, this.layers.bodies);
    this.upload(this.tex.shine, this.layers.shine);
    this.upload(this.tex.glass, glass);
    this.upload(this.tex.air, this.layers.air);
    if (water > 0) this.upload(this.tex.water, this.layers.water);
    if (rain) { this.upload(this.tex.rainFar, this.layers.rainFar); this.upload(this.tex.rainNear, this.layers.rainNear); }
    this.upload(this.tex.glow, this.layers.glow);
    if (this.paintedFrom !== painted.room) {
      gl.bindTexture(gl.TEXTURE_2D, this.paintedTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, painted.room);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.paintedFrom = painted.room;
    }

    this.time += dt;
    if (openings) {
      this.upload(this.tex.sky, this.layers.sky);
      this.upload(this.tex.skyMiddle, this.layers.skyMiddle);
      this.upload(this.tex.skyNear, this.layers.skyNear);
      if (!this.holes || this.holes.from !== openings) {
        const t = this.holes?.tex ?? gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, openings);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        this.holes = { from: openings, tex: t };
      }
    }

    // The camera: from straight and far (the flat game) to near, a little above, a little aside, leaning with the hero.
    // When he stands still a while, it drifts slowly round the room, as round a model; when he moves, it comes back.
    this.k = easeRelief(this.k, this.on, dt);             // at 0 the flat game takes over: the view is then its own
    // A finishing blow turns the view round it, even for who plays flat; coming in, the model hands over to the game.
    const turn = closing ? bulletTime(closing.zoom, 1.5) : 0;
    // The film of coming in ends in the game; the film of leaving stays on the model until the next level.
    if (this.cinema) { this.cinema.t += dt * (this.cinema.hurry ? INTRO.hurry : 1); if (!this.cinema.out && this.cinema.t >= INTRO.hold + INTRO.fly) this.cinema = null; }
    const live = this.cinema ? (this.cinema.out ? outroWeight(this.cinema.t) : introWeight(this.cinema.t)) : 1;
    const e = Math.max(this.k * this.k * (3 - 2 * this.k), turn);
    this.lean += (heroVx / 165 - this.lean) * Math.min(1, dt * 1.2);
    this.look = this.look.map((v, i) => v + (this.lookTo[i] - v) * Math.min(1, dt * 3));
    this.still = Math.abs(heroVx) < 4 ? this.still + dt : 0;
    const drift = Math.min(1, Math.max(0, (this.still - 2.5) / 4)), wander = drift * drift * (3 - 2 * drift);
    const aim: [number, number, number] = [camX + VIEW_W / 2, -(camY + VIEW_H / 2), 0];
    let fov = viewFov(e);
    let dist = (VIEW_H / 2) / Math.tan(fov / 2);
    // A finishing blow: the view comes closer to it, in the depth, as much as the game enlarged its picture.
    if (closing) {
      const pull = 1 - 1 / closing.zoom;
      aim[0] += (closing.x - aim[0]) * pull; aim[1] += (-closing.y - aim[1]) * pull;
      dist /= closing.zoom;
    }
    this.towards += (Math.max(-1, Math.min(1, (heroX - aim[0]) / (VIEW_W / 2))) - this.towards) * Math.min(1, dt * 0.8);
    if (closing && turn > 0 && !this.side) this.side = closing.x >= aim[0] ? 1 : -1;
    if (!closing) this.side = 0;
    let yaw = e * (this.lean * VIEW.lean + this.towards * VIEW.towards + this.look[0] * 0.14 + wander * 0.1 * Math.sin(this.time * 0.23)) + turn * 0.42 * this.side;
    let pitch = e * (VIEW.down + this.look[1] * 0.08 + wander * 0.05 * Math.sin(this.time * 0.17 + 1)) + turn * 0.05;
    const target = [aim[0], aim[1], aim[2]];              // where the game looks: the band kept sharp in a model
    // Coming in: the whole level as a model, turning a little, then the view coming down to the game's own.
    if (live < 1 && this.whole) {
      // A level too wide to be seen whole: the view travels along it, from its far end to the hero.
      const W = grid.cols * TILE, far = heroX < W / 2 ? W - VIEW_W : VIEW_W, run = this.cinema && !this.cinema.out ? Math.min(1, this.cinema.t / (INTRO.hold + INTRO.fly)) : 1;
      const model = wholeView(W, grid.rows * TILE, VIEW_W / VIEW_H, far + (heroX - far) * run * run * (3 - 2 * run));
      // Coming in, it turns a little; left, it swings slowly to and fro while the time is read.
      model.yaw += this.cinema?.out ? 0.12 + 0.22 * Math.sin(this.cinema.t * 0.2) : 0.12 * Math.min(1, this.cinema ? this.cinema.t / (INTRO.hold + INTRO.fly) : 1);
      const p = mixPose(model, { aim, dist, fov, yaw, pitch }, live);
      aim[0] = p.aim[0]; aim[1] = p.aim[1]; aim[2] = p.aim[2]; dist = p.dist; fov = p.fov; yaw = p.yaw; pitch = p.pitch;
    }
    if (this.directed) { const p = this.directed; aim[0] = p.aim[0]; aim[1] = p.aim[1]; aim[2] = p.aim[2]; dist = p.dist; fov = p.fov; yaw = p.yaw; pitch = p.pitch; }
    const eye = [aim[0] + Math.sin(yaw) * dist * Math.cos(pitch), aim[1] + Math.sin(pitch) * dist, aim[2] + Math.cos(yaw) * dist * Math.cos(pitch)];
    // Seen from very far (the flat end of the view), the depth is measured from just before the room, not from the eye: it stays fine.
    const vp = mul(perspective(fov, VIEW_W / VIEW_H, Math.max(10, dist - 1500), Math.max(40000, dist + 4000)), lookAt(eye, aim, [0, 1, 0]));

    // The model is photographed: drawn first aside, then laid on the screen softened away from the band it is sharp in.
    const model = this.whole && live < 1 ? Math.pow(1 - live, 1.5) : 0;
    if (model > 0.01) gl.bindFramebuffer(gl.FRAMEBUFFER, this.photograph().fb);
    gl.viewport(0, 0, VIEW_W * FINE, VIEW_H * FINE);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    // The sky behind the room, in its planes, each at its distance and as large as the view is there: the far one
    // holds still while the room slides before it, the nearer ones part from it as the view moves.
    if (openings) {
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.flat.p);
      gl.uniformMatrix4fv(this.flat.vp, false, vp); gl.uniform1f(this.flat.glass, 0); gl.uniform1f(this.flat.alpha, 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      // Coming in, the model floats in the dark, the sky seen only through its openings: the room's back, unseen,
      // marks where the sky may show; round it the sky comes back as the view comes down to the game.
      const framed = live < 1 && !!this.whole;
      if (framed) {
        const rw = grid.cols * TILE, rh = -grid.rows * TILE;
        gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        gl.colorMask(false, false, false, false);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, rh, WALL, 0, 1, rw, rh, WALL, 1, 1, rw, 0, WALL, 1, 0, 0, rh, WALL, 0, 1, rw, 0, WALL, 1, 0, 0, 0, WALL, 0, 0]), gl.DYNAMIC_DRAW);
        this.attribs(20, false);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.colorMask(true, true, true, true); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      }
      for (const [z, t] of [[SKY, this.tex.sky], [SKY_MIDDLE, this.tex.skyMiddle], [SKY_NEAR, this.tex.skyNear]] as const) {
        const half = (dist - z) * Math.tan(fov / 2) * (1 + 0.15 * e), wide = half * VIEW_W / VIEW_H;
        const sx0 = aim[0] - wide, sx1 = aim[0] + wide, sy0 = aim[1] + half, sy1 = aim[1] - half;
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([sx0, sy1, z, 0, 1, sx1, sy1, z, 1, 1, sx1, sy0, z, 1, 0, sx0, sy1, z, 0, 1, sx1, sy0, z, 1, 0, sx0, sy0, z, 0, 0]), gl.DYNAMIC_DRAW);
        this.attribs(20, false);
        gl.bindTexture(gl.TEXTURE_2D, t);
        if (framed) {
          gl.stencilFunc(gl.EQUAL, 1, 0xff); gl.uniform1f(this.flat.alpha, 1); gl.drawArrays(gl.TRIANGLES, 0, 6);
          if (live > 0.03) { gl.stencilFunc(gl.NOTEQUAL, 1, 0xff); gl.uniform1f(this.flat.alpha, live * live); gl.drawArrays(gl.TRIANGLES, 0, 6); }
        } else gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.disable(gl.STENCIL_TEST); gl.uniform1f(this.flat.alpha, 1);
      gl.disable(gl.BLEND);
    }
    // The room: its wall and its stone in blocks.
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(this.room.p);
    gl.uniformMatrix4fv(this.room.vp, false, vp); gl.uniform2f(this.room.cam, camX, camY);
    gl.uniform2f(this.room.size, grid.cols * TILE, grid.rows * TILE);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.stone.buf); this.attribs(32, true);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ladders); gl.uniform1i(this.room.ladders, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.holes && openings ? this.holes.tex : this.ladders); gl.uniform1i(this.room.holes, 2);
    gl.uniform1f(this.room.open, openings ? 1 : 0);
    gl.uniform1f(this.room.water, water); gl.uniform1f(this.room.time, this.time);
    if (this.whole && this.whole !== this.wholeFrom) {
      this.wholeTex ??= gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.wholeTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.whole);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.wholeFrom = this.whole;
    }
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.wholeTex ?? this.paintedTex); gl.uniform1i(this.room.whole, 5);
    gl.uniform1f(this.room.live, this.whole ? live : 1);
    gl.uniform3f(this.room.eye, eye[0], eye[1], eye[2]); gl.uniform1f(this.room.deep, 0.8 * e);
    gl.uniform4f(this.room.floor, this.floor.narrow, this.floor.course, this.floor.joint, this.floor.aside);
    // The game's lamps nearest the view, where they are in the room: a flame hangs before the wall, a light a body carries goes with it.
    // The lamps hung in the room first (none may be left out when many small lights are nearer the view), then those that pass; each lot nearest the view first.
    const before = this.stayed;
    this.stayed = lamps.map(l => { const was = before.find(p => Math.hypot(p.x - l.x, p.y - l.y) < 8); return { x: l.x, y: l.y, frames: was ? was.frames + 1 : 0 }; });
    const still = new Map(lamps.map((l, i) => [l, this.stayed[i].frames >= 30] as const));
    const hung = (l: { radius: number; cool?: boolean }): boolean => !!l.cool || (l.radius >= 110 && !!still.get(l as (typeof lamps)[number]));
    const near = [...lamps].sort((a, b) => (hung(a) === hung(b) ? Math.hypot(a.x - aim[0], -a.y - aim[1]) - Math.hypot(b.x - aim[0], -b.y - aim[1]) : hung(a) ? -1 : 1)).slice(0, 16);
    const where = new Float32Array(16 * 4), glow = new Float32Array(16 * 3);
    near.forEach((l, i) => {
      // Where a lamp is in the depth: a hung one by the wall; one that passes (carried, or the flash of a blow) with the bodies. Each lights and throws shadows from there.
      where.set([l.x, -l.y, l.cool ? WALL + 30 : hung(l) ? WALL + 16 : BODY + 8, l.radius * 1.25], i * 4);
      glow.set([l.color[0] / 255 * l.strength, l.color[1] / 255 * l.strength, l.color[2] / 255 * l.strength], i * 3);
    });
    gl.uniform4fv(this.room.lamp, where); gl.uniform3fv(this.room.glow, glow);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.paintedTex); gl.uniform1i(this.room.painted, 3);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.depthsTex); gl.uniform1i(this.room.depths, 6);
    gl.uniform3f(this.room.ambient, painted.ambient[0] / 255, painted.ambient[1] / 255, painted.ambient[2] / 255);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.room); gl.uniform1i(this.room.tex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, this.stone.n);
    // The bats, in the room: behind the stone that stands in front of them, before the pillars behind them.
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.useProgram(this.flat.p);
    gl.uniformMatrix4fv(this.flat.vp, false, vp);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    const x0 = camX, x1 = camX + VIEW_W, y0 = -camY, y1 = -(camY + VIEW_H);
    const at = (z: number): Float32Array => new Float32Array([x0, y1, z, 0, 1, x1, y1, z, 1, 1, x1, y0, z, 1, 0, x0, y1, z, 0, 1, x1, y0, z, 1, 0, x0, y0, z, 0, 0]);
    // The far half of the rain, near the wall.
    if (rain) {
      gl.bufferData(gl.ARRAY_BUFFER, at(RAIN_FAR), gl.DYNAMIC_DRAW); this.attribs(20, false);
      gl.uniform1f(this.flat.glass, 0); gl.uniform1f(this.flat.alpha, 1);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.rainFar);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x0, y1, AIR, 0, 1, x1, y1, AIR, 1, 1, x1, y0, AIR, 1, 0, x0, y1, AIR, 0, 1, x1, y0, AIR, 1, 0, x0, y0, AIR, 0, 0]), gl.DYNAMIC_DRAW);
    this.attribs(20, false);
    gl.uniform1f(this.flat.glass, 0); gl.uniform1f(this.flat.alpha, 1);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.air);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    // The dust, in the depth of the room, behind what stands in front of it; it adds the light it catches.
    if (e > 0.02) {
      if (!this.dust.length) for (let i = 0; i < DUST; i++) this.dust.push({ x: Math.random() * (VIEW_W + 160) - 80, y: Math.random() * (VIEW_H + 80) - 40, z: WALL + 4 + Math.random() * (FRONT + 46 - WALL), drift: 2 + Math.random() * 6, phase: Math.random() * 6.3, size: Math.random() < 0.2 ? 2 : 1 });
      const pts: number[] = [];
      for (const d of this.dust) {
        d.y -= d.drift * dt * 0.6; d.x += Math.sin(this.time * 0.5 + d.phase) * d.drift * dt * 0.5;
        if (d.y < -40) d.y += VIEW_H + 80; if (d.x < -80) d.x += VIEW_W + 160; if (d.x > VIEW_W + 80) d.x -= VIEW_W + 160;
        const lx = camX + d.x, ly = camY + d.y;
        pts.push(lx, -ly, d.z, lx, ly, d.size * (0.6 + 0.4 * Math.sin(this.time * 1.7 + d.phase * 3)) + 0.6);
      }
      gl.useProgram(this.dustProgram.p);
      gl.uniformMatrix4fv(this.dustProgram.vp, false, vp); gl.uniform2f(this.dustProgram.cam, camX, camY);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.DYNAMIC_DRAW);
      this.attribs(24, true); gl.disableVertexAttribArray(3);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.room);
      gl.drawArrays(gl.POINTS, 0, DUST);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.flat.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      this.attribs(20, false);
    }
    gl.depthMask(true);
    // The dark under each body's feet, flat on the floor round them, longer away from the lamp, fading at its rim.
    if (feet.length) {
      const q: number[] = [];
      for (const f of feet) {
        const y = -f.feet + 0.6, z0 = BODY - 12, z1 = BODY + 12;
        q.push(f.from, y, z1, 0, 1, f.to, y, z1, 1, 1, f.to, y, z0, 1, 0, f.from, y, z1, 0, 1, f.to, y, z0, 1, 0, f.from, y, z0, 0, 0);
      }
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.DYNAMIC_DRAW); this.attribs(20, false);
      gl.uniform1f(this.flat.glass, 0); gl.uniform1f(this.flat.alpha, 1);
      gl.bindTexture(gl.TEXTURE_2D, this.footTex);
      gl.drawArrays(gl.TRIANGLES, 0, feet.length * 6);
    }
    // The bodies, in front of the wall, always seen (as in the game); then the glass over all.
    gl.disable(gl.DEPTH_TEST);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x0, y1, BODY, 0, 1, x1, y1, BODY, 1, 1, x1, y0, BODY, 1, 0, x0, y1, BODY, 0, 1, x1, y0, BODY, 1, 0, x0, y0, BODY, 0, 0]), gl.DYNAMIC_DRAW);
    this.attribs(20, false);
    gl.uniform1f(this.flat.glass, 0); gl.uniform1f(this.flat.alpha, 1);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.bodies);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    // The light they give off (halos, glimmers) and the shafts of the windows, with them: added, as the game adds them.
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.shine);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, 1, -1, 0, 1, 1, 1, 1, 0, 1, 0, -1, -1, 0, 0, 1, 1, 1, 0, 1, 0, -1, 1, 0, 0, 0]), gl.DYNAMIC_DRAW);
    // The near half of the weather (rain, snow), before the eye: a film fades it, the model seen from afar.
    if (rain) {
      gl.uniform1f(this.flat.glass, 0); gl.uniform1f(this.flat.alpha, live);
      gl.bufferData(gl.ARRAY_BUFFER, at(RAIN_NEAR), gl.DYNAMIC_DRAW);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.rainNear);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, 1, -1, 0, 1, 1, 1, 1, 0, 1, 0, -1, -1, 0, 0, 1, 1, 1, 0, 1, 0, -1, 1, 0, 0, 0]), gl.DYNAMIC_DRAW);
    }
    // The water, in front of what it covers, as in the game.
    if (water > 0) {
      gl.uniform1f(this.flat.glass, 0); gl.uniform1f(this.flat.alpha, 1);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x0, y1, FRONT + 1, 0, 1, x1, y1, FRONT + 1, 1, 1, x1, y0, FRONT + 1, 1, 0, x0, y1, FRONT + 1, 0, 1, x1, y0, FRONT + 1, 1, 0, x0, y0, FRONT + 1, 0, 0]), gl.DYNAMIC_DRAW);
      gl.uniform1f(this.flat.alpha, live);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.water);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, 1, -1, 0, 1, 1, 1, 1, 0, 1, 0, -1, -1, 0, 0, 1, 1, 1, 0, 1, 0, -1, 1, 0, 0, 0]), gl.DYNAMIC_DRAW);
    }
    gl.uniform1f(this.flat.glass, 1); gl.uniform1f(this.flat.alpha, 1);
    // The light the game lays on its picture (the haze of the lamps, the shafts of the windows, the glow of what is
    // bright), in the room half way between the wall and the bodies (it comes from both): it follows the view. Laid on
    // as the flat game lays it ('screen'): what is already bright does not burn.
    {
      gl.uniform1f(this.flat.glass, 0); gl.uniform1f(this.flat.alpha, 1);
      gl.bufferData(gl.ARRAY_BUFFER, at((WALL + BODY) / 2), gl.DYNAMIC_DRAW);
      gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE);
      gl.uniform1f(this.flat.alpha, live);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.glow);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, 1, -1, 0, 1, 1, 1, 1, 0, 1, 0, -1, -1, 0, 0, 1, 1, 1, 0, 1, 0, -1, 1, 0, 0, 0]), gl.DYNAMIC_DRAW);
      gl.uniform1f(this.flat.glass, 1);
    }
    if (model > 0.01) {
      // The model, photographed: laid on the screen, sharp where the game looks, softer away from it; the glass over it.
      const post = this.photograph();
      const cy = vp[1] * target[0] + vp[5] * target[1] + vp[9] * target[2] + vp[13], cw = vp[3] * target[0] + vp[7] * target[1] + vp[11] * target[2] + vp[15];
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.BLEND);
      gl.useProgram(post.p);
      gl.uniform1f(post.amount, model); gl.uniform1f(post.focus, cw > 0 ? 0.25 + 0.5 * Math.min(1, Math.max(0, (cy / cw) * 0.5 + 0.5)) : 0.5);
      gl.uniform2f(post.px, 1 / (VIEW_W * FINE), 1 / (VIEW_H * FINE));
      gl.bindTexture(gl.TEXTURE_2D, post.tex);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.flat.p);
    }
    // The glass, whole, whatever was drawn before it: the words over a film stay as sharp as over the game.
    gl.uniform1f(this.flat.glass, 1); gl.uniform1f(this.flat.alpha, 1);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.glass);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disable(gl.BLEND);
    if (gl.isContextLost()) this.ok = false;
    this.canvas.style.display = 'block';
    this.drew = true;
  }

  /** Where the model is drawn before it is photographed, and the program that lays it on the screen. */
  private photograph(): NonNullable<Relief['post']> {
    if (this.post) return this.post;
    const gl = this.gl, w = VIEW_W * FINE, h = VIEW_H * FINE;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const depth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_STENCIL, w, h);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, depth);
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, POST_VERTEX], [gl.FRAGMENT_SHADER, POST_FRAGMENT]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a_pos');
    gl.linkProgram(p);
    this.post = { fb, tex, p, amount: gl.getUniformLocation(p, 'u_amount')!, focus: gl.getUniformLocation(p, 'u_focus')!, px: gl.getUniformLocation(p, 'u_px')! };
    gl.useProgram(p); gl.uniform1i(gl.getUniformLocation(p, 'u_tex'), 0);
    return this.post;
  }

  /** Whether the relief is still seen, or only easing back to flat. */
  get shown(): boolean { return this.on || this.k > 0; }

  /** Whether the relief is to be seen this frame: on, easing back, playing a film, or turning round a finishing blow. */
  wants(closing: { zoom: number } | null): boolean { return this.shown || !!this.cinema || (!!closing && bulletTime(closing.zoom, 1.5) > 0); }

  /** Begins the film of coming into a level, over the whole level lit. */
  comeIn(whole: HTMLCanvasElement): void { this.whole = whole; this.cinema = { t: 0, hurry: false }; }

  /** Begins the film of leaving a level won, over the whole level lit as it is left. */
  goOut(whole: HTMLCanvasElement): void { this.whole = whole; this.cinema = { t: 0, hurry: false, out: true }; }

  hide(): void { this.canvas.style.display = 'none'; }
}
