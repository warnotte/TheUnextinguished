// The view, in the options: the game flat, as it is, or set in relief. Kept with the other options.
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, loadOptions, OPTION_LINES, OptionsMenu, saveOptions } from '../src/options';

const store = () => { const m = new Map<string, string>(); return { get: (k: string) => m.get(k) ?? null, set: (k: string, v: string) => { m.set(k, v); } }; };

describe('the view, in the options', () => {
  it('is flat unless one asks for the relief', () => {
    expect(DEFAULT_OPTIONS.view).toBe('flat');
    expect(loadOptions(store()).view).toBe('flat');
  });

  it('has its line, before BACK', () => {
    expect(OPTION_LINES).toContain('VIEW');
    expect(OPTION_LINES.indexOf('VIEW')).toBe(OPTION_LINES.length - 2);
  });

  it('turns from flat to relief and back, and says so', () => {
    const menu = new OptionsMenu({ ...DEFAULT_OPTIONS });
    for (let i = 0; i < OPTION_LINES.length && OPTION_LINES[menu.line] !== 'VIEW'; i++) menu.down();
    expect(OPTION_LINES[menu.line]).toBe('VIEW');
    menu.right();
    expect(menu.options.view).toBe('relief');
    expect(menu.changed).toBe('view');
    menu.confirm();
    expect(menu.options.view).toBe('flat');
  });

  it('is kept, and a view the game does not know is read as flat', () => {
    const s = store();
    saveOptions(s, { ...DEFAULT_OPTIONS, view: 'relief' });
    expect(loadOptions(s).view).toBe('relief');
    s.set('unextinguished.options', JSON.stringify({ view: 'sideways' }));
    expect(loadOptions(s).view).toBe('flat');
  });
});
