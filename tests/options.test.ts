import { describe, expect, it } from 'vitest';
import type { PadPresses } from '../src/input';
import { DEFAULT_OPTIONS, feedOptions, levelGain, loadOptions, OPTION_LINES, OptionsMenu, saveOptions, SCREEN_NAMES, SCREENS, jukebox } from '../src/options';
import type { Store } from '../src/records';
import { OPTIONS_HINT } from '../src/render/title';

const store = (seed: Record<string, string> = {}): Store & { data: Map<string, string> } => {
  const data = new Map(Object.entries(seed));
  return { data, get: k => data.get(k) ?? null, set: (k, v) => { data.set(k, v); } };
};
const KEY = 'unextinguished.options';
const NO_PAD: PadPresses = { up: false, down: false, left: false, right: false, confirm: false, back: false, finish: false, options: false, select: false };

describe('the options, kept in the browser', () => {
  it('are the defaults in an empty store', () => {
    expect(loadOptions(store())).toEqual(DEFAULT_OPTIONS);
    expect(DEFAULT_OPTIONS).toEqual({ music: 7, sounds: 7, blood: 'red', difficulty: 'normal', hints: true, screen: 'sharp', rival: true, view: 'flat' });
  });

  it('come back as they were saved', () => {
    const s = store();
    saveOptions(s, { music: 3, sounds: 10, blood: 'ash', difficulty: 'easy', hints: false, screen: 'c64', rival: false, view: 'relief' });
    expect(loadOptions(s)).toEqual({ music: 3, sounds: 10, blood: 'ash', difficulty: 'easy', hints: false, screen: 'c64', rival: false, view: 'relief' });
  });

  it('fall back to the defaults, value by value, when what was kept cannot be read', () => {
    expect(loadOptions(store({ [KEY]: 'garbage' }))).toEqual(DEFAULT_OPTIONS);
    expect(loadOptions(store({ [KEY]: '{"music":42}' }))).toEqual({ ...DEFAULT_OPTIONS, music: 10 });
    expect(loadOptions(store({ [KEY]: '{"music":-3,"sounds":4.6}' }))).toEqual({ ...DEFAULT_OPTIONS, music: 0, sounds: 5 });
    expect(loadOptions(store({ [KEY]: '{"blood":"green"}' }))).toEqual(DEFAULT_OPTIONS);
    expect(loadOptions(store({ [KEY]: '{"difficulty":"hard"}' }))).toEqual(DEFAULT_OPTIONS);
    expect(loadOptions(store({ [KEY]: 'null' }))).toEqual(DEFAULT_OPTIONS);
  });
});

describe('the level of a sound', () => {
  it('is as loud as today at the middle level, silent at 0, louder above', () => {
    expect(levelGain(7)).toBe(1);
    expect(levelGain(0)).toBe(0);
    expect(levelGain(10)).toBeGreaterThan(1);
  });
});

describe('the options screen', () => {
  const menu = () => new OptionsMenu({ ...DEFAULT_OPTIONS });

  it('moves between its lines, and no further', () => {
    const m = menu(), last = OPTION_LINES.length - 1;
    expect(m.line).toBe(0);
    for (let i = 0; i < last; i++) m.down();
    expect(m.line).toBe(last);
    expect(OPTION_LINES[last]).toBe('BACK');
    m.down();
    expect(m.line).toBe(last);
    for (let i = 0; i <= last; i++) m.up();
    expect(m.line).toBe(0);
  });

  it('turns the levels up and down, within 0 and 10, and says what changed', () => {
    const m = new OptionsMenu({ music: 10, sounds: 7, blood: 'red', difficulty: 'normal', hints: true, screen: 'sharp', rival: true, view: 'flat' });
    m.right();
    expect(m.options.music).toBe(10);
    expect(m.changed).toBeNull();
    m.down(); m.left();
    expect(m.options.sounds).toBe(6);
    expect(m.changed).toBe('sounds');
  });

  it('turns the blood from red to ash and back', () => {
    const m = menu();
    m.down(); m.down();
    m.right();
    expect(m.options.blood).toBe('ash');
    expect(m.changed).toBe('blood');
    m.right();
    expect(m.options.blood).toBe('red');
    m.confirm();
    expect(m.options.blood).toBe('ash');
  });

  it('turns the difficulty from normal to easy and back', () => {
    const m = menu();
    m.down(); m.down(); m.down();
    m.right();
    expect(m.options.difficulty).toBe('easy');
    expect(m.changed).toBe('difficulty');
    m.left();
    expect(m.options.difficulty).toBe('normal');
  });

  it('turns the hints off and on', () => {
    const m = menu();
    m.down(); m.down(); m.down(); m.down();
    m.right();
    expect(m.options.hints).toBe(false);
    expect(m.changed).toBe('hints');
    m.confirm();
    expect(m.options.hints).toBe(true);
  });

  it('turns the screen from sharp to an old tube and back', () => {
    const m = menu();
    for (let i = 0; i < 5; i++) m.down();
    m.right();
    expect(m.options.screen).toBe('tube');
    expect(m.changed).toBe('screen');
    m.left();
    expect(m.options.screen).toBe('sharp');
  });

  it('closes on BACK, or from any line', () => {
    const m = menu();
    for (let i = 0; i < OPTION_LINES.length - 1; i++) m.down();
    m.confirm();
    expect(m.done).toBe(true);
    const n = menu();
    n.back();
    expect(n.done).toBe(true);
  });

  it('is worked by the keys of a frame, arrows or letters, and by the gamepad', () => {
    const a = menu();
    expect(feedOptions(a, ['ArrowDown', 'ArrowRight'], NO_PAD)).toBe('sounds');
    expect(a.options.sounds).toBe(8);
    const b = menu();
    expect(feedOptions(b, ['s', 'd'], NO_PAD)).toBe('sounds');
    expect(b.options.sounds).toBe(8);
    const c = menu();
    feedOptions(c, ['Escape'], NO_PAD);
    expect(c.done).toBe(true);
    const d = menu();
    expect(feedOptions(d, [], { ...NO_PAD, right: true })).toBe('music');
    expect(d.options.music).toBe(8);
    const e = menu();
    feedOptions(e, [], { ...NO_PAD, back: true });
    expect(e.done).toBe(true);
    const f = menu();
    feedOptions(f, [...Array(OPTION_LINES.length - 1).fill('ArrowDown'), 'Enter'], NO_PAD);          // down to BACK, the last line
    expect(f.done).toBe(true);
    expect(feedOptions(menu(), [], NO_PAD)).toBeNull();
    const g = menu();
    feedOptions(g, [], { ...NO_PAD, options: true });
    expect(g.done).toBe(true);
    const h = menu();
    feedOptions(h, [], { ...NO_PAD, select: true });
    expect(h.done).toBe(true);
  });
});

describe('the hint under the options', () => {
  it('names a key that closes them in full screen too: there the browser takes Escape for itself', () => {
    expect(OPTIONS_HINT).not.toMatch(/ESC/);
    expect(OPTIONS_HINT.endsWith('O BACK')).toBe(true);
  });
});

describe('the screen', () => {
  const store = (kept: Record<string, string> = {}) => ({ get: (k: string) => kept[k] ?? null, set: (k: string, v: string) => { kept[k] = v; } });
  it('is one of five: sharp, the old tube, and the screens of three old machines', () => {
    expect(SCREENS).toEqual(['sharp', 'tube', 'amstrad', 'c64', 'gameboy']);
    for (const screen of SCREENS) expect(SCREEN_NAMES[screen].length).toBeGreaterThan(2);
  });

  it('turns through them and round again, both ways', () => {
    const m = new OptionsMenu({ ...DEFAULT_OPTIONS });
    m.line = OPTION_LINES.indexOf('SCREEN');
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) { m.right(); seen.push(m.options.screen); }
    expect(seen).toEqual(['tube', 'amstrad', 'c64', 'gameboy', 'sharp']);
    m.left();
    expect(m.options.screen).toBe('gameboy');
  });

  it('understands what an earlier game kept of the old tube: a yes or a no', () => {
    expect(loadOptions(store({ 'unextinguished.options': '{"crt":true}' })).screen).toBe('tube');
    expect(loadOptions(store({ 'unextinguished.options': '{"crt":false}' })).screen).toBe('sharp');
    expect(loadOptions(store({ 'unextinguished.options': '{"screen":"amstrad","crt":false}' })).screen).toBe('amstrad');
    expect(loadOptions(store({ 'unextinguished.options': '{"screen":"a toaster"}' })).screen).toBe('sharp');
  });
});

describe('the best run', () => {
  it('is shown unless the player hides it, by a line of the options; what he chose is kept', () => {
    expect(DEFAULT_OPTIONS.rival).toBe(true);
    const m = new OptionsMenu({ ...DEFAULT_OPTIONS });
    m.line = OPTION_LINES.indexOf('BEST RUN');
    m.confirm();
    expect(m.options.rival).toBe(false);
    expect(m.changed).toBe('rival');
    const kept: Record<string, string> = {}, s = { get: (k: string) => kept[k] ?? null, set: (k: string, v: string) => { kept[k] = v; } };
    saveOptions(s, m.options);
    expect(loadOptions(s).rival).toBe(false);
  });
});

describe('the jukebox', () => {
  const TUNES = [{ title: 'THE TITLE', tune: 'overture', intro: '' }, { title: 'THE NAVE', tune: 'nef', intro: '' }, { title: 'THE BELL CHAMBER', tune: 'demon', intro: 'arrival' }];
  it('is a line of the options that turns through the tunes of the game, round and round, and says which was chosen', () => {
    const m = new OptionsMenu({ ...DEFAULT_OPTIONS }, TUNES, 0);
    m.line = OPTION_LINES.indexOf('JUKEBOX');
    m.right();
    expect(m.changed).toBe('tune');
    expect(m.playing).toEqual(TUNES[1]);
    m.right(); m.right();
    expect(m.playing).toEqual(TUNES[0]);
    m.left();
    expect(m.playing).toEqual(TUNES[2]);
  });

  it('starts on the tune that plays', () => {
    expect(new OptionsMenu({ ...DEFAULT_OPTIONS }, TUNES, 1).playing).toEqual(TUNES[1]);
  });

  it('does nothing where there is no tune to choose from, and changes nothing that is kept', () => {
    const m = new OptionsMenu({ ...DEFAULT_OPTIONS });
    m.line = OPTION_LINES.indexOf('JUKEBOX');
    m.right();
    expect(m.changed).toBeNull();
    expect(m.playing).toBeNull();
    expect(m.options).toEqual(DEFAULT_OPTIONS);
  });

  it('lists, for a game, the tune of the title, of each level and of the end, each under the name of its place', () => {
    const levels = [{ title: 'THE NAVE', music: 'nef', intro: '', ending: '' }, { title: 'THE BELL CHAMBER', music: 'demon', intro: 'arrival', ending: '' }, { title: 'THE CEMETERY', music: 'graves', intro: 'dirge', ending: 'dawn' }];
    expect(jukebox('overture', levels)).toEqual([
      { title: 'THE TITLE', tune: 'overture', intro: '' }, { title: 'THE NAVE', tune: 'nef', intro: '' },
      { title: 'THE BELL CHAMBER', tune: 'demon', intro: 'arrival' }, { title: 'THE CEMETERY', tune: 'graves', intro: 'dirge' }, { title: 'THE END', tune: 'dawn', intro: '' },
    ]);
  });
});
