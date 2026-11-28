// The hero kept in sight. Where much blood is spilt he was lost: a red robe on red walls, his own body painted
// with what he spilt, drops flying in front of him. Three things keep him seen, all of them inside the light of
// the game (a line drawn round him would not be lit as he is, and was turned down): he is not painted with
// blood, no drop is drawn in front of him, and the pale light he carries is strong enough to pick him out.

/** The pale light that goes with the hero: he is never quite in the dark, and the wall round him is lit by it. */
export const HERO_LIGHT = { radius: 92, strength: 0.62 } as const;

/** Whether a body of this kind is painted with the blood of the blows: every one but the hero. */
export const wearsBlood = (kind: string): boolean => kind !== 'hero';

// How far his picture reaches beyond his body: his arms on each side, his head above.
const BESIDE = 5, ABOVE = 4;

/** Whether a drop of blood at (x, y) would be drawn in front of the hero: such a drop is not drawn. */
export function hidesHero(hero: { x: number; y: number; w: number; h: number }, x: number, y: number): boolean {
  return x > hero.x - BESIDE && x < hero.x + hero.w + BESIDE && y > hero.y - ABOVE && y < hero.y + hero.h;
}
