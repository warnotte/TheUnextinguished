// The options: how loud the music and the sounds are, whether blows draw blood or only ash, and the
// easy mode (both for the younger players); the hints, the screen, and whether the best run of a level is
// shown again beside the hero (see src/replay.ts). They are kept in the browser, as the board is. All but
// the easy mode change only what is seen and heard; in the easy mode the hero takes half of every
// blow, and no time goes on the board.

import type { PadPresses } from './input';
import type { Store } from './records';

export type Blood = 'red' | 'ash';
export type Difficulty = 'normal' | 'easy';
/** The screen: sharp; as an old tube showed it; or with the colours and the pixels of an old machine. */
export const SCREENS = ['sharp', 'tube', 'amstrad', 'c64', 'gameboy'] as const;
export type Screen = (typeof SCREENS)[number];
export const SCREEN_NAMES: Readonly<Record<Screen, string>> = { sharp: 'SHARP', tube: 'OLD TUBE', amstrad: 'AMSTRAD CPC', c64: 'COMMODORE 64', gameboy: 'GAME BOY' };
/** How the game is seen: flat, as it is, or set in relief (src/render/relief.ts). */
export type View = 'flat' | 'relief';
export interface Options { music: number; sounds: number; blood: Blood; difficulty: Difficulty; hints: boolean; screen: Screen; rival: boolean; view: View }

/** The top of the music and the sounds; the middle level, 7, is the mix the game was made with. */
export const LEVELS = 10;
const MIDDLE = 7;
export const DEFAULT_OPTIONS: Readonly<Options> = Object.freeze({ music: MIDDLE, sounds: MIDDLE, blood: 'red', difficulty: 'normal', hints: true, screen: 'sharp', rival: true, view: 'flat' });

const KEY = 'unextinguished.options';

/**
 * The options kept in the store; whatever cannot be read there is the default. On a screen that is touched
 * (`touch`), a player who has chosen nothing yet starts in the easy mode: fingers on glass are not keys.
 */
export function loadOptions(store: Store, touch = false): Options {
  let kept: unknown = null;
  try { kept = JSON.parse(store.get(KEY) ?? 'null'); } catch { kept = null; }
  const o = (kept && typeof kept === 'object' ? kept : {}) as Record<string, unknown>;
  const level = (v: unknown, fallback: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(LEVELS, Math.round(v))) : fallback;
  return {
    music: level(o.music, DEFAULT_OPTIONS.music),
    sounds: level(o.sounds, DEFAULT_OPTIONS.sounds),
    blood: o.blood === 'ash' || o.blood === 'red' ? o.blood : DEFAULT_OPTIONS.blood,
    difficulty: o.difficulty === 'easy' || o.difficulty === 'normal' ? o.difficulty : touch ? 'easy' : DEFAULT_OPTIONS.difficulty,
    hints: typeof o.hints === 'boolean' ? o.hints : DEFAULT_OPTIONS.hints,
    rival: typeof o.rival === 'boolean' ? o.rival : DEFAULT_OPTIONS.rival,
    view: o.view === 'relief' ? 'relief' : 'flat',
    // An earlier game kept only whether the screen was an old tube: a yes or a no.
    screen: SCREENS.includes(o.screen as Screen) ? (o.screen as Screen) : o.crt === true ? 'tube' : DEFAULT_OPTIONS.screen,
  };
}

export function saveOptions(store: Store, o: Options): void {
  store.set(KEY, JSON.stringify({ music: o.music, sounds: o.sounds, blood: o.blood, difficulty: o.difficulty, hints: o.hints, screen: o.screen, rival: o.rival, view: o.view }));
}

/** What a level makes of the loudness the game was made with: 1 at the middle, nothing at 0. */
export function levelGain(level: number): number { return (level / MIDDLE) ** 2; }

export const OPTION_LINES = ['MUSIC', 'SOUNDS', 'BLOOD', 'DIFFICULTY', 'HINTS', 'SCREEN', 'BEST RUN', 'JUKEBOX', 'VIEW', 'BACK'] as const;
export type Changed = 'music' | 'sounds' | 'blood' | 'difficulty' | 'hints' | 'screen' | 'rival' | 'tune' | 'view' | null;

/** A tune of the jukebox: the name of the place it is the tune of, the tune, and the one played once before it. */
export interface Tune { title: string; tune: string; intro: string }

/** The tunes of a game, for its jukebox: the title's, each level's under the name of the level, the end's. */
export function jukebox(titleTune: string, levels: readonly { title: string; music: string; intro: string; ending: string }[]): Tune[] {
  const out: Tune[] = [{ title: 'THE TITLE', tune: titleTune, intro: '' }];
  for (const l of levels) if (l.music && !out.some(t => t.tune === l.music)) out.push({ title: l.title, tune: l.music, intro: l.intro });
  for (const l of levels) if (l.ending && !out.some(t => t.tune === l.ending)) out.push({ title: 'THE END', tune: l.ending, intro: '' });
  return out;
}

/** The options screen: a line chosen, the options as they are being set, whether it is closed. */
export class OptionsMenu {
  line = 0;
  done = false;
  /** What the last move changed, or null. */
  changed: Changed = null;
  readonly options: Options;
  private at: number;

  /** `tunes`: what the jukebox can play, and `playing` which of them plays now; none: its line does nothing. */
  constructor(o: Options, private readonly tunes: readonly Tune[] = [], playing = 0) { this.options = { ...o }; this.at = Math.max(0, Math.min(tunes.length - 1, playing)); }

  /** The tune the jukebox is on, if it has any. */
  get playing(): Tune | null { return this.tunes[this.at] ?? null; }

  up(): void { this.changed = null; this.line = Math.max(0, this.line - 1); }
  down(): void { this.changed = null; this.line = Math.min(OPTION_LINES.length - 1, this.line + 1); }
  left(): void { this.turn(-1); }
  right(): void { this.turn(1); }
  /** Jump or A: the blood or the difficulty turns, BACK closes; on a level it does nothing. */
  confirm(): void {
    this.changed = null;
    if (['BLOOD', 'DIFFICULTY', 'HINTS', 'SCREEN', 'BEST RUN', 'JUKEBOX', 'VIEW'].includes(OPTION_LINES[this.line])) this.turn(1);
    else if (OPTION_LINES[this.line] === 'BACK') this.done = true;
  }
  back(): void { this.changed = null; this.done = true; }

  private turn(by: 1 | -1): void {
    this.changed = null;
    const o = this.options, what = OPTION_LINES[this.line];
    if (what === 'MUSIC' || what === 'SOUNDS') {
      const key = what === 'MUSIC' ? 'music' : 'sounds', was = o[key];
      o[key] = Math.max(0, Math.min(LEVELS, was + by));
      if (o[key] !== was) this.changed = key;
    } else if (what === 'BLOOD') {
      o.blood = o.blood === 'red' ? 'ash' : 'red';
      this.changed = 'blood';
    } else if (what === 'DIFFICULTY') {
      o.difficulty = o.difficulty === 'normal' ? 'easy' : 'normal';
      this.changed = 'difficulty';
    } else if (what === 'HINTS') {
      o.hints = !o.hints;
      this.changed = 'hints';
    } else if (what === 'SCREEN') {
      o.screen = SCREENS[(SCREENS.indexOf(o.screen) + by + SCREENS.length) % SCREENS.length];
      this.changed = 'screen';
    } else if (what === 'BEST RUN') {
      o.rival = !o.rival;
      this.changed = 'rival';
    } else if (what === 'VIEW') {
      o.view = o.view === 'flat' ? 'relief' : 'flat';
      this.changed = 'view';
    } else if (what === 'JUKEBOX' && this.tunes.length) {
      // Heard, not kept: when the options close the place has its own tune again.
      this.at = (this.at + by + this.tunes.length) % this.tunes.length;
      this.changed = 'tune';
    }
  }
}

const UP = ['ArrowUp', 'z', 'Z', 'w', 'W'], DOWN = ['ArrowDown', 's', 'S'];
const LEFT = ['ArrowLeft', 'q', 'Q', 'a', 'A'], RIGHT = ['ArrowRight', 'd', 'D'];
const CONFIRM = ['Enter', ' ', 'k', 'K'], BACK = ['Escape', 'o', 'O', 'Backspace'];

/** The keys typed and the gamepad pressed in a frame, on the screen; what the last of them changed. */
export function feedOptions(menu: OptionsMenu, typed: readonly string[], pad: PadPresses): Changed {
  let last: Changed = null;
  const after = (): void => { if (menu.changed) last = menu.changed; };
  for (const k of typed) {
    if (menu.done) break;
    if (UP.includes(k)) menu.up();
    else if (DOWN.includes(k)) menu.down();
    else if (LEFT.includes(k)) menu.left();
    else if (RIGHT.includes(k)) menu.right();
    else if (CONFIRM.includes(k)) menu.confirm();
    else if (BACK.includes(k)) menu.back();
    after();
  }
  if (!menu.done) {
    if (pad.up) menu.up();
    if (pad.down) menu.down();
    if (pad.left) { menu.left(); after(); }
    if (pad.right) { menu.right(); after(); }
    if (pad.confirm) { menu.confirm(); after(); }
    if (pad.back || pad.finish || pad.options || pad.select) menu.back();
  }
  return last;
}
