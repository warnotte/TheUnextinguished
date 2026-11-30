// The whole game in a real browser, opened as a file the way a double-click does.
// usage: npm run build && npm run test:e2e
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

mkdirSync('tests/e2e/out', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push(String(e)));
page.on('requestfailed', r => errors.push('request failed: ' + r.url()));

const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); };
const game = fn => page.evaluate(fn);
// One key after the other, two frames apart: the browser driven here draws a frame every 42 ms or so, and two
// keys that fall in the same frame are not two presses in a row.
const keys = async (...codes) => { for (const k of codes) { await page.keyboard.press(k); await page.waitForTimeout(95); } };

await page.addInitScript(() => {
  const edges = [], connect = AudioNode.prototype.connect;
  window.__edges = edges;
  // Only for the check of the sound below: then it stops, or the nodes of every sound played would pile up and slow the page.
  AudioNode.prototype.connect = function (to, ...rest) { if (!window.__doneEdges) edges.push([this, to]); return connect.call(this, to, ...rest); };
});
await page.goto(pathToFileURL('index.html').href);
await page.waitForFunction(() => window.__game, null, { timeout: 15000 }).catch(() => {});
check('the game starts', await game(() => !!window.__game), await page.locator('#status').textContent());
await page.waitForTimeout(400);
check('it opens on the title', await game(() => __game.scene === 'title' && __game.world === null));
// No tune comes with the page: each is fetched by a tag of its own when it is asked for. On the title, its own
// and the first level's (to start at once), no other.
const fetched = async () => game(() => [...document.querySelectorAll('script[src*="assets/music/"]')].map(t => t.getAttribute('src').replace('assets/music/', '').replace('.js', '')).sort());
check('on the title, only its tune and the first level\'s have been fetched', JSON.stringify(await fetched()) === JSON.stringify(['nef', 'overture']), JSON.stringify(await fetched()));
check('nothing is left of the notice that the page was loading', await game(() => !document.getElementById('boot')));
await game(() => { __game.titleStorm.wait = 0; });             // a strike of lightning, at once
await page.waitForTimeout(1600);                                // and its thunder
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/title.png' });
await page.keyboard.press('KeyF');
await page.waitForTimeout(400);
const full = await game(() => [!!document.fullscreenElement, document.getElementById('screen').getBoundingClientRect().width]);
await page.keyboard.press('KeyF');
await page.waitForTimeout(400);
check('F puts the picture on the full screen, and F again takes it back', full[0] && full[1] % 640 === 0 && (await game(() => !document.fullscreenElement)), String(full));
// The options, from the title: jump does not start the game while they are open; ASH is kept.
await page.keyboard.press('KeyO');
await page.waitForTimeout(150);
check('O on the title opens the options', await game(() => !!__game.options));
await page.keyboard.press('Space');
await page.waitForTimeout(250);
check('jump on the options does not start the game', await game(() => __game.scene === 'title' && !!__game.options));
await keys('ArrowDown', 'ArrowDown', 'ArrowRight');
await page.waitForTimeout(150);
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/options.png' });
check('down, down, right turns the blood to ash', await game(() => __game.settings.blood === 'ash'));
await page.keyboard.press('Escape');
await page.waitForTimeout(150);
const keptOptions = await game(() => JSON.parse(localStorage.getItem('unextinguished.options') || '{}'));
check('Escape closes them, and the choice is kept', await game(() => !__game.options) && keptOptions.blood === 'ash', JSON.stringify(keptOptions));
await page.reload();
await page.waitForFunction(() => window.__game, null, { timeout: 15000 });
await page.waitForTimeout(300);
check('the options are the same when the game is opened again', await game(() => __game.settings.blood === 'ash'));
await keys('KeyO', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'KeyO');
await page.waitForTimeout(150);
check('O closes them too; the blood is red again', await game(() => !__game.options && __game.settings.blood === 'red'));
// The screen as an old tube. The page carries its pictures in a script, so that even opened from the disk its
// picture may be read: the shader draws the tube on its glass, bulge and all.
await keys('KeyO', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'KeyO');
await page.waitForTimeout(300);
const tube = await game(() => { const w = document.getElementById('wrap'), gl = document.getElementById('glass'), c = document.getElementById('screen'); return { tube: w.classList.contains('tube'), lines: w.classList.contains('crt'), shown: getComputedStyle(gl).display !== 'none', size: [gl.width, gl.height], covers: Math.abs(gl.getBoundingClientRect().width - c.getBoundingClientRect().width) < 1 }; });
check('opened from the disk, the screen can be an old tube, drawn by the shader on its glass', tube.tube && !tube.lines && tube.shown && tube.covers && tube.size[0] >= 640, JSON.stringify(tube));
await page.screenshot({ path: 'tests/e2e/out/crt.png' });
// The screens of the old machines: each drawn on the glass, in its own colours; the choice is kept.
for (const machine of ['amstrad', 'c64', 'gameboy']) {
  await keys('KeyO', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'KeyO');
  await page.waitForTimeout(300);
  const shown = await game(() => ({ screen: __game.settings.screen, glass: document.getElementById('wrap').classList.contains('tube') && getComputedStyle(document.getElementById('glass')).display !== 'none', kept: JSON.parse(localStorage.getItem('unextinguished.options')).screen }));
  check('the screen can be that of an old machine: ' + machine, shown.screen === machine && shown.glass && shown.kept === machine, JSON.stringify(shown));
  await page.screenshot({ path: 'tests/e2e/out/screen-' + machine + '.png' });
}
await keys('KeyO', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'KeyO');
await page.waitForTimeout(150);
check('and sharp again', await game(() => !document.getElementById('wrap').classList.contains('crt') && !document.getElementById('wrap').classList.contains('tube') && __game.settings.screen === 'sharp'));
// The version of the game, written in by the build: the number of commits of the repository.
check('the game knows its version, the number of commits', /^V\d+$/.test(await game(() => __game.version)), String(await game(() => __game.version)));
// The title has a tune of its own, which plays as soon as a key allowed sound.
await page.waitForFunction(() => __game.sound.musicPlaying, null, { timeout: 8000 }).catch(() => {});
check('the title plays a tune of its own, the overture', await game(() => __game.sound.tuneName === 'overture' && typeof MUSIC.overture === 'string' && __game.sound.musicPlaying), String(await game(() => __game.sound.tuneName)));
// The jukebox, in the options: every tune of the game under the name of its place, with the machines that play it;
// when the options close the title has its own tune again.
await keys('KeyO', ...Array(7).fill('ArrowDown'), 'ArrowRight');
await page.waitForFunction(() => __game.sound.tuneName !== 'overture' && window.MUSIC_CHIPS && MUSIC_CHIPS[__game.sound.tuneName], null, { timeout: 8000 }).catch(() => {});
const juke = await game(() => ({ tune: __game.sound.tuneName, first: __game.options && __game.options.playing && __game.options.playing.title, machines: window.MUSIC_CHIPS && MUSIC_CHIPS[__game.sound.tuneName] }));
check('the jukebox plays the tune of the first level, and names its machines', juke.tune === 'nef' && juke.first === 'THE NAVE' && typeof juke.machines === 'string' && juke.machines.length > 3, JSON.stringify(juke));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/jukebox.png' });
await keys('KeyO');
await page.waitForTimeout(300);
check('the options closed, the title has its own tune again', await game(() => !__game.options && __game.sound.tuneName === 'overture'), String(await game(() => __game.sound.tuneName)));

await page.keyboard.press('Space');
await page.waitForTimeout(400);
check('jump on the title starts the first level', await game(() => __game.scene === 'play' && __game.level === 0 && __game.world.state === 'play'));
check('and the level its own tune', await game(() => __game.sound.tuneName === __game.world.level.settings.music && __game.sound.tuneName !== 'overture'), String(await game(() => __game.sound.tuneName)));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/start.png' });

// The levels of the music and of the sounds: kept, and laid on the mix at once.
const mix = await game(() => { __game.sound.setLevels(3, 9); const m = __game.sound.mixNow; __game.sound.setLevels(7, 7); return [__game.sound.musicLevel, __game.sound.soundsLevel, m.sounds, m.music]; });
check('the sound takes the levels of the options', mix[0] === 7 && mix[1] === 7 && Math.abs(mix[2] - (9 / 7) ** 2) < 1e-3 && (mix[3] === null || Math.abs(mix[3] - 0.12 * (3 / 7) ** 2) < 1e-3), mix.join(' '));

// The echo of the hall and the wind are sounds too: the level of SOUNDS governs them, as it does the blows.
const astray = await game(() => {
  const snd = __game.sound, edges = window.__edges, out = [];
  // From a node, the nodes reached without passing through the bus of the sounds.
  const reach = from => { const seen = new Set([from]), todo = [from]; while (todo.length) { const n = todo.pop(); for (const [a, b] of edges) if (a === n && b !== snd.bus && !seen.has(b)) { seen.add(b); todo.push(b); } } return seen; };
  const outside = n => n instanceof DynamicsCompressorNode || n instanceof AudioDestinationNode;
  if ([...reach(snd.hall)].some(outside)) out.push('the echo of the hall');
  const wind = edges.map(([a]) => a).find(a => a instanceof AudioBufferSourceNode && a.buffer === snd.noise && a.loop);
  if (!wind) out.push('no wind found'); else if ([...reach(wind)].some(outside)) out.push('the wind');
  return out;
});
check('SOUNDS governs the echo of the hall and the wind as well', astray.length === 0, astray.join(', '));
await game(() => { window.__doneEdges = true; window.__edges.length = 0; });

const size = await game(() => { const c = document.getElementById('screen'); return [c.width, c.height, c.getBoundingClientRect().width]; });
check('the picture is 640 x 360, shown at a whole scale', size[0] === 640 && size[1] === 360 && size[2] % 640 === 0, size.join(' '));

await game(() => { const snd = __game.sound, play = snd.play.bind(snd); window.__heard = []; snd.play = n => { window.__heard.push(n); play(n); }; });
const x0 = await game(() => __game.world.hero.x);
await page.keyboard.down('ArrowRight'); await page.waitForTimeout(600); await page.keyboard.up('ArrowRight');
const x1 = await game(() => __game.world.hero.x);
check('the right arrow runs the hero right', x1 > x0 + 50, `${x0.toFixed(0)} -> ${x1.toFixed(0)}`);
check('his steps on the stone are heard', await game(() => window.__heard.includes('step')), (await game(() => window.__heard)).join(' '));
// Up a ladder: its rungs are heard.
await game(() => { const w = __game.world, h = w.hero, l = w.grid.ladders[0]; Object.assign(h, { x: l.x - h.w / 2, y: (l.rowBottom + 1) * 16 - h.h, vx: 0, vy: 0, onGround: true, climbing: false, lastFloor: l.rowBottom + 1 }); window.__heard.length = 0; });
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(700); await page.keyboard.up('ArrowUp');
check('the rungs of a ladder are heard as he climbs', await game(() => window.__heard.includes('rung')), (await game(() => window.__heard)).join(' '));
check('at the foot of a ladder, a hint tells how to climb it', await game(() => __game.hints.includes('ladder')), JSON.stringify(await game(() => __game.hints)));

await page.keyboard.down('Space'); await page.waitForTimeout(120);
check('space jumps', await game(() => !__game.world.hero.onGround));
await page.keyboard.up('Space');
await page.waitForTimeout(700);

await page.waitForFunction(() => __game.sound.musicPlaying, null, { timeout: 8000 }).catch(() => {});
check('the music plays after a key press', await game(() => __game.sound.musicPlaying));

await page.keyboard.press('KeyP');
await page.waitForTimeout(150);
const frozen = await game(() => ({ paused: __game.paused, clock: __game.world.clock }));
await page.waitForTimeout(300);
check('P pauses the game', frozen.paused && (await game(() => __game.world.clock)) === frozen.clock);
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/paused.png' });
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
check('P again goes on', await game(() => !__game.paused && __game.world.clock > 0));

// The options from the pause: the game stays paused, the hero does not jump, the level goes on as it was.
await game(() => { const h = __game.world.hero; Object.assign(h, { x: 100, y: 432 - h.h, vx: 0, vy: 0, onGround: true, lastFloor: 27 }); });
await page.waitForTimeout(200);
await page.keyboard.press('KeyP');
await page.waitForTimeout(100);
const before = await game(() => ({ clock: __game.world.clock, y: __game.world.hero.y, world: __game.world }));
await page.keyboard.press('KeyO');
await page.waitForTimeout(100);
check('O in the pause opens the options', await game(() => !!__game.options && __game.paused));
const heard = await game(() => __game.sound.mixNow.music);
check('the music is heard at its true level while it is set, not at the hush of the pause', heard === null || Math.abs(heard - 0.12) < 1e-3, String(heard));
// The blood turned to ash on its line; then down past the last line (the list stops there, on BACK) and jump.
await keys('Space', 'ArrowDown', 'ArrowDown', 'ArrowRight', ...Array(9).fill('ArrowDown'), 'Space');
await page.waitForTimeout(200);
const after = await game(() => ({ clock: __game.world.clock, y: __game.world.hero.y, paused: __game.paused, options: !!__game.options, ash: __game.stage.ash }));
check('back in the pause, the music is hushed again', await game(() => { const m = __game.sound.mixNow.music; return m === null || Math.abs(m - 0.036) < 1e-3; }));
check('BACK returns to the pause: nothing moved, the level is the same, the blood is ash', !after.options && after.paused && after.clock === before.clock && after.y === before.y && after.ash, JSON.stringify(after));
await page.keyboard.press('KeyP');
await page.waitForTimeout(100);
// A shade struck with the blood turned to ash: no blood, ash in the air.
await game(() => {
  const w = __game.world, h = w.hero, sh = w.foes.find(f => f.kind === 'shade');
  w.invincible = true;
  // Both on the ground floor, the shade whole, standing a step in front of him, and unable to guard: the blows must land.
  Object.assign(h, { x: 100, y: 432 - h.h, vx: 0, vy: 0, facing: 1, onGround: true, climbing: false, lastFloor: 27 });
  Object.assign(sh, { x: 126, y: 432 - sh.h, vx: 0, vy: 0, onGround: true, climbing: false, lastFloor: 27, hp: 6, ko: 0, dazed: 0, stun: 0, invul: 0, windup: 0, strike: 0, recover: 0, cool: 99, guardCool: 99, guardT: 0 });
});
for (let i = 0; i < 4; i++) { await page.keyboard.press('KeyX'); await page.waitForTimeout(90); }
const ashen = await game(() => ({ drops: __game.stage.blood.drops.length, ash: __game.stage.particles.filter(q => q.drag).length }));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/ash.png' });
check('with ash, a blow throws ash and no blood', ashen.drops === 0 && ashen.ash > 0, JSON.stringify(ashen));
await game(() => { __game.world.invincible = false; });
await keys('KeyP', 'KeyO', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'Escape', 'KeyP');
await page.waitForTimeout(100);
check('the blood is red again', await game(() => __game.settings.blood === 'red' && !__game.stage.ash && !__game.paused));

// The camera follows the hero up the room.
await game(() => { const h = __game.world.hero; Object.assign(h, { x: 60, y: 96 - h.h, vx: 0, vy: 0, onGround: true, lastFloor: 6 }); });
await page.waitForTimeout(1200);
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/top.png' });
await page.screenshot({ path: 'tests/e2e/out/page.png' });

// The door of a level leads to the next one.
const first = await game(() => __game.world.level.settings.name);
await game(() => {
  const w = __game.world, h = w.hero, d = w.door;
  for (const f of w.foes) { f.cool = 99; f.stun = 99; f.dead = 99; }
  for (const m of w.embers) m.taken = true;
  Object.assign(h, { x: d.x + 9, y: d.y + d.h - h.h, vx: 0, vy: 0, onGround: true });
});
await page.waitForFunction(() => __game.world.state === 'won', null, { timeout: 4000 }).catch(() => {});
check('reaching the open door wins the level', await game(() => __game.world.state === 'won'));
await page.waitForTimeout(400);
check('a time good enough for the board asks for a name', await game(() => !!__game.naming));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/name.png' });
await page.keyboard.press('KeyO');
await page.waitForTimeout(100);
check('while a name is given, O writes a letter and opens nothing', await game(() => !__game.options && __game.naming?.name.shown.startsWith('O')));
await page.keyboard.press('Backspace');
await page.keyboard.type('ace');
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
const board = () => game(() => JSON.parse(localStorage.getItem('unextinguished.board') || '{}'));
const kept = await board();
check('the name typed is written on the board, kept for the next game too', kept.tables?.salle3?.[0]?.name === 'ACE' && !(await game(() => !!__game.naming)), JSON.stringify(kept.tables?.salle3));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/won.png' });
// Watch, frame by frame, how long the next level stays without its music.
await game(() => {
  window.__gap = null;
  let since = null;
  const watch = now => {
    if (since === null && __game.level === 1) since = now;
    if (since !== null && __game.sound.musicPlaying) { window.__gap = now - since; return; }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
});
await page.keyboard.press('Space');
await page.waitForTimeout(600);
const second = await game(() => ({ index: __game.level, name: __game.world.level.settings.name, state: __game.world.state }));
check('jump then starts the next level', second.index === 1 && second.name !== first && second.state === 'play', JSON.stringify(second));
const gap = await game(() => window.__gap);
check('its music starts with it, without a silence', gap !== null && gap < 40, `${gap === null ? 'never' : Math.round(gap) + ' ms'}`);
await page.waitForTimeout(600);
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/second.png' });

// The fourth level, the flooded crypt: the hero wades through its water, slower, and it splashes.
await game(() => __game.start(3));
await page.waitForTimeout(400);
const flooded = await game(() => ({ name: __game.world.level.settings.name, water: __game.world.level.settings.water, rain: __game.world.level.settings.rain }));
check('the fourth level is the flooded crypt, its water and its rain', flooded.name === 'inondee' && flooded.water > 0 && flooded.rain, JSON.stringify(flooded));
await game(() => { const w = __game.world, h = w.hero; w.invincible = true; Object.assign(h, { x: 560, y: 432 - h.h, vx: 0, vy: 0, onGround: true, climbing: false, lastFloor: 27 }); });
// Every sound played from now on is written down.
await game(() => { const snd = __game.sound, play = snd.play.bind(snd); window.__played = []; snd.play = n => { window.__played.push(n); play(n); }; });
await page.waitForTimeout(500);
const w0 = await game(() => __game.world.hero.x);
await page.keyboard.down('ArrowRight'); await page.waitForTimeout(600); await page.keyboard.up('ArrowRight');
const w1 = await game(() => __game.world.hero.x);
check('in its water the hero wades, slower than he runs', w1 - w0 > 20 && w1 - w0 < (x1 - x0) * 0.85, `${(w1 - w0).toFixed(0)} px against ${(x1 - x0).toFixed(0)} on dry stone`);
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/flooded.png' });

// Its sound: the rain, the water that drips, the steps in the water, and under it, bubbles and the stifled world.
check('the rain is heard in the flooded crypt', await game(() => __game.sound.ambience.rain));
check('the drowned lie under its water', await game(() => { const d = __game.world.foes.filter(f => f.kind === 'drowned'); return d.length === 4 && d.some(f => f.mode === 'sunk'); }));
check('each step in the water is heard', await game(() => window.__played.includes('wade')), (await game(() => window.__played)).join(' '));
await page.waitForFunction(() => window.__played.includes('drip'), null, { timeout: 6000 }).catch(() => {});
check('water drips somewhere in the crypt, now and then', await game(() => window.__played.includes('drip')));
await game(() => { const h = __game.world.hero; Object.assign(h, { x: 256 - h.w / 2, y: 464 - h.h, vx: 0, vy: 0, onGround: true, lastFloor: 29 }); });
await page.waitForFunction(() => window.__played.includes('bubble'), null, { timeout: 5000 }).catch(() => {});
// The ear closes over a fifth of a second: wait for it, not for the first bubble alone.
await page.waitForFunction(() => (__game.sound.mixNow.muffle ?? 0) < 2000, null, { timeout: 2000 }).catch(() => {});
const under = await game(() => ({ bubble: window.__played.includes('bubble'), muffle: __game.sound.mixNow.muffle }));
check('under the water the hero lets out bubbles, and the world is stifled', under.bubble && under.muffle !== null && under.muffle < 2000, JSON.stringify(under));
await game(() => { const h = __game.world.hero; Object.assign(h, { x: 560, y: 432 - h.h, vx: 0, vy: 0, onGround: true, lastFloor: 27 }); });
await page.waitForTimeout(700);
const out = await game(() => __game.sound.mixNow.muffle);
check('out of it, the world is heard clear again', out !== null && out > 10000, String(out));

// The ossuary: in the dark, braziers of cold iron. The hero kindles the first as he walks to it, and it is heard.
await game(() => __game.start(4));
await page.waitForTimeout(300);
const dark = await game(() => ({ name: __game.world.level.settings.name, fires: __game.world.braziers.length, lit: __game.world.kindled, open: __game.world.doorOpen, tune: __game.sound.tuneName }));
check('the fifth level is the ossuary: seven cold braziers, its door shut, a tune of its own', dark.name === 'ossuaire' && dark.fires === 7 && dark.lit === 0 && !dark.open && dark.tune === 'ossuary', JSON.stringify(dark));
await game(() => { window.__played.length = 0; });
await page.keyboard.down('ArrowRight');
await page.waitForFunction(() => __game.world.kindled > 0, null, { timeout: 4000 }).catch(() => {});
await page.keyboard.up('ArrowRight');
check('the hero kindles the first brazier as he comes to it, and it is heard', await game(() => __game.world.kindled === 1 && window.__played.includes('kindle')), JSON.stringify(await game(() => ({ lit: __game.world.kindled, heard: window.__played }))));
await page.waitForTimeout(400);
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/ossuary.png' });

// The film of coming in: a new level is first seen whole, lit, as a model; a key hurries it; then the game as before.
await game(() => __game.start(2));
await page.waitForTimeout(900);
const film = await game(() => ({ film: !!__game.film, seen: [...document.querySelectorAll('#tube canvas')].some(k => k.id === '' && k.style.display === 'block') }));
check('coming into a new level plays its film, over the whole level', film.film && film.seen, JSON.stringify(film));
await page.locator('#tube').screenshot({ path: 'tests/e2e/out/film.png' });
// Nothing of the room floats in the dark beside the model (the haze of the lamps, the shafts of the windows, left on the glass).
const beside = await game(() => {
  const deep = [...document.querySelectorAll('#tube canvas')].find(k => k.id === '' && k.style.display === 'block');
  const k = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 }).getContext('2d', { willReadFrequently: true });
  k.drawImage(deep, 0, 0, 1920, 1080);
  const d = k.getImageData(1760, 200, 150, 760).data;
  let most = 0;
  for (let i = 0; i < d.length; i += 4) most = Math.max(most, 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]);
  return most;
});
check('nothing of the room floats in the dark beside the model', beside < 12, beside.toFixed(1));
await keys('KeyC');
await page.waitForTimeout(1600);
check('a key hurries it, and the game is played as before', await game(() => !__game.film && !__game.stage.layers));

// L is the guard of the right hand: it switches nothing else (it once switched the trial of the light).
await game(() => __game.start(0));
await page.waitForTimeout(300);
const lightBefore = await game(() => __game.lightMode.gl);
await page.keyboard.down('KeyL'); await page.waitForTimeout(250);
const guarding = await game(() => __game.world.hero.guard);
await page.keyboard.up('KeyL'); await page.waitForTimeout(120);
check('L guards, and switches nothing else', guarding && await game(() => __game.lightMode.gl) === lightBefore, JSON.stringify({ guarding }));

// The relief (a trial): B sets the level in depth; the game draws in layers, the relief's canvas is seen, and it
// is not dark; B again brings the flat game back.
await game(() => __game.start(0));
await page.waitForTimeout(300);
await keys('KeyB');
await page.waitForTimeout(2400);
const deep = await game(() => {
  const c = [...document.querySelectorAll('#tube canvas')].find(k => k.id === '' && k.style.display === 'block');
  if (!c) return { seen: false };
  const k = document.createElement('canvas'); k.width = 64; k.height = 36;
  const g = k.getContext('2d'); g.drawImage(c, 0, 0, 64, 36);
  const d = g.getImageData(0, 0, 64, 36).data; let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
  return { seen: true, layered: !!__game.stage.layers, light: sum / (64 * 36 * 3) };
});
check('the relief sets the level in depth: drawn in layers, seen, and lit', deep.seen && deep.layered && deep.light > 12, JSON.stringify(deep));
await page.locator('#tube').screenshot({ path: 'tests/e2e/out/relief.png' });
await keys('KeyB');
await page.waitForTimeout(2600);
check('B again brings the flat game back', await game(() => !__game.stage.layers && ![...document.querySelectorAll('#tube canvas')].some(k => k.id === '' && k.style.display === 'block')));

// The bell chamber: its demon, its bell, its skeletons.
await game(() => __game.start(6));
await page.waitForTimeout(300);
const chamber = await game(() => ({ name: __game.world.level.settings.name, boss: !!__game.world.boss, door: __game.world.door }));
check('no rain is heard where none falls', await game(() => !__game.sound.ambience.rain));
check('the seventh level is the bell chamber, with its demon and no door', chamber.name === 'clocher' && chamber.boss && chamber.door === null, JSON.stringify(chamber));
await game(() => { __game.world.invincible = true; });
// A level waits for the hero's first move: its clock stands still, and it says so; a key held from before does not count.
await page.waitForTimeout(700);
const waits = await game(() => ({ waiting: __game.world.waiting, clock: __game.world.clock }));
check('a level waits for the first move of the hero: its clock stands still', waits.waiting === true && waits.clock === 0, JSON.stringify(waits));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/waiting.png' });
await keys('KeyC');
await page.waitForTimeout(400);
const begun = await game(() => ({ waiting: __game.world.waiting, clock: __game.world.clock }));
check('the first move begins it', begun.waiting === false && begun.clock > 0.1, JSON.stringify(begun));
// Escape pauses, as P does; and again goes on.
await keys('Escape');
check('Escape pauses the level', await game(() => __game.paused === true));
await keys('Escape');
check('Escape again goes on', await game(() => __game.paused === false));
await page.waitForFunction(() => __game.world.foes.some(f => f.kind === 'skeleton'), null, { timeout: 8000 }).catch(() => {});
check('the bell tolls and raises skeletons', await game(() => __game.world.foes.some(f => f.kind === 'skeleton')));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/chamber.png' });
// The demon ended: the room is won, which leads to the end, which tells the run, then back to the title.
await game(() => { const d = __game.world.boss; d.phase = 'dying'; d.t = 99; });
await page.waitForFunction(() => __game.world.state === 'won', null, { timeout: 4000 }).catch(() => {});
check('the demon ended wins the room', await game(() => __game.world.state === 'won'));
await page.waitForTimeout(300);
await page.keyboard.type('ace');
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
await page.keyboard.press('Space');
await page.waitForTimeout(600);
// After the demon, the tower falls: the last level, the collapse coming down after the hero.
const falling = await game(() => ({ name: __game.world.level.settings.name, fall: !!__game.world.fall }));
await keys('KeyC');                 // the hero's first move: the level begins
check('after the demon the tower falls', falling.name === 'effondrement' && falling.fall, JSON.stringify(falling));
await page.waitForFunction(() => __game.world.fall.y > -20, null, { timeout: 8000 }).catch(() => {});
check('and comes down', await game(() => __game.world.fall.y > -20));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/fall.png' });
await game(() => { const w = __game.world, h = w.hero, d = w.door; Object.assign(h, { x: d.x + 9, y: d.y + d.h - h.h, vx: 0, vy: 0, onGround: true, climbing: false, lastFloor: 41 }); });
await page.waitForFunction(() => __game.world.state === 'won', null, { timeout: 4000 }).catch(() => {});
check('its door at the foot is the way out', await game(() => __game.world.state === 'won'));
await page.waitForTimeout(300);
if (await game(() => !!__game.naming)) { await page.keyboard.type('ace'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); }
await page.keyboard.press('Space');
await page.waitForTimeout(600);
// Out of the fallen belfry, the cemetery: out of doors under its own sky; the dead come up out of the ground.
const cemetery = await game(() => ({ name: __game.world.level.settings.name, skyline: __game.world.level.settings.skyline }));
await keys('KeyC');                 // the hero's first move: the level begins
check('out of the fallen belfry, the cemetery, under its own sky', cemetery.name === 'cimetiere' && cemetery.skyline === 'cemetery', JSON.stringify(cemetery));
await game(() => { const w = __game.world, h = w.hero; w.invincible = true; Object.assign(h, { x: 1180, y: 320 - h.h, vx: 0, vy: 0, onGround: true, climbing: false, lastFloor: 20 }); });      // on firm ground, clear of the pits
// Near him: the one that came up at the entrance, before he was moved here, goes back under at once and does not count.
await page.waitForFunction(() => __game.world.foes.some(f => f.kind === 'skeleton' && f.dead <= 0 && Math.abs(f.x - __game.world.hero.x) < 300), null, { timeout: 12000 }).catch(() => {});
check('the dead come up out of the ground as the hero goes', await game(() => __game.world.foes.some(f => f.kind === 'skeleton' && f.dead <= 0 && Math.abs(f.x - __game.world.hero.x) < 300)), await game(() => { const w = __game.world, h = w.hero; return JSON.stringify({ x: Math.round(h.x), y: Math.round(h.y), ground: h.onGround, climbing: h.climbing, held: !!w.heldBy, restT: w.restT, restless: w.level.settings.restless, clock: w.clock.toFixed(1), state: w.state, paused: __game.paused, scene: __game.scene, skeletons: w.foes.filter(f => f.kind === 'skeleton').map(f => [Math.round(f.x), f.dead, f.rise]) }); }));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/cemetery.png' });
await game(() => {
  const w = __game.world;
  for (const m of w.embers) m.taken = true;
});
check('the reaper of stone keeps its gate shut, every ember gathered', await game(() => !__game.world.doorOpen));
await game(() => {
  const w = __game.world, h = w.hero, d = w.door;
  for (const f of w.foes) if (f.kind === 'reaper') f.dead = 1;
  Object.assign(h, { x: d.x + 9, y: d.y + d.h - h.h, vx: 0, vy: 0, onGround: true, climbing: false });
});
await page.waitForFunction(() => __game.world.state === 'won', null, { timeout: 4000 }).catch(() => {});
check('once it is dust, its gate is the way out', await game(() => __game.world.state === 'won'));
await page.waitForTimeout(300);
if (await game(() => !!__game.naming)) { await page.keyboard.type('ace'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); }
await page.keyboard.press('Space');
await page.waitForTimeout(1800);
const end = await game(() => ({ scene: __game.scene, run: __game.run }));
check('the last level won leads to the end, with the tally of the run', end.scene === 'end' && end.run.time > 1, JSON.stringify(end));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/end.png' });
check('a whole run from the title asks for a name too', await game(() => !!__game.naming));
await page.keyboard.type('ace');
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
check('and writes it on the board of the runs', (await board()).tables?.run?.[0]?.name === 'ACE');
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/end-named.png' });
await page.waitForTimeout(1200);
await page.keyboard.press('Space');
await page.waitForTimeout(300);
check('jump on the end rolls the credits', await game(() => __game.scene === 'credits'));
await page.waitForTimeout(6000);
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/credits.png' });
await page.keyboard.press('Space');
await page.waitForTimeout(300);
check('jump on the credits goes back to the title', await game(() => __game.scene === 'title'));

// The way back: the furthest level reached is kept in the browser; the title offers to go on from it,
// first, or a new game.
await page.goto(pathToFileURL('index.html').href);
await page.waitForFunction(() => window.__game, null, { timeout: 15000 });
await page.waitForTimeout(300);
const back = await game(() => ({ scene: __game.scene, reached: __game.reached, at: __game.startAt }));
check('the title offers to go on from the furthest level reached', back.scene === 'title' && back.reached > 0 && back.at === 0, JSON.stringify(back));
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/continue.png' });
await page.keyboard.press('Space');
await page.waitForTimeout(400);
check('jump goes on from it', await page.evaluate(r => __game.scene === 'play' && __game.level === r, back.reached));
await page.goto(pathToFileURL('index.html').href);
await page.waitForFunction(() => window.__game, null, { timeout: 15000 });
await page.waitForTimeout(300);
await keys('ArrowDown', 'Space');
await page.waitForTimeout(400);
check('down, then jump: a new game, from the first level', await game(() => __game.scene === 'play' && __game.level === 0));
// The easy mode, chosen in the pause: the hero takes half of a blow.
await keys('KeyP', 'KeyO', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight');
await page.waitForTimeout(150);
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/options-easy.png' });
await keys('Escape', 'KeyP');
const eased = await game(() => { const w = __game.world; w.hero.invul = 0; const hp = w.hero.hp; w.hurtHero(1, 1); return { mercy: w.mercy, lost: hp - w.hero.hp, kept: __game.settings.difficulty }; });
check('the easy mode, chosen in the pause, halves the blows', eased.mercy === 0.5 && eased.lost === 0.5 && eased.kept === 'easy', JSON.stringify(eased));
await keys('KeyP', 'KeyO', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'Escape', 'KeyP');
// The pause is a small menu: going on first; two lines down, back to the title.
await keys('KeyP');
check('the pause offers to go on first', await game(() => __game.paused && __game.pauseAt === 0));
await keys('ArrowDown', 'ArrowDown');
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/pause.png' });
await keys('Space');
await page.waitForTimeout(300);
check('from the pause, down twice and jump: back to the title', await game(() => __game.scene === 'title' && !__game.paused));
// The demo: the game plays itself, the hero cannot be harmed and goes about; a key brings back the title.
await page.goto(pathToFileURL('index.html').href);
await page.waitForFunction(() => window.__game, null, { timeout: 15000 });
await page.waitForTimeout(300);
await game(() => __game.demo());
await page.waitForTimeout(300);
const demo0 = await game(() => ({ scene: __game.scene, invincible: __game.world?.invincible, x: __game.world?.hero.x }));
await page.waitForTimeout(3000);
await page.locator('#screen').screenshot({ path: 'tests/e2e/out/demo.png' });
const demo1 = await game(() => ({ scene: __game.scene, x: __game.world?.hero.x, reached: __game.reached }));
check('the demo plays on to the tune of the title', await game(() => __game.sound.tuneName === 'overture'), String(await game(() => __game.sound.tuneName)));
check('the demo plays a level by itself, the hero going about, out of harm', demo0.scene === 'demo' && demo0.invincible && demo1.scene === 'demo' && Math.abs(demo1.x - demo0.x) > 20, JSON.stringify([demo0, demo1]));
await page.keyboard.press('KeyX');
await page.waitForTimeout(300);
check('a key brings the title back from the demo', await game(() => __game.scene === 'title'));

// The trial mode: N wins a level at once, and its board is kept apart from the real one.
await page.goto(pathToFileURL('index.html').href + '?test&level=1');
await page.waitForFunction(() => window.__game && __game.world, null, { timeout: 15000 });
await page.waitForTimeout(300);
await page.keyboard.press('KeyN');
await page.waitForTimeout(400);
check('in the trial mode, N wins the level and the board asks for a name', await game(() => __game.world.state === 'won' && !!__game.naming));
await page.keyboard.type('try'); await page.keyboard.press('Enter');
await page.waitForTimeout(200);
const apartBoards = await game(() => ({ trial: JSON.parse(localStorage.getItem('trial.unextinguished.board') || '{}'), real: JSON.parse(localStorage.getItem('unextinguished.board') || '{}') }));
check('and writes it on a board apart, the real one left alone', apartBoards.trial.tables?.salle3?.some(e => e.name === 'TRY') && !apartBoards.real.tables?.salle3?.some(e => e.name === 'TRY'));

// On a phone: no keyboard. A cross and buttons lie over the picture, and the game is played with the fingers, several
// at once. The fingers are real ones as far as the browser can tell: touches sent to it, not calls into the page.
check('a computer that keeps up keeps the whole picture, and starts in the normal mode', await game(() => __game.detail === 2), String(await game(() => __game.detail)));
check('on a computer no touch control is shown', await game(() => !document.documentElement.classList.contains('touch') && getComputedStyle(document.getElementById('touch')).display === 'none'));
{
  const phone = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const p = await phone.newPage();
  const faults = []; p.on('pageerror', e => faults.push(String(e)));
  await p.goto(pathToFileURL('index.html').href);
  await p.waitForFunction(() => window.__game, null, { timeout: 15000 });
  await p.waitForTimeout(500);
  const cdp = await phone.newCDPSession(p);
  const fingers = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(q => ({ x: Math.round(q.x), y: Math.round(q.y), id: q.id })) });
  const at = sel => p.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2, top: r.top, bottom: r.bottom, w: r.width }; }, sel);
  const tap = async (sel, held = 110) => { const q = await at(sel); await fingers('touchStart', [{ ...q, id: 9 }]); await p.waitForTimeout(held); await fingers('touchEnd', []); await p.waitForTimeout(140); };
  const hero = () => p.evaluate(() => { const h = __game.world.hero; return { x: h.x, vx: h.vx, ground: h.onGround, attack: h.attackT, guard: h.guard }; });
  const words = () => p.evaluate(() => ['jump', 'strike', 'guard', 'charge'].map(c => { const e = document.querySelector('#touch .' + c); return getComputedStyle(e).display === 'none' ? '' : e.textContent; }));

  const shown = await p.evaluate(() => ({ touch: document.documentElement.classList.contains('touch'), pad: getComputedStyle(document.querySelector('#touch .pad')).display !== 'none', help: getComputedStyle(document.getElementById('help')).display, canvas: document.getElementById('screen').getBoundingClientRect().toJSON(), view: [innerWidth, innerHeight] }));
  check('on a phone the touch controls are shown, and the picture alone, whole, with them', shown.touch && shown.pad && shown.help === 'none' && shown.canvas.width <= shown.view[0] + 0.5 && shown.canvas.height <= shown.view[1] + 0.5 && shown.canvas.width > shown.view[0] * 0.6, JSON.stringify(shown));
  const big = await at('#touch .jump');
  check('its buttons are the size of a thumb', big.w >= 56 && (await at('#touch .strike')).w >= 50 && (await at('#touch .pad')).w >= 110, String(big.w));
  check('a first game by touch starts in the easy mode', await p.evaluate(() => __game.settings.difficulty === 'easy'));
  check('on the title the buttons say OK and BACK', JSON.stringify(await words()) === JSON.stringify(['OK', 'BACK', '', '']), JSON.stringify(await words()));

  await tap('#touch .jump');
  await p.waitForTimeout(500);
  check('a tap on OK starts the game', await p.evaluate(() => __game.scene === 'play' && __game.level === 0));
  check('in the game they say JUMP, STRIKE, GUARD and CHARGE', JSON.stringify(await words()) === JSON.stringify(['JUMP', 'STRIKE', 'GUARD', 'CHARGE']), JSON.stringify(await words()));
  await p.evaluate(() => { __game.world.invincible = true; });

  // One thumb to the right of the cross: he runs. A second finger on JUMP while the first stays down: he jumps, still running.
  const cross = await at('#touch .pad'), jump = await at('#touch .jump'), strike = await at('#touch .strike'), guard = await at('#touch .guard');
  const right = { x: cross.x + cross.r * 0.6, y: cross.y, id: 1 }, left = { x: cross.x - cross.r * 0.6, y: cross.y, id: 1 };
  const x0 = (await hero()).x;
  await fingers('touchStart', [right]);
  await p.waitForTimeout(700);
  const ran = await hero();
  check('a thumb on the right of the cross: the hero runs to the right', ran.x > x0 + 30 && ran.vx > 0, JSON.stringify([x0, ran]));
  await fingers('touchStart', [right, { ...jump, id: 2 }]);
  await p.waitForFunction(() => !__game.world.hero.onGround, null, { timeout: 1500 }).catch(() => {});
  const leapt = await hero();
  check('a second finger on JUMP while the first holds: he jumps, still running', !leapt.ground && leapt.vx > 0, JSON.stringify(leapt));
  await fingers('touchEnd', [right]);
  await p.waitForFunction(() => __game.world.hero.onGround, null, { timeout: 3000 }).catch(() => {});
  // The thumb slides to the left of the cross without lifting: he turns back.
  await fingers('touchMove', [left]);
  await p.waitForTimeout(600);
  const back = await hero();
  check('the thumb slides across the cross without lifting: he turns back', back.vx < 0, JSON.stringify(back));
  await fingers('touchEnd', []);
  await p.waitForTimeout(500);
  check('the thumb lifted, he stops', Math.abs((await hero()).vx) < 5, JSON.stringify(await hero()));

  // A tap shorter than a frame still counts; the guard is held.
  await fingers('touchStart', [{ ...strike, id: 3 }]);
  await fingers('touchEnd', []);
  await p.waitForFunction(() => __game.world.hero.attackT > 0, null, { timeout: 1000 }).catch(() => {});
  check('a tap on STRIKE, however short, strikes', (await hero()).attack > 0, JSON.stringify(await hero()));
  await p.waitForTimeout(700);
  await fingers('touchStart', [{ ...guard, id: 4 }]);
  await p.waitForTimeout(250);
  const guarding = await hero();
  await fingers('touchEnd', []);
  check('a finger held on GUARD: he holds his guard', guarding.guard === true, JSON.stringify(guarding));

  // The pause and its menu, by the small button, the cross and OK.
  await tap('#touch .menu');
  check('the small button pauses the game, and the buttons say OK and BACK again', await p.evaluate(() => __game.paused) && (await words())[0] === 'OK', JSON.stringify(await words()));
  for (let i = 0; i < 2; i++) { await fingers('touchStart', [{ x: cross.x, y: cross.y + cross.r * 0.6, id: 5 }]); await p.waitForTimeout(110); await fingers('touchEnd', []); await p.waitForTimeout(140); }
  await tap('#touch .jump');
  await p.waitForTimeout(300);
  check('the cross and OK work the menu of the pause: back to the title', await p.evaluate(() => __game.scene === 'title'));
  // A phone that struggles: its processor held back eight times while a level plays. The game lightens its picture by itself.
  const whole = await p.evaluate(() => __game.detail);
  await p.evaluate(() => __game.start(0, true));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 8 });
  await p.waitForFunction(() => __game.detail < 2, null, { timeout: 20000 }).catch(() => {});
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  check('on a phone that struggles, the game lightens its picture by itself', whole === 2 && await p.evaluate(() => __game.detail < 2), JSON.stringify([whole, await p.evaluate(() => __game.detail)]));
  await fingers('touchStart', [{ ...jump, id: 6 }]); await p.waitForTimeout(120); await fingers('touchEnd', []); await p.waitForTimeout(300);          // a touch ends the demo
  check('the page did not scroll or grow under the fingers', await p.evaluate(() => scrollY === 0 && scrollX === 0 && document.documentElement.scrollHeight <= innerHeight + 1));
  await p.screenshot({ path: 'tests/e2e/out/touch-landscape.png' });

  // Held upright: the picture at the top, as wide as the phone, the controls under it.
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  const up = await p.evaluate(() => { const c = document.getElementById('screen').getBoundingClientRect(), j = document.querySelector('#touch .jump').getBoundingClientRect(), d = document.querySelector('#touch .pad').getBoundingClientRect(); return { canvas: [c.top, c.bottom, c.width], jumpTop: j.top, padTop: d.top, view: [innerWidth, innerHeight] }; });
  check('held upright, the picture is at the top, as wide as the phone, and the controls are under it', up.canvas[0] < 60 && up.canvas[2] > 350 && up.canvas[2] <= 390.5 && up.jumpTop > up.canvas[1] && up.padTop > up.canvas[1], JSON.stringify(up));
  await p.screenshot({ path: 'tests/e2e/out/touch-portrait.png' });
  check('nothing went wrong on the phone', faults.length === 0, faults.join(' | '));
  await phone.close();
}

// The race against one's own shade: a level won keeps its run, pose by pose; played again, the level shows that run
// beside the hero, pale; a line of the options hides it.
{
  const r = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  await r.goto(pathToFileURL('index.html').href + '?test&level=1');
  await r.waitForFunction(() => window.__game && __game.world, null, { timeout: 15000 });
  check('a level never won shows no shade', await r.evaluate(() => __game.stage.rival === null));
  await r.keyboard.down('ArrowRight'); await r.waitForTimeout(1100); await r.keyboard.up('ArrowRight');
  await r.keyboard.press('KeyN');
  await r.waitForTimeout(700);
  const kept = await r.evaluate(() => Object.keys(localStorage).filter(k => k.includes('shade')));
  check('a level won keeps its run, in the browser', kept.length === 1 && kept[0].endsWith('salle3'), JSON.stringify(kept));
  await r.evaluate(() => __game.start(0));
  await r.waitForTimeout(450);
  const shade = await r.evaluate(() => { const v = __game.stage.rival; return v && { poses: v.poses.length, went: v.poses[v.poses.length - 1].x - v.poses[0].x }; });
  check('played again, the level shows the shade of that run, going where the hero went', !!shade && shade.poses > 15 && shade.went > 30, JSON.stringify(shade));
  await r.locator('#screen').screenshot({ path: 'tests/e2e/out/rival.png' });
  for (const k of ['KeyO', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'KeyO']) { await r.keyboard.press(k); await r.waitForTimeout(95); }
  check('BEST RUN, in the options, hides it at once', await r.evaluate(() => __game.stage.rival === null && __game.settings.rival === false));
  await r.close();
}

// Served by a site, as on the web, the browser lets a shader read the picture: the old tube is then the real
// thing, drawn on a glass over the game. (Opened from the disk, above, the page's own lines did it.)
{
  const { createServer } = await import('node:http');
  const { readFile } = await import('node:fs/promises');
  const { extname, join, normalize } = await import('node:path');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.ogg': 'audio/ogg' };
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[\\/]+/, '') || 'index.html';
    try { const body = await readFile(join(process.cwd(), path)); res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }); res.end(body); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const site = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await site.goto('http://127.0.0.1:' + server.address().port + '/index.html');
  await site.waitForFunction(() => window.__game, null, { timeout: 15000 });
  await site.waitForTimeout(400);
  for (const k of ['KeyO', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'KeyO']) { await site.keyboard.press(k); await site.waitForTimeout(50); }
  await site.waitForTimeout(400);
  const real = await site.evaluate(() => { const w = document.getElementById('wrap'), gl = document.getElementById('glass'); return { tube: w.classList.contains('tube'), lines: w.classList.contains('crt'), shown: getComputedStyle(gl).display !== 'none', size: [gl.width, gl.height] }; });
  check('on a site, the old tube is drawn by the shader, on its glass', real.tube && !real.lines && real.shown && real.size[0] >= 640, JSON.stringify(real));
  await site.screenshot({ path: 'tests/e2e/out/tube.png' });
  await site.close();
  server.close();
}

// Going back to flat ends without a jump: at its flat end the relief shows the flat game's own picture, the same
// moment drawn both ways laid on each other (it was off by 8 in 255, and a pixel up: a narrow view, lights laid as panes).
await game(() => __game.start(0));
await page.waitForTimeout(400);
await keys('KeyC');
await page.waitForTimeout(1800);
const jump = await page.evaluate(async () => {
  const r = __game.relief(true), frame = () => new Promise(requestAnimationFrame);
  for (let i = 0; i < 8; i++) { r.k = 0.0005; await frame(); }
  await new Promise(done => setTimeout(done, 0));
  const small = () => Object.assign(document.createElement('canvas'), { width: 640, height: 360 }).getContext('2d', { willReadFrequently: true });
  const deep = [...document.querySelectorAll('#tube canvas')].find(k => k.id === '' && k.style.display === 'block'), a = small(), b = small();
  a.imageSmoothingQuality = 'high'; a.drawImage(deep, 0, 0, 640, 360);
  const st = __game.stage, was = { layers: st.layers, filming: st.filming };
  st.layers = null; st.filming = false; st.draw(b, __game.clock, false); Object.assign(st, was);
  const p = a.getImageData(0, 40, 640, 280).data, q = b.getImageData(0, 40, 640, 280).data;
  let sum = 0;
  for (let i = 0; i < p.length; i += 4) sum += Math.abs(0.3 * (p[i] - q[i]) + 0.59 * (p[i + 1] - q[i + 1]) + 0.11 * (p[i + 2] - q[i + 2]));
  __game.relief(false);
  return sum / (p.length / 4);
});
check('at its flat end the relief shows the very picture of the flat game', jump < 2, jump.toFixed(2));
await page.waitForTimeout(1700);
check('and the flat game is back in under two seconds', await game(() => !__game.stage.layers));

// In relief a window keeps its light: the shaft under each window, found where a view set by hand puts it, is as bright
// as the flat game's at the same moment (it went out: the game's shaft had been made to give way to beams of the relief's
// own, seen only from some angles).
await game(() => __game.start(0));
await page.waitForTimeout(400);
await keys('KeyC');
await page.waitForTimeout(1800);
const shaft = await page.evaluate(async () => {
  __game.relief(true);
  await new Promise(done => setTimeout(done, 2600));
  const st = __game.stage, cam = st.camera, fov = 36 * Math.PI / 180, dist = 180 / Math.tan(fov / 2), yaw = 0.25, pitch = 0.04;
  const aim = [cam.x + 320, -(cam.y + 180), 0];
  __game.direct({ aim, dist, fov, yaw, pitch });
  for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
  await new Promise(done => setTimeout(done, 0));
  const deep = [...document.querySelectorAll('#tube canvas')].find(k => k.id === '' && k.style.display === 'block');
  const a = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 }).getContext('2d', { willReadFrequently: true });
  a.drawImage(deep, 0, 0);
  const b = Object.assign(document.createElement('canvas'), { width: 640, height: 360 }).getContext('2d', { willReadFrequently: true });
  const was = { layers: st.layers, filming: st.filming };
  st.layers = null; st.filming = false; st.draw(b, __game.clock, false); Object.assign(st, was);
  __game.direct(null); __game.relief(false);
  const relief = a.getImageData(0, 0, 1920, 1080).data, flat = b.getImageData(0, 0, 640, 360).data;
  const eye = [aim[0] + Math.sin(yaw) * dist * Math.cos(pitch), aim[1] + Math.sin(pitch) * dist, Math.cos(yaw) * dist * Math.cos(pitch)], f = 1 / Math.tan(fov / 2);
  const unit = v => { const l = Math.hypot(...v); return v.map(k => k / l); }, cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const back = unit([eye[0] - aim[0], eye[1] - aim[1], eye[2] - aim[2]]), side = unit(cross([0, 1, 0], back)), up = cross(back, side);
  const lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  let sum = 0, n = 0;
  for (const w of st.windows) for (let y = w.y + 70; y < w.y + 110; y += 2) for (let x = w.x + 84; x < w.x + 124; x += 2) {
    if (x < cam.x || x >= cam.x + 640 || y < cam.y + 40 || y >= cam.y + 320) continue;
    const r = [x - eye[0], -y - eye[1], 6 - eye[2]], far = -dot(r, back);
    const sx = Math.floor((dot(r, side) * f / (16 / 9) / far * 0.5 + 0.5) * 1920), sy = Math.floor((1 - (dot(r, up) * f / far * 0.5 + 0.5)) * 1080);
    if (sx < 0 || sy < 0 || sx >= 1920 || sy >= 1080) continue;
    sum += lum(relief, (sy * 1920 + sx) * 4) - lum(flat, ((y - Math.round(cam.y)) * 640 + x - Math.round(cam.x)) * 4); n++;
  }
  return n ? sum / n : NaN;
});
check('in relief a window keeps its light, no more and no less', Math.abs(shaft) < 8, shaft.toFixed(1));

// The film of leaving: a level won draws back into its model, behind the time it was won in; the next level ends it.
await game(() => __game.start(4));
await page.waitForTimeout(400);
await keys('KeyC');
await page.waitForTimeout(1600);
await game(() => { __game.world.state = 'won'; });
await page.waitForTimeout(2600);
const leaving = await game(() => ({ out: !!__game.film?.out, seen: [...document.querySelectorAll('#tube canvas')].some(k => k.id === '' && k.style.display === 'block') }));
check('a level won draws back into its model', leaving.out && leaving.seen, JSON.stringify(leaving));
await page.locator('#tube').screenshot({ path: 'tests/e2e/out/leaving.png' });
for (const k of ['KeyR', 'KeyE', 'KeyN']) await keys(k);
check('typing a name behind it does not hurry it', await game(() => !!__game.film?.out && !__game.film.hurry));
await game(() => __game.start(0));
await page.waitForTimeout(200);
check('the next level ends the film of leaving', await game(() => !__game.film?.out));

// A level asked for by the address (?level=, as a link to one level does) begins at once, its film with it.
{
  const direct = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const failed = [];
  direct.on('pageerror', e => failed.push(e.message));
  await direct.goto(pathToFileURL('index.html').href + '?level=2');
  const began = await direct.waitForFunction(() => window.__game && __game.scene === 'play' && __game.level === 1, null, { timeout: 15000 }).then(() => true, () => false);
  const shown = await direct.evaluate(() => document.getElementById('error')?.textContent ?? '').catch(() => '');
  check('a level asked for by the address begins at once', began && failed.length === 0, JSON.stringify({ began, failed, shown }));
  await direct.close();
}

// In relief, what is painted in front of a thing is not printed on it (a ladder on a window's stone surround, on a
// gargoyle): each surface reads its own picture. The flooded crypt, the bodies left out, the view turned one way then
// the other: where decor standing out (or a window's surround) shows behind a ladder, it looks like the same surface
// beside the ladder. Before each surface had its own picture, 30 % of such spots did not; now 3 %.
{
  const turned = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await turned.goto(pathToFileURL('index.html').href + '?level=4');
  await turned.waitForFunction(() => window.__game && __game.stage, null, { timeout: 15000 });
  await turned.evaluate(() => { __game.settings.hints = false; __game.relief(true); __game.world.invincible = true; });
  await turned.keyboard.press('KeyC');
  await turned.waitForTimeout(3500);
  const seen = await turned.evaluate(async () => {
    const st = __game.stage, relief = __game.relief(true), W = st.planes.width, H = st.planes.height;
    const draw = relief.draw.bind(relief);
    relief.draw = (...a) => { for (const name of ['bodies', 'air', 'shine']) { const c = relief.layers[name]; c.getContext('2d').clearRect(0, 0, c.width, c.height); } return draw(...a); };
    const planes = st.planes.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    const depths = st.depths.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    const rims = st.windows.map(w => [w.x + 48, w.y + 54, w.x + 94, w.y + 140, w.x + 56, w.y + 62, w.x + 86, w.y + 132]);
    const inRim = (x, y) => rims.some(([a, b, c, d, e, f, g, h]) => x >= a && x < c && y >= b && y < d && !(x >= e && x < g && y >= f && y < h));
    const zOf = (x, y) => { const depth = depths[(y * W + x) * 4] / 8; return depth >= 2 ? -56 + depth : inRim(x, y) ? -56 + 16.4 : null; };
    const free = (x, y) => x >= 0 && x < W && planes[(y * W + x) * 4] !== 3 && planes[(y * W + x) * 4] !== 4;
    const ladders = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (planes[(y * W + x) * 4] === 3) ladders.push([x, y]);
    const differ = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
    let spots = 0, unlike = 0;
    for (const yaw of [0.32, -0.32]) {
      const cam = st.camera, fov = 36 * Math.PI / 180, dist = 180 / Math.tan(fov / 2), pitch = 0.08, aim = [cam.x + 320, -(cam.y + 180), 0];
      __game.direct({ aim, dist, fov, yaw, pitch });
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
      await new Promise(done => setTimeout(done, 0));
      const deep = [...document.querySelectorAll('#tube canvas')].find(k => k.id === '' && k.style.display === 'block');
      const k = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 }).getContext('2d', { willReadFrequently: true });
      k.drawImage(deep, 0, 0);
      const px = k.getImageData(0, 0, 1920, 1080).data;
      const eye = [aim[0] + Math.sin(yaw) * dist * Math.cos(pitch), aim[1] + Math.sin(pitch) * dist, Math.cos(yaw) * dist * Math.cos(pitch)], f = 1 / Math.tan(fov / 2);
      const unit = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
      const back = unit([eye[0] - aim[0], eye[1] - aim[1], eye[2] - aim[2]]), side = unit(cross([0, 1, 0], back)), up = cross(back, side);
      const at = (x, y, z) => { const v = [x - eye[0], -y - eye[1], z - eye[2]], far = -dot(v, back); return [Math.floor((dot(v, side) * f / (16 / 9) / far * 0.5 + 0.5) * 1920), Math.floor((1 - (dot(v, up) * f / far * 0.5 + 0.5)) * 1080)]; };
      const real = new Uint8Array(1920 * 1080);
      for (const [x, y] of ladders) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const [sx, sy] = at(x + dx, y + dy, 4); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const u = sx + i, v = sy + j; if (u >= 0 && v >= 0 && u < 1920 && v < 1080) real[v * 1920 + u] = 1; } }
      const colour = (x, y, z) => { const [sx, sy] = at(x + 0.5, y + 0.5, z); if (sx < 0 || sy < 0 || sx >= 1920 || sy >= 1080 || real[sy * 1920 + sx]) return null; const i = (sy * 1920 + sx) * 4; return [px[i], px[i + 1], px[i + 2]]; };
      for (const [x, y] of ladders) {
        const z = zOf(x, y);
        if (z === null) continue;
        const c = colour(x, y, z);
        if (!c) continue;
        let near = null, far = null;
        for (let d = 1; d <= 8 && !near; d++) for (const s of [-1, 1]) {
          const nx = x + s * d;
          if (!free(nx, y) || zOf(nx, y) === null || !free(nx + s * 2, y) || zOf(nx + s * 2, y) === null) continue;
          near = colour(nx, y, zOf(nx, y)); far = colour(nx + s * 2, y, zOf(nx + s * 2, y));
          if (near && far) break;
          near = null;
        }
        if (!near || !far) continue;
        spots++;
        if (differ(c, near) > Math.max(90, 3 * differ(near, far))) unlike++;
      }
    }
    __game.direct(null);
    return { spots, unlike };
  });
  check('in relief what is painted in front of a thing is not printed on it', seen.spots > 100 && seen.unlike / seen.spots < 0.1, JSON.stringify(seen));
  await turned.close();
}

check('no error in the console, no file missing', errors.length === 0, errors.join(' | '));
console.log(results.every(Boolean) ? `ALL ${results.length} CHECKS PASS` : `${results.filter(v => !v).length} of ${results.length} CHECKS FAIL`);
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
