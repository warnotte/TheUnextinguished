// How much the picture is worked on. All of it on a machine that keeps up. On one that struggles (a phone, as
// a rule) the game lightens it by itself: first the filters go (the soft edge of the shadows, the glow of what
// is bright: a browser's filters cost a phone dear); then, if that is not enough, the shadows the bodies cast
// and the light that hangs in the air. It never goes back up in a session: a picture that keeps changing its
// look is worse than a plain one.

export const FULL = 2, LIGHT = 1, BARE = 0;

/** The detail in force. Read by whatever draws; changed by the page alone. */
export const detail = { level: FULL };

/** ms: the work of a frame, as the game sees it, past which the machine is taken to struggle. */
const WORK = 9;
/** ms between two frames past which a phone is taken to struggle: under some forty-two frames a second. */
const BETWEEN = 24;

/**
 * The detail after a second or so of play: a step down when the machine struggles. `work` is how long the game
 * took over a frame, `between` how long passed from one frame to the next, on average. A phone does its
 * drawing elsewhere than where the game can time it, so its frames coming slowly is enough; a computer's
 * frames may be held back for other reasons (a tab in the background), so there only the work counts.
 */
export function nextDetail(level: number, seen: { work: number; between: number; touch: boolean }): number {
  const struggling = seen.work > WORK || (seen.touch && seen.between > BETWEEN);
  return struggling ? Math.max(BARE, level - 1) : level;
}
