// The words of the title and of the end, written over the scenery: the name of the game in flame,
// the controls, and the tally of the run.

import { VIEW_H, VIEW_W } from './camera';
import { CREDITS, CREDITS_SPEED, CREDITS_STEP, clockText, creditsLength } from '../campaign';
import { type Initials, NAME_LENGTH } from '../initials';
import { LEVELS, OPTION_LINES, type OptionsMenu, SCREEN_NAMES } from '../options';
import type { Entry } from '../records';
import { PLACES } from '../records';
import { drawFlames } from './flames';
import { centered, text, textWidth } from './text';
import { VERSION } from '../version';

const FIRE = ['#fff3c4', '#ffc93c', '#ff8a2a', '#e0401c'];
const PALE = '#e2d8f0', DIM = '#9d93b8', GOLD = '#ffe27a', VERSION_DIM = '#6f6890';
const hash = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// What the scenery needs to stay behind the words: darker, and darker still where the words are;
// lighter over the dawn of the end, so that it is seen.
function veil(g: CanvasRenderingContext2D, light = false): void {
  g.fillStyle = light ? 'rgba(8,6,18,0.1)' : 'rgba(8,6,18,0.32)'; g.fillRect(0, 0, VIEW_W, VIEW_H);
  const top = g.createLinearGradient(0, 0, 0, 130);
  top.addColorStop(0, 'rgba(8,6,18,0.85)'); top.addColorStop(1, 'rgba(8,6,18,0)');
  g.fillStyle = top; g.fillRect(0, 0, VIEW_W, 130);
  const low = g.createLinearGradient(0, VIEW_H - 90, 0, VIEW_H);
  low.addColorStop(0, 'rgba(8,6,18,0)'); low.addColorStop(1, 'rgba(8,6,18,0.9)');
  g.fillStyle = low; g.fillRect(0, VIEW_H - 90, VIEW_W, 90);
}

// Sparks that rise all over the picture, the same at the same time t.
function sparks(g: CanvasRenderingContext2D, t: number): void {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const speed = 14 + hash(i, 1) * 30, life = VIEW_H + 60;
    const y = VIEW_H + 20 - ((t * speed + hash(i, 2) * life) % life);
    const x = hash(i, 3) * VIEW_W + Math.sin(t * (0.6 + hash(i, 4)) + i) * 10;
    g.fillStyle = FIRE[i % 3];
    g.globalAlpha = 0.35 + 0.65 * Math.min(1, (y + 40) / VIEW_H);
    g.fillRect(Math.round(x), Math.round(y), i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
  }
  g.restore();
}

// The name of the game, in letters of flame that breathe. `lit` true (the title): they catch fire one
// after the other as the title comes, cold cinders before, a white flash as each takes.
const CATCH = 3.1, EACH = 0.085;       // seconds before the first letter takes (after the first lightning), and from one to the next
function name(g: CanvasRenderingContext2D, t: number, lighting = false): void {
  const big = 7, word = 'UNEXTINGUISHED', y = 56, h = 5 * big;
  const taken = lighting ? Math.max(0, Math.min(word.length, (t - CATCH) / EACH)) : word.length, share = taken / word.length;
  g.save(); g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(VIEW_W / 2, y + h / 2, 10, VIEW_W / 2, y + h / 2, 260);
  glow.addColorStop(0, `rgba(255,120,40,${((0.32 + 0.06 * Math.sin(t * 4.3) + 0.04 * Math.sin(t * 11)) * share).toFixed(3)})`); glow.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = glow; g.fillRect(0, y + h / 2 - 260, VIEW_W, 520);
  g.restore();
  const x = Math.round((VIEW_W - textWidth(word, big)) / 2);
  const flame = g.createLinearGradient(0, y, 0, y + h);
  flame.addColorStop(0, FIRE[0]); flame.addColorStop(0.45, FIRE[1]); flame.addColorStop(1, FIRE[3]);
  const since = (i: number): number => (lighting ? t - CATCH - i * EACH : 9);
  // Their shadows; over them the fire, which rises from the ink of every letter that has taken; then their faces.
  for (let i = 0; i < word.length; i++) text(g, word[i], x + i * 4 * big + 4, y + 4, since(i) >= 0 ? '#4a0a0c' : '#120408', big);
  if (lighting) drawFlames(g, t, word, x, y, big, i => since(i) / 0.7);
  text(g, 'THE', Math.round((VIEW_W - textWidth('THE', 3)) / 2) + 1, 33, '#1a0608', 3);
  centered(g, 'THE', 32, PALE, 3);
  for (let i = 0; i < word.length; i++) {
    const lx = x + i * 4 * big, at = since(i);
    if (at < 0) { text(g, word[i], lx, y, '#3a1410', big); continue; }                      // a cold cinder yet
    text(g, word[i], lx, y, at < 0.1 ? '#ffffff' : flame, big);
    if (at < 0.35) {
      // It takes: a burst of light, and sparks flung up from it.
      g.save(); g.globalCompositeOperation = 'lighter';
      const burst = g.createRadialGradient(lx + 10, y + h / 2, 2, lx + 10, y + h / 2, 46);
      burst.addColorStop(0, `rgba(255,220,150,${(0.7 * (1 - at / 0.35)).toFixed(3)})`); burst.addColorStop(1, 'rgba(255,150,60,0)');
      g.fillStyle = burst; g.fillRect(lx - 40, y - 40, 100, h + 80);
      for (let k = 0; k < 5; k++) {
        const a = hash(i, k) * Math.PI - Math.PI, far = at * (90 + hash(k, i) * 140);
        g.fillStyle = FIRE[k % 3]; g.fillRect(Math.round(lx + 10 + Math.cos(a) * far), Math.round(y + h / 2 + Math.sin(a) * far + at * at * 160), 2, 2);
      }
      g.restore();
    }
  }
}

/** The monk's pictures for the title: his frames standing, and their dark outline. */
export interface TitleHero { idle: CanvasImageSource[]; dark: CanvasImageSource[] }

// The monk, large, in the foreground, on a dark rise at the left: he looks at the place he must cross,
// the ember he carries in his hand, its light on him and on the ground, its sparks going up.
/** `lit`: how far his ember has come out of the dark, 0 to 1; `slide`: how far the foreground has slid (px). */
export function hero(g: CanvasRenderingContext2D, t: number, h: TitleHero, lit = 1, slide = 0): void {
  const BIG = 3, fx = 96 + slide, fy = 318;
  // The rise he stands on, black against the place.
  g.fillStyle = '#06040c';
  g.beginPath(); g.moveTo(-80, VIEW_H); g.lineTo(-80, fy - 4);
  for (let x = 0; x <= 300; x += 6) g.lineTo(x + slide, fy - 4 + Math.pow(Math.max(0, x - 120) / 180, 2) * 46 + (hash(x, 9) < 0.3 ? -2 : 0));
  g.lineTo(300 + slide, VIEW_H); g.closePath(); g.fill();
  const n = Math.floor(t * 4) % h.idle.length, bob = Math.round(Math.sin(t * 1.6) * 1);
  const draw = (pic: CanvasImageSource): void => {
    const w = (pic as HTMLCanvasElement).width, hh = (pic as HTMLCanvasElement).height;
    g.drawImage(pic, fx - 40 * BIG, fy - hh * BIG + bob, w * BIG, hh * BIG);
  };
  const smooth = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false;
  draw(h.idle[n]);
  g.globalAlpha = 0.28; draw(h.dark[n]); g.globalAlpha = 1;         // in the dark of the foreground
  g.imageSmoothingEnabled = smooth;
  // The ember in his hand: its light, its flame, its sparks.
  const ex = fx + 34, ey = fy - 84 + bob, flick = (0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 7.3)) * lit;
  g.save(); g.globalCompositeOperation = 'lighter';
  const light = g.createRadialGradient(ex, ey, 2, ex, ey, 150);
  light.addColorStop(0, `rgba(255,170,70,${(0.55 * flick).toFixed(3)})`); light.addColorStop(0.3, `rgba(255,110,40,${(0.2 * flick).toFixed(3)})`); light.addColorStop(1, 'rgba(255,90,30,0)');
  g.fillStyle = light; g.fillRect(ex - 150, ey - 150, 300, 300);
  g.restore();
  // Drawn in his own large pixels (three of the screen each).
  const tall = Math.round(5 + 2 * flick + Math.sin(t * 19)), P = 3;
  const px = (x: number, y: number, w: number, hh: number, c: string): void => { g.fillStyle = c; g.fillRect(ex + x * P, ey + y * P, w * P, hh * P); };
  px(-2, -tall + 1, 4, tall, FIRE[3]); px(-1, -tall, 2, 1, FIRE[3]);
  px(-1, -tall + 2, 3, tall - 2, FIRE[2]); px(-1, -tall + 4, 2, tall - 4, FIRE[1]); px(0, -2, 1, 2, FIRE[0]);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const life = (t * (0.5 + hash(i, 21) * 0.5) + hash(i, 22)) % 1;
    g.globalAlpha = 1 - life; g.fillStyle = FIRE[i % 3];
    g.fillRect(Math.round(ex + Math.sin(t * 2 + i * 1.7) * (4 + life * 10) + life * life * 90), Math.round(ey - 8 - life * 60), 2, 2);      // going off on the wind
  }
  g.restore();
}

function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.fillStyle = 'rgba(10,8,20,0.78)'; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(154,143,192,0.7)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

const blink = (t: number): boolean => t % 1.1 < 0.8;

/** What is written on the four keys that move the hero, on this keyboard; the game says so once it knows. */
export const keyboard = { letters: 'W A S D' };
// What each move is done with: the arrows and the left hand; or the letters and the right hand; or a gamepad.
const CONTROLS: [string, string, string, string][] = [
  ['MOVE', 'ARROWS', '', 'STICK'],
  ['JUMP', 'SPACE', 'K', 'A'],
  ['STRIKE', 'X', 'J', 'X'],
  ['GUARD', 'C', 'L', 'LB'],
  ['CHARGE', 'V', 'I', 'Y'],
];

/** The title: the controls, or a table of the board (`page`), in turn; or the options, while they are open. */
export function drawTitle(g: CanvasRenderingContext2D, t: number, page: { title: string; entries: Entry[] } | 'controls' | null = null, menu: OptionsMenu | null = null, musicOn = true, start: { lines: string[]; at: number } | null = null, monk: TitleHero | null = null): void {
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (page || menu) veil(g);                   // the first page shows the picture as it is
  else {
    const top = g.createLinearGradient(0, 0, 0, 120);
    top.addColorStop(0, 'rgba(4,4,10,0.6)'); top.addColorStop(1, 'rgba(4,4,10,0)');
    g.fillStyle = top; g.fillRect(0, 0, VIEW_W, 120);
  }
  sparks(g, t);
  void monk;
  name(g, t, true);
  if (t > CATCH + 14 * EACH + 0.2) centered(g, 'A GOTHIC PLATFORM FIGHTER', 104, '#c9bfe0');

  // The version of the game, small, in the corner: the number of commits GitHub shows is its last number.
  text(g, VERSION, VIEW_W - 6 - textWidth(VERSION, 1), VIEW_H - 9, VERSION_DIM, 1);

  const px = 160, pw = 320, py = 128;
  if (menu) { drawOptions(g, t, menu, musicOn); return; }
  if (page) panel(g, px, py, pw, 136);
  if (page && page !== 'controls') drawTable(g, page.title, page.entries, px, py, pw);
  else if (page === 'controls') {
  const col = [px + 16, px + 92, px + 168, px + 252];
  text(g, 'KEYBOARD', col[1], py + 12, GOLD); text(g, 'OR', col[2], py + 12, GOLD); text(g, 'GAMEPAD', col[3], py + 12, GOLD);
  CONTROLS.forEach(([what, key, other, pad], i) => {
    const y = py + 32 + i * 16;
    text(g, what, col[0], y, DIM); text(g, key, col[1], y, PALE); text(g, other || keyboard.letters, col[2], y, PALE); text(g, pad, col[3], y, PALE);
  });
  centered(g, 'THE CHARGE COSTS AN EMBER', py + 116, DIM);
  }

  if (start) start.lines.forEach((line, i) => {
    // The way back: the choice in gold between its arrows, the other dim; up and down choose, jump starts.
    const here = i === start.at;
    centered(g, here ? `> ${line} <` : line, 278 + i * 18, here ? GOLD : DIM);
  });
  else if (t > CATCH + 2 && blink(t)) centered(g, 'PRESS JUMP TO START', 286, GOLD, 3);
  if (t > CATCH + 1.6) centered(g, 'F FULL SCREEN    M MUSIC    P PAUSE    H COLLISIONS    O OPTIONS', 334, DIM);
}

/** How the options are worked. Not Escape: in full screen the browser takes it for itself. */
export const OPTIONS_HINT = 'ARROWS CHOOSE AND CHANGE  O BACK';

/**
 * The options, in a panel in the middle of the picture: the line chosen in gold, the levels as ten
 * squares, the blood red or ash, and how to work it under them.
 */
export function drawOptions(g: CanvasRenderingContext2D, t: number, menu: OptionsMenu, musicOn: boolean): void {
  const ROW = 20, px = 150, pw = 340, ph = 64 + OPTION_LINES.length * ROW, py = Math.round(222 - ph / 2);      // as tall as its lines, under the name
  g.fillStyle = 'rgba(10,8,20,0.94)'; g.fillRect(px, py, pw, ph);
  g.strokeStyle = 'rgba(154,143,192,0.8)'; g.lineWidth = 2; g.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
  centered(g, 'OPTIONS', py + 12, GOLD);
  const o = menu.options;
  OPTION_LINES.forEach((what, i) => {
    const y = py + 36 + i * ROW, here = i === menu.line;
    if (here && blink(t * 2)) text(g, '>', px + 22, y, GOLD);
    text(g, what, px + 38, y, here ? GOLD : PALE);
    const vx = px + 150;
    if (what === 'MUSIC' && !musicOn) text(g, 'OFF', vx, y, DIM);
    else if (what === 'MUSIC' || what === 'SOUNDS') {
      const level = what === 'MUSIC' ? o.music : o.sounds;
      for (let k = 0; k < LEVELS; k++) {
        const x = vx + k * 15;
        if (k < level) { g.fillStyle = here ? GOLD : PALE; g.fillRect(x, y, 11, 10); }
        else { g.strokeStyle = DIM; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, 10, 9); }
      }
    } else if (what === 'BLOOD') text(g, o.blood === 'red' ? 'RED' : 'ASH', vx, y, o.blood === 'red' ? '#ff6a5a' : '#b3aeb8');
    else if (what === 'DIFFICULTY') text(g, o.difficulty === 'easy' ? 'EASY' : 'NORMAL', vx, y, o.difficulty === 'easy' ? '#8ff0c0' : PALE);
    else if (what === 'HINTS') text(g, o.hints ? 'ON' : 'OFF', vx, y, o.hints ? PALE : DIM);
    else if (what === 'SCREEN') text(g, SCREEN_NAMES[o.screen], vx, y, o.screen === 'sharp' ? PALE : '#9fe0ff');
    else if (what === 'BEST RUN') text(g, o.rival ? 'SHOWN' : 'HIDDEN', vx, y, o.rival ? PALE : DIM);
    else if (what === 'VIEW') text(g, o.view === 'relief' ? 'RELIEF' : 'FLAT', vx, y, o.view === 'relief' ? GOLD : PALE);
    else if (what === 'JUKEBOX') text(g, menu.playing?.title ?? '-', vx, y, here ? GOLD : PALE);
  });
  // At the foot: how to work the screen; on the line of the jukebox, the machines that play its tune (the tune's
  // own script says them, once it has come).
  const machines = OPTION_LINES[menu.line] === 'JUKEBOX' && menu.playing ? ((globalThis as { MUSIC_CHIPS?: Record<string, string> }).MUSIC_CHIPS?.[menu.playing.tune] ?? '') : '';
  centered(g, machines || OPTIONS_HINT, py + ph - 22, machines ? '#9fe0ff' : DIM);
}

/** The end: the name again, what the run cost, and the name asked for if the run goes on the board. */
export function drawEnd(g: CanvasRenderingContext2D, t: number, lines: string[], naming: Initials | null = null, note: string | null = null): void {
  g.setTransform(1, 0, 0, 1, 0, 0);
  veil(g, true);
  sparks(g, t);
  name(g, t);
  centered(g, 'EVERY ROOM IS CLEARED', 104, '#fff1d6');
  const py = 132, ph = 30 + lines.length * 26;
  panel(g, 130, py, 380, ph);
  lines.forEach((line, i) => centered(g, line, py + 18 + i * 26, i === lines.length - 1 ? DIM : PALE, 3));
  if (naming && !naming.done) {
    centered(g, 'A RUN FOR THE BOARD  ENTER YOUR NAME', 272, GOLD);
    drawName(g, naming, 288, t);
    centered(g, 'TYPE IT  THEN ENTER     GAMEPAD  UP DOWN  A  START', 322, DIM);
    return;
  }
  if (note) centered(g, note, 274, GOLD);
  if (t > 1.5 && blink(t)) centered(g, 'PRESS JUMP', 300, GOLD, 3);
}

/** The credits, rolling up over the place, and the last line, the thanks, coming to rest in the middle. */
export function drawCredits(g: CanvasRenderingContext2D, t: number): void {
  g.setTransform(1, 0, 0, 1, 0, 0);
  veil(g, true);
  g.fillStyle = 'rgba(8,6,18,0.18)'; g.fillRect(0, 0, VIEW_W, VIEW_H);
  sparks(g, t);
  const shift = Math.min(t, creditsLength(VIEW_H)) * CREDITS_SPEED;
  CREDITS.forEach((c, i) => {
    const y = Math.round(VIEW_H + i * CREDITS_STEP - shift);
    if (y < -30 || y > VIEW_H + 10 || !c.text) return;
    centered(g, c.text, y, c.head ? GOLD : PALE, c.big ? 3 : 2);
  });
  if (t > creditsLength(VIEW_H) && blink(t)) centered(g, 'PRESS JUMP', 300, DIM);
}

/** A table of the board: its places, names and times; the empty places dashed. */
function drawTable(g: CanvasRenderingContext2D, title: string, entries: Entry[], px: number, py: number, pw: number): void {
  centered(g, title, py + 12, GOLD);
  for (let i = 0; i < PLACES; i++) {
    const e = entries[i], y = py + 36 + i * 18, color = e ? (i === 0 ? GOLD : PALE) : DIM;
    text(g, `${i + 1}`, px + 40, y, color);
    text(g, e ? e.name : '-------', px + 76, y, color);
    const time = e ? clockText(e.time) : '-:--';
    text(g, time, px + pw - 40 - textWidth(time), y, color);
  }
}

/** A name as it is given: its letters large, a line under each, the one under the cursor blinking. */
export function drawName(g: CanvasRenderingContext2D, name: Initials, y: number, t: number): void {
  const step = 22, x0 = Math.round((VIEW_W - step * NAME_LENGTH) / 2) + 3;
  const shown = name.shown;
  for (let i = 0; i < NAME_LENGTH; i++) {
    const x = x0 + i * step, here = i === name.at && !name.done;
    if (!(here && Math.floor(t * 5) % 2)) text(g, shown[i], x, y, here ? GOLD : PALE, 4);
    g.fillStyle = here ? GOLD : DIM; g.fillRect(x - 1, y + 23, 14, 2);
  }
}
