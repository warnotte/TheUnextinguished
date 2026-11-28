// Builds the game into one classic script, dist/game.js, so that index.html opens by double-click; and packs
// the pictures the game names into dist/pictures.js, so that a page opened from the disk may read them. The
// game's version is written into it: the number of commits of the repository.
// usage: node tools/build.mjs [--watch]
import { build, context } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

// What the build asks of the game's own code (the files of its pictures, how its version is made): built on the spot, and run.
const asked = await build({ stdin: { contents: "export { pictureFiles } from './src/level/kinds'; export { versionOf } from './src/version';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false, logLevel: 'silent' });
const { pictureFiles, versionOf } = await import('data:text/javascript;base64,' + Buffer.from(asked.outputFiles[0].text).toString('base64'));

/** Writes dist/pictures.js: every picture of the registry, as a data address, by its path. */
function packPictures() {
  const lines = pictureFiles().sort().map(file => `  ${JSON.stringify('assets/' + file)}: "data:image/png;base64,${readFileSync('assets/' + file).toString('base64')}",`);
  writeFileSync('dist/pictures.js', '// The pictures of the game, packed by tools/build.mjs: a page opened from the disk may read pictures that\n// come in a script, and not those it fetches as files. See src/render/assets.ts.\nwindow.PICTURES = {\n' + lines.join('\n') + '\n};\n');
  console.log(`  dist/pictures.js  ${lines.length} pictures`);
}

/**
 * The version of the game being built. The built game is committed with the changes it was built from: so a
 * build from changed files (what is in dist/ apart) is the next commit, and one from unchanged files is the
 * last. Built again after its commit, the game so says the same number.
 */
function gameVersion() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    const commits = Number(git('rev-list', '--count', 'HEAD'));
    const changed = git('status', '--porcelain', '--untracked-files=all', '--', '.', ':(exclude)dist') !== '';
    return versionOf(Number.isFinite(commits) ? commits : null, changed);
  } catch { return versionOf(null, false); }        // no git, or a copy without its history
}

const version = gameVersion();
const options = {
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  outfile: 'dist/game.js',
  sourcemap: true,
  logLevel: 'info',
  define: { GAME_VERSION: JSON.stringify(version) },
};

if (process.argv.includes('--watch')) {
  const ctx = await context(options);
  await ctx.watch();
  console.log('watching src/ and levels/ ...');
} else {
  await build(options);
  packPictures();
  console.log(`  version ${version}`);
}
