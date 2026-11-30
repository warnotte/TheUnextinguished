// The kinds of object a level can ask for. A level only names a kind and gives a place; what the
// kind is (a picture, its anchor, the light it gives, the actor it spawns) is said once, here.
// The pictures, the animated sheets and the one-shot effects are listed here too: one source for
// everything the engine draws.

import type { ActorKind } from '../sim/actor';

/** Where a piece of decor is drawn: on the back wall, behind the actors, or in front of them. */
export type Plane = 'wall' | 'back' | 'front';

/** A light, placed from the anchor of the object that carries it. A `cool` one (the moon) lights softly; fire burns past the colour of the stone close to it. */
export interface LightSpec { dx: number; dy: number; radius: number; strength: number; flicker: number; color: readonly [number, number, number]; cool?: boolean }

// The colours of the light: fire, candles, the moon.
const FIRE = [255, 138, 80] as const, CANDLE = [255, 165, 105] as const, MOON = [150, 172, 255] as const;
const GLASS = [190, 205, 255] as const;      // the moon in the glass of a window: it shines, as a flame does

/**
 * How a piece of decor stands out of the wall, seen in relief: its section (round, square) and how far, in pixels; or,
 * for a picture that is a scene, piece by piece: a box in the picture each, keeping only what is warm in it if asked.
 */
export type Relief = { profile: 'round' | 'square'; out: number } | { parts: readonly { at: readonly [number, number, number, number]; profile: 'round' | 'square'; out: number; warm?: boolean }[] };

export type Kind =
  | { role: 'decor'; plane: Plane; image: string; src: readonly [number, number, number, number]; anchor: readonly [number, number]; lights: readonly LightSpec[]; shaft: boolean; relief?: Relief }     // relief: seen in relief, how it stands out of the wall (its section, how far in pixels)
  | { role: 'decor'; plane: Plane; sheet: string; lights: readonly LightSpec[] }                 // a sheet played in a loop, placed by its pivot
  | { role: 'decor'; plane: Plane; painter: 'chain-lantern' | 'arch' | 'breach' | 'outdoors' | 'masonry' | 'ruin-wall' | 'railing' | 'column' | 'ledge' | 'flock'; lights: readonly LightSpec[]; relief?: Relief }      // drawn by code; a chain lantern's lights hang from the end of its chain
  | { role: 'spawn'; actor: ActorKind }
  | { role: 'ember' }
  | { role: 'door' }
  | { role: 'grave' }                // where the bell raises a skeleton
  | { role: 'bell' }
  | { role: 'hazard' }
  | { role: 'terrain' }
  | { role: 'brazier' }             // cold iron until the hero comes to it with his flame: the door waits for every one of them
  | { role: 'heal' };                // a votive candle: all his health back to the hero who comes to it, once             // a hill: the left of its foot, its width, height and flat top (src/sim/terrain.ts)              // spikes: a pit one tile deep, from its point (its top left corner) as wide as its width                // the great bell, hung by its top: it swings when it tolls

const lantern = (dx: number): LightSpec => ({ dx, dy: -80, radius: 48, strength: 0.7, flicker: 0.5, color: CANDLE });

export const KINDS: Readonly<Record<string, Kind>> = {
  hero: { role: 'spawn', actor: 'hero' },
  shade: { role: 'spawn', actor: 'shade' },
  ghoul: { role: 'spawn', actor: 'ghoul' },
  demon: { role: 'spawn', actor: 'demon' },
  skull: { role: 'spawn', actor: 'skull' },            // flies: its point is the bottom of its box, in the air
  hound: { role: 'spawn', actor: 'hound' },
  ghost: { role: 'spawn', actor: 'ghost' },
  crow: { role: 'spawn', actor: 'crow' },
  hand: { role: 'spawn', actor: 'hand' },
  drowned: { role: 'spawn', actor: 'drowned' },
  beast: { role: 'spawn', actor: 'beast' },
  'reaper-guard': { role: 'spawn', actor: 'reaper' },  // the reaper of stone who keeps the gate: the door opens only once it is dust              // under the ground: its point is where it comes up              // perched: its point is under its feet            // comes out near a hero within its haunt, either side of its point
  grave: { role: 'grave' },
  bell: { role: 'bell' },
  spikes: { role: 'hazard' },
  hill: { role: 'terrain' },
  candle: { role: 'heal' },
  brazier: { role: 'brazier' },       // its point is under its foot, on the ground
  ember: { role: 'ember' },
  door: { role: 'door' },

  window: { role: 'decor', plane: 'wall', image: 'back', src: [0, 0, 160, 192], anchor: [80, 192], lights: [{ dx: 0, dy: -96, radius: 86, strength: 0.7, flicker: 0, color: MOON, cool: true }, { dx: 0, dy: -112, radius: 28, strength: 0.9, flicker: 0, color: GLASS }], shaft: true },
  altar: { role: 'decor', plane: 'wall', image: 'back', src: [320, 0, 128, 192], anchor: [64, 192], lights: [{ dx: 0, dy: -48, radius: 58, strength: 0.75, flicker: 0.5, color: CANDLE }], shaft: false, relief: { parts: [{ at: [46, 132, 44, 46], profile: 'square', out: 10, warm: true }, { at: [58, 94, 20, 30], profile: 'round', out: 5, warm: true }, { at: [46, 110, 10, 24], profile: 'round', out: 4, warm: true }, { at: [80, 110, 10, 24], profile: 'round', out: 4, warm: true }, { at: [8, 114, 36, 64], profile: 'square', out: 7, warm: true }, { at: [92, 114, 36, 64], profile: 'square', out: 7, warm: true }, { at: [16, 132, 22, 56], profile: 'round', out: 6, warm: true }, { at: [0, 140, 12, 40], profile: 'round', out: 4, warm: true }, { at: [84, 148, 40, 44], profile: 'round', out: 4, warm: true }] } },
  gargoyle: { role: 'decor', plane: 'wall', image: 'back', src: [464, 0, 80, 192], anchor: [40, 192], lights: [], shaft: false, relief: { profile: 'round', out: 14 } },
  pillar: { role: 'decor', plane: 'wall', image: 'column', src: [0, 0, 114, 190], anchor: [57, 190], lights: [lantern(-19), lantern(36)], shaft: false, relief: { profile: 'round', out: 20 } },
  balustrade: { role: 'decor', plane: 'wall', image: 'tiles', src: [192, 92, 80, 52], anchor: [40, 52], lights: [{ dx: 31, dy: -46, radius: 38, strength: 0.6, flicker: 0.5, color: CANDLE }], shaft: false, relief: { profile: 'round', out: 8 } },
  torch: { role: 'decor', plane: 'back', sheet: 'torch', lights: [{ dx: 0, dy: -26, radius: 150, strength: 1, flicker: 1, color: FIRE }] },
  // An opening in the wall, on the sky: its foot on (x, y), `width` and `height` in its properties. The moon comes in.
  arch: { role: 'decor', plane: 'wall', painter: 'arch', lights: [{ dx: 0, dy: -40, radius: 96, strength: 0.6, flicker: 0, color: MOON, cool: true }], relief: { profile: 'round', out: 8 } },
  // Out of doors: a place where there is no wall, only the sky (its point is the top left corner; width, height).
  outdoors: { role: 'decor', plane: 'wall', painter: 'outdoors', lights: [] },
  // Stone out of doors: the stone of the grid inside it is dressed as stone, not as earth (top left corner; width, height).
  masonry: { role: 'decor', plane: 'wall', painter: 'masonry', lights: [] },
  // Rock out of doors: the stone of the grid inside it is dressed as the cemetery's mounds of rock, grass on top (top left corner; width, height).
  rock: { role: 'decor', plane: 'wall', painter: 'masonry', lights: [] },
  // A wall left standing out of doors, ragged at its top and its sides, from its bottom left corner (width, height;
  // `door` 1 for a doorway at its foot, `windows` for so many arched openings on the sky).
  'ruin-wall': { role: 'decor', plane: 'wall', painter: 'ruin-wall', lights: [], relief: { profile: 'square', out: 8 } },
  // An iron railing, spears on top, from its bottom left corner (width, height).
  railing: { role: 'decor', plane: 'wall', painter: 'railing', lights: [], relief: { profile: 'round', out: 4 } },
  // A column of the cemetery, two tiles wide, standing on the ground: its point is its bottom left corner on the
  // top of the ground, `height` the tiles it rises above it. The stone of the grid under it is its body.
  column: { role: 'decor', plane: 'back', painter: 'column', lights: [] },
  // A ledge of the cemetery: ground two tiles thick held up in the air, from its top left corner, `width` wide; the
  // stone of the grid there is its body. Ruined columns behind hold it up: one walks under it, or on it.
  ledge: { role: 'decor', plane: 'back', painter: 'ledge', lights: [] },
  // Crows perched together, `count` of them about the point (on a branch, a stone): they fly off all at once when the
  // hero comes near or the thunder rolls. Only seen, never felt.
  flock: { role: 'decor', plane: 'front', painter: 'flock', lights: [] },
  // The cemetery (ansimuz, public domain): its trees, its stones, its statue, its bushes, its mounds.
  tree: { role: 'decor', plane: 'wall', image: 'cemetery/tree-1', src: [0, 0, 166, 117], anchor: [72, 117], lights: [], shaft: false, relief: { profile: 'round', out: 10 } },
  'mossy-tree': { role: 'decor', plane: 'wall', image: 'cemetery/tree-2', src: [0, 0, 166, 117], anchor: [72, 117], lights: [], shaft: false, relief: { profile: 'round', out: 10 } },
  'great-tree': { role: 'decor', plane: 'wall', image: 'cemetery/tree-3', src: [0, 0, 176, 171], anchor: [78, 171], lights: [], shaft: false, relief: { profile: 'round', out: 12 } },
  reaper: { role: 'decor', plane: 'wall', image: 'cemetery/statue', src: [0, 0, 63, 75], anchor: [31, 75], lights: [], shaft: false, relief: { profile: 'round', out: 12 } },
  'headstone-1': { role: 'decor', plane: 'wall', image: 'cemetery/stone-1', src: [0, 0, 27, 39], anchor: [13, 39], lights: [], shaft: false, relief: { profile: 'square', out: 6 } },
  'headstone-2': { role: 'decor', plane: 'wall', image: 'cemetery/stone-2', src: [0, 0, 27, 40], anchor: [13, 40], lights: [], shaft: false, relief: { profile: 'square', out: 6 } },
  'headstone-3': { role: 'decor', plane: 'wall', image: 'cemetery/stone-3', src: [0, 0, 27, 33], anchor: [13, 33], lights: [], shaft: false, relief: { profile: 'square', out: 6 } },
  'headstone-4': { role: 'decor', plane: 'wall', image: 'cemetery/stone-4', src: [0, 0, 19, 38], anchor: [9, 38], lights: [], shaft: false, relief: { profile: 'square', out: 6 } },
  bush: { role: 'decor', plane: 'wall', image: 'cemetery/bush-large', src: [0, 0, 76, 65], anchor: [38, 65], lights: [], shaft: false, relief: { profile: 'round', out: 8 } },
  shrub: { role: 'decor', plane: 'front', image: 'cemetery/bush-small', src: [0, 0, 34, 29], anchor: [17, 29], lights: [], shaft: false },
  mound: { role: 'decor', plane: 'wall', image: 'cemetery/tiles', src: [278, 71, 148, 73], anchor: [74, 73], lights: [], shaft: false },
  knoll: { role: 'decor', plane: 'wall', image: 'cemetery/tiles', src: [304, 16, 96, 48], anchor: [48, 48], lights: [], shaft: false },
  ruin: { role: 'decor', plane: 'back', image: 'cemetery/tiles', src: [224, 48, 32, 96], anchor: [16, 64], lights: [], shaft: false },     // its base sunk into the ground, as the pack sets it
  breach: { role: 'decor', plane: 'wall', painter: 'breach', lights: [{ dx: 0, dy: 40, radius: 120, strength: 0.55, flicker: 0, color: MOON, cool: true }], relief: { profile: 'round', out: 8 } },
  'chain-lantern': { role: 'decor', plane: 'wall', painter: 'chain-lantern', lights: [{ dx: 0, dy: 6, radius: 62, strength: 0.8, flicker: 0.6, color: CANDLE }], relief: { profile: 'round', out: 5 } },
};

export const KIND_NAMES: ReadonlySet<string> = new Set(Object.keys(KINDS));

// ---- Pictures -------------------------------------------------------------------------------------

const CHURCH = 'gothicvania-church/', CEMETERY = 'gothicvania-cemetery/';
export const MONK_FRAMES = [
  'idle1', 'idle2', 'idle3', 'idle4', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5', 'walk6', 'jump1', 'jump2', 'fall1', 'fall2',
  'punch1', 'punch2', 'punch3', 'punch4', 'punch5', 'punch6', 'kick1', 'kick2', 'kick3', 'kick4', 'kick5', 'flying-kick1', 'flying-kick2', 'hurt1', 'hurt2',
  'crouch1', 'crouch2', 'crouch-kick1', 'crouch-kick2', 'crouch-kick3', 'crouch-kick4', 'crouch-kick5',
] as const;

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Picture key -> file under assets/. The "-cut" files have their flat backdrop made transparent. */
export const IMAGES: Readonly<Record<string, string>> = {
  tiles: CHURCH + 'environment/tileset.png',
  tilesCut: CHURCH + 'environment/tileset-cut.png',
  back: CHURCH + 'environment/backgrounds-cut.png',
  column: CHURCH + 'environment/column-cut.png',
  ...Object.fromEntries(MONK_FRAMES.map(n => ['monk/' + n, `${CHURCH}player/${n}.png`])),
  ...Object.fromEntries(range(1, 8).map(i => ['ghoul/' + i, `${CHURCH}ghoul/burning-ghoul${i}.png`])),
  ...Object.fromEntries(range(2, 8).map(i => ['death/' + i, `${CHURCH}fx/enemy-death${i}.png`])),
  ...Object.fromEntries(range(1, 3).map(i => ['orb/' + i, `${CHURCH}fx/fireball${i}.png`])),
  // The skeletons of the cemetery pack: bare (0) or in rags (1), walking and coming out of the ground.
  ...Object.fromEntries(['bg-moon', 'bg-mountains', 'bg-graveyard', 'tileset', 'tree-1', 'tree-2', 'tree-3', 'statue', 'stone-1', 'stone-2', 'stone-3', 'stone-4', 'bush-large', 'bush-small']
    .map(n => ['cemetery/' + (n === 'tileset' ? 'tiles' : n), `${CEMETERY}environment/${n}.png`])),
  ...Object.fromEntries([0, 1].flatMap(look => range(1, 8).map(i => [`skeleton/${look}/${i}`, `${CEMETERY}skeleton/skeleton${look ? '-clothed' : ''}-${i}.png`]))),
  ...Object.fromEntries([0, 1].flatMap(look => range(1, 6).map(i => [`skeleton-rise/${look}/${i}`, `${CEMETERY}skeleton/skeleton-rise${look ? '-clothed' : ''}-${i}.png`]))),
};

/** Every file of picture the game loads, under assets/: what the build packs into dist/pictures.js. */
export function pictureFiles(): string[] {
  return [...new Set([...Object.values(IMAGES), ...Object.values(SHEETS).map(s => s.file), ...Object.values(STRIPS).map(s => s.file)])];
}

/** Strips of frames cut into one picture each, so that every frame can be lit like the monk: "demon/idle/3". */
export interface Strip { file: string; w: number; h: number; frames: number; footX: number; footY: number }
export const STRIPS: Readonly<Record<string, Strip>> = {
  'demon/idle': { file: 'gothicvania-patreon/demon/demon-idle.png', w: 160, h: 144, frames: 6, footX: 61, footY: 126 },
  'demon/attack': { file: 'gothicvania-patreon/demon/demon-attack.png', w: 240, h: 192, frames: 11, footX: 135, footY: 166 },
  // The beast of the furnace: (footX, footY) is between its feet; burning, it sinks into its fire and becomes a pillar of it.
  'beast/idle': { file: 'gothicvania-patreon/beast/beast-idle.png', w: 55, h: 67, frames: 6, footX: 27, footY: 66 },
  'beast/breath': { file: 'gothicvania-patreon/beast/beast-breath.png', w: 64, h: 64, frames: 4, footX: 32, footY: 63 },
  'beast/burn': { file: 'gothicvania-patreon/beast/beast-burn.png', w: 74, h: 160, frames: 6, footX: 37, footY: 159 },
  'beast/ball': { file: 'gothicvania-patreon/beast/fire-ball.png', w: 19, h: 16, frames: 3, footX: 9, footY: 8 },
  // The fire skull, at half the size of the pack's (made with ffmpeg, its edges kept sharp): (footX, footY)
  // is the middle of the skull, which flies; the bare skull lies on its bottom.
  'skull/fire': { file: 'gothicvania-patreon/skull/fire-skull-half.png', w: 48, h: 56, frames: 8, footX: 22, footY: 33 },
  'skull/bare': { file: 'gothicvania-patreon/skull/fire-skull-no-fire-half.png', w: 27, h: 35, frames: 4, footX: 13, footY: 32 },
  'hound/idle': { file: 'gothicvania-patreon/hound/hell-hound-idle.png', w: 64, h: 32, frames: 6, footX: 29, footY: 31 },
  'hound/run': { file: 'gothicvania-patreon/hound/hell-hound-run.png', w: 67, h: 32, frames: 5, footX: 35, footY: 31 },
  'hound/jump': { file: 'gothicvania-patreon/hound/hell-hound-jump.png', w: 65, h: 48, frames: 6, footX: 33, footY: 47 },
  'ghost/appear': { file: 'gothicvania-patreon/ghost/ghost-appears.png', w: 64, h: 48, frames: 6, footX: 32, footY: 45 },
  'ghost/idle': { file: 'gothicvania-patreon/ghost/ghost-idle.png', w: 64, h: 80, frames: 7, footX: 32, footY: 63 },
  'ghost/shriek': { file: 'gothicvania-patreon/ghost/ghost-shriek.png', w: 64, h: 80, frames: 4, footX: 31, footY: 58 },
  'ghost/vanish': { file: 'gothicvania-patreon/ghost/ghost-vanish.png', w: 64, h: 64, frames: 7, footX: 32, footY: 61 },
};

// ---- Animated sheets (rendered with pixelfx; frame size, pivot and columns as its JSON gives them) -

export interface Sheet { file: string; fps: number; frames: number; w: number; h: number; px: number; py: number; cols: number }
const sheet = (name: string, frames: number, w: number, h: number, px: number, py: number, cols: number): Sheet => ({ file: `pixelfx/${name}.png`, fps: 30, frames, w, h, px, py, cols });

export const SHEETS: Readonly<Record<string, Sheet>> = {
  'hit-spark': sheet('hit-spark', 16, 136, 80, 44, 64, 4),
  'crit-hit': sheet('crit-hit', 28, 216, 136, 84, 106, 5),
  'blunt-hit': sheet('blunt-hit', 28, 128, 88, 64, 72, 5),
  'collect-burst': sheet('collect-burst', 42, 112, 108, 56, 94, 7),
  'poof-green': sheet('poof-green', 49, 112, 92, 56, 80, 7),
  'heavy-landing': sheet('heavy-landing', 49, 176, 80, 88, 60, 5),
  torch: sheet('torch', 60, 72, 120, 36, 94, 10),
  bat: sheet('bat', 72, 112, 80, 56, 40, 8),
};

// ---- One-shot effects the simulation can ask for ---------------------------------------------------

export type Effect =
  | { sheet: string }
  | { frames: readonly string[]; frameTime: number; anchorX: number };      // separate pictures, drawn from their bottom

export const EFFECTS: Readonly<Record<string, Effect>> = {
  'hit-spark': { sheet: 'hit-spark' },
  'crit-hit': { sheet: 'crit-hit' },
  'blunt-hit': { sheet: 'blunt-hit' },
  'collect-burst': { sheet: 'collect-burst' },
  'poof-green': { sheet: 'poof-green' },
  'heavy-landing': { sheet: 'heavy-landing' },
  death: { frames: range(2, 8).map(i => 'death/' + i), frameTime: 0.08, anchorX: 40 },
};

/** How long an effect lasts, in seconds. */
export function effectDuration(kind: string): number {
  const e = EFFECTS[kind];
  if (!e) return 0;
  return 'sheet' in e ? SHEETS[e.sheet].frames / SHEETS[e.sheet].fps : e.frames.length * e.frameTime;
}
