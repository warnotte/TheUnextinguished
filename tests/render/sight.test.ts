// The hero is kept in sight where much blood is spilt, by means that stay inside the light of the game.
import { describe, expect, it } from 'vitest';
import { HERO_LIGHT, hidesHero, wearsBlood } from '../../src/render/sight';

const hero = { x: 100, y: 200, w: 14, h: 36 };

describe('the hero in the blood', () => {
  it('is not painted with the blood he spills; those he strikes are', () => {
    expect(wearsBlood('hero')).toBe(false);
    for (const kind of ['shade', 'ghoul', 'skeleton', 'beast']) expect(wearsBlood(kind)).toBe(true);
  });

  it('has no drop of blood drawn in front of him: over his body, and a little beyond, where his picture reaches', () => {
    expect(hidesHero(hero, 107, 218)).toBe(true);             // his chest
    expect(hidesHero(hero, 97, 205)).toBe(true);              // an arm, just outside the body
    expect(hidesHero(hero, 117, 230)).toBe(true);
    expect(hidesHero(hero, 107, 197)).toBe(true);             // the top of his head
  });

  it('lets every other drop be seen: beside him, above him, at his feet on the floor', () => {
    expect(hidesHero(hero, 90, 218)).toBe(false);
    expect(hidesHero(hero, 124, 218)).toBe(false);
    expect(hidesHero(hero, 107, 190)).toBe(false);
    expect(hidesHero(hero, 107, 236)).toBe(false);            // the floor he stands on keeps its blood
  });

  it('carries a pale light strong enough to pick him out, weaker than the fire of a ghoul', () => {
    expect(HERO_LIGHT.strength).toBeGreaterThanOrEqual(0.6);
    expect(HERO_LIGHT.strength).toBeLessThan(0.95);
    expect(HERO_LIGHT.radius).toBeGreaterThanOrEqual(90);
    expect(HERO_LIGHT.radius).toBeLessThanOrEqual(100);
  });
});
