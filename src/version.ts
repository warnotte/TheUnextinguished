// The version of the game, shown small on the title: the number of commits of the repository, the one GitHub
// shows. Nothing of it is kept by hand: the build counts, and writes it in (tools/build.mjs).

declare const GAME_VERSION: string | undefined;

/**
 * The version, from the number of commits (null where they cannot be counted: a copy without its history) and
 * whether the files differ from the last commit: a game built from changed files is on its way to being the
 * next commit, and is counted as such.
 */
export function versionOf(commits: number | null, changed: boolean): string {
  return commits === null ? 'DEV' : `V${commits + (changed ? 1 : 0)}`;
}

/** The version of this build; DEV where no build wrote one (the tests). */
export const VERSION: string = typeof GAME_VERSION === 'string' ? GAME_VERSION : 'DEV';
