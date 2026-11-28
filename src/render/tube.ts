// The screen as an old tube, for real: a second canvas over the game's, on which a shader draws the
// picture as a cathode-ray tube showed it; or as an old machine showed its own: the twenty-seven colours
// of an Amstrad CPC, the sixteen of a Commodore 64, each on its tube, or the four greens of a Game Boy on
// its glass. A machine's pixel is two of the game's each way, and what its colours cannot say is dithered.
//
// The old tube: The glass bulges; a scan line runs along every row of the
// game, thinner where the picture is bright; the three colours of the phosphors stand side by side;
// the bright parts bleed a little; the colours part towards the edges; the corners go dark.
//
// A browser lets a shader read the picture of a page opened from the disk only if no picture drawn on
// it was fetched as a file: so the game's pictures come packed in a script (dist/pictures.js, see
// src/render/assets.ts), and the tube is the same by a double click as on a site. Should the picture
// be closed to the shader all the same ("tainted"), or the browser have no WebGL, `ok` turns false at
// the first try and the page lays its lines over the picture itself (see index.html), without the bulge.

const VERTEX = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const FRAGMENT = `
precision mediump float;
uniform sampler2D u_tex;
uniform vec2 u_src;
uniform float u_mode;        // 0 the old tube, 1 the Amstrad, 2 the Commodore, 3 the Game Boy
uniform vec3 u_pal[16];      // the colours of the machine, where it has a list of them
varying vec2 v_uv;
// An ordered dither, four by four: what a colour of the machine cannot say is said by two of them, side by side.
float dither2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float dither(vec2 a) { return dither2(0.5 * a) * 0.25 + dither2(a); }
// The picture as the machine had it: its own pixels (two of the game's each way), its own colours.
vec3 machine(vec2 uv) {
  vec2 grid = u_src / 2.0, cell = floor(uv * grid);
  vec3 c = texture2D(u_tex, (cell + 0.5) / grid).rgb;                // between four pixels of the game: their mean
  // What stands out from what is round it stands out more: with so few colours, a figure must not melt into the light it stands in.
  vec3 round = (texture2D(u_tex, (cell + vec2(3.5, 0.5)) / grid).rgb + texture2D(u_tex, (cell + vec2(-2.5, 0.5)) / grid).rgb
              + texture2D(u_tex, (cell + vec2(0.5, 3.5)) / grid).rgb + texture2D(u_tex, (cell + vec2(0.5, -2.5)) / grid).rgb) * 0.25;
  c = max(c + (c - round) * 0.9, 0.0);
  c = pow(c, vec3(0.8)) * 1.06;                                      // the game is dark: lifted a little, or it would all fall to black
  float d = dither(cell) - 0.5;
  if (u_mode < 1.5) return floor(clamp(c + d * 0.34, 0.0, 1.0) * 2.0 + 0.5) / 2.0;      // the Amstrad: nought, half or all of each of three
  if (u_mode < 2.5) {
    // The Commodore: the nearest of its sixteen.
    c = clamp(c + d * 0.2, 0.0, 1.0);
    vec3 best = u_pal[0]; float least = 9.0;
    for (int i = 0; i < 16; i++) { vec3 e = c - u_pal[i]; float far = dot(e * e, vec3(0.3, 0.59, 0.11)); if (far < least) { least = far; best = u_pal[i]; } }
    return best;
  }
  // The Game Boy: four greens, by how bright the picture is.
  float shade = floor(clamp((dot(c, vec3(0.3, 0.59, 0.11)) - 0.03) * 1.9 + d * 0.22, 0.0, 1.0) * 3.0 + 0.5);
  vec3 green = u_pal[0];
  for (int i = 0; i < 4; i++) if (float(i) == shade) green = u_pal[i];
  return green;
}
// The bulge of the glass: the picture pushed out towards its corners.
vec2 bulge(vec2 uv) {
  uv = uv * 2.0 - 1.0;
  vec2 off = abs(uv.yx) / vec2(6.5, 5.0);
  uv += uv * off * off;
  return uv * 0.5 + 0.5;
}
void main() {
  if (u_mode > 2.5) {
    // The Game Boy has no tube: a flat glass, and a fine dark line between its pixels.
    vec2 f = fract(v_uv * u_src / 2.0);
    float line = max(step(0.86, f.x), step(0.86, f.y));
    gl_FragColor = vec4(machine(v_uv) * (1.0 - 0.16 * line), 1.0);
    return;
  }
  vec2 uv = bulge(v_uv);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  if (u_mode > 0.5) {
    // An old machine, on its tube: its picture, a scan line along each of its rows, the corners dark.
    vec3 m = machine(uv);
    float row = 0.5 + 0.5 * cos(6.28318 * uv.y * u_src.y / 2.0);
    m *= 1.0 - 0.2 * (1.0 - row);
    vec2 w = uv * (1.0 - uv);
    m *= pow(clamp(w.x * w.y * 18.0, 0.0, 1.0), 0.3);
    gl_FragColor = vec4(m * 1.12, 1.0);
    return;
  }
  // The colours part a little, more towards the edges.
  vec2 part = (uv - 0.5) * 0.0016;
  vec3 col = vec3(texture2D(u_tex, uv + part).r, texture2D(u_tex, uv).g, texture2D(u_tex, uv - part).b);
  // What is bright bleeds onto what is next to it.
  vec2 px = 1.0 / u_src;
  vec3 glow = (texture2D(u_tex, uv + vec2(px.x, 0.0)).rgb + texture2D(u_tex, uv - vec2(px.x, 0.0)).rgb
             + texture2D(u_tex, uv + vec2(0.0, px.y)).rgb + texture2D(u_tex, uv - vec2(0.0, px.y)).rgb) * 0.25;
  col = mix(col, max(col, glow), 0.22);
  // A scan line along every row of the game: dark between two rows, less so where it is bright.
  float beam = 0.5 + 0.5 * cos(6.28318 * uv.y * u_src.y);
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  col *= 1.0 - (0.46 - 0.22 * lum) * (1.0 - beam);
  // The phosphors: red, green, blue, side by side.
  float m = mod(gl_FragCoord.x, 3.0);
  col *= vec3(m < 1.0 ? 1.0 : 0.8, (m >= 1.0 && m < 2.0) ? 1.0 : 0.8, m >= 2.0 ? 1.0 : 0.8);
  // The corners go dark.
  vec2 v = uv * (1.0 - uv);
  col *= pow(clamp(v.x * v.y * 18.0, 0.0, 1.0), 0.3);
  gl_FragColor = vec4(col * 1.55, 1.0);
}`;

// The sixteen colours of the Commodore 64, and the four greens of the Game Boy from dark to light.
const C64 = [0x000000, 0xffffff, 0x813338, 0x75cec8, 0x8e3c97, 0x56ac4d, 0x2e2c9b, 0xedf171, 0x8e5029, 0x553800, 0xc46c71, 0x4a4a4a, 0x7b7b7b, 0xa9ff9f, 0x706deb, 0xb2b2b2];
const GAMEBOY = [0x0f380f, 0x306230, 0x8bac0f, 0x9bbc0f];
const MODES: Readonly<Record<string, { mode: number; colours: readonly number[] }>> = { tube: { mode: 0, colours: [] }, amstrad: { mode: 1, colours: [] }, c64: { mode: 2, colours: C64 }, gameboy: { mode: 3, colours: GAMEBOY } };

export class Tube {
  /** False once the browser has refused it (no WebGL, or a picture it may not read). */
  ok = false;
  private readonly gl: WebGLRenderingContext | null = null;
  private mode: WebGLUniformLocation | null = null;
  private pal: WebGLUniformLocation | null = null;

  constructor(private readonly glass: HTMLCanvasElement, private readonly source: HTMLCanvasElement) {
    let gl: WebGLRenderingContext | null = null;
    try { gl = glass.getContext('webgl', { alpha: false, antialias: false }); } catch { gl = null; }
    if (!gl) return;
    const shader = (type: number, code: string): WebGLShader | null => {
      const s = gl!.createShader(type);
      if (!s) return null;
      gl!.shaderSource(s, code); gl!.compileShader(s);
      return gl!.getShaderParameter(s, gl!.COMPILE_STATUS) ? s : null;
    };
    const vs = shader(gl.VERTEX_SHADER, VERTEX), fs = shader(gl.FRAGMENT_SHADER, FRAGMENT), program = gl.createProgram();
    if (!vs || !fs || !program) return;
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.uniform2f(gl.getUniformLocation(program, 'u_src'), source.width, source.height);
    this.mode = gl.getUniformLocation(program, 'u_mode'); this.pal = gl.getUniformLocation(program, 'u_pal');
    gl.uniform1f(this.mode, 0);
    this.gl = gl;
    this.ok = true;
  }

  /** Which screen the glass shows from now on: 'tube', or an old machine ('amstrad', 'c64', 'gameboy'). */
  show(screen: string): void {
    const gl = this.gl, m = MODES[screen];
    if (!gl || !m) return;
    gl.uniform1f(this.mode, m.mode);
    const flat = new Float32Array(48);
    m.colours.forEach((c, i) => { flat[i * 3] = ((c >> 16) & 255) / 255; flat[i * 3 + 1] = ((c >> 8) & 255) / 255; flat[i * 3 + 2] = (c & 255) / 255; });
    gl.uniform3fv(this.pal, flat);
  }

  /** The size of the glass on the screen, in its own pixels. */
  resize(width: number, height: number): void {
    if (this.glass.width !== width) this.glass.width = width;
    if (this.glass.height !== height) this.glass.height = height;
  }

  /** Draws the game's picture, as it is now, on the glass. */
  draw(): void {
    const gl = this.gl;
    if (!gl || !this.ok) return;
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.source); }
    catch { this.ok = false; return; }                  // the picture is closed to the shader: the page's own lines instead
    gl.viewport(0, 0, this.glass.width, this.glass.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
