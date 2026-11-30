"use strict";
(() => {
  // src/options.ts
  var SCREENS = ["sharp", "tube", "amstrad", "c64", "gameboy"];
  var SCREEN_NAMES = { sharp: "SHARP", tube: "OLD TUBE", amstrad: "AMSTRAD CPC", c64: "COMMODORE 64", gameboy: "GAME BOY" };
  var LEVELS = 10;
  var MIDDLE = 7;
  var DEFAULT_OPTIONS = Object.freeze({ music: MIDDLE, sounds: MIDDLE, blood: "red", difficulty: "normal", hints: true, screen: "sharp", rival: true, view: "flat" });
  var KEY = "unextinguished.options";
  function loadOptions(store, touch2 = false) {
    let kept = null;
    try {
      kept = JSON.parse(store.get(KEY) ?? "null");
    } catch {
      kept = null;
    }
    const o = kept && typeof kept === "object" ? kept : {};
    const level = (v, fallback) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(LEVELS, Math.round(v))) : fallback;
    return {
      music: level(o.music, DEFAULT_OPTIONS.music),
      sounds: level(o.sounds, DEFAULT_OPTIONS.sounds),
      blood: o.blood === "ash" || o.blood === "red" ? o.blood : DEFAULT_OPTIONS.blood,
      difficulty: o.difficulty === "easy" || o.difficulty === "normal" ? o.difficulty : touch2 ? "easy" : DEFAULT_OPTIONS.difficulty,
      hints: typeof o.hints === "boolean" ? o.hints : DEFAULT_OPTIONS.hints,
      rival: typeof o.rival === "boolean" ? o.rival : DEFAULT_OPTIONS.rival,
      view: o.view === "relief" ? "relief" : "flat",
      // An earlier game kept only whether the screen was an old tube: a yes or a no.
      screen: SCREENS.includes(o.screen) ? o.screen : o.crt === true ? "tube" : DEFAULT_OPTIONS.screen
    };
  }
  function saveOptions(store, o) {
    store.set(KEY, JSON.stringify({ music: o.music, sounds: o.sounds, blood: o.blood, difficulty: o.difficulty, hints: o.hints, screen: o.screen, rival: o.rival, view: o.view }));
  }
  function levelGain(level) {
    return (level / MIDDLE) ** 2;
  }
  var OPTION_LINES = ["MUSIC", "SOUNDS", "BLOOD", "DIFFICULTY", "HINTS", "SCREEN", "BEST RUN", "JUKEBOX", "VIEW", "BACK"];
  function jukebox(titleTune, levels) {
    const out = [{ title: "THE TITLE", tune: titleTune, intro: "" }];
    for (const l of levels) if (l.music && !out.some((t) => t.tune === l.music)) out.push({ title: l.title, tune: l.music, intro: l.intro });
    for (const l of levels) if (l.ending && !out.some((t) => t.tune === l.ending)) out.push({ title: "THE END", tune: l.ending, intro: "" });
    return out;
  }
  var OptionsMenu = class {
    /** `tunes`: what the jukebox can play, and `playing` which of them plays now; none: its line does nothing. */
    constructor(o, tunes = [], playing = 0) {
      this.tunes = tunes;
      this.options = { ...o };
      this.at = Math.max(0, Math.min(tunes.length - 1, playing));
    }
    tunes;
    line = 0;
    done = false;
    /** What the last move changed, or null. */
    changed = null;
    options;
    at;
    /** The tune the jukebox is on, if it has any. */
    get playing() {
      return this.tunes[this.at] ?? null;
    }
    up() {
      this.changed = null;
      this.line = Math.max(0, this.line - 1);
    }
    down() {
      this.changed = null;
      this.line = Math.min(OPTION_LINES.length - 1, this.line + 1);
    }
    left() {
      this.turn(-1);
    }
    right() {
      this.turn(1);
    }
    /** Jump or A: the blood or the difficulty turns, BACK closes; on a level it does nothing. */
    confirm() {
      this.changed = null;
      if (["BLOOD", "DIFFICULTY", "HINTS", "SCREEN", "BEST RUN", "JUKEBOX", "VIEW"].includes(OPTION_LINES[this.line])) this.turn(1);
      else if (OPTION_LINES[this.line] === "BACK") this.done = true;
    }
    back() {
      this.changed = null;
      this.done = true;
    }
    turn(by) {
      this.changed = null;
      const o = this.options, what = OPTION_LINES[this.line];
      if (what === "MUSIC" || what === "SOUNDS") {
        const key = what === "MUSIC" ? "music" : "sounds", was = o[key];
        o[key] = Math.max(0, Math.min(LEVELS, was + by));
        if (o[key] !== was) this.changed = key;
      } else if (what === "BLOOD") {
        o.blood = o.blood === "red" ? "ash" : "red";
        this.changed = "blood";
      } else if (what === "DIFFICULTY") {
        o.difficulty = o.difficulty === "normal" ? "easy" : "normal";
        this.changed = "difficulty";
      } else if (what === "HINTS") {
        o.hints = !o.hints;
        this.changed = "hints";
      } else if (what === "SCREEN") {
        o.screen = SCREENS[(SCREENS.indexOf(o.screen) + by + SCREENS.length) % SCREENS.length];
        this.changed = "screen";
      } else if (what === "BEST RUN") {
        o.rival = !o.rival;
        this.changed = "rival";
      } else if (what === "VIEW") {
        o.view = o.view === "flat" ? "relief" : "flat";
        this.changed = "view";
      } else if (what === "JUKEBOX" && this.tunes.length) {
        this.at = (this.at + by + this.tunes.length) % this.tunes.length;
        this.changed = "tune";
      }
    }
  };
  var UP = ["ArrowUp", "z", "Z", "w", "W"];
  var DOWN = ["ArrowDown", "s", "S"];
  var LEFT = ["ArrowLeft", "q", "Q", "a", "A"];
  var RIGHT = ["ArrowRight", "d", "D"];
  var CONFIRM = ["Enter", " ", "k", "K"];
  var BACK = ["Escape", "o", "O", "Backspace"];
  function feedOptions(menu, typed, pad) {
    let last = null;
    const after = () => {
      if (menu.changed) last = menu.changed;
    };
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
      if (pad.left) {
        menu.left();
        after();
      }
      if (pad.right) {
        menu.right();
        after();
      }
      if (pad.confirm) {
        menu.confirm();
        after();
      }
      if (pad.back || pad.finish || pad.options || pad.select) menu.back();
    }
    return last;
  }

  // src/audio.ts
  var TUNES = "assets/music/";
  var MUSIC_VOLUME = 0.12;
  var HALL = 0.9;
  var WIND = 0.035;
  var RAIN = 0.024;
  var OPEN = 22e3;
  var STIFLED = 520;
  var TUNED = /* @__PURE__ */ new Set(["bell", "win", "door", "ember", "finish", "daze", "empty", "drip", "thunder"]);
  var Sound = class {
    ac = null;
    gain = null;
    source = null;
    bus = null;
    // every effect goes through here
    hall = null;
    noise = null;
    tune = "";
    intro = "";
    // played once before the tune, its tail ringing over the start
    introSource = null;
    asked = false;
    on = true;
    hushed = false;
    ear = null;
    // everything heard goes through it: under the water it closes
    place = { rain: false, drips: false };
    // what the place sounds of, beside its tune
    rainfall = null;
    dripT = 1.5;
    // seconds to the next drop that falls somewhere in the dark
    under = false;
    pitch = 1;
    // of the sound being made: a little different each time
    loud = 1;
    musicLv = 7;
    // the levels of the options, 0 to 10; 7 is the mix as made
    soundsLv = 7;
    reader = null;
    // reads the tunes before sound is allowed
    fetching = /* @__PURE__ */ new Map();
    // the scripts of the tunes asked for, by name
    reading = /* @__PURE__ */ new Map();
    // the tunes read, or being read
    get musicPlaying() {
      return this.gain !== null && this.ac !== null && this.ac.state === "running";
    }
    get musicOn() {
      return this.on;
    }
    /** The name of the tune that plays, or is to play. */
    get tuneName() {
      return this.tune;
    }
    get musicLevel() {
      return this.musicLv;
    }
    get soundsLevel() {
      return this.soundsLv;
    }
    /** The gains in the mix now: the music's (null while no tune plays) and the effects'; how open the ear is (Hz). */
    get mixNow() {
      return { music: this.gain ? this.gain.gain.value : null, sounds: this.bus ? this.bus.gain.value : levelGain(this.soundsLv), muffle: this.ear ? this.ear.frequency.value : null };
    }
    /** What the place sounds of now, beside its tune. */
    get ambience() {
      return { ...this.place };
    }
    /** The place: rain falling into it, water dripping in its dark. Heard as soon as sound is allowed. */
    setPlace(place) {
      this.place = { ...place };
      this.dripT = 0.8 + Math.random();
      if (this.ac && this.bus) this.rain(place.rain);
    }
    /** Each frame of play: the drops that fall somewhere in the dark. */
    tick(dt) {
      if (!this.place.drips || !this.ac || this.ac.state !== "running") return;
      if ((this.dripT -= dt) > 0) return;
      this.dripT = 0.7 + Math.random() * 2.2;
      this.play("drip");
    }
    /** The hero's head under the water: the world is stifled, only the low of it comes through. */
    setUnder(under) {
      if (under === this.under) return;
      this.under = under;
      if (this.ear && this.ac) this.ear.frequency.setTargetAtTime(under ? STIFLED : OPEN, this.ac.currentTime, 0.06);
    }
    // The rain: a hiss high and soft, swelling and falling slowly, and the patter of it on water and
    // stone lower under it. It comes in and goes out gently.
    rain(on) {
      const ac = this.ac;
      if (!on) {
        const r = this.rainfall;
        if (!r) return;
        this.rainfall = null;
        r.level.gain.setTargetAtTime(0, ac.currentTime, 0.25);
        for (const s of r.sources) {
          try {
            s.stop(ac.currentTime + 1.5);
          } catch {
          }
        }
        return;
      }
      if (this.rainfall || !this.noise) return;
      const level = ac.createGain();
      level.gain.setValueAtTime(0, ac.currentTime);
      level.gain.setTargetAtTime(1, ac.currentTime, 0.4);
      level.connect(this.bus);
      const layer = (lowCut, highCut, vol, swell) => {
        const src = ac.createBufferSource(), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g2 = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
        src.buffer = this.noise;
        src.loop = true;
        hp.type = "highpass";
        hp.frequency.value = lowCut;
        lp.type = "lowpass";
        lp.frequency.value = highCut;
        g2.gain.value = vol;
        lfo.frequency.value = swell;
        depth.gain.value = vol * 0.35;
        lfo.connect(depth).connect(g2.gain);
        src.connect(hp).connect(lp).connect(g2).connect(level);
        src.start(ac.currentTime, Math.random() * 0.9);
        lfo.start();
        return [src, lfo];
      };
      this.rainfall = { level, sources: [...layer(1400, 7e3, RAIN, 0.07), ...layer(250, 900, RAIN * 0.5, 0.05)] };
    }
    /** The levels of the options, 0 to 10: they are laid on the mix at once. */
    setLevels(music, sounds) {
      this.musicLv = music;
      this.soundsLv = sounds;
      this.settle();
      if (this.bus) this.bus.gain.value = levelGain(sounds);
    }
    /** Names the tune of the level, and the one played once before it; it starts as soon as sound is allowed. The same tune goes on. */
    setMusic(name2, intro = "") {
      if (name2 === this.tune) return;
      this.tune = name2;
      this.intro = intro;
      for (const s of [this.source, this.introSource]) {
        try {
          s?.stop();
        } catch {
        }
      }
      this.source = null;
      this.introSource = null;
      this.gain = null;
      this.asked = false;
      if (this.ac) this.startMusic();
    }
    /** Call on any key press, click or gamepad button: starts the audio if the browser now allows it. */
    unlock() {
      if (!this.ac) {
        try {
          this.ac = new AudioContext();
        } catch {
          this.ac = null;
          return;
        }
        this.build(this.ac);
      }
      if (this.ac.state === "suspended") void this.ac.resume();
      this.startMusic();
    }
    // The path of the effects: a compressor that keeps a pile of blows from clipping, the hall
    // beside it, and the wind of the place under everything.
    build(ac) {
      const squeeze = ac.createDynamicsCompressor();
      squeeze.threshold.value = -16;
      squeeze.ratio.value = 5;
      squeeze.attack.value = 3e-3;
      squeeze.release.value = 0.18;
      this.ear = ac.createBiquadFilter();
      this.ear.type = "lowpass";
      this.ear.frequency.value = this.under ? STIFLED : OPEN;
      this.ear.Q.value = 0.6;
      this.ear.connect(ac.destination);
      squeeze.connect(this.ear);
      this.bus = ac.createGain();
      this.bus.gain.value = levelGain(this.soundsLv);
      this.bus.connect(squeeze);
      this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = this.noise.getChannelData(0);
      let seed = 22222;
      const rnd = () => {
        seed = seed * 1664525 + 1013904223 >>> 0;
        return seed / 2147483648 - 1;
      };
      for (let i = 0; i < d.length; i++) d[i] = rnd();
      const length = Math.floor(ac.sampleRate * 2.2), impulse = ac.createBuffer(2, length, ac.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const out = impulse.getChannelData(ch);
        let last = 0;
        for (let i = 0; i < length; i++) {
          const fall = Math.pow(1 - i / length, 3.2), dull = 0.2 + 0.6 * (i / length);
          last = last * dull + rnd() * (1 - dull);
          out[i] = last * fall;
        }
      }
      this.hall = ac.createConvolver();
      this.hall.buffer = impulse;
      const back = ac.createGain();
      back.gain.value = HALL;
      this.hall.connect(back).connect(this.bus);
      const air = ac.createBufferSource(), low = ac.createBiquadFilter(), level = ac.createGain(), swell = ac.createOscillator(), depth = ac.createGain();
      air.buffer = this.noise;
      air.loop = true;
      low.type = "lowpass";
      low.frequency.value = 240;
      level.gain.value = WIND;
      swell.frequency.value = 0.11;
      depth.gain.value = WIND * 0.6;
      swell.connect(depth).connect(level.gain);
      air.connect(low).connect(level).connect(this.bus);
      air.start();
      swell.start();
      if (this.place.rain) this.rain(true);
    }
    /**
     * Reads these tunes now, in the background, so that they play at once when their level starts.
     * Only they and the tune playing are kept: a tune read is some twenty megabytes.
     */
    preload(names) {
      for (const name2 of [...this.reading.keys()]) if (name2 !== this.tune && !names.includes(name2)) this.reading.delete(name2);
      for (const name2 of names) void this.read(name2)?.catch(() => {
      });
    }
    // A tune comes in a script of its own (assets/music/<name>.js fills window.MUSIC[name]), fetched when it is
    // first asked for: the page does not make a visitor wait for every tune before its first picture. A tag
    // fetches it, which a page opened from the disk may add as well as one served by a site.
    fetchTune(name2) {
      const known = this.fetching.get(name2);
      if (known) return known;
      const has = () => typeof globalThis.MUSIC?.[name2] === "string";
      const fetching = new Promise((resolve, reject) => {
        if (has()) {
          resolve();
          return;
        }
        if (typeof document === "undefined") {
          reject(new Error("no page to fetch a tune into"));
          return;
        }
        const tag = document.createElement("script");
        tag.src = TUNES + name2 + ".js";
        tag.onload = () => has() ? resolve() : reject(new Error(`${tag.src} holds no tune named "${name2}"`));
        tag.onerror = () => {
          tag.remove();
          reject(new Error(`could not fetch ${tag.src}`));
        };
        document.head.appendChild(tag);
      });
      fetching.catch(() => this.fetching.delete(name2));
      this.fetching.set(name2, fetching);
      return fetching;
    }
    // A tune, read once: fetched if need be, then from the text of its script to sound the browser can play.
    read(name2) {
      if (!name2) return null;
      const known = this.reading.get(name2);
      if (known) return known;
      let ctx = this.ac ?? this.reader;
      if (!ctx) {
        try {
          ctx = this.reader = new OfflineAudioContext(2, 1, 44100);
        } catch {
          return null;
        }
      }
      const reader = ctx;
      const reading = this.fetchTune(name2).then(() => {
        const raw = atob(globalThis.MUSIC[name2]), bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        return reader.decodeAudioData(bytes.buffer);
      });
      reading.catch(() => this.reading.delete(name2));
      this.reading.set(name2, reading);
      return reading;
    }
    startMusic() {
      const ac = this.ac, tune = this.tune, intro = this.intro;
      if (!ac || this.asked) return;
      const reading = this.read(tune);
      if (!reading) return;
      this.asked = true;
      const once = intro ? this.read(intro) : null;
      Promise.all([reading, once ?? Promise.resolve(null)]).then(([buffer, first]) => {
        if (tune !== this.tune || this.gain) return;
        this.gain = ac.createGain();
        this.gain.gain.value = this.level();
        this.gain.connect(this.ear ?? ac.destination);
        let at = ac.currentTime;
        if (first) {
          const opening = ac.createBufferSource();
          opening.buffer = first;
          opening.connect(this.gain);
          opening.start(at);
          this.introSource = opening;
          at += globalThis.MUSIC_ONCE?.[intro] ?? first.duration;
        }
        const source = ac.createBufferSource();
        this.source = source;
        source.buffer = buffer;
        source.loop = true;
        source.connect(this.gain);
        source.start(at);
      }).catch(() => {
        this.asked = false;
      });
    }
    level() {
      return !this.on ? 0 : MUSIC_VOLUME * levelGain(this.musicLv) * (this.hushed ? 0.3 : 1);
    }
    settle() {
      if (this.gain && this.ac) {
        this.gain.gain.cancelScheduledValues(this.ac.currentTime);
        this.gain.gain.value = this.level();
      }
    }
    toggleMusic() {
      this.on = !this.on;
      this.settle();
      return this.on;
    }
    /** Lowers the music while the game is paused. */
    hush(hushed) {
      this.hushed = hushed;
      this.settle();
    }
    // The music steps back for a moment under the sounds that matter.
    duck(seconds = 0.22) {
      if (!this.gain || !this.ac || !this.on || this.hushed) return;
      const t = this.ac.currentTime;
      this.gain.gain.cancelScheduledValues(t);
      this.gain.gain.setValueAtTime(this.level() * 0.35, t);
      this.gain.gain.linearRampToValueAtTime(this.level(), t + seconds);
    }
    // The end of every layer: a quick rise, a fall to nothing, then out to the mix and to the hall.
    shape(node, l, t) {
      const ac = this.ac, env = ac.createGain();
      env.gain.setValueAtTime(1e-4, t);
      env.gain.exponentialRampToValueAtTime(Math.max(2e-4, l.vol), t + 4e-3);
      env.gain.exponentialRampToValueAtTime(1e-4, t + l.dur);
      node.connect(env);
      if (l.pan) {
        const p = ac.createStereoPanner();
        p.pan.value = l.pan;
        env.connect(p).connect(this.bus);
      } else env.connect(this.bus);
      if (l.hall && this.hall) {
        const send = ac.createGain();
        send.gain.value = l.hall;
        env.connect(send).connect(this.hall);
      }
    }
    /** A note that slides from one pitch to another; `wobble` makes it tremble (cycles a second). */
    tone(wave, from, to5, l, wobble = 0) {
      const ac = this.ac;
      if (!ac || ac.state !== "running" || !this.bus) return;
      const t = ac.currentTime + (l.at ?? 0), o = ac.createOscillator();
      from *= this.pitch;
      to5 *= this.pitch;
      l = { ...l, vol: l.vol * this.loud };
      o.type = wave;
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, to5), t + l.dur);
      if (wobble) {
        const lfo = ac.createOscillator(), depth = ac.createGain();
        lfo.frequency.value = wobble;
        depth.gain.value = from * 0.06;
        lfo.connect(depth).connect(o.frequency);
        lfo.start(t);
        lfo.stop(t + l.dur + 0.05);
      }
      this.shape(o, l, t);
      o.start(t);
      o.stop(t + l.dur + 0.05);
    }
    /** Noise through a filter that sweeps from one frequency to another: a hiss, a crack, a squelch. */
    hiss(kind, from, to5, l, q = 0.9) {
      const ac = this.ac;
      if (!ac || ac.state !== "running" || !this.bus || !this.noise) return;
      const t = ac.currentTime + (l.at ?? 0), src = ac.createBufferSource(), f = ac.createBiquadFilter();
      from *= this.pitch;
      to5 *= this.pitch;
      l = { ...l, vol: l.vol * this.loud };
      src.buffer = this.noise;
      src.loop = true;
      f.type = kind;
      f.Q.value = q;
      f.frequency.setValueAtTime(from, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(30, to5), t + l.dur);
      src.connect(f);
      this.shape(f, l, t);
      src.start(t, Math.random() * 0.8);
      src.stop(t + l.dur + 0.05);
    }
    // A bell: a note and two partials above it, each dying faster than the one below.
    bell(freq, at, vol) {
      this.tone("sine", freq, freq, { at, dur: 0.5, vol, hall: 0.5 });
      this.tone("sine", freq * 2.01, freq * 2.01, { at, dur: 0.28, vol: vol * 0.5, hall: 0.5 });
      this.tone("sine", freq * 3.02, freq * 3.02, { at, dur: 0.14, vol: vol * 0.3, hall: 0.4 });
    }
    // Something wet hitting something hard, a few times over.
    splatter(count, over2, vol) {
      for (let i = 0; i < count; i++) {
        const at = Math.random() * over2, f = 300 + Math.random() * 700;
        this.hiss("bandpass", f, f * 0.4, { at, dur: 0.05 + Math.random() * 0.06, vol: vol * (0.5 + Math.random() * 0.5), hall: 0.25 }, 2.5);
      }
    }
    play(name2) {
      const tuned = TUNED.has(name2);
      this.pitch = tuned ? 1 : 0.96 + Math.random() * 0.08;
      this.loud = tuned ? 1 : 0.88 + Math.random() * 0.24;
      this.make(name2);
      this.pitch = 1;
      this.loud = 1;
    }
    make(name2) {
      switch (name2) {
        case "jump":
          this.hiss("bandpass", 500, 1500, { dur: 0.12, vol: 0.42 }, 1.4);
          this.tone("sine", 200, 330, { dur: 0.09, vol: 0.18 });
          break;
        case "land":
          this.tone("sine", 110, 44, { dur: 0.13, vol: 0.4 });
          this.hiss("lowpass", 500, 160, { dur: 0.1, vol: 0.3, hall: 0.2 });
          break;
        case "swing":
          this.hiss("bandpass", 800, 3400, { dur: 0.11, vol: 0.95 }, 1.6);
          break;
        case "hit":
          this.duck();
          this.tone("sine", 175, 46, { dur: 0.17, vol: 0.7, hall: 0.15 });
          this.hiss("highpass", 2200, 1600, { dur: 0.045, vol: 0.42, hall: 0.3 });
          this.hiss("bandpass", 700, 220, { dur: 0.15, vol: 0.4, hall: 0.2 }, 1.8);
          this.splatter(2, 0.12, 0.22);
          break;
        case "hurt":
          this.duck(0.35);
          this.tone("sine", 150, 40, { dur: 0.22, vol: 0.65, hall: 0.2 });
          this.tone("sawtooth", 320, 80, { dur: 0.26, vol: 0.16, hall: 0.3 });
          this.hiss("bandpass", 600, 180, { dur: 0.18, vol: 0.4, hall: 0.25 }, 1.6);
          this.splatter(3, 0.2, 0.25);
          break;
        case "ember":
          this.duck(0.3);
          this.bell(1318.5, 0, 0.16);
          this.bell(1975.5, 0.07, 0.14);
          this.hiss("highpass", 6e3, 9e3, { dur: 0.2, vol: 0.05, hall: 0.6 });
          break;
        case "door":
          this.duck(0.9);
          this.hiss("lowpass", 90, 240, { dur: 1, vol: 0.5, hall: 0.5 });
          [293.7, 440, 587.3, 880].forEach((f, i) => this.bell(f, 0.15 + i * 0.11, 0.13));
          break;
        case "block":
          this.tone("triangle", 540, 300, { dur: 0.07, vol: 0.4, hall: 0.3 });
          this.hiss("highpass", 3e3, 2400, { dur: 0.04, vol: 0.34, hall: 0.35 });
          this.tone("sine", 120, 70, { dur: 0.09, vol: 0.4, hall: 0.1 });
          break;
        case "charge":
          this.duck(0.3);
          this.hiss("bandpass", 300, 2600, { dur: 0.36, vol: 0.5, hall: 0.35 }, 1.2);
          this.tone("sawtooth", 90, 280, { dur: 0.3, vol: 0.2, hall: 0.25 });
          this.tone("sine", 60, 150, { dur: 0.34, vol: 0.5, hall: 0.1 });
          this.bell(1318, 0.02, 0.06);
          break;
        case "empty":
          this.tone("square", 110, 78, { dur: 0.08, vol: 0.36, hall: 0.1 });
          break;
        case "daze":
          this.duck(0.5);
          this.tone("triangle", 880, 420, { dur: 0.55, vol: 0.2, hall: 0.5 }, 13);
          this.bell(1760, 0.05, 0.08);
          this.bell(2093, 0.18, 0.07);
          this.bell(1568, 0.31, 0.06);
          this.hiss("bandpass", 900, 300, { dur: 0.2, vol: 0.3, hall: 0.3 }, 1.5);
          break;
        case "finish":
          this.duck(1.4);
          this.hiss("highpass", 2600, 1400, { dur: 0.04, vol: 0.7, hall: 0.5 });
          this.tone("sine", 130, 26, { dur: 1.1, vol: 0.95, hall: 0.3 });
          this.tone("sawtooth", 90, 30, { dur: 0.7, vol: 0.22, hall: 0.4 });
          this.hiss("lowpass", 3200, 180, { dur: 0.75, vol: 0.55, hall: 0.5 });
          this.splatter(9, 0.7, 0.4);
          break;
        case "ko":
          this.duck(0.6);
          this.tone("sawtooth", 280, 36, { dur: 0.6, vol: 0.18, hall: 0.5 });
          this.tone("sine", 120, 30, { dur: 0.6, vol: 0.6, hall: 0.3 });
          this.hiss("lowpass", 1400, 150, { dur: 0.45, vol: 0.4, hall: 0.5 });
          break;
        case "thunder":
          this.duck(2.2);
          this.hiss("highpass", 2400, 500, { dur: 0.3, vol: 0.32, hall: 0.7 });
          this.hiss("lowpass", 1100, 70, { at: 0.02, dur: 2.8, vol: 0.75, hall: 0.7 });
          for (let i = 0; i < 5; i++) {
            const f = 180 + Math.random() * 240;
            this.hiss("lowpass", f, 55, { at: 0.3 + i * 0.38 + Math.random() * 0.2, dur: 0.9 + Math.random() * 0.7, vol: 0.5 - i * 0.07, hall: 0.7 });
          }
          this.tone("sine", 52, 28, { dur: 2.4, vol: 0.45, hall: 0.3 });
          break;
        case "bell":
          this.duck(1.6);
          this.tone("sine", 73.4, 73.4, { dur: 3.2, vol: 0.55, hall: 0.6 });
          this.tone("sine", 146.8 * 1.002, 146.8, { dur: 2.4, vol: 0.32, hall: 0.6 });
          this.tone("sine", 174.6, 174.6, { dur: 1.8, vol: 0.18, hall: 0.6 });
          this.tone("sine", 220.2, 220.2, { dur: 1.4, vol: 0.16, hall: 0.6 });
          this.tone("sine", 293.7 * 1.41, 293.7 * 1.41, { dur: 0.9, vol: 0.1, hall: 0.7 });
          this.hiss("bandpass", 2400, 1600, { dur: 0.05, vol: 0.3, hall: 0.6 }, 3);
          break;
        case "roar":
          this.duck(0.8);
          this.tone("sawtooth", 120, 62, { dur: 0.9, vol: 0.22, hall: 0.5 }, 9);
          this.tone("sawtooth", 181, 90, { dur: 0.8, vol: 0.12, hall: 0.5 }, 13);
          this.hiss("bandpass", 700, 260, { dur: 0.85, vol: 0.4, hall: 0.5 }, 1.2);
          this.tone("sine", 55, 38, { dur: 0.9, vol: 0.45, hall: 0.3 });
          break;
        case "breath":
          this.duck(0.7);
          this.hiss("bandpass", 1800, 500, { dur: 0.7, vol: 0.55, hall: 0.45 }, 0.8);
          this.hiss("lowpass", 900, 200, { dur: 0.75, vol: 0.45, hall: 0.4 });
          this.splatter(6, 0.6, 0.18);
          this.tone("sawtooth", 70, 48, { dur: 0.6, vol: 0.12, hall: 0.3 });
          break;
        case "slam":
          this.duck(0.8);
          this.tone("sine", 90, 28, { dur: 0.7, vol: 0.95, hall: 0.35 });
          this.hiss("lowpass", 2200, 120, { dur: 0.55, vol: 0.6, hall: 0.5 });
          this.hiss("highpass", 3e3, 1800, { dur: 0.05, vol: 0.4, hall: 0.4 });
          break;
        case "bones":
          for (let i = 0; i < 6; i++) {
            const at = i * 0.035 + Math.random() * 0.02, f = 700 + Math.random() * 900;
            this.tone("triangle", f, f * 0.7, { at, dur: 0.05, vol: 0.22, hall: 0.3 });
          }
          this.hiss("bandpass", 2600, 1200, { dur: 0.12, vol: 0.2, hall: 0.3 }, 2);
          break;
        case "flare":
          this.hiss("bandpass", 400, 2400, { dur: 0.45, vol: 0.4, hall: 0.3 }, 1);
          this.tone("sawtooth", 160, 420, { dur: 0.45, vol: 0.12, hall: 0.3 });
          this.splatter(4, 0.4, 0.12);
          break;
        case "growl":
          this.tone("sawtooth", 70, 58, { dur: 0.6, vol: 0.2, hall: 0.2 }, 22);
          this.hiss("lowpass", 500, 200, { dur: 0.55, vol: 0.22, hall: 0.2 });
          break;
        case "bark":
          this.tone("square", 330, 160, { dur: 0.12, vol: 0.36, hall: 0.25 });
          this.hiss("bandpass", 900, 400, { dur: 0.12, vol: 0.7, hall: 0.25 }, 2);
          break;
        case "shriek":
          this.duck(0.5);
          this.tone("triangle", 700, 1500, { dur: 0.25, vol: 0.18, hall: 0.6 }, 16);
          this.tone("sawtooth", 1500, 520, { at: 0.2, dur: 0.5, vol: 0.12, hall: 0.6 }, 11);
          this.hiss("highpass", 3e3, 5200, { dur: 0.6, vol: 0.12, hall: 0.6 });
          break;
        case "crash":
          this.duck(1);
          this.hiss("highpass", 2600, 900, { dur: 0.12, vol: 0.55, hall: 0.6 });
          this.tone("sine", 70, 30, { dur: 0.9, vol: 0.8, hall: 0.4 });
          this.hiss("lowpass", 1800, 160, { dur: 1.1, vol: 0.55, hall: 0.6 });
          for (let i = 0; i < 9; i++) {
            const at = 0.08 + Math.random() * 0.8, f = 300 + Math.random() * 900;
            this.tone("triangle", f, f * 0.5, { at, dur: 0.06, vol: 0.18, hall: 0.4 });
          }
          break;
        case "reaper":
          this.hiss("lowpass", 900, 120, { dur: 0.9, vol: 0.5, hall: 0.6 }, 0.6);
          this.tone("sawtooth", 110, 52, { dur: 1.4, vol: 0.3, hall: 0.8 });
          this.tone("triangle", 330, 156, { dur: 1.2, vol: 0.2, hall: 0.8, at: 0.15 });
          break;
        case "grab":
          this.hiss("lowpass", 700, 200, { dur: 0.25, vol: 0.4, hall: 0.3 }, 0.5);
          this.tone("square", 220, 90, { dur: 0.08, vol: 0.25, hall: 0.2 });
          this.tone("square", 180, 70, { dur: 0.08, vol: 0.2, hall: 0.2, at: 0.07 });
          break;
        case "caw":
          this.tone("sawtooth", 1150, 620, { dur: 0.16, vol: 0.22, hall: 0.3 });
          this.hiss("bandpass", 1800, 900, { dur: 0.16, vol: 0.25, hall: 0.3 }, 0.5);
          this.tone("sawtooth", 1050, 560, { dur: 0.18, vol: 0.2, hall: 0.3, at: 0.2 });
          break;
        case "grave":
          this.tone("sawtooth", 70, 38, { dur: 0.6, vol: 0.35, hall: 0.5 });
          this.hiss("lowpass", 500, 160, { dur: 0.55, vol: 0.45, hall: 0.4 }, 0.6);
          this.splatter(5, 0.3, 0.18);
          break;
        case "step":
          this.tone("sine", 120, 62, { dur: 0.05, vol: 0.16, hall: 0.12 });
          this.hiss("lowpass", 1400, 400, { dur: 0.04, vol: 0.16, hall: 0.12 });
          break;
        case "grass":
          this.hiss("highpass", 2600, 1700, { dur: 0.07, vol: 0.14 });
          this.hiss("bandpass", 700, 400, { dur: 0.05, vol: 0.1 }, 1.2);
          break;
        case "rung":
          this.tone("triangle", 330, 270, { dur: 0.05, vol: 0.2, hall: 0.2 });
          this.hiss("bandpass", 1800, 1200, { dur: 0.02, vol: 0.12 }, 3);
          break;
        case "blaze":
          this.duck(0.4);
          this.hiss("bandpass", 220, 1900, { dur: 0.6, vol: 0.95, hall: 0.4 }, 0.9);
          this.tone("sawtooth", 70, 150, { dur: 0.55, vol: 0.32, hall: 0.3 });
          this.hiss("lowpass", 700, 180, { dur: 0.5, vol: 0.6, hall: 0.3 });
          this.splatter(7, 0.5, 0.22);
          break;
        case "kindle":
          this.hiss("bandpass", 300, 1500, { dur: 0.45, vol: 0.5, hall: 0.35 }, 0.9);
          this.tone("sawtooth", 90, 170, { dur: 0.35, vol: 0.14, hall: 0.3 });
          this.splatter(4, 0.4, 0.12);
          break;
        case "wade":
          this.hiss("bandpass", 900, 330, { dur: 0.2, vol: 0.32, hall: 0.25 }, 1.1);
          this.hiss("bandpass", 1600, 700, { at: 0.07, dur: 0.12, vol: 0.13, hall: 0.2 }, 1.6);
          this.tone("sine", 240, 110, { at: 0.02, dur: 0.08, vol: 0.13 });
          break;
        case "drip": {
          const f = 1300 + Math.random() * 1500, pan = (Math.random() - 0.5) * 1.4;
          this.tone("sine", f, f * 0.55, { dur: 0.07, vol: 0.14, hall: 1.2, pan });
          if (Math.random() < 0.4) this.tone("sine", f * 1.2, f * 0.7, { at: 0.11, dur: 0.05, vol: 0.06, hall: 1.2, pan });
          break;
        }
        case "gurgle":
          this.tone("sawtooth", 96, 60, { dur: 0.75, vol: 0.1, hall: 0.4 }, 9);
          this.hiss("bandpass", 380, 210, { dur: 0.65, vol: 0.18, hall: 0.3 }, 3);
          for (let i = 0; i < 4; i++) this.tone("sine", 230 + i * 45, 520 + i * 70, { at: 0.12 + i * 0.13, dur: 0.05, vol: 0.06 });
          break;
        case "bubble":
          this.tone("sine", 260, 640, { dur: 0.06, vol: 0.07, hall: 0.05 });
          this.tone("sine", 330, 780, { at: 0.08, dur: 0.05, vol: 0.05, hall: 0.05 });
          break;
        case "splash":
          this.hiss("bandpass", 2400, 700, { dur: 0.32, vol: 0.4, hall: 0.4 }, 0.9);
          this.tone("sine", 420, 120, { dur: 0.12, vol: 0.25, hall: 0.3 });
          this.splatter(4, 0.25, 0.14);
          break;
        case "win":
          this.duck(1.2);
          [587.3, 740, 880, 1174.7].forEach((f, i) => {
            this.bell(f, i * 0.12, 0.16);
            this.tone("triangle", f / 2, f / 2, { at: i * 0.12, dur: 0.3, vol: 0.1, hall: 0.5 });
          });
          this.bell(1480, 0.5, 0.14);
          break;
      }
    }
  };

  // src/campaign.ts
  function afterWin(index, count) {
    return index + 1 < count ? index + 1 : "end";
  }
  function wonWords(index, count, boss = false, slain = "DEMON SLAIN") {
    const title = boss ? slain : "ROOM CLEARED";
    if (index + 1 < count) return { title, lines: ["PRESS JUMP FOR THE NEXT ROOM"] };
    return { title, lines: ["PRESS JUMP TO GO ON"] };
  }
  function openingWords(title, kind = "") {
    if (kind === "fires") return [title, "LIGHT EVERY FIRE", "THEN REACH THE DOOR"];
    if (kind === "beast") return [title, "SLAY THE BEAST", "GUARD AGAINST ITS FIRE BALLS", "FLEE ITS PILLARS OF FIRE"];
    if (kind === "fall") return [title, "THE TOWER FALLS", "RUN DOWN TO THE DOOR"];
    if (kind === "boss") return [title, "SLAY THE DEMON", "ITS SKELETONS CARRY EMBERS", "ONLY A FLAMING CHARGE ENDS IT"];
    return [title, "COLLECT THE EMBERS", "THEN REACH THE DOOR"];
  }
  function firstLevel(search, count) {
    const asked = Number(new URLSearchParams(search).get("level"));
    return Number.isInteger(asked) && asked >= 1 && asked <= count ? asked - 1 : null;
  }
  var CREDITS = [
    { text: "THE UNEXTINGUISHED", big: true, head: true },
    { text: "" },
    { text: "A GAME BY" },
    { text: "WARNOTTE RENAUD", head: true },
    { text: "" },
    { text: "" },
    { text: "PICTURES", head: true },
    { text: "GOTHICVANIA CHURCH" },
    { text: "GOTHICVANIA CEMETERY" },
    { text: "THE GOTHICVANIA PATREON COLLECTION" },
    { text: "BY LUIS ZUNO - ANSIMUZ" },
    { text: "" },
    { text: "EFFECTS", head: true },
    { text: "PIXELFX BY PATCH" },
    { text: "" },
    { text: "MUSIC", head: true },
    { text: "PLAYED ON SOUND CHIPS OF OLD" },
    { text: "TWO SIDS OF THE COMMODORE 64 - RESID" },
    { text: "THE NES - THE SNES - FM - THE AY-3-8910" },
    { text: "THROUGH THE DSP CORE OF NOOBSYNTH" },
    { text: "THE DIES IRAE - A CHANT OF THE 13TH CENTURY" },
    { text: "" },
    { text: "SOUNDS", head: true },
    { text: "MADE ON THE SPOT - NO SAMPLES" },
    { text: "" },
    { text: "" },
    { text: "THANK YOU FOR PLAYING", head: true }
  ];
  var TITLE_TUNE = "overture";
  var CREDITS_SPEED = 24;
  var CREDITS_STEP = 18;
  function creditsLength(view = 360) {
    return (view + CREDITS.length * CREDITS_STEP - view / 2) / CREDITS_SPEED;
  }
  var REACHED_KEY = "unextinguished.reached";
  function reachedFrom(kept, count) {
    const n = Number(kept);
    return kept !== null && Number.isInteger(n) && n > 0 && n < count ? n : 0;
  }
  function startWords(reached, title) {
    return reached > 0 ? [`CONTINUE  ${title}`, "NEW GAME"] : null;
  }
  function testMode(search) {
    return new URLSearchParams(search).has("test");
  }
  function clockText(seconds) {
    const s = Math.floor(seconds);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  var FIRST_PAGE = 16;
  var PAGE = 5;
  function titlePage(t, count) {
    const round = FIRST_PAGE + PAGE * (count - 1), u = t % round;
    return u < FIRST_PAGE ? 0 : 1 + Math.floor((u - FIRST_PAGE) / PAGE);
  }
  function boardWords(r) {
    if (r.cheated) return "NO RECORD WITH THE CHEAT";
    if (r.easy) return "NO RECORD IN EASY MODE";
    if (r.place === 0) return "NEW RECORD!";
    if (r.place !== null) return `NUMBER ${r.place + 1} ON THE BOARD`;
    return r.best !== null ? `BEST ${clockText(r.best)}` : "";
  }
  var NO_RUN = Object.freeze({ time: 0, slain: 0, spilt: 0, falls: 0 });
  function addRun(run2, w) {
    return { time: run2.time + w.clock, slain: run2.slain + w.slain, spilt: run2.spilt + w.spilt, falls: run2.falls + (w.state === "lost" ? 1 : 0) };
  }
  var BLOOD_PER_LITRE = 100;
  function endWords(run2, record, blood = true) {
    const falls = run2.falls === 0 ? "NEVER KNOCKED OUT" : run2.falls === 1 ? "KNOCKED OUT ONCE" : `KNOCKED OUT ${run2.falls} TIMES`;
    const best = !record ? "" : record.isNew ? "   NEW RECORD!" : `   BEST ${clockText(record.best)}`;
    const spilt = blood ? [`BLOOD SPILT ${(run2.spilt / BLOOD_PER_LITRE).toFixed(1)} L`] : [];
    return [`TIME ${clockText(run2.time)}${best}`, `FOES SNUFFED OUT ${run2.slain}`, ...spilt, falls];
  }
  function titleLevel(levels) {
    const omen = levels.findIndex((l) => l.settings.omen);
    return omen >= 0 ? omen : Math.max(0, levels.findIndex((l) => l.settings.sky));
  }
  var CLIMB = 60;
  var SWAY = 37;
  function panAim(t, width, height) {
    const y = height / 2 + height / 2 * Math.cos(2 * Math.PI * t / CLIMB);
    const x = width / 2 + width / 2 * Math.sin(2 * Math.PI * t / SWAY);
    return [x, y];
  }

  // src/initials.ts
  var LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-! ";
  var NAME_LENGTH = 7;
  var BLANK = LETTERS.length - 1;
  var Initials = class {
    letters;
    changed = false;
    // a letter has been turned, typed or rubbed out
    typed = false;
    // a letter has been typed: the keyboard writes a new name
    /** The letter under the cursor. */
    at = 0;
    done = false;
    /** `last`: the name given the last time, offered again. */
    constructor(last) {
      const start = last.trim() ? last.toUpperCase() : "A";
      this.letters = Array.from({ length: NAME_LENGTH }, (_, i) => {
        const k = start[i] === void 0 ? -1 : LETTERS.indexOf(start[i]);
        return k < 0 ? BLANK : k;
      });
    }
    /** The name as it stands, blanks and all: what is shown while it is given. */
    get shown() {
      return this.letters.map((i) => LETTERS[i]).join("");
    }
    /** The name as it is written down: without its blanks at the end, never empty. */
    get text() {
      return this.shown.trimEnd() || "???";
    }
    up() {
      this.turn(1);
    }
    down() {
      this.turn(LETTERS.length - 1);
    }
    turn(by) {
      if (this.done) return;
      this.letters[this.at] = (this.letters[this.at] + by) % LETTERS.length;
      this.changed = true;
    }
    /** The letter under the cursor is the right one: on to the next, or done after the last. */
    confirm() {
      if (this.done) return;
      if (this.at < NAME_LENGTH - 1) this.at++;
      else this.done = true;
    }
    /** The name is complete. Untouched, it is the one offered; changed, it ends with the letter under the cursor. */
    finish() {
      if (this.done) return;
      if (this.changed) for (let i = this.at + 1; i < NAME_LENGTH; i++) this.letters[i] = BLANK;
      this.done = true;
    }
    back() {
      if (!this.done && this.at > 0) this.at--;
    }
    /** Rubs out the letter before the cursor, and moves back onto it. */
    rubOut() {
      if (this.done) return;
      if (this.at > 0) this.at--;
      this.letters[this.at] = BLANK;
      this.changed = true;
    }
    /** A key typed: a letter the font knows is put under the cursor, and the cursor moves on. */
    type(key) {
      const i = LETTERS.indexOf(key.toUpperCase());
      if (this.done || key.length !== 1 || i < 0 || i === BLANK) return false;
      if (!this.typed) for (let k = this.at; k < NAME_LENGTH; k++) this.letters[k] = BLANK;
      this.typed = true;
      this.changed = true;
      this.letters[this.at] = i;
      if (this.at < NAME_LENGTH - 1) this.at++;
      else this.done = true;
      return true;
    }
  };
  function feedName(name2, typed, pad) {
    for (const k of typed) {
      if (k === "Enter") name2.finish();
      else if (k === "Backspace") name2.rubOut();
      else if (k === "ArrowUp") name2.up();
      else if (k === "ArrowDown") name2.down();
      else if (k === "ArrowLeft") name2.back();
      else if (k === "ArrowRight" || k === " ") name2.confirm();
      else name2.type(k);
    }
    if (pad.up) name2.up();
    if (pad.down) name2.down();
    if (pad.left || pad.back) name2.back();
    if (pad.right || pad.confirm) name2.confirm();
    if (pad.finish) name2.finish();
  }

  // src/pause.ts
  var PAUSE_LINES = ["GO ON", "OPTIONS", "TO THE TITLE"];
  var CHOICES = ["resume", "options", "title"];
  var PauseMenu = class {
    line = 0;
    up() {
      this.line = Math.max(0, this.line - 1);
    }
    down() {
      this.line = Math.min(PAUSE_LINES.length - 1, this.line + 1);
    }
  };
  var UP2 = ["ArrowUp", "z", "Z", "w", "W"];
  var DOWN2 = ["ArrowDown", "s", "S"];
  var CONFIRM2 = ["Enter", " ", "k", "K"];
  var BACK2 = ["Escape", "Backspace"];
  function feedPause(menu, typed, pad) {
    for (const k of typed) {
      if (UP2.includes(k)) menu.up();
      else if (DOWN2.includes(k)) menu.down();
      else if (CONFIRM2.includes(k)) return CHOICES[menu.line];
      else if (BACK2.includes(k)) return "resume";
    }
    if (pad.up) menu.up();
    if (pad.down) menu.down();
    if (pad.confirm) return CHOICES[menu.line];
    if (pad.back) return "resume";
    return null;
  }

  // src/sim/grid.ts
  var TILE = 16;
  var AIR = 0;
  var STONE = 1;
  var LADDER = 2;
  var PLATFORM = 3;
  var Grid = class {
    constructor(cols, rows, cells) {
      this.cols = cols;
      this.rows = rows;
      this.cells = cells;
      if (cells.length !== cols * rows) throw new Error(`grid of ${cols} x ${rows} given ${cells.length} cells`);
      this.ladders = this.findLadders();
    }
    cols;
    rows;
    cells;
    ladders;
    /** The top of the hills, for each pixel across (NaN where there is none), or null in a level without hills (src/sim/terrain.ts). */
    terrain = null;
    inside(c, r) {
      return c >= 0 && c < this.cols && r >= 0 && r < this.rows;
    }
    /** Stone. Everything outside the grid is stone too. */
    solidAt(c, r) {
      return !this.inside(c, r) || this.cells[r * this.cols + c] === STONE;
    }
    ladderAt(c, r) {
      return this.inside(c, r) && this.cells[r * this.cols + c] === LADDER;
    }
    /** A platform: it holds only what comes down onto it from above. */
    platformAt(c, r) {
      return this.inside(c, r) && this.cells[r * this.cols + c] === PLATFORM;
    }
    /** A ladder cell with no ladder above it: one can stand on it. */
    ladderTopAt(c, r) {
      return this.ladderAt(c, r) && !this.ladderAt(c, r - 1);
    }
    /** The top of the hill at this x, in pixels, or null where there is no hill. */
    groundAt(x) {
      if (!this.terrain) return null;
      const i = Math.floor(x);
      if (i < 0 || i >= this.terrain.length) return null;
      const y = this.terrain[i];
      return Number.isNaN(y) ? null : y;
    }
    /**
     * The ground under a walker at x whose feet are at y: the top of a hill there if it is near those feet,
     * otherwise a floor of the grid level with them; null over a gap.
     */
    groundUnder(x, y) {
      const hill = this.groundAt(x);
      if (hill !== null && Math.abs(hill - y) <= 20) return hill;
      const row = Math.round(y / TILE);
      return this.floorAt(Math.floor(x / TILE), row) ? row * TILE : null;
    }
    /**
     * Whether a walker can go on foot from x0 (its feet at y0) to x1 (feet at y1): ground all the way, no
     * gap, no step too high or too deep, no wall. A hill joins its top to the ground at its foot.
     */
    walkable(x0, y0, x1, y1) {
      const dir = x1 >= x0 ? 1 : -1;
      let y = y0;
      for (let x = x0; (x1 - x) * dir > 0; x += dir * 4) {
        const g2 = this.groundUnder(x, y);
        if (g2 === null || Math.abs(g2 - y) > 8) return false;
        if (this.groundAt(x) === null && this.solidAt(Math.floor(x / TILE), Math.round(g2 / TILE) - 1)) return false;
        y = g2;
      }
      return Math.abs(y - y1) <= 12;
    }
    /** Something to stand on at this cell: stone, a platform, or the top of a ladder. */
    floorAt(c, r) {
      return this.solidAt(c, r) || this.platformAt(c, r) || this.ladderTopAt(c, r);
    }
    // Vertical runs of ladder cells; neighbouring columns of the same height make one ladder.
    findLadders() {
      const found = [];
      const seen = /* @__PURE__ */ new Set();
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (!this.ladderTopAt(c, r) || seen.has(r * this.cols + c)) continue;
          const bottom = (col) => {
            let b = r;
            while (this.ladderAt(col, b + 1)) b++;
            return b;
          };
          const rowBottom = bottom(c);
          let cols = 1;
          while (this.ladderTopAt(c + cols, r) && bottom(c + cols) === rowBottom) cols++;
          for (let k = 0; k < cols; k++) seen.add(r * this.cols + c + k);
          found.push({ col: c, cols, rowTop: r, rowBottom, x: (c + cols / 2) * TILE });
        }
      }
      return found;
    }
  };

  // src/sim/actor.ts
  var ACTOR_W = 14;
  var ACTOR_H = 40;
  var SIZE = { skeleton: [16, 44], demon: [48, 92], skull: [18, 18], hound: [30, 18], ghost: [20, 40], crow: [14, 10], hand: [12, 22], reaper: [30, 62], beast: [30, 60] };
  var MAX_HP = 6;
  function makeActor(kind, centreX2, feetY2) {
    const [w, h] = SIZE[kind] ?? [ACTOR_W, ACTOR_H];
    return {
      kind,
      x: centreX2 - w / 2,
      y: feetY2 - h,
      w,
      h,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      climbing: false,
      blocked: false,
      lastFloor: Math.round(feetY2 / TILE),
      spawnX: centreX2,
      spawnY: feetY2,
      animT: 0,
      attackT: 0,
      attackKind: "punch",
      attackAir: false,
      attackHit: false,
      sinceAttack: 9,
      invul: 0,
      hurtT: 0,
      hp: MAX_HP,
      coyote: 0,
      buffer: 0,
      stun: 0,
      ko: 0,
      windup: 0,
      strike: 0,
      recover: 0,
      struck: false,
      cool: 0,
      airDir: 0,
      climbDir: 1,
      dead: 0,
      strikeBuffer: 0,
      guard: false,
      guardT: 0,
      guardCool: 0,
      chain: 0,
      charge: 0,
      motion: 0,
      motionT: 0,
      motionDir: 1,
      dazed: 0,
      gore: 0,
      bleed: 0,
      bleedDir: 1,
      bleedTick: 0,
      rise: 0,
      look: 0,
      mode: "",
      modeT: 0
    };
  }
  var centreX = (a) => a.x + a.w / 2;
  var feetY = (a) => a.y + a.h;

  // src/sim/beast.ts
  var BEAST = {
    hp: 24,
    wake: 300,
    // px: a hero this near wakes it
    rest: 1,
    restEnraged: 0.6,
    // seconds between two attacks
    breath: 0.75,
    throwAt: 0.5,
    // seconds: it rears and draws breath; the fire leaves at this moment of it
    recover: 0.8,
    // seconds after a throw, open to blows
    ball: { speed: 170, life: 4, w: 14, h: 10, fan: 0.22, hurt: 1 },
    // fan: radians between the balls of a three
    claw: { near: 46, windup: 0.4, strike: 0.15, reach: 40, recover: 0.55, hurt: 1 },
    flare: { windup: 0.45, reach: 58, recover: 0.6, hurt: 1 },
    // its fire bursting out all round it
    burn: 0.5,
    // seconds to sink into its fire
    pillar: { warn: 0.75, rise: 0.6, half: 14, high: 150, every: 0.55, count: 3, countEnraged: 4, hurt: 1 },
    reform: 0.6,
    dying: 1.6,
    enraged: 0.5,
    // of its health: past this, its fury
    untouchable: ["wait", "burn", "pillars", "dying", "gone"]
  };
  function makeBeastFire() {
    return { balls: [], pillars: [] };
  }
  function to(e, mode) {
    e.mode = mode;
    e.modeT = 0;
    e.struck = false;
  }
  var enraged = (e) => e.hp <= BEAST.hp * BEAST.enraged;
  function beastThere(e) {
    return !BEAST.untouchable.includes(e.mode) && (e.mode !== "reform" || e.modeT > BEAST.reform * 0.4);
  }
  function beastGuards(e) {
    return e.mode === "rest" || e.mode === "claw" && e.modeT < BEAST.claw.windup + BEAST.claw.strike || e.mode === "flare" && e.modeT < BEAST.flare.windup;
  }
  function strikeBeast(e, damage) {
    e.hp = Math.max(0, e.hp - damage);
    e.invul = 0.12;
    if (e.hp > 0) return false;
    to(e, "dying");
    return true;
  }
  function stepBeast(e, a, fire, dt) {
    e.modeT += dt;
    e.invul = Math.max(0, e.invul - dt);
    e.vx = 0;
    e.vy = 0;
    e.y = e.spawnY - e.h;
    const hero2 = a.hero, dx = centreX(hero2) - centreX(e), floor = feetY(e);
    stepFire(e, a, fire, dt);
    const face = () => {
      if (Math.abs(dx) > 4) e.facing = dx > 0 ? 1 : -1;
    };
    switch (e.mode) {
      case "wait":
        if (a.playing && Math.abs(dx) < BEAST.wake && Math.abs(feetY(hero2) - floor) < 220) {
          face();
          to(e, "rest");
          a.emit({ type: "sound", name: "roar" });
          a.shake(0.4);
        }
        return;
      case "rest":
        face();
        if (!a.playing || e.modeT < (enraged(e) ? BEAST.restEnraged : BEAST.rest)) return;
        if (Math.abs(dx) < BEAST.claw.near && Math.abs(feetY(hero2) - floor) < 30) {
          if (e.chain >= 2) {
            e.chain = 0;
            to(e, "flare");
          } else {
            e.chain++;
            to(e, "claw");
          }
          return;
        }
        e.chain = 0;
        {
          const plan = enraged(e) ? ["breath", "burn"] : ["breath", "breath", "burn"];
          to(e, plan[e.look++ % plan.length]);
        }
        return;
      case "breath":
        if (!e.struck && e.modeT >= BEAST.throwAt) {
          e.struck = true;
          const mx = centreX(e) + e.facing * 20, my = e.y + 22;
          const aim = Math.atan2(hero2.y + hero2.h / 2 - my, centreX(hero2) - mx);
          const angles = enraged(e) ? [aim - BEAST.ball.fan, aim, aim + BEAST.ball.fan] : [aim];
          for (const r of angles) fire.balls.push({ x: mx, y: my, vx: Math.cos(r) * BEAST.ball.speed, vy: Math.sin(r) * BEAST.ball.speed, life: BEAST.ball.life, gone: false });
          a.emit({ type: "sound", name: "breath" });
        }
        if (e.modeT >= BEAST.breath) to(e, "recover");
        return;
      case "recover":
        if (e.modeT >= BEAST.recover) to(e, "rest");
        return;
      case "claw": {
        const c = BEAST.claw;
        if (!e.struck && e.modeT >= c.windup) {
          e.struck = true;
          const left = e.facing > 0 ? e.x : e.x - c.reach, right = e.facing > 0 ? e.x + e.w + c.reach : e.x + e.w;
          const box = { x: left, y: e.y + 10, w: right - left, h: e.h - 20 };
          if (hero2.x < box.x + box.w && hero2.x + hero2.w > box.x && hero2.y < box.y + box.h && hero2.y + hero2.h > box.y) a.hurt(Math.abs(dx) < 2 ? e.facing : dx > 0 ? 1 : -1, c.hurt, false);
          a.emit({ type: "sound", name: "swing" });
        }
        if (e.modeT >= c.windup + c.strike + c.recover) to(e, "rest");
        return;
      }
      case "flare": {
        const f = BEAST.flare;
        if (!e.struck && e.modeT >= f.windup) {
          e.struck = true;
          a.emit({ type: "sound", name: "blaze" });
          a.shake(0.3);
          if (Math.abs(dx) < f.reach && feetY(hero2) > e.y && hero2.y < floor) a.hurt(Math.abs(dx) < 2 ? e.facing : dx > 0 ? 1 : -1, f.hurt, true);
        }
        if (e.modeT >= f.windup + f.recover) to(e, "rest");
        return;
      }
      case "burn":
        if (e.modeT >= BEAST.burn) {
          to(e, "pillars");
          e.chain = enraged(e) ? BEAST.pillar.countEnraged : BEAST.pillar.count;
          e.motionT = 0;
          a.emit({ type: "sound", name: "flare" });
        }
        return;
      case "pillars": {
        const p = BEAST.pillar;
        e.motionT -= dt;
        if (e.chain > 0 && e.motionT <= 0) {
          fire.pillars.push({ x: centreX(hero2), y: floor, t: 0, rose: false, hit: false });
          e.chain--;
          e.motionT = p.every;
        }
        if (e.chain <= 0 && fire.pillars.length === 0) {
          const last = e.cool, inside = Math.max(TILE * 2 + e.w, Math.min(a.width - TILE * 2 - e.w, last));
          e.x = inside - e.w / 2;
          to(e, "reform");
        }
        if (fire.pillars.length) e.cool = fire.pillars[fire.pillars.length - 1].x;
        return;
      }
      case "reform":
        face();
        if (e.modeT >= BEAST.reform) to(e, "rest");
        return;
      case "dying":
        fire.balls.length = 0;
        fire.pillars.length = 0;
        if (e.modeT >= BEAST.dying) to(e, "gone");
        return;
    }
  }
  function stepFire(e, a, fire, dt) {
    const hero2 = a.hero, b = BEAST.ball, p = BEAST.pillar;
    for (const ball of fire.balls) {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.life -= dt;
      if (ball.life <= 0 || a.grid.solidAt(Math.floor(ball.x / TILE), Math.floor(ball.y / TILE))) {
        ball.gone = true;
        continue;
      }
      const touch2 = hero2.x < ball.x + b.w / 2 && hero2.x + hero2.w > ball.x - b.w / 2 && hero2.y < ball.y + b.h / 2 && hero2.y + hero2.h > ball.y - b.h / 2;
      if (touch2 && a.playing && a.hurt(ball.vx >= 0 ? 1 : -1, b.hurt, false)) ball.gone = true;
    }
    fire.balls = fire.balls.filter((ball) => !ball.gone);
    for (const pillar of fire.pillars) {
      pillar.t += dt;
      if (pillar.t < p.warn) continue;
      if (!pillar.rose) {
        pillar.rose = true;
        a.emit({ type: "sound", name: "blaze" });
        a.shake(0.15);
      }
      const feet = feetY(hero2), under = Math.abs(centreX(hero2) - pillar.x) < p.half && feet > pillar.y - p.high && feet <= pillar.y + 4;
      if (!pillar.hit && under && a.playing && a.hurt(centreX(hero2) >= pillar.x ? 1 : -1, p.hurt, true)) pillar.hit = true;
    }
    fire.pillars = fire.pillars.filter((pillar) => pillar.t < p.warn + p.rise);
    void e;
  }

  // src/hints.ts
  var RIGHT_HAND = { X: "J", C: "L", V: "I" };
  var wordsOf = (hint, device) => device === "letters" ? hint.keys.split(" ").map((word) => word.replace(/^([XCV])(:?)$/, (_, key, colon) => RIGHT_HAND[key] + colon)).join(" ") : hint[device];
  var HINTS = {
    held: { keys: "X X X: STRIKE TO BREAK FREE", pad: "X X X: STRIKE TO BREAK FREE", touch: "STRIKE AND STRIKE TO BREAK FREE" },
    pillar: { keys: "A GLOW ON THE STONE: FIRE RISES THERE", pad: "A GLOW ON THE STONE: FIRE RISES THERE", touch: "A GLOW ON THE STONE: FIRE RISES THERE" },
    guard: { keys: "HOLD C TO GUARD", pad: "HOLD LB TO GUARD", touch: "HOLD GUARD" },
    dazed: { keys: "IT IS DAZED: X X - THE KICK ENDS IT", pad: "IT IS DAZED: X X - THE KICK ENDS IT", touch: "IT IS DAZED: STRIKE TWICE - THE KICK ENDS IT" },
    parry: { keys: "IT PARRIES: STRIKE WHILE IT DRAWS BREATH", pad: "IT PARRIES: STRIKE WHILE IT DRAWS BREATH", touch: "IT PARRIES: STRIKE WHILE IT DRAWS BREATH" },
    door: { keys: "THE DOOR OPENS WITH EVERY EMBER", pad: "THE DOOR OPENS WITH EVERY EMBER", touch: "THE DOOR OPENS WITH EVERY EMBER" },
    charge: { keys: "V: FLAMING CHARGE - IT COSTS AN EMBER", pad: "Y: FLAMING CHARGE - IT COSTS AN EMBER", touch: "CHARGE: A FLAMING RUSH - IT COSTS AN EMBER" },
    water: { keys: "UNDER THE WATER: SPACE TO COME UP", pad: "UNDER THE WATER: A TO COME UP", touch: "UNDER THE WATER: JUMP TO COME UP" },
    ladder: { keys: "UP: CLIMB THE LADDER", pad: "UP: CLIMB THE LADDER", touch: "UP: CLIMB THE LADDER" }
  };
  function hintFor(w, seen, played) {
    const device = played === true ? "pad" : played === false ? "keys" : played;
    if (w.state !== "play") return null;
    const h = w.hero, hx = centreX(h), hf = feetY(h);
    const near = (x, y, across, high = 40) => Math.abs(x - hx) < across && Math.abs(y - hf) < high;
    const now = {
      held: () => !!w.heldBy,
      pillar: () => w.beastFire.pillars.some((p) => p.t < BEAST.pillar.warn),
      guard: () => w.foes.some((f) => f.kind === "shade" && f.windup > 0 && near(centreX(f), feetY(f), 90)),
      dazed: () => w.foes.some((f) => f.kind === "shade" && f.dazed > 0 && near(centreX(f), feetY(f), 120)),
      parry: () => {
        const b = w.beast;
        return !!b && b.mode === "rest" && h.attackT > 0 && near(centreX(b), feetY(b), 70);
      },
      door: () => !!w.door && !w.doorOpen && h.x < w.door.x + w.door.w && h.x + h.w > w.door.x && h.y < w.door.y + w.door.h && h.y + h.h > w.door.y,
      charge: () => (w.carried > w.embers.length || !!(w.boss || w.beast) && w.carried > 0) && w.foes.some((f) => f.dead <= 0 && f.ko <= 0 && f.kind !== "hand" && f.kind !== "crow" && near(centreX(f), feetY(f), 170)),
      water: () => w.level.settings.water > 0 && h.y > w.level.settings.water + 2,
      ladder: () => h.onGround && !h.climbing && w.grid.ladderAt(Math.floor(hx / TILE), h.lastFloor - 1)
    };
    for (const key of Object.keys(HINTS)) {
      if (seen.has(key) || !now[key]()) continue;
      return { key, text: wordsOf(HINTS[key], device) };
    }
    return null;
  }

  // src/render/camera.ts
  var VIEW_W = 640;
  var VIEW_H = 360;
  var EASE = 7;
  var Camera = class {
    constructor(levelW, levelH) {
      this.levelW = levelW;
      this.levelH = levelH;
    }
    levelW;
    levelH;
    x = 0;
    y = 0;
    fx = 0;
    fy = 0;
    // The corner that centres the view on a target, held inside the level (a level smaller than the view is centred).
    goal(target, view, size) {
      const max = size - view;
      return max < 0 ? max / 2 : Math.max(0, Math.min(max, target - view / 2));
    }
    /** Jumps straight to the target. */
    follow(targetX, targetY) {
      this.fx = this.goal(targetX, VIEW_W, this.levelW);
      this.fy = this.goal(targetY, VIEW_H, this.levelH);
      this.x = Math.round(this.fx);
      this.y = Math.round(this.fy);
    }
    /** Glides towards the target. */
    ease(targetX, targetY, dt) {
      const k = 1 - Math.exp(-dt * EASE);
      const gx = this.goal(targetX, VIEW_W, this.levelW), gy = this.goal(targetY, VIEW_H, this.levelH);
      this.fx = Math.abs(gx - this.fx) < 0.5 ? gx : this.fx + (gx - this.fx) * k;
      this.fy = Math.abs(gy - this.fy) < 0.5 ? gy : this.fy + (gy - this.fy) * k;
      this.x = Math.round(this.fx);
      this.y = Math.round(this.fy);
    }
  };

  // src/records.ts
  var PLACES = 5;
  var KEY2 = "unextinguished.board";
  var OLD_KEY = "unextinguished.best";
  function browserStore() {
    return {
      get: (key) => {
        try {
          return globalThis.localStorage?.getItem(key) ?? null;
        } catch {
          return null;
        }
      },
      set: (key, value) => {
        try {
          globalThis.localStorage?.setItem(key, value);
        } catch {
        }
      }
    };
  }
  function apart(store, prefix = "trial.") {
    return { get: (key) => store.get(prefix + key), set: (key, value) => store.set(prefix + key, value) };
  }
  function seedBoard(board, keys) {
    const names = ["BROTHER", "ABBOT", "NOVICE", "PRIOR", "BELLMAN"];
    for (const key of keys) {
      const base = key === "run" ? 900 : 120;
      board.seed(key, names.slice(0, 4).map((name2, i) => ({ name: name2, time: Math.round(base * [0.7, 0.85, 1.1, 1.4][i]) })));
    }
  }
  var read = (store, key) => {
    try {
      return JSON.parse(store.get(key) ?? "null");
    } catch {
      return null;
    }
  };
  var Board = class {
    constructor(store) {
      this.store = store;
      const saved = read(store, KEY2);
      if (saved && typeof saved === "object") {
        if (typeof saved.lastName === "string") this.lastName = saved.lastName.slice(0, NAME_LENGTH);
        const tables = saved.tables;
        if (tables && typeof tables === "object") for (const [key, list] of Object.entries(tables)) {
          if (!Array.isArray(list)) continue;
          const good = list.filter((e) => e && typeof e.name === "string" && typeof e.time === "number" && e.time > 0).map((e) => ({ name: String(e.name).slice(0, NAME_LENGTH), time: e.time }));
          if (good.length) this.tables[key] = good.sort((a, b) => a.time - b.time).slice(0, PLACES);
        }
      }
      const old = read(store, OLD_KEY);
      if (old && typeof old === "object") for (const [key, time] of Object.entries(old)) {
        if (typeof time === "number" && time > 0 && !this.tables[key]) this.tables[key] = [{ name: "???", time }];
      }
    }
    store;
    tables = {};
    /** The last name given, to offer it again. */
    lastName = "";
    /** The table of a level (by its name) or of the runs ("run"), fastest first. */
    table(key) {
      return [...this.tables[key] ?? []];
    }
    best(key) {
      return this.tables[key]?.[0]?.time ?? null;
    }
    /** The place (0 the first) a time would take in a table, or null when it is not good enough. */
    place(key, time) {
      const list = this.tables[key] ?? [];
      const at = list.findIndex((e) => time < e.time);
      if (at >= 0) return at;
      return list.length < PLACES ? list.length : null;
    }
    /** Fills a table that is empty, without offering its names to anyone. */
    seed(key, entries) {
      if (this.tables[key]?.length) return;
      this.tables[key] = [...entries].sort((a, b) => a.time - b.time).slice(0, PLACES);
      this.save();
    }
    save() {
      try {
        this.store.set(KEY2, JSON.stringify({ tables: this.tables, lastName: this.lastName }));
      } catch {
      }
    }
    /** Writes a time in, under a name; its place is returned. */
    add(key, name2, time) {
      const list = this.tables[key] ?? [], at = this.place(key, time) ?? PLACES;
      list.splice(at, 0, { name: name2.slice(0, NAME_LENGTH), time });
      this.tables[key] = list.slice(0, PLACES);
      this.lastName = name2.slice(0, NAME_LENGTH);
      this.save();
      return at;
    }
  };

  // src/render/text.ts
  var FONT = {
    A: "010101111101101",
    B: "110101110101110",
    C: "011100100100011",
    D: "110101101101110",
    E: "111100110100111",
    F: "111100110100100",
    G: "011100101101011",
    H: "101101111101101",
    I: "111010010010111",
    J: "001001001101010",
    K: "101101110101101",
    L: "100100100100111",
    M: "101111111101101",
    N: "110101101101101",
    O: "010101101101010",
    P: "110101110100100",
    Q: "010101101110011",
    R: "110101110101101",
    S: "011100010001110",
    T: "111010010010010",
    U: "101101101101111",
    V: "101101101101010",
    W: "101101111111101",
    X: "101101010101101",
    Y: "101101010010010",
    Z: "111001010100111",
    0: "111101101101111",
    1: "010110010010111",
    2: "110001010100111",
    3: "110001010001110",
    4: "101101111001001",
    5: "111100110001110",
    6: "011100111101111",
    7: "111001010010010",
    8: "111101111101111",
    9: "111101111001110",
    ":": "000010000010000",
    "?": "111001010000010",
    ".": "000000000000010",
    "!": "010010010000010",
    "/": "001001010100100",
    "-": "000000111000000",
    " ": "000000000000000",
    ">": "100010001010100",
    "<": "001010100010001"
  };
  function text(g2, str, x, y, color, scale = 2) {
    g2.fillStyle = color;
    for (const ch of str) {
      const bits = FONT[ch] ?? FONT[" "];
      for (let i = 0; i < 15; i++) if (bits[i] === "1") g2.fillRect(x + i % 3 * scale, y + Math.floor(i / 3) * scale, scale, scale);
      x += 4 * scale;
    }
  }
  function inkTop(ch) {
    const bits = FONT[ch] ?? FONT[" "];
    const top = (col) => {
      for (let row = 0; row < 5; row++) if (bits[row * 3 + col] === "1") return row;
      return 5;
    };
    return [top(0), top(1), top(2)];
  }
  var textWidth = (str, scale = 2) => str.length * 4 * scale - scale;
  function centered(g2, str, y, color, scale = 2) {
    text(g2, str, Math.round((VIEW_W - textWidth(str, scale)) / 2), y, color, scale);
  }

  // src/render/flames.ts
  var CELL = 2;
  var UP3 = 34;
  var SIDE = 14;
  var RAMP = [[255, 243, 196, 255], [255, 201, 60, 255], [255, 138, 42, 255], [224, 64, 28, 255], [122, 20, 8, 200]];
  var hash = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  var sheet = null;
  var pixels = null;
  var over = new Int16Array(0);
  var ink = new Int16Array(0);
  var laidFor = "";
  function drawFlames(g2, t, word, x, y, big, grown) {
    const wide = Math.ceil((word.length * 4 * big - big + SIDE * 2) / CELL), high = Math.ceil((UP3 + 5 * big) / CELL);
    const x0 = x - SIDE, y0 = y - UP3;
    if (!sheet || sheet.width !== wide || sheet.height !== high) {
      sheet = document.createElement("canvas");
      sheet.width = wide;
      sheet.height = high;
      pixels = new ImageData(wide, high);
      laidFor = "";
    }
    const key = `${word}|${x}|${y}|${big}`;
    if (laidFor !== key) {
      laidFor = key;
      over = new Int16Array(wide);
      ink = new Int16Array(wide);
      for (let cx = 0; cx < wide; cx++) {
        const px = x0 + cx * CELL + CELL / 2 - x, letter = Math.floor(px / (4 * big)), within = px - letter * 4 * big;
        const row = px < 0 || letter >= word.length || within >= 3 * big ? 5 : inkTop(word[letter])[Math.floor(within / big)];
        over[cx] = row === 5 ? -1 : letter;
        ink[cx] = y + row * big;
      }
    }
    const data = pixels.data;
    data.fill(0);
    const growth = Array.from(word, (_, i) => Math.max(0, Math.min(1, grown(i))));
    const tall = new Float32Array(wide);
    for (let cx = 0; cx < wide; cx++) {
      if (over[cx] < 0) continue;
      const n = 0.6 * noise(cx * 0.13, t * 1.2) + 0.4 * noise(cx * 0.47 + 40, t * 3.4);
      tall[cx] = (3 + 14 * n * n) * growth[over[cx]];
    }
    for (let cy = 0; cy < high; cy++) {
      const py = y0 + cy * CELL, above = Math.max(0, (y - py) / CELL);
      for (let cx = 0; cx < wide; cx++) {
        const from = Math.round(cx - above * 0.3 - Math.sin(t * 2.3 + above * 0.45 + cx * 0.07) * 0.6 * Math.min(1, above / 5));
        if (from < 0 || from >= wide || over[from] < 0 || tall[from] <= 0) continue;
        const h = (ink[from] - py) / CELL;
        if (h <= 0) continue;
        const heat = 1 - h / tall[from] + (noise(cx * 0.55, cy * 0.4 + t * 6) - 0.5) * 0.65;
        if (heat <= 0) continue;
        const c = RAMP[heat > 0.8 ? 0 : heat > 0.56 ? 1 : heat > 0.33 ? 2 : heat > 0.14 ? 3 : 4], at = (cy * wide + cx) * 4;
        data[at] = c[0];
        data[at + 1] = c[1];
        data[at + 2] = c[2];
        data[at + 3] = c[3];
      }
    }
    sheet.getContext("2d").putImageData(pixels, 0, 0);
    const smooth = g2.imageSmoothingEnabled;
    g2.imageSmoothingEnabled = false;
    g2.drawImage(sheet, x0, y0, wide * CELL, high * CELL);
    g2.imageSmoothingEnabled = smooth;
    g2.save();
    g2.globalCompositeOperation = "lighter";
    const span = word.length * 4 * big - big;
    for (let k = 0; k < 44; k++) {
      const life = 1.1 + hash(k, 71) * 1.5, u = (t + hash(k, 72) * life) % life / life, ox = hash(k, 73) * span;
      const letter = Math.min(word.length - 1, Math.floor(ox / (4 * big)));
      if (growth[letter] < 0.6) continue;
      const ex = x + ox + u * (16 + hash(k, 74) * 46) + Math.sin(t * 5 + k) * 2 * u, ey = y - 2 - u * (22 + hash(k, 75) * 44) + u * u * 8;
      g2.globalAlpha = (1 - u) * (0.6 + 0.4 * hash(k, 76));
      g2.fillStyle = u < 0.35 ? "#fff3c4" : u < 0.7 ? "#ffc93c" : "#ff8a2a";
      g2.fillRect(Math.round(ex), Math.round(ey), k % 6 === 0 ? 2 : 1, k % 6 === 0 ? 2 : 1);
    }
    g2.restore();
  }

  // src/version.ts
  var VERSION = true ? "V43" : "DEV";

  // src/render/title.ts
  var FIRE = ["#fff3c4", "#ffc93c", "#ff8a2a", "#e0401c"];
  var PALE = "#e2d8f0";
  var DIM = "#9d93b8";
  var GOLD = "#ffe27a";
  var VERSION_DIM = "#6f6890";
  var hash2 = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  function veil(g2, light = false) {
    g2.fillStyle = light ? "rgba(8,6,18,0.1)" : "rgba(8,6,18,0.32)";
    g2.fillRect(0, 0, VIEW_W, VIEW_H);
    const top = g2.createLinearGradient(0, 0, 0, 130);
    top.addColorStop(0, "rgba(8,6,18,0.85)");
    top.addColorStop(1, "rgba(8,6,18,0)");
    g2.fillStyle = top;
    g2.fillRect(0, 0, VIEW_W, 130);
    const low = g2.createLinearGradient(0, VIEW_H - 90, 0, VIEW_H);
    low.addColorStop(0, "rgba(8,6,18,0)");
    low.addColorStop(1, "rgba(8,6,18,0.9)");
    g2.fillStyle = low;
    g2.fillRect(0, VIEW_H - 90, VIEW_W, 90);
  }
  function sparks(g2, t) {
    g2.save();
    g2.globalCompositeOperation = "lighter";
    for (let i = 0; i < 46; i++) {
      const speed = 14 + hash2(i, 1) * 30, life = VIEW_H + 60;
      const y = VIEW_H + 20 - (t * speed + hash2(i, 2) * life) % life;
      const x = hash2(i, 3) * VIEW_W + Math.sin(t * (0.6 + hash2(i, 4)) + i) * 10;
      g2.fillStyle = FIRE[i % 3];
      g2.globalAlpha = 0.35 + 0.65 * Math.min(1, (y + 40) / VIEW_H);
      g2.fillRect(Math.round(x), Math.round(y), i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    g2.restore();
  }
  var CATCH = 3.1;
  var EACH = 0.085;
  function name(g2, t, lighting = false) {
    const big = 7, word = "UNEXTINGUISHED", y = 56, h = 5 * big;
    const taken = lighting ? Math.max(0, Math.min(word.length, (t - CATCH) / EACH)) : word.length, share = taken / word.length;
    g2.save();
    g2.globalCompositeOperation = "lighter";
    const glow = g2.createRadialGradient(VIEW_W / 2, y + h / 2, 10, VIEW_W / 2, y + h / 2, 260);
    glow.addColorStop(0, `rgba(255,120,40,${((0.32 + 0.06 * Math.sin(t * 4.3) + 0.04 * Math.sin(t * 11)) * share).toFixed(3)})`);
    glow.addColorStop(1, "rgba(255,120,40,0)");
    g2.fillStyle = glow;
    g2.fillRect(0, y + h / 2 - 260, VIEW_W, 520);
    g2.restore();
    const x = Math.round((VIEW_W - textWidth(word, big)) / 2);
    const flame2 = g2.createLinearGradient(0, y, 0, y + h);
    flame2.addColorStop(0, FIRE[0]);
    flame2.addColorStop(0.45, FIRE[1]);
    flame2.addColorStop(1, FIRE[3]);
    const since = (i) => lighting ? t - CATCH - i * EACH : 9;
    for (let i = 0; i < word.length; i++) text(g2, word[i], x + i * 4 * big + 4, y + 4, since(i) >= 0 ? "#4a0a0c" : "#120408", big);
    if (lighting) drawFlames(g2, t, word, x, y, big, (i) => since(i) / 0.7);
    text(g2, "THE", Math.round((VIEW_W - textWidth("THE", 3)) / 2) + 1, 33, "#1a0608", 3);
    centered(g2, "THE", 32, PALE, 3);
    for (let i = 0; i < word.length; i++) {
      const lx = x + i * 4 * big, at = since(i);
      if (at < 0) {
        text(g2, word[i], lx, y, "#3a1410", big);
        continue;
      }
      text(g2, word[i], lx, y, at < 0.1 ? "#ffffff" : flame2, big);
      if (at < 0.35) {
        g2.save();
        g2.globalCompositeOperation = "lighter";
        const burst = g2.createRadialGradient(lx + 10, y + h / 2, 2, lx + 10, y + h / 2, 46);
        burst.addColorStop(0, `rgba(255,220,150,${(0.7 * (1 - at / 0.35)).toFixed(3)})`);
        burst.addColorStop(1, "rgba(255,150,60,0)");
        g2.fillStyle = burst;
        g2.fillRect(lx - 40, y - 40, 100, h + 80);
        for (let k = 0; k < 5; k++) {
          const a = hash2(i, k) * Math.PI - Math.PI, far = at * (90 + hash2(k, i) * 140);
          g2.fillStyle = FIRE[k % 3];
          g2.fillRect(Math.round(lx + 10 + Math.cos(a) * far), Math.round(y + h / 2 + Math.sin(a) * far + at * at * 160), 2, 2);
        }
        g2.restore();
      }
    }
  }
  function hero(g2, t, h, lit = 1, slide = 0) {
    const BIG = 3, fx = 96 + slide, fy = 318;
    g2.fillStyle = "#06040c";
    g2.beginPath();
    g2.moveTo(-80, VIEW_H);
    g2.lineTo(-80, fy - 4);
    for (let x = 0; x <= 300; x += 6) g2.lineTo(x + slide, fy - 4 + Math.pow(Math.max(0, x - 120) / 180, 2) * 46 + (hash2(x, 9) < 0.3 ? -2 : 0));
    g2.lineTo(300 + slide, VIEW_H);
    g2.closePath();
    g2.fill();
    const n = Math.floor(t * 4) % h.idle.length, bob = Math.round(Math.sin(t * 1.6) * 1);
    const draw = (pic) => {
      const w = pic.width, hh = pic.height;
      g2.drawImage(pic, fx - 40 * BIG, fy - hh * BIG + bob, w * BIG, hh * BIG);
    };
    const smooth = g2.imageSmoothingEnabled;
    g2.imageSmoothingEnabled = false;
    draw(h.idle[n]);
    g2.globalAlpha = 0.28;
    draw(h.dark[n]);
    g2.globalAlpha = 1;
    g2.imageSmoothingEnabled = smooth;
    const ex = fx + 34, ey = fy - 84 + bob, flick = (0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 7.3)) * lit;
    g2.save();
    g2.globalCompositeOperation = "lighter";
    const light = g2.createRadialGradient(ex, ey, 2, ex, ey, 150);
    light.addColorStop(0, `rgba(255,170,70,${(0.55 * flick).toFixed(3)})`);
    light.addColorStop(0.3, `rgba(255,110,40,${(0.2 * flick).toFixed(3)})`);
    light.addColorStop(1, "rgba(255,90,30,0)");
    g2.fillStyle = light;
    g2.fillRect(ex - 150, ey - 150, 300, 300);
    g2.restore();
    const tall = Math.round(5 + 2 * flick + Math.sin(t * 19)), P = 3;
    const px = (x, y, w, hh, c) => {
      g2.fillStyle = c;
      g2.fillRect(ex + x * P, ey + y * P, w * P, hh * P);
    };
    px(-2, -tall + 1, 4, tall, FIRE[3]);
    px(-1, -tall, 2, 1, FIRE[3]);
    px(-1, -tall + 2, 3, tall - 2, FIRE[2]);
    px(-1, -tall + 4, 2, tall - 4, FIRE[1]);
    px(0, -2, 1, 2, FIRE[0]);
    g2.save();
    g2.globalCompositeOperation = "lighter";
    for (let i = 0; i < 9; i++) {
      const life = (t * (0.5 + hash2(i, 21) * 0.5) + hash2(i, 22)) % 1;
      g2.globalAlpha = 1 - life;
      g2.fillStyle = FIRE[i % 3];
      g2.fillRect(Math.round(ex + Math.sin(t * 2 + i * 1.7) * (4 + life * 10) + life * life * 90), Math.round(ey - 8 - life * 60), 2, 2);
    }
    g2.restore();
  }
  function panel(g2, x, y, w, h) {
    g2.fillStyle = "rgba(10,8,20,0.78)";
    g2.fillRect(x, y, w, h);
    g2.strokeStyle = "rgba(154,143,192,0.7)";
    g2.lineWidth = 2;
    g2.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
  var blink = (t) => t % 1.1 < 0.8;
  var keyboard = { letters: "W A S D" };
  var CONTROLS = [
    ["MOVE", "ARROWS", "", "STICK"],
    ["JUMP", "SPACE", "K", "A"],
    ["STRIKE", "X", "J", "X"],
    ["GUARD", "C", "L", "LB"],
    ["CHARGE", "V", "I", "Y"]
  ];
  function drawTitle(g2, t, page = null, menu = null, musicOn = true, start = null, monk = null) {
    g2.setTransform(1, 0, 0, 1, 0, 0);
    if (page || menu) veil(g2);
    else {
      const top = g2.createLinearGradient(0, 0, 0, 120);
      top.addColorStop(0, "rgba(4,4,10,0.6)");
      top.addColorStop(1, "rgba(4,4,10,0)");
      g2.fillStyle = top;
      g2.fillRect(0, 0, VIEW_W, 120);
    }
    sparks(g2, t);
    void monk;
    name(g2, t, true);
    if (t > CATCH + 14 * EACH + 0.2) centered(g2, "A GOTHIC PLATFORM FIGHTER", 104, "#c9bfe0");
    text(g2, VERSION, VIEW_W - 6 - textWidth(VERSION, 1), VIEW_H - 9, VERSION_DIM, 1);
    const px = 160, pw = 320, py = 128;
    if (menu) {
      drawOptions(g2, t, menu, musicOn);
      return;
    }
    if (page) panel(g2, px, py, pw, 136);
    if (page && page !== "controls") drawTable(g2, page.title, page.entries, px, py, pw);
    else if (page === "controls") {
      const col = [px + 16, px + 92, px + 168, px + 252];
      text(g2, "KEYBOARD", col[1], py + 12, GOLD);
      text(g2, "OR", col[2], py + 12, GOLD);
      text(g2, "GAMEPAD", col[3], py + 12, GOLD);
      CONTROLS.forEach(([what, key, other, pad], i) => {
        const y = py + 32 + i * 16;
        text(g2, what, col[0], y, DIM);
        text(g2, key, col[1], y, PALE);
        text(g2, other || keyboard.letters, col[2], y, PALE);
        text(g2, pad, col[3], y, PALE);
      });
      centered(g2, "THE CHARGE COSTS AN EMBER", py + 116, DIM);
    }
    if (start) start.lines.forEach((line, i) => {
      const here = i === start.at;
      centered(g2, here ? `> ${line} <` : line, 278 + i * 18, here ? GOLD : DIM);
    });
    else if (t > CATCH + 2 && blink(t)) centered(g2, "PRESS JUMP TO START", 286, GOLD, 3);
    if (t > CATCH + 1.6) centered(g2, "F FULL SCREEN    M MUSIC    P PAUSE    H COLLISIONS    O OPTIONS", 334, DIM);
  }
  var OPTIONS_HINT = "ARROWS CHOOSE AND CHANGE  O BACK";
  function drawOptions(g2, t, menu, musicOn) {
    const ROW = 20, px = 150, pw = 340, ph = 64 + OPTION_LINES.length * ROW, py = Math.round(222 - ph / 2);
    g2.fillStyle = "rgba(10,8,20,0.94)";
    g2.fillRect(px, py, pw, ph);
    g2.strokeStyle = "rgba(154,143,192,0.8)";
    g2.lineWidth = 2;
    g2.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    centered(g2, "OPTIONS", py + 12, GOLD);
    const o = menu.options;
    OPTION_LINES.forEach((what, i) => {
      const y = py + 36 + i * ROW, here = i === menu.line;
      if (here && blink(t * 2)) text(g2, ">", px + 22, y, GOLD);
      text(g2, what, px + 38, y, here ? GOLD : PALE);
      const vx = px + 150;
      if (what === "MUSIC" && !musicOn) text(g2, "OFF", vx, y, DIM);
      else if (what === "MUSIC" || what === "SOUNDS") {
        const level = what === "MUSIC" ? o.music : o.sounds;
        for (let k = 0; k < LEVELS; k++) {
          const x = vx + k * 15;
          if (k < level) {
            g2.fillStyle = here ? GOLD : PALE;
            g2.fillRect(x, y, 11, 10);
          } else {
            g2.strokeStyle = DIM;
            g2.lineWidth = 1;
            g2.strokeRect(x + 0.5, y + 0.5, 10, 9);
          }
        }
      } else if (what === "BLOOD") text(g2, o.blood === "red" ? "RED" : "ASH", vx, y, o.blood === "red" ? "#ff6a5a" : "#b3aeb8");
      else if (what === "DIFFICULTY") text(g2, o.difficulty === "easy" ? "EASY" : "NORMAL", vx, y, o.difficulty === "easy" ? "#8ff0c0" : PALE);
      else if (what === "HINTS") text(g2, o.hints ? "ON" : "OFF", vx, y, o.hints ? PALE : DIM);
      else if (what === "SCREEN") text(g2, SCREEN_NAMES[o.screen], vx, y, o.screen === "sharp" ? PALE : "#9fe0ff");
      else if (what === "BEST RUN") text(g2, o.rival ? "SHOWN" : "HIDDEN", vx, y, o.rival ? PALE : DIM);
      else if (what === "VIEW") text(g2, o.view === "relief" ? "RELIEF" : "FLAT", vx, y, o.view === "relief" ? GOLD : PALE);
      else if (what === "JUKEBOX") text(g2, menu.playing?.title ?? "-", vx, y, here ? GOLD : PALE);
    });
    const machines = OPTION_LINES[menu.line] === "JUKEBOX" && menu.playing ? globalThis.MUSIC_CHIPS?.[menu.playing.tune] ?? "" : "";
    centered(g2, machines || OPTIONS_HINT, py + ph - 22, machines ? "#9fe0ff" : DIM);
  }
  function drawEnd(g2, t, lines, naming = null, note = null) {
    g2.setTransform(1, 0, 0, 1, 0, 0);
    veil(g2, true);
    sparks(g2, t);
    name(g2, t);
    centered(g2, "EVERY ROOM IS CLEARED", 104, "#fff1d6");
    const py = 132, ph = 30 + lines.length * 26;
    panel(g2, 130, py, 380, ph);
    lines.forEach((line, i) => centered(g2, line, py + 18 + i * 26, i === lines.length - 1 ? DIM : PALE, 3));
    if (naming && !naming.done) {
      centered(g2, "A RUN FOR THE BOARD  ENTER YOUR NAME", 272, GOLD);
      drawName(g2, naming, 288, t);
      centered(g2, "TYPE IT  THEN ENTER     GAMEPAD  UP DOWN  A  START", 322, DIM);
      return;
    }
    if (note) centered(g2, note, 274, GOLD);
    if (t > 1.5 && blink(t)) centered(g2, "PRESS JUMP", 300, GOLD, 3);
  }
  function drawCredits(g2, t) {
    g2.setTransform(1, 0, 0, 1, 0, 0);
    veil(g2, true);
    g2.fillStyle = "rgba(8,6,18,0.18)";
    g2.fillRect(0, 0, VIEW_W, VIEW_H);
    sparks(g2, t);
    const shift = Math.min(t, creditsLength(VIEW_H)) * CREDITS_SPEED;
    CREDITS.forEach((c, i) => {
      const y = Math.round(VIEW_H + i * CREDITS_STEP - shift);
      if (y < -30 || y > VIEW_H + 10 || !c.text) return;
      centered(g2, c.text, y, c.head ? GOLD : PALE, c.big ? 3 : 2);
    });
    if (t > creditsLength(VIEW_H) && blink(t)) centered(g2, "PRESS JUMP", 300, DIM);
  }
  function drawTable(g2, title, entries, px, py, pw) {
    centered(g2, title, py + 12, GOLD);
    for (let i = 0; i < PLACES; i++) {
      const e = entries[i], y = py + 36 + i * 18, color = e ? i === 0 ? GOLD : PALE : DIM;
      text(g2, `${i + 1}`, px + 40, y, color);
      text(g2, e ? e.name : "-------", px + 76, y, color);
      const time = e ? clockText(e.time) : "-:--";
      text(g2, time, px + pw - 40 - textWidth(time), y, color);
    }
  }
  function drawName(g2, name2, y, t) {
    const step = 22, x0 = Math.round((VIEW_W - step * NAME_LENGTH) / 2) + 3;
    const shown = name2.shown;
    for (let i = 0; i < NAME_LENGTH; i++) {
      const x = x0 + i * step, here = i === name2.at && !name2.done;
      if (!(here && Math.floor(t * 5) % 2)) text(g2, shown[i], x, y, here ? GOLD : PALE, 4);
      g2.fillStyle = here ? GOLD : DIM;
      g2.fillRect(x - 1, y + 23, 14, 2);
    }
  }

  // src/sim/movement.ts
  var NO_CONTROLS = { x: 0, up: false, down: false, jump: false, jumpPressed: false, attackPressed: false, guard: false, specialPressed: false };
  var TUNING = {
    run: 165,
    acc: 2e3,
    airAcc: 1300,
    friction: 2400,
    gravity: 1760,
    jump: 492,
    jumpCut: 170,
    maxFall: 840,
    climb: 124,
    ladderJump: 0.72,
    coyote: 0.09,
    // a jump still counts this long after leaving a ledge
    buffer: 0.11
    // and a jump pressed this long before landing is remembered
  };
  var HARD_LANDING = 600;
  var SOFT_LANDING = 300;
  function startClimb(a, grid, col, row, sink) {
    let left = col, right = col;
    while (grid.ladderAt(left - 1, row)) left--;
    while (grid.ladderAt(right + 1, row)) right++;
    a.x = Math.max(left * TILE, Math.min((right + 1) * TILE - a.w, a.x));
    a.y += sink;
    a.climbing = true;
    a.onGround = false;
    a.vx = 0;
    a.vy = 0;
  }
  function control(a, c, grid, dt, pace, emit) {
    const col = Math.floor((a.x + a.w / 2) / TILE);
    const locked = a.hurtT > 0 || a.stun > 0 || a.ko > 0;
    const busy = a.windup > 0 || a.strike > 0 || a.recover > 0;
    if (!a.climbing && !locked && a.attackT <= 0 && !busy) {
      const feet = Math.floor((a.y + a.h - 1) / TILE), mid = Math.floor((a.y + a.h / 2) / TILE), under = Math.floor((a.y + a.h) / TILE);
      if (c.up && grid.ladderAt(col, feet)) startClimb(a, grid, col, feet, 0);
      else if (c.up && grid.ladderAt(col, mid)) startClimb(a, grid, col, mid, 0);
      else if (c.down && a.onGround && grid.ladderTopAt(col, under)) startClimb(a, grid, col, under, 3);
    }
    if (a.climbing) {
      const feetRow = Math.floor((a.y + a.h - 1) / TILE);
      a.vx = 0;
      a.vy = ((c.down ? 1 : 0) - (c.up ? 1 : 0)) * TUNING.climb * pace;
      if (a.vy) a.animT += dt;
      if (locked) {
        a.climbing = false;
        a.vy = 0;
      } else if (c.jumpPressed) {
        a.climbing = false;
        a.vy = -TUNING.jump * TUNING.ladderJump;
        a.vx = c.x * TUNING.run * pace;
        if (c.x) a.facing = c.x;
        emit({ type: "sound", name: "jump" });
      } else if (!grid.ladderAt(col, feetRow)) {
        if (grid.ladderAt(col, feetRow + 1)) a.y = (feetRow + 1) * TILE - a.h;
        a.climbing = false;
        a.vy = 0;
      }
      return;
    }
    let want = locked ? 0 : c.x;
    if (a.attackT > 0 && !a.attackAir || busy) want = 0;
    if (want && !locked) {
      const target = want * TUNING.run * pace, step = (a.onGround ? TUNING.acc : TUNING.airAcc) * dt, gap = target - a.vx;
      a.vx += Math.sign(gap) * Math.min(Math.abs(gap), step);
      if (a.attackT <= 0) a.facing = want;
    } else if (a.onGround) {
      const f = TUNING.friction * dt;
      a.vx = Math.abs(a.vx) <= f ? 0 : a.vx - Math.sign(a.vx) * f;
    }
    a.coyote = a.onGround ? TUNING.coyote : Math.max(0, a.coyote - dt);
    a.buffer = c.jumpPressed ? TUNING.buffer : Math.max(0, a.buffer - dt);
    if (!locked && a.buffer > 0 && a.coyote > 0 && !busy && !(a.attackT > 0 && !a.attackAir)) {
      a.vy = -TUNING.jump;
      a.onGround = false;
      a.coyote = 0;
      a.buffer = 0;
      emit({ type: "sound", name: "jump" });
      emit({ type: "dust", x: a.x + a.w / 2, y: a.y + a.h, count: 4 });
    }
    if (a.kind === "hero" && !c.jump && !locked && a.vy < -TUNING.jumpCut) a.vy = -TUNING.jumpCut;
    a.vy = Math.min(TUNING.maxFall, a.vy + TUNING.gravity * dt);
  }
  var STEP_UP = 6;
  var KEEP_DOWN = 8;
  function move(a, grid, dt, emit) {
    a.blocked = false;
    const x0 = a.x;
    a.x += a.vx * dt;
    const r0 = Math.floor(a.y / TILE), r1 = Math.floor((a.y + a.h - 0.01) / TILE);
    if (a.vx > 0) {
      const c = Math.floor((a.x + a.w - 0.01) / TILE);
      for (let r = r0; r <= r1; r++) if (grid.solidAt(c, r)) {
        a.x = c * TILE - a.w;
        a.vx = 0;
        a.blocked = true;
        break;
      }
    } else if (a.vx < 0) {
      const c = Math.floor(a.x / TILE);
      for (let r = r0; r <= r1; r++) if (grid.solidAt(c, r)) {
        a.x = (c + 1) * TILE;
        a.vx = 0;
        a.blocked = true;
        break;
      }
    }
    if (grid.terrain && a.vx !== 0 && !a.climbing) {
      const ty = grid.groundAt(a.x + a.w / 2);
      if (ty !== null && a.y + a.h > ty + STEP_UP) {
        a.x = x0;
        a.vx = 0;
        a.blocked = true;
      }
    }
    const before = a.y + a.h, wasGround = a.onGround, fall = a.vy;
    a.y += a.vy * dt;
    a.onGround = false;
    const c0 = Math.floor(a.x / TILE), c1 = Math.floor((a.x + a.w - 0.01) / TILE);
    if (a.vy >= 0) {
      const r = Math.floor((a.y + a.h) / TILE);
      for (let c = c0; c <= c1; c++) {
        if (grid.solidAt(c, r) || !a.climbing && (grid.ladderTopAt(c, r) || grid.platformAt(c, r)) && before <= r * TILE + 0.01) {
          a.y = r * TILE - a.h;
          a.vy = 0;
          a.onGround = true;
          a.climbing = false;
          a.lastFloor = r;
          break;
        }
      }
    } else {
      const r = Math.floor(a.y / TILE);
      for (let c = c0; c <= c1; c++) if (grid.solidAt(c, r)) {
        a.y = (r + 1) * TILE;
        a.vy = 0;
        break;
      }
    }
    if (grid.terrain && !a.climbing && a.vy >= 0) {
      const ty = grid.groundAt(a.x + a.w / 2);
      if (ty !== null) {
        const feet = a.y + a.h;
        if (feet >= ty && before <= ty + STEP_UP || !a.onGround && wasGround && feet < ty && ty - feet <= KEEP_DOWN) {
          a.y = ty - a.h;
          a.vy = 0;
          a.onGround = true;
          a.lastFloor = Math.round(ty / TILE);
        }
      }
    }
    if (a.onGround && !wasGround && fall > SOFT_LANDING) {
      const x = a.x + a.w / 2, y = a.y + a.h;
      if (fall > HARD_LANDING && a.kind !== "ghoul") emit({ type: "effect", kind: "heavy-landing", x, y, flip: false });
      else emit({ type: "dust", x, y, count: 5 });
      if (a.kind === "hero") emit({ type: "sound", name: "land" });
    }
  }

  // src/sim/demon.ts
  var BELL = {
    first: 4,
    // seconds before the first toll
    every: 11,
    // seconds between two tolls
    fast: 7,
    // ... once the demon is enraged
    most: 2,
    // skeletons standing at once, at most
    each: 1,
    // skeletons raised by one toll, at most
    clear: 72
    // px: no skeleton comes out of a grave this close to the hero
  };
  var SKELETON = {
    rise: 1,
    // seconds to come out of the ground
    soft: 0.5,
    // seconds of rising left when it can first be struck
    speed: 46,
    hurt: 1
  };
  var DEMON = {
    hp: 36,
    w: 48,
    h: 92,
    speed: 46,
    fast: 72,
    // px a second, drifting towards the hero
    near: 110,
    // px: it drifts no closer than this
    back: 52,
    // px: a hero closer than this, it glides away from, to have room for its fire
    rest: 1.6,
    restFast: 1.1,
    // seconds between two attacks
    pressure: { limit: 5, fade: 1 },
    // the damage that makes it answer at once with its wings, and how fast it forgets it (a second)
    start: 1.5,
    // seconds it waits when the room opens
    buffet: { near: 64, time: 0.6, at: 0.35, reach: 60, damage: 1 },
    // its wings rise for a moment before they strike: time to guard
    breath: { range: 230, windup: 0.75, time: 0.6, from: -6, reach: 136, height: 60, turn: 0.35 },
    // from its middle: no shelter against its body;
    // `turn`: the short windup of a second breath, enraged
    burn: 2,
    // what the breath costs the hero: the guard does not stop fire
    swoop: { up: 0.5, mark: 0.9, follow: 0.4, fall: 0.14, wave: 80 },
    slam: 2,
    // what its landing costs a hero on the ground near it
    wave: { speed: 210, life: 1.7, half: 7, height: 16, damage: 1 },
    // enraged, its landing sends fire along the floor, each way
    dying: 2.4,
    // seconds it burns before the room is won
    // Its entrance, out of the storm and through the great opening: when the flash comes, when it breaks
    // through the stone, when it lands; then it fights.
    enter: { time: 2.6, flash: 0.2, through: 1, land: 1.6 }
    // in time with its tune, "arrival": 150 a minute, the landing on the second bar
  };
  function makeDemon(body, from = { x: body.x + body.w / 2, y: body.y - 200 }) {
    return { body, from, phase: "enter", t: 0, rest: 0.6, floor: feetY(body), markX: centreX(body), landY: feetY(body), hit: false, enraged: false, pressure: 0, again: false, waves: [] };
  }
  function demonTouchable(d) {
    return d.phase !== "enter" && d.phase !== "rise" && d.phase !== "mark" && d.phase !== "fall" && d.phase !== "dying" && d.phase !== "gone";
  }
  var overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  function breathBox(d) {
    const b = d.body, s = DEMON.breath, front = b.facing > 0 ? centreX(b) + s.from : centreX(b) - s.from - s.reach;
    return { x: front, y: d.floor - s.height, w: s.reach, h: s.height };
  }
  function buffetBox(d) {
    const b = d.body, r = DEMON.buffet.reach;
    return { x: b.x - r, y: b.y, w: b.w + 2 * r, h: b.h };
  }
  var go = (d, phase) => {
    d.phase = phase;
    d.t = 0;
    d.hit = false;
  };
  var settle = (d) => {
    go(d, "drift");
    d.rest = d.enraged ? DEMON.restFast : DEMON.rest;
  };
  var keepIn = (x, a, w) => Math.max(TILE + w / 2, Math.min(a.width - TILE - w / 2, x));
  function stepDemon(d, a, dt) {
    const b = d.body, hero2 = a.hero;
    d.t += dt;
    b.animT += dt;
    b.invul = Math.max(0, b.invul - dt);
    b.hurtT = Math.max(0, b.hurtT - dt);
    d.pressure = Math.max(0, d.pressure - DEMON.pressure.fade * dt);
    for (const v of d.waves) {
      v.x += v.dir * DEMON.wave.speed * dt;
      v.t += dt;
      const box = { x: v.x - DEMON.wave.half, y: v.y - DEMON.wave.height, w: DEMON.wave.half * 2, h: DEMON.wave.height };
      if (!v.hit && a.playing && overlap(box, hero2)) v.hit = !!a.hurt(v.dir, DEMON.wave.damage, true);
    }
    d.waves = d.waves.filter((v) => v.t < DEMON.wave.life && v.x > TILE && v.x < a.width - TILE && d.phase !== "dying" && d.phase !== "gone");
    switch (d.phase) {
      case "enter": {
        const e = DEMON.enter, was = d.t - dt, now = d.t, at = (k) => was < k && now >= k;
        if (at(e.flash)) a.emit({ type: "lightning" });
        if (at(e.through)) {
          a.emit({ type: "debris", x: d.from.x, y: d.from.y, count: 46 });
          a.emit({ type: "sound", name: "crash" });
          a.shake(0.3);
        }
        if (at(e.land)) {
          a.shake(0.55);
          a.emit({ type: "effect", kind: "heavy-landing", x: centreX(b), y: d.floor, flip: false });
          a.emit({ type: "dust", x: centreX(b), y: d.floor, count: 30 });
          a.emit({ type: "sound", name: "slam" });
          a.emit({ type: "sound", name: "roar" });
          a.emit({ type: "toll" });
          a.emit({ type: "sound", name: "bell" });
        }
        if (d.t >= e.time) {
          go(d, "drift");
          d.rest = 0.8;
        }
        break;
      }
      case "wait":
        if (d.t >= DEMON.start) go(d, "drift");
        break;
      case "drift": {
        const dx = centreX(hero2) - centreX(b), adx = Math.abs(dx), speed = d.enraged ? DEMON.fast : DEMON.speed;
        if (adx > 2) b.facing = dx > 0 ? 1 : -1;
        if (adx > DEMON.near) b.x = keepIn(centreX(b) + b.facing * speed * dt, a, b.w) - b.w / 2;
        else if (adx < DEMON.back) b.x = keepIn(centreX(b) - b.facing * speed * 1.4 * dt, a, b.w) - b.w / 2;
        d.rest -= dt;
        if (a.playing && d.pressure >= DEMON.pressure.limit && adx < DEMON.buffet.near) {
          d.pressure = 0;
          go(d, "buffet");
          a.emit({ type: "sound", name: "swing" });
        } else if (d.rest <= 0 && a.playing) choose(d, a);
        break;
      }
      case "windup":
        if (d.t >= DEMON.breath.windup) {
          go(d, "breath");
          a.emit({ type: "sound", name: "breath" });
        }
        break;
      case "breath":
        if (!d.hit && a.playing && overlap(breathBox(d), hero2)) d.hit = !!a.hurt(b.facing, DEMON.burn, true);
        if (d.t >= DEMON.breath.time) {
          const behind = Math.sign(centreX(hero2) - centreX(b)) === -b.facing;
          if (d.enraged && !d.again && behind && a.playing) {
            b.facing = b.facing > 0 ? -1 : 1;
            go(d, "windup");
            d.t = DEMON.breath.windup - DEMON.breath.turn;
            d.again = true;
            a.emit({ type: "sound", name: "roar" });
          } else {
            d.again = false;
            settle(d);
          }
        }
        break;
      case "buffet":
        if (!d.hit && d.t >= DEMON.buffet.at && a.playing && overlap(buffetBox(d), hero2)) d.hit = !!a.hurt(centreX(hero2) >= centreX(b) ? 1 : -1, DEMON.buffet.damage, false);
        if (d.t >= DEMON.buffet.time) settle(d);
        break;
      case "rise":
        b.y -= 900 * dt;
        if (d.t >= DEMON.swoop.up) {
          b.y = -b.h - 40;
          go(d, "mark");
        }
        break;
      case "mark":
        if (d.t <= DEMON.swoop.follow) {
          d.markX = keepIn(centreX(hero2), a, b.w);
          d.landY = hero2.lastFloor * TILE;
        }
        if (d.t >= DEMON.swoop.mark) go(d, "fall");
        break;
      case "fall": {
        const k = Math.min(1, d.t / DEMON.swoop.fall);
        b.x = d.markX - b.w / 2;
        b.y = -b.h - 40 + (d.landY + 40) * k;
        if (k >= 1) land(d, a);
        break;
      }
      case "dying":
        if (Math.random() < dt * 14) a.emit({ type: "flame", x: b.x + Math.random() * b.w, y: b.y + 20 + Math.random() * (b.h - 20), dir: Math.random() < 0.5 ? 1 : -1 });
        if (d.t >= DEMON.dying) {
          go(d, "gone");
          a.emit({ type: "effect", kind: "death", x: centreX(b), y: feetY(b), flip: false });
        }
        break;
      case "dazed": {
        const bottom = d.floor - b.h;
        if (b.y < bottom) {
          b.y = Math.min(bottom, b.y + 700 * dt);
          if (b.y === bottom) {
            a.shake(0.25);
            a.emit({ type: "dust", x: centreX(b), y: d.floor, count: 18 });
            a.emit({ type: "sound", name: "slam" });
          }
        } else b.y = bottom;
        break;
      }
      default:
        break;
    }
  }
  function choose(d, a) {
    const b = d.body, hero2 = a.hero;
    const adx = Math.abs(centreX(hero2) - centreX(b)), level = Math.abs(hero2.lastFloor * TILE - d.floor) < 8;
    if (level && adx < DEMON.buffet.near) {
      go(d, "buffet");
      a.emit({ type: "sound", name: "swing" });
    } else if (level && adx < DEMON.breath.range) {
      go(d, "windup");
      a.emit({ type: "sound", name: "roar" });
    } else go(d, "rise");
  }
  function land(d, a) {
    const b = d.body, hero2 = a.hero;
    b.y = d.landY - b.h;
    d.floor = d.landY;
    b.lastFloor = Math.round(d.landY / TILE);
    a.shake(0.35);
    a.emit({ type: "effect", kind: "heavy-landing", x: d.markX, y: d.landY, flip: false });
    a.emit({ type: "dust", x: d.markX, y: d.landY, count: 26 });
    a.emit({ type: "sound", name: "slam" });
    const dx = centreX(hero2) - d.markX;
    if (a.playing && hero2.onGround && Math.abs(feetY(hero2) - d.landY) < 6 && Math.abs(dx) < DEMON.swoop.wave) a.hurt(dx >= 0 ? 1 : -1, DEMON.slam, true);
    if (d.enraged) for (const dir of [-1, 1]) d.waves.push({ x: d.markX + dir * 20, y: d.landY, dir, t: 0, hit: false });
    settle(d);
  }
  var REACH_ON_FOOT = 700;
  function stepSkeleton(e, hero2, grid, dt, playing, emit) {
    if (e.dead > 0) return;
    e.invul = Math.max(0, e.invul - dt);
    if (e.rise > 0) {
      e.rise = Math.max(0, e.rise - dt);
      return;
    }
    let speed = 0;
    if (playing) {
      const middle = centreX(e), d = centreX(hero2) - middle;
      const chasing = hero2.lastFloor === e.lastFloor || hero2.onGround && Math.abs(d) < REACH_ON_FOOT && grid.walkable(middle, feetY(e), centreX(hero2), feetY(hero2));
      if (chasing && Math.abs(d) > 2) e.facing = d > 0 ? 1 : -1;
      const ahead = !e.onGround || grid.groundUnder(middle + e.facing * 8, feetY(e)) !== null;
      if (chasing) speed = ahead && Math.abs(d) > 2 ? SKELETON.speed : 0;
      else {
        if (e.blocked || !ahead) e.facing = e.facing > 0 ? -1 : 1;
        speed = SKELETON.speed;
      }
    }
    e.vx = e.facing * speed;
    e.vy = Math.min(TUNING.maxFall, e.vy + TUNING.gravity * dt);
    move(e, grid, dt, emit);
    if (speed) e.animT += dt;
  }

  // src/render/hud.ts
  var BAR_W = 168;
  var BAR_H = 8;
  var BAR_Y = 14;
  var MARGIN = 16;
  var DRAIN = 3.5;
  var FINISH_WORDS = 1.1;
  var HINT_TIME = 4;
  var Hud = class {
    constructor(world, opening) {
      this.world = world;
      this.opening = opening;
    }
    world;
    opening;
    banner = 3.5;
    heroLag = MAX_HP;
    foeLag = MAX_HP;
    finish = 0;
    foe = null;
    /** The level won, against the board; the name being given for it; the name once written. */
    result = null;
    naming = null;
    named = null;
    /** A foe has just been ended. */
    finisher() {
      this.finish = FINISH_WORDS;
    }
    // The foe whose bar is shown: the demon while it lives, or else the nearest shade still standing.
    rival() {
      const p = this.world.hero, boss = this.world.boss;
      if (boss && boss.phase !== "gone" && boss.phase !== "dying") return boss.body;
      const beast = this.world.beast;
      if (beast) return beast.mode === "wait" || beast.mode === "gone" ? null : beast;
      let best = null, bestD = Infinity;
      for (const f of this.world.foes) {
        if (f.kind !== "shade" || f.ko > 0) continue;
        const d = Math.abs(f.x - p.x) + Math.abs(f.y - p.y);
        if (d < bestD) {
          bestD = d;
          best = f;
        }
      }
      return best;
    }
    update(dt) {
      if (!this.world.waiting) this.banner = Math.max(0, this.banner - dt);
      this.finish = Math.max(0, this.finish - dt);
      const foe = this.rival();
      if (foe !== this.foe) {
        this.foe = foe;
        this.foeLag = foe ? foe.hp : 0;
      }
      this.heroLag = Math.max(this.world.hero.hp, this.heroLag - DRAIN * dt);
      if (foe) this.foeLag = Math.max(foe.hp, this.foeLag - DRAIN * dt);
    }
    // A bar that empties towards the middle of the screen; the pale part is what the last blow took.
    bar(g2, x, hp, lag, fromRight, color, t, alarm, max = MAX_HP) {
      const px = (bx, by, w, h, c) => {
        g2.fillStyle = c;
        g2.fillRect(bx, by, w, h);
      };
      px(x - 2, BAR_Y - 2, BAR_W + 4, BAR_H + 4, "#0a0814");
      px(x - 1, BAR_Y - 1, BAR_W + 2, BAR_H + 2, alarm && Math.floor(t * 8) % 2 ? "#ffffff" : "#9a8fc0");
      px(x, BAR_Y, BAR_W, BAR_H, "#3a0d14");
      const full = Math.round(BAR_W * hp / max), pale = Math.round(BAR_W * lag / max);
      const start = (w) => fromRight ? x + BAR_W - w : x;
      px(start(pale), BAR_Y, pale, BAR_H, "#fff3d6");
      px(start(full), BAR_Y, full, BAR_H, color);
      px(start(full), BAR_Y, full, 2, "rgba(255,255,255,0.35)");
      for (let i = 1; i < MAX_HP; i++) px(x + Math.round(BAR_W * i / MAX_HP), BAR_Y, 1, BAR_H, "rgba(10,8,20,0.55)");
    }
    // The panel of a level won: its time, its place on the board, the name asked for, what comes next.
    wonPanel(g2, t, clock, won) {
      const r = this.result, n = this.naming, words = r ? boardWords(r) : "";
      const asking = !!n && !n.done, h = asking ? 206 : 112 + (words ? 22 : 0) + (this.named ? 22 : 0), y = Math.round((VIEW_H - h) / 2) - 6;
      g2.fillStyle = "rgba(10,8,20,0.9)";
      g2.fillRect(110, y, 420, h);
      g2.strokeStyle = "#9a8fc0";
      g2.lineWidth = 2;
      g2.strokeRect(111, y + 1, 418, h - 2);
      let at = y + 18;
      centered(g2, won.title, at, "#ffe27a", 4);
      at += 32;
      centered(g2, `TIME ${clock}`, at, "#e2d8f0");
      at += 22;
      if (words) {
        centered(g2, words, at, r?.cheated ? "#ff7a6a" : r?.place === 0 ? Math.floor(t * 4) % 2 ? "#ffe27a" : "#ff8a2a" : r?.place !== null ? "#ffe27a" : "#9d93b8");
        at += 22;
      }
      if (asking) {
        centered(g2, "ENTER YOUR NAME", at + 4, "#e2d8f0");
        at += 26;
        drawName(g2, n, at, t);
        at += 38;
        centered(g2, "TYPE IT  THEN ENTER", at, "#9d93b8");
        at += 16;
        centered(g2, "GAMEPAD  UP DOWN  A  START", at, "#9d93b8");
        return;
      }
      if (this.named) {
        centered(g2, `${this.named.name} IS NUMBER ${this.named.place + 1}`, at, "#ffe27a");
        at += 22;
      }
      for (const line of won.lines) {
        centered(g2, line, at + 6, "#9d93b8");
        at += 22;
      }
    }
    draw(g2, t, paused, won, pauseAt = 0, demo = false, hint = null) {
      const w = this.world, p = w.hero;
      const strip = g2.createLinearGradient(0, VIEW_H - 34, 0, VIEW_H);
      strip.addColorStop(0, "rgba(8,6,18,0)");
      strip.addColorStop(1, "rgba(8,6,18,0.85)");
      g2.fillStyle = strip;
      g2.fillRect(0, VIEW_H - 34, VIEW_W, 34);
      const top = g2.createLinearGradient(0, 0, 0, 44);
      top.addColorStop(0, "rgba(8,6,18,0.8)");
      top.addColorStop(1, "rgba(8,6,18,0)");
      g2.fillStyle = top;
      g2.fillRect(0, 0, VIEW_W, 44);
      const low = p.hp <= 2;
      this.bar(g2, MARGIN, p.hp, this.heroLag, false, low ? "#ff5a3a" : "#ffd23a", t, low && w.state === "play");
      text(g2, "MONK", MARGIN, BAR_Y + BAR_H + 5, "#e2d8f0");
      if (demo) {
        if (Math.floor(t * 1.6) % 2 === 0) centered(g2, "DEMO    PRESS ANY KEY", VIEW_H - 44, "#ffe27a");
      } else if (hint && !paused && w.state === "play") {
        const a = Math.min(1, hint.t / 0.25, (HINT_TIME - hint.t) / 0.5);
        if (a > 0) {
          g2.globalAlpha = a;
          g2.fillStyle = "rgba(10,8,20,0.82)";
          g2.fillRect(0, VIEW_H - 54, VIEW_W, 22);
          g2.fillStyle = "#ffe27a";
          g2.fillRect(0, VIEW_H - 54, VIEW_W, 1);
          g2.fillRect(0, VIEW_H - 33, VIEW_W, 1);
          centered(g2, hint.text, VIEW_H - 47, "#ffe27a");
          g2.globalAlpha = 1;
        }
      } else if (w.invincible) text(g2, "INVINCIBLE", MARGIN + textWidth("MONK") + 12, BAR_Y + BAR_H + 5, "#ffe27a");
      const foe = this.foe;
      if (foe) {
        const demon = foe.kind === "demon", beast = foe.kind === "beast", dazed = demon ? w.boss?.phase === "dazed" : foe.dazed > 0, x = VIEW_W - MARGIN - BAR_W;
        this.bar(g2, x, foe.hp, this.foeLag, true, demon ? "#6fdcff" : beast ? "#ff8a3a" : "#6dff9a", t, dazed, demon ? DEMON.hp : beast ? BEAST.hp : MAX_HP);
        const label = dazed ? "DAZED" : demon ? "DEMON" : beast ? "BEAST" : "SHADE";
        text(g2, label, VIEW_W - MARGIN - textWidth(label), BAR_Y + BAR_H + 5, dazed && Math.floor(t * 6) % 2 ? "#ff5a3a" : "#e2d8f0");
      }
      const got = w.carried;
      const need = w.embers.length, over2 = got > need ? `  +${got - need}` : "";
      const fires = w.braziers.length;
      if (w.beast) centered(g2, `EMBERS ${got}`, VIEW_H - 20, got > 0 ? "#ffe27a" : "#e2d8f0");
      else if (fires) centered(g2, `FIRES ${w.kindled}/${fires}${need ? `   EMBERS ${Math.min(got, need)}/${need}${over2}` : got ? `   EMBERS ${got}` : ""}`, VIEW_H - 20, w.doorOpen ? "#ffe27a" : "#e2d8f0");
      else if (need) centered(g2, `EMBERS ${Math.min(got, need)}/${need}${over2}`, VIEW_H - 20, w.doorOpen ? "#ffe27a" : "#e2d8f0");
      else if (w.boss) centered(g2, `EMBERS ${got}`, VIEW_H - 20, got > 0 ? "#ffe27a" : "#e2d8f0");
      const clock = clockText(w.clock);
      text(g2, clock, VIEW_W - MARGIN - textWidth(clock), VIEW_H - 20, "#e2d8f0");
      if (this.finish > 0) {
        const words = "SNUFFED OUT", scale = 6, y = 84, hot = Math.floor(t * 14) % 2 === 0;
        centered(g2, words, y + 3, "#1a0308", scale);
        centered(g2, words, y, hot ? "#ff3b3b" : "#ffe27a", scale);
      } else if (w.state === "play" && this.banner > 0) {
        const top2 = w.boss ? 188 : 40;
        this.opening.forEach((line, i) => centered(g2, line, top2 + i * 16, i === 0 ? "#ffe27a" : "#e2d8f0"));
        if (w.waiting && t % 1.1 < 0.8) centered(g2, "MOVE WHEN YOU ARE READY", top2 + this.opening.length * 16 + 10, "#ff9a3c");
      } else if (w.state === "play" && w.doorOpen && w.door && Math.floor(t * 2) % 2) centered(g2, "THE DOOR IS OPEN", 40, "#ffe27a");
      const panel2 = (lines) => {
        const h = 44 + lines.length * 24, y = Math.round((VIEW_H - h) / 2) - 10;
        g2.fillStyle = "rgba(10,8,20,0.88)";
        g2.fillRect(120, y, 400, h);
        g2.strokeStyle = "#9a8fc0";
        g2.lineWidth = 2;
        g2.strokeRect(121, y + 1, 398, h - 2);
        lines.forEach(([str, color, scale], i) => centered(g2, str, y + 20 + i * 26, color, scale ?? 2));
      };
      if (w.state === "won") this.wonPanel(g2, t, clock, won);
      else if (w.state === "lost" && w.slow <= 0) panel2([["KNOCKED OUT", "#ff7a6a", 4], ["PRESS JUMP TO TRY AGAIN", "#9d93b8"]]);
      else if (paused) panel2([["PAUSED", "#ffe27a", 4], ["", "#9d93b8"], ...PAUSE_LINES.map((line, i) => i === pauseAt ? [`> ${line} <`, "#ffe27a"] : [line, "#9d93b8"])]);
    }
  };

  // src/input.ts
  var KEYS = {
    left: ["ArrowLeft", "KeyA"],
    right: ["ArrowRight", "KeyD"],
    up: ["ArrowUp", "KeyW"],
    down: ["ArrowDown", "KeyS"],
    jump: ["Space", "KeyK"],
    attack: ["KeyX", "KeyJ", "ControlLeft", "ControlRight"],
    guard: ["KeyC", "ShiftLeft", "ShiftRight", "KeyL"],
    special: ["KeyV", "KeyI"],
    restart: ["KeyR", "Enter"],
    music: ["KeyM"],
    pause: ["KeyP", "Escape"],
    full: ["KeyF"],
    cheat: ["KeyG"],
    win: ["KeyN"],
    view: ["KeyH"],
    options: ["KeyO"]
  };
  var STICK = 0.4;
  var STICK_UP = 0.5;
  var REST = 0.25;
  var ARROWS_HAND = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyX", "KeyC", "KeyV"];
  var LETTERS_HAND = ["KeyW", "KeyA", "KeyS", "KeyD", "KeyJ", "KeyK", "KeyL", "KeyI"];
  function moveLetters(layout, language) {
    const written = ["KeyW", "KeyA", "KeyS", "KeyD"].map((code) => layout?.get(code));
    if (written.every((k) => typeof k === "string" && k.length === 1)) return written.map((k) => k.toUpperCase()).join(" ");
    return /^fr(-(FR|BE))?$/i.test(language) ? "Z Q S D" : "W A S D";
  }
  var REPEAT_AFTER = 450;
  var REPEAT_EVERY = 110;
  var DIRECTIONS = ["up", "down", "left", "right"];
  var Input = class {
    constructor(target, pads, now = () => performance.now()) {
      this.pads = pads;
      this.now = now;
      target.addEventListener("keydown", (event) => {
        const e = event;
        this.keys.add(e.code);
        if (!e.repeat) this.taps.add(e.code);
        if (LETTERS_HAND.includes(e.code)) this.right = true;
        else if (ARROWS_HAND.includes(e.code)) this.right = false;
        if (typeof e.key === "string" && e.key && (!e.repeat || e.key === "Backspace" || e.key.startsWith("Arrow"))) this.typed.push(e.key);
        if ((e.code.startsWith("Arrow") || e.code === "Space") && e.preventDefault) e.preventDefault();
      });
      target.addEventListener("keyup", (event) => {
        this.keys.delete(event.code);
      });
      target.addEventListener("blur", () => {
        this.keys.clear();
        this.taps.clear();
        this.typed = [];
      });
    }
    pads;
    now;
    keys = /* @__PURE__ */ new Set();
    taps = /* @__PURE__ */ new Set();
    // pressed since the last read: a tap shorter than a frame still counts
    held = { jump: false, attack: false, special: false, restart: false, music: false, pause: false, full: false, cheat: false, win: false, view: false, options: false };
    typed = [];
    pad = false;
    // the gamepad was the last thing touched, not the keyboard
    right = false;
    // the last key of a hand was one of the letters'
    /** Whether the hero is moved with the letters, and so struck with J K L I, rather than with the arrows and X C V: the hints speak of the keys in use. */
    get letters() {
      return this.right;
    }
    rested = [];
    // what of each gamepad has been seen at rest
    /** Whether the gamepad, rather than the keyboard, was used last: the hints speak of its buttons. */
    get usingPad() {
      return this.pad;
    }
    padHeld = { up: false, down: false, left: false, right: false, confirm: false, back: false, finish: false, options: false, select: false };
    heldSince = { up: 0, down: 0, left: 0, right: 0 };
    lastRepeat = { up: 0, down: 0, left: 0, right: 0 };
    /** The state of the controls now. Call once per frame: presses are reported on the frame they happen. */
    read() {
      const key = (name2) => KEYS[name2].some((code) => this.keys.has(code) || this.taps.has(code));
      const now = { left: key("left"), right: key("right"), up: key("up"), down: key("down"), jump: key("jump"), attack: key("attack"), guard: key("guard"), special: key("special"), restart: key("restart"), music: key("music"), pause: key("pause"), full: key("full"), cheat: key("cheat"), win: key("win"), view: key("view"), options: key("options") };
      const padNow = { up: false, down: false, left: false, right: false, confirm: false, back: false, finish: false, options: false, select: false };
      const pads = this.pads();
      this.rested.length = pads.length;
      for (let n = 0; n < pads.length; n++) {
        const pad = pads[n];
        if (!pad || !pad.connected) {
          this.rested[n] = void 0;
          continue;
        }
        const seen = this.rested[n] ??= { axes: [], buttons: [] };
        const axis = (i) => {
          const v = pad.axes[i] ?? 0;
          if (Math.abs(v) < REST) seen.axes[i] = true;
          return seen.axes[i] ? v : 0;
        };
        pad.buttons.forEach((button, i) => {
          if (!button.pressed) seen.buttons[i] = true;
        });
        const known = pad.mapping !== "";
        const b = (i) => !!pad.buttons[i]?.pressed && (known || !!seen.buttons[i]), ax = axis(0), ay = axis(1);
        padNow.up ||= ay < -STICK_UP || b(12);
        padNow.down ||= ay > STICK_UP || b(13);
        padNow.left ||= ax < -STICK || b(14);
        padNow.right ||= ax > STICK || b(15);
        padNow.confirm ||= b(0);
        padNow.back ||= b(1);
        padNow.finish ||= b(9);
        padNow.options ||= b(3);
        padNow.select ||= b(8);
        now.left ||= ax < -STICK || b(14);
        now.right ||= ax > STICK || b(15);
        now.up ||= ay < -STICK_UP || b(12);
        now.down ||= ay > STICK_UP || b(13);
        now.jump ||= b(0);
        now.attack ||= b(2) || b(1);
        now.special ||= b(3);
        now.guard ||= b(4) || b(5) || b(6) || b(7);
        now.restart ||= b(9);
        now.pause ||= b(8);
      }
      const pressed = (name2) => {
        const p = now[name2] && !this.held[name2];
        this.held[name2] = now[name2];
        return p;
      };
      const frame = {
        x: (now.right ? 1 : 0) - (now.left ? 1 : 0),
        up: now.up,
        down: now.down,
        jump: now.jump,
        jumpPressed: pressed("jump"),
        attackPressed: pressed("attack"),
        guard: now.guard,
        specialPressed: pressed("special"),
        restartPressed: pressed("restart"),
        musicPressed: pressed("music"),
        pausePressed: pressed("pause"),
        fullPressed: pressed("full"),
        cheatPressed: pressed("cheat"),
        winPressed: pressed("win"),
        viewPressed: pressed("view"),
        optionsPressed: pressed("options"),
        any: Object.values(now).some(Boolean),
        typed: this.typed,
        pad: Object.fromEntries(Object.entries(padNow).map(([k, v]) => [k, v && !this.padHeld[k]]))
      };
      if (Object.values(padNow).some(Boolean)) this.pad = true;
      if (this.keys.size > 0) this.pad = false;
      const t = this.now();
      for (const d of DIRECTIONS) {
        if (!padNow[d]) continue;
        if (!this.padHeld[d]) {
          this.heldSince[d] = t;
          this.lastRepeat[d] = t;
          continue;
        }
        if (t - this.heldSince[d] >= REPEAT_AFTER && t - this.lastRepeat[d] >= REPEAT_EVERY) {
          frame.pad[d] = true;
          this.lastRepeat[d] = t;
        }
      }
      this.padHeld = padNow;
      this.typed = [];
      this.taps.clear();
      return frame;
    }
  };

  // src/render/lightgl.ts
  var lightMode = { gl: true, bumps: true };
  var BUMPS = { strength: 0.7, height: 22, lamps: 16 };
  function pairs(sigma) {
    const w = gaussian(sigma), weights = [], offsets = [];
    for (let k = 1; k < w.length; k += 2) {
      const a = w[k], b = w[k + 1] ?? 0;
      weights.push(a + b);
      offsets.push((k * a + (k + 1) * b) / (a + b));
    }
    return { middle: w[0], weights, offsets };
  }
  function gaussian(sigma) {
    const reach2 = Math.ceil(sigma * 3), w = [];
    for (let i = 0; i <= reach2; i++) w.push(Math.exp(-(i * i) / (2 * sigma * sigma)));
    const sum = w.reduce((s, x, i) => s + (i ? 2 * x : x), 0);
    return w.map((x) => x / sum);
  }
  var HEAD = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
  var VERTEX = `attribute vec2 a_pos; void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;
  var blurShader = (count, two) => `${HEAD}
#define PAIRS ${count}
uniform sampler2D u_a;
${two ? "uniform sampler2D u_b;" : ""}
uniform vec2 u_out;
uniform vec2 u_dir;
uniform float u_w0;
uniform float u_w[PAIRS];
uniform float u_o[PAIRS];
uniform float u_flip;       // 1: written to the page's canvas, its rows from the top of the viewport
uniform vec2 u_origin;
vec4 at(vec2 p) {
  if (p.x < 0.0 || p.y < 0.0 || p.x > u_out.x || p.y > u_out.y) return vec4(0.0);
  vec2 uv = p / u_out;
  return ${two ? "min(texture2D(u_a, uv) + texture2D(u_b, uv), 1.0)" : "texture2D(u_a, uv)"};
}
void main() {
  vec2 p = gl_FragCoord.xy - u_origin;
  if (u_flip > 0.5) p.y = u_out.y - p.y;
  vec4 s = at(p) * u_w0;
  for (int i = 0; i < PAIRS; i++) { vec2 d = u_dir * u_o[i]; s += (at(p + d) + at(p - d)) * u_w[i]; }
  gl_FragColor = s;
}`;
  var COMBINE = `${HEAD}
uniform sampler2D u_base;
uniform sampler2D u_keep;
uniform sampler2D u_fire;
uniform sampler2D u_cool;
uniform vec2 u_size;
uniform float u_which;
void main() {
  vec2 uv = gl_FragCoord.xy / u_size;
  vec3 fire = texture2D(u_fire, uv).rgb;
  if (u_which > 0.5) { gl_FragColor = vec4(fire * fire, 1.0); return; }
  vec4 b = texture2D(u_base, uv);
  vec3 base = b.a > 0.0 ? b.rgb / b.a : vec3(0.0);
  gl_FragColor = vec4(min(base + fire + texture2D(u_cool, uv).rgb, 1.0) * texture2D(u_keep, uv).a, 1.0);
}`;
  var FINAL = `${HEAD}
uniform sampler2D u_pic;
uniform sampler2D u_lit;
uniform sampler2D u_hot;
uniform sampler2D u_cool;
uniform sampler2D u_grid;
uniform vec2 u_view;
uniform vec2 u_map;
uniform float u_margin;
uniform float u_originY;
uniform float u_over;
uniform float u_wash;
uniform float u_coolWash;
uniform float u_sheen;
uniform float u_wet;
uniform vec2 u_camTile;
uniform vec2 u_camIn;
uniform vec2 u_cells;
uniform sampler2D u_normals;
uniform vec2 u_room;
uniform vec2 u_cam;
uniform float u_bumps;
uniform vec4 u_lamp[${BUMPS.lamps}];
uniform vec3 u_glow[${BUMPS.lamps}];
// The stone brought out under the lamps: what faces a lamp more than flat stone would takes more of its light, what
// turns from it less. Flat stone is left as the light has it.
float bumps(vec2 p) {
  vec2 w = p + u_cam;
  vec3 n = texture2D(u_normals, (floor(w) + 0.5) / u_room).xyz * 2.0 - 1.0;
  n = normalize(vec3(n.xy, max(n.z, 0.2)));
  float more = 0.0;
  for (int i = 0; i < ${BUMPS.lamps}; i++) {
    float r = u_lamp[i].z;
    if (r <= 0.0) continue;
    vec3 d = vec3(u_lamp[i].xy - w, ${BUMPS.height.toFixed(1)});
    float q = clamp(1.0 - dot(d.xy, d.xy) / (r * r), 0.0, 1.0);
    vec3 l = normalize(d);
    more += dot(u_glow[i], vec3(0.33)) * q * q * (max(dot(n, l), 0.0) - l.z);
  }
  return clamp(1.0 + ${BUMPS.strength.toFixed(2)} * more, 0.82, 1.22);
}
float stone(vec2 c) { return step(0.5, texture2D(u_grid, (c + 0.5) / u_cells).r); }
// How much of the light the edge of the stone catches at this pixel: the line over a floor, and fainter the line under it.
float edge(vec2 p) {
  vec2 q = p + u_camIn, c = u_camTile + floor(q / ${TILE.toFixed(1)});
  float y = q.y - floor(q / ${TILE.toFixed(1)}).y * ${TILE.toFixed(1)};
  if (c.x < 0.0 || c.x >= u_cells.x) return 0.0;
  if (y > ${(TILE - 1.5).toFixed(1)}) { vec2 b = c + vec2(0.0, 1.0); return b.y >= 1.0 && b.y < u_cells.y ? stone(b) * (1.0 - stone(c)) : 0.0; }
  if (y < 0.5) return c.y >= 1.0 && c.y < u_cells.y ? 0.4 * stone(c) * (1.0 - stone(c - vec2(0.0, 1.0))) : 0.0;
  return 0.0;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, u_view.y - (gl_FragCoord.y - u_originY));
  vec3 pic = texture2D(u_pic, p / u_view).rgb;
  vec2 m = (p + u_margin) / u_map;
  vec3 lit = texture2D(u_lit, m).rgb, hot = texture2D(u_hot, m).rgb, cool = texture2D(u_cool, m).rgb;
  vec3 o = pic * lit;
  if (u_bumps > 0.5) o *= bumps(floor(p));
  o += u_over * pic * hot * (1.0 - o);
  o += u_wash * hot * (1.0 - o);
  o += u_coolWash * cool * (1.0 - o);
  float e = edge(floor(p));
  if (e > 0.0) o += u_sheen * e * min(hot + u_wet * 0.6 * cool, 1.0) * (1.0 - o);
  gl_FragColor = vec4(o, 1.0);
}`;
  var LightGL = class {
    constructor(margin, res) {
      this.margin = margin;
      this.res = res;
      this.w = (VIEW_W + margin * 2) / res;
      this.h = (VIEW_H + margin * 2) / res;
      this.aw = this.w / 2;
      this.ah = this.h / 2;
      this.canvas = Object.assign(document.createElement("canvas"), { width: VIEW_W, height: VIEW_H + this.ah });
      const gl = this.canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true });
      if (!gl) throw new Error("no WebGL");
      this.gl = gl;
      this.canvas.addEventListener("webglcontextlost", () => {
        this.ok = false;
      });
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      this.progs = {
        soft: this.program(blurShader(pairs(1.5).weights.length, false)),
        airSum: this.program(blurShader(pairs(3).weights.length, true)),
        air: this.program(blurShader(pairs(3).weights.length, false)),
        combine: this.program(COMBINE),
        final: this.program(FINAL)
      };
      const tex = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        return t;
      };
      this.inputs = { picture: tex(), fire: tex(), cool: tex(), base: tex(), black: tex(), grid: tex(), normals: tex() };
      for (const t of [this.inputs.picture, this.inputs.grid, this.inputs.normals]) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      }
      gl.bindTexture(gl.TEXTURE_2D, this.inputs.black);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      for (let i = 0; i < 9; i++) {
        const t = tex();
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, i === 8 ? this.aw : this.w, i === 8 ? this.ah : this.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        const fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("framebuffer incomplete");
        this.targets.push({ tex: t, fb });
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (gl.getError() !== gl.NO_ERROR) throw new Error("WebGL error while setting up");
    }
    margin;
    res;
    ok = true;
    canvas;
    gl;
    w;
    h;
    progs;
    aw;
    // the light in the air: half the size of the maps
    ah;
    inputs;
    sized = /* @__PURE__ */ new Map();
    targets = [];
    grid = null;
    normalsFrom = null;
    cells = [1, 1];
    weights = /* @__PURE__ */ new Map();
    program(fragment) {
      const gl = this.gl;
      const shader = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment));
      gl.bindAttribLocation(p, 0, "a_pos");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "program");
      return { p, u: /* @__PURE__ */ new Map() };
    }
    use(prog, values) {
      const gl = this.gl;
      gl.useProgram(prog.p);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      let unit = 0;
      for (const [name2, v] of Object.entries(values)) {
        if (!prog.u.has(name2)) prog.u.set(name2, gl.getUniformLocation(prog.p, name2));
        const at = prog.u.get(name2);
        if (at === null) continue;
        if (v instanceof WebGLTexture) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, v);
          gl.uniform1i(at, unit++);
        } else if (typeof v === "number") gl.uniform1f(at, v);
        else if (name2 === "u_lamp[0]") gl.uniform4fv(at, v);
        else if (name2 === "u_glow[0]") gl.uniform3fv(at, v);
        else if (name2.endsWith("[0]")) gl.uniform1fv(at, v);
        else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
        else gl.uniform1fv(at, v);
      }
    }
    draw(target, x, y, w, h) {
      const gl = this.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
      gl.viewport(x, y, w, h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    upload(t, source) {
      const gl = this.gl, size = `${source.width}x${source.height}`;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      if (this.sized.get(t) === size) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        this.sized.set(t, size);
      }
    }
    /** The stone of the level, a cell to a texel: where the edge of the floors is. Sent again only for a new level. */
    useGrid(cells, cols, rows) {
      if (this.grid === cells) return;
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.inputs.grid);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, cols, rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, cells);
      this.grid = cells;
      this.cells = [cols, rows];
    }
    /** Lays the light on the picture of one frame. The result is in `canvas`: the picture on top, the light in the air under it. */
    compose(f) {
      const gl = this.gl, { w, h } = this, T = this.targets;
      this.upload(this.inputs.picture, f.picture);
      this.upload(this.inputs.fire, f.fire);
      this.upload(this.inputs.cool, f.cool);
      this.upload(this.inputs.base, f.base);
      const soft2 = pairs(f.soft), air = pairs(f.airSoft / 2);
      const blur = (prog, p, a, b, dir, to5, size) => {
        this.use(prog, { u_a: a, ...b ? { u_b: b } : {}, u_out: size, u_dir: dir, u_w0: p.middle, "u_w[0]": p.weights, "u_o[0]": p.offsets, u_flip: to5 ? 0 : 1, u_origin: [0, 0] });
        this.draw(to5, 0, 0, size[0], size[1]);
      };
      blur(this.progs.soft, soft2, this.inputs.fire, null, [1, 0], T[0], [w, h]);
      blur(this.progs.soft, soft2, this.inputs.cool, null, [1, 0], T[1], [w, h]);
      blur(this.progs.soft, soft2, this.inputs.base, null, [1, 0], T[2], [w, h]);
      blur(this.progs.soft, soft2, T[0].tex, null, [0, 1], T[3], [w, h]);
      blur(this.progs.soft, soft2, T[1].tex, null, [0, 1], T[4], [w, h]);
      blur(this.progs.soft, soft2, T[2].tex, null, [0, 1], T[5], [w, h]);
      this.use(this.progs.combine, { u_base: this.inputs.base, u_keep: T[5].tex, u_fire: T[3].tex, u_cool: T[4].tex, u_size: [w, h], u_which: 0 });
      this.draw(T[6], 0, 0, w, h);
      this.use(this.progs.combine, { u_base: this.inputs.base, u_keep: T[5].tex, u_fire: T[3].tex, u_cool: T[4].tex, u_size: [w, h], u_which: 1 });
      this.draw(T[7], 0, 0, w, h);
      blur(this.progs.airSum, air, T[3].tex, T[4].tex, [1, 0], T[8], [this.aw, this.ah]);
      blur(this.progs.air, air, T[8].tex, null, [0, 1], null, [this.aw, this.ah]);
      const bumping = !!f.normals && lightMode.bumps;
      if (f.normals && f.normals !== this.normalsFrom) {
        gl.bindTexture(gl.TEXTURE_2D, this.inputs.normals);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.normals);
        this.normalsFrom = f.normals;
      }
      const cx = f.camX + VIEW_W / 2, cy = f.camY + VIEW_H / 2;
      const near = [...f.lamps].sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)).slice(0, BUMPS.lamps);
      const lamp = new Float32Array(BUMPS.lamps * 4), glow = new Float32Array(BUMPS.lamps * 3);
      near.forEach((l, i) => {
        lamp.set([l.x, l.y, l.radius * 1.2, 0], i * 4);
        glow.set([l.color[0] / 255 * l.strength, l.color[1] / 255 * l.strength, l.color[2] / 255 * l.strength], i * 3);
      });
      const camTile = [Math.floor(f.camX / TILE), Math.floor(f.camY / TILE)];
      this.use(this.progs.final, {
        u_pic: this.inputs.picture,
        u_lit: T[6].tex,
        u_hot: T[7].tex,
        u_cool: T[4].tex,
        u_grid: this.inputs.grid,
        u_view: [VIEW_W, VIEW_H],
        u_map: [VIEW_W + f.margin * 2, VIEW_H + f.margin * 2],
        u_margin: f.margin,
        u_originY: this.ah,
        u_over: f.over,
        u_wash: f.wash,
        u_coolWash: f.coolWash,
        u_sheen: f.sheen,
        u_wet: f.wet ? 1 : 0,
        u_camTile: camTile,
        u_camIn: [f.camX - camTile[0] * TILE, f.camY - camTile[1] * TILE],
        u_cells: this.cells,
        u_normals: this.inputs.normals,
        u_room: f.normals ? [f.normals.width, f.normals.height] : [1, 1],
        u_cam: [f.camX, f.camY],
        u_bumps: bumping ? 1 : 0,
        "u_lamp[0]": Array.from(lamp),
        "u_glow[0]": Array.from(glow)
      });
      this.draw(null, 0, this.ah, VIEW_W, VIEW_H);
      if (gl.isContextLost()) this.ok = false;
    }
    /** Where the light in the air is in `canvas`. */
    get airRect() {
      return [0, VIEW_H, this.aw, this.ah];
    }
  };
  var shared;
  function lightGL(margin, res) {
    if (shared === void 0) {
      try {
        shared = new LightGL(margin, res);
      } catch (err) {
        console.warn("the light stays with the canvas:", err);
        shared = null;
      }
    }
    return shared && shared.ok ? shared : null;
  }

  // src/render/cinema.ts
  var INTRO = { hold: 1.2, fly: 3, hurry: 5 };
  var FOV = { flat: 0.6, deep: 36 };
  function viewFov(e) {
    return (FOV.flat + (FOV.deep - FOV.flat) * e) * Math.PI / 180;
  }
  function easeRelief(k, on, dt) {
    const step = ((on ? 1 : 0) - k) * Math.min(1, dt * 1.6);
    return on ? k + step : Math.max(0, k + Math.min(step, -dt * 0.45));
  }
  function mixPose(a, b, w) {
    if (w <= 0) return a;
    if (w >= 1) return b;
    const lerp = (x, y) => x + (y - x) * w;
    const held = (p) => p.dist * Math.tan(p.fov / 2), fov = lerp(a.fov, b.fov);
    return {
      aim: [lerp(a.aim[0], b.aim[0]), lerp(a.aim[1], b.aim[1]), lerp(a.aim[2], b.aim[2])],
      dist: Math.exp(lerp(Math.log(held(a)), Math.log(held(b)))) / Math.tan(fov / 2),
      fov,
      yaw: lerp(a.yaw, b.yaw),
      pitch: lerp(a.pitch, b.pitch)
    };
  }
  var PANORAMA = 4;
  function wholeView(width, height, aspect, along = width / 2) {
    const fov = 34 * Math.PI / 180, wide = width / height > PANORAMA;
    const half = wide ? height * 0.75 : Math.max(height / 2, width / 2 / aspect) * (width / height > aspect ? 1.24 : 1.08);
    return { aim: [wide ? along : width / 2, -height / 2, 0], dist: half / Math.tan(fov / 2), fov, yaw: wide ? -0.38 : -0.5, pitch: 0.3 };
  }
  function introWeight(t) {
    const u = Math.max(0, Math.min(1, (t - INTRO.hold) / INTRO.fly));
    return u * u * u * (u * (u * 6 - 15) + 10);
  }
  var OUTRO = { hold: 0.6, fly: 3.2 };
  function outroWeight(t) {
    const u = Math.max(0, Math.min(1, (t - OUTRO.hold) / OUTRO.fly));
    return 1 - u * u * u * (u * (u * 6 - 15) + 10);
  }
  function bulletTime(zoom, most) {
    return Math.max(0, Math.min(1, (zoom - 1) / (most - 1)));
  }

  // src/render/relief.ts
  var WALL = -56;
  var FRONT = 26;
  var BODY = 6;
  var LADDER2 = 4;
  var SKY = -900;
  var SKY_MIDDLE = -520;
  var SKY_NEAR = -260;
  var STANDING = -22;
  var AIR2 = -12;
  var RAIN_FAR = -40;
  var RAIN_NEAR = 44;
  var VIEW = { down: 0.13, towards: 0.09, lean: 0.11 };
  var FINE = 3;
  var LEDGE = 24;
  var AS_WALL = 2;
  var AS_STONE = -1;
  var AS_STANDING = -2;
  var AS_LADDER = -3;
  var AS_WATER = -4;
  var AS_OUT = -5;
  var OUT = { shells: 10, apart: 2 };
  var THICK = { [AS_STANDING]: { slices: 7, apart: 2 }, [AS_STONE]: { slices: 7, apart: 3 } };
  var PLANE_FACES = 1 + THICK[AS_STANDING].slices + 1 + THICK[AS_STONE].slices;
  var VERTEX2 = `
attribute vec3 a_pos; attribute vec2 a_at; attribute float a_shade; attribute vec2 a_fold;
uniform mat4 u_vp;
varying vec2 v_at; varying float v_shade; varying vec2 v_fold; varying float v_depth;
varying vec3 v_pos;
void main() {
  v_pos = a_pos;
  v_at = a_at; v_shade = a_shade; v_fold = a_fold; v_depth = ${FRONT.toFixed(1)} - a_pos.z;
  gl_Position = u_vp * vec4(a_pos, 1.0);
}`;
  var FRAGMENT = `
precision highp float;
uniform sampler2D u_tex;
uniform sampler2D u_ladders;   // the plane of each pixel of the room (src/render/frame.ts, planes)
uniform sampler2D u_holes;     // where the room is open on the sky
uniform float u_open;
uniform float u_water;         // the height of the water's surface in the room, from its top
uniform sampler2D u_painted;   // the room as painted, unlit: what is seen past the game's picture
uniform vec3 u_ambient;
uniform sampler2D u_whole;     // the whole level lit, for the model seen when one comes in
uniform float u_live;          // 1: the game's own picture; less, the whole level in its place
uniform vec3 u_eye;            // where the eye is, in the room
uniform vec4 u_floor;          // the flagstones: times narrower than the slab's stones, a course's depth, a joint's dark, a course set aside
uniform float u_deep;          // how much the stone stands out of itself (0: not at all)
uniform float u_time;
uniform vec2 u_cam;
uniform vec2 u_room;
varying vec2 v_at; varying float v_shade; varying vec2 v_fold; varying float v_depth;
varying vec3 v_pos;
#define LAMPS 16
uniform int u_lamps;           // how many of them there are this picture
uniform vec4 u_lamp[LAMPS];    // where each of the game's lamps is in the room (x, y, z) and how far it reaches
uniform vec3 u_glow[LAMPS];    // its colour, as strong as it is
uniform sampler2D u_shadow;    // the decor's shadow on the wall, a texel a pixel of the room, from u_origin, u_shsize of them
uniform vec2 u_origin; uniform vec2 u_shsize;
uniform sampler2D u_ownWall, u_ownHung, u_ownStone, u_ownStanding;     // each depth's own picture (src/render/frame.ts, own)
uniform float u_owned;         // 1 when they are given
uniform sampler2D u_depths;    // how far each pixel of the room's decor stands out of the wall (an eighth of a pixel a step)
float outAt(vec2 p) { return texture2D(u_depths, (p + 0.5) / u_room).r * 255.0 / 8.0; }
// The light that multiplies the colours at a spot of the room: round it, how the game's lit picture changes as the room
// as painted changes (a slope: the wash the game lays on near a lamp, added, is left out of it). Where the painted room
// hardly changes round the spot, its ratio, softened. From the game's view, or the whole level lit while it is a model.
vec3 lightAt(vec2 p, bool whole) {
  vec3 sp = vec3(0.0), sl = vec3(0.0), spp = vec3(0.0), spl = vec3(0.0);
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 s = floor(p) + vec2(float(i), float(j)) * 2.0 + 0.5, uv = (s - u_cam) / vec2(${VIEW_W.toFixed(1)}, ${VIEW_H.toFixed(1)});
    vec3 here = texture2D(u_painted, s / u_room).rgb;
    vec3 lit = whole ? texture2D(u_whole, clamp(s / u_room, 0.0, 1.0)).rgb : (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? here * u_ambient : texture2D(u_tex, uv).rgb;
    sp += here; sl += lit; spp += here * here; spl += here * lit;
  }
  vec3 mp = sp / 25.0, ml = sl / 25.0, spread = spp / 25.0 - mp * mp, slope = (spl / 25.0 - mp * ml) / max(spread, vec3(0.00001));
  return clamp(mix((ml + 0.1) / (mp + 0.1), slope, smoothstep(0.0003, 0.0015, spread)), 0.0, 3.0);
}
// How much light a face takes from the lamps, as it faces them: a lamp counts as much as it is near and faced.
uniform float u_fade[16];      // how much each of the sixteen nearest lamps counts for the faces (the last ones fading)
float faced(vec3 n) {
  float sum = 0.12;
  for (int i = 0; i < 16; i++) {
    if (i >= u_lamps) break;
    float r = u_lamp[i].w;
    if (r <= 0.0) continue;
    vec3 d = u_lamp[i].xyz - v_pos;
    float q = clamp(1.0 - dot(d, d) / (r * r), 0.0, 1.0);
    sum += u_fade[i] * dot(u_glow[i], vec3(0.33)) * q * q * max(dot(n, normalize(d)), 0.0);
  }
  return sum;
}
void main() {
  vec2 at = v_at;
  float shade = v_shade;
  if (shade < -3.5 && shade > -4.5) {
    // The surface of the water, lying in the depth of the room: near the eye it mirrors the wall high above it,
    // near the wall the wall just above the water; shaken by ripples; tinted as the water is.
    float back = ${(FRONT - WALL).toFixed(1)} - v_depth;
    vec2 seen = vec2(at.x + sin(at.y * 0.33 + v_depth * 0.5 + u_time * 2.4) * 1.5, u_water - 1.0 - (${(FRONT - WALL).toFixed(1)} - back) * 0.8);
    vec3 mirrored = texture2D(u_tex, clamp((seen - u_cam) / vec2(${VIEW_W.toFixed(1)}, ${VIEW_H.toFixed(1)}), 0.0, 1.0)).rgb;
    gl_FragColor = vec4(mix(mirrored * 0.75, vec3(0.08, 0.2, 0.3), 0.5), 1.0);
    return;
  }
  float plane = floor(texture2D(u_ladders, (floor(at) + 0.5) / u_room).r * 255.0 + 0.5);
  float ownOf = 0.0;             // whose own picture this surface reads: 1 the wall, 2 the hung decor, 3 the stone, 4 the standing decor
  float shadow = 0.0;            // how much the decor's shadow darkens this point of the wall
  if (shade < -4.5) {
    // A shell of the decor: it keeps what stands out of the wall this far, lit as its surface slopes there.
    vec2 q = floor(at);
    if (outAt(q) < (-shade - 5.0) * 100.0) discard;
    ownOf = 2.0;
    vec3 slope = normalize(vec3(outAt(q - vec2(1.0, 0.0)) - outAt(q + vec2(1.0, 0.0)), outAt(q + vec2(0.0, 1.0)) - outAt(q - vec2(0.0, 1.0)), 1.6));
    shade = mix(1.0, clamp(faced(slope) / faced(vec3(0.0, 0.0, 1.0)), 0.45, 1.3), min(1.0, u_deep * 1.25));
  }
  else if (shade < 0.0) {
    if (abs(plane + shade) > 0.5) discard;
    // A slice of the stone behind the first: not the top rows of the stone, which would stand up above the floor's top.
    if (plane < 1.5 && -v_shade - plane > 0.01 && abs(texture2D(u_ladders, (floor(at) + vec2(0.0, -5.0) + 0.5) / u_room).r * 255.0 - 1.0) > 0.5) discard;
    shade = 1.0 - 0.55 * (-v_shade - plane) / 0.4;
    ownOf = plane < 1.5 ? 3.0 : plane < 2.5 ? 4.0 : 0.0;
  }
  else if (shade > 1.5) {
    // Where the room is open, the wall is not: the sky far behind shows through.
    if (u_open > 0.5 && texture2D(u_holes, (floor(at) + 0.5) / u_room).a > 0.5) discard;
    // Where something stands in front of the wall (or out of it), the wall behind it is the wall's own picture.
    if (plane > 0.5 || outAt(floor(at)) >= 2.0) {
      ownOf = 1.0;
      // Its own picture says where there is no wall: an opening a ladder or a stone stands before shows the sky behind.
      if (u_owned > 0.5 && texture2D(u_ownWall, (floor(at) + 0.5) / u_room).a < 0.5) discard;
    }
    shade = 1.0;
    // The decor's shadow here, as the shadow pass found it (only round what is seen; none beyond).
    if (u_deep > 0.0) { vec2 sh = (floor(v_at) - u_origin + 0.5) / u_shsize; if (sh.x > 0.0 && sh.y > 0.0 && sh.x < 1.0 && sh.y < 1.0) shadow = texture2D(u_shadow, sh).r; }
  }
  // A window's surround reads the decor hung on the wall; the stone's faces, the stone.
  else if (shade > 1.2) { shade = 1.0; ownOf = 2.0; }
  else ownOf = 3.0;
  float l = length(v_fold);
  // A top is laid in courses of flagstones, seven pixels deep: each reads the heart of its stone's picture (below
  // its bumps, above its ragged underside) and is set aside from the course before, where the stone goes on. The
  // other faces fold the picture to and fro.
  bool top = v_fold.y > 0.0 && abs(v_fold.x) < 0.01 && abs(v_shade - 1.25) > 0.01;
  // A top whose surface is grass (green at its top row) is grass, not flagstones: its blades, in short courses set aside by chance.
  vec3 surface = texture2D(u_painted, (floor(at) + vec2(0.0, 1.0) + 0.5) / u_room).rgb;
  bool grass = top && surface.g > surface.r * 1.15 && surface.g > surface.b * 1.15;
  if (grass) {
    float course = floor(v_depth / 3.0), x = floor(at.x + fract(sin(course * 12.9898) * 43758.5453) * 16.0), y = floor(at.y);
    // The ground's top at that column, near the spot (above it the sky, clear in the room as painted); the blades under it.
    for (int k = -6; k <= 6; k++) if (texture2D(u_painted, (vec2(x, floor(at.y) + float(k)) + 0.5) / u_room).a > 0.5) { y = floor(at.y) + float(k); break; }
    at = vec2(x, y + 1.0 + mod(course, 2.0));
  }
  else if (top) {
    // At half the slab's scale, so that the flagstones are of a size with the bricks of the wall.
    at.x = floor(at.x / 16.0) * 16.0 + mod(at.x * u_floor.x, 16.0);
    at.y += 2.0 + mod(v_depth, u_floor.y) * 5.0 / u_floor.y;      // a course ten pixels deep: seen from so low, it looks about as deep as a stone is wide
    vec2 aside = at + vec2(mod(floor(v_depth / u_floor.y) * u_floor.w, 16.0) - 8.0, 0.0);
    if (abs(texture2D(u_ladders, (floor(aside) + 0.5) / u_room).r * 255.0 - 1.0) < 0.5) at = aside;
  }
  else if (l > 0.0) at += (v_fold / l) * (l - abs(mod(v_depth, 2.0 * l) - l));
  // A face that looks at the eye (the wall, the front of the stone and of the decor): the bright of the painted stone
  // stands out of it, read aside as the eye looks at it aslant.
  if (u_deep > 0.0 && length(v_fold) == 0.0 && (v_shade > 1.5 || abs(v_shade - floor(v_shade + 0.5)) < 0.01)) {
    vec2 r = (floor(at) + 0.5) / u_room;
    float height = dot(texture2D(u_painted, r).rgb, vec3(0.3, 0.59, 0.11)) * 2.2 - 0.5;
    vec3 view = normalize(u_eye - v_pos);
    vec2 shift = vec2(-view.x, view.y) / max(view.z, 0.6) * height * u_deep;
    vec2 moved = at + shift * min(1.0, 2.0 / max(length(shift), 0.0001));
    // Only within its own plane: read from aside, a ladder's rail would take the wall, and the wall the rail.
    float there = floor(texture2D(u_ladders, (floor(moved) + 0.5) / u_room).r * 255.0 + 0.5);
    if (abs(there - (v_shade > 1.5 ? 0.0 : plane)) < 0.5) at = moved;
  }
  vec2 uv = (at - u_cam) / vec2(${VIEW_W.toFixed(1)}, ${VIEW_H.toFixed(1)});
  vec3 c;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) {
    // Past the game's picture: the room as painted, in its ambient light; past the room, the dark.
    vec2 r = at / u_room;
    c = (r.x < 0.0 || r.y < 0.0 || r.x > 1.0 || r.y > 1.0) ? vec3(0.0) : texture2D(u_painted, r).rgb * u_ambient;
  } else c = texture2D(u_tex, uv).rgb;
  // What this surface's own picture holds that the room as painted does not (what stood in front of it is not in it):
  // brought in, lit as the game lit this spot.
  vec3 wholeMore = vec3(0.0);
  if (u_owned > 0.5 && ownOf > 0.5) {
    vec2 r = (floor(at) + 0.5) / u_room;
    // A stone's face whose own picture holds nothing there (a ledge painted with the decor that stands) reads the decor that stands.
    if (ownOf > 2.5 && ownOf < 3.5 && texture2D(u_ownStone, r).a < 0.5) ownOf = 4.0;
    vec3 mine = ownOf < 1.5 ? texture2D(u_ownWall, r).rgb : ownOf < 2.5 ? texture2D(u_ownHung, r).rgb : ownOf < 3.5 ? texture2D(u_ownStone, r).rgb : texture2D(u_ownStanding, r).rgb;
    vec3 d = mine - texture2D(u_painted, r).rgb;
    if (dot(abs(d), vec3(1.0)) > 0.01) {
      c = max(c + d * lightAt(at, false), 0.0);
      if (u_live < 1.0) wholeMore = d * lightAt(at, true);
    }
  }
  c *= 1.0 - shadow;
  if (u_live < 1.0) c = mix(max(texture2D(u_whole, clamp(at / u_room, 0.0, 1.0)).rgb + wholeMore, 0.0), c, u_live);
  vec3 sheen = vec3(0.0);
  // Where a floor meets the wall, the light gathers less: a face that goes into the depth darkens towards the wall.
  if (length(v_fold) > 0.0) {
    // A face that goes into the depth takes the colour of the face in front of it, lit as it faces the lamps: what
    // it takes against what the face in front takes, at this very point.
    vec3 n = abs(v_fold.y) > 0.0 ? vec3(0.0, sign(v_fold.y), 0.0) : vec3(-sign(v_fold.x), 0.0, 0.0);
    shade = clamp(faced(n) / faced(vec3(0.0, 0.0, 1.0)), 0.22, 1.5) * (v_shade > 0.9 ? 1.0 : 0.85);
    // Where a floor meets the wall, the light gathers less.
    c *= mix(1.0, 0.5, smoothstep(0.5, 1.0, v_depth / ${(FRONT - WALL).toFixed(1)}));
    // A joint between two courses of flagstones.
    if (top && !grass) c *= 1.0 - u_floor.z * step(mod(v_depth, u_floor.y), 1.2);
    // The top of a floor, worn smooth: it mirrors the wall above it (near the wall what is just above the floor, near
    // the eye what is higher), the more as that is bright; a little shaken, as stone is not glass.
    if (n.y > 0.5 && u_live > 0.5 && !grass) {
      vec2 seen = vec2(v_at.x + sin(v_at.x * 0.9 + v_depth * 0.7) * 0.8, v_at.y - 2.0 - (${(FRONT - WALL).toFixed(1)} - v_depth) * 1.3);
      vec2 m = (seen - u_cam) / vec2(${VIEW_W.toFixed(1)}, ${VIEW_H.toFixed(1)});
      if (m.x > 0.0 && m.y > 0.0 && m.x < 1.0 && m.y < 1.0) {
        vec3 above = texture2D(u_tex, m).rgb;
        sheen = above * smoothstep(0.22, 0.75, dot(above, vec3(0.3, 0.59, 0.11))) * 0.42 * min(1.0, u_deep * 2.0);
      }
    }
  }
  gl_FragColor = vec4(c * shade + sheen, 1.0);
}`;
  var LAYER_VERTEX = `
attribute vec3 a_pos; attribute vec2 a_at;
uniform mat4 u_vp; uniform float u_glass;
varying vec2 v_uv;
void main() { v_uv = a_at; gl_Position = u_glass > 0.5 ? vec4(a_pos.xy, 0.0, 1.0) : u_vp * vec4(a_pos, 1.0); }`;
  var LAYER_FRAGMENT = `
precision mediump float;
uniform sampler2D u_tex;
uniform float u_alpha;
varying vec2 v_uv;
void main() { gl_FragColor = texture2D(u_tex, v_uv) * u_alpha; }`;
  var DUST_VERTEX = `
attribute vec3 a_pos; attribute vec2 a_at; attribute float a_size;
uniform mat4 u_vp;
varying vec2 v_at; varying float v_size;
void main() { v_at = a_at; v_size = a_size; gl_Position = u_vp * vec4(a_pos, 1.0); gl_PointSize = a_size * ${FINE.toFixed(1)}; }`;
  var DUST_FRAGMENT = `
precision mediump float;
uniform sampler2D u_tex; uniform vec2 u_cam;
varying vec2 v_at; varying float v_size;
void main() {
  vec3 light = texture2D(u_tex, clamp((v_at - u_cam) / vec2(${VIEW_W.toFixed(1)}, ${VIEW_H.toFixed(1)}), 0.0, 1.0)).rgb;
  float lit = smoothstep(0.22, 0.85, dot(light, vec3(0.3, 0.59, 0.11)));
  gl_FragColor = vec4(mix(vec3(1.0, 0.78, 0.5), light, 0.35) * lit * (0.55 + 0.25 * v_size), 1.0);
}`;
  var POST_VERTEX = `
attribute vec3 a_pos;
varying vec2 v_uv;
void main() { v_uv = a_pos.xy * 0.5 + 0.5; gl_Position = vec4(a_pos.xy, 0.0, 1.0); }`;
  var POST_FRAGMENT = `
precision highp float;
uniform sampler2D u_tex; uniform vec2 u_px; uniform float u_amount; uniform float u_focus;
varying vec2 v_uv;
void main() {
  float r = u_amount * 12.0 * smoothstep(0.14, 0.5, abs(v_uv.y - u_focus));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 32; i++) {
    float k = float(i) + 0.5;
    sum += texture2D(u_tex, v_uv + vec2(cos(k * 2.39996), sin(k * 2.39996)) * sqrt(k / 32.0) * r * u_px).rgb;
  }
  vec3 c = sum / 32.0;
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  gl_FragColor = vec4(max(mix(vec3(l), c, 1.0 + 0.3 * u_amount), 0.0), 1.0);
}`;
  var SHADOW_FRAGMENT = `
precision highp float;
uniform sampler2D u_depths; uniform vec2 u_room; uniform vec2 u_origin; uniform float u_deep; uniform int u_lamps;
#define LAMPS 16
uniform vec4 u_lamp[LAMPS]; uniform vec3 u_glow[LAMPS];
float outAt(vec2 p) { return texture2D(u_depths, (p + 0.5) / u_room).r * 255.0 / 8.0; }
void main() {
  vec2 p = u_origin + floor(gl_FragCoord.xy) + 0.5;
  vec3 v_pos = vec3(p.x, -p.y, ${WALL.toFixed(1)});
  float shadow = 0.0;
    // The decor's shadows on the wall. Every lamp that lights this point is asked: from the point towards the lamp, the
    // light rises from the wall to the lamp; what stands out of the wall higher than the light there is in its way
    // (the nearer, the darker). The point keeps the share of its light that reaches it; a little comes from all round.
    // Only near decor that stands out (the depth map's green says where, within 54 px): elsewhere no shadow can fall.
    if (u_deep > 0.0 && outAt(floor(p)) < 1.0 && texture2D(u_depths, (floor(p) + 0.5) / u_room).g > 0.5) {
      float got = 0.12, would = 0.12;
      for (int i = 0; i < LAMPS; i++) {
        if (i >= u_lamps) break;
        float r = u_lamp[i].w;
        if (r <= 0.0) continue;
        vec3 d = u_lamp[i].xyz - v_pos;
        float q = clamp(1.0 - dot(d, d) / (r * r), 0.0, 1.0), lit = dot(u_glow[i], vec3(0.33)) * q * q;
        if (lit < 0.004) continue;
        vec2 to = vec2(d.x, -d.y);
        float far = length(to), seen = 1.0;
        vec2 way = to / max(far, 0.001);
        // A lamp that lights this point hardly at all is not asked: its shadow fades out below that, without a jump.
        float asked = smoothstep(0.008, 0.03, lit);
        if (asked > 0.0) for (int k = 1; k <= 8; k++) {
          float t = float(k) * 6.0;
          if (t > far) break;
          if (outAt(floor(p + way * t)) > 1.0 + t * max(d.z, 4.0) / far) { seen = mix(1.0, t / 54.0, asked); break; }
        }
        would += lit; got += lit * seen;
      }
      shadow = (1.0 - got / would) * 0.85 * min(1.0, u_deep * 1.25);
    }
  gl_FragColor = vec4(shadow, 0.0, 0.0, 1.0);
}`;
  var DUST = 260;
  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2), r = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * r, -1, 0, 0, 2 * far * near * r, 0];
  }
  var sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  var cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  var norm = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]);
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  function lookAt(e, c, up) {
    const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
  }
  function mul(a, b) {
    const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
  }
  var NICHE_FACE = 1.25;
  var NICHE = { glass: [56, 62, 86, 132], rim: 8 };
  function shells(depths, W, H) {
    const out = [], S = 32;
    for (let ty = 0; ty < H; ty += S) for (let tx = 0; tx < W; tx += S) {
      let any = false;
      for (let y = ty; y < Math.min(H, ty + S) && !any; y++) for (let x = tx; x < Math.min(W, tx + S); x++) if (depths[(y * W + x) * 4] > 0) {
        any = true;
        break;
      }
      if (!any) continue;
      const x0 = tx, x1 = Math.min(W, tx + S), y0 = ty, y1 = Math.min(H, ty + S);
      for (let j = 1; j <= OUT.shells; j++) {
        const z = WALL + j * OUT.apart, shade = AS_OUT - j * OUT.apart / 100, c = [[x0, -y1, z], [x1, -y1, z], [x1, -y0, z], [x0, -y0, z]], a = [[x0, y1], [x1, y1], [x1, y0], [x0, y0]];
        for (const i of [0, 1, 2, 0, 2, 3]) out.push(c[i][0], c[i][1], c[i][2], a[i][0], a[i][1], shade, 0, 0);
      }
    }
    return out;
  }
  function blocks(grid, water = 0, windows = []) {
    const out = [];
    const face = (corners, at, shade, fold = [0, 0]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) out.push(corners[i][0], corners[i][1], corners[i][2], at[i][0], at[i][1], shade, fold[0], fold[1]);
    };
    const W = grid.cols * TILE, H = grid.rows * TILE, F = TILE - 1;
    const D = (FRONT - WALL) / 5, zf = WALL + D;
    for (const w of windows) {
      const ix0 = w.x + NICHE.glass[0], iy0 = w.y + NICHE.glass[1], ix1 = w.x + NICHE.glass[2], iy1 = w.y + NICHE.glass[3];
      const ox0 = ix0 - NICHE.rim, oy0 = iy0 - NICHE.rim, ox1 = ix1 + NICHE.rim, oy1 = iy1 + NICHE.rim;
      const front = (x0, y0, x1, y1) => face([[x0, -y1, zf], [x1, -y1, zf], [x1, -y0, zf], [x0, -y0, zf]], [[x0, y1], [x1, y1], [x1, y0], [x0, y0]], NICHE_FACE);
      front(ox0, oy0, ox1, iy0);
      front(ox0, iy1, ox1, oy1);
      front(ox0, iy0, ix0, iy1);
      front(ix1, iy0, ox1, iy1);
      const side = (ax, ay, bx, by, fold) => face([[ax, -ay, zf], [bx, -by, zf], [bx, -by, WALL], [ax, -ay, WALL]], [[ax, ay], [bx, by], [bx, by], [ax, ay]], NICHE_FACE, fold);
      side(ix0, iy0, ix0, iy1, [-D, 0]);
      side(ix1, iy0, ix1, iy1, [D, 0]);
      side(ix0, iy0, ix1, iy0, [0, -D]);
      side(ix0, iy1, ix1, iy1, [0, D]);
      side(ox0, oy0, ox0, oy1, [D, 0]);
      side(ox1, oy0, ox1, oy1, [-D, 0]);
      side(ox0, oy0, ox1, oy0, [0, D]);
      side(ox0, oy1, ox1, oy1, [0, -D]);
    }
    const sheet3 = (z, as) => face([[0, -H, z], [W, -H, z], [W, 0, z], [0, 0, z]], [[0, H], [W, H], [W, 0], [0, 0]], as);
    sheet3(WALL, AS_WALL);
    for (const [front, as] of [[STANDING + 6, AS_STANDING], [LADDER2, AS_LADDER], [FRONT, AS_STONE]]) {
      const thick = THICK[as];
      if (!thick) {
        sheet3(front, as);
        continue;
      }
      for (let i = 0; i < thick.slices; i++) sheet3(front - i * thick.apart, as - 0.4 * i / thick.slices);
    }
    for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) {
      const x0 = c * TILE, x1 = x0 + TILE, top = r * TILE, bottom = top + TILE;
      if (grid.platformAt(c, r)) {
        const t2 = 5, low = top + t2, back = FRONT - LEDGE;
        face([[x0, -low, FRONT], [x1, -low, FRONT], [x1, -top, FRONT], [x0, -top, FRONT]], [[x0, low], [x1, low], [x1, top], [x0, top]], 1);
        face([[x0, -top, FRONT], [x1, -top, FRONT], [x1, -top, back], [x0, -top, back]], [[x0, top + 1], [x1, top + 1], [x1, top + 1], [x0, top + 1]], 0.92, [0, 1]);
        face([[x0, -low, back], [x1, -low, back], [x1, -low, FRONT], [x0, -low, FRONT]], [[x0, low], [x1, low], [x1, low], [x0, low]], 0.45, [0, -(t2 - 1)]);
        face([[x1, -low, back], [x0, -low, back], [x0, -top, back], [x1, -top, back]], [[x1, low], [x0, low], [x0, top], [x1, top]], 0.45);
        continue;
      }
      if (!grid.solidAt(c, r)) continue;
      if (r > 0 && !grid.solidAt(c, r - 1)) face([[x0, -top, FRONT], [x1, -top, FRONT], [x1, -top, WALL], [x0, -top, WALL]], [[x0, top], [x1, top], [x1, top], [x0, top]], 0.92, [0, F]);
      if (r < grid.rows - 1 && !grid.solidAt(c, r + 1)) face([[x0, -bottom, WALL], [x1, -bottom, WALL], [x1, -bottom, FRONT], [x0, -bottom, FRONT]], [[x0, bottom], [x1, bottom], [x1, bottom], [x0, bottom]], 0.45, [0, -F]);
      if (c > 0 && !grid.solidAt(c - 1, r)) face([[x0, -bottom, WALL], [x0, -bottom, FRONT], [x0, -top, FRONT], [x0, -top, WALL]], [[x0, bottom], [x0, bottom], [x0, top], [x0, top]], 0.62, [F, 0]);
      if (c < grid.cols - 1 && !grid.solidAt(c + 1, r)) face([[x1, -bottom, FRONT], [x1, -bottom, WALL], [x1, -top, WALL], [x1, -top, FRONT]], [[x1, bottom], [x1, bottom], [x1, top], [x1, top]], 0.62, [-F, 0]);
    }
    if (water > 0) face([[0, -water, FRONT], [W, -water, FRONT], [W, -water, WALL], [0, -water, WALL]], [[0, water], [W, water], [W, water], [0, water]], AS_WATER);
    const t = grid.terrain, STEP2 = 2;
    if (t) for (let x = 0; x + STEP2 < t.length; x += STEP2) {
      const y0 = t[x], y1 = t[x + STEP2];
      if (Number.isNaN(y0) || Number.isNaN(y1)) continue;
      const c = Math.floor(x / TILE);
      let r = Math.floor(Math.max(y0, y1) / TILE);
      while (r < grid.rows && !grid.solidAt(c, r)) r++;
      const base = r * TILE, xa = x, xb = x + STEP2;
      face([[xa, -y0, FRONT], [xb, -y1, FRONT], [xb, -y1, WALL], [xa, -y0, WALL]], [[xa, y0], [xb, y1], [xb, y1], [xa, y0]], 0.92, [0, 12]);
    }
    return out;
  }
  function ladderMask(grid) {
    const canvas2 = Object.assign(document.createElement("canvas"), { width: grid.cols * TILE, height: grid.rows * TILE });
    const k = canvas2.getContext("2d");
    for (let row = 0; row < grid.rows; row++) for (let c = 0; c < grid.cols; c++) {
      if (!grid.ladderAt(c, row)) continue;
      const x = c * TILE, y = row * TILE, leftRail = !grid.ladderAt(c - 1, row);
      const rx = leftRail ? x + 2 : x + TILE - 5, sx = leftRail ? x + 5 : x;
      k.fillStyle = "#f00";
      k.fillRect(rx, y, 3, TILE);
      k.fillStyle = "#0f0";
      for (const ry of [3, 11]) k.fillRect(sx, y + ry, TILE - 5, 2);
    }
    return canvas2;
  }
  var Relief = class {
    ok = true;
    on = false;
    drew = false;
    canvas;
    /** Where the game draws its layers while the relief is on. */
    layers;
    gl;
    room;
    time = 0;
    paintedTex;
    paintedFrom = null;
    holes = null;
    ladders = null;
    flat;
    /** The little film being played, if any: coming in (how long since it began, whether a key hurries it). */
    cinema = null;
    /** A view set from outside (a film made of the game): used instead of the game's, as long as it is set. */
    directed = null;
    wholeTex = null;
    wholeFrom = null;
    /** The whole level lit, for coming in (Stage.paintLitRoom). */
    whole = null;
    tex;
    quad;
    footTex;
    stone = null;
    k = 0;
    still = 0;
    // how long the hero has stood still: the view drifts round the room
    dust = [];
    dustProgram;
    dustBuf;
    lean = 0;
    towards = 0;
    side = 0;
    // which way the view turns round a finishing blow                  // where the hero is on the screen, from -1 (left) to 1 (right), eased
    look = [0, 0];
    lookTo = [0, 0];
    stayed = [];
    // the lamps of the last picture, and for how many pictures each has stayed where it is
    /** The flagstones of the floors' tops: times narrower than the slab's stones, a course's depth (px), a joint's dark (0 to 1), a course set aside from the one before (px). */
    floor = { narrow: 0.5, course: 22, joint: 0.48, aside: 9 };
    // set by eye, in the game
    depthsTex = null;
    ownTex = null;
    // each depth's own picture, for the level they were made for
    shellsOf = null;
    // the decor's shells, from its depth map
    /** How many lamps the shader takes (as many as the graphics card allows, at most 64). */
    lampCount = 16;
    // the room's depth map (how far its decor stands out of the wall)
    /** Where the room is drawn first when it is photographed as a model (made when first wanted). */
    post = null;
    constructor(host) {
      this.canvas = Object.assign(document.createElement("canvas"), { width: VIEW_W * FINE, height: VIEW_H * FINE });
      Object.assign(this.canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", imageRendering: "auto", display: "none", pointerEvents: "none" });
      host.appendChild(this.canvas);
      const make = () => Object.assign(document.createElement("canvas"), { width: VIEW_W, height: VIEW_H });
      this.layers = { room: make(), bodies: make(), sky: make(), skyMiddle: make(), skyNear: make(), air: make(), water: make(), rainFar: make(), rainNear: make(), glow: make(), shine: make() };
      const gl = this.canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: true, preserveDrawingBuffer: true, stencil: true });
      if (!gl) throw new Error("no WebGL");
      this.gl = gl;
      const program = (vs, fs) => {
        const p = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
          const s = gl.createShader(type);
          gl.shaderSource(s, src);
          gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
          gl.attachShader(p, s);
        }
        gl.bindAttribLocation(p, 0, "a_pos");
        gl.bindAttribLocation(p, 1, "a_at");
        gl.bindAttribLocation(p, 2, "a_shade");
        gl.bindAttribLocation(p, 3, "a_fold");
        gl.bindAttribLocation(p, 2, "a_size");
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "program");
        return p;
      };
      this.lampCount = Math.max(16, Math.min(48, Math.floor((gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) - 40) / 2)));
      const rp = program(VERTEX2, FRAGMENT.replace("#define LAMPS 16", `#define LAMPS ${this.lampCount}`)), fp = program(LAYER_VERTEX, LAYER_FRAGMENT), dp = program(DUST_VERTEX, DUST_FRAGMENT);
      this.dustProgram = { p: dp, vp: gl.getUniformLocation(dp, "u_vp"), cam: gl.getUniformLocation(dp, "u_cam") };
      this.dustBuf = gl.createBuffer();
      this.room = {
        p: rp,
        vp: gl.getUniformLocation(rp, "u_vp"),
        cam: gl.getUniformLocation(rp, "u_cam"),
        size: gl.getUniformLocation(rp, "u_room"),
        ladders: gl.getUniformLocation(rp, "u_ladders"),
        tex: gl.getUniformLocation(rp, "u_tex"),
        holes: gl.getUniformLocation(rp, "u_holes"),
        open: gl.getUniformLocation(rp, "u_open"),
        water: gl.getUniformLocation(rp, "u_water"),
        time: gl.getUniformLocation(rp, "u_time"),
        painted: gl.getUniformLocation(rp, "u_painted"),
        ambient: gl.getUniformLocation(rp, "u_ambient"),
        whole: gl.getUniformLocation(rp, "u_whole"),
        live: gl.getUniformLocation(rp, "u_live"),
        lamp: gl.getUniformLocation(rp, "u_lamp[0]"),
        glow: gl.getUniformLocation(rp, "u_glow[0]"),
        eye: gl.getUniformLocation(rp, "u_eye"),
        count: gl.getUniformLocation(rp, "u_lamps"),
        fade: gl.getUniformLocation(rp, "u_fade[0]"),
        deep: gl.getUniformLocation(rp, "u_deep"),
        depths: gl.getUniformLocation(rp, "u_depths"),
        owned: gl.getUniformLocation(rp, "u_owned"),
        ownWall: gl.getUniformLocation(rp, "u_ownWall"),
        ownHung: gl.getUniformLocation(rp, "u_ownHung"),
        ownStone: gl.getUniformLocation(rp, "u_ownStone"),
        ownStanding: gl.getUniformLocation(rp, "u_ownStanding"),
        shadow: gl.getUniformLocation(rp, "u_shadow"),
        origin: gl.getUniformLocation(rp, "u_origin"),
        shsize: gl.getUniformLocation(rp, "u_shsize"),
        floor: gl.getUniformLocation(rp, "u_floor")
      };
      this.paintedTex = gl.createTexture();
      this.flat = { p: fp, vp: gl.getUniformLocation(fp, "u_vp"), glass: gl.getUniformLocation(fp, "u_glass"), alpha: gl.getUniformLocation(fp, "u_alpha") };
      const tex = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        return t;
      };
      this.tex = { room: tex(), bodies: tex(), glass: tex(), sky: tex(), skyMiddle: tex(), skyNear: tex(), air: tex(), water: tex(), rainFar: tex(), rainNear: tex(), glow: tex(), shine: tex() };
      this.quad = gl.createBuffer();
      const foot = Object.assign(document.createElement("canvas"), { width: 32, height: 16 }), fk = foot.getContext("2d");
      const fall = fk.createRadialGradient(16, 8, 0, 16, 8, 16);
      fall.addColorStop(0, "rgba(0,0,0,0.72)");
      fall.addColorStop(0.6, "rgba(0,0,0,0.38)");
      fall.addColorStop(1, "rgba(0,0,0,0)");
      fk.setTransform(1, 0, 0, 0.5, 0, 4);
      fk.fillStyle = fall;
      fk.fillRect(0, 0, 32, 32);
      this.footTex = tex();
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, foot);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      this.canvas.addEventListener("webglcontextlost", () => {
        this.ok = false;
      });
      addEventListener("mousemove", (e) => {
        this.lookTo = [(e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2];
      });
    }
    upload(t, from) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    }
    attribs(stride, three) {
      const gl = this.gl;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 12);
      if (three) {
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 20);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 24);
      } else {
        gl.disableVertexAttribArray(2);
        gl.disableVertexAttribArray(3);
      }
    }
    /** The frame the game has just drawn in layers (the glass: what is left on its own canvas), set in depth. */
    draw(grid, camX, camY, heroVx, heroX, glass2, elapsed, openings, planes, water, painted, closing = null, rain = false, feet = [], lamps = [], windows = [], depths = null, own = null) {
      const gl = this.gl, dt = Math.min(0.1, Math.max(0, elapsed));
      if (!this.stone || this.stone.grid !== grid) {
        const data = blocks(grid, water, windows), buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        this.stone = { grid, buf, n: data.length / 8 };
        this.ladders ??= gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.ladders);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, planes);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        this.depthsTex ??= gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.depthsTex);
        if (depths) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, depths);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      }
      this.upload(this.tex.room, this.layers.room);
      this.upload(this.tex.bodies, this.layers.bodies);
      this.upload(this.tex.shine, this.layers.shine);
      this.upload(this.tex.glass, glass2);
      this.upload(this.tex.air, this.layers.air);
      if (water > 0) this.upload(this.tex.water, this.layers.water);
      if (rain) {
        this.upload(this.tex.rainFar, this.layers.rainFar);
        this.upload(this.tex.rainNear, this.layers.rainNear);
      }
      this.upload(this.tex.glow, this.layers.glow);
      if (this.paintedFrom !== painted.room) {
        gl.bindTexture(gl.TEXTURE_2D, this.paintedTex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, painted.room);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        this.paintedFrom = painted.room;
      }
      this.time += dt;
      if (openings) {
        this.upload(this.tex.sky, this.layers.sky);
        this.upload(this.tex.skyMiddle, this.layers.skyMiddle);
        this.upload(this.tex.skyNear, this.layers.skyNear);
        if (!this.holes || this.holes.from !== openings) {
          const t = this.holes?.tex ?? gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, openings);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
          this.holes = { from: openings, tex: t };
        }
      }
      this.k = easeRelief(this.k, this.on, dt);
      const turn = closing ? bulletTime(closing.zoom, 1.5) : 0;
      if (this.cinema) {
        this.cinema.t += dt * (this.cinema.hurry ? INTRO.hurry : 1);
        if (!this.cinema.out && this.cinema.t >= INTRO.hold + INTRO.fly) this.cinema = null;
      }
      const live = this.cinema ? this.cinema.out ? outroWeight(this.cinema.t) : introWeight(this.cinema.t) : 1;
      const e = Math.max(this.k * this.k * (3 - 2 * this.k), turn);
      this.lean += (heroVx / 165 - this.lean) * Math.min(1, dt * 1.2);
      this.look = this.look.map((v, i) => v + (this.lookTo[i] - v) * Math.min(1, dt * 3));
      this.still = Math.abs(heroVx) < 4 ? this.still + dt : 0;
      const drift = Math.min(1, Math.max(0, (this.still - 2.5) / 4)), wander = drift * drift * (3 - 2 * drift);
      const aim = [camX + VIEW_W / 2, -(camY + VIEW_H / 2), 0];
      let fov = viewFov(e);
      let dist = VIEW_H / 2 / Math.tan(fov / 2);
      if (closing) {
        const pull = 1 - 1 / closing.zoom;
        aim[0] += (closing.x - aim[0]) * pull;
        aim[1] += (-closing.y - aim[1]) * pull;
        dist /= closing.zoom;
      }
      this.towards += (Math.max(-1, Math.min(1, (heroX - aim[0]) / (VIEW_W / 2))) - this.towards) * Math.min(1, dt * 0.8);
      if (closing && turn > 0 && !this.side) this.side = closing.x >= aim[0] ? 1 : -1;
      if (!closing) this.side = 0;
      let yaw = e * (this.lean * VIEW.lean + this.towards * VIEW.towards + this.look[0] * 0.14 + wander * 0.1 * Math.sin(this.time * 0.23)) + turn * 0.42 * this.side;
      let pitch = e * (VIEW.down + this.look[1] * 0.08 + wander * 0.05 * Math.sin(this.time * 0.17 + 1)) + turn * 0.05;
      const target = [aim[0], aim[1], aim[2]];
      if (live < 1 && this.whole) {
        const W = grid.cols * TILE, far = heroX < W / 2 ? W - VIEW_W : VIEW_W, run2 = this.cinema && !this.cinema.out ? Math.min(1, this.cinema.t / (INTRO.hold + INTRO.fly)) : 1;
        const model2 = wholeView(W, grid.rows * TILE, VIEW_W / VIEW_H, far + (heroX - far) * run2 * run2 * (3 - 2 * run2));
        model2.yaw += this.cinema?.out ? 0.12 + 0.22 * Math.sin(this.cinema.t * 0.2) : 0.12 * Math.min(1, this.cinema ? this.cinema.t / (INTRO.hold + INTRO.fly) : 1);
        const p = mixPose(model2, { aim, dist, fov, yaw, pitch }, live);
        aim[0] = p.aim[0];
        aim[1] = p.aim[1];
        aim[2] = p.aim[2];
        dist = p.dist;
        fov = p.fov;
        yaw = p.yaw;
        pitch = p.pitch;
      }
      if (this.directed) {
        const p = this.directed;
        aim[0] = p.aim[0];
        aim[1] = p.aim[1];
        aim[2] = p.aim[2];
        dist = p.dist;
        fov = p.fov;
        yaw = p.yaw;
        pitch = p.pitch;
      }
      const eye = [aim[0] + Math.sin(yaw) * dist * Math.cos(pitch), aim[1] + Math.sin(pitch) * dist, aim[2] + Math.cos(yaw) * dist * Math.cos(pitch)];
      const vp = mul(perspective(fov, VIEW_W / VIEW_H, Math.max(10, dist - 1500), Math.max(4e4, dist + 4e3)), lookAt(eye, aim, [0, 1, 0]));
      const model = this.whole && live < 1 ? Math.pow(1 - live, 1.5) : 0;
      if (model > 0.01) gl.bindFramebuffer(gl.FRAMEBUFFER, this.photograph().fb);
      gl.viewport(0, 0, VIEW_W * FINE, VIEW_H * FINE);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      if (openings) {
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(this.flat.p);
        gl.uniformMatrix4fv(this.flat.vp, false, vp);
        gl.uniform1f(this.flat.glass, 0);
        gl.uniform1f(this.flat.alpha, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        const framed = live < 1 && !!this.whole;
        if (framed) {
          const rw = grid.cols * TILE, rh = -grid.rows * TILE;
          gl.enable(gl.STENCIL_TEST);
          gl.stencilFunc(gl.ALWAYS, 1, 255);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
          gl.colorMask(false, false, false, false);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, rh, WALL, 0, 1, rw, rh, WALL, 1, 1, rw, 0, WALL, 1, 0, 0, rh, WALL, 0, 1, rw, 0, WALL, 1, 0, 0, 0, WALL, 0, 0]), gl.DYNAMIC_DRAW);
          this.attribs(20, false);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
          gl.colorMask(true, true, true, true);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        }
        for (const [z, t] of [[SKY, this.tex.sky], [SKY_MIDDLE, this.tex.skyMiddle], [SKY_NEAR, this.tex.skyNear]]) {
          const ray = [aim[0] - eye[0], aim[1] - eye[1], aim[2] - eye[2]], along = (z - eye[2]) / ray[2], cx = eye[0] + ray[0] * along, cy = eye[1] + ray[1] * along;
          const half = Math.hypot(ray[0], ray[1], ray[2]) * along * Math.tan(fov / 2) * (1 + 0.15 * e), wide = half * VIEW_W / VIEW_H;
          const sx0 = cx - wide, sx1 = cx + wide, sy0 = cy + half, sy1 = cy - half;
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([sx0, sy1, z, 0, 1, sx1, sy1, z, 1, 1, sx1, sy0, z, 1, 0, sx0, sy1, z, 0, 1, sx1, sy0, z, 1, 0, sx0, sy0, z, 0, 0]), gl.DYNAMIC_DRAW);
          this.attribs(20, false);
          gl.bindTexture(gl.TEXTURE_2D, t);
          if (framed) {
            gl.stencilFunc(gl.EQUAL, 1, 255);
            gl.uniform1f(this.flat.alpha, 1);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
            if (live > 0.03) {
              gl.stencilFunc(gl.NOTEQUAL, 1, 255);
              gl.uniform1f(this.flat.alpha, live * live);
              gl.drawArrays(gl.TRIANGLES, 0, 6);
            }
          } else gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
        gl.disable(gl.STENCIL_TEST);
        gl.uniform1f(this.flat.alpha, 1);
        gl.disable(gl.BLEND);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(this.room.p);
      gl.uniformMatrix4fv(this.room.vp, false, vp);
      gl.uniform2f(this.room.cam, camX, camY);
      gl.uniform2f(this.room.size, grid.cols * TILE, grid.rows * TILE);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.stone.buf);
      this.attribs(32, true);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.ladders);
      gl.uniform1i(this.room.ladders, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.holes && openings ? this.holes.tex : this.ladders);
      gl.uniform1i(this.room.holes, 2);
      gl.uniform1f(this.room.open, openings ? 1 : 0);
      gl.uniform1f(this.room.water, water);
      gl.uniform1f(this.room.time, this.time);
      if (this.whole && this.whole !== this.wholeFrom) {
        this.wholeTex ??= gl.createTexture();
        gl.activeTexture(gl.TEXTURE5);
        gl.bindTexture(gl.TEXTURE_2D, this.wholeTex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.whole);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        this.wholeFrom = this.whole;
      }
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, this.wholeTex ?? this.paintedTex);
      gl.uniform1i(this.room.whole, 5);
      gl.uniform1f(this.room.live, this.whole ? live : 1);
      gl.uniform3f(this.room.eye, eye[0], eye[1], eye[2]);
      gl.uniform1f(this.room.deep, 0.8 * e);
      gl.uniform4f(this.room.floor, this.floor.narrow, this.floor.course, this.floor.joint, this.floor.aside);
      const before = this.stayed;
      this.stayed = lamps.map((l) => {
        const was = before.find((p) => Math.hypot(p.x - l.x, p.y - l.y) < 8);
        return { x: l.x, y: l.y, frames: was ? was.frames + 1 : 0 };
      });
      const still = new Map(lamps.map((l, i) => [l, this.stayed[i].frames >= 30]));
      const hung = (l) => !!l.cool || l.radius >= 110 && !!still.get(l);
      const seen = (l) => live < 1 || l.x + l.radius * 1.25 > camX - 64 && l.x - l.radius * 1.25 < camX + VIEW_W + 64 && l.y + l.radius * 1.25 > camY - 64 && l.y - l.radius * 1.25 < camY + VIEW_H + 64;
      const near = lamps.filter(seen).sort((a, b) => Math.hypot(a.x - aim[0], -a.y - aim[1]) - Math.hypot(b.x - aim[0], -b.y - aim[1])).slice(0, this.lampCount);
      const where = new Float32Array(this.lampCount * 4), glow = new Float32Array(this.lampCount * 3);
      near.forEach((l, i) => {
        where.set([l.x, -l.y, l.cool ? WALL + 30 : hung(l) ? WALL + 16 : BODY + 8, l.radius * 1.25], i * 4);
        glow.set([l.color[0] / 255 * l.strength, l.color[1] / 255 * l.strength, l.color[2] / 255 * l.strength], i * 3);
      });
      const shadows = this.castShadows(camX, camY, where, glow, near.length, 0.8 * e, grid.cols * TILE, grid.rows * TILE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, model > 0.01 ? this.photograph().fb : null);
      gl.viewport(0, 0, VIEW_W * FINE, VIEW_H * FINE);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(this.room.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.stone.buf);
      this.attribs(32, true);
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, shadows.tex);
      gl.uniform1i(this.room.shadow, 7);
      gl.uniform2f(this.room.origin, shadows.origin[0], shadows.origin[1]);
      gl.uniform2f(this.room.shsize, shadows.size[0], shadows.size[1]);
      gl.uniform4fv(this.room.lamp, where);
      gl.uniform3fv(this.room.glow, glow);
      gl.uniform1i(this.room.count, near.length);
      const away = near.map((l) => Math.hypot(l.x - aim[0], -l.y - aim[1])), last = away.length > 16 ? away[16] : Infinity, keep = away.length > 11 ? away[11] : 0;
      gl.uniform1fv(this.room.fade, new Float32Array(16).map((_, i) => i < 12 || last === Infinity ? 1 : Math.max(0, Math.min(1, (last - (away[i] ?? last)) / Math.max(1, last - keep)))));
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, this.paintedTex);
      gl.uniform1i(this.room.painted, 3);
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, this.depthsTex);
      gl.uniform1i(this.room.depths, 6);
      gl.uniform3f(this.room.ambient, painted.ambient[0] / 255, painted.ambient[1] / 255, painted.ambient[2] / 255);
      const owned = !!own && gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) >= 12;
      if (owned && this.ownTex?.from !== own) {
        const tex = this.ownTex?.tex ?? [0, 1, 2, 3].map(() => gl.createTexture());
        [own.wall, own.hung, own.stone, own.standing].forEach((picture, i) => {
          gl.bindTexture(gl.TEXTURE_2D, tex[i]);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        });
        this.ownTex = { from: own, tex };
      }
      gl.uniform1f(this.room.owned, owned ? 1 : 0);
      if (owned && this.ownTex) [this.room.ownWall, this.room.ownHung, this.room.ownStone, this.room.ownStanding].forEach((at2, i) => {
        gl.activeTexture(gl.TEXTURE8 + i);
        gl.bindTexture(gl.TEXTURE_2D, this.ownTex.tex[i]);
        gl.uniform1i(at2, 8 + i);
      });
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.room);
      gl.uniform1i(this.room.tex, 0);
      gl.drawArrays(gl.TRIANGLES, 0, this.stone.n);
      if (depths && this.shellsOf?.from !== depths) {
        const data = shells(depths.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, depths.width, depths.height).data, depths.width, depths.height);
        const buf = this.shellsOf?.buf ?? gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        this.shellsOf = { from: depths, buf, n: data.length / 8 };
      }
      if (depths && this.shellsOf && this.shellsOf.n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.shellsOf.buf);
        this.attribs(32, true);
        gl.drawArrays(gl.TRIANGLES, 0, this.shellsOf.n);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.flat.p);
      gl.uniformMatrix4fv(this.flat.vp, false, vp);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      const x0 = camX, x1 = camX + VIEW_W, y0 = -camY, y1 = -(camY + VIEW_H);
      const at = (z) => new Float32Array([x0, y1, z, 0, 1, x1, y1, z, 1, 1, x1, y0, z, 1, 0, x0, y1, z, 0, 1, x1, y0, z, 1, 0, x0, y0, z, 0, 0]);
      if (rain) {
        gl.bufferData(gl.ARRAY_BUFFER, at(RAIN_FAR), gl.DYNAMIC_DRAW);
        this.attribs(20, false);
        gl.uniform1f(this.flat.glass, 0);
        gl.uniform1f(this.flat.alpha, 1);
        gl.bindTexture(gl.TEXTURE_2D, this.tex.rainFar);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x0, y1, AIR2, 0, 1, x1, y1, AIR2, 1, 1, x1, y0, AIR2, 1, 0, x0, y1, AIR2, 0, 1, x1, y0, AIR2, 1, 0, x0, y0, AIR2, 0, 0]), gl.DYNAMIC_DRAW);
      this.attribs(20, false);
      gl.uniform1f(this.flat.glass, 0);
      gl.uniform1f(this.flat.alpha, 1);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.air);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (e > 0.02) {
        if (!this.dust.length) for (let i = 0; i < DUST; i++) this.dust.push({ x: Math.random() * (VIEW_W + 160) - 80, y: Math.random() * (VIEW_H + 80) - 40, z: WALL + 4 + Math.random() * (FRONT + 46 - WALL), drift: 2 + Math.random() * 6, phase: Math.random() * 6.3, size: Math.random() < 0.2 ? 2 : 1 });
        const pts = [];
        for (const d of this.dust) {
          d.y -= d.drift * dt * 0.6;
          d.x += Math.sin(this.time * 0.5 + d.phase) * d.drift * dt * 0.5;
          if (d.y < -40) d.y += VIEW_H + 80;
          if (d.x < -80) d.x += VIEW_W + 160;
          if (d.x > VIEW_W + 80) d.x -= VIEW_W + 160;
          const lx = camX + d.x, ly = camY + d.y;
          pts.push(lx, -ly, d.z, lx, ly, d.size * (0.6 + 0.4 * Math.sin(this.time * 1.7 + d.phase * 3)) + 0.6);
        }
        gl.useProgram(this.dustProgram.p);
        gl.uniformMatrix4fv(this.dustProgram.vp, false, vp);
        gl.uniform2f(this.dustProgram.cam, camX, camY);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.DYNAMIC_DRAW);
        this.attribs(24, true);
        gl.disableVertexAttribArray(3);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindTexture(gl.TEXTURE_2D, this.tex.room);
        gl.drawArrays(gl.POINTS, 0, DUST);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(this.flat.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        this.attribs(20, false);
      }
      gl.depthMask(true);
      if (feet.length) {
        const q = [];
        for (const f of feet) {
          const y = -f.feet + 0.6, z0 = BODY - 12, z1 = BODY + 12;
          q.push(f.from, y, z1, 0, 1, f.to, y, z1, 1, 1, f.to, y, z0, 1, 0, f.from, y, z1, 0, 1, f.to, y, z0, 1, 0, f.from, y, z0, 0, 0);
        }
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.DYNAMIC_DRAW);
        this.attribs(20, false);
        gl.uniform1f(this.flat.glass, 0);
        gl.uniform1f(this.flat.alpha, 1);
        gl.bindTexture(gl.TEXTURE_2D, this.footTex);
        gl.drawArrays(gl.TRIANGLES, 0, feet.length * 6);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x0, y1, BODY, 0, 1, x1, y1, BODY, 1, 1, x1, y0, BODY, 1, 0, x0, y1, BODY, 0, 1, x1, y0, BODY, 1, 0, x0, y0, BODY, 0, 0]), gl.DYNAMIC_DRAW);
      this.attribs(20, false);
      gl.uniform1f(this.flat.glass, 0);
      gl.uniform1f(this.flat.alpha, 1);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.bodies);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.shine);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, 1, -1, 0, 1, 1, 1, 1, 0, 1, 0, -1, -1, 0, 0, 1, 1, 1, 0, 1, 0, -1, 1, 0, 0, 0]), gl.DYNAMIC_DRAW);
      if (rain) {
        gl.uniform1f(this.flat.glass, 0);
        gl.uniform1f(this.flat.alpha, live);
        gl.bufferData(gl.ARRAY_BUFFER, at(RAIN_NEAR), gl.DYNAMIC_DRAW);
        gl.bindTexture(gl.TEXTURE_2D, this.tex.rainNear);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, 1, -1, 0, 1, 1, 1, 1, 0, 1, 0, -1, -1, 0, 0, 1, 1, 1, 0, 1, 0, -1, 1, 0, 0, 0]), gl.DYNAMIC_DRAW);
      }
      if (water > 0) {
        gl.uniform1f(this.flat.glass, 0);
        gl.uniform1f(this.flat.alpha, 1);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x0, y1, FRONT + 1, 0, 1, x1, y1, FRONT + 1, 1, 1, x1, y0, FRONT + 1, 1, 0, x0, y1, FRONT + 1, 0, 1, x1, y0, FRONT + 1, 1, 0, x0, y0, FRONT + 1, 0, 0]), gl.DYNAMIC_DRAW);
        gl.uniform1f(this.flat.alpha, live);
        gl.bindTexture(gl.TEXTURE_2D, this.tex.water);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, 1, -1, 0, 1, 1, 1, 1, 0, 1, 0, -1, -1, 0, 0, 1, 1, 1, 0, 1, 0, -1, 1, 0, 0, 0]), gl.DYNAMIC_DRAW);
      }
      gl.uniform1f(this.flat.glass, 1);
      gl.uniform1f(this.flat.alpha, 1);
      {
        gl.uniform1f(this.flat.glass, 0);
        gl.uniform1f(this.flat.alpha, 1);
        gl.bufferData(gl.ARRAY_BUFFER, at((WALL + BODY) / 2), gl.DYNAMIC_DRAW);
        gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE);
        gl.uniform1f(this.flat.alpha, live);
        gl.bindTexture(gl.TEXTURE_2D, this.tex.glow);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, 1, -1, 0, 1, 1, 1, 1, 0, 1, 0, -1, -1, 0, 0, 1, 1, 1, 0, 1, 0, -1, 1, 0, 0, 0]), gl.DYNAMIC_DRAW);
        gl.uniform1f(this.flat.glass, 1);
      }
      if (model > 0.01) {
        const post = this.photograph();
        const cy = vp[1] * target[0] + vp[5] * target[1] + vp[9] * target[2] + vp[13], cw = vp[3] * target[0] + vp[7] * target[1] + vp[11] * target[2] + vp[15];
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.disable(gl.BLEND);
        gl.useProgram(post.p);
        gl.uniform1f(post.amount, model);
        gl.uniform1f(post.focus, cw > 0 ? 0.25 + 0.5 * Math.min(1, Math.max(0, cy / cw * 0.5 + 0.5)) : 0.5);
        gl.uniform2f(post.px, 1 / (VIEW_W * FINE), 1 / (VIEW_H * FINE));
        gl.bindTexture(gl.TEXTURE_2D, post.tex);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(this.flat.p);
      }
      gl.uniform1f(this.flat.glass, 1);
      gl.uniform1f(this.flat.alpha, 1);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.glass);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disable(gl.BLEND);
      if (gl.isContextLost()) this.ok = false;
      this.canvas.style.display = "block";
      this.drew = true;
    }
    shades = null;
    /** The decor's shadows on the wall, worked out a pixel of the room each, round the room's part seen (and 64 px more). */
    castShadows(camX, camY, where, glow, count, deep, roomW, roomH) {
      const gl = this.gl, M = 64, w = VIEW_W + 2 * M, h = VIEW_H + 2 * M;
      if (!this.shades) {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        const fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        const p = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, POST_VERTEX], [gl.FRAGMENT_SHADER, SHADOW_FRAGMENT.replace("#define LAMPS 16", `#define LAMPS ${this.lampCount}`)]]) {
          const sh2 = gl.createShader(type);
          gl.shaderSource(sh2, src);
          gl.compileShader(sh2);
          if (!gl.getShaderParameter(sh2, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh2) ?? "shader");
          gl.attachShader(p, sh2);
        }
        gl.bindAttribLocation(p, 0, "a_pos");
        gl.linkProgram(p);
        const at = {};
        for (const name2 of ["u_depths", "u_room", "u_origin", "u_deep", "u_lamps", "u_lamp[0]", "u_glow[0]"]) at[name2] = gl.getUniformLocation(p, name2);
        this.shades = { fb, tex, p, at };
      }
      const sh = this.shades, origin = [Math.floor(camX) - M, Math.floor(camY) - M];
      gl.bindFramebuffer(gl.FRAMEBUFFER, sh.fb);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(sh.p);
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, this.depthsTex);
      gl.uniform1i(sh.at.u_depths, 6);
      gl.uniform2f(sh.at.u_room, roomW, roomH);
      gl.uniform2f(sh.at.u_origin, origin[0], origin[1]);
      gl.uniform1f(sh.at.u_deep, deep);
      gl.uniform1i(sh.at.u_lamps, count);
      gl.uniform4fv(sh.at["u_lamp[0]"], where);
      gl.uniform3fv(sh.at["u_glow[0]"], glow);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, 1, -1, 0, 1, 1, 1, 1, 0, 1, 0, -1, -1, 0, 0, 1, 1, 1, 0, 1, 0, -1, 1, 0, 0, 0]), gl.DYNAMIC_DRAW);
      this.attribs(20, false);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return { tex: sh.tex, origin, size: [w, h] };
    }
    /** Where the model is drawn before it is photographed, and the program that lays it on the screen. */
    photograph() {
      if (this.post) return this.post;
      const gl = this.gl, w = VIEW_W * FINE, h = VIEW_H * FINE;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_STENCIL, w, h);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, depth);
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, POST_VERTEX], [gl.FRAGMENT_SHADER, POST_FRAGMENT]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, "a_pos");
      gl.linkProgram(p);
      this.post = { fb, tex, p, amount: gl.getUniformLocation(p, "u_amount"), focus: gl.getUniformLocation(p, "u_focus"), px: gl.getUniformLocation(p, "u_px") };
      gl.useProgram(p);
      gl.uniform1i(gl.getUniformLocation(p, "u_tex"), 0);
      return this.post;
    }
    /** Whether the relief is still seen, or only easing back to flat. */
    get shown() {
      return this.on || this.k > 0;
    }
    /** Whether the relief is to be seen this frame: on, easing back, playing a film, or turning round a finishing blow. */
    wants(closing) {
      return this.shown || !!this.cinema || !!closing && bulletTime(closing.zoom, 1.5) > 0;
    }
    /** Begins the film of coming into a level, over the whole level lit. */
    comeIn(whole) {
      this.whole = whole;
      this.cinema = { t: 0, hurry: false };
    }
    /** Begins the film of leaving a level won, over the whole level lit as it is left. */
    goOut(whole) {
      this.whole = whole;
      this.cinema = { t: 0, hurry: false, out: true };
    }
    hide() {
      this.canvas.style.display = "none";
    }
  };

  // src/render/detail.ts
  var FULL = 2;
  var BARE = 0;
  var detail = { level: FULL };
  var WORK = 9;
  var BETWEEN = 24;
  function nextDetail(level, seen) {
    const struggling = seen.work > WORK || seen.touch && seen.between > BETWEEN;
    return struggling ? Math.max(BARE, level - 1) : level;
  }

  // src/level/kinds.ts
  var FIRE2 = [255, 138, 80];
  var CANDLE = [255, 165, 105];
  var MOON = [150, 172, 255];
  var GLASS = [190, 205, 255];
  var lantern = (dx) => ({ dx, dy: -80, radius: 48, strength: 0.7, flicker: 0.5, color: CANDLE });
  var KINDS = {
    hero: { role: "spawn", actor: "hero" },
    shade: { role: "spawn", actor: "shade" },
    ghoul: { role: "spawn", actor: "ghoul" },
    demon: { role: "spawn", actor: "demon" },
    skull: { role: "spawn", actor: "skull" },
    // flies: its point is the bottom of its box, in the air
    hound: { role: "spawn", actor: "hound" },
    ghost: { role: "spawn", actor: "ghost" },
    crow: { role: "spawn", actor: "crow" },
    hand: { role: "spawn", actor: "hand" },
    drowned: { role: "spawn", actor: "drowned" },
    beast: { role: "spawn", actor: "beast" },
    "reaper-guard": { role: "spawn", actor: "reaper" },
    // the reaper of stone who keeps the gate: the door opens only once it is dust              // under the ground: its point is where it comes up              // perched: its point is under its feet            // comes out near a hero within its haunt, either side of its point
    grave: { role: "grave" },
    bell: { role: "bell" },
    spikes: { role: "hazard" },
    hill: { role: "terrain" },
    candle: { role: "heal" },
    brazier: { role: "brazier" },
    // its point is under its foot, on the ground
    ember: { role: "ember" },
    door: { role: "door" },
    window: { role: "decor", plane: "wall", image: "back", src: [0, 0, 160, 192], anchor: [80, 192], lights: [{ dx: 0, dy: -96, radius: 86, strength: 0.7, flicker: 0, color: MOON, cool: true }, { dx: 0, dy: -112, radius: 28, strength: 0.9, flicker: 0, color: GLASS }], shaft: true },
    altar: { role: "decor", plane: "wall", image: "back", src: [320, 0, 128, 192], anchor: [64, 192], lights: [{ dx: 0, dy: -48, radius: 58, strength: 0.75, flicker: 0.5, color: CANDLE }], shaft: false, relief: { parts: [{ at: [46, 132, 44, 46], profile: "square", out: 10, warm: true }, { at: [58, 94, 20, 30], profile: "round", out: 5, warm: true }, { at: [46, 110, 10, 24], profile: "round", out: 4, warm: true }, { at: [80, 110, 10, 24], profile: "round", out: 4, warm: true }, { at: [8, 114, 36, 64], profile: "square", out: 7, warm: true }, { at: [92, 114, 36, 64], profile: "square", out: 7, warm: true }, { at: [16, 132, 22, 56], profile: "round", out: 6, warm: true }, { at: [0, 140, 12, 40], profile: "round", out: 4, warm: true }, { at: [84, 148, 40, 44], profile: "round", out: 4, warm: true }] } },
    gargoyle: { role: "decor", plane: "wall", image: "back", src: [464, 0, 80, 192], anchor: [40, 192], lights: [], shaft: false, relief: { profile: "round", out: 14 } },
    pillar: { role: "decor", plane: "wall", image: "column", src: [0, 0, 114, 190], anchor: [57, 190], lights: [lantern(-19), lantern(36)], shaft: false, relief: { profile: "round", out: 20 } },
    balustrade: { role: "decor", plane: "wall", image: "tiles", src: [192, 92, 80, 52], anchor: [40, 52], lights: [{ dx: 31, dy: -46, radius: 38, strength: 0.6, flicker: 0.5, color: CANDLE }], shaft: false, relief: { profile: "round", out: 8 } },
    torch: { role: "decor", plane: "back", sheet: "torch", lights: [{ dx: 0, dy: -26, radius: 150, strength: 1, flicker: 1, color: FIRE2 }] },
    // An opening in the wall, on the sky: its foot on (x, y), `width` and `height` in its properties. The moon comes in.
    arch: { role: "decor", plane: "wall", painter: "arch", lights: [{ dx: 0, dy: -40, radius: 96, strength: 0.6, flicker: 0, color: MOON, cool: true }], relief: { profile: "round", out: 8 } },
    // Out of doors: a place where there is no wall, only the sky (its point is the top left corner; width, height).
    outdoors: { role: "decor", plane: "wall", painter: "outdoors", lights: [] },
    // Stone out of doors: the stone of the grid inside it is dressed as stone, not as earth (top left corner; width, height).
    masonry: { role: "decor", plane: "wall", painter: "masonry", lights: [] },
    // Rock out of doors: the stone of the grid inside it is dressed as the cemetery's mounds of rock, grass on top (top left corner; width, height).
    rock: { role: "decor", plane: "wall", painter: "masonry", lights: [] },
    // A wall left standing out of doors, ragged at its top and its sides, from its bottom left corner (width, height;
    // `door` 1 for a doorway at its foot, `windows` for so many arched openings on the sky).
    "ruin-wall": { role: "decor", plane: "wall", painter: "ruin-wall", lights: [], relief: { profile: "square", out: 8 } },
    // An iron railing, spears on top, from its bottom left corner (width, height).
    railing: { role: "decor", plane: "wall", painter: "railing", lights: [], relief: { profile: "round", out: 4 } },
    // A column of the cemetery, two tiles wide, standing on the ground: its point is its bottom left corner on the
    // top of the ground, `height` the tiles it rises above it. The stone of the grid under it is its body.
    column: { role: "decor", plane: "back", painter: "column", lights: [] },
    // A ledge of the cemetery: ground two tiles thick held up in the air, from its top left corner, `width` wide; the
    // stone of the grid there is its body. Ruined columns behind hold it up: one walks under it, or on it.
    ledge: { role: "decor", plane: "back", painter: "ledge", lights: [] },
    // Crows perched together, `count` of them about the point (on a branch, a stone): they fly off all at once when the
    // hero comes near or the thunder rolls. Only seen, never felt.
    flock: { role: "decor", plane: "front", painter: "flock", lights: [] },
    // The cemetery (ansimuz, public domain): its trees, its stones, its statue, its bushes, its mounds.
    tree: { role: "decor", plane: "wall", image: "cemetery/tree-1", src: [0, 0, 166, 117], anchor: [72, 117], lights: [], shaft: false, relief: { profile: "round", out: 10 } },
    "mossy-tree": { role: "decor", plane: "wall", image: "cemetery/tree-2", src: [0, 0, 166, 117], anchor: [72, 117], lights: [], shaft: false, relief: { profile: "round", out: 10 } },
    "great-tree": { role: "decor", plane: "wall", image: "cemetery/tree-3", src: [0, 0, 176, 171], anchor: [78, 171], lights: [], shaft: false, relief: { profile: "round", out: 12 } },
    reaper: { role: "decor", plane: "wall", image: "cemetery/statue", src: [0, 0, 63, 75], anchor: [31, 75], lights: [], shaft: false, relief: { profile: "round", out: 12 } },
    "headstone-1": { role: "decor", plane: "wall", image: "cemetery/stone-1", src: [0, 0, 27, 39], anchor: [13, 39], lights: [], shaft: false, relief: { profile: "square", out: 6 } },
    "headstone-2": { role: "decor", plane: "wall", image: "cemetery/stone-2", src: [0, 0, 27, 40], anchor: [13, 40], lights: [], shaft: false, relief: { profile: "square", out: 6 } },
    "headstone-3": { role: "decor", plane: "wall", image: "cemetery/stone-3", src: [0, 0, 27, 33], anchor: [13, 33], lights: [], shaft: false, relief: { profile: "square", out: 6 } },
    "headstone-4": { role: "decor", plane: "wall", image: "cemetery/stone-4", src: [0, 0, 19, 38], anchor: [9, 38], lights: [], shaft: false, relief: { profile: "square", out: 6 } },
    bush: { role: "decor", plane: "wall", image: "cemetery/bush-large", src: [0, 0, 76, 65], anchor: [38, 65], lights: [], shaft: false, relief: { profile: "round", out: 8 } },
    shrub: { role: "decor", plane: "front", image: "cemetery/bush-small", src: [0, 0, 34, 29], anchor: [17, 29], lights: [], shaft: false },
    mound: { role: "decor", plane: "wall", image: "cemetery/tiles", src: [278, 71, 148, 73], anchor: [74, 73], lights: [], shaft: false },
    knoll: { role: "decor", plane: "wall", image: "cemetery/tiles", src: [304, 16, 96, 48], anchor: [48, 48], lights: [], shaft: false },
    ruin: { role: "decor", plane: "back", image: "cemetery/tiles", src: [224, 48, 32, 96], anchor: [16, 64], lights: [], shaft: false },
    // its base sunk into the ground, as the pack sets it
    breach: { role: "decor", plane: "wall", painter: "breach", lights: [{ dx: 0, dy: 40, radius: 120, strength: 0.55, flicker: 0, color: MOON, cool: true }], relief: { profile: "round", out: 8 } },
    "chain-lantern": { role: "decor", plane: "wall", painter: "chain-lantern", lights: [{ dx: 0, dy: 6, radius: 62, strength: 0.8, flicker: 0.6, color: CANDLE }], relief: { profile: "round", out: 5 } }
  };
  var KIND_NAMES = new Set(Object.keys(KINDS));
  var CHURCH = "gothicvania-church/";
  var CEMETERY = "gothicvania-cemetery/";
  var MONK_FRAMES = [
    "idle1",
    "idle2",
    "idle3",
    "idle4",
    "walk1",
    "walk2",
    "walk3",
    "walk4",
    "walk5",
    "walk6",
    "jump1",
    "jump2",
    "fall1",
    "fall2",
    "punch1",
    "punch2",
    "punch3",
    "punch4",
    "punch5",
    "punch6",
    "kick1",
    "kick2",
    "kick3",
    "kick4",
    "kick5",
    "flying-kick1",
    "flying-kick2",
    "hurt1",
    "hurt2",
    "crouch1",
    "crouch2",
    "crouch-kick1",
    "crouch-kick2",
    "crouch-kick3",
    "crouch-kick4",
    "crouch-kick5"
  ];
  var range = (from, to5) => Array.from({ length: to5 - from + 1 }, (_, i) => from + i);
  var IMAGES = {
    tiles: CHURCH + "environment/tileset.png",
    tilesCut: CHURCH + "environment/tileset-cut.png",
    back: CHURCH + "environment/backgrounds-cut.png",
    column: CHURCH + "environment/column-cut.png",
    ...Object.fromEntries(MONK_FRAMES.map((n) => ["monk/" + n, `${CHURCH}player/${n}.png`])),
    ...Object.fromEntries(range(1, 8).map((i) => ["ghoul/" + i, `${CHURCH}ghoul/burning-ghoul${i}.png`])),
    ...Object.fromEntries(range(2, 8).map((i) => ["death/" + i, `${CHURCH}fx/enemy-death${i}.png`])),
    ...Object.fromEntries(range(1, 3).map((i) => ["orb/" + i, `${CHURCH}fx/fireball${i}.png`])),
    // The skeletons of the cemetery pack: bare (0) or in rags (1), walking and coming out of the ground.
    ...Object.fromEntries(["bg-moon", "bg-mountains", "bg-graveyard", "tileset", "tree-1", "tree-2", "tree-3", "statue", "stone-1", "stone-2", "stone-3", "stone-4", "bush-large", "bush-small"].map((n) => ["cemetery/" + (n === "tileset" ? "tiles" : n), `${CEMETERY}environment/${n}.png`])),
    ...Object.fromEntries([0, 1].flatMap((look) => range(1, 8).map((i) => [`skeleton/${look}/${i}`, `${CEMETERY}skeleton/skeleton${look ? "-clothed" : ""}-${i}.png`]))),
    ...Object.fromEntries([0, 1].flatMap((look) => range(1, 6).map((i) => [`skeleton-rise/${look}/${i}`, `${CEMETERY}skeleton/skeleton-rise${look ? "-clothed" : ""}-${i}.png`])))
  };
  var STRIPS = {
    "demon/idle": { file: "gothicvania-patreon/demon/demon-idle.png", w: 160, h: 144, frames: 6, footX: 61, footY: 126 },
    "demon/attack": { file: "gothicvania-patreon/demon/demon-attack.png", w: 240, h: 192, frames: 11, footX: 135, footY: 166 },
    // The beast of the furnace: (footX, footY) is between its feet; burning, it sinks into its fire and becomes a pillar of it.
    "beast/idle": { file: "gothicvania-patreon/beast/beast-idle.png", w: 55, h: 67, frames: 6, footX: 27, footY: 66 },
    "beast/breath": { file: "gothicvania-patreon/beast/beast-breath.png", w: 64, h: 64, frames: 4, footX: 32, footY: 63 },
    "beast/burn": { file: "gothicvania-patreon/beast/beast-burn.png", w: 74, h: 160, frames: 6, footX: 37, footY: 159 },
    "beast/ball": { file: "gothicvania-patreon/beast/fire-ball.png", w: 19, h: 16, frames: 3, footX: 9, footY: 8 },
    // The fire skull, at half the size of the pack's (made with ffmpeg, its edges kept sharp): (footX, footY)
    // is the middle of the skull, which flies; the bare skull lies on its bottom.
    "skull/fire": { file: "gothicvania-patreon/skull/fire-skull-half.png", w: 48, h: 56, frames: 8, footX: 22, footY: 33 },
    "skull/bare": { file: "gothicvania-patreon/skull/fire-skull-no-fire-half.png", w: 27, h: 35, frames: 4, footX: 13, footY: 32 },
    "hound/idle": { file: "gothicvania-patreon/hound/hell-hound-idle.png", w: 64, h: 32, frames: 6, footX: 29, footY: 31 },
    "hound/run": { file: "gothicvania-patreon/hound/hell-hound-run.png", w: 67, h: 32, frames: 5, footX: 35, footY: 31 },
    "hound/jump": { file: "gothicvania-patreon/hound/hell-hound-jump.png", w: 65, h: 48, frames: 6, footX: 33, footY: 47 },
    "ghost/appear": { file: "gothicvania-patreon/ghost/ghost-appears.png", w: 64, h: 48, frames: 6, footX: 32, footY: 45 },
    "ghost/idle": { file: "gothicvania-patreon/ghost/ghost-idle.png", w: 64, h: 80, frames: 7, footX: 32, footY: 63 },
    "ghost/shriek": { file: "gothicvania-patreon/ghost/ghost-shriek.png", w: 64, h: 80, frames: 4, footX: 31, footY: 58 },
    "ghost/vanish": { file: "gothicvania-patreon/ghost/ghost-vanish.png", w: 64, h: 64, frames: 7, footX: 32, footY: 61 }
  };
  var sheet2 = (name2, frames, w, h, px, py, cols) => ({ file: `pixelfx/${name2}.png`, fps: 30, frames, w, h, px, py, cols });
  var SHEETS = {
    "hit-spark": sheet2("hit-spark", 16, 136, 80, 44, 64, 4),
    "crit-hit": sheet2("crit-hit", 28, 216, 136, 84, 106, 5),
    "blunt-hit": sheet2("blunt-hit", 28, 128, 88, 64, 72, 5),
    "collect-burst": sheet2("collect-burst", 42, 112, 108, 56, 94, 7),
    "poof-green": sheet2("poof-green", 49, 112, 92, 56, 80, 7),
    "heavy-landing": sheet2("heavy-landing", 49, 176, 80, 88, 60, 5),
    torch: sheet2("torch", 60, 72, 120, 36, 94, 10),
    bat: sheet2("bat", 72, 112, 80, 56, 40, 8)
  };
  var EFFECTS = {
    "hit-spark": { sheet: "hit-spark" },
    "crit-hit": { sheet: "crit-hit" },
    "blunt-hit": { sheet: "blunt-hit" },
    "collect-burst": { sheet: "collect-burst" },
    "poof-green": { sheet: "poof-green" },
    "heavy-landing": { sheet: "heavy-landing" },
    death: { frames: range(2, 8).map((i) => "death/" + i), frameTime: 0.08, anchorX: 40 }
  };
  function effectDuration(kind) {
    const e = EFFECTS[kind];
    if (!e) return 0;
    return "sheet" in e ? SHEETS[e.sheet].frames / SHEETS[e.sheet].fps : e.frames.length * e.frameTime;
  }

  // src/render/shading.ts
  var SHADOW_DARK = 0.85;
  var ON_THE_LAMP = 10;
  var LAMP_LOW = 28;
  var LEAN_MOST = 1.6;
  var RISE = 0.25;
  function reach(l, x, y) {
    const d = Math.hypot(x - l.x, y - l.y) / l.radius;
    return d >= 1 ? 0 : l.strength * (1 - d) * (1 - d);
  }
  function ambientOf(darkness) {
    const base = Math.max(0, Math.min(1, 1 - darkness));
    return [Math.round(255 * base * 0.6), Math.round(255 * base * 0.64), Math.round(255 * Math.min(1, base * 1.15))];
  }
  function moonlit(darkness) {
    const base = Math.max(0, Math.min(1, 1 - darkness * 0.15));
    return [Math.round(255 * base * 0.98), Math.round(255 * base * 0.88), Math.round(255 * base * 0.98)];
  }
  function lightAt(lights, ambient, x, y) {
    const out = [ambient[0], ambient[1], ambient[2]];
    for (const l of lights) {
      const k = reach(l, x, y);
      if (k <= 0) continue;
      out[0] += l.color[0] * k;
      out[1] += l.color[1] * k;
      out[2] += l.color[2] * k;
    }
    return [Math.min(255, Math.round(out[0])), Math.min(255, Math.round(out[1])), Math.min(255, Math.round(out[2]))];
  }
  function keyLight(lights, x, y) {
    let best = null, most = 0;
    for (const l of lights) {
      const k = reach(l, x, y);
      if (k > most) {
        most = k;
        best = l;
      }
    }
    return best;
  }
  function shadowOf(l, x, y) {
    if (Math.hypot(x - l.x, y - l.y) < ON_THE_LAMP) return null;
    const k = reach(l, x, y);
    if (k <= 0) return null;
    return { alpha: Math.min(SHADOW_DARK, 0.25 + k) };
  }
  function leanOf(l, x, feet) {
    const high = Math.max(LAMP_LOW, feet - l.y), lean = Math.max(-LEAN_MOST, Math.min(LEAN_MOST, (x - l.x) / high));
    return { lean, rise: 1 + RISE * Math.min(1, Math.abs(lean)) };
  }
  function flame(t, seed) {
    return 0.5 * Math.sin(t * 9.1 + seed) + 0.3 * Math.sin(t * 15.7 + seed * 1.7) + 0.2 * Math.sin(t * 23.3 + seed * 2.3);
  }
  var FLASH_FLOOR = 70;
  var FLASH_REACH = 260;
  function flashSource(openings, x, y) {
    let best = null;
    for (const o of openings) {
      if (Math.abs(o.y - y) > FLASH_FLOOR || Math.abs(o.x - x) > FLASH_REACH) continue;
      if (!best || Math.abs(o.x - x) < Math.abs(best.x - x)) best = o;
    }
    return best;
  }
  function rimOffset(l, x, y) {
    const dx = l.x - x, dy = l.y - y, d = Math.hypot(dx, dy) || 1;
    const step = (v) => Math.abs(v / d) < 0.38 ? 0 : v > 0 ? 1 : -1;
    return [step(dx), step(dy)];
  }

  // src/sim/terrain.ts
  function hillShape(u) {
    const v = Math.max(0, Math.min(1, u));
    return v * v * (3 - 2 * v);
  }
  function terrainOf(objects, width) {
    const hills = objects.filter((o) => o.kind === "hill");
    if (!hills.length) return null;
    const t = new Float32Array(Math.ceil(width)).fill(NaN);
    for (const o of hills) {
      const w = Number(o.props.width ?? 160), h = Number(o.props.height ?? 48), top = Math.min(w, Number(o.props.top ?? w / 3));
      const rise = Math.max(1, (w - top) / 2);
      for (let x = Math.max(0, Math.floor(o.x)); x < Math.min(t.length, o.x + w); x++) {
        const d = x - o.x, u = d < rise ? hillShape(d / rise) : d < rise + top ? 1 : hillShape((w - d) / rise);
        const y = o.y - h * u;
        if (Number.isNaN(t[x]) || y < t[x]) t[x] = y;
      }
    }
    return t;
  }

  // src/render/scene.ts
  var isSlab = (g2, c, r) => g2.solidAt(c, r) && !g2.solidAt(c, r - 1) && !g2.solidAt(c, r + 1);
  var hash3 = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  function slabEnds(grid) {
    const out = [];
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        if (!isSlab(grid, c, r)) continue;
        for (const [side, n] of [["left", c - 1], ["right", c + 1]]) {
          if (isSlab(grid, n, r) || grid.ladderAt(n, r)) continue;
          out.push({ col: c, row: r, side, against: grid.solidAt(n, r) ? "wall" : "air" });
        }
      }
    }
    return out;
  }
  function outdoors(objects) {
    return objects.filter((o) => o.kind === "outdoors").map((o) => ({ x: o.x, y: o.y, w: Number(o.props.width ?? 0), h: Number(o.props.height ?? 0) }));
  }
  function outside(rects, x, y) {
    return rects.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  }
  function groundLine(grid) {
    for (let r = grid.rows - 1; r >= 0; r--) {
      for (let c = 0; c < grid.cols; c++) if (grid.solidAt(c, r) && !grid.solidAt(c, r - 1) && grid.solidAt(c, r + 1) && r + 1 < grid.rows) return r * TILE;
    }
    return grid.rows * TILE;
  }
  function rainLine(grid, water) {
    const out = [];
    for (let c = 0; c < grid.cols; c++) {
      if (grid.solidAt(c, 0)) {
        out.push(null);
        continue;
      }
      let r = 0;
      while (r < grid.rows && !grid.solidAt(c, r)) r++;
      const stone = r * TILE;
      out.push(water > 0 && water < stone ? water : stone);
    }
    return out;
  }
  var FLOORS = [[64, 167], [128, 167], [0, 168]];
  var floorPiece = (c) => {
    const [sx, sy] = FLOORS[Math.floor(c / 3) % 3];
    return [sx + c % 3 * TILE, sy];
  };
  var FILL = "#1b0f2b";
  var CORNER_DARK = 0.42;
  var CORNER_UP = 18;
  var CORNER_DOWN = 30;
  function paintRuinWall(b, o, tiles) {
    const w = Number(o.props.width ?? 160), h = Number(o.props.height ?? 160), x0 = o.x, top = o.y - h;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const k = c.getContext("2d");
    for (let y = 0; y < h; y += TILE) for (let x = 0; x < w; x += TILE) k.drawImage(tiles, 320 + Math.floor(hash3(x, y) * 5) % 5 * TILE, 104, TILE, TILE, x, y, TILE, TILE);
    const shade = k.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, "rgba(10,6,24,0.15)");
    shade.addColorStop(1, "rgba(10,6,24,0.55)");
    k.fillStyle = shade;
    k.fillRect(0, 0, w, h);
    k.globalCompositeOperation = "destination-out";
    k.fillStyle = "#000";
    for (let x = 0; x < w; x += 4) {
      const bite = Math.floor(hash3(Math.floor((x0 + x) / 4), 7) * 26 + hash3(Math.floor((x0 + x) / 24), 8) * 70 * (0.4 + 0.6 * Math.abs(Math.sin(x / w * Math.PI * 1.6))));
      k.fillRect(x, 0, 4, bite);
    }
    for (let y = 0; y < h; y += 4) {
      const edge = Math.floor(hash3(Math.floor((top + y) / 4), x0) * 10 * (1 - y / h) + 2);
      k.fillRect(0, y, edge, 4);
      k.fillRect(w - edge, y, edge, 4);
    }
    k.globalCompositeOperation = "source-over";
    b.drawImage(c, x0, top);
    if (Number(o.props.door ?? 0)) {
      const dw = 40, dh = 64, dx = x0 + w / 2 - dw / 2, dy = o.y - dh;
      b.fillStyle = "#4a416e";
      b.fillRect(dx - 4, dy - 4, dw + 8, dh + 4);
      const glow = b.createLinearGradient(0, dy, 0, o.y);
      glow.addColorStop(0, "#1a0a10");
      glow.addColorStop(1, "#a8401c");
      b.fillStyle = glow;
      b.fillRect(dx, dy + 10, dw, dh - 10);
      for (let y = 0; y < 10; y++) {
        const half = Math.sqrt(Math.max(0, 100 - (10 - y) * (10 - y))) * 2;
        b.fillRect(dx + dw / 2 - half, dy + y, half * 2, 1);
      }
    }
    const windows = Number(o.props.windows ?? 0);
    for (let i = 0; i < windows; i++) paintArch(b, { kind: "arch", x: x0 + w * (i + 1) / (windows + 1), y: o.y - 110, props: { width: 44, height: 90 } });
  }
  function paintColumn(b, o, tiles) {
    const h = Math.max(2, Number(o.props.height ?? 3)), x = o.x, g2 = o.y, top = g2 - h * TILE;
    b.drawImage(tiles, 224, 48, 32, 16, x, top, 32, 16);
    for (let i = 1; i < h - 1; i++) {
      const ivy = h > 3 && i % 3 === 2;
      b.drawImage(tiles, ivy ? 256 : 224, 64 + (i - 1) % 2 * TILE, 32, 16, x, top + i * TILE, 32, 16);
    }
    b.drawImage(tiles, 224, 96, 32, 16, x, g2 - TILE, 32, 16);
    b.drawImage(tiles, 224, 112, 32, 32, x, g2, 32, 32);
  }
  function paintLedge(b, o, tiles, groundUnder) {
    const w = Number(o.props.width ?? 64), x0 = o.x, top = o.y, under = top + 2 * TILE;
    const feet = [];
    for (let x = x0 + 8; x < x0 + w - 32; x += 160) feet.push(x);
    feet.push(x0 + w - 40);
    for (const x of feet) {
      const ground = groundUnder(x + 16, under);
      b.drawImage(tiles, 224, 48, 32, 16, x, under, 32, 16);
      for (let y = under + TILE; y < ground - TILE; y += TILE) b.drawImage(tiles, 224, 64 + (y - under) / TILE % 2 * TILE, 32, 16, x, y, 32, Math.min(16, ground - TILE - y));
      b.drawImage(tiles, 224, 96, 32, 16, x, ground - TILE, 32, 16);
    }
    for (let x = x0; x < x0 + w; x += TILE) {
      const piece = 64 + Math.floor(hash3(x, 5) * 4) % 4 * TILE;
      b.drawImage(tiles, piece, 48, TILE, 32, x, top - TILE, TILE, 32);
      b.drawImage(tiles, piece, 80, TILE, 16, x, top + TILE, TILE, 16);
    }
    b.fillStyle = "#1c0f16";
    b.fillRect(x0, under, w, 2);
    for (let x = x0 + 2; x < x0 + w - 2; x += 3) {
      const len = Math.floor(hash3(x, 9) * 7);
      if (len < 2) continue;
      b.fillStyle = hash3(x, 10) > 0.8 ? "#d8cbb0" : "#3a2418";
      b.fillRect(x, under + 2, 1, len);
    }
  }
  function paintRailing(b, o) {
    const w = Number(o.props.width ?? 96), h = Number(o.props.height ?? 40), top = o.y - h;
    for (let x = o.x; x < o.x + w; x += 7) {
      b.fillStyle = "#16121f";
      b.fillRect(x, top + 3, 2, h - 3);
      b.fillStyle = "#3a3150";
      b.fillRect(x, top + 3, 1, h - 3);
      b.fillStyle = "#16121f";
      b.fillRect(x - 1, top + 2, 4, 1);
      b.fillRect(x, top, 2, 2);
    }
    for (const y of [top + 8, o.y - 8]) {
      b.fillStyle = "#16121f";
      b.fillRect(o.x - 2, y, w + 2, 2);
      b.fillStyle = "#3a3150";
      b.fillRect(o.x - 2, y, w + 2, 1);
    }
  }
  function paintBreach(b, o, bare = false) {
    const w = Number(o.props.width ?? 160), h = Number(o.props.height ?? 96);
    const half = (y, grow) => {
      const k = y / h, ragged = (hash3(Math.floor(y / 3), o.x) - 0.5) * 14 + (hash3(Math.floor(y / 7), o.x + 1) - 0.5) * 10;
      return Math.max(0, w / 2 * (1 - k * k) + ragged * (1 - k * 0.5) + grow);
    };
    const rows = (grow, color) => {
      b.fillStyle = color;
      for (let y = 0; y < h + grow; y++) {
        const x = half(y, grow);
        if (x > 0) b.fillRect(Math.round(o.x - x), o.y + y, Math.round(x * 2), 1);
      }
    };
    if (!bare) {
      rows(7, "#1c1930");
      rows(5, "#5a5080");
      rows(3, "#3a3358");
      rows(1, "#16132a");
    }
    b.save();
    b.globalCompositeOperation = "destination-out";
    rows(0, "#000");
    b.restore();
    if (bare) return;
    for (let i = 0; i < 9; i++) {
      const y = Math.floor(hash3(i, o.x + 3) * h * 0.8), side = i % 2 ? 1 : -1, x = o.x + side * (half(y, 2) + 1);
      b.fillStyle = "#4a416e";
      b.fillRect(Math.round(x - (side > 0 ? 0 : 5)), y, 5, 3);
      b.fillStyle = "#221f36";
      b.fillRect(Math.round(x - (side > 0 ? 0 : 5)), y + 3, 5, 1);
    }
  }
  function paintChainLantern(b, o) {
    const r = (x2, y2, w, h, color) => {
      b.fillStyle = color;
      b.fillRect(x2, y2, w, h);
    };
    const x = o.x - 1, top = o.y, len = Number(o.props.length ?? 32);
    for (let y2 = 0; y2 < len; y2 += 4) r(x, top + y2, 2, 3, y2 % 8 ? "#4a4668" : "#2e2a44");
    const y = top + len;
    r(x - 3, y, 8, 2, "#2e2a44");
    r(x - 2, y + 2, 6, 8, "#1c1828");
    r(x - 1, y + 3, 4, 6, "#ff9a3a");
    r(x, y + 4, 2, 3, "#ffe27a");
    r(x - 3, y + 10, 8, 2, "#2e2a44");
  }
  function paintArch(b, o, bare = false) {
    const w = Number(o.props.width ?? 80), h = Number(o.props.height ?? 88), rad = w / 2, top = o.y - h;
    const rows = (grow, color) => {
      b.fillStyle = color;
      for (let y = top - grow; y < o.y; y++) {
        const up = top + rad - y, half = up <= 0 ? rad + grow : Math.sqrt(Math.max(0, (rad + grow) * (rad + grow) - up * up));
        b.fillRect(Math.round(o.x - half), y, Math.round(half * 2), 1);
      }
    };
    if (!bare) {
      rows(6, "#221f36");
      rows(5, "#7468a0");
      rows(3, "#4a416e");
      rows(1, "#1a1730");
    }
    b.save();
    b.globalCompositeOperation = "destination-out";
    rows(0, "#000");
    b.restore();
    if (bare) return;
    b.fillStyle = "#7468a0";
    b.fillRect(o.x - rad - 8, o.y - 3, w + 16, 3);
    b.fillStyle = "#2c2646";
    b.fillRect(o.x - rad - 8, o.y, w + 16, 2);
  }
  function paintWallDecor(b, o, ground) {
    const kind = KINDS[o.kind];
    if (!kind || !("painter" in kind)) return;
    if (kind.painter === "arch") paintArch(b, o);
    else if (kind.painter === "breach") paintBreach(b, o);
    else if (kind.painter === "chain-lantern") paintChainLantern(b, o);
    else if (kind.painter === "railing") paintRailing(b, o);
    else if (kind.painter === "ruin-wall") paintRuinWall(b, o, ground);
  }
  var PAINTED = { hung: 1, ground: 2, corners: 3, stone: 4, standing: 5 };
  function paintBackdrop(level, assets, stop = 0, bare = false) {
    const { grid } = level, W = level.width, H = level.height;
    const canvas2 = document.createElement("canvas");
    canvas2.width = W;
    canvas2.height = H;
    const b = canvas2.getContext("2d");
    b.imageSmoothingEnabled = false;
    const tiles = assets.image("tiles"), cut = assets.image("tilesCut");
    const r = (x, y, w, h, color) => {
      b.fillStyle = color;
      b.fillRect(x, y, w, h);
    };
    r(0, 0, W, H, "rgb(39,38,56)");
    b.globalAlpha = 0.7;
    for (let y = 0; y < H; y += 48) for (let x = 0; x < W; x += TILE) {
      if (hash3(x, y) > 0.5) {
        b.save();
        b.translate(x + TILE, 0);
        b.scale(-1, 1);
        b.drawImage(tiles, 160, 16, 16, 48, 0, y, 16, 48);
        b.restore();
      } else b.drawImage(tiles, 160, 16, 16, 48, x, y, 16, 48);
    }
    b.globalAlpha = 1;
    for (let y = 0; y < H; y += 4) r(0, y, W, 4, `rgba(8,6,22,${(0.3 * (1 - y / H)).toFixed(3)})`);
    for (let i = 0, n = Math.ceil(W * H / 3e4); i < n; i++) {
      const x = hash3(i, 11) * W, y = hash3(i, 12) * H, rad = 60 + hash3(i, 13) * 90;
      const stain = b.createRadialGradient(x, y, 0, x, y, rad);
      stain.addColorStop(0, "rgba(6,5,18,0.34)");
      stain.addColorStop(1, "rgba(6,5,18,0)");
      b.fillStyle = stain;
      b.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let row = 0; row < grid.rows; row++) for (let c = 0; c < grid.cols; c++) {
      if (!grid.solidAt(c, row) || isSlab(grid, c, row)) continue;
      for (const dir of [1, -1]) {
        if (grid.solidAt(c + dir, row)) continue;
        for (let i = 0; i < 44; i++) r(dir > 0 ? (c + 1) * TILE + i : c * TILE - 1 - i, row * TILE, 1, TILE, `rgba(6,5,16,${(0.34 * (1 - i / 44)).toFixed(3)})`);
      }
    }
    const open = outdoors(level.objects);
    const earth = open.length ? assets.image("cemetery/tiles") : null;
    const terrain = earth ? terrainOf(level.objects, W) : null;
    const groundUnder = (x, from) => {
      let row = Math.ceil(from / TILE);
      while (row < grid.rows && !grid.solidAt(Math.floor(x / TILE), row)) row++;
      const hill = terrain?.[Math.floor(x)];
      return hill !== void 0 && !Number.isNaN(hill) && hill < row * TILE && hill >= from ? Math.round(hill) : row * TILE;
    };
    b.save();
    b.globalCompositeOperation = "destination-out";
    b.fillStyle = "#000";
    for (const o of open) b.fillRect(o.x, o.y, o.w, o.h);
    b.restore();
    const decor = (plane) => {
      for (const o of level.objects) {
        const kind = KINDS[o.kind];
        if (!kind || kind.role !== "decor" || kind.plane !== plane) continue;
        if (bare && "relief" in kind && kind.relief) {
          if ("painter" in kind && kind.painter === "arch") paintArch(b, o, true);
          else if ("painter" in kind && kind.painter === "breach") paintBreach(b, o, true);
          continue;
        }
        if ("image" in kind) {
          const [sx, sy, sw, sh] = kind.src;
          b.drawImage(assets.image(kind.image), sx, sy, sw, sh, o.x - kind.anchor[0], o.y - kind.anchor[1], sw, sh);
        } else if ("painter" in kind) ({ arch: paintArch, breach: paintBreach, "chain-lantern": paintChainLantern, outdoors: () => {
        }, masonry: () => {
        }, flock: () => {
        }, "ruin-wall": (k, p) => paintRuinWall(k, p, earth ?? tiles), railing: paintRailing, column: (k, p) => paintColumn(k, p, earth ?? tiles), ledge: (k, p) => paintLedge(k, p, earth ?? tiles, groundUnder) })[kind.painter](b, o);
      }
    };
    decor("wall");
    if (stop === PAINTED.hung) return canvas2;
    const rect = (o) => ({ x: o.x, y: o.y, w: Number(o.props.width ?? 0), h: Number(o.props.height ?? 0) });
    const stone = level.objects.filter((o) => o.kind === "masonry").map(rect), rocks = level.objects.filter((o) => o.kind === "rock").map(rect);
    const out = (c, row) => outside(open, c * TILE + TILE / 2, row * TILE + TILE / 2) && !outside(stone, c * TILE + TILE / 2, row * TILE + TILE / 2);
    const rocky = (c, row) => outside(rocks, c * TILE + TILE / 2, row * TILE + TILE / 2);
    const columns = level.objects.filter((o) => o.kind === "column").map((o) => ({ x: o.x, y: o.y - Math.max(2, Number(o.props.height ?? 3)) * TILE, w: 32, h: Math.max(2, Number(o.props.height ?? 3)) * TILE }));
    const pits = level.objects.filter((o) => o.kind === "spikes").map((o) => ({ x: o.x, y: o.y, w: Number(o.props.width ?? 32), h: 2 * TILE }));
    const ledges = level.objects.filter((o) => o.kind === "ledge").map((o) => ({ x: o.x, y: o.y, w: Number(o.props.width ?? 64), h: 2 * TILE }));
    const kept = (c, row) => [columns, pits, ledges].some((set) => outside(set, c * TILE + TILE / 2, row * TILE + TILE / 2));
    for (let row = 0; row < grid.rows; row++) for (let c = 0; c < grid.cols; c++) {
      if (!earth || !grid.solidAt(c, row) || !out(c, row) || kept(c, row)) continue;
      const x = c * TILE, y = row * TILE, open2 = !grid.solidAt(c, row - 1);
      if (rocky(c, row)) {
        const piece = 320 + c % 5 * TILE;
        if (open2) b.drawImage(earth, piece, 64, TILE, 48, x, y - TILE, TILE, 48);
        else if (!grid.solidAt(c, row - 2)) {
        } else b.drawImage(earth, piece, grid.solidAt(c, row - 3) ? 120 : 104, TILE, 16, x, y, TILE, 16);
      } else {
        const piece = 64 + Math.floor(hash3(c, 3) * 4) % 4 * TILE;
        if (open2) b.drawImage(earth, piece, 48, TILE, 32, x, y - TILE, TILE, 32);
        else if (!grid.solidAt(c, row - 2)) b.drawImage(earth, piece, 80, TILE, 16, x, y, TILE, 16);
        else r(x, y, TILE, TILE, "#000022");
      }
    }
    if (earth) for (const p of pits) for (let x = p.x; x < p.x + p.w; x += TILE) {
      const piece = 128 + Math.floor(x / TILE) % 2 * TILE;
      b.drawImage(earth, piece, 64, TILE, 32, x, p.y, TILE, 32);
    }
    const hills = terrain;
    if (hills && earth) for (let x = 0; x < W; x++) {
      if (Number.isNaN(hills[x])) continue;
      const y = Math.round(hills[x]);
      let row = Math.floor(y / TILE) + 1;
      while (row < grid.rows && !grid.solidAt(Math.floor(x / TILE), row)) row++;
      const under = row * TILE + TILE;
      if (under > y + 32) r(x, y + 32, 1, under - y - 32, "#000022");
      b.drawImage(earth, 64 + x % 64, 48, 1, 48, x, y - TILE, 1, 48);
    }
    if (stop === PAINTED.ground) return canvas2;
    b.save();
    b.globalCompositeOperation = "source-atop";
    const shade = (x, y0, y1, dark0, dark1) => {
      const fade = b.createLinearGradient(0, y0, 0, y1);
      fade.addColorStop(0, `rgba(6,5,16,${dark0})`);
      fade.addColorStop(1, `rgba(6,5,16,${dark1})`);
      b.fillStyle = fade;
      b.fillRect(x, Math.min(y0, y1), TILE, Math.abs(y1 - y0));
    };
    for (let row = 0; row < grid.rows; row++) for (let c = 0; c < grid.cols; c++) {
      if (!grid.solidAt(c, row) || earth && out(c, row)) continue;
      if (!grid.solidAt(c, row - 1)) shade(c * TILE, row * TILE - CORNER_UP, row * TILE, 0, CORNER_DARK);
      if (isSlab(grid, c, row)) shade(c * TILE, row * TILE + 12, row * TILE + 12 + CORNER_DOWN, CORNER_DARK, 0);
    }
    b.restore();
    if (stop === PAINTED.corners) return canvas2;
    for (let row = 0; row < grid.rows; row++) for (let c = 0; c < grid.cols; c++) {
      if (!grid.solidAt(c, row) || isSlab(grid, c, row) || earth && out(c, row)) continue;
      const x = c * TILE, y = row * TILE;
      const faced = c > 0 && !grid.solidAt(c - 1, row) || c < grid.cols - 1 && !grid.solidAt(c + 1, row);
      if (faced) b.drawImage(tiles, 288 + c % 2 * TILE, 96 + row % 2 * TILE, TILE, TILE, x, y, TILE, TILE);
      else r(x, y, TILE, TILE, FILL);
    }
    for (let row = 0; row < grid.rows; row++) for (let c = 0; c < grid.cols; c++) {
      if (!grid.solidAt(c, row) || grid.solidAt(c, row - 1) || isSlab(grid, c, row) || earth && out(c, row)) continue;
      const [sx, sy] = floorPiece(c);
      b.drawImage(tiles, sx, sy, TILE, 40, c * TILE, row * TILE - 1, TILE, 40);
    }
    for (let row = 0; row < grid.rows; row++) for (let c = 0; c < grid.cols; c++) {
      if (!isSlab(grid, c, row) || earth && out(c, row)) continue;
      const [sx, sy] = floorPiece(c), x = c * TILE, y = row * TILE;
      b.drawImage(tiles, sx, sy, TILE, 12, x, y - 1, TILE, 12);
      b.drawImage(cut, sx, sy + 12, TILE, 28, x, y + 11, TILE, 28);
    }
    for (const end of slabEnds(grid)) {
      const x = end.col * TILE, y = end.row * TILE, left = end.side === "left";
      if (end.against === "air") r(left ? x : x + TILE - 1, y + 1, 1, 11, "rgba(20,10,30,0.6)");
      else {
        const at = left ? x : x + TILE;
        for (let k = 0; k < 14; k++) {
          const w = 14 - k;
          r(left ? at : at - w, y + 33 + k, w, 1, k < 2 ? "#8a7aa8" : "#4a3a66");
          r(left ? at + w - 1 : at - w, y + 33 + k, 1, 1, "#2c2040");
        }
      }
    }
    if (stop === PAINTED.stone) return canvas2;
    decor("back");
    if (stop === PAINTED.standing) return canvas2;
    for (let row = 0; row < grid.rows; row++) for (let c = 0; c < grid.cols; c++) {
      if (!grid.ladderAt(c, row)) continue;
      const x = c * TILE, y = row * TILE, leftRail = !grid.ladderAt(c - 1, row);
      const rx = leftRail ? x + 2 : x + TILE - 5, sx = leftRail ? x + 5 : x;
      r(rx + 4, y + 2, 3, TILE, "rgba(5,4,12,0.3)");
      r(rx, y, 3, TILE, "#5a3524");
      r(rx, y, 1, TILE, "#8a5636");
      r(rx + 2, y, 1, TILE, "#3a2018");
      for (const ry of [3, 11]) {
        r(sx, y + ry, TILE - 5, 2, "#a26a3a");
        r(sx, y + ry + 2, TILE - 5, 1, "rgba(0,0,0,0.35)");
      }
    }
    return canvas2;
  }

  // src/render/lighting.ts
  var probe = {};
  var SOAK = 40;
  var FAN = 64;
  var NUDGE = 5e-4;
  function occluders(grid) {
    const out = [];
    for (let r = 0; r <= grid.rows; r++) {
      for (let c = 0, start = -1; c <= grid.cols; c++) {
        const edge = c < grid.cols && grid.solidAt(c, r - 1) !== grid.solidAt(c, r);
        if (edge && start < 0) start = c;
        if (!edge && start >= 0) {
          out.push({ x0: start * TILE, y0: r * TILE, x1: c * TILE, y1: r * TILE });
          start = -1;
        }
      }
    }
    for (let c = 0; c <= grid.cols; c++) {
      for (let r = 0, start = -1; r <= grid.rows; r++) {
        const edge = r < grid.rows && grid.solidAt(c - 1, r) !== grid.solidAt(c, r);
        if (edge && start < 0) start = r;
        if (!edge && start >= 0) {
          out.push({ x0: c * TILE, y0: start * TILE, x1: c * TILE, y1: r * TILE });
          start = -1;
        }
      }
    }
    return out;
  }
  function rayHit(ox, oy, dx, dy, s) {
    if (s.y0 === s.y1) {
      if (Math.abs(dy) < 1e-9) return Infinity;
      const t2 = (s.y0 - oy) / dy;
      if (t2 <= 1e-6) return Infinity;
      const x = ox + dx * t2;
      return x >= s.x0 - 1e-6 && x <= s.x1 + 1e-6 ? t2 : Infinity;
    }
    if (Math.abs(dx) < 1e-9) return Infinity;
    const t = (s.x0 - ox) / dx;
    if (t <= 1e-6) return Infinity;
    const y = oy + dy * t;
    return y >= s.y0 - 1e-6 && y <= s.y1 + 1e-6 ? t : Infinity;
  }
  function visibilityPolygon(segments, x, y, radius) {
    const near = segments.filter((s) => s.x1 >= x - radius && s.x0 <= x + radius && s.y1 >= y - radius && s.y0 <= y + radius);
    const angles = [];
    for (let i = 0; i < FAN; i++) angles.push(i / FAN * Math.PI * 2 - Math.PI);
    for (const s of near) {
      for (const [px, py] of [[s.x0, s.y0], [s.x1, s.y1]]) {
        const a = Math.atan2(py - y, px - x);
        angles.push(a - NUDGE, a, a + NUDGE);
      }
    }
    angles.sort((a, b) => a - b);
    const poly = [];
    for (const a of angles) {
      const dx = Math.cos(a), dy = Math.sin(a);
      let t = Infinity;
      for (const s of near) {
        const h = rayHit(x, y, dx, dy, s);
        if (h < t) t = h;
      }
      const d = Math.min(radius, t + SOAK);
      poly.push(x + dx * d, y + dy * d);
    }
    return poly;
  }
  function inPolygon(poly, px, py) {
    let inside = false;
    for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
      const xi = poly[i], yi = poly[i + 1], xj = poly[j], yj = poly[j + 1];
      if (yi > py !== yj > py && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function levelLights(level) {
    const out = [];
    for (const o of level.objects) {
      const kind = KINDS[o.kind];
      if (!kind || kind.role !== "decor") continue;
      const hang = "painter" in kind ? Number(o.props.length ?? 0) : 0;
      for (const l of kind.lights) out.push({ x: o.x + l.dx, y: o.y + l.dy + hang, radius: l.radius, strength: l.strength, flicker: l.flicker, color: l.color, cool: l.cool });
    }
    return out;
  }
  function shafts(level) {
    const out = [];
    for (const o of level.objects) {
      const kind = KINDS[o.kind];
      if (kind && kind.role === "decor" && "image" in kind && kind.shaft) out.push({ x: o.x - kind.anchor[0], y: o.y - kind.anchor[1] });
    }
    return out;
  }
  function shaftReach(segments, wx, wy) {
    return visibilityPolygon(segments, wx + 80, wy + 63, 300);
  }
  function clipTo(k, poly) {
    k.beginPath();
    for (let i = 0; i < poly.length; i += 2) {
      if (i) k.lineTo(poly[i], poly[i + 1]);
      else k.moveTo(poly[i], poly[i + 1]);
    }
    k.closePath();
    k.clip();
  }
  function shaftPath(k, wx, wy) {
    k.beginPath();
    k.moveTo(wx + 54, wy + 62);
    k.lineTo(wx + 106, wy + 62);
    k.lineTo(wx + 236, wy + 300);
    k.lineTo(wx + 136, wy + 300);
    k.closePath();
  }
  var MARGIN2 = 16;
  var RES = 2;
  var FALL = [0, 0.08, 0.18, 0.3, 0.45, 0.6, 0.75, 0.88, 1];
  var soft = (px) => detail.level >= FULL ? `blur(${px}px)` : "none";
  var SOFT = 1.5;
  var WASH = 0.3;
  var COOL_WASH = 0.04;
  var OVER = 0.8;
  var HAZE = 0.1;
  var DEEP = 0.8;
  var FLICK = 0.09;
  var SWAY2 = 1.6;
  var SHEEN = 0.5;
  var SHEEN_WET = 1;
  function project(k, l, c) {
    const { lean, rise } = leanOf(l, c.x, c.feet);
    k.translate(c.x, c.feet);
    k.transform(1, 0, -lean, rise, 0, 0);
    k.translate(-c.x, -c.feet);
  }
  var LightSheet = class {
    segments;
    fixed;
    beams;
    /** What each shaft of moonlight reaches, as a polygon, in the order of shafts(). */
    beamReach;
    still = /* @__PURE__ */ new Map();
    // polygons of lamps that do not move (embers, the door)
    // The maps, all at a RES-th of the size of the picture (and its margin).
    map = null;
    // what the lamps of fire add, on black
    cool = null;
    // what the cool lamps add (the moon, a flash), on black
    one = null;
    // one lamp, while the shadows of the bodies are cut out of it
    lit = null;
    // the ambient light and the lamps: what multiplies the picture
    hot = null;
    // the lamps of fire, squared: their light close to the flame
    air = null;
    // all the lamps, spread wide: the light in the air
    raw = null;
    // the picture before the light, multiplied by the hot lamps
    glint = null;
    // the light caught by the top edge of the stone
    shown = [];
    // the lamps of the last frame, for sample()
    edges;
    // the top edge of the stone, where it catches the light
    wet;
    ambient = [255, 255, 255];
    moon = [255, 255, 255];
    // the ambient light out of doors
    open;
    // the places out of doors
    stone;
    // the stone of the grid, a byte a cell: for the graphics card
    cols;
    rows;
    base = null;
    // for the graphics card: the ambient light, its alpha cut by the deep shadows
    hazeGL = false;
    // the light in the air of the last frame is the graphics card's
    /** The relief of the painted room (bumps.ts), set by the stage: the graphics card brings it out under the lamps. */
    normals = null;
    constructor(level) {
      this.segments = occluders(level.grid);
      this.fixed = levelLights(level).map((light) => ({ light, poly: visibilityPolygon(this.segments, light.x, light.y, light.radius * 1.07) }));
      this.beams = shafts(level);
      this.open = outdoors(level.objects);
      this.beamReach = this.beams.map((b) => shaftReach(this.segments, b.x, b.y));
      this.wet = level.settings.rain || level.settings.water > 0;
      const grid = level.grid;
      this.cols = grid.cols;
      this.rows = grid.rows;
      this.stone = new Uint8Array(grid.cols * grid.rows);
      for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) if (grid.solidAt(c, r)) this.stone[r * grid.cols + c] = 255;
      this.edges = Object.assign(document.createElement("canvas"), { width: level.width, height: level.height });
      const e = this.edges.getContext("2d");
      for (let row = 1; row < grid.rows; row++) for (let c = 0; c < grid.cols; c++) {
        if (!grid.solidAt(c, row) || grid.solidAt(c, row - 1)) continue;
        e.fillStyle = "#fff";
        e.fillRect(c * TILE, row * TILE - 1, TILE, 1);
        e.fillStyle = "rgba(255,255,255,0.4)";
        e.fillRect(c * TILE, row * TILE, TILE, 1);
      }
    }
    // The light of one lamp, inside what it can see.
    pour(k, l, poly, radius, strength) {
      k.save();
      clipTo(k, poly);
      const [r, g2, b] = l.color, gr = k.createRadialGradient(l.x, l.y, 0, l.x, l.y, radius);
      for (const d of FALL) {
        const w = (1 - d * d) * (1 - d * d);
        gr.addColorStop(d, `rgba(${r},${g2},${b},${(strength * w).toFixed(3)})`);
      }
      k.fillStyle = gr;
      k.beginPath();
      k.arc(l.x, l.y, radius, 0, Math.PI * 2);
      k.fill();
      k.restore();
    }
    // Adds a lamp to its map. Where a body stands in its light, the shadow of the body is cut out of
    // it first: the outline of the body, standing on its feet and leaning away from the lamp.
    add(l, poly, radius, strength, casters, camX, camY) {
      const map = (l.cool ? this.cool : this.map).getContext("2d");
      const cast = casters.filter((c) => c.own !== l && shadowOf(l, c.x, c.y));
      if (!cast.length) {
        this.pour(map, l, poly, radius, strength);
        return;
      }
      const one = this.one.getContext("2d");
      const x = Math.floor((l.x - radius - camX + MARGIN2) / RES), y = Math.floor((l.y - radius - camY + MARGIN2) / RES), size = Math.ceil(radius * 2 / RES) + 2;
      one.setTransform(1, 0, 0, 1, 0, 0);
      one.globalCompositeOperation = "source-over";
      one.globalAlpha = 1;
      one.clearRect(x, y, size, size);
      one.setTransform(1 / RES, 0, 0, 1 / RES, (MARGIN2 - camX) / RES, (MARGIN2 - camY) / RES);
      this.pour(one, l, poly, radius, strength);
      one.globalCompositeOperation = "destination-out";
      for (const c of cast) {
        const s = shadowOf(l, c.x, c.y);
        one.save();
        project(one, l, c);
        one.globalAlpha = s.alpha;
        c.draw(one);
        one.restore();
      }
      map.save();
      map.setTransform(1, 0, 0, 1, 0, 0);
      map.drawImage(this.one, x, y, size, size, x, y, size, size);
      map.restore();
    }
    /**
     * Multiplies what has been drawn by the light. `moving` lamps are worked out afresh; `resting`
     * ones (which may come and go but never move) are worked out the first time they are seen.
     * The bodies in `casters` throw their shadow on the wall behind them.
     */
    draw(g2, camX, camY, darkness, resting, moving, t, casters) {
      const W = VIEW_W + MARGIN2 * 2, H = VIEW_H + MARGIN2 * 2, w = W / RES, h = H / RES;
      const make = () => Object.assign(document.createElement("canvas"), { width: w, height: h });
      this.map ??= make();
      this.cool ??= make();
      this.one ??= make();
      this.lit ??= make();
      this.hot ??= make();
      this.air ??= make();
      const k = this.map.getContext("2d"), cool = this.cool.getContext("2d");
      const toMap = (m) => m.setTransform(1 / RES, 0, 0, 1 / RES, (MARGIN2 - camX) / RES, (MARGIN2 - camY) / RES);
      for (const m of [k, cool]) {
        m.setTransform(1, 0, 0, 1, 0, 0);
        m.globalCompositeOperation = "source-over";
        m.filter = "none";
        m.fillStyle = "#000";
        m.fillRect(0, 0, w, h);
        m.globalCompositeOperation = "lighter";
        toMap(m);
      }
      const seen = (l) => l.x + l.radius > camX - MARGIN2 && l.x - l.radius < camX + VIEW_W + MARGIN2 && l.y + l.radius > camY - MARGIN2 && l.y - l.radius < camY + VIEW_H + MARGIN2;
      this.shown = [];
      for (const { light, poly } of this.fixed) {
        if (!seen(light)) continue;
        let lamp = light;
        if (light.flicker) {
          const seed = light.x * 0.37 + light.y * 0.11, f = light.flicker, sway = SWAY2;
          lamp = { ...light, x: light.x + f * sway * flame(t * 0.8, seed + 5), y: light.y + f * sway * 0.6 * flame(t * 1.1, seed + 9) };
          const breath = f * flame(t, seed);
          this.add(lamp, poly, light.radius * (1 + 0.05 * breath), light.strength * (1 + FLICK * breath), casters, camX, camY);
        } else this.add(light, poly, light.radius, light.strength, casters, camX, camY);
        this.shown.push({ light: lamp, poly });
      }
      for (const l of resting) {
        if (!seen(l)) continue;
        const key = `${l.x},${l.y},${l.radius}`;
        let poly = this.still.get(key);
        if (!poly) {
          poly = visibilityPolygon(this.segments, l.x, l.y, l.radius);
          this.still.set(key, poly);
        }
        this.add(l, poly, l.radius, l.strength, casters, camX, camY);
        this.shown.push({ light: l, poly });
      }
      for (const l of moving) {
        if (!seen(l)) continue;
        const poly = visibilityPolygon(this.segments, l.x, l.y, l.radius);
        this.add(l, poly, l.radius, l.strength, casters, camX, camY);
        this.shown.push({ light: l, poly });
      }
      this.beams.forEach((b, i) => {
        const fade = cool.createLinearGradient(b.x + 80, b.y + 62, b.x + 186, b.y + 300);
        fade.addColorStop(0, "rgba(150,172,255,0.42)");
        fade.addColorStop(1, "rgba(150,172,255,0)");
        cool.save();
        clipTo(cool, this.beamReach[i]);
        cool.fillStyle = fade;
        shaftPath(cool, b.x, b.y);
        cool.fill();
        cool.restore();
      });
      probe.mark?.("maps");
      const gpu = lightMode.gl ? lightGL(MARGIN2, RES) : null;
      if (gpu) {
        try {
          this.drawGL(gpu, g2, camX, camY, darkness, casters, make, toMap);
          return;
        } catch (err) {
          console.warn("the light goes back to the canvas:", err);
          gpu.ok = false;
        }
      }
      this.hazeGL = false;
      const one = this.one.getContext("2d");
      const soften = (m) => {
        one.setTransform(1, 0, 0, 1, 0, 0);
        one.globalCompositeOperation = "source-over";
        one.globalAlpha = 1;
        one.clearRect(0, 0, w, h);
        one.drawImage(m.canvas, 0, 0);
        m.setTransform(1, 0, 0, 1, 0, 0);
        m.globalCompositeOperation = "source-over";
        m.filter = soft(SOFT);
        m.drawImage(this.one, 0, 0);
        m.filter = "none";
      };
      soften(k);
      soften(cool);
      this.ambient = ambientOf(darkness);
      const q = this.lit.getContext("2d");
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalCompositeOperation = "source-over";
      q.globalAlpha = 1;
      q.fillStyle = `rgb(${this.ambient[0]},${this.ambient[1]},${this.ambient[2]})`;
      q.fillRect(0, 0, w, h);
      this.moon = moonlit(darkness);
      q.fillStyle = `rgb(${this.moon[0]},${this.moon[1]},${this.moon[2]})`;
      for (const o of this.open) q.fillRect((o.x + MARGIN2 - camX) / RES, (o.y + MARGIN2 - camY) / RES, o.w / RES, o.h / RES);
      q.globalCompositeOperation = "lighter";
      q.drawImage(this.map, 0, 0);
      q.drawImage(this.cool, 0, 0);
      q.globalCompositeOperation = "source-over";
      q.filter = soft(SOFT);
      toMap(q);
      for (const c of detail.level > BARE ? casters : []) {
        const lamp = keyLight(this.shown.filter((s2) => s2.light !== c.own && inPolygon(s2.poly, c.x, c.y)).map((s2) => s2.light), c.x, c.y);
        const s = lamp && shadowOf(lamp, c.x, c.y);
        if (!lamp || !s) continue;
        q.save();
        project(q, lamp, c);
        q.globalAlpha = s.alpha * DEEP;
        c.draw(q);
        q.restore();
      }
      q.filter = "none";
      probe.mark?.("lit");
      const hk = this.hot.getContext("2d");
      hk.globalCompositeOperation = "source-over";
      hk.drawImage(this.map, 0, 0);
      hk.globalCompositeOperation = "multiply";
      hk.drawImage(this.map, 0, 0);
      one.setTransform(1, 0, 0, 1, 0, 0);
      one.globalCompositeOperation = "source-over";
      one.drawImage(this.map, 0, 0);
      one.globalCompositeOperation = "lighter";
      one.drawImage(this.cool, 0, 0);
      const ak = this.air.getContext("2d");
      ak.clearRect(0, 0, w, h);
      ak.globalCompositeOperation = "source-over";
      ak.filter = soft(12 / RES);
      ak.drawImage(this.one, 0, 0);
      ak.filter = "none";
      probe.mark?.("air");
      this.raw ??= Object.assign(document.createElement("canvas"), { width: VIEW_W, height: VIEW_H });
      const r = this.raw.getContext("2d");
      r.globalCompositeOperation = "source-over";
      r.drawImage(g2.canvas, 0, 0);
      r.globalCompositeOperation = "multiply";
      r.imageSmoothingEnabled = true;
      r.drawImage(this.hot, -MARGIN2, -MARGIN2, W, H);
      g2.save();
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.imageSmoothingEnabled = true;
      g2.globalCompositeOperation = "multiply";
      g2.drawImage(this.lit, -MARGIN2, -MARGIN2, W, H);
      g2.globalCompositeOperation = "screen";
      g2.globalAlpha = OVER;
      g2.drawImage(this.raw, 0, 0);
      g2.globalAlpha = WASH;
      g2.drawImage(this.hot, -MARGIN2, -MARGIN2, W, H);
      g2.globalAlpha = COOL_WASH;
      g2.drawImage(this.cool, -MARGIN2, -MARGIN2, W, H);
      g2.restore();
      const sheen = this.wet ? SHEEN_WET : SHEEN;
      if (sheen > 0) {
        this.glint ??= Object.assign(document.createElement("canvas"), { width: VIEW_W, height: VIEW_H });
        const e = this.glint.getContext("2d");
        e.globalCompositeOperation = "source-over";
        e.globalAlpha = 1;
        e.imageSmoothingEnabled = true;
        e.clearRect(0, 0, VIEW_W, VIEW_H);
        e.drawImage(this.hot, -MARGIN2, -MARGIN2, W, H);
        if (this.wet) {
          e.globalCompositeOperation = "lighter";
          e.globalAlpha = 0.6;
          e.drawImage(this.cool, -MARGIN2, -MARGIN2, W, H);
          e.globalAlpha = 1;
        }
        e.globalCompositeOperation = "destination-in";
        e.drawImage(this.edges, -camX, -camY);
        g2.save();
        g2.setTransform(1, 0, 0, 1, 0, 0);
        g2.globalCompositeOperation = "screen";
        g2.globalAlpha = sheen;
        g2.drawImage(this.glint, 0, 0);
        g2.restore();
      }
      probe.mark?.("composite");
    }
    // The same light, the maps handed to the graphics card. The base is drawn here: the ambient light, the moon
    // out of doors, and the deep shadow of each body cut out of its alpha (the card softens it).
    drawGL(gpu, g2, camX, camY, darkness, casters, make, toMap) {
      this.base ??= make();
      const q = this.base.getContext("2d"), w = this.base.width, h = this.base.height;
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalCompositeOperation = "source-over";
      q.globalAlpha = 1;
      q.filter = "none";
      this.ambient = ambientOf(darkness);
      q.fillStyle = `rgb(${this.ambient[0]},${this.ambient[1]},${this.ambient[2]})`;
      q.fillRect(0, 0, w, h);
      this.moon = moonlit(darkness);
      q.fillStyle = `rgb(${this.moon[0]},${this.moon[1]},${this.moon[2]})`;
      for (const o of this.open) q.fillRect((o.x + MARGIN2 - camX) / RES, (o.y + MARGIN2 - camY) / RES, o.w / RES, o.h / RES);
      q.globalCompositeOperation = "destination-out";
      toMap(q);
      for (const c of detail.level > BARE ? casters : []) {
        const lamp = keyLight(this.shown.filter((s2) => s2.light !== c.own && inPolygon(s2.poly, c.x, c.y)).map((s2) => s2.light), c.x, c.y);
        const s = lamp && shadowOf(lamp, c.x, c.y);
        if (!lamp || !s) continue;
        q.save();
        project(q, lamp, c);
        q.globalAlpha = s.alpha * DEEP;
        c.draw(q);
        q.restore();
      }
      probe.mark?.("base");
      gpu.useGrid(this.stone, this.cols, this.rows);
      gpu.compose({
        picture: g2.canvas,
        fire: this.map,
        cool: this.cool,
        base: this.base,
        camX,
        camY,
        margin: MARGIN2,
        res: RES,
        soft: SOFT,
        airSoft: 12 / RES,
        over: OVER,
        wash: WASH,
        coolWash: COOL_WASH,
        sheen: this.wet ? SHEEN_WET : SHEEN,
        wet: this.wet,
        normals: this.normals,
        lamps: this.shown.map((s) => s.light).filter((l) => !l.cool)
      });
      g2.save();
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.globalCompositeOperation = "copy";
      g2.globalAlpha = 1;
      g2.imageSmoothingEnabled = false;
      g2.drawImage(gpu.canvas, 0, 0, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
      g2.restore();
      this.hazeGL = true;
      probe.mark?.("composite");
    }
    /** The light that hangs in the air round the lamps, laid over the finished picture. */
    haze(g2) {
      const gpu = this.hazeGL ? lightGL(MARGIN2, RES) : null;
      if (gpu) {
        const [x, y, w, h] = gpu.airRect;
        g2.save();
        g2.setTransform(1, 0, 0, 1, 0, 0);
        g2.imageSmoothingEnabled = true;
        g2.globalCompositeOperation = "screen";
        g2.globalAlpha = HAZE;
        g2.drawImage(gpu.canvas, x, y, w, h, -MARGIN2, -MARGIN2, VIEW_W + MARGIN2 * 2, VIEW_H + MARGIN2 * 2);
        g2.restore();
        return;
      }
      if (!this.air) return;
      g2.save();
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.imageSmoothingEnabled = true;
      g2.globalCompositeOperation = "screen";
      g2.globalAlpha = HAZE;
      g2.drawImage(this.air, -MARGIN2, -MARGIN2, VIEW_W + MARGIN2 * 2, VIEW_H + MARGIN2 * 2);
      g2.restore();
    }
    /** The windows that throw a shaft of moonlight: the top-left corner of each. */
    get windows() {
      return this.beams;
    }
    /** The lamps of the last frame, where they were (a flame where it swayed to). */
    get lampsNow() {
      return this.shown.map((s) => s.light);
    }
    /** The ambient light of the last frame. */
    get ambientNow() {
      return this.ambient;
    }
    /** The light at a point of the level, as of the last frame: its colour, and the lamp that gives most of it (`not` left aside). */
    sample(x, y, not = null) {
      const reaching = this.shown.filter((s) => inPolygon(s.poly, x, y)).map((s) => s.light);
      return { color: lightAt(reaching, outside(this.open, x, y) ? this.moon : this.ambient, x, y), key: keyLight(reaching.filter((l) => l !== not), x, y) };
    }
  };

  // src/level/tiled.ts
  var LevelError = class extends Error {
    constructor(message) {
      super(message);
      this.name = "LevelError";
    }
  };
  var FLIP_BITS = 536870911;
  function readProps(list) {
    const props = {};
    if (Array.isArray(list)) {
      for (const p of list) if (p && typeof p.name === "string") props[p.name] = p.value;
    }
    return props;
  }
  function parseLevel(tiled, knownKinds, name2 = "") {
    const map = tiled;
    if (!map || map.type !== "map" || !Array.isArray(map.layers)) throw new LevelError("this file is not a Tiled map");
    if (map.orientation !== "orthogonal" || map.infinite) throw new LevelError("the map must be orthogonal and of a fixed size");
    if (map.tilewidth !== TILE || map.tileheight !== TILE) throw new LevelError(`the tiles must be ${TILE} pixels, they are ${map.tilewidth} x ${map.tileheight}`);
    const tileset = (map.tilesets ?? []).find((t) => t.name === "collision");
    if (!tileset) throw new LevelError('the map has no tileset named "collision"');
    const layer = map.layers.find((l) => l.type === "tilelayer" && l.name === "collision");
    if (!layer) throw new LevelError('the map has no tile layer named "collision"');
    if (!Array.isArray(layer.data) || layer.data.length !== map.width * map.height) throw new LevelError('the "collision" layer must be stored as plain numbers (CSV), uncompressed');
    const cells = new Uint8Array(map.width * map.height);
    for (let i = 0; i < cells.length; i++) {
      const gid = layer.data[i] & FLIP_BITS;
      if (gid === 0) cells[i] = AIR;
      else if (gid === tileset.firstgid) cells[i] = STONE;
      else if (gid === tileset.firstgid + 1) cells[i] = LADDER;
      else if (gid === tileset.firstgid + 2) cells[i] = PLATFORM;
      else throw new LevelError(`the "collision" layer uses tile ${gid} at column ${i % map.width}, row ${Math.floor(i / map.width)}: only the three tiles of the "collision" tileset mean something there`);
    }
    const objects = [];
    for (const group of map.layers) {
      if (group.type !== "objectgroup") continue;
      for (const o of group.objects ?? []) {
        const kind = o.type || o.class || "";
        if (!kind) throw new LevelError(`object ${o.id} in layer "${group.name}" has no type`);
        if (!knownKinds.has(kind)) throw new LevelError(`unknown kind "${kind}" (object ${o.id} in layer "${group.name}")`);
        objects.push({ kind, x: o.x, y: o.y, props: readProps(o.properties) });
      }
    }
    const p = readProps(map.properties);
    const settings = {
      name: name2,
      title: typeof p.title === "string" ? p.title : name2.toUpperCase(),
      darkness: typeof p.darkness === "number" ? p.darkness : 0.5,
      music: typeof p.music === "string" ? p.music : "",
      mist: p.mist === true,
      bats: typeof p.bats === "number" ? p.bats : 0,
      sky: p.sky === true,
      snow: p.snow === true,
      storm: p.storm === true,
      omen: p.omen === true,
      intro: typeof p.intro === "string" ? p.intro : "",
      collapse: typeof p.collapse === "number" && p.collapse > 0 ? p.collapse : 0,
      water: typeof p.water === "number" && p.water > 0 ? p.water : 0,
      rain: p.rain === true,
      skyline: typeof p.skyline === "string" ? p.skyline : "",
      restless: typeof p.restless === "number" && p.restless > 0 ? p.restless : 0,
      tremor: typeof p.tremor === "number" && p.tremor > 0 ? p.tremor : 0,
      fliers: typeof p.fliers === "string" ? p.fliers : "",
      ending: typeof p.ending === "string" ? p.ending : "",
      demo: p.demo === true
    };
    return { grid: new Grid(map.width, map.height, cells), objects, settings, width: map.width * TILE, height: map.height * TILE };
  }

  // src/levels.ts
  var table = globalThis.LEVELS ?? {};
  var LEVELS2 = table;
  var LEVEL_NAMES = Object.keys(table);

  // src/sim/reaper.ts
  var REAPER = {
    hp: 12,
    wake: 230,
    // px: how near the hero must come, across, to wake it
    waking: 1.2,
    // seconds it takes to come out of the stone
    speed: 58,
    hover: 6,
    // px a second it floats at the hero; px over its floor
    reach: 62,
    // px: its blade, from its middle
    windup: 0.55,
    sweep: 0.3,
    rest: 0.8,
    far: 130,
    // px: beyond this it throws its scythe rather than come
    hold: 0.45,
    // seconds it takes to throw
    scythe: { speed: 270, out: 230, catch: 18, half: 10 },
    hurt: 1,
    stun: 0.22,
    dust: 1.4
    // seconds it takes to fall to dust
  };
  var to2 = (e, mode) => {
    e.mode = mode;
    e.modeT = 0;
    e.struck = false;
  };
  function stepReaper(e, a, dt, held) {
    const hero2 = a.hero, cx = centreX(e), hx = centreX(hero2), dx = hx - cx, side = dx >= 0 ? 1 : -1;
    e.modeT += dt;
    e.animT += dt;
    stepScythe(e, a, dt, held);
    switch (e.mode) {
      case "stone":
        if (a.playing && Math.abs(dx) < REAPER.wake && Math.abs(hero2.y + hero2.h - e.spawnY) < 120) {
          to2(e, "waking");
          a.emit({ type: "sound", name: "reaper" });
          a.emit({ type: "debris", x: cx, y: e.y + 10, count: 10 });
          a.shake(0.3);
        }
        return;
      case "waking":
        e.y = e.spawnY - e.h - REAPER.hover * Math.min(1, e.modeT / REAPER.waking);
        if (e.modeT >= REAPER.waking) to2(e, "drift");
        return;
      case "dust":
        if (e.modeT >= REAPER.dust) e.dead = 1;
        return;
      case "stunned":
        if (e.modeT >= REAPER.stun) to2(e, "drift");
        return;
      case "drift": {
        e.facing = side;
        e.y = e.spawnY - e.h - REAPER.hover + Math.sin(e.animT * 2.2) * 3;
        if (!a.playing) return;
        if (Math.abs(dx) <= REAPER.reach - 8) {
          to2(e, "windup");
          return;
        }
        if (Math.abs(dx) > REAPER.far && !held.scythe && e.cool <= 0) {
          to2(e, "throw");
          return;
        }
        e.cool = Math.max(0, e.cool - dt);
        e.x += side * REAPER.speed * dt;
        return;
      }
      case "windup":
        if (e.modeT >= REAPER.windup) to2(e, "sweep");
        return;
      case "sweep":
        if (!e.struck && Math.abs(dx) < REAPER.reach && hero2.y < e.y + e.h && hero2.y + hero2.h > e.y) {
          e.struck = true;
          a.hurt(side, REAPER.hurt, false);
        }
        if (e.modeT >= REAPER.sweep) to2(e, "rest");
        return;
      case "rest":
        if (e.modeT >= REAPER.rest) to2(e, "drift");
        return;
      case "throw":
        if (e.modeT >= REAPER.hold) {
          held.scythe = { x: cx, y: e.y + e.h * 0.45, vx: e.facing * REAPER.scythe.speed, fromX: cx, back: false, t: 0 };
          a.emit({ type: "sound", name: "breath" });
          e.cool = 2.5;
          to2(e, "drift");
        }
        return;
    }
  }
  function stepScythe(e, a, dt, held) {
    const s = held.scythe;
    if (!s) return;
    s.t += dt;
    if (!s.back) {
      s.x += s.vx * dt;
      if (Math.abs(s.x - s.fromX) >= REAPER.scythe.out) s.back = true;
    } else {
      const home = centreX(e), d = home - s.x;
      s.x += Math.sign(d) * Math.min(Math.abs(d), REAPER.scythe.speed * dt);
      s.y += (e.y + e.h * 0.45 - s.y) * Math.min(1, 4 * dt);
      if (Math.abs(d) < REAPER.scythe.catch) {
        held.scythe = null;
        return;
      }
    }
    const h = a.hero, r = REAPER.scythe.half;
    if (a.playing && h.x < s.x + r && h.x + h.w > s.x - r && h.y < s.y + r && h.y + h.h > s.y - r) {
      const got = a.hurt(s.x <= h.x + h.w / 2 ? 1 : -1, REAPER.hurt, false);
      if (got) s.back = true;
    }
  }
  function strikeReaper(e, damage) {
    e.hp -= damage;
    if (e.hp <= 0) {
      to2(e, "dust");
      return true;
    }
    to2(e, "stunned");
    return false;
  }
  var reaperThere = (e) => e.mode !== "stone" && e.mode !== "waking" && e.mode !== "dust";

  // src/sim/creatures.ts
  var SKULL = {
    hurt: 1,
    range: 150,
    high: 90,
    // px: how near the hero must be, across and up or down, for it to fly at him
    flare: 0.45,
    // seconds its fire flares up before it flies: the warning
    dash: 330,
    dashTime: 0.8,
    // px a second, and for how long at most
    back: 90,
    drift: 50,
    // px a second, going home and hovering
    cool: 1.4,
    // seconds before it flies again
    out: 6
    // seconds it lies out after a blow, before it lights again
  };
  var HOUND = {
    hurt: 1,
    hp: 2,
    sight: 230,
    // px: a hero on its floor this near wakes it
    run: 195,
    // faster than the hero
    leapRange: 70,
    leapVx: 250,
    leapVy: 360,
    rest: 0.6,
    // seconds it gathers itself after a leap
    back: 9
    // seconds before it comes back where it sat
  };
  var GHOST = {
    hurt: 1,
    haunt: 220,
    // px: it haunts this far either side of its place
    near: [56, 80],
    // px: how far from the hero it comes out
    appear: 0.6,
    idle: 1,
    windup: 0.5,
    scream: 0.35,
    vanish: 0.6,
    reach: 90,
    // px: how far its shriek carries
    away: [2.2, 3.6],
    // seconds it stays away, in turn
    driven: 6
    // seconds it stays away when a blow drives it off
  };
  var CROW = {
    hurt: 1,
    wake: 150,
    high: 150,
    // px: how near the hero must come, across and up or down, to wake it
    rise: 0.35,
    climb: 70,
    // seconds it rises from its perch, and how fast
    dive: 1,
    speed: 210,
    // seconds it dives at where the hero was, and how fast
    away: 1.4,
    flee: 150
    // seconds it flies off after, and how fast, then it is gone
  };
  var to3 = (e, mode) => {
    e.mode = mode;
    e.modeT = 0;
    e.struck = false;
  };
  var towards = (e, tx, ty, speed, dt) => {
    const cx = centreX(e), cy = e.y + e.h / 2, dx = tx - cx, dy = ty - cy, d = Math.hypot(dx, dy);
    if (d > 0.01) {
      const k = Math.min(d, speed * dt) / d;
      e.x += dx * k;
      e.y += dy * k;
      if (Math.abs(dx) > 1) e.facing = dx > 0 ? 1 : -1;
    }
    return d;
  };
  var sideOf = (hero2, e) => centreX(hero2) >= centreX(e) ? 1 : -1;
  var overlap2 = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  function stepSkull(e, a, dt) {
    const hero2 = a.hero, homeX = e.spawnX, homeY = e.spawnY - e.h / 2;
    e.modeT += dt;
    e.animT += dt;
    e.invul = Math.max(0, e.invul - dt);
    e.cool = Math.max(0, e.cool - dt);
    const cx = centreX(e), cy = e.y + e.h / 2, hx = centreX(hero2), hy = hero2.y + hero2.h / 2;
    switch (e.mode) {
      case "hover":
        towards(e, homeX + Math.sin(e.animT * 0.9) * 22, homeY + Math.sin(e.animT * 1.7) * 7, SKULL.drift, dt);
        if (a.playing && e.cool <= 0 && Math.abs(hx - cx) < SKULL.range && Math.abs(hy - cy) < SKULL.high) {
          to3(e, "flare");
          e.facing = hx >= cx ? 1 : -1;
          a.emit({ type: "sound", name: "flare" });
        }
        break;
      case "flare":
        if (e.modeT >= SKULL.flare) {
          const dx = hx - cx, dy = hy - cy, d = Math.hypot(dx, dy) || 1;
          e.vx = dx / d * SKULL.dash;
          e.vy = dy / d * SKULL.dash;
          to3(e, "dash");
        }
        break;
      case "dash": {
        const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
        if (a.grid.solidAt(Math.floor((nx + e.w / 2) / TILE), Math.floor((ny + e.h / 2) / TILE)) || e.modeT >= SKULL.dashTime) {
          to3(e, "back");
          e.cool = SKULL.cool;
        } else {
          e.x = nx;
          e.y = ny;
        }
        break;
      }
      case "back":
        if (towards(e, homeX, homeY, SKULL.back, dt) < 4) to3(e, "hover");
        break;
      case "out":
        e.vy = Math.min(TUNING.maxFall, e.vy + TUNING.gravity * dt);
        if (e.onGround) e.vx *= Math.exp(-6 * dt);
        move(e, a.grid, dt, () => {
        });
        if (e.modeT >= SKULL.out) {
          to3(e, "back");
          e.invul = 0.6;
          e.cool = SKULL.cool;
          a.emit({ type: "effect", kind: "collect-burst", x: centreX(e), y: e.y + e.h + 20, flip: false });
        }
        return;
    }
    if (a.playing && (e.mode === "dash" || e.mode === "hover" || e.mode === "flare") && e.invul <= 0 && overlap2(e, hero2)) {
      if (a.hurt(sideOf(hero2, e), SKULL.hurt, false)) {
        to3(e, "back");
        e.cool = SKULL.cool;
      }
    }
  }
  function strikeSkull(e, dir) {
    to3(e, "out");
    e.vx = dir * 120;
    e.vy = -140;
    e.onGround = false;
  }
  function stepCrow(e, a, dt) {
    const hero2 = a.hero;
    e.modeT += dt;
    e.animT += dt;
    if (e.mode === "fallen") {
      e.vy = Math.min(TUNING.maxFall, e.vy + TUNING.gravity * dt);
      if (e.onGround) e.vx = 0;
      move(e, a.grid, dt, () => {
      });
      return;
    }
    if (e.dead > 0) return;
    const cx = centreX(e), cy = e.y + e.h / 2, hx = centreX(hero2), hy = hero2.y + hero2.h / 3;
    switch (e.mode) {
      case "perch":
        if (a.playing && Math.abs(hx - cx) < CROW.wake && Math.abs(hy - cy) < CROW.high) {
          to3(e, "rise");
          e.facing = hx >= cx ? 1 : -1;
          a.emit({ type: "sound", name: "caw" });
        }
        return;
      case "rise":
        e.y -= CROW.climb * dt;
        e.x -= e.facing * 20 * dt;
        if (e.modeT >= CROW.rise) {
          const dx = hx - cx, dy = hy - cy, d = Math.hypot(dx, dy) || 1;
          e.vx = dx / d * CROW.speed;
          e.vy = dy / d * CROW.speed;
          e.facing = dx >= 0 ? 1 : -1;
          to3(e, "dive");
        }
        break;
      case "dive":
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.modeT >= CROW.dive) {
          to3(e, "away");
          e.vy = -CROW.flee * 0.6;
          e.vx = e.facing * CROW.flee;
        }
        break;
      case "away":
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.modeT >= CROW.away) {
          to3(e, "gone");
          e.dead = 1;
        }
        return;
    }
    if (a.playing && e.mode === "dive" && overlap2(e, hero2)) {
      const got = a.hurt(sideOf(hero2, e), CROW.hurt, false);
      if (got === "blocked") strikeCrow(e, sideOf(e, hero2));
      else if (got) {
        to3(e, "away");
        e.vy = -CROW.flee * 0.6;
        e.vx = e.facing * CROW.flee;
      }
    }
  }
  function strikeCrow(e, dir) {
    to3(e, "fallen");
    e.dead = 1;
    e.vx = dir * 90;
    e.vy = -120;
    e.onGround = false;
  }
  function stepHound(e, a, dt) {
    const hero2 = a.hero;
    if (e.dead > 0) {
      e.dead -= dt;
      if (e.dead <= 0) {
        e.dead = 0;
        e.hp = HOUND.hp;
        e.invul = 1;
        e.stun = 0;
        e.x = e.spawnX - e.w / 2;
        e.y = e.spawnY - e.h;
        e.vx = 0;
        e.vy = 0;
        to3(e, "sit");
      }
      return;
    }
    e.modeT += dt;
    e.invul = Math.max(0, e.invul - dt);
    e.stun = Math.max(0, e.stun - dt);
    const dx = centreX(hero2) - centreX(e);
    const sameFloor = hero2.lastFloor === e.lastFloor || hero2.onGround && Math.abs(dx) < HOUND.sight * 2 && a.grid.walkable(centreX(e), feetY(e), centreX(hero2), feetY(hero2));
    if (e.stun > 0) e.vx *= Math.exp(-5 * dt);
    else switch (e.mode) {
      case "sit":
        e.vx = 0;
        if (a.playing && sameFloor && Math.abs(dx) < HOUND.sight) {
          to3(e, "run");
          a.emit({ type: "sound", name: "growl" });
        }
        break;
      case "run": {
        if (Math.abs(dx) > 2) e.facing = dx > 0 ? 1 : -1;
        const ahead = !e.onGround || a.grid.groundUnder(centreX(e) + e.facing * 14, feetY(e)) !== null;
        e.vx = ahead ? e.facing * HOUND.run : 0;
        const bite = sameFloor && Math.abs(dx) < HOUND.leapRange;
        const over2 = !ahead && dx * e.facing > 0 && Math.abs(feetY(hero2) - feetY(e)) < 48 && leapClears(e, a.grid);
        if (a.playing && e.onGround && (bite || over2)) {
          e.vx = e.facing * HOUND.leapVx;
          e.vy = -HOUND.leapVy;
          e.onGround = false;
          to3(e, "leap");
          a.emit({ type: "sound", name: "bark" });
        } else if (!sameFloor && e.modeT > 2) to3(e, "sit");
        break;
      }
      case "leap":
        if (e.onGround && e.modeT > 0.1) to3(e, "land");
        break;
      case "land":
        e.vx *= Math.exp(-8 * dt);
        if (e.modeT >= HOUND.rest) to3(e, "run");
        break;
    }
    e.vy = Math.min(TUNING.maxFall, e.vy + TUNING.gravity * dt);
    move(e, a.grid, dt, a.emit);
    e.animT += dt;
    if (a.playing && (e.mode === "run" || e.mode === "leap") && e.stun <= 0 && e.invul <= 0 && overlap2(e, hero2)) {
      const outcome = a.hurt(sideOf(hero2, e), HOUND.hurt, false);
      if (outcome) {
        to3(e, "land");
        if (outcome === "blocked") {
          e.vx = -e.facing * 220;
          e.vy = -160;
          e.onGround = false;
        }
      }
    }
  }
  function leapClears(e, grid) {
    const x0 = centreX(e), y = feetY(e);
    const reach2 = HOUND.leapVx * 2 * HOUND.leapVy / TUNING.gravity - e.w / 2;
    for (let d = 8; d <= reach2; d += 4) {
      const x = x0 + e.facing * d;
      if (grid.solidAt(Math.floor(x / TILE), Math.round(y / TILE) - 1)) return false;
      if (grid.groundUnder(x, y) !== null && grid.groundUnder(x + e.facing * e.w / 2, y) !== null && d > 12) return true;
    }
    return false;
  }
  function strikeHound(e, dir, damage) {
    e.hp = Math.max(0, e.hp - damage);
    if (e.hp <= 0) {
      e.dead = HOUND.back;
      e.vx = 0;
      return true;
    }
    e.stun = 0.4;
    e.vx = dir * 160;
    e.vy = -140;
    e.onGround = false;
    if (e.mode === "sit") to3(e, "run");
    return false;
  }
  function stepGhost(e, a, dt) {
    const hero2 = a.hero, hx = centreX(hero2);
    e.modeT += dt;
    e.animT += dt;
    switch (e.mode) {
      case "away":
        if (e.modeT >= e.cool && a.playing && Math.abs(hx - e.spawnX) < GHOST.haunt) {
          const side = e.look % 2 ? 1 : -1, far = GHOST.near[0] + e.look * 7 % 5 / 4 * (GHOST.near[1] - GHOST.near[0]);
          e.look++;
          let x = hx + side * far;
          if (Math.abs(x - e.spawnX) > GHOST.haunt || x < TILE * 2 || x > a.width - TILE * 2) x = hx - side * far;
          e.x = x - e.w / 2;
          e.y = hero2.lastFloor * TILE - 2 - e.h;
          e.facing = hx >= x ? 1 : -1;
          to3(e, "appear");
        }
        break;
      case "appear":
        if (e.modeT >= GHOST.appear) to3(e, "idle");
        break;
      case "idle":
        e.facing = sideOf(hero2, e);
        if (e.modeT >= GHOST.idle) to3(e, "shriek");
        break;
      case "shriek":
        if (!e.struck && e.modeT >= GHOST.windup) {
          e.struck = true;
          a.emit({ type: "sound", name: "shriek" });
          if (a.playing && Math.abs(hx - centreX(e)) < GHOST.reach && Math.abs(feetY(hero2) - feetY(e)) < 30) a.hurt(sideOf(hero2, e), GHOST.hurt, false);
        }
        if (e.modeT >= GHOST.windup + GHOST.scream) {
          e.cool = GHOST.away[e.look % 2];
          to3(e, "vanish");
        }
        break;
      case "vanish":
        if (e.modeT >= GHOST.vanish) to3(e, "away");
        break;
    }
  }
  function ghostThere(e) {
    return e.mode === "idle" || e.mode === "shriek" || e.mode === "appear" && e.modeT > GHOST.appear / 2;
  }
  function strikeGhost(e) {
    to3(e, "vanish");
    e.cool = GHOST.driven;
  }

  // src/sim/fall.ts
  var FALL2 = {
    grace: 2,
    // seconds the tower holds before it starts to come down
    top: -60,
    // px: where the collapse starts, over the top of the level
    every: 0.3,
    // seconds between two stones
    ahead: 10,
    // px under the collapse where a stone breaks off
    rock: 1,
    // what a stone costs the hero: the guard does not stop it
    gravity: 900
  };
  function makeFall(speed) {
    return { y: FALL2.top, speed, t: 0, next: FALL2.every, rocks: [], seed: 2654435769 };
  }
  function chance(f) {
    f.seed = f.seed + 1831565813 >>> 0;
    let z = f.seed;
    z = Math.imul(z ^ z >>> 15, z | 1);
    z ^= z + Math.imul(z ^ z >>> 7, z | 61);
    return ((z ^ z >>> 14) >>> 0) / 4294967296;
  }
  var touches = (r, a) => r.x + r.size / 2 > a.x && r.x - r.size / 2 < a.x + a.w && r.y + r.size / 2 > a.y && r.y - r.size / 2 < a.y + a.h;
  function stepFall(f, a, crush, dt) {
    f.t += dt;
    if (f.t > FALL2.grace) f.y += f.speed * dt;
    if ((f.next -= dt) <= 0) {
      f.next = FALL2.every;
      f.rocks.push({ x: 24 + chance(f) * (a.width - 48), y: f.y + FALL2.ahead, vy: 30, size: 7 + Math.floor(chance(f) * 8) });
    }
    const hero2 = a.hero;
    f.rocks = f.rocks.filter((r) => {
      r.vy += FALL2.gravity * dt;
      r.y += r.vy * dt;
      if (a.playing && touches(r, hero2)) {
        a.hurt(hero2.x + hero2.w / 2 >= r.x ? 1 : -1, FALL2.rock, true);
        a.emit({ type: "debris", x: r.x, y: r.y, count: 8 });
        return false;
      }
      if (a.grid.solidAt(Math.floor(r.x / TILE), Math.floor((r.y + r.size / 2) / TILE))) {
        a.emit({ type: "debris", x: r.x, y: r.y, count: 6 });
        return false;
      }
      return r.y < a.grid.rows * TILE + 40;
    });
    if (a.playing && hero2.y < f.y) crush();
  }

  // src/sim/drowned.ts
  var DROWNED = {
    hp: 2,
    hurt: 1,
    wake: 90,
    // px: a hero this near, across...
    high: 40,
    // ...and this near up or down, wakes it
    rise: 1,
    // seconds to come up out of the water
    speed: 30,
    // px a second: it drags itself through the water
    stagger: 0.45,
    push: 70,
    // a blow that does not send it under: how long it reels, how far
    sink: 0.7,
    // seconds to go back under
    rest: 6
    // seconds it lies under before it can rise again
  };
  function to4(e, mode) {
    e.mode = mode;
    e.modeT = 0;
  }
  function drownedThere(e) {
    return e.mode === "walk" || e.mode === "stagger" || e.mode === "rise" && e.modeT > DROWNED.rise * 0.5;
  }
  function drownedHurts(e) {
    return e.mode === "walk" || e.mode === "stagger";
  }
  function stepDrowned(e, a, water, dt) {
    e.modeT += dt;
    e.invul = Math.max(0, e.invul - dt);
    const hero2 = a.hero, dx = centreX(hero2) - centreX(e);
    switch (e.mode) {
      case "sunk":
        e.vx = 0;
        if (e.modeT < e.cool || !a.playing) return;
        if (Math.abs(dx) < DROWNED.wake && Math.abs(feetY(hero2) - feetY(e)) < DROWNED.high) {
          to4(e, "rise");
          e.facing = dx >= 0 ? 1 : -1;
          a.emit({ type: "splash", x: centreX(e), y: water, size: 2 });
          a.emit({ type: "sound", name: "gurgle" });
        }
        return;
      case "rise":
        e.vx = 0;
        if (e.modeT >= DROWNED.rise) to4(e, "walk");
        return;
      case "sink":
        e.vx = 0;
        if (e.modeT >= DROWNED.sink) {
          e.x = e.spawnX - e.w / 2;
          e.y = e.spawnY - e.h;
          e.vy = 0;
          e.hp = DROWNED.hp;
          e.cool = DROWNED.rest;
          to4(e, "sunk");
        }
        return;
      case "walk": {
        if (Math.abs(dx) > 2) e.facing = dx > 0 ? 1 : -1;
        const ahead = a.grid.groundUnder(centreX(e) + e.facing * 10, feetY(e));
        const wet = ahead !== null && ahead > water;
        e.vx = a.playing && wet && Math.abs(dx) > 4 ? e.facing * DROWNED.speed : 0;
        if (e.vx) e.animT += dt;
        break;
      }
      case "stagger":
        e.vx *= Math.exp(-6 * dt);
        if (e.modeT >= DROWNED.stagger) to4(e, "walk");
        break;
    }
    e.vy = Math.min(TUNING.maxFall, e.vy + TUNING.gravity * dt);
    move(e, a.grid, dt, a.emit);
  }
  function strikeDrowned(e, dir, damage) {
    e.hp = Math.max(0, e.hp - damage);
    if (e.hp <= 0) {
      to4(e, "sink");
      e.vx = 0;
      return true;
    }
    to4(e, "stagger");
    e.vx = dir * DROWNED.push;
    e.invul = 0.2;
    return false;
  }

  // src/sim/ghoul.ts
  var GHOUL_SPEED = 118;
  var RELIGHT_GRACE = 1.2;
  var LOOK_AHEAD = 10;
  function stepGhoul(e, hero2, grid, dt, playing, emit) {
    e.invul = Math.max(0, e.invul - dt);
    if (e.dead > 0) {
      e.dead -= dt;
      if (e.dead <= 0) {
        e.x = e.spawnX - e.w / 2;
        e.y = e.spawnY - e.h;
        e.vx = 0;
        e.vy = 0;
        e.invul = RELIGHT_GRACE;
        e.facing = hero2.x + hero2.w / 2 < e.spawnX ? -1 : 1;
      }
      return;
    }
    let speed = 0;
    if (playing) {
      const middle = e.x + e.w / 2;
      const hx = hero2.x + hero2.w / 2, feet = e.y + e.h;
      const chasing = hero2.onGround && (hero2.lastFloor === e.lastFloor || Math.abs(hx - middle) < 700 && grid.walkable(middle, feet, hx, hero2.y + hero2.h));
      if (chasing) {
        const d = hx - middle;
        if (d !== 0) e.facing = d > 0 ? 1 : -1;
      }
      const floorAhead = !e.onGround || grid.groundUnder(middle + e.facing * LOOK_AHEAD, feet) !== null;
      if (chasing) speed = floorAhead ? GHOUL_SPEED : 0;
      else {
        if (e.blocked || !floorAhead) e.facing = e.facing > 0 ? -1 : 1;
        speed = GHOUL_SPEED;
      }
    }
    e.vx = e.facing * speed;
    e.vy = Math.min(TUNING.maxFall, e.vy + TUNING.gravity * dt);
    move(e, grid, dt, emit);
    e.animT += dt;
  }

  // src/sim/shade.ts
  var SHADE_PACE = 0.84;
  var SHADE_WINDUP = 0.3;
  var SHADE_STRIKE = 0.16;
  var SHADE_REACH = 32;
  var SHADE_AGAIN = 0.16;
  var SHADE_GUARD = 0.5;
  var SHADE_GUARD_REST = 2.4;
  var SHADE_GUARD_RANGE = 70;
  var AT_LADDER = 6;
  var STRIKE_RANGE = 34;
  var STRIKE_HEIGHT = 24;
  var STAND_OFF = 20;
  var LOOK_AHEAD2 = 10;
  var JUMPABLE = 5;
  function thinkShade(e, hero2, grid, playing) {
    if (e.stun > 0 || e.ko > 0 || e.dazed > 0 || e.guardT > 0 || e.windup > 0 || e.strike > 0 || e.recover > 0 || !playing) return NO_CONTROLS;
    const out = { ...NO_CONTROLS, jump: true };
    const ecx = e.x + e.w / 2, pcx = hero2.x + hero2.w / 2;
    if (e.climbing) {
      const goal = hero2.lastFloor * TILE, feet2 = e.y + e.h;
      if (e.climbDir < 0 && goal > feet2 + 24) e.climbDir = 1;
      else if (e.climbDir > 0 && goal < feet2 - 24) e.climbDir = -1;
      out.up = e.climbDir < 0;
      out.down = e.climbDir > 0;
      return out;
    }
    if (!e.onGround) {
      out.x = e.airDir;
      return out;
    }
    const ef = e.lastFloor, pf = hero2.lastFloor, feet = e.y + e.h;
    const same = pf === ef || hero2.onGround && Math.abs(pcx - ecx) < 700 && grid.walkable(ecx, feet, pcx, hero2.y + hero2.h);
    let target = pcx;
    let via = null;
    if (!same) {
      let best = Infinity;
      for (const l of grid.ladders) {
        if (pf < ef ? l.rowBottom + 1 !== ef : l.rowTop !== ef) continue;
        if (grid.groundAt(ecx) !== null && !grid.walkable(ecx, feet, l.x, (pf < ef ? l.rowBottom + 1 : l.rowTop) * TILE)) continue;
        const cost = Math.abs(ecx - l.x) + Math.abs(l.x - pcx) * 0.6;
        if (cost < best) {
          best = cost;
          via = l;
        }
      }
      if (via) target = via.x;
    }
    const d = target - ecx;
    if (via && Math.abs(d) < AT_LADDER) {
      e.climbDir = pf < ef ? -1 : 1;
      out.up = e.climbDir < 0;
      out.down = e.climbDir > 0;
      return out;
    }
    if (!via && same && Math.abs(d) < STRIKE_RANGE && Math.abs(hero2.y - e.y) < STRIKE_HEIGHT && e.cool <= 0 && hero2.invul <= 0) {
      if (d !== 0) e.facing = d > 0 ? 1 : -1;
      e.windup = SHADE_WINDUP;
      e.vx = 0;
      e.chain = 0;
      return out;
    }
    if (Math.abs(d) > (via ? 4 : STAND_OFF)) out.x = d > 0 ? 1 : -1;
    else if (!via && d !== 0) e.facing = d > 0 ? 1 : -1;
    if (out.x) {
      e.facing = out.x;
      const ahead = Math.floor((ecx + out.x * LOOK_AHEAD2) / TILE);
      if (grid.groundUnder(ecx + out.x * LOOK_AHEAD2, feet) === null) {
        let lands = false;
        for (let k = 1; k <= JUMPABLE; k++) if (grid.floorAt(ahead + out.x * k, ef)) {
          lands = true;
          break;
        }
        if (lands && (target - (ahead * TILE + TILE / 2)) * out.x > 0 && pf <= ef) out.jumpPressed = true;
      }
    }
    e.airDir = out.x;
    return out;
  }

  // src/sim/world.ts
  var STEP = 1 / 120;
  var GRAVE = { near: 110, height: 60 };
  var RESTLESS = { most: 3, near: 90, far: 220, gone: 520 };
  var HAND = { hp: 3, reach: 9, hold: 1.6, squeeze: 1, sink: 0.4, rest: 3.5 };
  var DOOR_W = 32;
  var DOOR_H = 64;
  var EMBER_REACH = 8;
  var EMBER_BURST_DROP = 30;
  var COMBO_WINDOW = 0.45;
  var CHAIN = { punch: "kick", kick: "sweep", sweep: "punch" };
  var LUNGE = 300;
  var START_GRACE = 1.5;
  var STRIKE_BUFFER = 0.16;
  var BLOOD = { light: 30, heavy: 55, hurt: 36, finish: 140, back: 80, trickle: 3 };
  var BLEEDING = { light: 0.3, heavy: 0.8, hurt: 0.4 };
  var TRICKLE_EVERY = 0.06;
  var FINISH_CHUNKS = 14;
  var HIT = { shade: 2, ghoul: 1 };
  var DAZE = 3;
  var DAZED_BACK_HP = 2;
  var SLOW = 0.35;
  var STRIKES = {
    punch: { time: 0.36, from: 0.07, to: 0.26, reach: 36, top: 6, height: 20, damage: 1, heavy: false, launch: false, pierce: false, blood: 30 },
    kick: { time: 0.42, from: 0.1, to: 0.3, reach: 34, top: -4, height: 34, damage: 2, heavy: true, launch: false, pierce: false, blood: 55 },
    sweep: { time: 0.42, from: 0.12, to: 0.3, reach: 38, top: 14, height: 26, damage: 2, heavy: true, launch: true, pierce: false, blood: 80 },
    flying: { time: 0.5, from: 0.04, to: 9, reach: 26, top: 14, height: 22, damage: 2, heavy: true, launch: true, pierce: true, blood: 55 }
  };
  var CHARGE = { time: 0.3, speed: 540, reach: 10, trail: 0.02, after: 140 };
  var CHARGE_BLOW = { damage: 3, heavy: true, launch: true, pierce: true, blood: 90 };
  var MOTION = 0.35;
  var GUARD_PUSH = 150;
  var GUARD_SAFE = 0.3;
  var WATER = { pace: 0.62, deep: 4, step: 22, fall: 160 };
  var KNOCK = { near: { vx: 110, vy: 120, stun: 0.6 }, far: { vx: 350, vy: 300, stun: 1 } };
  var overlap3 = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  var IMPALED = /* @__PURE__ */ new Set(["shade", "hound", "skeleton", "ghoul"]);
  var World = class {
    constructor(level) {
      this.level = level;
      this.grid = level.grid;
      this.grid.terrain = terrainOf(level.objects, level.width);
      let hero2 = null;
      for (const o of level.objects) {
        const kind = KINDS[o.kind];
        if (!kind) continue;
        if (kind.role === "spawn") {
          const actor = makeActor(kind.actor, o.x, o.y);
          if (kind.actor === "hero") hero2 = actor;
          else if (kind.actor === "demon") {
            actor.hp = DEMON.hp;
            const arch = level.objects.filter((a) => a.kind === "arch").sort((p, q) => Number(q.props.width ?? 80) - Number(p.props.width ?? 80))[0];
            this.boss = makeDemon(actor, arch ? { x: arch.x, y: arch.y - Number(arch.props.height ?? 88) / 2 } : void 0);
            this.foes.push(actor);
          } else {
            if (kind.actor === "shade" || kind.actor === "skull") actor.cool = START_GRACE;
            else if (kind.actor === "ghoul") actor.invul = START_GRACE;
            actor.mode = kind.actor === "skull" ? "hover" : kind.actor === "hound" ? "sit" : kind.actor === "ghost" ? "away" : kind.actor === "crow" ? "perch" : kind.actor === "hand" ? "buried" : kind.actor === "reaper" ? "stone" : kind.actor === "drowned" ? "sunk" : kind.actor === "beast" ? "wait" : "";
            if (kind.actor === "reaper") actor.hp = REAPER.hp;
            if (kind.actor === "hand") actor.hp = HAND.hp;
            if (kind.actor === "drowned") actor.hp = DROWNED.hp;
            if (kind.actor === "beast") actor.hp = BEAST.hp;
            if (kind.actor === "hound") actor.hp = 2;
            if (kind.actor === "ghost") actor.cool = GHOST.away[0];
            this.foes.push(actor);
          }
        } else if (kind.role === "ember") this.embers.push({ x: o.x, y: o.y, taken: false });
        else if (kind.role === "door") this.door = { x: o.x - DOOR_W / 2, y: o.y - DOOR_H, w: DOOR_W, h: DOOR_H };
        else if (kind.role === "grave") this.graves.push({ x: o.x, y: o.y });
        else if (kind.role === "bell") this.bell = true;
        else if (kind.role === "heal") this.candles.push({ x: o.x, y: o.y, lit: true });
        else if (kind.role === "brazier") this.braziers.push({ x: o.x, y: o.y, lit: false });
        else if (kind.role === "hazard") this.hazards.push({ x: o.x, y: o.y, w: Number(o.props.width ?? 32), h: TILE });
      }
      if (!hero2) throw new Error(`level "${level.settings.name}" has no hero`);
      this.hero = hero2;
      this.wasOpen = this.doorOpen;
      const world = this;
      this.arena = {
        hero: hero2,
        grid: this.grid,
        width: level.width,
        emit: this.emit,
        get playing() {
          return world.state === "play";
        },
        hurt: (dir, damage, unblockable) => hero2.invul > 0 || world.state !== "play" ? null : world.hurtHero(dir, damage, unblockable),
        shake: (seconds) => {
          world.shake = Math.max(world.shake, seconds);
        }
      };
      if (level.settings.collapse > 0) this.fall = makeFall(level.settings.collapse);
    }
    level;
    grid;
    hero;
    foes = [];
    embers = [];
    door = null;
    state = "play";
    clock = 0;
    /** Set by who starts the level: it stands still, its clock too, until the hero's first move, so that one begins when one is ready. */
    waiting = false;
    hitStop = 0;
    shake = 0;
    slow = 0;
    // while above zero, the page lets time pass slowly
    slain = 0;
    // foes ended: ghouls struck down, shades finished
    mercy = 1;
    // of every blow the hero takes: a half in the easy mode
    /** The beast of the furnace, when the level has one. */
    get beast() {
      return this.foes.find((f) => f.kind === "beast") ?? null;
    }
    spilt = 0;
    // blood thrown, his and theirs, in the units of the blood events
    invincible = false;
    // the cheat: no blow harms the hero
    boss = null;
    // the demon of the bell chamber, when the level has one
    beastFire = makeBeastFire();
    // the balls and the pillars of fire of the beast of the furnace
    fall = null;
    // the tower coming down, when the level falls
    graves = [];
    hazards = [];
    // pits of spikes
    candles = [];
    // votive candles: health back, once
    braziers = [];
    // cold until the hero comes to them: the door waits for them all
    bellT = BELL.first;
    risen = 0;
    // skeletons raised so far: every other one wears rags
    bell = false;
    // the level has a great bell: it wakes the graves
    opened = /* @__PURE__ */ new Set();
    // the graves that have let their dead out, where no bell wakes them
    restless = /* @__PURE__ */ new Set();
    // the dead that came up by themselves
    heldBy = null;
    // the hand of the dead that holds the hero by the ankle
    scytheHeld = { scythe: null };
    /** The reaper's scythe, while it flies. */
    get scythe() {
      return this.scytheHeld.scythe;
    }
    restT = 0;
    // seconds before the next of them comes up
    tremorT = 0;
    // seconds before the next stones fall, while the ground still shakes
    shook = false;
    // the first of them has fallen, with its crash
    arena;
    events = [];
    doorChime = -1;
    // seconds until the door is heard opening, -1 when not waiting
    wasOpen = false;
    spare = 0;
    // embers won from the foes, less those spent on charges
    struck = /* @__PURE__ */ new Set();
    // whom the blow or the charge in hand has already struck
    trail = 0;
    wading = false;
    // the hero's feet were in the water at the last step
    waded = 0;
    // px waded since the last splash
    emit = (event) => {
      this.events.push(event);
    };
    /** The embers the hero has in hand: those he took and those he won, less those he spent. */
    get carried() {
      return this.embers.reduce((n, m) => n + (m.taken ? 1 : 0), 0) + this.spare;
    }
    /** As many embers in hand as the level holds. A level without embers has its door open from the start. */
    /** The braziers that burn. */
    get kindled() {
      return this.braziers.reduce((n, b) => n + (b.lit ? 1 : 0), 0);
    }
    /** The door opens with every ember gathered and every brazier alight, and once no reaper of stone keeps it. */
    get doorOpen() {
      return this.carried >= this.embers.length && this.braziers.every((b) => b.lit) && !this.foes.some((f) => f.kind === "reaper" && f.dead <= 0);
    }
    /** Advances by one STEP and returns what happened since the last call. */
    step(controls) {
      if (this.waiting) {
        const c = controls;
        if (!(c.x !== 0 || c.up || c.down || c.jump || c.jumpPressed || c.attackPressed || c.guard || c.specialPressed)) return [];
        this.waiting = false;
      }
      if (this.hitStop > 0) this.hitStop -= STEP;
      else {
        this.slow = Math.max(0, this.slow - STEP);
        this.shake = Math.max(0, this.shake - STEP);
        if (this.state === "play") {
          this.clock += STEP;
          this.stepHero(controls);
        }
        for (const foe of this.foes) this.stepFoe(foe);
        if (this.state === "play") {
          this.stepItems();
          this.stepBell();
          this.stepGraves();
          this.stepRestless();
          this.stepTremor();
          this.stepHazards();
          this.stepCandles();
        }
        if (this.fall && this.state === "play") stepFall(this.fall, this.arena, () => this.crush(), STEP);
      }
      const out = this.events;
      this.events = [];
      return out;
    }
    /** The hero takes a blow coming from the given side. */
    hurtHero(dir, damage = HIT.shade, unblockable = false) {
      const p = this.hero;
      if (this.state !== "play" || p.charge > 0) return null;
      if (p.guard && dir === -p.facing && !unblockable) {
        p.invul = GUARD_SAFE;
        p.vx = dir * GUARD_PUSH;
        this.hitStop = 0.05;
        this.emit({ type: "effect", kind: "hit-spark", x: p.x + p.w / 2 - dir * 8, y: p.y + p.h, flip: dir > 0 });
        this.emit({ type: "sound", name: "block" });
        return "blocked";
      }
      if (this.invincible) return null;
      p.guard = false;
      p.hp = Math.max(0, p.hp - damage * this.mercy);
      p.invul = 1.2;
      p.hurtT = 0.3;
      p.attackT = 0;
      p.climbing = false;
      this.emit({ type: "effect", kind: "blunt-hit", x: p.x + p.w / 2, y: p.y + p.h, flip: dir < 0 });
      p.vx = dir * 280;
      p.vy = -250;
      p.onGround = false;
      this.hitStop = 0.08;
      this.shake = 0.2;
      this.emit({ type: "sound", name: "hurt" });
      this.bleed(p, dir, BLOOD.hurt, 0);
      p.bleed = BLEEDING.hurt;
      p.bleedDir = dir;
      p.gore = Math.min(1, p.gore + 0.25);
      if (p.hp <= 0) {
        this.state = "lost";
        this.slow = SLOW;
        this.bleed(p, dir, BLOOD.finish, FINISH_CHUNKS);
        this.bleed(p, dir > 0 ? -1 : 1, BLOOD.back, 0);
        this.emit({ type: "sound", name: "ko" });
      }
      return "hurt";
    }
    stepHero(c) {
      const p = this.hero;
      p.attackT = Math.max(0, p.attackT - STEP);
      p.invul = Math.max(0, p.invul - STEP);
      p.hurtT = Math.max(0, p.hurtT - STEP);
      if (p.attackT <= 0) p.sinceAttack += STEP;
      this.trickle(p);
      if (p.charge > 0) {
        this.stepCharge(p);
        return;
      }
      p.motionT = Math.max(0, p.motionT - STEP);
      if (p.motionT <= 0) p.motion = 0;
      if (c.down && !c.x) {
        p.motion = 1;
        p.motionT = MOTION;
      } else if (p.motion === 1 && c.x) {
        p.motion = 2;
        p.motionDir = c.x;
        p.motionT = MOTION;
      }
      const byMotion = c.attackPressed && p.motion === 2;
      if ((c.specialPressed || byMotion) && !p.climbing && p.hurtT <= 0) {
        p.motion = 0;
        if (this.carried > 0) {
          this.spare--;
          p.charge = CHARGE.time;
          p.facing = byMotion ? p.motionDir : c.x || p.facing;
          p.attackT = 0;
          p.strikeBuffer = 0;
          p.guard = false;
          this.struck.clear();
          this.trail = 0;
          this.emit({ type: "sound", name: "charge" });
          this.stepCharge(p);
          return;
        }
        this.emit({ type: "sound", name: "empty" });
      }
      p.guard = (c.guard || c.down && !c.x) && p.onGround && !p.climbing && p.attackT <= 0 && p.hurtT <= 0;
      if (p.guard && c.x) p.facing = c.x;
      p.strikeBuffer = c.attackPressed ? STRIKE_BUFFER : Math.max(0, p.strikeBuffer - STEP);
      if (p.strikeBuffer > 0 && p.attackT <= 0 && !p.climbing && p.hurtT <= 0) {
        p.strikeBuffer = 0;
        p.guard = false;
        if (c.x) p.facing = c.x;
        p.attackAir = !p.onGround;
        p.attackKind = !p.attackAir && p.sinceAttack < COMBO_WINDOW ? CHAIN[p.attackKind] : "punch";
        p.attackT = this.strikeOf(p).time;
        p.attackHit = false;
        p.sinceAttack = 0;
        this.struck.clear();
        if (!p.attackAir) {
          if (p.attackKind !== "punch" && !this.foes.some((f) => f.ko <= 0 && f.dead <= 0 && overlap3(this.reach(p), f))) p.vx = p.facing * LUNGE;
          this.warn(p);
        }
        this.emit({ type: "sound", name: "swing" });
      }
      const held = this.heldBy !== null;
      if (held) {
        p.vx = 0;
        if (c.attackPressed) this.struggle();
      }
      const water = this.level.settings.water, inWater = water > 0 && p.y + p.h > water + WATER.deep && !p.climbing;
      const falling = p.vy;
      control(p, held ? { ...c, x: 0, jump: false, jumpPressed: false, guard: false } : p.guard ? { ...c, x: 0 } : c, this.grid, STEP, inWater ? WATER.pace : 1, this.emit);
      if (p.climbing) p.guard = false;
      move(p, this.grid, STEP, this.emit);
      if (water > 0) this.splashes(p, water, falling);
      if (p.onGround && p.attackAir && p.attackT > 0) p.attackT = 0;
      if (p.attackT > 0) {
        const s = this.strikeOf(p), since = s.time - p.attackT;
        if (since > s.from && since < s.to) {
          const box = this.reach(p);
          for (const foe of this.foes) {
            if (this.struck.has(foe) || !this.canBeHit(foe) || !overlap3(box, foe)) continue;
            this.struck.add(foe);
            this.strikeFoe(foe, p.facing, s);
          }
        }
      }
      if (Math.abs(p.vx) > 12 && p.onGround) p.animT += STEP;
    }
    // The water the hero goes into or through: it splashes high when he comes down into it, a little at each step.
    splashes(p, water, falling) {
      const wet = p.y + p.h > water + WATER.deep, x = p.x + p.w / 2;
      if (wet && !this.wading && falling > WATER.fall) {
        this.emit({ type: "splash", x, y: water, size: 2 + Math.min(2, falling / 400) });
        this.emit({ type: "sound", name: "splash" });
      }
      if (wet && p.onGround) {
        this.waded += Math.abs(p.vx) * STEP;
        if (this.waded >= WATER.step) {
          this.waded = 0;
          this.emit({ type: "splash", x, y: water, size: 1 });
        }
      }
      this.wading = wet;
    }
    // The flaming charge: straight ahead, over the gaps, through whoever stands there, until stone or its end.
    stepCharge(p) {
      p.charge = Math.max(0, p.charge - STEP);
      p.vx = p.facing * CHARGE.speed;
      p.vy = 0;
      move(p, this.grid, STEP, this.emit);
      this.trail -= STEP;
      if (this.trail <= 0) {
        this.trail = CHARGE.trail;
        this.emit({ type: "flame", x: p.x + p.w / 2, y: p.y + 20, dir: p.facing });
      }
      const box = { x: p.facing > 0 ? p.x : p.x - CHARGE.reach, y: p.y, w: p.w + CHARGE.reach, h: p.h };
      for (const foe of this.foes) {
        if (this.struck.has(foe) || foe.ko > 0 || foe.dead > 0 || !this.touchable(foe) || !overlap3(box, foe)) continue;
        this.struck.add(foe);
        this.strikeFoe(foe, p.facing, CHARGE_BLOW);
      }
      if (p.blocked) p.charge = 0;
      if (p.charge <= 0) {
        p.vx = p.facing * CHARGE.after;
        p.invul = Math.max(p.invul, 0.25);
      }
    }
    // A shade that stands ready, in front of the hero and close, raises its guard when he strikes.
    warn(p) {
      for (const e of this.foes) {
        if (e.kind !== "shade" || e.guardCool > 0 || e.cool > 0 || e.stun > 0 || e.ko > 0 || e.dazed > 0) continue;
        if (e.windup > 0 || e.strike > 0 || e.recover > 0 || e.climbing || !e.onGround) continue;
        const d = e.x - p.x;
        if (d * p.facing <= 0 || Math.abs(d) > SHADE_GUARD_RANGE || Math.abs(e.y - p.y) > 24) continue;
        e.guardT = SHADE_GUARD;
        e.guardCool = SHADE_GUARD_REST;
        e.facing = p.facing > 0 ? -1 : 1;
        e.vx = 0;
      }
    }
    // Blood leaves an actor at chest height, the way the blow went.
    bleed(a, dir, amount, chunks) {
      this.spilt += amount;
      this.emit({ type: "blood", x: a.x + a.w / 2, y: a.y + 12, dir, amount, chunks });
    }
    // A wound goes on bleeding: a little blood at short intervals, for as long as it lasts.
    trickle(a) {
      if (a.bleed <= 0) return;
      a.bleed -= STEP;
      a.bleedTick -= STEP;
      if (a.bleedTick <= 0) {
        a.bleedTick = TRICKLE_EVERY;
        this.bleed(a, a.bleedDir, BLOOD.trickle, 0);
      }
    }
    // Where the strike in hand can land.
    /** Where the hero's blow reaches now, while it can strike; null otherwise. */
    blowBox() {
      const p = this.hero;
      if (p.attackT <= 0) return null;
      const s = this.strikeOf(p), since = s.time - p.attackT;
      return since > s.from && since < s.to ? this.reach(p) : null;
    }
    reach(p) {
      const s = this.strikeOf(p);
      const half = p.w / 2;
      return { x: p.facing > 0 ? p.x + half : p.x - s.reach, y: p.y + s.top, w: s.reach + half, h: s.height };
    }
    strikeOf(p) {
      return STRIKES[p.attackAir ? "flying" : p.attackKind];
    }
    canBeHit(f) {
      return f.ko <= 0 && f.dead <= 0 && f.invul <= 0 && this.touchable(f);
    }
    // A skeleton half out of the ground can be struck; the demon not while it is in the air.
    touchable(f) {
      if (f.kind === "skeleton") return f.rise <= SKELETON.soft;
      if (f.kind === "skull") return f.mode !== "out";
      if (f.kind === "ghost") return ghostThere(f);
      if (f.kind === "crow") return f.mode !== "perch";
      if (f.kind === "hand") return false;
      if (f.kind === "reaper") return reaperThere(f);
      if (f.kind === "drowned") return drownedThere(f);
      if (f.kind === "beast") return beastThere(f);
      if (f.kind === "demon") return !!this.boss && demonTouchable(this.boss);
      return true;
    }
    strikeFoe(e, dir, blow) {
      this.hero.attackHit = true;
      const x = e.x + e.w / 2, y = e.y + e.h, heavy = blow.heavy;
      if (e.kind === "skeleton") {
        this.breakSkeleton(e);
        return;
      }
      if (e.kind === "skull") {
        strikeSkull(e, dir);
        this.slain++;
        this.hitStop = 0.05;
        this.shake = Math.max(this.shake, 0.12);
        this.emit({ type: "effect", kind: "hit-spark", x, y: e.y + e.h, flip: dir < 0 });
        this.emit({ type: "sound", name: "ko" });
        return;
      }
      if (e.kind === "reaper") {
        const fell = strikeReaper(e, blow.damage);
        this.hitStop = heavy ? 0.08 : 0.05;
        this.shake = Math.max(this.shake, heavy ? 0.16 : 0.1);
        this.emit({ type: "effect", kind: heavy ? "crit-hit" : "hit-spark", x: x - dir * 6, y: e.y + 24, flip: dir < 0 });
        this.emit({ type: "debris", x, y: e.y + 20, count: fell ? 24 : 4 });
        if (fell) {
          this.slain++;
          this.emit({ type: "sound", name: "crash" });
        } else this.emit({ type: "sound", name: "block" });
        return;
      }
      if (e.kind === "beast" && beastGuards(e)) {
        this.hitStop = 0.04;
        this.emit({ type: "effect", kind: "hit-spark", x: x - dir * 10, y: e.y + 22, flip: dir < 0 });
        this.emit({ type: "sound", name: "block" });
        return;
      }
      if (e.kind === "beast") {
        const end = strikeBeast(e, blow.damage);
        this.hitStop = heavy ? 0.08 : 0.05;
        this.shake = Math.max(this.shake, heavy ? 0.18 : 0.1);
        this.emit({ type: "effect", kind: heavy ? "crit-hit" : "hit-spark", x: x - dir * 6, y: e.y + 24, flip: dir < 0 });
        this.emit({ type: "flame", x, y: e.y + 26, dir: -dir });
        this.emit({ type: "sound", name: end ? "roar" : "hit" });
        if (end) {
          this.slain++;
          this.shake = 0.5;
          this.slow = SLOW;
        }
        return;
      }
      if (e.kind === "drowned") {
        const under = strikeDrowned(e, dir, blow.damage), water = this.level.settings.water;
        this.hitStop = heavy ? 0.07 : 0.05;
        this.shake = Math.max(this.shake, heavy ? 0.14 : 0.1);
        this.emit({ type: "effect", kind: heavy ? "crit-hit" : "hit-spark", x: x - dir * 4, y: e.y + 16, flip: dir < 0 });
        this.emit({ type: "splash", x, y: water > 0 ? water : y, size: under ? 3 : 1 });
        this.emit({ type: "sound", name: under ? "splash" : "hit" });
        if (under) this.slain++;
        return;
      }
      if (e.kind === "crow") {
        strikeCrow(e, dir);
        this.slain++;
        this.hitStop = 0.04;
        this.bleed(e, dir, blow.blood * 0.5, 0);
        this.emit({ type: "effect", kind: "hit-spark", x, y: e.y + e.h / 2, flip: dir < 0 });
        this.emit({ type: "sound", name: "hit" });
        return;
      }
      if (e.kind === "ghost") {
        strikeGhost(e);
        this.slain++;
        this.hitStop = 0.04;
        this.emit({ type: "effect", kind: "hit-spark", x, y: e.y + e.h - 10, flip: dir < 0 });
        this.emit({ type: "sound", name: "shriek" });
        return;
      }
      if (e.kind === "hound") {
        const fell = strikeHound(e, dir, blow.damage);
        this.hitStop = heavy ? 0.08 : 0.05;
        this.shake = Math.max(this.shake, heavy ? 0.16 : 0.1);
        this.emit({ type: "effect", kind: heavy ? "crit-hit" : "hit-spark", x: x - dir * 4, y, flip: dir < 0 });
        this.bleed(e, dir, blow.blood, 0);
        e.bleed = heavy ? BLEEDING.heavy : BLEEDING.light;
        e.bleedDir = dir;
        if (fell) {
          this.slain++;
          this.bleed(e, dir, BLOOD.finish, FINISH_CHUNKS / 2);
          this.emit({ type: "effect", kind: "death", x, y, flip: false });
          this.emit({ type: "sound", name: "ko" });
        } else this.emit({ type: "sound", name: "hit" });
        return;
      }
      if (e.kind === "demon" && this.boss) {
        this.strikeDemon(this.boss, dir, blow);
        return;
      }
      if (e.kind === "ghoul") {
        e.dead = 6;
        e.vx = 0;
        this.slain++;
        this.hitStop = 0.06;
        this.shake = 0.14;
        this.emit({ type: "effect", kind: "death", x, y, flip: false });
        this.emit({ type: "sound", name: "ko" });
        return;
      }
      const wasDazed = e.dazed > 0;
      if (e.guardT > 0 && !blow.pierce && !wasDazed && dir === -e.facing) {
        e.vx = dir * 90;
        e.cool = Math.max(e.cool, SHADE_GUARD);
        this.hitStop = 0.04;
        this.emit({ type: "effect", kind: "hit-spark", x: x - dir * 8, y, flip: dir < 0 });
        this.emit({ type: "sound", name: "block" });
        return;
      }
      e.windup = 0;
      e.strike = 0;
      e.recover = 0;
      e.climbing = false;
      e.cool = 0.9;
      e.guardT = 0;
      e.chain = 0;
      if (!wasDazed) {
        const k = blow.launch ? KNOCK.far : KNOCK.near;
        e.hp = Math.max(0, e.hp - blow.damage);
        e.vx = dir * k.vx;
        e.vy = -k.vy;
        e.onGround = false;
        e.stun = k.stun;
      } else e.vx = 0;
      this.hitStop = heavy ? 0.1 : 0.06;
      this.shake = heavy ? 0.2 : 0.14;
      this.emit({ type: "effect", kind: heavy ? "crit-hit" : "hit-spark", x: x - dir * 4, y, flip: dir < 0 });
      this.bleed(e, dir, blow.blood, 0);
      e.bleed = heavy ? BLEEDING.heavy : BLEEDING.light;
      e.bleedDir = dir;
      e.gore = Math.min(1, e.gore + (heavy ? 0.3 : 0.18));
      this.hero.gore = Math.min(1, this.hero.gore + 0.05);
      if (wasDazed && heavy) {
        this.bleed(e, dir, BLOOD.finish, FINISH_CHUNKS);
        this.bleed(e, dir > 0 ? -1 : 1, BLOOD.back, 0);
        e.bleed = 0;
        e.dazed = 0;
        e.ko = 3.5;
        e.stun = 0;
        e.vx = 0;
        this.hitStop = 0.16;
        this.shake = 0.45;
        this.slow = SLOW;
        this.emit({ type: "effect", kind: "poof-green", x, y, flip: false });
        this.spare++;
        this.slain++;
        this.emit({ type: "effect", kind: "collect-burst", x, y: e.y + 12 + EMBER_BURST_DROP, flip: false });
        this.emit({ type: "finisher", x, y: e.y + 12 });
        this.emit({ type: "sound", name: "finish" });
      } else if (!wasDazed && e.hp <= 0) {
        e.dazed = DAZE;
        e.stun = 0;
        this.emit({ type: "sound", name: "daze" });
      } else this.emit({ type: "sound", name: "hit" });
    }
    stepFoe(e) {
      const p = this.hero, playing = this.state === "play";
      if (e.kind === "skeleton") {
        stepSkeleton(e, p, this.grid, STEP, playing, this.emit);
        if (playing && e.dead <= 0 && e.rise <= 0 && p.invul <= 0 && overlap3(e, p)) this.hurtHero(centreX(p) >= centreX(e) ? 1 : -1, SKELETON.hurt);
        return;
      }
      if (e.kind === "skull") {
        stepSkull(e, this.arena, STEP);
        return;
      }
      if (e.kind === "hound") {
        stepHound(e, this.arena, STEP);
        this.trickle(e);
        return;
      }
      if (e.kind === "ghost") {
        stepGhost(e, this.arena, STEP);
        return;
      }
      if (e.kind === "crow") {
        stepCrow(e, this.arena, STEP);
        return;
      }
      if (e.kind === "hand") {
        this.stepHand(e);
        return;
      }
      if (e.kind === "beast") {
        stepBeast(e, this.arena, this.beastFire, STEP);
        return;
      }
      if (e.kind === "drowned") {
        stepDrowned(e, this.arena, this.level.settings.water, STEP);
        if (playing && drownedHurts(e) && p.invul <= 0 && overlap3(e, p)) this.hurtHero(centreX(p) >= centreX(e) ? 1 : -1, DROWNED.hurt);
        return;
      }
      if (e.kind === "reaper") {
        stepReaper(e, this.arena, STEP, this.scytheHeld);
        return;
      }
      if (e.kind === "demon") {
        const d = this.boss;
        stepDemon(d, this.arena, STEP);
        this.trickle(e);
        if (d.phase === "gone" && this.state === "play") {
          this.state = "won";
          this.emit({ type: "sound", name: "win" });
        }
        return;
      }
      if (e.kind === "ghoul") {
        stepGhoul(e, p, this.grid, STEP, playing, this.emit);
        if (playing && e.dead <= 0 && e.invul <= 0 && p.invul <= 0 && overlap3(e, p)) this.hurtHero(p.x + p.w / 2 >= e.x + e.w / 2 ? 1 : -1, HIT.ghoul);
        return;
      }
      e.guardT = Math.max(0, e.guardT - STEP);
      e.guardCool = Math.max(0, e.guardCool - STEP);
      e.stun = Math.max(0, e.stun - STEP);
      e.cool = Math.max(0, e.cool - STEP);
      e.invul = Math.max(0, e.invul - STEP);
      e.recover = Math.max(0, e.recover - STEP);
      this.trickle(e);
      if (e.dazed > 0) {
        e.dazed = Math.max(0, e.dazed - STEP);
        if (e.dazed <= 0) {
          e.hp = DAZED_BACK_HP;
          e.cool = 0.6;
        }
      }
      if (e.ko > 0) {
        e.ko -= STEP;
        if (e.ko <= 0) {
          if (this.hazards.some((z) => this.onSpikes(e, z))) {
            Object.assign(e, { x: e.spawnX - e.w / 2, y: e.spawnY - e.h, vx: 0, vy: 0, onGround: true, lastFloor: Math.round(e.spawnY / TILE) });
          }
          e.hp = MAX_HP;
          e.invul = 0.9;
          e.cool = 0.9;
          e.gore = 0;
          this.emit({ type: "effect", kind: "poof-green", x: e.x + e.w / 2, y: e.y + e.h, flip: false });
        }
      }
      control(e, thinkShade(e, p, this.grid, playing), this.grid, STEP, SHADE_PACE, this.emit);
      move(e, this.grid, STEP, this.emit);
      if (e.windup > 0) {
        e.windup -= STEP;
        if (e.windup <= 0) {
          e.strike = SHADE_STRIKE;
          e.struck = false;
          this.emit({ type: "sound", name: "swing" });
        }
      } else if (e.strike > 0) {
        e.strike -= STEP;
        const box = { x: e.facing > 0 ? e.x + e.w : e.x - SHADE_REACH, y: e.y + 6, w: SHADE_REACH, h: 22 };
        if (!e.struck && p.invul <= 0 && playing && overlap3(box, p)) {
          e.struck = true;
          this.hurtHero(e.facing);
        }
        if (e.strike <= 0) {
          const near = playing && Math.abs(p.x - e.x) < SHADE_REACH + 14 && Math.abs(p.y - e.y) < 24;
          if (e.chain === 0 && near) {
            e.chain = 1;
            e.windup = SHADE_AGAIN;
          } else {
            e.chain = 0;
            e.cool = 0.8;
            e.recover = 0.14;
          }
        }
      }
      if (Math.abs(e.vx) > 12 && e.onGround) e.animT += STEP;
    }
    stepItems() {
      const p = this.hero;
      const hx = centreX(p), feet = p.y + p.h;
      for (const b of this.braziers) {
        if (b.lit || Math.abs(hx - b.x) > 14 || Math.abs(feet - b.y) > 24) continue;
        b.lit = true;
        this.emit({ type: "effect", kind: "collect-burst", x: b.x, y: b.y - 30 + EMBER_BURST_DROP, flip: false });
        this.emit({ type: "sound", name: "kindle" });
      }
      for (const m of this.embers) {
        if (m.taken || !overlap3({ x: m.x - EMBER_REACH, y: m.y - EMBER_REACH, w: EMBER_REACH * 2, h: EMBER_REACH * 2 }, p)) continue;
        m.taken = true;
        this.emit({ type: "effect", kind: "collect-burst", x: m.x, y: m.y + EMBER_BURST_DROP, flip: false });
        this.emit({ type: "sound", name: "ember" });
      }
      const open = this.doorOpen;
      if (open && !this.wasOpen && this.door) this.doorChime = 0.15;
      this.wasOpen = open;
      if (this.doorChime >= 0) {
        this.doorChime -= STEP;
        if (this.doorChime < 0) this.emit({ type: "sound", name: "door" });
      }
      const reached = this.door ? overlap3(this.door, p) && p.onGround : this.embers.length > 0;
      const beast = this.beast;
      if (beast) {
        if (beast.mode === "gone") {
          this.state = "won";
          this.emit({ type: "sound", name: "win" });
        }
        return;
      }
      if (!this.boss && this.doorOpen && reached) {
        this.state = "won";
        this.emit({ type: "sound", name: "win" });
      }
    }
    // The collapse has caught the hero: he is under the stone.
    crush() {
      const p = this.hero;
      if (this.invincible) {
        p.y = Math.max(p.y, (this.fall?.y ?? p.y) + 1);
        return;
      }
      p.hp = 0;
      this.state = "lost";
      this.slow = SLOW;
      this.bleed(p, 1, BLOOD.finish, FINISH_CHUNKS);
      this.bleed(p, -1, BLOOD.finish, FINISH_CHUNKS);
      this.emit({ type: "debris", x: p.x + p.w / 2, y: p.y, count: 30 });
      this.emit({ type: "sound", name: "crash" });
      this.emit({ type: "sound", name: "ko" });
    }
    // ---- the bell chamber ------------------------------------------------------------------------------
    // The great bell tolls now and then, while the demon lives, and the dead come out of their graves:
    // never too many at once, and never under the hero's feet.
    stepBell() {
      if (!this.graves.length || !this.bell) return;
      const d = this.boss;
      if (d && (d.phase === "dying" || d.phase === "gone")) return;
      if ((this.bellT -= STEP) > 0) return;
      this.bellT = d?.enraged ? BELL.fast : BELL.every;
      this.emit({ type: "toll" });
      this.emit({ type: "sound", name: "bell" });
      this.shake = Math.max(this.shake, 0.25);
      this.foes = this.foes.filter((f) => !(f.kind === "skeleton" && f.dead > 0));
      let room = Math.min(BELL.each, BELL.most - this.foes.filter((f) => f.kind === "skeleton").length);
      const hx = centreX(this.hero);
      const floor = this.hero.lastFloor * TILE, mine = (g2) => Math.abs(g2.y - floor) < 8 ? 0 : 1;
      const spots = this.graves.filter((g2) => Math.abs(g2.x - hx) >= BELL.clear).sort((a, b) => mine(a) - mine(b) || Math.abs(b.x - hx) - Math.abs(a.x - hx));
      for (const g2 of spots) {
        if (room-- <= 0) break;
        const s = makeActor("skeleton", g2.x, g2.y);
        s.rise = SKELETON.rise;
        s.look = this.risen++ % 2;
        s.hp = 1;
        s.facing = hx < g2.x ? -1 : 1;
        this.foes.push(s);
      }
    }
    // Where no bell wakes them, a grave lets its dead out when the hero comes near it, once.
    stepGraves() {
      if (this.bell) return;
      const hx = centreX(this.hero), feet = this.hero.y + this.hero.h;
      this.graves.forEach((g2, i) => {
        if (this.opened.has(i) || Math.abs(g2.x - hx) > GRAVE.near || feet < g2.y - GRAVE.height || feet > g2.y + 8) return;
        this.opened.add(i);
        const s = makeActor("skeleton", g2.x, g2.y);
        s.rise = SKELETON.rise;
        s.look = this.risen++ % 2;
        s.hp = 1;
        s.facing = hx < g2.x ? -1 : 1;
        this.foes.push(s);
        this.emit({ type: "debris", x: g2.x, y: g2.y - 4, count: 10 });
        this.emit({ type: "sound", name: "grave" });
        this.shake = Math.max(this.shake, 0.12);
      });
    }
    // A hand of the dead: under the ground until the hero's feet come onto it; then it holds him by the
    // ankle until he breaks it, or until it squeezes and lets go; then it sinks back and rests a while.
    stepHand(e) {
      const p = this.hero, to5 = (mode) => {
        e.mode = mode;
        e.modeT = 0;
      };
      e.modeT += STEP;
      e.animT += STEP;
      if (e.dead > 0) return;
      if (e.mode === "buried") {
        e.cool = Math.max(0, e.cool - STEP);
        const feet = p.y + p.h;
        if (this.state !== "play" || e.cool > 0 || this.heldBy || !p.onGround || p.climbing) return;
        if (Math.abs(feet - e.spawnY) > 6 || Math.abs(centreX(p) - e.spawnX) > HAND.reach) return;
        to5("grab");
        this.heldBy = e;
        p.vx = 0;
        e.facing = centreX(p) >= e.spawnX ? 1 : -1;
        this.emit({ type: "debris", x: e.spawnX, y: e.spawnY - 2, count: 6 });
        this.emit({ type: "sound", name: "grab" });
        return;
      }
      if (e.mode === "grab") {
        if (this.heldBy !== e) {
          to5("sink");
          return;
        }
        if (e.modeT < HAND.hold) return;
        this.heldBy = null;
        this.hurtHero(centreX(p) >= e.spawnX ? 1 : -1, HAND.squeeze, true);
        to5("sink");
        return;
      }
      if (e.mode === "sink" && e.modeT >= HAND.sink) {
        to5("buried");
        e.cool = HAND.rest;
        e.hp = HAND.hp;
      }
    }
    // The hero strikes at the hand that holds him: three blows break it.
    struggle() {
      const e = this.heldBy, dir = centreX(this.hero) >= e.spawnX ? -1 : 1;
      e.hp -= 1;
      e.stun = 0.12;
      this.hitStop = 0.03;
      this.bleed(e, dir, BLOOD.finish / 3, 0);
      this.emit({ type: "effect", kind: "hit-spark", x: e.spawnX, y: e.spawnY - 10, flip: dir < 0 });
      if (e.hp > 0) {
        this.emit({ type: "sound", name: "hit" });
        return;
      }
      e.dead = 1;
      e.mode = "broken";
      e.modeT = 0;
      this.slain++;
      this.heldBy = null;
      this.emit({ type: "debris", x: e.spawnX, y: e.spawnY - 8, count: 8 });
      this.emit({ type: "sound", name: "bones" });
    }
    // A votive candle gives a hurt hero who comes to it all his health back; then it is out.
    stepCandles() {
      const p = this.hero, hx = centreX(p), feet = p.y + p.h;
      for (const c of this.candles) {
        if (!c.lit || p.hp >= MAX_HP || Math.abs(hx - c.x) > 12 || Math.abs(feet - c.y) > 24) continue;
        c.lit = false;
        p.hp = MAX_HP;
        this.emit({ type: "effect", kind: "collect-burst", x: c.x, y: c.y - 6 + EMBER_BURST_DROP, flip: false });
        this.emit({ type: "sound", name: "ember" });
      }
    }
    // Spikes: whoever comes down into their pit is hurt, whatever his guard, and thrown up out of it.
    stepHazards() {
      const p = this.hero;
      for (const z of this.hazards) {
        if (!this.onSpikes(p, z)) continue;
        if (p.invul <= 0) this.hurtHero(p.x + p.w / 2 < z.x + z.w / 2 ? -1 : 1, 1, true);
        p.vy = -430;
        p.onGround = false;
        p.climbing = false;
      }
      for (const e of this.foes) {
        if (!IMPALED.has(e.kind) || e.dead > 0 || e.ko > 0 || e.kind === "skeleton" && e.rise > 0) continue;
        const z = this.hazards.find((z2) => this.onSpikes(e, z2));
        if (z) this.impale(e, e.vx ? e.vx > 0 ? 1 : -1 : e.facing);
      }
    }
    onSpikes(a, z) {
      return a.x + a.w > z.x && a.x < z.x + z.w && a.y + a.h > z.y + 2 && a.y < z.y + z.h;
    }
    impale(e, dir) {
      const x = centreX(e), y = feetY(e);
      if (e.kind === "skeleton") {
        this.breakSkeleton(e);
        return;
      }
      this.hitStop = 0.08;
      this.shake = Math.max(this.shake, 0.25);
      this.bleed(e, dir, BLOOD.finish, FINISH_CHUNKS);
      this.bleed(e, dir > 0 ? -1 : 1, BLOOD.back, 0);
      this.emit({ type: "effect", kind: "death", x, y, flip: false });
      this.emit({ type: "sound", name: "ko" });
      this.slain++;
      e.vx = 0;
      e.stun = 0;
      e.windup = 0;
      e.strike = 0;
      e.recover = 0;
      e.bleed = 0;
      e.climbing = false;
      if (e.kind === "shade") {
        e.dazed = 0;
        e.ko = 3.5;
        e.gore = 1;
        this.spare++;
        this.emit({ type: "effect", kind: "collect-burst", x, y: e.y + 12 + EMBER_BURST_DROP, flip: false });
        this.emit({ type: "sound", name: "ember" });
      } else if (e.kind === "hound") {
        e.hp = 0;
        e.dead = HOUND.back;
      } else e.dead = 6;
    }
    // The ground still shakes as the level begins: stones fall about the place the hero started from.
    stepTremor() {
      const tremor = this.level.settings.tremor;
      if (!tremor || this.clock > tremor || (this.tremorT -= STEP) > 0) return;
      this.tremorT = 0.25 + Math.random() * 0.3;
      if (!this.shook) {
        this.shook = true;
        this.emit({ type: "sound", name: "crash" });
      }
      const p = this.hero;
      this.emit({ type: "debris", x: p.spawnX + (Math.random() - 0.5) * 200, y: p.spawnY - 140 - Math.random() * 120, count: 5 });
      this.shake = Math.max(this.shake, 0.12);
    }
    // A restless cemetery: now and then one of its dead comes up out of the ground near the hero, on his
    // floor, ahead of him more often than behind; those he leaves far behind go back under.
    stepRestless() {
      const hx = centreX(this.hero);
      for (const s2 of this.restless) {
        if (s2.dead > 0 || !this.foes.includes(s2)) {
          this.restless.delete(s2);
          continue;
        }
        if (Math.abs(centreX(s2) - hx) > RESTLESS.gone) {
          this.foes = this.foes.filter((f) => f !== s2);
          this.restless.delete(s2);
        }
      }
      const every = this.level.settings.restless;
      if (!every || (this.restT -= STEP) > 0) return;
      const p = this.hero, wait = () => {
        this.restT = every * (0.75 + Math.random() * 0.5);
      };
      if (this.restless.size >= RESTLESS.most) {
        wait();
        return;
      }
      if (!p.onGround || p.climbing) return;
      const row = p.lastFloor, feet = p.y + p.h, spots = [];
      for (let d = RESTLESS.near; d <= RESTLESS.far; d += TILE) for (const side of [1, -1]) {
        const col = Math.floor((hx + side * d) / TILE), sx = col * TILE + TILE / 2;
        if (Math.abs(sx - hx) < RESTLESS.near || Math.abs(sx - hx) > RESTLESS.far) continue;
        const hill = this.grid.groundAt(sx);
        if (hill !== null) {
          if (Math.abs(hill - feet) < 48) spots.push({ x: sx, y: hill, ahead: side === p.facing });
          continue;
        }
        if (!(this.grid.solidAt(col, row) || this.grid.platformAt(col, row)) || this.grid.ladderAt(col, row)) continue;
        if ([1, 2, 3].some((k) => this.grid.solidAt(col, row - k))) continue;
        spots.push({ x: sx, y: row * TILE, ahead: side === p.facing });
      }
      if (!spots.length) return;
      wait();
      const ahead = spots.filter((s2) => s2.ahead), pool = ahead.length && Math.random() < 0.7 ? ahead : spots;
      const spot = pool[Math.floor(Math.random() * pool.length)];
      this.foes = this.foes.filter((f) => !(f.kind === "skeleton" && f.dead > 0 && !this.restless.has(f)) || f.dead <= 0);
      const s = makeActor("skeleton", spot.x, spot.y);
      s.rise = SKELETON.rise;
      s.look = this.risen++ % 2;
      s.hp = 1;
      s.facing = hx < spot.x ? -1 : 1;
      this.foes.push(s);
      this.restless.add(s);
      this.emit({ type: "debris", x: spot.x, y: spot.y - 4, count: 8 });
      this.emit({ type: "sound", name: "grave" });
    }
    // A skeleton falls apart at the first blow, and the ember it carried is the hero's.
    breakSkeleton(e) {
      const x = centreX(e), y = e.y + e.h;
      e.dead = 1;
      this.slain++;
      this.spare++;
      this.hitStop = 0.05;
      this.shake = Math.max(this.shake, 0.12);
      this.emit({ type: "effect", kind: "death", x, y, flip: false });
      this.emit({ type: "effect", kind: "collect-burst", x, y: e.y + 12 + EMBER_BURST_DROP, flip: false });
      this.emit({ type: "sound", name: "bones" });
      this.emit({ type: "sound", name: "ember" });
    }
    // The demon is not thrown by a blow. At the end of its health it stands dazed, for good: then only a
    // flaming charge ends it.
    strikeDemon(d, dir, blow) {
      const b = d.body, x = centreX(b), y = b.y + b.h * 0.6;
      if (d.phase === "dazed") {
        if (blow !== CHARGE_BLOW) {
          this.hitStop = 0.03;
          this.emit({ type: "effect", kind: "hit-spark", x: x - dir * 10, y, flip: dir < 0 });
          this.emit({ type: "sound", name: "block" });
          return;
        }
        d.phase = "dying";
        d.t = 0;
        this.slain++;
        this.hitStop = 0.16;
        this.shake = 0.6;
        this.slow = SLOW;
        this.bleed(b, dir, BLOOD.finish * 2, FINISH_CHUNKS * 2);
        this.bleed(b, dir > 0 ? -1 : 1, BLOOD.back * 2, 0);
        this.emit({ type: "effect", kind: "crit-hit", x, y, flip: dir < 0 });
        this.emit({ type: "finisher", x, y: b.y + 30 });
        this.emit({ type: "sound", name: "finish" });
        this.emit({ type: "sound", name: "roar" });
        for (const f of this.foes) if (f.kind === "skeleton" && f.dead <= 0) this.breakSkeleton(f);
        return;
      }
      b.hp = Math.max(0, b.hp - blow.damage);
      b.hurtT = 0.1;
      d.pressure += blow.damage;
      const heavy = blow.heavy;
      this.hitStop = heavy ? 0.08 : 0.05;
      this.shake = Math.max(this.shake, heavy ? 0.18 : 0.1);
      this.emit({ type: "effect", kind: heavy ? "crit-hit" : "hit-spark", x: x - dir * 16, y, flip: dir < 0 });
      this.bleed(b, dir, blow.blood, 0);
      b.bleed = heavy ? BLEEDING.heavy : BLEEDING.light;
      b.bleedDir = dir;
      b.gore = Math.min(1, b.gore + (heavy ? 0.12 : 0.06));
      this.hero.gore = Math.min(1, this.hero.gore + 0.04);
      if (!d.enraged && b.hp <= DEMON.hp / 2) {
        d.enraged = true;
        this.emit({ type: "sound", name: "roar" });
        this.shake = 0.3;
      }
      if (b.hp <= 0) {
        d.phase = "dazed";
        d.t = 0;
        const col = Math.floor(centreX(b) / TILE);
        for (let r = Math.round(d.floor / TILE); r < this.grid.rows; r++) if (this.grid.floorAt(col, r)) {
          d.floor = r * TILE;
          break;
        }
        b.lastFloor = Math.round(d.floor / TILE);
        this.emit({ type: "sound", name: "daze" });
      } else this.emit({ type: "sound", name: "hit" });
    }
  };

  // src/loop.ts
  var MAX_FRAME = 0.1;
  var SLOW_RATE = 0.35;
  function stepsFor(elapsedSeconds, bank) {
    const time = bank + Math.max(0, Math.min(MAX_FRAME, elapsedSeconds));
    const steps = Math.floor(time / STEP + 1e-9);
    return { steps, bank: Math.max(0, time - steps * STEP) };
  }
  function fitScale(availableW, availableH, dpr) {
    return Math.max(1, Math.floor(Math.min(availableW * dpr / VIEW_W, availableH * dpr / VIEW_H))) / dpr;
  }
  function touchScale(availableW, availableH, dpr) {
    const sharp = fitScale(availableW, availableH, dpr), fill = Math.min(availableW / VIEW_W, availableH / VIEW_H);
    return sharp > fill || sharp < fill * 0.85 ? fill : sharp;
  }

  // src/render/assets.ts
  var AssetError = class extends Error {
    constructor(message) {
      super(message);
      this.name = "AssetError";
    }
  };
  function load(path) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new AssetError(`could not load ${path} \u2014 keep the "assets" folder next to index.html`));
      img.src = globalThis.PICTURES?.[path] ?? path;
    });
  }
  function washed(source, color) {
    const c = document.createElement("canvas");
    c.width = source.width;
    c.height = source.height;
    const k = c.getContext("2d");
    k.drawImage(source, 0, 0);
    k.globalCompositeOperation = "source-atop";
    k.fillStyle = color;
    k.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function drownedSkin(source) {
    const c = document.createElement("canvas");
    c.width = source.width;
    c.height = source.height;
    const k = c.getContext("2d");
    k.filter = "grayscale(1) contrast(0.9) brightness(1.15)";
    k.drawImage(source, 0, 0);
    k.filter = "none";
    k.globalCompositeOperation = "multiply";
    k.fillStyle = "rgb(172,204,188)";
    k.fillRect(0, 0, c.width, c.height);
    k.globalCompositeOperation = "screen";
    k.fillStyle = "rgb(18,34,32)";
    k.fillRect(0, 0, c.width, c.height);
    k.globalCompositeOperation = "destination-in";
    k.drawImage(source, 0, 0);
    return c;
  }
  function blotched(source, color) {
    const out = washed(source, color), k = out.getContext("2d");
    const mask = document.createElement("canvas");
    mask.width = source.width;
    mask.height = source.height;
    const m = mask.getContext("2d");
    let seed = 4242;
    const r = () => {
      seed = seed * 1664525 + 1013904223 >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 70; i++) {
      const w = 1 + Math.floor(r() * 4), h = 1 + Math.floor(r() * 5);
      m.fillRect(Math.floor(r() * source.width), Math.floor(r() * source.height), w, h);
    }
    k.globalCompositeOperation = "destination-in";
    k.drawImage(mask, 0, 0);
    return out;
  }
  function feathered(source, w, h, cols, frames) {
    const mask = document.createElement("canvas");
    mask.width = source.width;
    mask.height = source.height;
    const m = mask.getContext("2d");
    for (let i = 0; i < frames; i++) {
      m.save();
      m.translate(i % cols * w + w / 2, Math.floor(i / cols) * h + h / 2);
      m.scale(w / h, 1);
      const fade = m.createRadialGradient(0, 0, 0, 0, 0, h / 2);
      fade.addColorStop(0, "rgba(0,0,0,1)");
      fade.addColorStop(0.55, "rgba(0,0,0,1)");
      fade.addColorStop(1, "rgba(0,0,0,0)");
      m.fillStyle = fade;
      m.beginPath();
      m.arc(0, 0, h / 2, 0, Math.PI * 2);
      m.fill();
      m.restore();
    }
    const out = document.createElement("canvas");
    out.width = source.width;
    out.height = source.height;
    const o = out.getContext("2d");
    o.drawImage(source, 0, 0);
    o.globalCompositeOperation = "destination-in";
    o.drawImage(mask, 0, 0);
    return out;
  }
  async function loadAssets(base = "assets/") {
    const images = /* @__PURE__ */ new Map(), sheets = /* @__PURE__ */ new Map();
    const loaded = /* @__PURE__ */ new Map();
    await Promise.all([
      ...Object.entries(IMAGES).map(async ([key, path]) => {
        const img = await load(base + path);
        images.set(key, img);
        loaded.set(key, img);
      }),
      ...Object.entries(SHEETS).map(async ([name2, s]) => {
        const img = await load(base + s.file);
        sheets.set(name2, img);
        loaded.set("sheet:" + name2, img);
      }),
      ...Object.entries(STRIPS).map(async ([name2, s]) => {
        const img = await load(base + s.file);
        for (let i = 0; i < s.frames; i++) {
          const c = document.createElement("canvas");
          c.width = s.w;
          c.height = s.h;
          c.getContext("2d").drawImage(img, i * s.w, 0, s.w, s.h, 0, 0, s.w, s.h);
          images.set(`${name2}/${i + 1}`, c);
        }
      })
    ]);
    for (const [name2, s] of Object.entries(STRIPS)) for (let i = 1; i <= s.frames; i++) {
      const frame = images.get(`${name2}/${i}`);
      images.set(`flash-${name2}/${i}`, washed(frame, "rgba(255,245,235,0.85)"));
      images.set(`shadow-${name2}/${i}`, washed(frame, "#000"));
    }
    for (const n of MONK_FRAMES) {
      const monk = loaded.get("monk/" + n);
      images.set("shade/" + n, washed(monk, "rgba(110,255,165,0.6)"));
      images.set("drowned/" + n, drownedSkin(monk));
      images.set("monkflash/" + n, washed(monk, "rgba(255,255,255,0.85)"));
      images.set("shadeflash/" + n, washed(monk, "rgba(235,225,255,0.9)"));
      images.set("gore/" + n, blotched(monk, "rgba(150,8,14,0.92)"));
      images.set("shadow/" + n, washed(monk, "#000"));
    }
    for (const key of Object.keys(IMAGES)) if (key.startsWith("ghoul/") || key.startsWith("skeleton")) images.set("shadow-" + key, washed(loaded.get(key), "#000"));
    const statue = loaded.get("cemetery/statue");
    if (statue) {
      images.set("reaper/stone", washed(statue, "rgba(118,114,128,0.82)"));
      images.set("reaper/flash", washed(statue, "rgba(255,245,235,0.85)"));
    }
    const torch = SHEETS.torch;
    sheets.set("torch", feathered(loaded.get("sheet:torch"), torch.w, torch.h, torch.cols, torch.frames));
    const get = (map, key, what) => {
      const found = map.get(key);
      if (!found) throw new AssetError(`no ${what} named "${key}"`);
      return found;
    };
    return { image: (key) => get(images, key, "picture"), sheet: (name2) => get(sheets, name2, "sheet") };
  }

  // src/replay.ts
  var RATE = 30;
  var LONGEST = 600;
  var KEY3 = "unextinguished.shade.";
  var Recorder = class {
    poses = [];
    /** Told as often as one likes, with the clock of the level: it keeps what falls on its own beat. */
    sample(clock, pose) {
      const slot = Math.min(Math.floor(clock * RATE + 1e-6), LONGEST * RATE - 1);
      if (slot < this.poses.length) return;
      const held = this.poses[this.poses.length - 1] ?? pose;
      while (this.poses.length < slot) this.poses.push({ ...held });
      this.poses.push({ x: Math.round(pose.x), y: Math.round(pose.y), frame: pose.frame, left: pose.left });
    }
  };
  function poseAt(run2, clock) {
    const at = clock * RATE, i = Math.floor(at);
    if (clock < 0 || i >= run2.poses.length) return null;
    const a = run2.poses[i], b = run2.poses[i + 1] ?? a, k = at - i;
    const far = Math.abs(b.x - a.x) > 40 || Math.abs(b.y - a.y) > 40;
    return far ? a : { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, frame: a.frame, left: a.left };
  }
  var BYTES = 5;
  var ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function toBase64(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const n = bytes[i] << 16 | (bytes[i + 1] ?? 0) << 8 | (bytes[i + 2] ?? 0);
      out += ALPHABET[n >> 18 & 63] + ALPHABET[n >> 12 & 63] + (i + 1 < bytes.length ? ALPHABET[n >> 6 & 63] : "=") + (i + 2 < bytes.length ? ALPHABET[n & 63] : "=");
    }
    return out;
  }
  function fromBase64(text2) {
    if (text2.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(text2)) return null;
    const pad = text2.endsWith("==") ? 2 : text2.endsWith("=") ? 1 : 0, out = new Uint8Array(text2.length / 4 * 3 - pad);
    for (let i = 0, o = 0; i < text2.length; i += 4) {
      const n = [0, 1, 2, 3].reduce((sum, k) => sum << 6 | Math.max(0, ALPHABET.indexOf(text2[i + k])), 0);
      if (o < out.length) out[o++] = n >> 16 & 255;
      if (o < out.length) out[o++] = n >> 8 & 255;
      if (o < out.length) out[o++] = n & 255;
    }
    return out;
  }
  function encodeRun(run2) {
    const bytes = new Uint8Array(run2.poses.length * BYTES);
    run2.poses.forEach((p, i) => {
      const x = Math.round(p.x) & 65535, y = Math.round(p.y) & 65535, o = i * BYTES;
      bytes[o] = x & 255;
      bytes[o + 1] = x >> 8;
      bytes[o + 2] = y & 255;
      bytes[o + 3] = y >> 8;
      bytes[o + 4] = p.frame & 127 | (p.left ? 128 : 0);
    });
    return JSON.stringify({ v: 1, t: run2.time, p: toBase64(bytes) });
  }
  function decodeRun(text2) {
    let kept = null;
    try {
      kept = JSON.parse(text2);
    } catch {
      return null;
    }
    const o = kept && typeof kept === "object" ? kept : {};
    if (o.v !== 1 || typeof o.t !== "number" || !(o.t > 0) || typeof o.p !== "string") return null;
    const bytes = fromBase64(o.p);
    if (!bytes || bytes.length % BYTES !== 0) return null;
    const signed = (lo, hi) => {
      const n = lo | hi << 8;
      return n >= 32768 ? n - 65536 : n;
    };
    const poses = [];
    for (let i = 0; i < bytes.length; i += BYTES) poses.push({ x: signed(bytes[i], bytes[i + 1]), y: signed(bytes[i + 2], bytes[i + 3]), frame: bytes[i + 4] & 127, left: (bytes[i + 4] & 128) !== 0 });
    return { time: o.t, poses };
  }
  function bestRun(store, level) {
    const text2 = store.get(KEY3 + level);
    return text2 ? decodeRun(text2) : null;
  }
  function keepBest(store, level, run2) {
    if (!run2.poses.length || !(run2.time > 0)) return false;
    const best = bestRun(store, level);
    if (best && best.time <= run2.time) return false;
    store.set(KEY3 + level, encodeRun(run2));
    return true;
  }

  // src/render/sight.ts
  var HERO_LIGHT = { radius: 92, strength: 0.62 };
  var wearsBlood = (kind) => kind !== "hero";
  var BESIDE = 5;
  var ABOVE = 4;
  function hidesHero(hero2, x, y) {
    return x > hero2.x - BESIDE && x < hero2.x + hero2.w + BESIDE && y > hero2.y - ABOVE && y < hero2.y + hero2.h;
  }

  // src/render/bumps.ts
  function normalMap(room) {
    const W = room.width, H = room.height, src = room.getContext("2d").getImageData(0, 0, W, H).data;
    const height = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) height[i] = src[i * 4 + 3] < 8 ? 0 : (0.3 * src[i * 4] + 0.59 * src[i * 4 + 1] + 0.11 * src[i * 4 + 2]) / 255;
    const out = new ImageData(W, H), o = out.data, at = (x, y) => height[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
    const STEEP2 = 2.2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      let nx = -dx * STEEP2, ny = -dy * STEEP2, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l;
      ny /= l;
      nz /= l;
      const i = (y * W + x) * 4;
      o[i] = Math.round((nx * 0.5 + 0.5) * 255);
      o[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      o[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      o[i + 3] = 255;
    }
    const c = Object.assign(document.createElement("canvas"), { width: W, height: H });
    c.getContext("2d").putImageData(out, 0, 0);
    return c;
  }

  // src/render/ash.ts
  var GREYS = ["#2c2a30", "#46434b", "#625e68", "#8a8590", "#b3aeb8"];
  var EMBERS = ["#ffd27a", "#ffb347", "#ff9a3c"];
  function ashFrom(x, y, dir, amount, random) {
    const bits = [];
    const flakes = 3 + Math.round(Math.min(amount, 160) * 0.3);
    for (let i = 0; i < flakes; i++) {
      bits.push({
        x: x + (random() - 0.5) * 8,
        y: y + (random() - 0.5) * 10,
        vx: dir * (20 + random() * 110) + (random() - 0.5) * 40,
        vy: -(30 + random() * 120),
        life: 0.9 + random() * 1.2,
        color: GREYS[Math.floor(random() * GREYS.length)],
        g: 30 + random() * 60,
        drag: 1.5 + random() * 1.5
      });
    }
    const embers = amount >= 20 ? 1 + Math.round(Math.min(amount, 160) * 0.05) : 0;
    for (let i = 0; i < embers; i++) {
      bits.push({
        x: x + (random() - 0.5) * 6,
        y: y + (random() - 0.5) * 8,
        vx: dir * (10 + random() * 60),
        vy: -(40 + random() * 90),
        life: 0.4 + random() * 0.6,
        color: EMBERS[Math.floor(random() * EMBERS.length)],
        g: -(40 + random() * 60),
        drag: 1
      });
    }
    return bits;
  }

  // src/render/blood.ts
  var DROP_CAP = 1500;
  var RUN_CAP = 800;
  var GRAVITY = 900;
  var MAX_FALL = 700;
  var BACK_WALL_SHARE = 0.35;
  var FADE = 2;
  var SLOWING = 1.2;
  var STALLED = 3;
  var FOUNTAIN_SHARE = 0.2;
  var DRIP_RATE = 0.35;
  var CLOUD_CAP = 400;
  var FILM_SHARE = 0.3;
  var DRYING = 35;
  var SPREAD_EVERY = 0.2;
  var Blood = class {
    /** `water`: the height of the surface of the water in the level, if there is water. */
    constructor(grid, random = Math.random, water = null) {
      this.grid = grid;
      this.random = random;
      this.water = water;
    }
    grid;
    random;
    water;
    drops = [];
    runs = [];
    clouds = [];
    // The pools: for each floor (the y of its top), how much blood lies on each pixel of it, and how fresh it is.
    depths = /* @__PURE__ */ new Map();
    fresh = /* @__PURE__ */ new Map();
    spreadT = 0;
    /** How much blood lies on the floor whose top is at y, at x: 0 on clean stone. */
    depth(x, y) {
      return this.depths.get(y)?.[Math.round(x)] ?? 0;
    }
    /** How fresh the blood on that floor is, at x: 1 just fallen, down to 0 dry. */
    wet(x, y) {
      return this.fresh.get(y)?.[Math.round(x)] ?? 0;
    }
    /** Every pixel of a pool from x0 to x1 (not included): (x, y of the floor, how deep, how fresh). */
    pools(x0, x1, each) {
      for (const [y, depth] of this.depths) {
        const fresh = this.fresh.get(y);
        for (let x = Math.max(0, Math.floor(x0)); x < Math.min(depth.length, Math.ceil(x1)); x++) if (depth[x] >= 0.3) each(x, y, depth[x], fresh[x]);
      }
    }
    // Blood laid on a floor: it adds to the pool there, fresh.
    lay(x, floorY, w, amount) {
      const width = this.grid.cols * TILE;
      let depth = this.depths.get(floorY), fresh = this.fresh.get(floorY);
      if (!depth || !fresh) {
        depth = new Float32Array(width);
        fresh = new Float32Array(width);
        this.depths.set(floorY, depth);
        this.fresh.set(floorY, fresh);
      }
      for (let i = Math.max(0, Math.round(x)); i < Math.min(width, Math.round(x) + w); i++) {
        depth[i] += amount;
        fresh[i] = 1;
      }
    }
    // The pools spread a little, where the floor goes on under them; what spreads is new blood on the stone.
    spread(stains) {
      for (const [y, depth] of this.depths) {
        const row = y / TILE, fresh = this.fresh.get(y);
        const next = depth.slice();
        for (let x = 1; x < depth.length - 1; x++) {
          if (depth[x] <= 1.2 || fresh[x] < 0.3) continue;
          const share = (depth[x] - 1.2) * 0.12;
          for (const n of [x - 1, x + 1]) {
            if (!this.grid.solidAt(Math.floor(n / TILE), row) || this.grid.solidAt(Math.floor(n / TILE), row - 1)) continue;
            if (depth[n] < 0.3 && next[n] + share >= 0.3) stains.push({ x: n, y, w: 1, h: 1, shade: 1 });
            next[n] += share;
            next[x] -= share;
            fresh[n] = Math.max(fresh[n], fresh[x] * 0.9);
          }
        }
        depth.set(next);
      }
    }
    // A drop has come to the surface of the water: it spreads into a cloud, or floats on top.
    dissolve(d) {
      const r = this.random, film = r() < FILM_SHARE;
      this.clouds.push({
        x: d.x,
        y: film ? this.water : this.water + 2 + r() * 5,
        r: 1 + d.size * 0.8,
        vx: d.vx * 0.06,
        vy: film ? 0 : 6 + r() * 14,
        alpha: film ? 0.6 : 0.75,
        shade: d.shade,
        age: 0,
        life: film ? 8 + r() * 6 : 5 + r() * 6,
        film
      });
      if (this.clouds.length > CLOUD_CAP) this.clouds.splice(0, this.clouds.length - CLOUD_CAP);
    }
    solid(x, y) {
      const hill = this.grid.groundAt(x);
      return this.grid.solidAt(Math.floor(x / TILE), Math.floor(y / TILE)) || hill !== null && y >= hill;
    }
    // The top of what a drop at x has come down onto: a hill, or the stone under y.
    floorAt(x, y) {
      const hill = this.grid.groundAt(x);
      return hill !== null && y >= hill ? Math.round(hill) : Math.floor(y / TILE) * TILE;
    }
    /**
     * Throws `amount` drops from (x, y) the way of the blow (dir), as a ragged cone that rises a
     * little, and `chunks` heavier pieces. Beyond the cap the oldest drops are forgotten.
     */
    spurt(x, y, dir, amount, chunks) {
      const r = this.random;
      for (let i = 0; i < amount; i++) {
        const back = r() < 0.15 ? -0.4 : 1;
        const speed = 60 + r() * 240;
        this.drops.push({
          x: x + (r() - 0.5) * 6,
          y: y + (r() - 0.5) * 8,
          vx: dir * back * speed * (0.35 + r() * 0.65),
          vy: r() < FOUNTAIN_SHARE ? -260 - r() * 200 : -40 - r() * 190 + r() * 60,
          size: r() < 0.3 ? 2 : 1,
          shade: 1 + Math.floor(r() * 3),
          bounces: 0,
          flight: r() < BACK_WALL_SHARE ? 0.04 + r() * 0.22 : Infinity
        });
      }
      for (let i = 0; i < chunks; i++) {
        this.drops.push({ x: x + (r() - 0.5) * 8, y: y + (r() - 0.5) * 10, vx: (dir * 0.6 + (r() - 0.5)) * 220, vy: -120 - r() * 180, size: 3, shade: Math.floor(r() * 2), bounces: 0, flight: Infinity });
      }
      if (this.drops.length > DROP_CAP) this.drops.splice(0, this.drops.length - DROP_CAP);
    }
    // Blood that has struck a wall at (x, y) starts to run down it.
    startRun(x, y, probeX, d, reach2) {
      const r = this.random;
      this.runs.push({
        x,
        y,
        len: 1,
        reach: reach2,
        speed: 18 + r() * 40,
        width: d.size >= 2 ? 2 : 1,
        shade: d.shade,
        age: 0,
        life: 7 + r() * 3,
        alpha: 1,
        probeX,
        done: false
      });
      if (this.runs.length > RUN_CAP) this.runs.splice(0, this.runs.length - RUN_CAP);
    }
    /** Lets the blood live for dt seconds and returns the stains left on floors, which stay. */
    update(dt) {
      const stains = [], r = this.random;
      const flying = [];
      for (const d of this.drops) {
        d.flight -= dt;
        if (d.flight <= 0) {
          this.startRun(Math.floor(d.x), Math.floor(d.y), Math.floor(d.x), d, 6 + r() * 34);
          continue;
        }
        d.vy = Math.min(MAX_FALL, d.vy + GRAVITY * dt);
        const nx = d.x + d.vx * dt, ny = d.y + d.vy * dt;
        if (this.water !== null && ny >= this.water && d.y < this.water + 1) {
          d.x = nx;
          this.dissolve(d);
          continue;
        }
        if (this.water !== null && d.y >= this.water) {
          this.dissolve(d);
          continue;
        }
        if (this.solid(nx, d.y)) {
          const cell = Math.floor(nx / TILE) * TILE;
          if (d.vx > 0) this.startRun(cell, Math.round(d.y), cell - 1, d, 8 + r() * 40);
          else this.startRun(cell + TILE - 1, Math.round(d.y), cell + TILE, d, 8 + r() * 40);
          continue;
        }
        const row = Math.floor(ny / TILE), onPlatform = d.vy > 0 && this.grid.platformAt(Math.floor(nx / TILE), row) && d.y < row * TILE;
        if (this.solid(nx, ny) || onPlatform) {
          if (d.vy > 0) {
            const floorY = this.floorAt(nx, ny);
            if (d.size === 3 && d.bounces < 1 && d.vy > 120) {
              stains.push({ x: Math.round(nx) - 1, y: floorY, w: 3, h: 1, shade: 0 });
              d.x = nx;
              d.y = floorY - 0.5;
              d.vy = -d.vy * 0.38;
              d.vx *= 0.55;
              d.bounces++;
              flying.push(d);
              continue;
            }
            const w = d.size + 1 + Math.floor(r() * 3) + Math.floor(Math.abs(d.vx) / 120);
            stains.push({ x: Math.round(nx - w / 2), y: floorY, w, h: d.size >= 2 ? 2 : 1 + (r() < 0.4 ? 1 : 0), shade: d.shade });
            this.lay(nx - w / 2, floorY, w, 0.35 * d.size);
          } else {
            const under = Math.floor(ny / TILE) * TILE + TILE;
            this.startRun(Math.floor(nx), under, Math.floor(nx), d, 2 + r() * 4);
          }
          continue;
        }
        d.x = nx;
        d.y = ny;
        flying.push(d);
      }
      this.drops = flying;
      const running = [];
      for (const run2 of this.runs) {
        run2.age += dt;
        if (run2.age >= run2.life) continue;
        run2.alpha = run2.age < run2.life - FADE ? 1 : Math.max(0, (run2.life - run2.age) / FADE);
        if (!run2.done) {
          run2.len = Math.min(run2.reach, run2.len + run2.speed * dt);
          run2.speed *= Math.max(0, 1 - SLOWING * dt);
          const head = run2.y + run2.len;
          if (this.water !== null && head >= this.water) {
            run2.done = true;
            run2.life = Math.min(run2.life, run2.age + FADE);
          } else if (this.solid(run2.probeX, head)) {
            const floorY = Math.floor(head / TILE) * TILE;
            run2.len = Math.max(1, floorY - run2.y);
            run2.done = true;
            stains.push({ x: run2.probeX - 1, y: floorY, w: 3 + Math.floor(r() * 3), h: 1, shade: Math.max(1, run2.shade - 1) });
            this.lay(run2.probeX - 1, floorY, 4, 0.5);
          } else if (run2.len >= run2.reach || run2.speed < STALLED) run2.done = true;
        } else if (run2.alpha === 1 && !this.solid(run2.probeX, run2.y + run2.len + 2) && r() < DRIP_RATE * dt) {
          this.drops.push({ x: run2.probeX, y: run2.y + run2.len + 1, vx: 0, vy: 0, size: 1, shade: run2.shade, bounces: 0, flight: Infinity });
        }
        running.push(run2);
      }
      this.runs = running;
      this.clouds = this.clouds.filter((c) => {
        c.age += dt;
        if (c.age >= c.life) return false;
        c.r += (c.film ? 5 : 3.2) * dt * Math.max(0.15, 1 - c.age / c.life);
        c.x += c.vx * dt;
        c.vx *= Math.exp(-1.2 * dt);
        if (!c.film) {
          c.y += c.vy * dt;
          c.vy *= Math.exp(-0.8 * dt);
          if (this.solid(c.x, c.y + c.r * 0.5)) c.vy = 0;
        }
        c.alpha = (c.film ? 0.6 : 0.75) * Math.min(1, (c.life - c.age) / (c.life * 0.6));
        return true;
      });
      const dry = Math.exp(-dt / DRYING);
      for (const fresh of this.fresh.values()) for (let x = 0; x < fresh.length; x++) if (fresh[x] > 0) fresh[x] = fresh[x] < 0.01 ? 0 : fresh[x] * dry;
      if ((this.spreadT += dt) >= SPREAD_EVERY) {
        this.spreadT = 0;
        this.spread(stains);
      }
      return stains;
    }
  };
  var BLOOD_COLORS = ["#3d0508", "#6e0a10", "#a3141b", "#d1262b"];

  // src/render/grade.ts
  var KNEE = 0.72;
  var SPREAD = 1.5;
  var WIDE = 0.85;
  var WARM = -18;
  var TIGHT = 0.5;
  var EDGE = 0.2;
  var Grade = class {
    bright = Object.assign(document.createElement("canvas"), { width: VIEW_W / 2, height: VIEW_H / 2 });
    wide = Object.assign(document.createElement("canvas"), { width: VIEW_W / 4, height: VIEW_H / 4 });
    edge = Object.assign(document.createElement("canvas"), { width: VIEW_W, height: VIEW_H });
    constructor() {
      const k = this.edge.getContext("2d");
      k.translate(VIEW_W / 2, VIEW_H / 2);
      k.scale(1, VIEW_H / VIEW_W);
      const r = Math.hypot(VIEW_W, VIEW_W) / 2, dark = k.createRadialGradient(0, 0, r * 0.45, 0, 0, r);
      dark.addColorStop(0, "rgba(4,2,12,0)");
      dark.addColorStop(0.55, `rgba(4,2,12,${EDGE * 0.35})`);
      dark.addColorStop(1, `rgba(4,2,12,${EDGE})`);
      k.fillStyle = dark;
      k.fillRect(-r, -r, r * 2, r * 2);
    }
    /** The glow of what is bright, over the picture as it is. */
    glow(g2, from = g2.canvas) {
      const b = 0.5, c = 0.5 / (0.5 - KNEE * b);
      const k = this.bright.getContext("2d");
      k.imageSmoothingEnabled = true;
      k.imageSmoothingQuality = "medium";
      k.filter = `brightness(${b}) contrast(${c.toFixed(3)})`;
      k.drawImage(from, 0, 0, VIEW_W, VIEW_H, 0, 0, this.bright.width, this.bright.height);
      k.filter = "none";
      const s = this.wide.getContext("2d");
      s.clearRect(0, 0, this.wide.width, this.wide.height);
      s.imageSmoothingEnabled = true;
      s.imageSmoothingQuality = "medium";
      s.filter = `blur(${SPREAD}px) hue-rotate(${WARM}deg)`;
      s.drawImage(this.bright, 0, 0, this.wide.width, this.wide.height);
      s.filter = "none";
      g2.save();
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.imageSmoothingEnabled = true;
      g2.globalCompositeOperation = "screen";
      g2.globalAlpha = WIDE;
      g2.drawImage(this.wide, 0, 0, VIEW_W, VIEW_H);
      g2.globalAlpha = TIGHT;
      g2.drawImage(this.bright, 0, 0, VIEW_W, VIEW_H);
      g2.restore();
    }
    /** The dark at the edges of the picture. */
    vignette(g2) {
      g2.save();
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.globalCompositeOperation = "source-over";
      g2.drawImage(this.edge, 0, 0);
      g2.restore();
    }
  };

  // src/render/depth.ts
  var DEPTH_UNIT = 8;
  var ROUND_IN = 14;
  var BEVEL = 4;
  function heights(mask, w, h, profile, out) {
    let m = mask.slice();
    for (let pass = 0; pass < 2; pass++) {
      const n = m.slice(), has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (m[y * w + x]) continue;
        const near = (dx, dy) => has(x + dx, y + dy) || has(x + 2 * dx, y + 2 * dy) || has(x + 3 * dx, y + 3 * dy);
        if (near(-1, 0) && near(1, 0) || near(0, -1) && near(0, 1)) n[y * w + x] = 1;
      }
      m = n;
    }
    const d = new Float32Array(w * h), at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = m[y * w + x] ? Math.min(1e6, at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4) : 0;
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) if (m[y * w + x]) d[y * w + x] = Math.min(d[y * w + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
    const rise = (inside) => {
      if (profile === "square") return Math.min(inside, BEVEL) / BEVEL;
      const u = Math.min(inside, ROUND_IN) / ROUND_IN;
      return Math.sqrt(1 - (1 - u) * (1 - u));
    };
    return d.map((inside) => inside > 0 ? out * rise(inside) : 0);
  }
  function partsHeights(rgba, w, h, parts) {
    const all = new Float32Array(w * h);
    for (const p of parts) {
      const [px, py, pw, ph] = p.at, mask = new Uint8Array(w * h);
      for (let y = Math.max(0, py); y < Math.min(h, py + ph); y++) for (let x = Math.max(0, px); x < Math.min(w, px + pw); x++) {
        const i = (y * w + x) * 4;
        if (rgba[i + 3] > 40 && (!p.warm || rgba[i] > rgba[i + 2] - 12)) mask[y * w + x] = 1;
      }
      const deep = heights(mask, w, h, p.profile, p.out);
      for (let i = 0; i < w * h; i++) if (deep[i] > all[i]) all[i] = deep[i];
    }
    return all;
  }
  var made = /* @__PURE__ */ new Map();
  function depthPicture(image, key, src, relief) {
    const name2 = `${key}:${src.join(",")}:${JSON.stringify(relief)}`, kept = made.get(name2);
    if (kept) return kept;
    const [sx, sy, w, h] = src, canvas2 = Object.assign(document.createElement("canvas"), { width: w, height: h }), k = canvas2.getContext("2d", { willReadFrequently: true });
    k.drawImage(image, sx, sy, w, h, 0, 0, w, h);
    const im = k.getImageData(0, 0, w, h), mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) mask[i] = im.data[i * 4 + 3] > 40 ? 1 : 0;
    const deep = "parts" in relief ? partsHeights(im.data, w, h, relief.parts) : heights(mask, w, h, relief.profile, relief.out);
    for (let i = 0; i < w * h; i++) {
      const v = Math.min(255, Math.round(deep[i] * DEPTH_UNIT));
      im.data.set([v, v, v, deep[i] > 0 ? 255 : 0], i * 4);
    }
    k.putImageData(im, 0, 0);
    made.set(name2, canvas2);
    return canvas2;
  }
  var NEAR = 54;
  function markNear(canvas2, reach2) {
    const W = canvas2.width, H = canvas2.height, k = canvas2.getContext("2d", { willReadFrequently: true }), im = k.getImageData(0, 0, W, H), d = im.data;
    const across = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      let last = -1e9;
      for (let x = 0; x < W; x++) {
        if (d[(y * W + x) * 4] > 0) last = x;
        if (x - last <= reach2) across[y * W + x] = 1;
      }
      last = 1e9;
      for (let x = W - 1; x >= 0; x--) {
        if (d[(y * W + x) * 4] > 0) last = x;
        if (last - x <= reach2) across[y * W + x] = 1;
      }
    }
    for (let x = 0; x < W; x++) {
      let last = -1e9;
      for (let y = 0; y < H; y++) {
        if (across[y * W + x]) last = y;
        d[(y * W + x) * 4 + 1] = y - last <= reach2 ? 255 : 0;
      }
      last = 1e9;
      for (let y = H - 1; y >= 0; y--) {
        if (across[y * W + x]) last = y;
        if (last - y <= reach2) d[(y * W + x) * 4 + 1] = 255;
      }
    }
    for (let i = 0; i < W * H; i++) d[i * 4 + 3] = 255;
    k.globalCompositeOperation = "copy";
    k.putImageData(im, 0, 0);
  }
  function paintDepths(level, assets) {
    const canvas2 = Object.assign(document.createElement("canvas"), { width: level.width, height: level.height }), k = canvas2.getContext("2d");
    k.fillStyle = "#000";
    k.fillRect(0, 0, level.width, level.height);
    k.globalCompositeOperation = "lighten";
    const painted = /* @__PURE__ */ new Map();
    for (const o of level.objects) {
      const kind = KINDS[o.kind];
      if (!kind || kind.role !== "decor" || !("relief" in kind) || !kind.relief) continue;
      if ("image" in kind) k.drawImage(depthPicture(assets.image(kind.image), kind.image, kind.src, kind.relief), o.x - kind.anchor[0], o.y - kind.anchor[1]);
      else if ("painter" in kind) painted.set(o.kind, [...painted.get(o.kind) ?? [], o]);
    }
    const W = level.width, H = level.height;
    for (const [name2, pieces] of painted) {
      const relief = KINDS[name2].relief;
      if ("parts" in relief) continue;
      const sheet3 = Object.assign(document.createElement("canvas"), { width: W, height: H }), sk = sheet3.getContext("2d", { willReadFrequently: true });
      for (const o of pieces) paintWallDecor(sk, o, assets.image("tiles"));
      const im = sk.getImageData(0, 0, W, H), mask = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) mask[i] = im.data[i * 4 + 3] > 40 ? 1 : 0;
      const deep = heights(mask, W, H, relief.profile, relief.out);
      for (let i = 0; i < W * H; i++) {
        const v = Math.min(255, Math.round(deep[i] * DEPTH_UNIT));
        im.data.set([v, v, v, deep[i] > 0 ? 255 : 0], i * 4);
      }
      sk.putImageData(im, 0, 0);
      k.drawImage(sheet3, 0, 0);
    }
    markNear(canvas2, NEAR);
    return canvas2;
  }

  // src/render/apart.ts
  var LIGHT = /* @__PURE__ */ new Set(["lighter", "screen"]);
  var DRAWS = /* @__PURE__ */ new Set(["fill", "stroke", "fillRect", "strokeRect", "clearRect", "drawImage", "fillText", "strokeText", "putImageData"]);
  var SHAPES = /* @__PURE__ */ new Set(["fill", "stroke", "fillRect", "strokeRect", "drawImage", "fillText", "strokeText"]);
  var BOTH = /* @__PURE__ */ new Set([
    "save",
    "restore",
    "translate",
    "scale",
    "rotate",
    "transform",
    "setTransform",
    "resetTransform",
    "beginPath",
    "closePath",
    "moveTo",
    "lineTo",
    "arc",
    "arcTo",
    "ellipse",
    "rect",
    "roundRect",
    "quadraticCurveTo",
    "bezierCurveTo",
    "clip",
    "setLineDash"
  ]);
  function lightApart(matter, light) {
    let lit = false, any = false;
    const saved = [];
    const both = [matter, light];
    const made2 = /* @__PURE__ */ new Map();
    const way = (key, value) => {
      const [m, l] = both, cuts = SHAPES.has(key);
      if (DRAWS.has(key)) return (...args) => {
        if (lit) {
          any = true;
          return l[key](...args);
        }
        if (any && cuts) {
          const op = light.globalCompositeOperation;
          light.globalCompositeOperation = "destination-out";
          l[key](...args);
          light.globalCompositeOperation = op;
        }
        return m[key](...args);
      };
      if (BOTH.has(key)) return (...args) => {
        if (key === "save") saved.push(lit);
        if (key === "restore") lit = saved.pop() ?? false;
        let out;
        for (const side of both) out = side[key](...args);
        return out;
      };
      return (...args) => value.apply(matter, args);
    };
    return new Proxy(matter, {
      get(_, key) {
        const value = matter[key];
        if (typeof value !== "function") return value;
        let fn = made2.get(key);
        if (!fn) made2.set(key, fn = way(key, value));
        return fn;
      },
      set(_, key, value) {
        if (key === "globalCompositeOperation") lit = LIGHT.has(value);
        matter[key] = value;
        light[key] = value;
        return true;
      }
    });
  }

  // src/render/lens.ts
  var LENS_CAP = 260;
  var FADE2 = 0.45;
  var Lens = class {
    constructor(width, height, random = Math.random) {
      this.width = width;
      this.height = height;
      this.random = random;
    }
    width;
    height;
    random;
    specks = [];
    /** Sprays `count` drops at the screen from (x, y), in screen pixels, the way the blow went (`dir` 1 right, -1 left). */
    spray(x, y, dir, count) {
      const r = this.random;
      for (let i = 0; i < count; i++) {
        const back = r() < 0.12, a = (dir >= 0 ? 0 : Math.PI) + (back ? Math.PI : 0) + (r() - 0.56) * 2.1;
        const speed = 220 + r() * r() * 1250, fly = 0.05 + r() * 0.12;
        const big = r(), size = big < 0.42 ? 1 : big < 0.82 ? 2 : 3;
        this.specks.push({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed * 0.8,
          fly,
          ux: Math.cos(a),
          uy: Math.sin(a) * 0.8,
          streak: speed > 700 ? 3 + r() * 3 : r() < 0.45 ? 1 + r() * 3 : 0,
          size,
          slide: size === 3 ? 60 + r() * 80 : size === 2 && r() < 0.5 ? 30 + r() * 50 : 0,
          rill: 0,
          age: 0,
          life: 0.9 + r() * 0.6,
          alpha: 1,
          shade: Math.floor(r() * 3)
        });
      }
      if (this.specks.length > LENS_CAP) this.specks.splice(0, this.specks.length - LENS_CAP);
    }
    update(dt) {
      for (const s of this.specks) {
        if (s.fly > 0) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.fly -= dt;
          continue;
        }
        s.age += dt;
        if (s.slide > 1) {
          const d = s.slide * dt;
          s.y += d;
          s.rill = Math.min(40, s.rill + d);
          s.slide *= Math.max(0, 1 - 1.8 * dt);
        }
        s.alpha = s.age < s.life - FADE2 ? 1 : Math.max(0, (s.life - s.age) / FADE2);
      }
      this.specks = this.specks.filter((s) => s.age < s.life && s.x > -8 && s.x < this.width + 8 && s.y > -8 && s.y < this.height + 8);
    }
  };

  // src/render/sky.ts
  var hash4 = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  var mod = (v, m) => (v % m + m) % m;
  var DEPTH = { stars: 0.02, moon: 0.04, clouds: 0.08, mountains: 0.12, town: 0.3, snow: 0.5 };
  var RISE2 = 0.4;
  function planeShift(depth, camX, rise) {
    return [-camX * depth, rise * depth * RISE2];
  }
  var ridge = (u) => 26 * Math.sin(u * 0.011) + 15 * Math.sin(u * 0.029 + 1.7) + 7 * Math.sin(u * 0.067 + 0.4);
  var widened = /* @__PURE__ */ new WeakMap();
  function wideSky(moon) {
    const made2 = widened.get(moon);
    if (made2) return made2;
    const PW = moon.width, PH = moon.height, mid = Math.round((VIEW_W - PW) / 2);
    const c = Object.assign(document.createElement("canvas"), { width: VIEW_W, height: PH }), k = c.getContext("2d");
    k.imageSmoothingEnabled = true;
    k.filter = "blur(7px)";
    k.drawImage(moon, 0, 0, PW, PH, -12, -6, VIEW_W + 24, PH + 12);
    k.filter = "none";
    const wisp = (sx, sy, sw, sh, dx, dy, alpha) => {
      const p = Object.assign(document.createElement("canvas"), { width: sw, height: sh }), q = p.getContext("2d");
      q.drawImage(moon, sx, sy, sw, sh, 0, 0, sw, sh);
      q.globalCompositeOperation = "destination-in";
      const r = q.createRadialGradient(sw / 2, sh / 2, Math.min(sw, sh) * 0.15, sw / 2, sh / 2, Math.max(sw, sh) / 2);
      r.addColorStop(0, "rgba(0,0,0,1)");
      r.addColorStop(1, "rgba(0,0,0,0)");
      q.save();
      q.translate(sw / 2, sh / 2);
      q.scale(1, sh / sw);
      q.translate(-sw / 2, -sh / 2);
      q.fillStyle = r;
      q.fillRect(-sw, -sh, sw * 3, sh * 3);
      q.restore();
      k.globalAlpha = alpha;
      k.drawImage(p, dx, dy);
      k.globalAlpha = 1;
    };
    wisp(250, 66, 110, 58, mid - 104, 88, 0.5);
    wisp(30, 76, 100, 52, mid + PW - 4, 64, 0.45);
    wisp(150, 30, 90, 40, mid - 80, 30, 0.3);
    const pic = Object.assign(document.createElement("canvas"), { width: PW, height: PH }), pk = pic.getContext("2d");
    pk.drawImage(moon, 0, 0);
    pk.globalCompositeOperation = "destination-in";
    const edge = pk.createLinearGradient(0, 0, PW, 0), soft2 = 80 / PW;
    edge.addColorStop(0, "rgba(0,0,0,0)");
    edge.addColorStop(soft2, "rgba(0,0,0,1)");
    edge.addColorStop(1 - soft2, "rgba(0,0,0,1)");
    edge.addColorStop(1, "rgba(0,0,0,0)");
    pk.fillStyle = edge;
    pk.fillRect(0, 0, PW, PH);
    k.drawImage(pic, mid, 0);
    widened.set(moon, c);
    return c;
  }
  function paintCemetery(k, camX, ground, t, p, dawn = 0, part = "all") {
    const PW = 384, PH = 224, top = Math.round(ground + 48 - PH), mid = Math.round((VIEW_W - PW) / 2);
    if (part === "middle" || part === "near") {
      const [picture, depth, lift] = part === "middle" ? [p.mountains, 0.07, 56] : [p.graveyard, 0.25, 0];
      for (let x = -mod(camX * depth, PW); x < VIEW_W; x += PW) k.drawImage(picture, Math.round(x), top - lift);
      return;
    }
    k.fillStyle = "#000022";
    k.fillRect(0, 0, VIEW_W, VIEW_H);
    const sky = Math.min(0, top);
    k.drawImage(wideSky(p.moon), 0, sky);
    const glow = k.createRadialGradient(VIEW_W / 2, sky + 70, 10, VIEW_W / 2, sky + 70, 120);
    glow.addColorStop(0, `rgba(255,40,140,${(0.06 + 0.04 * Math.sin(t * 0.7)).toFixed(3)})`);
    glow.addColorStop(1, "rgba(255,40,140,0)");
    k.fillStyle = glow;
    k.fillRect(0, 0, VIEW_W, VIEW_H);
    if (dawn > 0) {
      const warm = k.createLinearGradient(0, 0, 0, top + PH);
      warm.addColorStop(0, `rgba(90,100,170,${(0.7 * dawn).toFixed(3)})`);
      warm.addColorStop(0.5, `rgba(255,140,120,${(0.78 * dawn).toFixed(3)})`);
      warm.addColorStop(1, `rgba(255,210,140,${(0.95 * dawn).toFixed(3)})`);
      k.fillStyle = warm;
      k.fillRect(0, 0, VIEW_W, VIEW_H);
      const sx = VIEW_W * 0.8, sy = top + 50 - 70 * dawn;
      const sun = k.createRadialGradient(sx, sy, 8, sx, sy, 230);
      sun.addColorStop(0, `rgba(255,235,170,${(0.85 * dawn).toFixed(3)})`);
      sun.addColorStop(0.25, `rgba(255,190,120,${(0.45 * dawn).toFixed(3)})`);
      sun.addColorStop(1, "rgba(255,170,110,0)");
      k.fillStyle = sun;
      k.fillRect(0, 0, VIEW_W, VIEW_H);
      k.save();
      k.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.62 + i * 0.075) + 0.03 * Math.sin(t * 0.3 + i), len = 520, spread = 0.035;
        const breath = (0.1 + 0.07 * Math.sin(t * (0.5 + i * 0.13) + i * 1.7)) * dawn;
        const ray = k.createLinearGradient(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len);
        ray.addColorStop(0, `rgba(255,220,160,${breath.toFixed(3)})`);
        ray.addColorStop(1, "rgba(255,200,150,0)");
        k.fillStyle = ray;
        k.beginPath();
        k.moveTo(sx, sy);
        k.lineTo(sx + Math.cos(a - spread) * len, sy + Math.sin(a - spread) * len);
        k.lineTo(sx + Math.cos(a + spread) * len, sy + Math.sin(a + spread) * len);
        k.closePath();
        k.fill();
      }
      k.restore();
      k.fillStyle = `rgba(255,246,214,${dawn.toFixed(3)})`;
      for (let dy = -20; dy <= 20; dy++) {
        const half = Math.round(Math.sqrt(400 - dy * dy));
        k.fillRect(Math.round(sx - half), Math.round(sy + dy), half * 2, 1);
      }
      k.fillStyle = `rgba(40,24,40,${(0.75 * dawn).toFixed(3)})`;
      for (let f = 0; f < 3; f++) {
        const span = VIEW_W + 160, speed = 14 + f * 6, x0 = (t * speed + f * 260) % span - 80, y0 = top + 40 + f * 26 + 6 * Math.sin(t * 0.4 + f);
        for (let b = 0; b < 4 + f; b++) {
          const bx = Math.round(x0 - b * 11), by = Math.round(y0 + Math.abs(b - 2) * 5 + b % 2 * 2), up = Math.floor(t * 6 + b + f) % 2;
          k.fillRect(bx - 2, by - up, 2, 1);
          k.fillRect(bx, by, 1, 1);
          k.fillRect(bx + 1, by - up, 2, 1);
        }
      }
    }
    if (part === "far") return;
    for (const [picture, depth, lift] of [[p.mountains, 0.07, 56], [p.graveyard, 0.25, 0]]) {
      for (let x = -mod(camX * depth, PW); x < VIEW_W; x += PW) k.drawImage(picture, Math.round(x), top - lift);
    }
  }
  function paintSky(k, camX, rise, t, snow, part = "all") {
    const r = (x, y, w, h, color) => {
      k.fillStyle = color;
      k.fillRect(Math.round(x), Math.round(y), w, h);
    };
    if (part === "middle") {
      mountains(r, camX, rise);
      return;
    }
    if (part === "near") {
      town(r, camX, rise, t, snow);
      return;
    }
    const sky = k.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, "#070a20");
    sky.addColorStop(0.5, "#182058");
    sky.addColorStop(1, "#4c3684");
    k.fillStyle = sky;
    k.fillRect(0, 0, VIEW_W, VIEW_H);
    const [sx, sy] = planeShift(DEPTH.stars, camX, rise);
    for (let i = 0; i < 150; i++) {
      const x = mod(hash4(i, 1) * (VIEW_W + 40) + sx, VIEW_W + 40) - 20, y = hash4(i, 2) * 300 + sy;
      const twinkle = 0.45 + 0.55 * Math.sin(t * (1 + hash4(i, 3) * 2.5) + i);
      r(x, y, hash4(i, 4) > 0.88 ? 2 : 1, 1, `rgba(220,230,255,${(0.35 + 0.65 * twinkle * hash4(i, 5)).toFixed(3)})`);
    }
    const [mx, my] = planeShift(DEPTH.moon, camX, rise);
    const moonX = 455 + mx, moonY = 70 + my;
    const halo = k.createRadialGradient(moonX, moonY, 10, moonX, moonY, 120);
    halo.addColorStop(0, "rgba(170,190,255,0.38)");
    halo.addColorStop(1, "rgba(170,190,255,0)");
    k.fillStyle = halo;
    k.fillRect(moonX - 120, moonY - 120, 240, 240);
    for (let dy = -25; dy <= 25; dy++) {
      const half = Math.round(Math.sqrt(625 - dy * dy));
      r(moonX - half, moonY + dy, half * 2, 1, "#e9edff");
    }
    for (const [cx2, cy2, cr] of [[-8, -6, 6], [9, 4, 4], [-2, 12, 5], [11, -12, 3]]) {
      for (let dy = -cr; dy <= cr; dy++) {
        const half = Math.round(Math.sqrt(cr * cr - dy * dy));
        r(moonX + cx2 - half, moonY + cy2 + dy, half * 2, 1, "#c3cbee");
      }
    }
    const [cx, cy] = planeShift(DEPTH.clouds, camX, rise);
    for (let i = 0; i < 7; i++) {
      const w = 70 + hash4(i, 60) * 90, x = mod(hash4(i, 61) * (VIEW_W + 300) + t * (3 + hash4(i, 62) * 4) + cx, VIEW_W + 300) - 150, y = 40 + hash4(i, 63) * 150 + cy;
      for (let j = 0; j < 5; j++) {
        const part2 = w * (0.35 + hash4(i * 5 + j, 64) * 0.4), px = x + (j - 2) * w * 0.2, py = y + (hash4(i * 5 + j, 65) - 0.5) * 8;
        r(px - part2 / 2, py, Math.round(part2), 6, "#262e6a");
        r(px - part2 / 2 + 3, py - 2, Math.round(part2) - 6, 2, "#4a56a0");
      }
    }
    if (part === "far") return;
    mountains(r, camX, rise);
    town(r, camX, rise, t, snow);
  }
  function mountains(r, camX, rise) {
    const [hx, hy] = planeShift(DEPTH.mountains, camX, rise);
    for (let x = 0; x < VIEW_W; x += 2) {
      const top = 170 + hy - ridge(x - hx);
      r(x, top, 2, VIEW_H - top + 1, "#181d4c");
      r(x, top, 2, ridge(x - hx) > 18 ? 5 : 2, ridge(x - hx) > 18 ? "#8f9bd8" : "#2b3472");
    }
  }
  function town(r, camX, rise, t, snow) {
    const [tx, ty] = planeShift(DEPTH.town, camX, rise);
    const BLOCK = 30, ground = 262 + ty;
    for (let b = Math.floor(-tx / BLOCK) - 1; b * BLOCK + tx < VIEW_W; b++) {
      const x = b * BLOCK + tx, tall = hash4(b, 7) > 0.84, w = tall ? 14 : 20 + Math.floor(hash4(b, 8) * 10), h = tall ? 70 + hash4(b, 9) * 40 : 26 + hash4(b, 9) * 30;
      const left = x + (BLOCK - w) / 2, top = ground - h, roof = tall ? 34 : 9 + Math.floor(hash4(b, 10) * 8);
      r(left, top, w, VIEW_H - top, "#0c0e2a");
      for (let i = 0; i < roof; i++) {
        const half = (w / 2 + 2) * (1 - i / roof);
        r(left + w / 2 - half, top - i, Math.max(1, Math.round(half * 2)), 1, "#0c0e2a");
        r(left + w / 2 - half, top - i, 2, 1, "#aab4e6");
      }
      r(left - 2, top, w + 4, 1, "#aab4e6");
      for (let i = 0; i < 3; i++) if (hash4(b * 3 + i, 11) > 0.55) r(left + 3 + i * 6, top + 8 + Math.floor(hash4(b, 12 + i) * (h - 20)), 2, 3, hash4(b, 20 + i) > 0.5 ? "#ffc56a" : "#ff9a4a");
    }
    r(0, ground, VIEW_W, VIEW_H - ground + 1, "#0c0e2a");
    if (snow) {
      const [fx, fy] = planeShift(DEPTH.snow, camX, rise);
      for (let i = 0; i < 70; i++) {
        const x = mod(hash4(i, 30) * VIEW_W + t * (9 + hash4(i, 31) * 9) + 6 * Math.sin(t * 0.6 + i) + fx, VIEW_W);
        const y = mod(hash4(i, 32) * VIEW_H + t * (16 + hash4(i, 33) * 12) + fy, VIEW_H);
        r(x, y, 1, 1, "rgba(200,210,245,0.55)");
      }
    }
  }
  function paintSnow(g2, camX, camY, t) {
    const depths = [0.7, 1, 1.5];
    depths.forEach((d, layer) => {
      for (let i = 0; i < 46; i++) {
        const x = mod(hash4(i, 40 + layer) * (VIEW_W + 40) + t * 22 * d + 9 * Math.sin(t * 0.9 + i * 1.3) - camX * d * 0.7, VIEW_W + 40) - 20;
        const y = mod(hash4(i, 50 + layer) * VIEW_H + t * 38 * d - camY * d * 0.7, VIEW_H);
        const size = layer === 2 ? 2 : 1;
        g2.fillStyle = `rgba(232,238,255,${(0.35 + layer * 0.22).toFixed(2)})`;
        g2.fillRect(Math.round(x), Math.round(y), size, size);
      }
    });
  }

  // src/render/storm.ts
  var STORM = {
    first: 2.5,
    // seconds before the first strike, so that the title shows one soon
    calm: [6, 13],
    // seconds between two strikes
    sound: [0.25, 1.4],
    // seconds between the flash and its thunder: the farther, the later
    life: 0.28,
    // seconds a bolt stays in sight
    fade: 14,
    // per second: how fast a flash dies
    glow: 3,
    // per second: how fast the light it leaves inside dies, slower, for the eye to catch it
    zig: 14
    // pixels: the most a bolt steps sideways at once
  };
  function boltPath(x, top, bottom, rand) {
    const main = [[x, top]];
    const lean = (rand() - 0.5) * 8;
    let cx = x, cy = top;
    while (cy < bottom) {
      cy = Math.min(bottom, cy + Math.round(8 + rand() * 12));
      cx += Math.round(Math.max(-STORM.zig, Math.min(STORM.zig, lean + (rand() - 0.5) * 2 * STORM.zig)));
      main.push([cx, cy]);
    }
    const branches = [];
    const fork = (i) => {
      const side = rand() < 0.5 ? -1 : 1, b = [[main[i][0], main[i][1]]];
      let bx = main[i][0], by = main[i][1];
      for (let n = 3 + Math.floor(rand() * 5); n > 0; n--) {
        by += Math.round(6 + rand() * 6);
        bx += side * Math.round(4 + rand() * 6) + Math.round((rand() - 0.5) * 6);
        b.push([bx, by]);
      }
      branches.push(b);
    };
    for (let i = 2; i < main.length - 3; i++) if (rand() < 0.22) fork(i);
    if (!branches.length && main.length > 4) fork(Math.floor(main.length / 2));
    return { main, branches };
  }
  var Storm = class {
    constructor(rand = Math.random, width = 640, foot = 260) {
      this.rand = rand;
      this.width = width;
      this.foot = foot;
    }
    rand;
    width;
    foot;
    /** How bright the flash is now, from 0 (dark) to 1. */
    flash = 0;
    /** The light the flashes leave inside, from 0 to 1: as bright as the flash, but slower to die. */
    glow = 0;
    /** The bolt in sight, in the coordinates of the view, or null. */
    bolt = null;
    wait = STORM.first;
    life = 0;
    again = [];
    // the flash comes back: when, how bright
    thunderIn = -1;
    /** Lets the storm live for dt seconds; `thunder` is true on the moment the thunder is heard. */
    update(dt) {
      let thunder = false;
      this.flash *= Math.exp(-STORM.fade * dt);
      if (this.flash < 5e-3) this.flash = 0;
      this.again = this.again.filter((a) => {
        a.t -= dt;
        if (a.t > 0) return true;
        this.flash = Math.max(this.flash, a.v);
        return false;
      });
      if (this.bolt && (this.life -= dt) <= 0) this.bolt = null;
      if (this.thunderIn >= 0 && (this.thunderIn -= dt) < 0) {
        thunder = true;
        this.thunderIn = -1;
      }
      if ((this.wait -= dt) <= 0) this.strike();
      this.glow = Math.max(this.flash, this.glow * Math.exp(-STORM.glow * dt));
      if (this.glow < 5e-3) this.glow = 0;
      return { thunder };
    }
    /** A strike now, whatever the calm: the calm starts again from it. */
    strikeNow() {
      this.strike();
    }
    strike() {
      const r = this.rand, [c0, c1] = STORM.calm, [s0, s1] = STORM.sound;
      this.wait = c0 + r() * (c1 - c0);
      const near = r();
      this.bolt = boltPath(Math.round(60 + r() * (this.width - 120)), 0, Math.round(this.foot * (0.6 + 0.4 * near)), r);
      this.life = STORM.life;
      this.flash = 1;
      this.again = [{ t: 0.07 + r() * 0.05, v: 0.65 + r() * 0.3 }];
      if (r() < 0.6) this.again.push({ t: 0.2 + r() * 0.1, v: 0.5 + r() * 0.3 });
      this.thunderIn = s1 - near * (s1 - s0);
    }
  };
  function pixels2(k, a, b, size) {
    const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
    for (let i = 0; i <= n; i++) k.fillRect(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n), size, size);
  }
  function drawBolt(k, bolt, alpha) {
    k.save();
    k.globalCompositeOperation = "lighter";
    const halo = (pts, width, color) => {
      k.beginPath();
      k.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts) k.lineTo(p[0], p[1]);
      k.lineWidth = width;
      k.strokeStyle = color;
      k.lineJoin = "round";
      k.stroke();
    };
    const core = (pts, size, color) => {
      k.fillStyle = color;
      for (let i = 1; i < pts.length; i++) pixels2(k, pts[i - 1], pts[i], size);
    };
    for (const b of bolt.branches) {
      halo(b, 4, `rgba(120,140,255,${0.25 * alpha})`);
      core(b, 1, `rgba(215,225,255,${0.85 * alpha})`);
    }
    halo(bolt.main, 10, `rgba(110,130,255,${0.18 * alpha})`);
    halo(bolt.main, 4, `rgba(170,190,255,${0.45 * alpha})`);
    core(bolt.main, 2, `rgba(255,255,255,${alpha})`);
    k.restore();
  }

  // src/render/frame.ts
  var PUNCH_T = 0.36;
  var KICK_T = 0.42;
  var SWEEP_T = 0.42;
  var SHADE_STRIKE_T = 0.16;
  var FIRE3 = ["#fff3c4", "#ffc93c", "#ff8a2a", "#e0401c"];
  var MONK_ANCHOR = 40;
  var GHOUL_ANCHOR = 28;
  var SKELETON_ANCHOR = 26;
  var ROUND = 0.6;
  var ROUND_SPAN = 11;
  var RIM_DEEP = 0.35;
  var VEIL = 0.15;
  var FOOT_DARK = 0.55;
  var FOOT_LONG = 0.9;
  var FOOT_LEAN = 48;
  var DEMON_GLOW = [110, 225, 255];
  var ZOOM = 1.5;
  var ZOOM_IN = 0.1;
  var ZOOM_HOLD = 0.42;
  var ZOOM_OUT = 0.7;
  var LIGHTNING = {
    radius: 130,
    strength: 0.7,
    // the light round each opening: it gives the bodies a cold edge
    wall: 0.4,
    lean: 0.9,
    rise: 1.15,
    dark: 0.9,
    // the light laid on the wall; the shadows the bodies cut in it lean away from the opening, a little taller
    everywhere: 0.08,
    // over the finished picture, bodies and all
    color: [205, 218, 255]
  };
  var hash5 = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  var Stage = class {
    // the sound of a toll, seen going out
    /** With `scenery`, only the place is drawn: nobody in it, no words over it, and the camera looks where it is told. */
    constructor(world, assets, opening, won, scenery = false) {
      this.world = world;
      this.assets = assets;
      this.won = won;
      this.scenery = scenery;
      const level = world.level;
      this.hud = new Hud(world, opening);
      this.camera = new Camera(level.width, level.height);
      this.backdrop = paintBackdrop(level, assets);
      if (level.settings.sky) {
        const holes = document.createElement("canvas");
        holes.width = level.width;
        holes.height = level.height;
        const k = holes.getContext("2d");
        k.fillStyle = "#fff";
        k.fillRect(0, 0, holes.width, holes.height);
        k.globalCompositeOperation = "destination-out";
        k.drawImage(this.backdrop, 0, 0);
        this.holes = holes;
        this.skyView = document.createElement("canvas");
        this.skyView.width = VIEW_W;
        this.skyView.height = VIEW_H;
      }
      this.storm = scenery || level.settings.storm ? new Storm() : null;
      if (this.storm) for (const o of level.objects) {
        if (o.kind === "arch") this.openings.push({ x: o.x, y: o.y - Number(o.props.height ?? 88) / 2 });
        if (o.kind === "breach") this.openings.push({ x: o.x, y: o.y + Number(o.props.height ?? 96) / 2 });
      }
      const water = level.settings.water;
      if (water > 0) {
        const wet = document.createElement("canvas");
        wet.width = level.width;
        wet.height = level.height;
        const k = wet.getContext("2d");
        k.fillStyle = "#fff";
        for (let r = 0; r < level.grid.rows; r++) for (let c = 0; c < level.grid.cols; c++) {
          const top = r * TILE, bottom = top + TILE;
          if (bottom <= water || level.grid.solidAt(c, r)) continue;
          k.fillRect(c * TILE, Math.max(top, water), TILE, bottom - Math.max(top, water));
        }
        this.wet = wet;
        const row = Math.floor(water / TILE);
        for (let c = 0; c < level.grid.cols; c++) this.wetCols.push(!level.grid.solidAt(c, row));
      }
      if (level.settings.rain) this.rain = rainLine(level.grid, water);
      this.lights = new LightSheet(level);
      this.beams = shafts(level);
      this.ground = groundLine(level.grid);
      this.blood = new Blood(level.grid, Math.random, level.settings.water || null);
      this.stains = document.createElement("canvas");
      this.stains.width = level.width;
      this.stains.height = level.height;
      level.objects.forEach((o, i) => {
        const kind = KINDS[o.kind];
        if (kind && kind.role === "bell") this.bells.push({ x: o.x, y: o.y });
        if (o.kind === "flock") {
          const n = Math.max(1, Number(o.props.count ?? 5));
          this.flocks.push({ x: o.x, y: o.y, t: -1, birds: Array.from({ length: n }, (_, k) => ({ dx: (k - (n - 1) / 2) * 9 + (hash5(k, i) - 0.5) * 4, dy: (hash5(k, i + 1) - 0.5) * 6, vx: 0, vy: 0, flap: hash5(k, i + 2) * 6 })) });
        }
        if (kind && kind.role === "decor" && "sheet" in kind) this.loops.push({ sheet: kind.sheet, x: o.x, y: o.y, phase: i * 17, front: kind.plane === "front" });
      });
      const [fx, fy] = this.focus();
      this.camera.follow(fx, fy);
    }
    world;
    assets;
    won;
    scenery;
    camera;
    backdrop;
    lights;
    beams;
    ground;
    loops = [];
    blood;
    lens = new Lens(VIEW_W, VIEW_H);
    // blood thrown at the screen
    /** The best run of this level, shown again beside the hero; none, or hidden: null. */
    rival = null;
    /** A trial: where the picture is drawn in layers (the room lit; the bodies and what flies) for the relief; null, drawn whole. What lies on the glass stays on the canvas drawn on. */
    /** A film of the relief plays (the level seen as a model): the best run's pale light, which belongs to the room, is not drawn on the glass. */
    filming = false;
    layers = null;
    /** Where the picture closes in on a finishing blow, and how much (1: not at all): the relief comes closer to it in the depth. */
    get closing() {
      const z = this.punch;
      if (!z) return null;
      const k = z.t < ZOOM_IN ? z.t / ZOOM_IN : z.t < ZOOM_HOLD ? 1 : 1 - (z.t - ZOOM_HOLD) / (ZOOM_OUT - ZOOM_HOLD);
      return { x: z.x, y: z.y, zoom: 1 + (ZOOM - 1) * k * (2 - k) };
    }
    // The layers laid together again (the room, the bats, the bodies): what the water mirrors, what the glow is made from.
    composeWhole() {
      const L = this.layers;
      this.whole ??= Object.assign(document.createElement("canvas"), { width: VIEW_W, height: VIEW_H });
      const k = this.whole.getContext("2d");
      k.globalCompositeOperation = "copy";
      k.drawImage(L.room, 0, 0);
      k.globalCompositeOperation = "source-over";
      k.drawImage(L.air, 0, 0);
      k.drawImage(L.bodies, 0, 0);
      k.globalCompositeOperation = "lighter";
      k.drawImage(L.shine, 0, 0);
      k.globalCompositeOperation = "screen";
      k.drawImage(L.glow, 0, 0);
      k.globalCompositeOperation = "source-over";
      return this.whole;
    }
    whole = null;
    // the layers laid together again: what the water mirrors
    planesMap = null;
    /** In layers, the dark under each body's feet, for the relief to lay on the floor: where, from where to where across, how dark. */
    feetDark = [];
    /**
     * Which plane each pixel of the room belongs to (red: 0 the wall, 1 the stone, 2 the decor that stands, 3 a
     * ladder's rails and rungs), found by painting the room step by step and comparing the steps. Made once.
     */
    get planes() {
      if (this.planesMap) return this.planesMap;
      const level = this.world.level, W = level.width, H = level.height;
      const shot = (stop) => paintBackdrop(level, this.assets, stop).getContext("2d").getImageData(0, 0, W, H).data;
      const steps = [PAINTED.hung, PAINTED.ground, PAINTED.corners, PAINTED.stone, PAINTED.standing].map(shot);
      steps.push(this.backdrop.getContext("2d").getImageData(0, 0, W, H).data);
      const rails = ladderMask(level.grid).getContext("2d").getImageData(0, 0, W, H).data;
      const PLANE = [1, 0, 1, 2, 3];
      const out = new ImageData(W, H), o = out.data;
      for (let i = 0; i < W * H * 4; i += 4) {
        let plane = 0;
        for (let s = steps.length - 1; s >= 1; s--) {
          const a = steps[s - 1], b = steps[s];
          if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) {
            plane = PLANE[s - 1];
            break;
          }
        }
        if (plane === 3 && rails[i] + rails[i + 1] === 0) plane = 4;
        o[i] = plane;
        o[i + 3] = 255;
      }
      for (const w of this.beams) {
        const [gx0, gy0, gx1, gy1] = NICHE.glass, r = NICHE.rim;
        for (let y = Math.max(0, w.y + gy0 - r); y < Math.min(H, w.y + gy1 + r); y++) for (let x = Math.max(0, w.x + gx0 - r); x < Math.min(W, w.x + gx1 + r); x++) {
          const inside = x >= w.x + gx0 && x < w.x + gx1 && y >= w.y + gy0 && y < w.y + gy1, i = (y * W + x) * 4;
          if (!inside && o[i] === 0) o[i] = 4;
        }
      }
      this.planesMap = Object.assign(document.createElement("canvas"), { width: W, height: H });
      this.planesMap.getContext("2d").putImageData(out, 0, 0);
      return this.planesMap;
    }
    ownMaps = null;
    /**
     * Each depth's own picture, for the relief: the room painted only as far as that depth, so that what stands in front
     * of it is not in it. The wall (without the decor that stands out of it), the decor hung on it, the stone, the decor
     * that stands; the ladders are in front of all.
     */
    get ownPictures() {
      const level = this.world.level, paint = (stop, bare = false) => paintBackdrop(level, this.assets, stop, bare);
      return this.ownMaps ??= { wall: paint(PAINTED.hung, true), hung: paint(PAINTED.hung), stone: paint(PAINTED.stone), standing: paint(PAINTED.standing) };
    }
    depthsMap = null;
    /** How far each pixel of the room's decor stands out of the wall (src/render/depth.ts), for the relief. */
    get depths() {
      return this.depthsMap ??= paintDepths(this.world.level, this.assets);
    }
    /** The room as it is painted, before any light, and the ambient light of the last frame: for what the relief sees past the screen. */
    get painted() {
      return { room: this.backdrop, ambient: this.lights.ambientNow };
    }
    /** The windows that throw a shaft of moonlight (their top-left corner). */
    get windows() {
      return this.lights.windows;
    }
    /** The lamps of the last frame drawn. */
    get lamps() {
      return this.lights.lampsNow;
    }
    /** Where the room is open on the sky (the level's size, opaque there), or null if it is nowhere. */
    get skyHoles() {
      return this.holes;
    }
    grade = new Grade();
    // the glow of what is bright, the dark at the edges
    stains;
    // the blood that has landed: it stays for the whole game
    effects = [];
    particles = [];
    hud;
    punch = null;
    // where the picture closes in, and since when
    fell = false;
    own = /* @__PURE__ */ new Map();
    // the light each body carries: it casts no shadow of that body
    holes = null;
    // where the wall is open on the sky
    skyView = null;
    bench = [document.createElement("canvas"), document.createElement("canvas")];
    // where a sprite is lit before it is drawn
    aim = null;
    // where the camera looks, when it is not the hero
    storm;
    dawnT = -1;
    // seconds since the dawn began, -1 at night
    heardNow = [];
    // what the stage itself makes heard: the thunder
    openings = [];
    // the middle of each opening on the sky, where a flash comes in
    flashSheet = null;
    mirror = null;
    // the picture above the water, for its reflection
    waterView = null;
    // the water as seen, before it is cut to where the water is
    wet = null;
    // where there is water: the air under its surface
    wetCols = [];
    // the columns where the surface is open water
    rain = [];
    // where the rain stops, column by column; null under the roof
    wading = /* @__PURE__ */ new Map();
    // px each body has waded since its last splash
    /** H: what collides, drawn over the picture. */
    collisions = false;
    /** The line of the pause chosen now. */
    pauseAt = 0;
    /** The game plays itself: the demo. */
    demo = false;
    /** A hint for a beginner, and how long it has been shown. */
    hint = null;
    /** The blood turned to ash (an option, for the younger players): blows throw ash, and no blood is drawn. */
    ash = false;
    flocks = [];
    // t: seconds since they flew, -1 perched
    ripples = [];
    // rings on the water, in level x
    feet = { x: 0, walked: 0, bloody: 0, side: 1 };
    paces = { far: 0, climbed: 0 };
    // how far since the last step heard, the last rung          // the hero's steps: the blood his feet carry
    bells = [];
    // where each great bell hangs
    swing = { amp: 0, t: 0 };
    // how far the bells swing since their last toll
    rings = [];
    // Where the camera looks: the hero, at chest height; a jump does not lift it, a fall takes it down.
    focus() {
      if (this.aim) return this.aim;
      const p = this.world.hero, feet = p.y + p.h;
      const y = p.onGround || p.climbing ? feet : Math.max(feet, p.lastFloor * TILE);
      return [p.x + p.w / 2, y - 60];
    }
    /** Tells the camera where to look from now on, instead of at the hero; `jump` puts it there at once. */
    look(x, y, jump = false) {
      this.aim = [x, y];
      if (jump) this.camera.follow(x, y);
    }
    /** The night ends over the place: the storm is gone, the sky warms, the sun comes up, the crows fly off. */
    dawn() {
      this.dawnT = 0;
      this.storm = null;
    }
    dawnLight() {
      return this.dawnT < 0 ? 0 : Math.min(1, this.dawnT / 8);
    }
    /** The level won, against the board, and the name being given for it if its time is good enough. */
    setResult(result, naming) {
      this.hud.result = result;
      this.hud.naming = naming;
    }
    /** The name written on the board, at its place. */
    setNamed(name2, place) {
      this.hud.named = { name: name2, place };
      this.hud.naming = null;
    }
    /** The sounds of the stage since the last call: the thunder, the steps in the water, the bubbles. */
    heard() {
      const out = this.heardNow;
      this.heardNow = [];
      return out;
    }
    /** Takes in what the world reported: effects start playing, dust becomes particles. */
    apply(events) {
      for (const e of events) {
        if (e.type === "effect") {
          if (EFFECTS[e.kind]) this.effects.push({ kind: e.kind, x: e.x, y: e.y, t: 0, flip: e.flip });
        } else if (e.type === "blood") {
          if (this.ash) {
            this.particles.push(...ashFrom(e.x, e.y, e.dir, e.amount, Math.random));
            continue;
          }
          this.blood.spurt(e.x, e.y, e.dir, e.amount, e.chunks);
          if (e.amount >= 25) this.lens.spray(e.x - this.camera.x, e.y - this.camera.y - 18, e.dir, e.amount >= 100 ? 90 : e.amount >= 50 ? 36 : 10);
        } else if (e.type === "finisher") {
          this.punch = { x: e.x, y: e.y, t: 0 };
          this.hud.finisher();
          this.sparks(e.x, e.y, 26, 220);
        } else if (e.type === "flame") {
          for (let i = 0; i < 6; i++) this.particles.push({ x: e.x - e.dir * Math.random() * 14, y: e.y - 16 + Math.random() * 30, vx: -e.dir * (30 + Math.random() * 130), vy: -10 - Math.random() * 70, life: 0.2 + Math.random() * 0.35, color: FIRE3[Math.floor(Math.random() * FIRE3.length)], g: -90 });
        } else if (e.type === "lightning") this.storm?.strikeNow();
        else if (e.type === "splash") this.splash(e.x, e.y, e.size);
        else if (e.type === "debris") {
          for (let i = 0; i < e.count; i++) {
            const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 260;
            this.particles.push({ x: e.x + (Math.random() - 0.5) * 60, y: e.y + (Math.random() - 0.5) * 80, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.8 + Math.random() * 0.9, color: ["#4b3f5c", "#6d5f80", "#8a7a9c", "#2e263a"][Math.floor(Math.random() * 4)], g: 700 });
          }
        } else if (e.type === "toll") {
          this.swing = { amp: 0.34, t: 0 };
          for (const b of this.bells) this.rings.push({ x: b.x, y: b.y + 40, t: 0 });
        } else if (e.type === "dust") {
          for (let i = 0; i < e.count; i++) this.particles.push({ x: e.x + (Math.random() - 0.5) * 12, y: e.y - 2, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 50, life: 0.2 + Math.random() * 0.15, color: "#8d7fa8", g: 120 });
        }
      }
      const p = this.world.hero;
      if (this.world.state === "lost" && !this.fell) {
        this.fell = true;
        this.punch = { x: p.x + p.w / 2, y: p.y + 12, t: 0 };
      }
    }
    // Sparks thrown all round a point.
    sparks(x, y, count, speed) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
        this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.3 + Math.random() * 0.5, color: FIRE3[Math.floor(Math.random() * 3)], g: 260 });
      }
    }
    /** Lets the effects, the particles and the camera live for dt seconds. Frozen with the world on a hit. */
    update(dt) {
      if (this.punch) {
        this.punch.t += dt;
        if (this.punch.t >= ZOOM_OUT) this.punch = null;
      }
      if (this.world.hitStop > 0) return;
      this.hud.update(dt);
      if (this.dawnT >= 0) {
        this.dawnT += dt;
        if (this.dawnT > 1.5) {
          for (const f of this.flocks) if (f.t < 0) this.fly(f);
        }
      }
      const thunder = !!this.storm?.update(dt).thunder;
      if (thunder) this.heardNow.push("thunder");
      this.stepFlocks(dt, thunder);
      for (const fx2 of this.effects) fx2.t += dt;
      this.effects = this.effects.filter((fx2) => fx2.t < effectDuration(fx2.kind));
      this.swing.t += dt;
      this.swing.amp *= Math.exp(-0.45 * dt);
      for (const r of this.ripples) r.t += dt;
      this.ripples = this.ripples.filter((r) => r.t < 0.9 + r.size * 0.3);
      const level = this.world.level;
      this.rainfall(dt);
      this.wade(dt);
      if (!this.ash) this.steps();
      this.footfalls(dt);
      for (const r of this.rings) r.t += dt;
      this.rings = this.rings.filter((r) => r.t < 1.1);
      const fall = this.world.fall;
      if (fall) for (let i = 0; i < 4; i++) {
        this.particles.push({ x: this.camera.x + Math.random() * VIEW_W, y: fall.y + Math.random() * 12, vx: (Math.random() - 0.5) * 60, vy: -10 - Math.random() * 50, life: 0.6 + Math.random() * 0.8, color: ["#3a3046", "#55496a", "#2a2234"][Math.floor(Math.random() * 3)], g: 40 });
      }
      const boss = this.world.boss;
      if (boss && boss.phase === "breath") {
        const b = boss.body, f = b.facing, from = b.x + b.w / 2 + f * 20;
        for (let i = 0; i < 5; i++) this.particles.push({ x: from + f * Math.random() * 30, y: boss.floor - 50 + Math.random() * 20, vx: f * (180 + Math.random() * 220), vy: 40 + Math.random() * 90, life: 0.25 + Math.random() * 0.3, color: ["#e8fbff", "#8ff0ff", "#3cc8ff", "#1d7fd8"][Math.floor(Math.random() * 4)], g: 60 });
      }
      for (const q of this.particles) {
        q.life -= dt;
        q.vy += q.g * dt;
        if (q.drag) {
          const k = Math.exp(-q.drag * dt);
          q.vx *= k;
          q.vy *= k;
        }
        q.x += q.vx * dt;
        q.y += q.vy * dt;
      }
      this.particles = this.particles.filter((q) => q.life > 0);
      for (const e of this.world.foes) {
        if (e.kind !== "drowned") continue;
        const cx = e.x + e.w / 2, feet = e.y + e.h, water = this.world.level.settings.water;
        if (e.mode === "sunk" && e.modeT >= e.cool && water > 0 && Math.random() < dt * 0.9)
          this.particles.push({ x: cx + (Math.random() - 0.5) * 16, y: feet - 6, vx: (Math.random() - 0.5) * 6, vy: -28 - Math.random() * 16, life: Math.max(0.2, (feet - 6 - water) / 36), color: "#b8dcff", g: -18 });
        if ((e.mode === "walk" || e.mode === "stagger") && Math.random() < dt * 7)
          this.particles.push({ x: cx + (Math.random() - 0.5) * 10, y: e.y + 10 + Math.random() * 18, vx: 0, vy: 10, life: 0.4, color: "#9cc4ef", g: 520 });
      }
      for (const m of this.world.embers) {
        if (m.taken || Math.random() > dt * 2.5) continue;
        this.particles.push({ x: m.x - 4 + Math.random() * 8, y: m.y - 4, vx: (Math.random() - 0.5) * 16, vy: -18 - Math.random() * 26, life: 0.5 + Math.random() * 0.6, color: FIRE3[1 + Math.floor(Math.random() * 2)], g: -14 });
      }
      const marks = this.blood.update(dt);
      if (marks.length) {
        const k = this.stains.getContext("2d");
        for (const m of marks) {
          k.fillStyle = BLOOD_COLORS[m.shade];
          k.fillRect(m.x, m.y, m.w, m.h);
          if (m.w >= 3 && Math.random() < 0.45) {
            k.fillStyle = BLOOD_COLORS[Math.max(0, m.shade - 1)];
            k.fillRect(m.x + Math.floor(Math.random() * m.w), m.y + m.h, 1, 3 + Math.floor(Math.random() * 14));
          }
        }
      }
      this.lens.update(dt);
      const [fx, fy] = this.focus();
      this.camera.ease(fx, fy, dt);
    }
    draw(g2, t, paused) {
      const w = this.world, level = w.level;
      const jolt = w.shake > 0 ? [Math.round((Math.random() - 0.5) * 6), Math.round((Math.random() - 0.5) * 6)] : w.fall && w.state === "play" ? [Math.round((Math.random() - 0.5) * 3), Math.round((Math.random() - 0.5) * 3)] : [0, 0];
      const cx = this.camera.x - jolt[0], cy = this.camera.y - jolt[1];
      this.seenFrom = [cx, cy];
      this.feetDark.length = 0;
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.imageSmoothingEnabled = false;
      g2.fillStyle = "#0a0814";
      g2.fillRect(0, 0, VIEW_W, VIEW_H);
      g2.drawImage(this.backdrop, -cx, -cy);
      if (!this.ash) g2.drawImage(this.stains, -cx, -cy);
      g2.translate(-cx, -cy);
      if (!this.ash) this.drawRuns(g2);
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.translate(-cx, -cy);
      this.drawLoops(g2, t, false);
      if (!this.layers) this.drawBats(g2, t);
      this.drawDoor(g2, t);
      this.drawLoops(g2, t, true);
      for (const o of level.objects) {
        const kind = KINDS[o.kind];
        if (kind && kind.role === "decor" && kind.plane === "front" && "image" in kind) {
          const [sx, sy, sw, sh] = kind.src;
          g2.drawImage(this.assets.image(kind.image), sx, sy, sw, sh, o.x - kind.anchor[0], o.y - kind.anchor[1], sw, sh);
        }
      }
      g2.setTransform(1, 0, 0, 1, 0, 0);
      if (lightMode.gl && lightMode.bumps && !this.lights.normals && !this.scenery) this.lights.normals = normalMap(this.backdrop);
      const moving = this.movingLights(t);
      const casters = this.casters(t);
      this.lights.draw(g2, cx, cy, level.settings.darkness * (1 - 0.6 * this.dawnLight()), this.restingLights(), moving, t, casters);
      if (this.storm && this.storm.glow > 0.02) this.lightning(g2, casters, cx, cy, this.storm.glow);
      if (this.holes && this.skyView) {
        const k = this.skyView.getContext("2d");
        k.globalCompositeOperation = "source-over";
        const part = this.layers ? "far" : "all";
        const sky = (into, p) => {
          if (level.settings.skyline === "cemetery") paintCemetery(into, cx, this.ground - cy, t, { moon: this.assets.image("cemetery/bg-moon"), mountains: this.assets.image("cemetery/bg-mountains"), graveyard: this.assets.image("cemetery/bg-graveyard") }, this.dawnLight(), p);
          else paintSky(into, cx, level.height - VIEW_H - cy, t, level.settings.snow, p);
        };
        sky(k, part);
        if (this.layers) for (const [into, p] of [[this.layers.skyMiddle, "middle"], [this.layers.skyNear, "near"]]) {
          const m = into.getContext("2d");
          m.setTransform(1, 0, 0, 1, 0, 0);
          m.globalCompositeOperation = "source-over";
          m.clearRect(0, 0, VIEW_W, VIEW_H);
          sky(m, p);
        }
        const storm = this.storm;
        if (storm && storm.flash > 0) {
          k.globalCompositeOperation = "lighter";
          k.fillStyle = `rgba(160,175,240,${0.85 * storm.flash})`;
          k.fillRect(0, 0, VIEW_W, VIEW_H);
        }
        if (level.settings.omen) {
          k.globalCompositeOperation = "source-over";
          this.drawOmen(k, t, cx);
        }
        if (storm?.bolt) drawBolt(k, storm.bolt, Math.min(1, 0.35 + storm.flash));
        if (this.layers) {
          const s = this.layers.sky.getContext("2d");
          s.globalCompositeOperation = "copy";
          s.drawImage(this.skyView, 0, 0);
          s.globalCompositeOperation = "source-over";
        }
        k.globalCompositeOperation = "destination-in";
        k.drawImage(this.holes, -cx, -cy);
        k.globalCompositeOperation = "destination-out";
        k.translate(-cx, -cy);
        this.drawBats(k, t);
        k.setTransform(1, 0, 0, 1, 0, 0);
        g2.drawImage(this.skyView, 0, 0);
      }
      if (this.layers) {
        this.lift(g2, this.layers.room);
        const k = this.layers.air.getContext("2d");
        k.setTransform(1, 0, 0, 1, 0, 0);
        k.clearRect(0, 0, VIEW_W, VIEW_H);
        k.translate(-cx, -cy);
        k.filter = "brightness(0.55)";
        this.drawBats(k, t);
        k.filter = "none";
        k.setTransform(1, 0, 0, 1, 0, 0);
      }
      const shine = this.layers ? this.layers.shine.getContext("2d") : null;
      if (shine) {
        shine.setTransform(1, 0, 0, 1, 0, 0);
        shine.globalCompositeOperation = "source-over";
        shine.clearRect(0, 0, VIEW_W, VIEW_H);
      }
      const pen = shine ? lightApart(g2, shine) : g2;
      pen.translate(-cx, -cy);
      this.drawBells(pen);
      this.drawEmbers(pen, t);
      this.drawCandles(pen, t);
      this.drawBraziers(pen, t);
      if (!this.scenery) {
        if (w.boss) {
          this.drawDemon(pen, w.boss, t);
          this.drawWaves(pen, w.boss, t);
        }
        for (const f of w.foes) if (f.kind === "skeleton") this.drawSkeleton(pen, f, t);
        for (const f of w.foes) if (f.kind === "hound") this.drawHound(pen, f, t);
        for (const f of w.foes) if (f.kind === "ghost") this.drawGhost(pen, f, t);
        for (const f of w.foes) if (f.kind === "skull") this.drawSkull(pen, f, t);
        for (const f of w.foes) if (f.kind === "reaper") this.drawReaper(pen, f, t);
        for (const f of w.foes) if (f.kind === "beast") this.drawBeast(pen, f, t);
        this.drawScythe(pen, t);
        for (const f of w.foes) if (f.kind === "crow") this.drawCrow(pen, f, t);
        this.drawFlocks(pen, t);
        for (const f of w.foes) if (f.kind === "ghoul") this.drawGhoul(pen, f, t);
        for (const f of w.foes) if (f.kind === "drowned") this.drawDrowned(pen, f, t);
        for (const f of w.foes) if (f.kind === "shade") this.drawMonk(pen, f, t);
        this.drawMonk(pen, w.hero, t);
        for (const f of w.foes) if (f.kind === "hand") this.drawHand(pen, f, t);
        if (w.beast) this.drawBeastFire(pen, t);
      }
      for (const fx of this.effects) this.drawEffect(pen, fx);
      this.drawRings(pen);
      for (const q of this.particles) {
        pen.fillStyle = q.color;
        pen.fillRect(Math.round(q.x), Math.round(q.y), 2, 2);
      }
      const hero2 = w.hero;
      if (!this.ash) for (const d of this.blood.drops) {
        if (hidesHero(hero2, d.x, d.y)) continue;
        pen.fillStyle = BLOOD_COLORS[d.shade];
        pen.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
        if (Math.abs(d.vx) + Math.abs(d.vy) > 220) {
          pen.fillStyle = BLOOD_COLORS[Math.max(0, d.shade - 1)];
          pen.fillRect(Math.round(d.x - d.vx * 0.012), Math.round(d.y - d.vy * 0.012), 1, 1);
          pen.fillRect(Math.round(d.x - d.vx * 0.022), Math.round(d.y - d.vy * 0.022), 1, 1);
        }
      }
      if (!this.ash) this.drawPools(pen, t, cx);
      pen.setTransform(1, 0, 0, 1, 0, 0);
      if (this.layers) this.lift(g2, this.layers.bodies);
      const lit = this.layers ? this.layers.glow.getContext("2d") : g2;
      if (this.layers) {
        lit.setTransform(1, 0, 0, 1, 0, 0);
        lit.globalCompositeOperation = "source-over";
        lit.fillStyle = "#000";
        lit.fillRect(0, 0, VIEW_W, VIEW_H);
      }
      if (detail.level > BARE) this.lights.haze(lit);
      pen.translate(-cx, -cy);
      if (!this.filming) this.drawRival(g2);
      this.drawAir(pen, t);
      pen.setTransform(1, 0, 0, 1, 0, 0);
      if (w.fall) this.drawFall(g2, w.fall, cx, cy, t);
      if ((level.settings.rain || level.settings.snow) && this.layers) {
        for (const [into, part] of [[this.layers.rainFar, 1], [this.layers.rainNear, 2]]) {
          const k = into.getContext("2d");
          k.setTransform(1, 0, 0, 1, 0, 0);
          k.clearRect(0, 0, VIEW_W, VIEW_H);
          if (level.settings.rain) this.drawRain(k, cx, cy, t, part);
          if (level.settings.snow && part === 2) paintSnow(k, cx, cy, t);
        }
      } else if (level.settings.rain) this.drawRain(g2, cx, cy, t);
      if (level.settings.water > 0 && this.layers) {
        const w2 = this.layers.water.getContext("2d");
        w2.setTransform(1, 0, 0, 1, 0, 0);
        w2.clearRect(0, 0, VIEW_W, VIEW_H);
        this.drawWater(w2, cx, cy, t, this.composeWhole());
      } else if (level.settings.water > 0) this.drawWater(g2, cx, cy, t);
      if (level.settings.snow && !this.layers) paintSnow(g2, cx, cy, t);
      if (this.storm && this.storm.glow > 0) {
        lit.save();
        lit.globalCompositeOperation = "lighter";
        lit.fillStyle = `rgba(120,130,205,${LIGHTNING.everywhere * this.storm.glow})`;
        lit.fillRect(0, 0, VIEW_W, VIEW_H);
        lit.restore();
      }
      if (detail.level >= FULL) {
        if (this.layers) this.grade.glow(lit, this.composeWhole());
        else this.grade.glow(g2);
      }
      if (!this.layers) this.closeIn(g2, cx, cy);
      this.grade.vignette(g2);
      if (!this.ash) this.drawLens(g2);
      if (this.collisions) this.drawCollisions(g2, cx, cy);
      if (!this.scenery) this.hud.draw(g2, t, paused, this.won, this.pauseAt, this.demo, this.hint);
    }
    // The picture drawn so far taken off as a layer of the relief, and the canvas left clear for the next.
    lift(g2, into) {
      const k = into.getContext("2d");
      k.globalCompositeOperation = "copy";
      k.drawImage(g2.canvas, 0, 0);
      k.globalCompositeOperation = "source-over";
      g2.save();
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.clearRect(0, 0, VIEW_W, VIEW_H);
      g2.restore();
    }
    /**
     * The whole level lit, as the game lights it, for the model seen when one comes in: the room drawn a screen at a
     * time, the camera set over each in turn, into a picture as big as the level. The bodies are left out.
     */
    paintLitRoom(layers) {
      const painting = this.lightRoom(layers);
      while (!painting.step()) {
      }
      return painting.room;
    }
    /** The same, a screen at each step: `step` paints the next and says whether the whole level is done. */
    lightRoom(layers) {
      const level = this.world.level, room = Object.assign(document.createElement("canvas"), { width: level.width, height: level.height });
      const k = room.getContext("2d"), scratch = Object.assign(document.createElement("canvas"), { width: VIEW_W, height: VIEW_H }).getContext("2d");
      const at = (size, view) => {
        const max = Math.max(0, size - view), xs = [];
        for (let v = 0; v < max; v += view) xs.push(v);
        xs.push(max);
        return xs;
      };
      const screens = at(level.height, VIEW_H).flatMap((y) => at(level.width, VIEW_W).map((x) => [x, y]));
      let next = 0;
      return {
        room,
        step: () => {
          if (next >= screens.length) return true;
          const [x, y] = screens[next++];
          const was = { x: this.camera.x, y: this.camera.y, layers: this.layers, hint: this.hint };
          this.layers = layers;
          this.hint = null;
          this.camera.x = x;
          this.camera.y = y;
          this.draw(scratch, 0, false);
          k.drawImage(layers.room, x, y);
          this.camera.x = was.x;
          this.camera.y = was.y;
          this.layers = was.layers;
          this.hint = was.hint;
          return next >= screens.length;
        }
      };
    }
    /** Where the camera stood for the last frame drawn (its shake included). */
    get drawnAt() {
      return this.seenFrom;
    }
    seenFrom = [0, 0];
    // Closes in on a finishing blow: the picture drawn so far is enlarged round the place of the blow.
    closeIn(g2, cx, cy) {
      const z = this.punch;
      if (!z) return;
      const k = z.t < ZOOM_IN ? z.t / ZOOM_IN : z.t < ZOOM_HOLD ? 1 : 1 - (z.t - ZOOM_HOLD) / (ZOOM_OUT - ZOOM_HOLD);
      const zoom = 1 + (ZOOM - 1) * k * (2 - k);
      const sw = VIEW_W / zoom, sh = VIEW_H / zoom;
      const sx = Math.max(0, Math.min(VIEW_W - sw, z.x - cx - sw / 2)), sy = Math.max(0, Math.min(VIEW_H - sh, z.y - cy - sh / 2));
      g2.drawImage(g2.canvas, sx, sy, sw, sh, 0, 0, VIEW_W, VIEW_H);
    }
    // ---- lights that are not part of the level file ---------------------------------------------------
    restingLights() {
      const w = this.world, out = [];
      for (const m of w.embers) if (!m.taken) out.push({ x: m.x, y: m.y, radius: 54, strength: 0.75, flicker: 0, color: [255, 150, 70] });
      for (const c of w.candles) if (c.lit) out.push({ x: c.x, y: c.y - 14, radius: 46, strength: 0.7, flicker: 0, color: [255, 200, 120] });
      for (const b of w.braziers) out.push(b.lit ? { x: b.x, y: b.y - 36, radius: 190, strength: 1.1, flicker: 1, color: [255, 138, 80] } : { x: b.x, y: b.y - 30, radius: 26, strength: 0.4, flicker: 0, color: [255, 80, 40] });
      if (w.door && w.doorOpen) out.push({ x: w.door.x + 16, y: w.door.y + 36, radius: 140, strength: 1, flicker: 0, color: [255, 215, 140] });
      const flash = this.storm?.glow ?? 0;
      if (flash > 0.02) for (const o of this.openings) out.push({ x: o.x, y: o.y, radius: LIGHTNING.radius, strength: LIGHTNING.strength * flash, flicker: 0, color: LIGHTNING.color, cool: true });
      return out;
    }
    movingLights(t) {
      const w = this.world, p = w.hero;
      const out = [];
      this.own.clear();
      if (this.scenery) return out;
      const carry = (a, l) => {
        this.own.set(a, l);
        out.push(l);
      };
      if (p.charge > 0) carry(p, { x: p.x + 7, y: p.y + 18, radius: 170, strength: 1, flicker: 0, color: [255, 160, 70] });
      else carry(p, { x: p.x + 7, y: p.y + 18, radius: HERO_LIGHT.radius, strength: HERO_LIGHT.strength, flicker: 0, color: [200, 205, 255], cool: true });
      for (const f of w.foes) {
        if (f.kind === "shade" && f.ko <= 0) carry(f, { x: f.x + 7, y: f.y + 18, radius: 78, strength: 0.7, flicker: 0, color: [90, 255, 150] });
        if (f.kind === "ghoul" && f.dead <= 0) carry(f, { x: f.x + 7, y: f.y + 8, radius: 104, strength: 0.95, flicker: 0, color: [255, 140, 60] });
      }
      const beast = w.beast;
      if (beast && beast.mode !== "gone") {
        const burning = beast.mode === "pillars" || beast.mode === "burn" || beast.mode === "dying";
        carry(beast, { x: beast.x + beast.w / 2, y: beast.y + 20, radius: burning ? 190 : 120, strength: burning ? 1.3 : 0.85, flicker: 0.6, color: [255, 120, 50] });
        for (const b of w.beastFire.balls) out.push({ x: b.x, y: b.y, radius: 64, strength: 0.95, flicker: 0.4, color: [255, 140, 60] });
        for (const p2 of w.beastFire.pillars) {
          if (p2.t < BEAST.pillar.warn) out.push({ x: p2.x, y: p2.y - 6, radius: 56, strength: 0.25 + 0.6 * p2.t / BEAST.pillar.warn, flicker: 0.8, color: [255, 110, 40] });
          else out.push({ x: p2.x, y: p2.y - 70, radius: 170, strength: 1.4, flicker: 0.5, color: [255, 130, 50] });
        }
      }
      const d = w.boss;
      if (d && d.phase !== "gone" && d.phase !== "rise" && d.phase !== "mark") {
        const b = d.body, head = this.demonHead(d, t);
        const fierce = d.phase === "windup" ? 0.5 + d.t / DEMON.breath.windup : d.phase === "breath" ? 1.4 : d.phase === "dying" ? 1.6 * (1 - d.t / DEMON.dying) : 0.8;
        carry(b, { x: head[0], y: head[1], radius: 130, strength: fierce, flicker: 0, color: DEMON_GLOW });
        if (d.phase === "breath") out.push({ x: b.x + b.w / 2 + b.facing * 80, y: d.floor - 26, radius: 200, strength: 1.3, flicker: 0, color: DEMON_GLOW });
      }
      if (d) for (const v of d.waves) out.push({ x: v.x, y: v.y - 10, radius: 80, strength: 0.9, flicker: 0, color: DEMON_GLOW });
      for (const f of w.foes) {
        if (f.kind === "skull" && f.mode !== "out") carry(f, { x: f.x + f.w / 2, y: f.y + f.h / 2, radius: 90, strength: f.mode === "flare" || f.mode === "dash" ? 1.3 : 0.8, flicker: 0, color: [255, 140, 60] });
        if (f.kind === "hound" && f.dead <= 0) carry(f, { x: f.x + f.w / 2, y: f.y + 6, radius: 64, strength: 0.7, flicker: 0, color: [255, 90, 40] });
        if (f.kind === "ghost" && f.mode !== "away") carry(f, { x: f.x + f.w / 2, y: f.y + 10, radius: 70, strength: f.mode === "shriek" ? 1.2 : 0.5, flicker: 0, color: DEMON_GLOW });
      }
      for (const fx of this.effects) if (fx.t < 0.35) out.push({ x: fx.x, y: fx.y - 26, radius: 130, strength: 1 - fx.t / 0.35, flicker: 0, color: [255, 236, 200] });
      return out;
    }
    // The bodies that throw a shadow on the wall: each gives its outline, in black.
    casters(t) {
      const w = this.world, out = [];
      if (this.scenery) return out;
      const monk = (a) => {
        if (a.ko > 0) return;
        const cx = a.x + a.w / 2, feet = a.y + a.h, key = "shadow/" + this.monkFrame(a, t);
        out.push({ x: cx, y: a.y + a.h / 2, feet, own: this.own.get(a) ?? null, draw: (k) => this.sprite(k, key, cx, feet, MONK_ANCHOR, a.facing < 0) });
      };
      monk(w.hero);
      if (w.boss && w.boss.phase !== "gone" && w.boss.phase !== "rise" && w.boss.phase !== "mark") {
        const d = w.boss, b = d.body, [key, s, x, y, mirror] = this.demonPicture(d, t);
        out.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, feet: b.y + b.h, own: this.own.get(b) ?? null, draw: (k) => this.sprite(k, "shadow-" + key, x, y, s.footX, mirror) });
      }
      for (const f of w.foes) {
        if (f.kind === "demon") continue;
        if (f.kind === "skeleton") {
          if (f.dead > 0) continue;
          const cx = f.x + f.w / 2, feet = f.y + f.h, key = "shadow-" + this.skeletonFrame(f);
          out.push({ x: cx, y: f.y + f.h / 2, feet, own: null, draw: (k) => this.sprite(k, key, cx, feet, SKELETON_ANCHOR, f.facing > 0) });
        } else if (f.kind === "shade") monk(f);
        else if (f.dead <= 0) {
          const cx = f.x + f.w / 2, feet = f.y + f.h, key = "shadow-ghoul/" + (1 + Math.floor(f.animT * 12) % 8);
          out.push({ x: cx, y: f.y + f.h / 2, feet, own: this.own.get(f) ?? null, draw: (k) => this.sprite(k, key, cx, feet, GHOUL_ANCHOR, f.facing > 0) });
        }
      }
      return out;
    }
    // ---- pieces of the picture ------------------------------------------------------------------------
    // One frame of a sheet with its pivot on (x, y).
    sheetFrame(g2, name2, index, x, y, flip) {
      const s = SHEETS[name2], sx = index % s.cols * s.w, sy = Math.floor(index / s.cols) * s.h, pic = this.assets.sheet(name2);
      x = Math.round(x);
      y = Math.round(y);
      if (!flip) {
        g2.drawImage(pic, sx, sy, s.w, s.h, x - s.px, y - s.py, s.w, s.h);
        return;
      }
      g2.save();
      g2.translate(x, 0);
      g2.scale(-1, 1);
      g2.drawImage(pic, sx, sy, s.w, s.h, -s.px, y - s.py, s.w, s.h);
      g2.restore();
    }
    // A flash of lightning laid on the wall: everywhere at once, but each body cuts its shadow in
    // it, standing on its feet and leaning away from the opening the flash comes in by.
    lightning(g2, casters, cx, cy, flash) {
      this.flashSheet ??= Object.assign(document.createElement("canvas"), { width: VIEW_W, height: VIEW_H });
      const k = this.flashSheet.getContext("2d"), [r, gg, b] = LIGHTNING.color;
      k.setTransform(1, 0, 0, 1, 0, 0);
      k.globalCompositeOperation = "source-over";
      k.globalAlpha = 1;
      k.fillStyle = `rgba(${r},${gg},${b},${(LIGHTNING.wall * flash).toFixed(3)})`;
      k.clearRect(0, 0, VIEW_W, VIEW_H);
      k.fillRect(0, 0, VIEW_W, VIEW_H);
      k.globalCompositeOperation = "destination-out";
      k.translate(-cx, -cy);
      for (const c of casters) {
        const o = flashSource(this.openings, c.x, c.y);
        if (!o) continue;
        const away = c.x >= o.x ? 1 : -1;
        k.save();
        k.translate(c.x, c.feet);
        k.transform(1, 0, -LIGHTNING.lean * away, LIGHTNING.rise, 0, 0);
        k.translate(-c.x, -c.feet);
        k.globalAlpha = LIGHTNING.dark;
        c.draw(k);
        k.restore();
      }
      g2.save();
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.globalCompositeOperation = "lighter";
      g2.filter = detail.level >= FULL ? "blur(1px)" : "none";
      g2.drawImage(this.flashSheet, 0, 0);
      g2.restore();
    }
    // ---- the bell chamber ---------------------------------------------------------------------------
    // The great bell: bronze, hung from a beam by its crown, swinging after it has tolled.
    drawBells(g2) {
      const angle = this.swing.amp * Math.sin(this.swing.t * 3.4);
      for (const b of this.bells) {
        g2.fillStyle = "#2a1a14";
        g2.fillRect(b.x - 34, b.y - 6, 68, 8);
        g2.fillStyle = "#4a3020";
        g2.fillRect(b.x - 34, b.y - 6, 68, 2);
        g2.save();
        g2.translate(b.x, b.y + 2);
        g2.rotate(angle);
        const bronze = g2.createLinearGradient(-30, 0, 30, 0);
        bronze.addColorStop(0, "#2a1c0c");
        bronze.addColorStop(0.3, "#7d5a28");
        bronze.addColorStop(0.45, "#a88446");
        bronze.addColorStop(0.7, "#4e3517");
        bronze.addColorStop(1, "#1e1408");
        g2.fillStyle = "#5a3f1c";
        g2.fillRect(-6, 0, 12, 7);
        g2.fillStyle = bronze;
        g2.beginPath();
        g2.moveTo(-15, 7);
        g2.quadraticCurveTo(-17, 26, -22, 42);
        g2.quadraticCurveTo(-31, 52, -32, 58);
        g2.lineTo(32, 58);
        g2.quadraticCurveTo(31, 52, 22, 42);
        g2.quadraticCurveTo(17, 26, 15, 7);
        g2.closePath();
        g2.fill();
        g2.fillStyle = "rgba(255,230,170,0.35)";
        g2.fillRect(-28, 50, 56, 2);
        g2.fillStyle = "rgba(0,0,0,0.35)";
        g2.fillRect(-30, 56, 60, 2);
        g2.fillStyle = "#2a1c0c";
        g2.fillRect(-3, 58, 6, 6);
        g2.restore();
      }
    }
    // A toll, seen: a ring that goes out from the bell and fades.
    drawRings(g2) {
      g2.save();
      g2.globalCompositeOperation = "lighter";
      for (const r of this.rings) {
        g2.strokeStyle = `rgba(255,220,160,${(0.35 * (1 - r.t / 1.1)).toFixed(3)})`;
        g2.lineWidth = 2;
        g2.beginPath();
        g2.ellipse(r.x, r.y, 30 + r.t * 260, 12 + r.t * 100, 0, 0, Math.PI * 2);
        g2.stroke();
      }
      g2.restore();
    }
    skeletonFrame(e) {
      if (e.rise > 0) return `skeleton-rise/${e.look}/${1 + Math.min(5, Math.floor((1 - e.rise / SKELETON.rise) * 6))}`;
      return `skeleton/${e.look}/${1 + Math.floor(e.animT * 10) % 8}`;
    }
    drawSkeleton(g2, e, t) {
      if (e.dead > 0 || e.invul > 0 && Math.floor(t * 20) % 2) return;
      const cx = e.x + e.w / 2, feet = e.y + e.h, key = this.skeletonFrame(e);
      if (e.rise <= 0) this.footShadow(g2, cx, feet, 9);
      this.picture(g2, this.litSprite(key, cx, e.y + 20, e.facing > 0, null, SKELETON_ANCHOR), cx, feet, SKELETON_ANCHOR, e.facing > 0);
    }
    // Where the demon floats above its floor: a slow sway, lower when it is spent.
    demonHover(d, t) {
      if (d.phase === "dazed") return 0;
      if (d.phase === "dying") return -14 * (d.t / DEMON.dying);
      return 6 + 3 * Math.sin(t * 2.6);
    }
    // The frame it shows, the strip it comes from, and where it is drawn: [key, strip, x, bottom of the picture, mirrored].
    demonPicture(d, t) {
      const b = d.body;
      let strip = "demon/idle", n = 1 + Math.floor(b.animT * 8) % 6;
      if (d.phase === "windup") {
        strip = "demon/attack";
        n = 1 + Math.min(6, Math.floor(d.t / DEMON.breath.windup * 7));
      } else if (d.phase === "breath") {
        strip = "demon/attack";
        n = 8 + Math.min(3, Math.floor(d.t / DEMON.breath.time * 4));
      } else if (d.phase === "buffet") {
        const { at, time } = DEMON.buffet;
        strip = "demon/attack";
        n = d.t < at ? 1 + Math.floor(d.t / at * 3) : 4 + Math.min(2, Math.floor((d.t - at) / (time - at) * 3));
      } else if (d.phase === "dazed" || d.phase === "dying") n = 4;
      const s = STRIPS[strip], feet = b.y + b.h - this.demonHover(d, t);
      const shake = d.phase === "dazed" ? Math.round(Math.sin(t * 9) * 2) : 0;
      return [`${strip}/${n}`, s, b.x + b.w / 2 + shake, feet + (s.h - s.footY), b.facing > 0];
    }
    // Its waves of fire: a few blue tongues, leaning the way they run, flickering.
    drawWaves(g2, d, t) {
      for (const v of d.waves) {
        this.glow(g2, v.x, v.y - 8, 26, "rgba(110,225,255,0.45)");
        for (let i = -3; i <= 3; i++) {
          const h = DEMON.wave.height * (1 - Math.abs(i) / 4) * (0.7 + 0.3 * Math.sin(t * 30 + i * 2 + v.x * 0.1));
          g2.fillStyle = Math.abs(i) <= 1 ? "#e8fbff" : i % 2 ? "#3cc8ff" : "#8ff0ff";
          g2.fillRect(Math.round(v.x + i * 2 - v.dir * Math.abs(i)), Math.round(v.y - h), 2, Math.round(h));
        }
        if (Math.random() < 0.6) this.particles.push({ x: v.x + (Math.random() - 0.5) * 10, y: v.y - 4, vx: -v.dir * (30 + Math.random() * 60), vy: -40 - Math.random() * 60, life: 0.25 + Math.random() * 0.25, color: ["#8ff0ff", "#3cc8ff", "#e8fbff"][Math.floor(Math.random() * 3)], g: -40 });
      }
    }
    // ---- the creatures ---------------------------------------------------------------------------------
    // A frame of a strip, its foot (footX, footY) on (x, y), mirrored when asked; lit as the place lights it, or not.
    stripFrame(g2, strip, n, x, y, mirror, lit, alpha = 1) {
      const s = STRIPS[strip], key = `${strip}/${1 + n % s.frames}`;
      const pic = lit ? this.litSprite(key, x, y - s.footY / 2, mirror, null, s.footX) : this.assets.image(key);
      if (alpha < 1) g2.globalAlpha = alpha;
      this.picture(g2, pic, x, y + (s.h - 1 - s.footY), s.footX, mirror);
      g2.globalAlpha = 1;
    }
    // The beast of the furnace: its frames by what it does; white for the instant a blow lands; sinking
    // into its fire and rising out of it again; a pillar of fire at its own place while its pillars rise;
    // at its end, burning down into a pillar that dies away.
    drawBeast(g2, e, t) {
      if (e.mode === "gone") return;
      const x = e.x + e.w / 2, feet = e.y + e.h, mirror = e.facing > 0;
      const frame = (strip, n, alpha = 1) => {
        const s = STRIPS[strip];
        if (e.invul > 0) this.sprite(g2, `flash-${strip}/${1 + n % s.frames}`, x, feet + (s.h - 1 - s.footY), s.footX, mirror);
        else this.stripFrame(g2, strip, n, x, feet, mirror, strip !== "beast/burn", alpha);
      };
      const p = (span) => Math.min(0.999, e.modeT / span);
      switch (e.mode) {
        case "breath": {
          const u = p(BEAST.breath);
          frame("beast/breath", u < 0.25 ? 0 : u < 0.5 ? 1 : e.modeT < BEAST.throwAt ? 2 : 3);
          return;
        }
        case "recover":
          if (e.modeT < 0.3) {
            frame("beast/breath", 3);
            return;
          }
          break;
        case "claw":
          frame("beast/breath", e.modeT < BEAST.claw.windup ? 0 : 3);
          return;
        case "flare": {
          const f = BEAST.flare;
          if (e.modeT < f.windup) {
            const u = e.modeT / f.windup;
            this.glow(g2, x, feet - 24, 30 + 40 * u, `rgba(255,120,40,${(0.2 + 0.5 * u).toFixed(2)})`);
            frame("beast/burn", 1 + Math.floor(t * 12) % 2);
            return;
          }
          if (!e.struck || e.modeT < f.windup + 0.05) {
            for (let i = 0; i < 40; i++) {
              const r = Math.random() * Math.PI * 2, v = 140 + Math.random() * 160;
              this.particles.push({ x, y: feet - 26, vx: Math.cos(r) * v, vy: Math.sin(r) * v * 0.6 - 40, life: 0.25 + Math.random() * 0.3, color: FIRE3[Math.floor(Math.random() * FIRE3.length)], g: -60 });
            }
          }
          if (e.modeT < f.windup + 0.25) this.glow(g2, x, feet - 26, f.reach + 20, "rgba(255,150,60,0.6)");
          frame("beast/breath", 3);
          return;
        }
        case "burn":
          frame("beast/burn", Math.floor(p(BEAST.burn) * 4));
          return;
        case "pillars":
          frame("beast/burn", 4 + Math.floor(t * 14) % 2);
          return;
        case "reform":
          frame("beast/burn", 3 - Math.floor(p(BEAST.reform) * 4));
          return;
        case "dying": {
          const u = p(BEAST.dying);
          if (Math.random() < 0.7) this.particles.push({ x: x + (Math.random() - 0.5) * 40, y: feet - Math.random() * 60, vx: (Math.random() - 0.5) * 60, vy: -60 - Math.random() * 120, life: 0.4 + Math.random() * 0.6, color: FIRE3[Math.floor(Math.random() * FIRE3.length)], g: -60 });
          if (u < 0.5) frame("beast/burn", Math.floor(u * 8));
          else frame("beast/burn", 4 + Math.floor(t * 14) % 2, 1 - (u - 0.5) * 2);
          return;
        }
      }
      frame("beast/idle", Math.floor(t * 8));
    }
    // The fire of the beast: its balls, burning as they fly; a glow on the stone where a pillar is about
    // to rise, brighter and throwing sparks as the moment comes; the pillar, dying down at its end.
    drawBeastFire(g2, t) {
      const fire = this.world.beastFire, pl = BEAST.pillar;
      for (const b of fire.balls) {
        this.glow(g2, b.x, b.y, 22, "rgba(255,140,50,0.5)");
        this.stripFrame(g2, "beast/ball", Math.floor(t * 12), b.x, b.y, b.vx > 0, false);
        if (Math.random() < 0.5) this.particles.push({ x: b.x - Math.sign(b.vx) * 8, y: b.y + (Math.random() - 0.5) * 6, vx: -b.vx * 0.15, vy: -20 - Math.random() * 30, life: 0.2 + Math.random() * 0.2, color: FIRE3[1 + Math.floor(Math.random() * 2)], g: -40 });
      }
      for (const p of fire.pillars) {
        if (p.t < pl.warn) {
          const u = p.t / pl.warn, pulse = 0.5 + 0.5 * Math.sin(t * 30);
          this.glow(g2, p.x, p.y - 4, 18 + 14 * u, `rgba(255,${Math.round(90 + 60 * pulse)},40,${(0.25 + 0.5 * u).toFixed(2)})`);
          g2.fillStyle = u > 0.6 && Math.floor(t * 16) % 2 ? "#ffe27a" : "#ff6a2a";
          g2.fillRect(Math.round(p.x - 10 - 4 * u), p.y - 2, Math.round(20 + 8 * u), 2);
          if (Math.random() < 0.25 + u * 0.6) this.particles.push({ x: p.x + (Math.random() - 0.5) * 22, y: p.y - 2, vx: (Math.random() - 0.5) * 20, vy: -40 - Math.random() * 90 * u, life: 0.2 + Math.random() * 0.3, color: FIRE3[Math.floor(Math.random() * FIRE3.length)], g: -30 });
          continue;
        }
        const left = pl.warn + pl.rise - p.t;
        this.stripFrame(g2, "beast/burn", 4 + Math.floor(t * 14) % 2, p.x, p.y, Math.floor(p.t * 7) % 2 === 0, false, Math.min(1, left / 0.2));
      }
    }
    // The fire skull: its fire, flaring before it flies; out, the bare skull, rolling to rest.
    drawSkull(g2, e, t) {
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      if (e.mode === "out") {
        const lying = e.onGround ? 0 : Math.floor(e.modeT * 12);
        this.stripFrame(g2, "skull/bare", lying, cx, e.y + e.h, e.facing > 0, true);
        if (e.modeT > SKULL.out - 1 && Math.floor(t * 12) % 2) this.glow(g2, cx, cy, 12, "rgba(255,140,50,0.5)");
        return;
      }
      const flaring = e.mode === "flare", shake = flaring ? Math.round(Math.sin(t * 60) * 2) : 0;
      this.glow(g2, cx, cy, flaring ? 40 : 26, flaring ? "rgba(255,200,90,0.55)" : "rgba(255,120,40,0.35)");
      if (e.invul > 0 && Math.floor(t * 20) % 2) return;
      this.stripFrame(g2, "skull/fire", Math.floor(e.animT * (flaring || e.mode === "dash" ? 20 : 10)), cx + shake, cy, e.facing > 0, false);
    }
    // The hell hound: sitting, running, leaping; lit as the place lights it.
    drawHound(g2, e, t) {
      if (e.dead > 0 || e.invul > 0 && Math.floor(t * 20) % 2) return;
      const cx = e.x + e.w / 2, feet = e.y + e.h, mirror = e.facing > 0;
      if (e.onGround) this.footShadow(g2, cx, feet, 12);
      this.glow(g2, cx, e.y + 8, 34, "rgba(255,80,30,0.3)");
      if (e.mode === "leap" || !e.onGround) {
        const n = Math.min(5, 1 + Math.floor(e.modeT * 9)), lifted = [47, 47, 43, 32, 43, 47][n];
        this.stripFrame(g2, "hound/jump", n, cx, feet - (47 - lifted), mirror, true);
      } else if (e.mode === "run" && Math.abs(e.vx) > 20) this.stripFrame(g2, "hound/run", Math.floor(e.animT * 14), cx, feet, mirror, true);
      else this.stripFrame(g2, "hound/idle", Math.floor(t * 7), cx, feet, mirror, true);
    }
    // The ghost: out of nothing, floating, its arms up to shriek, gone again in a swirl.
    drawGhost(g2, e, t) {
      if (e.mode === "away") return;
      const cx = e.x + e.w / 2, feet = e.y + e.h + Math.round(Math.sin(t * 2.4) * 2), mirror = e.facing > 0;
      if (e.mode === "appear") this.stripFrame(g2, "ghost/appear", Math.min(5, Math.floor(e.modeT / GHOST.appear * 6)), cx, feet, mirror, false, 0.9);
      else if (e.mode === "idle") this.stripFrame(g2, "ghost/idle", Math.floor(t * 8), cx, feet, mirror, false, 0.9);
      else if (e.mode === "shriek") {
        this.stripFrame(g2, "ghost/shriek", Math.min(3, Math.floor(e.modeT / GHOST.windup * 3)), cx, feet, mirror, false, 0.9);
        if (e.modeT >= GHOST.windup) {
          const k = (e.modeT - GHOST.windup) / GHOST.scream;
          g2.save();
          g2.globalCompositeOperation = "lighter";
          g2.strokeStyle = `rgba(140,235,255,${(0.6 * (1 - k)).toFixed(3)})`;
          g2.lineWidth = 2;
          g2.beginPath();
          g2.ellipse(cx, e.y + 14, 10 + k * GHOST.reach, 6 + k * 30, 0, 0, Math.PI * 2);
          g2.stroke();
          g2.restore();
        }
      } else if (e.mode === "vanish") this.stripFrame(g2, "ghost/vanish", Math.min(6, Math.floor(e.modeT / GHOST.vanish * 7)), cx, feet, mirror, false, 0.9);
    }
    // A crow, drawn pixel by pixel: on its perch, its head turning now and then; flying, its wings beating;
    // fallen, on its side.
    drawCrow(g2, e, t) {
      if (e.mode === "gone") return;
      const cx = e.x + e.w / 2, feet = e.y + e.h;
      if (e.mode === "fallen") this.crowShape(g2, cx, feet, e.facing, "fallen", false);
      else if (e.mode === "perch") this.crowShape(g2, cx, feet, e.facing, "perch", false, Math.sin(t * 1.3 + e.spawnX) > 0.8 ? -1 : 1);
      else this.crowShape(g2, cx, feet + (e.mode === "dive" ? -1 : 0), e.facing, "fly", Math.floor(e.animT * 14) % 2 === 0);
    }
    // The view of what collides (H): stone in red, what one jumps up through and stands on in yellow,
    // ladders in green, what hurts in magenta, the line of the hills in cyan, the door in blue; the
    // bodies, the hero's in white and the others' in orange (dashed when they cannot be struck now), and
    // the reach of his blow while it can strike. A legend at the foot of the picture.
    drawCollisions(g2, cx, cy) {
      const w = this.world, grid = w.grid;
      g2.save();
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.translate(-Math.round(cx), -Math.round(cy));
      const c0 = Math.max(0, Math.floor(cx / TILE)), c1 = Math.min(grid.cols - 1, Math.floor((cx + VIEW_W) / TILE));
      const r0 = Math.max(0, Math.floor(cy / TILE)), r1 = Math.min(grid.rows - 1, Math.floor((cy + VIEW_H) / TILE));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const x2 = c * TILE, y = r * TILE;
        if (grid.solidAt(c, r)) {
          g2.fillStyle = "rgba(255,40,50,0.28)";
          g2.fillRect(x2, y, TILE, TILE);
          g2.strokeStyle = "rgba(255,70,80,0.7)";
          g2.strokeRect(x2 + 0.5, y + 0.5, TILE - 1, TILE - 1);
        } else if (grid.platformAt(c, r)) {
          g2.fillStyle = "rgba(255,220,40,0.25)";
          g2.fillRect(x2, y, TILE, TILE);
          g2.fillStyle = "rgba(255,230,60,0.95)";
          g2.fillRect(x2, y, TILE, 2);
          for (let k = 2; k < TILE; k += 4) g2.fillRect(x2 + k, y + 4, 1, 3);
        } else if (grid.ladderAt(c, r)) {
          g2.fillStyle = "rgba(60,255,110,0.3)";
          g2.fillRect(x2, y, TILE, TILE);
          if (grid.ladderTopAt(c, r)) {
            g2.fillStyle = "rgba(80,255,130,0.9)";
            g2.fillRect(x2, y, TILE, 2);
          }
        }
      }
      for (const z of w.hazards) {
        g2.fillStyle = "rgba(255,40,220,0.35)";
        g2.fillRect(z.x, z.y, z.w, z.h);
        g2.strokeStyle = "rgba(255,80,230,0.9)";
        g2.beginPath();
        for (let x2 = z.x; x2 < z.x + z.w; x2 += 6) {
          g2.moveTo(x2 + 0.5, z.y + z.h);
          g2.lineTo(x2 + 3.5, z.y);
        }
        g2.stroke();
        g2.strokeRect(z.x + 0.5, z.y + 0.5, z.w - 1, z.h - 1);
      }
      if (grid.terrain) {
        g2.strokeStyle = "rgba(60,240,255,0.95)";
        g2.lineWidth = 1;
        g2.beginPath();
        let drawing = false;
        for (let x2 = Math.floor(cx); x2 < cx + VIEW_W; x2++) {
          const y = grid.groundAt(x2);
          if (y === null) {
            drawing = false;
            continue;
          }
          if (drawing) g2.lineTo(x2 + 0.5, y + 0.5);
          else {
            g2.moveTo(x2 + 0.5, y + 0.5);
            drawing = true;
          }
        }
        g2.stroke();
      }
      if (w.door) {
        g2.strokeStyle = w.doorOpen ? "rgba(80,170,255,1)" : "rgba(80,120,200,0.8)";
        g2.strokeRect(w.door.x + 0.5, w.door.y + 0.5, w.door.w - 1, w.door.h - 1);
      }
      const box = (a, color, dashed) => {
        g2.strokeStyle = color;
        g2.setLineDash(dashed ? [2, 2] : []);
        g2.strokeRect(Math.round(a.x) + 0.5, Math.round(a.y) + 0.5, Math.round(a.w) - 1, Math.round(a.h) - 1);
      };
      for (const f of w.foes) if (f.dead <= 0 || f.kind === "crow" && f.mode === "fallen") box(f, "rgba(255,160,40,0.95)", !(f.ko <= 0 && f.dead <= 0 && f.invul <= 0) || f.mode === "buried" || f.mode === "stone" || f.mode === "perch");
      box(w.hero, "rgba(255,255,255,0.95)", w.hero.invul > 0);
      g2.setLineDash([]);
      const blow = w.blowBox();
      if (blow) {
        g2.fillStyle = "rgba(255,255,120,0.35)";
        g2.fillRect(blow.x, blow.y, blow.w, blow.h);
        box(blow, "rgba(255,255,120,1)", false);
      }
      if (w.scythe) box({ x: w.scythe.x - 10, y: w.scythe.y - 10, w: 20, h: 20 }, "rgba(255,40,220,0.95)", false);
      g2.restore();
      const items = [["SOLID", "#ff4650"], ["PLATFORM", "#ffe63c"], ["LADDER", "#50ff82"], ["HURTS", "#ff50e6"], ["HILL", "#3cf0ff"], ["HERO", "#ffffff"], ["FOE", "#ffa028"], ["BLOW", "#ffff78"]];
      const top = 46;
      g2.fillStyle = "rgba(5,5,15,0.7)";
      g2.fillRect(4, top, VIEW_W - 8, 18);
      let x = 10;
      for (const [name2, color] of items) {
        g2.fillStyle = color;
        g2.fillRect(x, top + 5, 8, 8);
        text(g2, name2, x + 11, top + 4, color, 1);
        x += 14 + textWidth(name2, 1) + 10;
      }
    }
    // The reaper of stone: grey and still as a statue; coming out of the stone, the colour coming into it
    // as it shakes; awake, its eyes lit red, a cold breath about it; raising its blade, then a crescent of
    // light where it sweeps; stunned, white an instant; falling to dust, fading as the stone flies.
    drawReaper(g2, e, t) {
      if (e.dead > 0) return;
      const statue = this.assets.image("cemetery/statue"), stone = this.assets.image("reaper/stone");
      const cx = Math.round(e.x + e.w / 2), feet = Math.round(e.y + e.h), mirror = e.facing < 0;
      const shake = e.mode === "waking" ? Math.floor(t * 30) % 2 ? 1 : -1 : 0;
      const wake = e.mode === "stone" ? 0 : e.mode === "waking" ? Math.min(1, e.modeT / REAPER.waking) : 1;
      g2.save();
      if (e.mode === "dust") g2.globalAlpha = Math.max(0, 1 - e.modeT / REAPER.dust);
      if (wake > 0 && e.mode !== "dust") {
        const aura = g2.createRadialGradient(cx, feet - 38, 6, cx, feet - 38, 48);
        aura.addColorStop(0, `rgba(120,40,160,${(0.35 * wake).toFixed(3)})`);
        aura.addColorStop(1, "rgba(120,40,160,0)");
        g2.fillStyle = aura;
        g2.fillRect(cx - 48, feet - 86, 96, 96);
      }
      const tilt = e.mode === "windup" ? -0.12 * Math.min(1, e.modeT / REAPER.windup) : e.mode === "sweep" ? 0.16 : 0;
      g2.translate(cx + shake, feet);
      g2.rotate(tilt);
      if (mirror) g2.scale(-1, 1);
      g2.drawImage(stone, -31, -75);
      if (wake > 0) {
        g2.globalAlpha *= wake;
        g2.drawImage(e.mode === "stunned" && e.modeT < 0.08 ? this.assets.image("reaper/flash") : statue, -31, -75);
      }
      g2.restore();
      if (wake > 0.5 && e.mode !== "dust") {
        const ex = cx + (mirror ? 1 : -1) * 2, ey = feet - 64, pulse = 0.6 + 0.4 * Math.sin(t * 6);
        g2.save();
        g2.globalCompositeOperation = "lighter";
        g2.fillStyle = `rgba(255,40,40,${pulse.toFixed(2)})`;
        g2.fillRect(ex - 3, ey, 2, 1);
        g2.fillRect(ex + 1, ey, 2, 1);
        this.glow(g2, ex, ey, 10, `rgba(255,30,30,${(0.35 * pulse).toFixed(2)})`);
        g2.restore();
      }
      if (e.mode === "sweep") {
        const k = Math.min(1, e.modeT / REAPER.sweep), f = e.facing;
        g2.save();
        g2.globalCompositeOperation = "lighter";
        g2.strokeStyle = `rgba(200,235,255,${(0.9 * (1 - k * 0.6)).toFixed(2)})`;
        g2.lineWidth = 3;
        g2.beginPath();
        g2.arc(cx, feet - 34, REAPER.reach - 8, f > 0 ? -1.3 + k * 1.6 - 0.9 : Math.PI + 1.3 - k * 1.6 - 0.9, f > 0 ? -1.3 + k * 1.6 + 0.4 : Math.PI + 1.3 - k * 1.6 + 0.4);
        g2.stroke();
        g2.restore();
      }
    }
    // The reaper's scythe in flight: a crescent of cold light, turning.
    drawScythe(g2, t) {
      const s = this.world.scythe;
      if (!s) return;
      const a = s.t * 14;
      g2.save();
      g2.globalCompositeOperation = "lighter";
      this.glow(g2, s.x, s.y, 22, "rgba(150,200,255,0.35)");
      g2.strokeStyle = "rgba(220,240,255,0.95)";
      g2.lineWidth = 2;
      g2.beginPath();
      g2.arc(s.x, s.y, 10, a, a + 2.4);
      g2.stroke();
      g2.strokeStyle = "rgba(120,170,255,0.6)";
      g2.lineWidth = 1;
      g2.beginPath();
      g2.arc(s.x, s.y, 7, a + 0.3, a + 2.1);
      g2.stroke();
      g2.restore();
      void t;
    }
    // The braziers: a bowl of iron on its foot. Cold, a few coals that still glow; alight, tongues of flame
    // that lean and flicker, and sparks.
    drawBraziers(g2, t) {
      for (const b of this.world.braziers) {
        const x = Math.round(b.x), y = Math.round(b.y);
        g2.fillStyle = "#231f2b";
        g2.fillRect(x - 7, y - 2, 14, 2);
        g2.fillRect(x - 5, y - 4, 2, 2);
        g2.fillRect(x + 3, y - 4, 2, 2);
        g2.fillRect(x - 1, y - 24, 2, 22);
        g2.fillRect(x - 3, y - 14, 6, 2);
        g2.fillRect(x - 8, y - 30, 16, 3);
        g2.fillRect(x - 6, y - 27, 12, 2);
        g2.fillRect(x - 4, y - 25, 8, 1);
        g2.fillStyle = "#4b4558";
        g2.fillRect(x - 8, y - 30, 16, 1);
        g2.fillRect(x - 1, y - 24, 1, 22);
        if (!b.lit) {
          const breath = 0.55 + 0.45 * Math.sin(t * 2.2 + x);
          g2.fillStyle = "#1a171f";
          g2.fillRect(x - 6, y - 32, 12, 2);
          g2.fillStyle = `rgba(255,80,40,${(0.75 * breath).toFixed(3)})`;
          g2.fillRect(x - 3, y - 32, 2, 1);
          g2.fillRect(x + 2, y - 32, 1, 1);
          continue;
        }
        g2.fillStyle = "#ff8a2a";
        g2.fillRect(x - 6, y - 32, 12, 2);
        g2.save();
        g2.globalCompositeOperation = "lighter";
        this.glow(g2, x, y - 38, 30, "rgba(255,150,70,0.5)");
        for (let k = -2; k <= 2; k++) {
          const tall = Math.round(5 + 9 * Math.abs(Math.sin(t * (7 + Math.abs(k) * 2.3) + x * 0.7 + k * 1.9)) * (1 - Math.abs(k) * 0.22));
          const lean = Math.round(Math.sin(t * 3.1 + k + x) * 1.2);
          g2.fillStyle = "#e0401c";
          g2.fillRect(x + k * 3 - 1 + lean, y - 32 - tall, 3, tall);
          g2.fillStyle = "#ffc93c";
          g2.fillRect(x + k * 3 + lean, y - 32 - Math.round(tall * 0.65), 2, Math.round(tall * 0.65));
          if (k === 0) {
            g2.fillStyle = "#fff3c4";
            g2.fillRect(x + lean, y - 32 - Math.round(tall * 0.4), 1, Math.round(tall * 0.4));
          }
        }
        for (let k = 0; k < 4; k++) {
          const u = (t * (0.5 + k * 0.13) + k * 0.31 + x * 0.01) % 1;
          g2.globalAlpha = 1 - u;
          g2.fillStyle = k % 2 ? "#ffc93c" : "#ff8a2a";
          g2.fillRect(Math.round(x + Math.sin(u * 5 + k * 2) * 6), Math.round(y - 40 - u * 34), 1, 1);
        }
        g2.restore();
      }
    }
    // The votive candles: a stub of wax on a little stone, its flame alive while it is lit; out, a wisp.
    drawCandles(g2, t) {
      for (const c of this.world.candles) {
        const x = Math.round(c.x), y = Math.round(c.y);
        g2.fillStyle = "#4a3f5c";
        g2.fillRect(x - 5, y - 3, 10, 3);
        g2.fillStyle = "#6d5f80";
        g2.fillRect(x - 5, y - 3, 10, 1);
        g2.fillStyle = "#e8dcc0";
        g2.fillRect(x - 2, y - 11, 4, 8);
        g2.fillStyle = "#b9a98a";
        g2.fillRect(x + 1, y - 11, 1, 8);
        g2.fillStyle = "#2b2019";
        g2.fillRect(x, y - 12, 1, 1);
        if (!c.lit) {
          if (Math.sin(t * 2 + x) > 0) {
            g2.fillStyle = "rgba(160,150,170,0.5)";
            g2.fillRect(x, y - 15 - Math.floor(t * 6 % 4), 1, 2);
          }
          continue;
        }
        const f = Math.floor(t * 12 + x) % 3;
        g2.save();
        g2.globalCompositeOperation = "lighter";
        this.glow(g2, x, y - 15, 14, "rgba(255,190,90,0.45)");
        g2.fillStyle = "#ffb34a";
        g2.fillRect(x - 1, y - 17 + (f === 1 ? 1 : 0), 3, 4);
        g2.fillStyle = "#fff2b0";
        g2.fillRect(x, y - 16, 1, 2 + (f === 2 ? 1 : 0));
        g2.restore();
      }
    }
    // A hand of the dead, pixel by pixel. Under the ground: a little turned earth, and now and then its
    // fingertips stirring. Holding: the forearm out of the ground, the fingers shut on the ankle, shaking
    // under the blows. Sinking back, then resting. Broken: splinters of bone on the ground.
    drawHand(g2, e, t) {
      const x = Math.round(e.spawnX), y = Math.round(e.spawnY), f = e.facing >= 0 ? 1 : -1;
      const r = (dx, dy, w, h2, color) => {
        g2.fillStyle = color;
        g2.fillRect(f > 0 ? x + dx : x - dx - w, y + dy, w, h2);
      };
      const BONE = "#d8cbb0", SHADE = "#8f8270", DARK = "#2b2019", EARTH = "#3b2a1e";
      if (e.mode === "broken") {
        if (e.modeT > 4) return;
        g2.globalAlpha = Math.min(1, 4 - e.modeT);
        r(-6, -1, 2, 1, BONE);
        r(-1, -1, 3, 1, SHADE);
        r(4, -1, 2, 1, BONE);
        r(1, -2, 1, 1, BONE);
        g2.globalAlpha = 1;
        return;
      }
      r(-5, -1, 10, 1, EARTH);
      r(-3, -2, 6, 1, EARTH);
      let h = 0;
      if (e.mode === "buried") {
        const stir = (t + e.spawnX * 0.013) % 2.6;
        if (stir < 0.45) {
          const k = Math.floor(stir * 12) % 2;
          r(-2, -3 - k, 1, 1 + k, BONE);
          r(0, -3, 1, 1, BONE);
          r(2, -2 - k, 1, 1, SHADE);
        }
        return;
      }
      if (e.mode === "grab") h = Math.min(1, e.modeT / 0.12) * 18;
      else if (e.mode === "sink") h = Math.max(0, 1 - e.modeT / 0.4) * 18;
      if (h < 2) return;
      const shake = e.stun > 0 ? Math.floor(e.animT * 40) % 2 ? 1 : -1 : 0, top = -Math.round(h);
      g2.save();
      g2.translate(shake, 0);
      r(-2, top + 6, 4, -top - 6, DARK);
      r(-1, top + 6, 2, -top - 6, BONE);
      r(0, top + 7, 1, -top - 8, SHADE);
      r(-3, top + 2, 6, 5, DARK);
      r(-2, top + 3, 4, 3, BONE);
      for (const [dx, len] of [[-3, 4], [-1, 5], [1, 5], [3, 4]]) {
        r(dx, top - len + 3, 1, len, BONE);
        r(dx + 1, top - len + 3, 2, 1, BONE);
      }
      r(-5, top + 4, 2, 1, BONE);
      r(-6, top + 3, 1, 1, BONE);
      g2.restore();
    }
    // A crow, pixel by pixel, its feet (or the middle of its body, flying) at (x, y): on its perch, its head
    // turned (`look` -1) now and then; flying, wings up or down; fallen, on its side.
    crowShape(g2, x, y, f, pose, up, look = 1) {
      const cx = Math.round(x), feet = Math.round(y);
      const px = (dx, dy, w, h, color) => {
        g2.fillStyle = color;
        g2.fillRect(f > 0 ? cx + dx : cx - dx - w, feet + dy, w, h);
      };
      const BLACK2 = "#0d0a12", DARK = "#241d33", SHEEN2 = "#3d3560", BEAK = "#6a6070", EYE = "#ff3a2a";
      if (pose === "fallen") {
        px(-5, -3, 10, 3, BLACK2);
        px(-3, -4, 5, 1, DARK);
        px(5, -3, 2, 1, BEAK);
        px(-7, -2, 3, 1, DARK);
        return;
      }
      if (pose === "perch") {
        px(-4, -7, 8, 6, BLACK2);
        px(-3, -7, 5, 1, SHEEN2);
        px(look > 0 ? 2 : -5, -10, 4, 4, BLACK2);
        px(look > 0 ? 6 : -7, -9, 2, 1, BEAK);
        px(look > 0 ? 4 : -4, -9, 1, 1, EYE);
        px(-7, -4, 4, 2, BLACK2);
        px(-1, -1, 1, 1, DARK);
        px(2, -1, 1, 1, DARK);
        return;
      }
      const b = -5;
      px(-5, b, 10, 3, BLACK2);
      px(-4, b, 7, 1, SHEEN2);
      px(4, b - 1, 3, 3, BLACK2);
      px(7, b, 2, 1, BEAK);
      px(5, b, 1, 1, EYE);
      px(-8, b + 1, 3, 2, BLACK2);
      if (up) {
        px(-3, b - 4, 2, 4, BLACK2);
        px(-5, b - 6, 2, 2, DARK);
        px(0, b - 3, 2, 3, BLACK2);
      } else {
        px(-3, b + 3, 2, 3, BLACK2);
        px(-5, b + 5, 2, 2, DARK);
        px(0, b + 3, 2, 3, BLACK2);
      }
    }
    // Its entrance: out of the great opening, small and far, then growing as it comes, wings beating.
    drawEntrance(g2, d, t) {
      const e = DEMON.enter, b = d.body;
      if (d.t < e.flash) return;
      const k = Math.min(1, (d.t - e.flash) / (e.land - e.flash)), ease = k * k;
      const feetX = d.from.x + (b.x + b.w / 2 - d.from.x) * ease, feetY2 = d.from.y + 40 + (d.floor - d.from.y - 40) * ease;
      const scale = 0.2 + 0.8 * ease, s = STRIPS["demon/idle"], n = 1 + Math.floor(t * (k < 1 ? 16 : 8)) % s.frames;
      const pic = this.assets.image(`${k < 0.5 ? "shadow-" : ""}demon/idle/${n}`);
      g2.save();
      g2.translate(Math.round(feetX), Math.round(feetY2));
      if (b.facing > 0) g2.scale(-1, 1);
      g2.drawImage(pic, -s.footX * scale, -s.footY * scale, s.w * scale, s.h * scale);
      g2.restore();
      if (k >= 1) this.glow(g2, feetX, feetY2 - 78, 34, "rgba(110,225,255,0.3)");
    }
    // Its skull, where the blue fire burns.
    demonHead(d, t) {
      const b = d.body;
      return [b.x + b.w / 2 - b.facing * 2, b.y + b.h - this.demonHover(d, t) - 78];
    }
    drawDemon(g2, d, t) {
      const b = d.body;
      if (d.phase === "mark" || d.phase === "fall") {
        const k = d.phase === "mark" ? d.t / DEMON.swoop.mark : 1, w = 20 + 60 * k;
        g2.fillStyle = `rgba(0,0,0,${(0.25 + 0.45 * k).toFixed(3)})`;
        g2.beginPath();
        g2.ellipse(d.markX, d.landY - 1, w / 2, 4 + 3 * k, 0, 0, Math.PI * 2);
        g2.fill();
        if (Math.floor(t * 10) % 2) this.glow(g2, d.markX, d.landY - 4, 26 + 30 * k, "rgba(255,60,40,0.3)");
      }
      if (d.phase === "gone" || d.phase === "mark") return;
      if (d.phase === "enter") {
        this.drawEntrance(g2, d, t);
        return;
      }
      const [key, s, x, y, mirror] = this.demonPicture(d, t);
      const [hx, hy] = this.demonHead(d, t);
      this.glow(g2, hx, hy, 34, "rgba(110,225,255,0.3)");
      if (d.phase !== "dazed" && d.phase !== "dying" && d.phase !== "fall") {
        g2.fillStyle = "rgba(0,0,0,0.28)";
        g2.beginPath();
        g2.ellipse(b.x + b.w / 2, d.floor - 1, 26, 4, 0, 0, Math.PI * 2);
        g2.fill();
      }
      if (d.phase === "dying") g2.globalAlpha = Math.max(0, 1 - d.t / DEMON.dying);
      this.sprite(g2, (b.hurtT > 0 || d.phase === "dying" && Math.floor(t * 16) % 2 ? "flash-" : "") + key, x, y, s.footX, mirror);
      g2.globalAlpha = 1;
      if (d.phase === "dazed") {
        for (let i = 0; i < 4; i++) {
          const u = t * 5 + i * 1.6;
          g2.fillStyle = i % 2 ? "#ffffff" : "#ffe27a";
          g2.fillRect(Math.round(hx + Math.cos(u) * 16), Math.round(hy - 22 + Math.sin(u) * 4), 2, 2);
        }
        if (Math.floor(t * 5) % 2) {
          const words = "CHARGE IT!";
          text(g2, words, Math.round(hx - textWidth(words) / 2) + 1, Math.round(hy - 45), "#1a0308");
          text(g2, words, Math.round(hx - textWidth(words) / 2), Math.round(hy - 46), "#ff5a3a");
        }
      }
    }
    // The demon in the storm: a silhouette three times its size, far behind the tower, circling slowly.
    // Dark against the dark sky, it shows only its eyes, until a flash cuts it out black against white.
    drawOmen(k, t, camX) {
      const s = STRIPS["demon/idle"], scale = 3, u = t * 0.05;
      const x = VIEW_W / 2 + Math.sin(u) * 380 - camX * 0.05, y = 70 + Math.sin(t * 0.13) * 26;
      const mirror = Math.cos(u) > 0;
      const n = 1 + Math.floor(t * 6) % s.frames, pic = this.assets.image(`shadow-demon/idle/${n}`);
      k.save();
      k.imageSmoothingEnabled = false;
      k.translate(Math.round(x), Math.round(y));
      if (mirror) k.scale(-1, 1);
      k.globalAlpha = 0.9;
      k.drawImage(pic, -s.footX * scale, -s.footY * scale * 0.55, s.w * scale, s.h * scale);
      k.globalAlpha = 1;
      k.globalCompositeOperation = "lighter";
      const ex = (59 - s.footX) * scale, ey = (48 - s.footY * 0.55) * scale;
      const glow = k.createRadialGradient(ex, ey, 0, ex, ey, 26);
      glow.addColorStop(0, "rgba(120,230,255,0.55)");
      glow.addColorStop(1, "rgba(120,230,255,0)");
      k.fillStyle = glow;
      k.fillRect(ex - 26, ey - 26, 52, 52);
      k.fillStyle = "#c8f6ff";
      k.fillRect(ex - 9, ey - 2, 5, 3);
      k.fillRect(ex + 4, ey - 2, 5, 3);
      k.restore();
    }
    // The tower coming down: above the collapse the night is open, the stormy sky where the tower
    // stood; along it a broken edge of rubble and a churning bank of dust; ahead of it, the stones.
    drawFall(g2, fall, cx, cy, t) {
      const level = this.world.level, line = Math.round(fall.y - cy);
      if (line > 0 && this.skyView) {
        const k = this.skyView.getContext("2d"), h = Math.min(VIEW_H, line);
        k.globalCompositeOperation = "source-over";
        if (level.settings.skyline === "cemetery") paintCemetery(k, cx, this.ground - cy, t, { moon: this.assets.image("cemetery/bg-moon"), mountains: this.assets.image("cemetery/bg-mountains"), graveyard: this.assets.image("cemetery/bg-graveyard") }, this.dawnLight());
        else paintSky(k, cx, level.height - VIEW_H - cy, t, level.settings.snow);
        if (this.storm && this.storm.flash > 0) {
          k.globalCompositeOperation = "lighter";
          k.fillStyle = `rgba(160,175,240,${0.85 * this.storm.flash})`;
          k.fillRect(0, 0, VIEW_W, h);
        }
        if (this.storm?.bolt) drawBolt(k, this.storm.bolt, Math.min(1, 0.35 + this.storm.flash));
        g2.drawImage(this.skyView, 0, 0, VIEW_W, h, 0, 0, VIEW_W, h);
      }
      if (line > -40 && line < VIEW_H + 40) {
        const dust = g2.createLinearGradient(0, line - 50, 0, line + 60);
        dust.addColorStop(0, "rgba(40,32,52,0)");
        dust.addColorStop(0.45, "rgba(48,40,62,0.85)");
        dust.addColorStop(1, "rgba(40,32,52,0)");
        g2.fillStyle = dust;
        g2.fillRect(0, line - 50, VIEW_W, 110);
        for (let x = -8; x < VIEW_W + 8; x += 7) {
          const wx = Math.floor((x + cx) / 7), jag = hash5(wx, Math.floor(t * 5)), size = 5 + Math.floor(jag * 12);
          const y = line - size / 2 + Math.round(Math.sin(wx * 1.7 + t * 3) * 3);
          g2.fillStyle = jag > 0.66 ? "#6d5f80" : jag > 0.33 ? "#4b3f5c" : "#2e263a";
          g2.fillRect(x - (cx % 7 + 7) % 7, Math.round(y), size, size);
          g2.fillStyle = "rgba(150,135,175,0.5)";
          g2.fillRect(x - (cx % 7 + 7) % 7, Math.round(y), size, 1);
        }
        g2.save();
        g2.globalCompositeOperation = "lighter";
        for (let i = 0; i < 5; i++) {
          const fx = (i * 197 + Math.floor(cx * 0.3)) % (VIEW_W + 80) - 40, flick = 0.25 + 0.15 * Math.sin(t * 9 + i * 2);
          const glow = g2.createRadialGradient(fx, line + 4, 0, fx, line + 4, 30);
          glow.addColorStop(0, `rgba(255,140,60,${flick})`);
          glow.addColorStop(1, "rgba(255,140,60,0)");
          g2.fillStyle = glow;
          g2.fillRect(fx - 30, line - 26, 60, 60);
        }
        g2.restore();
      }
      for (const r of fall.rocks) {
        const x = Math.round(r.x - cx - r.size / 2), y = Math.round(r.y - cy - r.size / 2);
        g2.fillStyle = "#2e263a";
        g2.fillRect(x, y, r.size, r.size);
        g2.fillStyle = "#6d5f80";
        g2.fillRect(x, y, r.size - 2, r.size - 2);
        g2.fillStyle = "#8a7a9c";
        g2.fillRect(x, y, r.size - 2, 2);
      }
    }
    // ---- blood, water and rain ------------------------------------------------------------------------
    // The pools: blood lying on the floor, thicker where more of it fell; red and shining while it is
    // fresh, a glint running along it, then darker as it dries.
    drawPools(g2, t, cx) {
      const glint = Math.floor(t * 6);
      this.blood.pools(cx, cx + VIEW_W, (x, y, depth, wet) => {
        const h = depth > 2.6 ? 3 : depth > 1.4 ? 2 : depth > 0.7 ? 1 : 0;
        if (h === 0) return;
        g2.fillStyle = wet > 0.5 ? "#7a0a12" : wet > 0.15 ? "#5a080e" : "#3d0508";
        g2.fillRect(x, y - h, 1, h);
        if (wet > 0.15) {
          g2.fillStyle = `rgba(222,52,58,${(0.75 * wet).toFixed(2)})`;
          g2.fillRect(x, y - h, 1, 1);
          if ((x * 7 + glint) % 29 === 0) {
            g2.fillStyle = `rgba(255,220,220,${(0.9 * wet).toFixed(2)})`;
            g2.fillRect(x, y - h, 1, 1);
          }
        }
      });
    }
    // The hero's steps: through a fresh pool his feet take the blood, and leave it for a few steps after.
    steps() {
      const p = this.world.hero, f = this.feet, x = p.x + p.w / 2, feetY2 = p.y + p.h, water = this.world.level.settings.water;
      const moved = Math.abs(x - f.x);
      f.x = x;
      if (!p.onGround || p.climbing || water > 0 && feetY2 > water) return;
      if ((f.walked += moved) < 11) return;
      f.walked = 0;
      if (this.blood.wet(x, feetY2) > 0.3 && this.blood.depth(x, feetY2) > 0.6) f.bloody = 8;
      if (f.bloody <= 0) return;
      const k = this.stains.getContext("2d"), at = Math.round(x + f.side * 3) - 2;
      k.globalAlpha = Math.min(1, 0.3 + f.bloody * 0.1);
      k.fillStyle = BLOOD_COLORS[f.bloody > 4 ? 2 : 1];
      k.fillRect(at, feetY2 - 1, 4, 1);
      k.fillStyle = BLOOD_COLORS[f.bloody > 4 ? 1 : 0];
      k.fillRect(at + (p.facing > 0 ? 1 : 0), feetY2, 3, 1);
      k.globalAlpha = 1;
      f.side = -f.side;
      f.bloody--;
    }
    // Where the rain lands: rings on the water, a spatter on the stone.
    rainfall(dt) {
      const water = this.world.level.settings.water;
      for (let c = 0; c < this.rain.length; c++) {
        const y = this.rain[c];
        if (y === null || Math.random() > dt * 1.6) continue;
        const x = c * TILE + Math.random() * TILE;
        if (water > 0 && y === water) this.ripples.push({ x, t: 0, size: 0.4 });
        else this.particles.push({ x, y: y - 1, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 40, life: 0.15 + Math.random() * 0.15, color: "#8ea6d8", g: 600 });
      }
    }
    // The hero's steps heard: on stone, or on grass out of doors (on a ledge or a column, stone again);
    // in water, the wading is heard instead. The rungs of a ladder as he climbs it.
    footfalls(dt) {
      const w = this.world, p = w.hero, water = w.level.settings.water, pace = this.paces;
      if (this.scenery || w.state !== "play") return;
      if (p.climbing) {
        pace.climbed += Math.abs(p.vy) * dt;
        if (pace.climbed > 16) {
          pace.climbed = 0;
          this.heardNow.push("rung");
        }
        return;
      }
      const wet = water > 0 && p.y + p.h > water + 4;
      if (!p.onGround || wet || Math.abs(p.vx) < 20) return;
      pace.far += Math.abs(p.vx) * dt;
      if (pace.far < 26) return;
      pace.far = 0;
      const col = Math.floor((p.x + p.w / 2) / TILE), onSlab = w.grid.platformAt(col, p.lastFloor);
      this.heardNow.push(w.level.settings.skyline && !onSlab ? "grass" : "step");
    }
    // The bodies in the water: each one wading throws water up now and then; the hero under it lets out bubbles.
    wade(dt) {
      const w = this.world, water = w.level.settings.water;
      if (water <= 0) return;
      for (const a of [w.hero, ...w.foes]) {
        if (a.kind === "ghost" || a.kind === "skull" || a.dead > 0) continue;
        const feet = a.y + a.h, x = a.x + a.w / 2;
        if (feet <= water + 4 || !this.wetCols[Math.floor(x / TILE)]) {
          this.wading.delete(a);
          continue;
        }
        if (a.onGround && a.y < water) {
          const far = (this.wading.get(a) ?? 0) + Math.abs(a.vx) * dt;
          if (far > 24) {
            this.wading.set(a, 0);
            if (a !== w.hero) this.splash(x, water, 1);
            if (a === w.hero || Math.abs(x - (w.hero.x + w.hero.w / 2)) < 200) this.heardNow.push("wade");
          } else this.wading.set(a, far);
        }
        if (a === w.hero && a.y > water + 2 && Math.random() < dt * 1.4) this.heardNow.push("bubble");
        if (a === w.hero && a.y > water + 2 && Math.random() < dt * 5) {
          this.particles.push({ x: x + a.facing * 4 + (Math.random() - 0.5) * 4, y: a.y + 6, vx: (Math.random() - 0.5) * 8, vy: -30 - Math.random() * 20, life: Math.min(1.2, (a.y - water) / 40), color: "#b8dcff", g: -20 });
        }
      }
    }
    // The drowned: lying under the water, a dark shape on the floor (once it can rise again); rising and
    // sinking, cut at the floor it lies on, the water over its lower part; risen, a monk the water took.
    drawDrowned(g2, e, t) {
      const cx = e.x + e.w / 2, feet = e.y + e.h, mirror = e.facing < 0;
      if (e.mode === "sunk") {
        if (e.modeT < e.cool) return;
        g2.fillStyle = "rgba(6,14,24,0.5)";
        g2.beginPath();
        g2.ellipse(cx, feet - 3, 15, 3, 0, 0, Math.PI * 2);
        g2.fill();
        return;
      }
      const down = e.mode === "rise" ? 1 - Math.min(1, e.modeT / DROWNED.rise) : e.mode === "sink" ? Math.min(1, e.modeT / DROWNED.sink) : 0;
      const frame = e.mode === "stagger" ? "hurt" + (1 + Math.floor(t * 10) % 2) : e.mode === "walk" && e.vx !== 0 ? "walk" + (1 + Math.floor(e.animT * 5) % 6) : "walk1";
      const key = (e.invul > 0 ? "monkflash/" : "drowned/") + frame, at = feet + Math.round(down * e.h);
      g2.save();
      if (down > 0) {
        g2.beginPath();
        g2.rect(cx - 40, feet - 140, 80, 140);
        g2.clip();
      }
      if (e.invul > 0) this.sprite(g2, key, cx, at, MONK_ANCHOR, mirror);
      else this.picture(g2, this.litSprite(key, cx, at - e.h + 18, mirror, null, MONK_ANCHOR), cx, at, MONK_ANCHOR, mirror);
      g2.restore();
    }
    // Water thrown up from its surface, and a ring on it.
    splash(x, y, size) {
      for (let i = 0; i < 5 + size * 9; i++) this.particles.push({ x: x + (Math.random() - 0.5) * 10 * size, y: y - 1, vx: (Math.random() - 0.5) * 90 * size, vy: -60 - Math.random() * 110 * size, life: 0.3 + Math.random() * 0.4, color: ["#d8ecff", "#9cc4ef", "#eef7ff", "#6f9ccc"][Math.floor(Math.random() * 4)], g: 700 });
      this.ripples.push({ x, t: 0, size });
    }
    // Rain falling through the place: thin slanting streaks, the same at the same time.
    drawRain(g2, cx, cy, t, part = 0) {
      g2.save();
      g2.globalCompositeOperation = "lighter";
      const first = Math.max(0, Math.floor(cx / TILE)), last = Math.min(this.rain.length - 1, Math.floor((cx + VIEW_W) / TILE));
      for (let c = first; c <= last; c++) {
        const bottom = this.rain[c];
        if (bottom === null) continue;
        for (let i = 0; i < 7; i++) {
          const n = c * 7 + i, speed = 430 + hash5(n, 5) * 170, span = bottom + 40;
          if (part && hash5(n, 9) < 0.5 !== (part === 1)) continue;
          const y = (t * speed + hash5(n, 6) * span) % span - 40, x = c * TILE + Math.floor(hash5(n, 7) * TILE);
          const len = Math.min(9, bottom - y);
          if (len <= 0) continue;
          g2.fillStyle = `rgba(160,185,230,${(0.22 + hash5(n, 8) * 0.2).toFixed(2)})`;
          g2.fillRect(Math.round(x - cx), Math.round(y - cy), 1, Math.round(len));
        }
      }
      g2.restore();
    }
    // The water: under its surface, the place above mirrored and trembling, darker as it deepens; the
    // blood in it; its surface glittering; rings on it; light thrown up on the wall above.
    drawWater(out, cx, cy, t, seen = out.canvas) {
      const water = this.world.level.settings.water, wy = Math.round(water - cy);
      if (wy >= VIEW_H || wy < -VIEW_H) return;
      const top = Math.max(0, wy);
      this.mirror ??= Object.assign(document.createElement("canvas"), { width: VIEW_W, height: VIEW_H });
      this.waterView ??= Object.assign(document.createElement("canvas"), { width: VIEW_W, height: VIEW_H });
      const m = this.mirror.getContext("2d");
      m.clearRect(0, 0, VIEW_W, VIEW_H);
      m.drawImage(seen, 0, 0);
      const g2 = this.waterView.getContext("2d");
      g2.globalCompositeOperation = "source-over";
      g2.globalAlpha = 1;
      g2.clearRect(0, 0, VIEW_W, VIEW_H);
      g2.drawImage(this.mirror, 0, 0);
      g2.save();
      g2.setTransform(1, 0, 0, 1, 0, 0);
      for (let y = top; y < VIEW_H; y++) {
        const depth = y - wy, src = wy - depth - 1;
        if (src < 0) break;
        const dx = Math.round(Math.sin(y * 0.33 + t * 2.4) * (1 + depth * 0.035));
        g2.globalAlpha = Math.max(0, 0.62 - depth * 5e-3);
        g2.drawImage(this.mirror, 0, src, VIEW_W, 1, dx, y, VIEW_W, 1);
      }
      g2.globalAlpha = 1;
      const deep = g2.createLinearGradient(0, wy, 0, wy + 70);
      deep.addColorStop(0, "rgba(26,66,104,0.42)");
      deep.addColorStop(1, "rgba(6,18,40,0.84)");
      g2.fillStyle = deep;
      g2.fillRect(0, top, VIEW_W, VIEW_H - top);
      if (!this.ash) for (const c of this.blood.clouds) {
        const x = c.x - cx, y = c.y - cy;
        if (x < -40 || x > VIEW_W + 40 || y < -40 || y > VIEW_H + 40) continue;
        const red = c.shade >= 2 ? "150,14,22" : "110,8,16";
        const cloud = g2.createRadialGradient(x, y, 0, x, y, c.r);
        cloud.addColorStop(0, `rgba(${red},${c.alpha.toFixed(3)})`);
        cloud.addColorStop(1, `rgba(${red},0)`);
        g2.fillStyle = cloud;
        if (c.film) {
          g2.save();
          g2.translate(x, y);
          g2.scale(1, 0.25);
          g2.translate(-x, -y);
          g2.fillRect(x - c.r, y - c.r, c.r * 2, c.r * 2);
          g2.restore();
        } else g2.fillRect(x - c.r, y - c.r, c.r * 2, c.r * 2);
      }
      g2.restore();
      g2.globalCompositeOperation = "destination-in";
      if (this.wet) g2.drawImage(this.wet, -cx, -cy);
      g2.globalCompositeOperation = "source-over";
      out.drawImage(this.waterView, 0, 0);
      if (wy < 0) return;
      out.save();
      out.globalCompositeOperation = "lighter";
      for (let x = 0; x < VIEW_W; x++) {
        if (!this.wetCols[Math.floor((x + cx) / TILE)]) continue;
        out.fillStyle = "rgba(120,165,225,0.5)";
        out.fillRect(x, wy, 1, 1);
        const shine = Math.sin((x + cx) * 0.13 + t * 3) + Math.sin((x + cx) * 0.07 - t * 1.7);
        if (shine > 1.2) {
          out.fillStyle = `rgba(200,225,255,${((shine - 1.2) * 0.6).toFixed(2)})`;
          out.fillRect(x, wy, 1, 1);
        }
        for (let i = 0; i < 4; i++) {
          const k = Math.sin((x + cx) * 0.05 + t * (1.3 + i * 0.4) + i) * Math.sin((x + cx) * 0.021 - t * 0.9);
          if (k > 0.55) {
            out.fillStyle = `rgba(120,170,230,${((k - 0.55) * 0.16).toFixed(3)})`;
            out.fillRect(x, wy - 6 - i * 7, 1, 1);
          }
        }
      }
      out.restore();
      out.save();
      out.strokeStyle = "rgba(190,220,255,0.5)";
      out.lineWidth = 1;
      for (const r of this.ripples) {
        const k = r.t / (0.9 + r.size * 0.3);
        out.globalAlpha = Math.max(0, 1 - k) * (r.size < 1 ? 0.6 : 1);
        out.beginPath();
        out.ellipse(r.x - cx, wy + 0.5, 3 + k * 18 * Math.max(1, r.size), 1 + k * 2.5, 0, 0, Math.PI * 2);
        out.stroke();
      }
      out.restore();
    }
    // The bats of the place, flying across it from one side to the other.
    drawBats(g2, t) {
      const level = this.world.level, crows = level.settings.fliers === "crows";
      for (let i = 0; i < level.settings.bats; i++) {
        if (crows) {
          const back = i % 3 === 1, speed = 46 + i * 7, span = level.width + 300;
          const x0 = (t * speed + i * 523) % span - 150, x2 = back ? level.width - x0 : x0, y2 = 40 + i * 37 % 140 + 10 * Math.sin(t * 1.1 + i);
          for (let k = 0; k < 1 + i % 3; k++) this.crowShape(g2, x2 - (back ? -1 : 1) * k * 16, y2 + k * 7 + k * 5 % 3, back ? -1 : 1, "fly", Math.floor(t * 9 + i * 3 + k * 2) % 2 === 0);
          continue;
        }
        const x = (t * (38 + i * 9) + i * 390) % (level.width + 200) - 100, y = 34 + i * 96 + 12 * Math.sin(t * 0.9 + i * 2);
        this.sheetFrame(g2, "bat", Math.floor(t * 30 + i * 20) % SHEETS.bat.frames, x, y, i % 2 === 1);
      }
    }
    // The flocks: perched until the hero comes near or the thunder rolls; then all of them fly off, crying.
    stepFlocks(dt, thunder) {
      const p = this.world.hero, hx = p.x + p.w / 2, hy = p.y + p.h / 2;
      for (const f of this.flocks) {
        if (f.t < 0) {
          if (!thunder && (Math.abs(hx - f.x) > 150 || Math.abs(hy - f.y) > 170)) continue;
          this.fly(f, hx < f.x ? 1 : -1);
          continue;
        }
        f.t += dt;
        for (const b of f.birds) {
          b.flap += dt;
          if (b.flap < 0) continue;
          b.vy -= 18 * dt;
          b.dx += b.vx * dt;
          b.dy += b.vy * dt;
        }
      }
    }
    fly(f, away = f.x % 2 ? 1 : -1) {
      f.t = 0;
      this.heardNow.push("caw");
      f.birds.forEach((b, k) => {
        b.vx = away * (50 + hash5(k, f.x) * 90) + (hash5(k, f.y) - 0.5) * 60;
        b.vy = -70 - hash5(k, f.x + 1) * 80;
        b.flap = -k * 0.07;
      });
    }
    drawFlocks(g2, t) {
      for (const f of this.flocks) {
        if (f.t > 4) continue;
        f.birds.forEach((b, k) => {
          if (f.t < 0 || b.flap < 0) this.crowShape(g2, f.x + b.dx, f.y + b.dy, k % 2 ? -1 : 1, "perch", false, Math.sin(t * 1.4 + k * 2) > 0.85 ? -1 : 1);
          else this.crowShape(g2, f.x + b.dx, f.y + b.dy, b.vx >= 0 ? 1 : -1, "fly", Math.floor((t + k) * 13) % 2 === 0);
        });
      }
    }
    // A picture with a column of it on x and its bottom on y, mirrored when asked.
    sprite(g2, key, x, y, anchor, mirror) {
      this.picture(g2, this.assets.image(key), x, y, anchor, mirror);
    }
    picture(g2, pic, x, y, anchor, mirror) {
      x = Math.round(x);
      y = Math.round(y);
      if (!mirror) {
        g2.drawImage(pic, x - anchor, y - pic.height);
        return;
      }
      g2.save();
      g2.translate(x, 0);
      g2.scale(-1, 1);
      g2.drawImage(pic, -anchor, y - pic.height);
      g2.restore();
    }
    // Blood running down the walls: a blot where it struck, its trail, a brighter bead at its head.
    drawRuns(g2) {
      for (const run2 of this.blood.runs) {
        g2.globalAlpha = run2.alpha;
        g2.fillStyle = BLOOD_COLORS[Math.max(0, run2.shade - 1)];
        g2.fillRect(run2.x - 1, run2.y - 1, run2.width + 2, 2);
        g2.fillRect(run2.x, run2.y + 1, run2.width, Math.ceil(run2.len));
        if (!run2.done) {
          g2.fillStyle = BLOOD_COLORS[Math.min(3, run2.shade + 1)];
          g2.fillRect(run2.x, Math.round(run2.y + run2.len), run2.width, 2);
        }
      }
      g2.globalAlpha = 1;
    }
    // Blood on the screen: a fine spray. Each drop is a pixel or two, half seen through, drawn out a
    // little the way it flew; a bigger one has a glint, and above it the thin rill it leaves as it runs down.
    drawLens(g2) {
      for (const s of this.lens.specks) {
        const x = Math.round(s.x), y = Math.round(s.y), w = s.size >= 2 ? 2 : 1, h = s.size === 3 ? 3 : w;
        const flying = s.fly > 0;
        g2.globalAlpha = (flying ? 0.7 : 0.95) * s.alpha;
        if (s.rill > 1) {
          g2.fillStyle = BLOOD_COLORS[1];
          g2.globalAlpha = 0.6 * s.alpha;
          g2.fillRect(x, y - Math.round(s.rill), 1, Math.round(s.rill));
          g2.globalAlpha = 0.95 * s.alpha;
        }
        g2.fillStyle = BLOOD_COLORS[Math.min(3, s.shade + 1)];
        for (let i = Math.round(flying ? Math.max(s.streak, 3) : s.streak); i > 0; i--) g2.fillRect(Math.round(s.x - s.ux * i), Math.round(s.y - s.uy * i), 1, 1);
        g2.fillRect(x, y, w, h);
        if (s.size === 3 && !flying) {
          g2.fillStyle = "#ff8f8f";
          g2.globalAlpha = 0.8 * s.alpha;
          g2.fillRect(x, y, 1, 1);
        }
      }
      g2.globalAlpha = 1;
    }
    drawLoops(g2, t, front) {
      for (const l of this.loops) {
        if (l.front !== front) continue;
        const s = SHEETS[l.sheet];
        this.sheetFrame(g2, l.sheet, Math.floor(t * s.fps + l.phase) % s.frames, l.x, l.y, false);
      }
    }
    drawEffect(g2, fx) {
      const e = EFFECTS[fx.kind];
      if ("sheet" in e) {
        const s = SHEETS[e.sheet];
        this.sheetFrame(g2, e.sheet, Math.min(s.frames - 1, Math.floor(fx.t * s.fps)), fx.x, fx.y, fx.flip);
      } else this.sprite(g2, e.frames[Math.min(e.frames.length - 1, Math.floor(fx.t / e.frameTime))], fx.x, fx.y, e.anchorX, false);
    }
    // The dark under a body, on the stone it stands on: soft at its ends, and pushed away from the
    // lamp that lights the body most, longer on that side. `half` is half its width.
    footShadow(g2, x, feet, half) {
      const lamp = this.lights.sample(x, feet - 12).key;
      const away = lamp ? Math.max(-1, Math.min(1, (x - lamp.x) / FOOT_LEAN)) : 0;
      const from = x - half - Math.max(0, -away) * half * FOOT_LONG, to5 = x + half + Math.max(0, away) * half * FOOT_LONG;
      if (this.layers) {
        this.feetDark.push({ x, feet, from, to: to5, dark: FOOT_DARK });
        return;
      }
      const dark = g2.createLinearGradient(from, 0, to5, 0), mid = (x - from) / (to5 - from);
      dark.addColorStop(0, "rgba(0,0,0,0)");
      dark.addColorStop(mid, `rgba(0,0,0,${FOOT_DARK})`);
      dark.addColorStop(1, "rgba(0,0,0,0)");
      g2.fillStyle = dark;
      const y = Math.round(feet), l = Math.round(from), r = Math.round(to5);
      g2.fillRect(l, y, r - l, 1);
      g2.globalAlpha = 0.5;
      g2.fillRect(l + 2, y + 1, r - l - 4, 1);
      g2.globalAlpha = 1;
    }
    glow(g2, x, y, radius, color) {
      g2.save();
      g2.globalCompositeOperation = "lighter";
      const gr = g2.createRadialGradient(x, y, 0, x, y, radius);
      gr.addColorStop(0, color);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g2.fillStyle = gr;
      g2.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      g2.restore();
    }
    drawDoor(g2, t) {
      const d = this.world.door;
      if (!d) return;
      g2.drawImage(this.assets.image("tiles"), 288, 16, 32, 64, d.x, d.y, 32, 64);
      if (!this.world.doorOpen) return;
      g2.save();
      g2.globalCompositeOperation = "lighter";
      const inside = g2.createLinearGradient(0, d.y + 10, 0, d.y + 64);
      inside.addColorStop(0, "rgba(255,190,90,0.35)");
      inside.addColorStop(1, "rgba(255,230,160,0.8)");
      g2.fillStyle = inside;
      g2.fillRect(d.x + 6, d.y + 14, 20, 50);
      g2.fillRect(d.x + 9, d.y + 9, 14, 5);
      g2.restore();
      this.glow(g2, d.x + 16, d.y + 40, 80, `rgba(255,210,130,${0.3 + 0.08 * Math.sin(t * 5)})`);
    }
    drawEmbers(g2, t) {
      this.world.embers.forEach((m, i) => {
        if (m.taken) return;
        const phase = i * 0.7, y = m.y + Math.round(Math.sin(t * 3 + phase) * 3);
        this.glow(g2, m.x, y, 22, "rgba(255,150,50,0.45)");
        g2.drawImage(this.assets.image("orb/" + (1 + Math.floor(t * 8 + phase) % 3)), m.x - 13, y - 13);
      });
    }
    /** The hero as he is drawn now: the middle of his feet, the picture he wears, the way he faces. For the record of the run. */
    heroPose(t) {
      const h = this.world.hero;
      return { x: h.x + h.w / 2, y: h.y + h.h, frame: Math.max(0, MONK_FRAMES.indexOf(this.monkFrame(h, t))), left: h.facing < 0 };
    }
    // The best run of this level: a small pale light, at the height of the hero's chest, where he was then at this
    // moment of the level, a short trail behind it. A light and not a figure: there is no one more on the screen,
    // and nothing that could be taken for a foe. It is blue, as nothing else that glows here is (the embers are
    // orange, the shades green). Drawn after the light, so that it is seen in the dark too; it takes no part in the game.
    drawRival(g2) {
      if (!this.rival || this.scenery || this.world.state !== "play") return;
      const clock = this.world.clock, p = poseAt(this.rival, clock);
      if (!p) return;
      g2.save();
      g2.globalCompositeOperation = "lighter";
      for (let k = 3; k >= 1; k--) {
        const was = poseAt(this.rival, clock - k * 0.07);
        if (!was) continue;
        g2.fillStyle = `rgba(150,205,255,${(0.34 - k * 0.08).toFixed(2)})`;
        g2.fillRect(Math.round(was.x) - 1, Math.round(was.y) - 23, 2, 2);
      }
      const x = Math.round(p.x), y = Math.round(p.y) - 22, beat = 0.75 + 0.25 * Math.sin(clock * 7);
      this.glow(g2, x, y, 13, `rgba(150,205,255,${(0.6 * beat).toFixed(3)})`);
      g2.fillStyle = "rgba(225,242,255,0.95)";
      g2.fillRect(x - 1, y, 3, 1);
      g2.fillRect(x, y - 1, 1, 3);
      g2.restore();
    }
    monkFrame(a, t) {
      if (a.dazed > 0) return "hurt" + (1 + Math.floor(t * 3) % 2);
      if (a.hurtT > 0 || a.stun > 0) return "hurt" + (1 + Math.floor(t * 10) % 2);
      if (a.charge > 0) return "flying-kick" + (1 + Math.floor(t * 20) % 2);
      if (a.guard || a.guardT > 0) return "crouch2";
      if (a.attackT > 0) {
        if (a.attackKind === "sweep" && !a.attackAir) return "crouch-kick" + (1 + Math.min(4, Math.floor((1 - a.attackT / SWEEP_T) * 5)));
        if (a.attackAir) return "flying-kick" + (1 + Math.floor(t * 12) % 2);
        const kick = a.attackKind === "kick", n = kick ? 5 : 6, total = kick ? KICK_T : PUNCH_T;
        return (kick ? "kick" : "punch") + (1 + Math.min(n - 1, Math.floor((1 - a.attackT / total) * n)));
      }
      if (a.windup > 0) return "punch1";
      if (a.strike > 0) return "punch" + (2 + Math.min(3, Math.floor((1 - a.strike / SHADE_STRIKE_T) * 4)));
      if (a.recover > 0) return "punch6";
      if (a.climbing) return "walk" + (1 + Math.floor(a.animT * 9) % 6);
      if (!a.onGround) return (a.vy < 0 ? "jump" : "fall") + (1 + Math.floor(t * 8) % 2);
      if (Math.abs(a.vx) > 12) return "walk" + (1 + Math.floor(a.animT * 13) % 6);
      return "idle" + (1 + Math.floor(t * 6) % 4);
    }
    drawMonk(g2, a, t) {
      if (a.ko > 0) return;
      const guarding = a.guard || a.guardT > 0;
      if (a.invul > 0 && !guarding && a.charge <= 0 && Math.floor(t * 20) % 2) return;
      const shade = a.kind === "shade";
      const flash = shade ? a.stun > 0.45 : a.hurtT > 0.15;
      const set = shade ? flash ? "shadeflash/" : "shade/" : flash ? "monkflash/" : "monk/";
      const dazed = a.dazed > 0;
      const cx = a.x + a.w / 2 + (dazed ? Math.round(Math.sin(t * 5) * 2) : 0), feet = a.y + a.h;
      if (a.onGround) this.footShadow(g2, cx, feet, 9);
      if (shade) this.glow(g2, cx, a.y + 16, 36, "rgba(90,255,150,0.22)");
      if (a.charge > 0) this.glow(g2, cx, a.y + 20, 46, "rgba(255,150,50,0.55)");
      const frame = this.monkFrame(a, t);
      if (shade || flash) this.sprite(g2, set + frame, cx, feet, MONK_ANCHOR, a.facing < 0);
      else this.picture(g2, this.litSprite(set + frame, cx, a.y + 18, a.facing < 0, this.own.get(a) ?? null, MONK_ANCHOR), cx, feet, MONK_ANCHOR, a.facing < 0);
      if (a.gore > 0 && !flash && !this.ash && wearsBlood(a.kind)) {
        g2.globalAlpha = Math.min(1, a.gore * 1.2);
        this.sprite(g2, "gore/" + frame, cx, feet, MONK_ANCHOR, a.facing < 0);
        g2.globalAlpha = 1;
      }
      if (guarding) {
        g2.fillStyle = a.invul > 0 || shade && a.vx !== 0 ? "#ffffff" : shade ? "rgba(150,255,190,0.8)" : "rgba(190,215,255,0.8)";
        for (let i = -3; i <= 3; i++) g2.fillRect(Math.round(cx + a.facing * (15 - Math.abs(i) * 1.5)) - 1, Math.round(a.y + 21 + i * 5), 2, 4);
      }
      if (dazed) {
        for (let i = 0; i < 3; i++) {
          const u = t * 6 + i * 2.1;
          g2.fillStyle = i === 1 ? "#ffffff" : "#ffe27a";
          g2.fillRect(Math.round(cx + Math.cos(u) * 9), Math.round(a.y - 6 + Math.sin(u) * 3), 2, 2);
        }
        if (Math.floor(t * 5) % 2) {
          const words = "SNUFF IT!";
          text(g2, words, Math.round(cx - textWidth(words) / 2) + 1, Math.round(a.y - 25), "#1a0308");
          text(g2, words, Math.round(cx - textWidth(words) / 2), Math.round(a.y - 26), "#ff5a3a");
        }
      }
      if (shade && a.windup > 0 && Math.floor(t * 24) % 2) {
        g2.fillStyle = "#ffffff";
        g2.fillRect(Math.round(cx - 2), Math.round(a.y - 14), 4, 8);
      }
    }
    // A sprite as the light of its place makes it: tinted by the colour of that light; brighter on
    // the side of the lamp that lights it most and darker on the other, for a body is round; and with
    // a bright edge, where that lamp grazes it. `anchor` is the column of the picture on its middle.
    litSprite(key, x, y, mirror, own, anchor) {
      const pic = this.assets.image(key), [out, edge] = this.bench;
      const { color, key: lamp } = this.lights.sample(x, y, own);
      const floor = 96;
      const tint = (c) => `rgb(${Math.round(Math.max(floor, c[0]))},${Math.round(Math.max(floor, c[1]))},${Math.round(Math.max(floor + 14, c[2]))})`;
      out.width = pic.width;
      out.height = pic.height;
      const k = out.getContext("2d");
      k.drawImage(pic, 0, 0);
      k.globalCompositeOperation = "multiply";
      let fill = tint(color);
      if (lamp) {
        const share = reach(lamp, x, y) * ROUND, d = Math.hypot(lamp.x - x, lamp.y - y) || 1;
        const ux = (lamp.x - x) / d * (mirror ? -1 : 1), uy = (lamp.y - y) / d, cy = pic.height * 0.55, span = ROUND_SPAN;
        const across = k.createLinearGradient(anchor - ux * span, cy - uy * span, anchor + ux * span, cy + uy * span);
        across.addColorStop(0, tint(color.map((v, i) => v - lamp.color[i] * share)));
        across.addColorStop(1, tint(color.map((v, i) => v + lamp.color[i] * share)));
        fill = across;
      }
      k.fillStyle = fill;
      k.fillRect(0, 0, out.width, out.height);
      k.globalCompositeOperation = "destination-in";
      k.drawImage(pic, 0, 0);
      if (lamp) {
        const [dx, dy] = rimOffset(lamp, x, y), sx = mirror ? -dx : dx;
        if (sx || dy) {
          const near = 1 - Math.hypot(lamp.x - x, lamp.y - y) / lamp.radius, alpha = Math.min(0.9, 0.25 + lamp.strength * near);
          for (const [step, share] of [[1, 1], [2, RIM_DEEP]]) {
            edge.width = pic.width;
            edge.height = pic.height;
            const e = edge.getContext("2d");
            e.drawImage(pic, 0, 0);
            e.globalCompositeOperation = "destination-out";
            e.drawImage(pic, -sx * step, -dy * step);
            e.globalCompositeOperation = "source-in";
            e.fillStyle = `rgb(${lamp.color[0]},${lamp.color[1]},${lamp.color[2]})`;
            e.fillRect(0, 0, edge.width, edge.height);
            k.globalCompositeOperation = "lighter";
            k.globalAlpha = alpha * share;
            k.drawImage(edge, 0, 0);
          }
          k.globalAlpha = 1;
        }
      }
      return out;
    }
    drawGhoul(g2, e, t) {
      if (e.dead > 0 || e.invul > 0 && Math.floor(t * 20) % 2) return;
      const cx = e.x + e.w / 2;
      this.glow(g2, cx, e.y + 6, 40, "rgba(255,140,50,0.35)");
      this.sprite(g2, "ghoul/" + (1 + Math.floor(e.animT * 12) % 8), cx, e.y + e.h, GHOUL_ANCHOR, e.facing > 0);
    }
    // Moonlight under the windows, dust in it, mist on the ground.
    drawAir(g2, t) {
      const level = this.world.level;
      g2.save();
      g2.globalCompositeOperation = "lighter";
      this.beams.forEach((b, w) => {
        g2.save();
        clipTo(g2, this.lights.beamReach[w]);
        const breath = VEIL + 0.02 * Math.sin(t * 0.5 + w * 2);
        const beam = g2.createLinearGradient(b.x + 80, b.y + 62, b.x + 186, b.y + 300);
        beam.addColorStop(0, `rgba(150,170,255,${breath})`);
        beam.addColorStop(1, "rgba(150,170,255,0)");
        g2.fillStyle = beam;
        shaftPath(g2, b.x, b.y);
        g2.fill();
        for (let i = 0; i < 22; i++) {
          const u = (hash5(i, w + 1) + t * (0.012 + 0.01 * hash5(w + 2, i))) % 1, v = hash5(i + 7, w + 3);
          const x = b.x + 56 + v * 48 + u * 130 + 5 * Math.sin(t * 0.7 + i), y = b.y + 64 + u * 232;
          const twinkle = 0.5 + 0.5 * Math.sin(t * 2.3 + i * 1.7);
          g2.fillStyle = `rgba(205,218,255,${(0.75 * (1 - u) * twinkle).toFixed(3)})`;
          g2.fillRect(Math.round(x), Math.round(y), 1, 1);
        }
        g2.restore();
      });
      if (level.settings.mist) {
        const banks = Math.ceil(level.width / 58);
        for (let i = 0; i < banks; i++) {
          const x = (i * 97 + t * (5 + i % 3 * 3.5)) % (level.width + 280) - 140, y = this.ground - 8 + 5 * Math.sin(t * 0.3 + i);
          g2.fillStyle = "rgba(110,120,200,0.05)";
          g2.beginPath();
          g2.ellipse(x, y, 78 + i % 4 * 16, 9 + i % 3 * 3, 0, 0, Math.PI * 2);
          g2.fill();
        }
      }
      g2.restore();
    }
  };

  // src/render/tube.ts
  var VERTEX3 = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`;
  var FRAGMENT2 = `
precision mediump float;
uniform sampler2D u_tex;
uniform vec2 u_src;
uniform float u_mode;        // 0 the old tube, 1 the Amstrad, 2 the Commodore, 3 the Game Boy
uniform vec3 u_pal[16];      // the colours of the machine, where it has a list of them
varying vec2 v_uv;
// An ordered dither, four by four: what a colour of the machine cannot say is said by two of them, side by side.
float dither2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float dither(vec2 a) { return dither2(0.5 * a) * 0.25 + dither2(a); }
// The picture as the machine had it: its own pixels (two of the game's each way), its own colours.
vec3 machine(vec2 uv) {
  vec2 grid = u_src / 2.0, cell = floor(uv * grid);
  vec3 c = texture2D(u_tex, (cell + 0.5) / grid).rgb;                // between four pixels of the game: their mean
  // What stands out from what is round it stands out more: with so few colours, a figure must not melt into the light it stands in.
  vec3 round = (texture2D(u_tex, (cell + vec2(3.5, 0.5)) / grid).rgb + texture2D(u_tex, (cell + vec2(-2.5, 0.5)) / grid).rgb
              + texture2D(u_tex, (cell + vec2(0.5, 3.5)) / grid).rgb + texture2D(u_tex, (cell + vec2(0.5, -2.5)) / grid).rgb) * 0.25;
  c = max(c + (c - round) * 0.9, 0.0);
  c = pow(c, vec3(0.8)) * 1.06;                                      // the game is dark: lifted a little, or it would all fall to black
  float d = dither(cell) - 0.5;
  if (u_mode < 1.5) return floor(clamp(c + d * 0.34, 0.0, 1.0) * 2.0 + 0.5) / 2.0;      // the Amstrad: nought, half or all of each of three
  if (u_mode < 2.5) {
    // The Commodore: the nearest of its sixteen.
    c = clamp(c + d * 0.2, 0.0, 1.0);
    vec3 best = u_pal[0]; float least = 9.0;
    for (int i = 0; i < 16; i++) { vec3 e = c - u_pal[i]; float far = dot(e * e, vec3(0.3, 0.59, 0.11)); if (far < least) { least = far; best = u_pal[i]; } }
    return best;
  }
  // The Game Boy: four greens, by how bright the picture is.
  float shade = floor(clamp((dot(c, vec3(0.3, 0.59, 0.11)) - 0.03) * 1.9 + d * 0.22, 0.0, 1.0) * 3.0 + 0.5);
  vec3 green = u_pal[0];
  for (int i = 0; i < 4; i++) if (float(i) == shade) green = u_pal[i];
  return green;
}
// The bulge of the glass: the picture pushed out towards its corners.
vec2 bulge(vec2 uv) {
  uv = uv * 2.0 - 1.0;
  vec2 off = abs(uv.yx) / vec2(6.5, 5.0);
  uv += uv * off * off;
  return uv * 0.5 + 0.5;
}
void main() {
  if (u_mode > 2.5) {
    // The Game Boy has no tube: a flat glass, and a fine dark line between its pixels.
    vec2 f = fract(v_uv * u_src / 2.0);
    float line = max(step(0.86, f.x), step(0.86, f.y));
    gl_FragColor = vec4(machine(v_uv) * (1.0 - 0.16 * line), 1.0);
    return;
  }
  vec2 uv = bulge(v_uv);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  if (u_mode > 0.5) {
    // An old machine, on its tube: its picture, a scan line along each of its rows, the corners dark.
    vec3 m = machine(uv);
    float row = 0.5 + 0.5 * cos(6.28318 * uv.y * u_src.y / 2.0);
    m *= 1.0 - 0.2 * (1.0 - row);
    vec2 w = uv * (1.0 - uv);
    m *= pow(clamp(w.x * w.y * 18.0, 0.0, 1.0), 0.3);
    gl_FragColor = vec4(m * 1.12, 1.0);
    return;
  }
  // The colours part a little, more towards the edges.
  vec2 part = (uv - 0.5) * 0.0016;
  vec3 col = vec3(texture2D(u_tex, uv + part).r, texture2D(u_tex, uv).g, texture2D(u_tex, uv - part).b);
  // What is bright bleeds onto what is next to it.
  vec2 px = 1.0 / u_src;
  vec3 glow = (texture2D(u_tex, uv + vec2(px.x, 0.0)).rgb + texture2D(u_tex, uv - vec2(px.x, 0.0)).rgb
             + texture2D(u_tex, uv + vec2(0.0, px.y)).rgb + texture2D(u_tex, uv - vec2(0.0, px.y)).rgb) * 0.25;
  col = mix(col, max(col, glow), 0.22);
  // A scan line along every row of the game: dark between two rows, less so where it is bright.
  float beam = 0.5 + 0.5 * cos(6.28318 * uv.y * u_src.y);
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  col *= 1.0 - (0.46 - 0.22 * lum) * (1.0 - beam);
  // The phosphors: red, green, blue, side by side.
  float m = mod(gl_FragCoord.x, 3.0);
  col *= vec3(m < 1.0 ? 1.0 : 0.8, (m >= 1.0 && m < 2.0) ? 1.0 : 0.8, m >= 2.0 ? 1.0 : 0.8);
  // The corners go dark.
  vec2 v = uv * (1.0 - uv);
  col *= pow(clamp(v.x * v.y * 18.0, 0.0, 1.0), 0.3);
  gl_FragColor = vec4(col * 1.55, 1.0);
}`;
  var C64 = [0, 16777215, 8467256, 7720648, 9321623, 5680205, 3026075, 15593841, 9326633, 5584896, 12872817, 4868682, 8092539, 11141023, 7368171, 11711154];
  var GAMEBOY = [997391, 3170864, 9153551, 10206223];
  var MODES = { tube: { mode: 0, colours: [] }, amstrad: { mode: 1, colours: [] }, c64: { mode: 2, colours: C64 }, gameboy: { mode: 3, colours: GAMEBOY } };
  var Tube = class {
    constructor(glass2, source) {
      this.glass = glass2;
      this.source = source;
      let gl = null;
      try {
        gl = glass2.getContext("webgl", { alpha: false, antialias: false });
      } catch {
        gl = null;
      }
      if (!gl) return;
      const shader = (type, code) => {
        const s = gl.createShader(type);
        if (!s) return null;
        gl.shaderSource(s, code);
        gl.compileShader(s);
        return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
      };
      const vs = shader(gl.VERTEX_SHADER, VERTEX3), fs = shader(gl.FRAGMENT_SHADER, FRAGMENT2), program = gl.createProgram();
      if (!vs || !fs || !program) return;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(program, "a_pos");
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.uniform2f(gl.getUniformLocation(program, "u_src"), source.width, source.height);
      this.mode = gl.getUniformLocation(program, "u_mode");
      this.pal = gl.getUniformLocation(program, "u_pal");
      gl.uniform1f(this.mode, 0);
      this.gl = gl;
      this.ok = true;
    }
    glass;
    source;
    /** False once the browser has refused it (no WebGL, or a picture it may not read). */
    ok = false;
    gl = null;
    mode = null;
    pal = null;
    /** Which screen the glass shows from now on: 'tube', or an old machine ('amstrad', 'c64', 'gameboy'). */
    show(screen) {
      const gl = this.gl, m = MODES[screen];
      if (!gl || !m) return;
      gl.uniform1f(this.mode, m.mode);
      const flat = new Float32Array(48);
      m.colours.forEach((c, i) => {
        flat[i * 3] = (c >> 16 & 255) / 255;
        flat[i * 3 + 1] = (c >> 8 & 255) / 255;
        flat[i * 3 + 2] = (c & 255) / 255;
      });
      gl.uniform3fv(this.pal, flat);
    }
    /** The size of the glass on the screen, in its own pixels. */
    resize(width, height) {
      if (this.glass.width !== width) this.glass.width = width;
      if (this.glass.height !== height) this.glass.height = height;
    }
    /** Draws the game's picture, as it is now, on the glass. */
    draw() {
      const gl = this.gl;
      if (!gl || !this.ok) return;
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.source);
      } catch {
        this.ok = false;
        return;
      }
      gl.viewport(0, 0, this.glass.width, this.glass.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };

  // src/touch.ts
  var A = 0;
  var B = 1;
  var X = 2;
  var Y = 3;
  var SHOULDER = 4;
  var SELECT = 8;
  var START = 9;
  var UP4 = 12;
  var DOWN3 = 13;
  var LEFT2 = 14;
  var RIGHT2 = 15;
  var REST2 = 0.2;
  var SIDEWAYS = 0.5;
  var STEEP = 0.9;
  var REACH = 1.3;
  function padFromFingers(fingers, layout, mode, menu = false) {
    const down = new Array(16).fill(false);
    for (const f of fingers) {
      if (f.on === "pad") {
        const dx = f.x - layout.pad.x, dy = f.y - layout.pad.y;
        if (Math.hypot(dx, dy) < layout.pad.r * REST2) continue;
        if (Math.abs(dx) > Math.abs(dy) * SIDEWAYS) down[dx > 0 ? RIGHT2 : LEFT2] = true;
        if (Math.abs(dy) > Math.abs(dx) * STEEP) down[dy > 0 ? DOWN3 : UP4] = true;
        continue;
      }
      const there2 = mode === "play" ? [[layout.jump, A], [layout.strike, X], [layout.guard, SHOULDER], [layout.charge, Y]] : mode === "name" ? [[layout.jump, A], [layout.strike, B], [layout.charge, START]] : [[layout.jump, A], [layout.strike, B]];
      let best = -1, nearest = Infinity;
      for (const [c, button] of there2) {
        const d = Math.hypot(f.x - c.x, f.y - c.y);
        if (d < c.r * REACH && d / c.r < nearest) {
          nearest = d / c.r;
          best = button;
        }
      }
      if (best >= 0) down[best] = true;
    }
    if (menu) down[SELECT] = true;
    return { connected: true, axes: [0, 0], buttons: down.map((pressed) => ({ pressed })) };
  }
  var LABELS = {
    play: ["JUMP", "STRIKE", "GUARD", "CHARGE"],
    menu: ["OK", "BACK", "", ""],
    name: ["OK", "BACK", "", "END"]
  };
  var STYLE = `
html.touch, html.touch body { overscroll-behavior:none; touch-action:none; -webkit-user-select:none; user-select:none; -webkit-touch-callout:none; }
html.touch #help { display:none; }
html.touch #wrap { position:fixed; inset:0; height:auto; }
@media (orientation: portrait) { html.touch #wrap { justify-content:flex-start; padding-top:env(safe-area-inset-top, 0px); } }
#touch { display:none; position:fixed; inset:0; z-index:20; touch-action:none; -webkit-tap-highlight-color:transparent; --b:clamp(58px, 17vmin, 104px); font:700 calc(var(--b) * 0.17)/1 Consolas, "Courier New", monospace; letter-spacing:0.06em; color:#ffe27a; }
html.touch #touch { display:block; }
#touch div { position:absolute; display:flex; align-items:center; justify-content:center; box-sizing:border-box; border-radius:50%; border:2px solid rgba(255,226,122,0.55); background:rgba(20,16,40,0.38); pointer-events:none; }
#touch div.on { background:rgba(255,138,42,0.6); border-color:#fff3c4; color:#1a0608; }
#touch div.gone { display:none; }
#touch .pad { left:calc(env(safe-area-inset-left, 0px) + var(--b) * 0.3); bottom:calc(env(safe-area-inset-bottom, 0px) + var(--b) * 0.3); width:calc(var(--b) * 2.1); height:calc(var(--b) * 2.1); }
#touch .pad b { position:absolute; width:26%; height:26%; display:flex; align-items:center; justify-content:center; font-size:calc(var(--b) * 0.3); color:rgba(255,226,122,0.8); }
#touch .pad b.on { color:#fff; text-shadow:0 0 8px #ff8a2a; }
#touch .pad .u { top:6%; left:37%; } #touch .pad .d { bottom:6%; left:37%; } #touch .pad .l { left:6%; top:37%; } #touch .pad .r { right:6%; top:37%; }
#touch .jump { right:calc(env(safe-area-inset-right, 0px) + var(--b) * 0.3); bottom:calc(env(safe-area-inset-bottom, 0px) + var(--b) * 0.35); width:calc(var(--b) * 1.15); height:calc(var(--b) * 1.15); }
#touch .strike { right:calc(env(safe-area-inset-right, 0px) + var(--b) * 1.6); bottom:calc(env(safe-area-inset-bottom, 0px) + var(--b) * 0.25); width:var(--b); height:var(--b); }
#touch .guard { right:calc(env(safe-area-inset-right, 0px) + var(--b) * 1.45); bottom:calc(env(safe-area-inset-bottom, 0px) + var(--b) * 1.4); width:calc(var(--b) * 0.9); height:calc(var(--b) * 0.9); }
#touch .charge { right:calc(env(safe-area-inset-right, 0px) + var(--b) * 0.3); bottom:calc(env(safe-area-inset-bottom, 0px) + var(--b) * 1.65); width:calc(var(--b) * 0.9); height:calc(var(--b) * 0.9); }
#touch .menu, #touch .full { top:calc(env(safe-area-inset-top, 0px) + 8px); width:calc(var(--b) * 0.62); height:calc(var(--b) * 0.62); font-size:calc(var(--b) * 0.24); border-radius:22%; }
#touch .menu { right:calc(env(safe-area-inset-right, 0px) + 8px); }
#touch .full { left:calc(env(safe-area-inset-left, 0px) + 8px); }
@media (orientation: portrait) { #touch { --b:clamp(64px, 22vmin, 112px); } }
@media (orientation: portrait) { #touch .menu, #touch .full { top:auto; bottom:calc(env(safe-area-inset-bottom, 0px) + var(--b) * 3.1); } }
`;
  var TAP = 140;
  var TouchPad = class {
    // pressed since the last read: a tap shorter than a frame still counts
    /** `changed`: called when the controls come or go (the picture is fitted again); `full`: the full screen, asked for. */
    constructor(doc, changed, full, now = () => performance.now()) {
      this.doc = doc;
      this.changed = changed;
      this.now = now;
      const style = doc.createElement("style");
      style.textContent = STYLE;
      doc.head.appendChild(style);
      const root = this.root = doc.createElement("div");
      root.id = "touch";
      const part = (name2, html = "") => {
        const e = doc.createElement("div");
        e.className = name2;
        e.innerHTML = html;
        root.appendChild(e);
        return e;
      };
      this.parts = {
        pad: part("pad", '<b class="u">&#9650;</b><b class="d">&#9660;</b><b class="l">&#9664;</b><b class="r">&#9654;</b>'),
        jump: part("jump"),
        strike: part("strike"),
        guard: part("guard"),
        charge: part("charge"),
        menu: part("menu", "&#9776;"),
        full: part("full", "&#9974;")
      };
      this.arrows = ["u", "d", "l", "r"].map((c) => this.parts.pad.querySelector("." + c));
      doc.body.appendChild(root);
      this.label();
      const win = doc.defaultView;
      if (win.matchMedia?.("(hover: none) and (pointer: coarse)").matches) this.show(true);
      win.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch") this.show(true);
      }, true);
      win.addEventListener("keydown", () => this.show(false));
      const at = (e) => ({ x: e.clientX, y: e.clientY });
      const inside = (el, p) => {
        const r = el.getBoundingClientRect();
        return p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
      };
      root.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        const p = at(e);
        if (inside(this.parts.menu, p)) {
          this.menuUntil = this.now() + TAP;
          return;
        }
        if (inside(this.parts.full, p)) {
          full();
          return;
        }
        this.fingers.set(e.pointerId, { ...p, on: p.x < win.innerWidth * 0.45 ? "pad" : "buttons" });
        this.light();
      });
      root.addEventListener("pointermove", (e) => {
        const f = this.fingers.get(e.pointerId);
        if (f) {
          e.preventDefault();
          Object.assign(f, at(e));
          this.light();
        }
      });
      const lift = (e) => {
        if (this.fingers.delete(e.pointerId)) this.light();
      };
      root.addEventListener("pointerup", lift);
      root.addEventListener("pointercancel", lift);
      root.addEventListener("contextmenu", (e) => e.preventDefault());
      root.addEventListener("gesturestart", (e) => e.preventDefault());
      const drop = () => {
        this.fingers.clear();
        this.menuUntil = 0;
        this.light();
      };
      win.addEventListener("blur", drop);
      doc.addEventListener("visibilitychange", drop);
    }
    doc;
    changed;
    now;
    /** Whether the controls are shown: the screen was touched last, not the keyboard. */
    active = false;
    mode = "play";
    fingers = /* @__PURE__ */ new Map();
    root;
    parts;
    arrows;
    menuUntil = 0;
    tapped = /* @__PURE__ */ new Set();
    show(on) {
      if (on === this.active) return;
      this.active = on;
      this.doc.documentElement.classList.toggle("touch", on);
      if (!on) {
        this.fingers.clear();
        this.tapped.clear();
      }
      this.changed();
    }
    /** What the buttons are for from now on. */
    setMode(mode) {
      if (mode === this.mode) return;
      this.mode = mode;
      this.label();
      this.light();
    }
    label() {
      const [jump, strike, guard, charge] = LABELS[this.mode];
      for (const [el, words] of [[this.parts.jump, jump], [this.parts.strike, strike], [this.parts.guard, guard], [this.parts.charge, charge]]) {
        el.textContent = words;
        el.classList.toggle("gone", !words);
      }
    }
    /** Where the controls are on the screen now. */
    layout() {
      const circle = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
      };
      return { pad: circle(this.parts.pad), jump: circle(this.parts.jump), strike: circle(this.parts.strike), guard: circle(this.parts.guard), charge: circle(this.parts.charge) };
    }
    /** The gamepad the fingers make now, or none while the controls are not shown. Call once a frame. */
    read() {
      if (!this.active) return null;
      const pad = padFromFingers([...this.fingers.values()], this.layout(), this.mode, this.now() < this.menuUntil);
      const buttons = pad.buttons.map((b, i) => ({ pressed: b.pressed || this.tapped.has(i) }));
      this.tapped.clear();
      return { ...pad, buttons };
    }
    // What is pressed is lit, so that the thumb knows it without looking.
    light() {
      if (!this.active) return;
      const pad = padFromFingers([...this.fingers.values()], this.layout(), this.mode), on = (i) => pad.buttons[i].pressed;
      pad.buttons.forEach((b, i) => {
        if (b.pressed) this.tapped.add(i);
      });
      this.parts.jump.classList.toggle("on", on(A));
      this.parts.strike.classList.toggle("on", on(X) || on(B));
      this.parts.guard.classList.toggle("on", on(SHOULDER));
      this.parts.charge.classList.toggle("on", on(Y) || on(START));
      [UP4, DOWN3, LEFT2, RIGHT2].forEach((b, i) => this.arrows[i].classList.toggle("on", on(b)));
    }
  };

  // src/render/overture.ts
  var FIRE4 = ["#fff3c4", "#ffc93c", "#ff8a2a", "#e0401c"];
  var BLACK = "#06050d";
  var RIM = "#23264f";
  var hash6 = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  var clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  var FIRST = 2.45;
  var LIFT = 0.7;
  var TILT = 34;
  var TILTING = 2.6;
  var BREATH = { every: 12.5, lasts: 1.9, from: 8 };
  var breathAt = (t) => {
    if (t < BREATH.from) return 0;
    const u = (t - BREATH.from) % BREATH.every;
    return u < BREATH.lasts ? Math.sin(Math.PI * u / BREATH.lasts) : 0;
  };
  var CROWS = { burst: 11, every: 15, from: 14 };
  function overtureSounds(before, now) {
    const out = [], passed = (at) => before < at && now >= at;
    if (passed(FIRST + 0.15)) out.push("caw");
    if (passed(FIRST + 0.5)) out.push("caw");
    if (passed(FIRST + 1.9)) out.push("bell");
    for (let k = 0; k < 40; k++) {
      if (passed(BREATH.from + k * BREATH.every + 0.1)) out.push("breath");
      if (passed(CROWS.from + k * CROWS.every)) out.push("caw");
    }
    return out;
  }
  var blacks = /* @__PURE__ */ new WeakMap();
  function black(pic) {
    const made2 = blacks.get(pic);
    if (made2) return made2;
    const p = pic, c = Object.assign(document.createElement("canvas"), { width: p.width, height: p.height }), k = c.getContext("2d");
    k.drawImage(pic, 0, 0);
    k.globalCompositeOperation = "source-atop";
    k.fillStyle = BLACK;
    k.fillRect(0, 0, c.width, c.height);
    blacks.set(pic, c);
    return c;
  }
  function drawOverture(g2, t, storm, pics) {
    g2.setTransform(1, 0, 0, 1, 0, 0);
    const R = (x, y, w, h, c) => {
      g2.fillStyle = c;
      g2.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const cam = Math.sin(t * 0.15) * 56;
    const SLIDE = { stars: 0.04, moon: 0.08, clouds: 0.16, demon: 0.3, church: 0.42, mist: 0.6, near: 1 };
    const plane = (share) => -Math.round(cam * share);
    const flash = storm.flash, glow = Math.max(storm.glow, flash);
    const sky = g2.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, "#04050d");
    sky.addColorStop(0.55, "#0f1436");
    sky.addColorStop(1, "#2b2350");
    g2.fillStyle = sky;
    g2.fillRect(0, 0, VIEW_W, VIEW_H);
    for (let i = 0; i < 90; i++) {
      const x = ((hash6(i, 1) * (VIEW_W + 20) + plane(SLIDE.stars)) % VIEW_W + VIEW_W) % VIEW_W, y = hash6(i, 2) * 230;
      const tw = 0.4 + 0.6 * Math.sin(t * (0.8 + hash6(i, 3) * 2) + i);
      R(x, y, hash6(i, 4) > 0.9 ? 2 : 1, 1, `rgba(215,225,255,${(0.25 + 0.6 * tw * hash6(i, 5)).toFixed(3)})`);
    }
    const up = clamp((t - FIRST) / TILTING), tilt = Math.round(TILT * (1 - up * up * (3 - 2 * up)));
    g2.save();
    g2.translate(0, tilt);
    const breath = breathAt(t);
    const mx = 316 + plane(SLIDE.moon), my = 172;
    const halo = g2.createRadialGradient(mx, my, 20, mx, my, 150);
    halo.addColorStop(0, "rgba(170,190,255,0.3)");
    halo.addColorStop(1, "rgba(170,190,255,0)");
    g2.fillStyle = halo;
    g2.fillRect(mx - 150, my - 150, 300, 300);
    for (let dy2 = -36; dy2 <= 36; dy2++) {
      const half = Math.round(Math.sqrt(36 * 36 - dy2 * dy2));
      R(mx - half, my + dy2, half * 2, 1, "#dfe6ff");
    }
    for (const [cx, cy, cr] of [[-12, -10, 7], [9, 6, 9], [-4, 16, 5], [14, -16, 4]]) for (let dy2 = -cr; dy2 <= cr; dy2++) {
      const half = Math.round(Math.sqrt(cr * cr - dy2 * dy2));
      R(mx + cx - half, my + cy + dy2, half * 2, 1, "#bcc6ee");
    }
    if (flash > 0.01) {
      g2.fillStyle = `rgba(205,218,255,${(0.8 * flash).toFixed(3)})`;
      g2.fillRect(0, -TILT, VIEW_W, VIEW_H + TILT);
    }
    if (breath > 0.01) {
      g2.fillStyle = `rgba(70,160,255,${(0.2 * breath).toFixed(3)})`;
      g2.fillRect(0, -TILT, VIEW_W, VIEW_H + TILT);
    }
    if (storm.bolt) {
      g2.strokeStyle = "#ffffff";
      g2.lineWidth = 2;
      g2.beginPath();
      storm.bolt.main.forEach(([x, y], i) => i ? g2.lineTo(x, y) : g2.moveTo(x, y));
      g2.stroke();
      g2.lineWidth = 1;
      for (const b of storm.bolt.branches) {
        g2.beginPath();
        b.forEach(([x, y], i) => i ? g2.lineTo(x, y) : g2.moveTo(x, y));
        g2.stroke();
      }
    }
    for (let i = 0; i < 16; i++) {
      const w = 120 + hash6(i, 11) * 160, x = (hash6(i, 12) * (VIEW_W + 400) + t * (4 + hash6(i, 13) * 6)) % (VIEW_W + 400) - 200 + plane(SLIDE.clouds * (0.7 + hash6(i, 17) * 0.6)), y = -10 + hash6(i, 14) * 120;
      g2.fillStyle = `rgba(${Math.round(10 + 120 * glow + 20 * breath)},${Math.round(12 + 130 * glow + 70 * breath)},${Math.round(30 + 150 * glow + 120 * breath)},0.55)`;
      g2.beginPath();
      g2.ellipse(x, y, w / 2, 14 + hash6(i, 15) * 16, 0, 0, Math.PI * 2);
      g2.fill();
      g2.fillStyle = "rgba(5,6,14,0.6)";
      g2.beginPath();
      g2.ellipse(x + 10, y - 8, w / 2.2, 12 + hash6(i, 16) * 10, 0, 0, Math.PI * 2);
      g2.fill();
    }
    const turn = t * 0.32, depth = Math.sin(turn), dx = 470 + Math.cos(turn) * 190 + plane(SLIDE.demon), dy = 222 + depth * 10;
    const FOOT = [61, 126], EYES = [59, 48];
    const demon = () => {
      const pic = pics.demon[Math.floor(t * 8) % pics.demon.length], s = 1.25 + depth * 0.15;
      g2.save();
      g2.translate(Math.round(dx), Math.round(dy));
      g2.scale(Math.sin(turn) < 0 ? -s : s, s);
      g2.globalAlpha = clamp(0.3 + glow * 0.9);
      g2.drawImage(pic, -FOOT[0], -FOOT[1]);
      const ex = EYES[0] - FOOT[0], ey = EYES[1] - FOOT[1], burn = 0.75 + 0.25 * Math.sin(t * 5);
      g2.globalAlpha = 1;
      g2.globalCompositeOperation = "lighter";
      const eye = g2.createRadialGradient(ex, ey, 0, ex, ey, 10);
      eye.addColorStop(0, `rgba(120,230,255,${(0.6 * burn).toFixed(3)})`);
      eye.addColorStop(1, "rgba(120,230,255,0)");
      g2.fillStyle = eye;
      g2.fillRect(ex - 10, ey - 10, 20, 20);
      g2.globalCompositeOperation = "source-over";
      g2.fillStyle = "#c8f6ff";
      g2.fillRect(ex - 3, ey - 1, 2, 1);
      g2.fillRect(ex + 1, ey - 1, 2, 1);
      if (breath > 0.01) {
        g2.globalCompositeOperation = "lighter";
        const bx = ex - 4, by = ey + 9, len = 150 * breath;
        for (let k = 0; k < 9; k++) {
          const along = len * (0.15 + 0.85 * ((k / 9 + t * 2.7) % 1)), wide = 4 + along * 0.2, wob = Math.sin(t * 23 + k * 2.1) * along * 0.07;
          const fire = g2.createRadialGradient(bx - along, by + along * 0.22 + wob, 0, bx - along, by + along * 0.22 + wob, wide);
          fire.addColorStop(0, `rgba(210,250,255,${(0.75 * breath).toFixed(3)})`);
          fire.addColorStop(0.4, `rgba(90,200,255,${(0.45 * breath).toFixed(3)})`);
          fire.addColorStop(1, "rgba(40,120,255,0)");
          g2.fillStyle = fire;
          g2.fillRect(bx - along - wide, by + along * 0.22 + wob - wide, wide * 2, wide * 2);
        }
        g2.globalCompositeOperation = "source-over";
      }
      g2.restore();
    };
    demon();
    const cx0 = plane(SLIDE.church), B2 = 300;
    g2.fillStyle = BLACK;
    g2.beginPath();
    g2.moveTo(0, VIEW_H);
    g2.lineTo(0, 318);
    for (let x = 0; x <= VIEW_W; x += 8) g2.lineTo(x, B2 + 20 - 22 * Math.exp(-Math.pow((x - cx0 - 470) / 230, 2)));
    g2.lineTo(VIEW_W, VIEW_H);
    g2.closePath();
    g2.fill();
    const X2 = (x) => x + cx0;
    const spire = (x, foot, w, h) => {
      for (let i = 0; i < h; i++) {
        const half = w / 2 * (1 - i / h);
        R(X2(x) - half, foot - i - 1, Math.max(1, half * 2), 1, BLACK);
      }
      R(X2(x) - 1, foot - h - 9, 2, 9, BLACK);
      R(X2(x) - 3, foot - h - 6, 6, 2, BLACK);
    };
    const lancet = (x, y, w, h, colour, alpha) => {
      g2.globalAlpha = alpha;
      R(X2(x) - w / 2, y - h + w / 2, w, h - w / 2, colour);
      for (let i = 0; i < w / 2; i++) R(X2(x) - w / 2 + i, y - h + w / 2 - i - 1, w - i * 2, 1, colour);
      g2.globalAlpha = 1;
      R(X2(x), y - h + 2, 1, h - 2, BLACK);
    };
    R(X2(350), 232, 242, B2 - 232, BLACK);
    for (let i = 0; i < 26; i++) R(X2(346 + i * 0.4), 232 - i - 1, 250 - i * 0.8, 1, BLACK);
    for (let b = 0; b < 7; b++) {
      R(X2(356 + b * 34), 252, 6, B2 - 252, BLACK);
      R(X2(354 + b * 34), 272, 10, B2 - 272, BLACK);
    }
    R(X2(442), 128, 56, 110, BLACK);
    R(X2(438), 124, 64, 6, BLACK);
    R(X2(440), 176, 60, 3, BLACK);
    spire(470, 124, 60, 28);
    for (const sx of [446, 494]) spire(sx, 124, 10, 14);
    for (let p = 0; p < 9; p++) {
      const px = 512 + p * 9;
      if (px < 590) {
        R(X2(px), 200, 2, 8, BLACK);
        R(X2(px) - 1, 203, 4, 1, BLACK);
      }
    }
    R(X2(384), 212, 50, B2 - 212, BLACK);
    for (let i = 0; i < 26; i++) R(X2(384 + i), 212 - i - 1, 50 - i * 2, 1, BLACK);
    R(X2(408), 176, 2, 10, BLACK);
    R(X2(405), 179, 8, 2, BLACK);
    R(X2(382), 212, 3, B2 - 212, BLACK);
    R(X2(433), 212, 3, B2 - 212, BLACK);
    R(X2(350), 180, 34, 60, BLACK);
    R(X2(347), 177, 40, 5, BLACK);
    spire(367, 177, 36, 44);
    R(X2(572), 204, 20, 40, BLACK);
    spire(582, 204, 22, 28);
    for (const [x, y, h] of [[442, 130, 106], [350, 182, 56], [572, 206, 36], [384, 214, 80]]) R(X2(x), y, 1, h, RIM);
    const rose = 0.75 + 0.25 * Math.sin(t * 1.3);
    g2.save();
    g2.globalCompositeOperation = "lighter";
    const rx = X2(409), ry0 = 240, rr = 13;
    const rg = g2.createRadialGradient(rx, ry0, 2, rx, ry0, 46);
    rg.addColorStop(0, `rgba(255,150,90,${(0.55 * rose).toFixed(3)})`);
    rg.addColorStop(1, "rgba(255,120,80,0)");
    g2.fillStyle = rg;
    g2.fillRect(rx - 46, ry0 - 46, 92, 92);
    g2.restore();
    for (let ry = -rr; ry <= rr; ry++) {
      const half = Math.round(Math.sqrt(rr * rr - ry * ry));
      R(rx - half, ry0 + ry, half * 2, 1, ry < -4 ? "#ffc27a" : ry < 4 ? "#ff8f4a" : "#d85a3a");
    }
    R(rx - rr, ry0, rr * 2, 1, BLACK);
    R(rx, ry0 - rr, 1, rr * 2, BLACK);
    for (let k = -8; k <= 8; k++) {
      R(rx + k, ry0 + k, 1, 1, BLACK);
      R(rx + k, ry0 - k, 1, 1, BLACK);
    }
    for (let a = 0; a < 24; a++) R(rx + Math.round(Math.cos(a * Math.PI / 12) * 6), ry0 + Math.round(Math.sin(a * Math.PI / 12) * 6), 1, 1, BLACK);
    lancet(367, 226, 8, 24, "#ffb46a", 0.5 + 0.2 * Math.sin(t * 1.7));
    for (const bx of [458, 482]) {
      lancet(bx, 170, 12, 30, "#b0462a", 0.55 + 0.2 * Math.sin(t * 2.3 + bx));
      R(X2(bx) - 3, 152, 6, 7, BLACK);
    }
    for (let i = 0; i < 6; i++) {
      const wx = [520, 540, 560, 580, 600, 620][i] - 6, awake = clamp((t - 4.5 - i * 1.6 - hash6(i, 41) * 2) / 1.5), green = i % 3 !== 1;
      if (wx > 590) continue;
      if (green && awake > 0) {
        const pulse = awake * (0.55 + 0.45 * Math.sin(t * (1.6 + hash6(i, 43)) + i * 2));
        g2.save();
        g2.globalCompositeOperation = "lighter";
        const gg = g2.createRadialGradient(X2(wx), 262, 1, X2(wx), 262, 26);
        gg.addColorStop(0, `rgba(90,255,150,${(0.4 * pulse).toFixed(3)})`);
        gg.addColorStop(1, "rgba(90,255,150,0)");
        g2.fillStyle = gg;
        g2.fillRect(X2(wx) - 26, 236, 52, 52);
        g2.restore();
        lancet(wx, 280, 8, 30, "#5aff96", 0.35 + 0.6 * pulse);
      } else lancet(wx, 280, 8, 30, "#3a4a8a", 0.5);
    }
    const door = 0.7 + 0.3 * Math.sin(t * 2.1) * Math.sin(t * 0.7);
    g2.save();
    g2.globalCompositeOperation = "lighter";
    const dg = g2.createRadialGradient(X2(366), 294, 1, X2(366), 294, 40);
    dg.addColorStop(0, `rgba(255,170,80,${(0.45 * door).toFixed(3)})`);
    dg.addColorStop(1, "rgba(255,140,60,0)");
    g2.fillStyle = dg;
    g2.fillRect(X2(366) - 40, 254, 80, 80);
    g2.restore();
    lancet(366, 300, 8, 20, "#ffc27a", 0.6 + 0.3 * door);
    R(X2(366) - 4, 282, 3, 18, BLACK);
    g2.globalAlpha = 0.25 * door;
    g2.fillStyle = "#ffb46a";
    g2.beginPath();
    g2.moveTo(X2(363), 300);
    g2.lineTo(X2(370), 300);
    g2.lineTo(X2(352), 318);
    g2.lineTo(X2(318), 318);
    g2.closePath();
    g2.fill();
    g2.globalAlpha = 1;
    for (let i = 0; i < 9; i++) {
      const wx = 196 + i * 17 + hash6(i, 81) * 8, x = wx + cx0, y = B2 + 22 - 22 * Math.exp(-Math.pow((wx - 470) / 230, 2)) + 3 + hash6(i, 82) * 6;
      const fl = 0.6 + 0.4 * Math.sin(t * (7 + hash6(i, 83) * 5) + i * 3);
      g2.save();
      g2.globalCompositeOperation = "lighter";
      const cg = g2.createRadialGradient(x, y - 3, 0, x, y - 3, 9);
      cg.addColorStop(0, `rgba(255,180,90,${(0.45 * fl).toFixed(3)})`);
      cg.addColorStop(1, "rgba(255,150,70,0)");
      g2.fillStyle = cg;
      g2.fillRect(x - 9, y - 12, 18, 18);
      g2.restore();
      R(x, y - 3, 2, 3, "#d8cfc0");
      R(x, y - 6, 2, 3, fl > 0.75 ? "#fff3c4" : "#ffc93c");
    }
    for (let i = 0; i < 26; i++) {
      const wx = 150 + hash6(i, 51) * 540, x = wx + cx0, y = B2 + 22 - 22 * Math.exp(-Math.pow((wx - 470) / 230, 2)) + 2, tall = 5 + Math.floor(hash6(i, 52) * 6);
      if (wx > 330 && wx < 600 && hash6(i, 53) < 0.6) continue;
      R(x, y - tall, 2, tall, BLACK);
      if (hash6(i, 54) < 0.6) R(x - 2, y - tall + 2, 6, 2, BLACK);
      else R(x - 1, y - tall, 4, 2, BLACK);
    }
    for (let i = 0; i < 5; i++) {
      const mxx = (hash6(i, 61) * 900 + t * (5 + i * 2)) % 900 - 130 + plane(SLIDE.mist), mist = g2.createRadialGradient(mxx, 304, 4, mxx, 304, 130);
      mist.addColorStop(0, `rgba(150,165,225,${(0.1 + 0.25 * glow).toFixed(3)})`);
      mist.addColorStop(1, "rgba(150,165,225,0)");
      g2.save();
      g2.translate(0, 304);
      g2.scale(1, 0.22);
      g2.translate(0, -304);
      g2.fillStyle = mist;
      g2.fillRect(mxx - 130, 174, 260, 260);
      g2.restore();
    }
    const crow = (x, y, beat, big) => {
      const upw = Math.sin(beat) > 0, w = big ? 4 : 3;
      R(x - 1, y, 3, 2, BLACK);
      R(x + 2, y, 1, 1, BLACK);
      R(x - w - 1, y + (upw ? -2 : 1), w, 1, BLACK);
      R(x + 2, y + (upw ? -2 : 1), w, 1, BLACK);
      R(x - w + 1, y + (upw ? -1 : 0), 2, 1, BLACK);
      R(x + 1, y + (upw ? -1 : 0), 2, 1, BLACK);
    };
    for (let i = 0; i < CROWS.burst; i++) {
      const u = (t - FIRST - hash6(i, 91) * 0.5) / (3.4 + hash6(i, 92) * 2.2);
      if (u <= 0 || u >= 1) continue;
      const x = 70 + hash6(i, 93) * 90 + u * (470 + hash6(i, 94) * 260) + plane(0.5), y = 150 + hash6(i, 95) * 60 - Math.sin(u * 2.2) * (70 + hash6(i, 96) * 50);
      crow(Math.round(x), Math.round(y), t * 16 + i * 2, hash6(i, 97) > 0.5);
    }
    for (let k = 0; k < 3; k++) {
      const since = (t - CROWS.from) % CROWS.every, u = (since - k * 0.5) / 6.5;
      if (t < CROWS.from || u <= 0 || u >= 1) continue;
      crow(Math.round(-20 + u * (VIEW_W + 40) + plane(0.5)), Math.round(120 + k * 14 + Math.sin(u * 5 + k) * 18), t * 14 + k * 2, k === 0);
    }
    g2.restore();
    const unseen = (t < FIRST ? 1 : clamp(1 - (t - FIRST) / LIFT)) * (1 - clamp(glow * 1.6));
    if (unseen > 0.01) {
      g2.fillStyle = `rgba(3,3,9,${(0.93 * unseen).toFixed(3)})`;
      g2.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    const near = plane(SLIDE.near), smooth = g2.imageSmoothingEnabled;
    g2.imageSmoothingEnabled = false;
    const tree0 = black(pics.trees[0]), tree1 = black(pics.trees[1]);
    g2.drawImage(tree0, -70 + near, 360 - tree0.height * 2 + 26, tree0.width * 2, tree0.height * 2);
    g2.drawImage(tree1, 500 + near, 360 - tree1.height * 2 + 40, tree1.width * 2, tree1.height * 2);
    pics.stones.forEach((s, i) => {
      const pic = black(s), x = [214, 262, 560, 318][i % 4] + near, y = [344, 352, 350, 356][i % 4];
      g2.drawImage(pic, x, y - pic.height * 2 + 8, pic.width * 2, pic.height * 2);
    });
    g2.imageSmoothingEnabled = smooth;
    hero(g2, t, pics.monk, clamp(t / 0.9), near);
    for (let i = 0; i < 12; i++) {
      const speed = 150 + hash6(i, 101) * 190, span = VIEW_W + 240, x = (t * speed + hash6(i, 102) * span) % span - 120 + plane(1.6);
      const y = 180 + hash6(i, 103) * 170 + Math.sin(t * (1.3 + hash6(i, 104)) + i) * 26, turnOver = Math.floor(t * 9 + i) % 3;
      g2.fillStyle = hash6(i, 105) > 0.5 ? "#3a1c0c" : "#5a2e12";
      if (turnOver === 0) g2.fillRect(Math.round(x), Math.round(y), 4, 2);
      else if (turnOver === 1) g2.fillRect(Math.round(x), Math.round(y), 3, 3);
      else g2.fillRect(Math.round(x + 1), Math.round(y - 1), 2, 4);
    }
    if (flash > 0.01) {
      g2.save();
      g2.globalCompositeOperation = "lighter";
      g2.fillStyle = `rgba(110,130,200,${(0.12 * flash).toFixed(3)})`;
      g2.fillRect(0, 0, VIEW_W, VIEW_H);
      g2.restore();
    }
    g2.fillStyle = `rgba(190,205,255,${(0.16 + 0.3 * glow).toFixed(3)})`;
    for (let i = 0; i < 110; i++) {
      const speed = 620 + hash6(i, 71) * 260, span = VIEW_H + 60, y = (t * speed + hash6(i, 72) * span) % span - 30, x = (hash6(i, 73) * (VIEW_W + 160) + y * 0.32 + t * 40) % (VIEW_W + 160) - 80;
      for (let k = 0; k < 4; k++) g2.fillRect(Math.round(x + k), Math.round(y + k * 3), 1, 3);
    }
    void FIRE4;
  }

  // src/sim/demo.ts
  function makeDemoMind() {
    return { t: 0, target: "", giveUp: /* @__PURE__ */ new Map(), lastX: 0, lastY: 0, still: 0, blowT: 0 };
  }
  var STUCK = 3.5;
  var GIVE_UP = 12;
  var NEAR2 = 70;
  var HIGH = 30;
  var STRIKE = 36;
  var BLOW_EVERY = 0.3;
  function there(f) {
    if (f.dead > 0 || f.ko > 0) return false;
    switch (f.kind) {
      case "shade":
      case "ghoul":
      case "hound":
        return true;
      case "skeleton":
        return f.rise <= 0.5;
      case "drowned":
        return f.mode === "walk" || f.mode === "stagger";
      case "crow":
        return f.mode !== "perch";
      case "skull":
        return f.mode !== "out";
      default:
        return false;
    }
  }
  function floorUnder(w, x, y) {
    const col = Math.floor(x / TILE);
    for (let r = Math.max(0, Math.floor(y / TILE)); r < w.grid.rows; r++) if (w.grid.floorAt(col, r)) return r;
    return Math.floor(y / TILE);
  }
  function demoControls(w, m, dt) {
    m.t += dt;
    m.blowT -= dt;
    const h = w.hero, hx = centreX(h), hf = feetY(h);
    for (const [k, until] of m.giveUp) if (until < m.t) m.giveUp.delete(k);
    if (Math.abs(h.x - m.lastX) + Math.abs(h.y - m.lastY) > 10) {
      m.lastX = h.x;
      m.lastY = h.y;
      m.still = 0;
    } else m.still += dt;
    const foe = w.foes.filter((f) => there(f) && Math.abs(centreX(f) - hx) < NEAR2 && Math.abs(feetY(f) - hf) < HIGH).sort((a, b) => Math.abs(centreX(a) - hx) - Math.abs(centreX(b) - hx))[0];
    if (foe && h.onGround && !h.climbing) {
      m.still = 0;
      const dx2 = centreX(foe) - hx, dir = dx2 >= 0 ? 1 : -1;
      if (foe.kind === "shade" && foe.windup > 0 && Math.abs(dx2) < 50) {
        h.facing = dir;
        return { ...NO_CONTROLS, guard: true };
      }
      if (Math.abs(dx2) > STRIKE) return { ...NO_CONTROLS, x: dir };
      h.facing = dir;
      if (m.blowT <= 0) {
        m.blowT = BLOW_EVERY;
        return { ...NO_CONTROLS, attackPressed: true };
      }
      return NO_CONTROLS;
    }
    if (m.still > STUCK && m.target) {
      m.giveUp.set(m.target, m.t + GIVE_UP);
      m.target = "";
      m.still = 0;
    }
    let goal = null, best = Infinity;
    w.embers.forEach((e, i) => {
      const key = "ember " + i;
      if (e.taken || m.giveUp.has(key)) return;
      const cost = Math.abs(e.x - hx) + Math.abs(e.y - hf) * 2;
      if (cost < best) {
        best = cost;
        goal = { key, x: e.x, y: e.y };
      }
    });
    w.braziers.forEach((b, i) => {
      const key = "brazier " + i;
      if (b.lit || m.giveUp.has(key)) return;
      const cost = Math.abs(b.x - hx) + Math.abs(b.y - hf) * 2;
      if (cost < best) {
        best = cost;
        goal = { key, x: b.x, y: b.y - 1 };
      }
    });
    if (!goal && w.door && !m.giveUp.has("door")) goal = { key: "door", x: w.door.x + w.door.w / 2, y: w.door.y + w.door.h - 1 };
    if (!goal) return NO_CONTROLS;
    const g2 = goal;
    m.target = g2.key;
    const row = floorUnder(w, g2.x, g2.y), dx = g2.x - hx;
    if (h.onGround && !h.climbing && h.lastFloor === row && Math.abs(dx) < 26) {
      const above = hf - g2.y > 34 && Math.abs(dx) < 10;
      return { ...NO_CONTROLS, x: Math.abs(dx) > 3 ? dx > 0 ? 1 : -1 : 0, jump: above, jumpPressed: above };
    }
    const mark = makeActor("hero", g2.x, row * TILE);
    mark.lastFloor = row;
    mark.onGround = true;
    mark.invul = 1;
    return thinkShade(h, mark, w.grid, true);
  }

  // src/main.ts
  var canvas = document.getElementById("screen");
  var wrap = document.getElementById("wrap");
  var status = document.getElementById("status");
  var g = canvas.getContext("2d");
  var glass = document.getElementById("glass");
  var tube = glass ? new Tube(glass, canvas) : null;
  var sound = new Sound();
  function screenAs(screen) {
    const glassed = screen !== "sharp" && !!tube?.ok;
    if (glassed) tube.show(screen);
    wrap.classList.toggle("tube", glassed);
    wrap.classList.toggle("crt", screen === "tube" && !tube?.ok);
  }
  var touch = null;
  var input = new Input(window, () => [...navigator.getGamepads ? navigator.getGamepads() : [], touch?.read() ?? null]);
  function fit() {
    const help = document.fullscreenElement || touch?.active ? 0 : document.getElementById("help").offsetHeight + 30;
    const scale = (touch?.active ? touchScale : fitScale)(window.innerWidth, window.innerHeight - help, window.devicePixelRatio || 1);
    canvas.style.width = VIEW_W * scale + "px";
    canvas.style.height = VIEW_H * scale + "px";
    wrap.style.setProperty("--px", scale + "px");
    const dpr = window.devicePixelRatio || 1;
    if (glass) {
      glass.style.width = canvas.style.width;
      glass.style.height = canvas.style.height;
    }
    tube?.resize(Math.round(VIEW_W * scale * dpr), Math.round(VIEW_H * scale * dpr));
  }
  window.addEventListener("resize", fit);
  document.addEventListener("fullscreenchange", fit);
  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {
    });
    else wrap.requestFullscreen?.().catch(() => {
    });
  }
  canvas.addEventListener("dblclick", () => {
    if (!touch?.active) toggleFull();
  });
  touch = new TouchPad(document, fit, toggleFull);
  window.addEventListener("pointerdown", () => sound.unlock());
  window.addEventListener("gamepadconnected", (e) => {
    status.textContent = "gamepad: " + e.gamepad.id.replace(/\s*\(.*\)\s*/g, "");
  });
  window.addEventListener("gamepaddisconnected", () => {
    status.textContent = "gamepad unplugged";
  });
  function showError(title, err) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#0a0814";
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    centered(g, title, 160, "#ff7a6a", 4);
    centered(g, "SEE THE MESSAGE UNDER THE PICTURE", 200, "#9d93b8");
    status.textContent = err instanceof Error ? err.message : String(err);
  }
  var IDLE = 25;
  var DEMO_LENGTH = 40;
  keyboard.letters = moveLetters(null, navigator.language);
  navigator.keyboard?.getLayoutMap?.().then((layout) => {
    keyboard.letters = moveLetters(layout, navigator.language);
  }).catch(() => {
  });
  function run(assets, levels) {
    const asked = firstLevel(location.search, levels.length);
    const place = levels[titleLevel(levels)];
    const sceneryWorld = new World(place);
    const scenery = new Stage(sceneryWorld, assets, [], { title: "", lines: [] }, true);
    const endPlace = levels[levels.length - 1].settings.skyline ? levels[levels.length - 1] : place;
    let ending = scenery;
    let scene = "title", sceneT = 0, tally = NO_RUN;
    let index = 0;
    let world = null, stage = null;
    let recorder = new Recorder();
    let last = 0, bank = 0, clock = 0, paused = false;
    let lastLevel = -1;
    let comingIn = false;
    let leftLevel = false;
    let lighting = null;
    let letGo = false;
    const trial = testMode(location.search);
    const board = new Board(trial ? apart(browserStore()) : browserStore());
    if (trial) seedBoard(board, ["run", ...levels.map((l) => l.settings.name)]);
    let fromTitle = false;
    let cheat = false;
    let collisions = false;
    let levelCheated = false, runCheated = false;
    let levelEased = false, runEased = false;
    let result = null;
    let naming = null;
    let endLines = [], endNote = null;
    const store = browserStore();
    let settings = loadOptions(store, !!touch?.active);
    let options = null;
    const pauseMenu = new PauseMenu();
    const hintsSeen = /* @__PURE__ */ new Set();
    let hint = null;
    const demoLevels = levels.map((l, i) => l.settings.demo ? i : -1).filter((i) => i >= 0);
    let demoTurn = 0, demoT = 0, idleT = 0, mind = null;
    const ashen = () => settings.blood === "ash";
    sound.setLevels(settings.music, settings.sounds);
    screenAs(settings.screen);
    scenery.ash = ashen();
    let reached = reachedFrom(store.get(REACHED_KEY), levels.length);
    let startAt = 0;
    const keeps = asked === null && !trial;
    const apply = (o, changed) => {
      settings = { ...o };
      saveOptions(store, settings);
      if (changed === "music" && !sound.musicOn) sound.toggleMusic();
      sound.setLevels(settings.music, settings.sounds);
      screenAs(settings.screen);
      for (const st of [stage, scenery, ending]) if (st) st.ash = ashen();
      if (world) {
        world.mercy = settings.difficulty === "easy" ? 0.5 : 1;
        if (world.mercy < 1) {
          levelEased = true;
          runEased = true;
        }
      }
      if (changed === "sounds") sound.play("hit");
      if (changed === "view") seeAs(settings.view);
    };
    const tunes = jukebox(TITLE_TUNE, levels.map((l) => l.settings));
    let ownTune = null;
    const openOptions = () => new OptionsMenu(settings, tunes, Math.max(0, tunes.findIndex((t) => t.tune === sound.tuneName)));
    const pages = [null, "controls", { title: "BEST RUNS", key: "run" }, ...levels.map((l) => ({ title: l.settings.title, key: l.settings.name }))];
    const titleMonk = { idle: [1, 2, 3, 4].map((n) => assets.image("monk/idle" + n)), dark: [1, 2, 3, 4].map((n) => assets.image("shadow/idle" + n)) };
    const overture = {
      monk: titleMonk,
      demon: [1, 2, 3, 4, 5, 6].map((n) => assets.image("shadow-demon/idle/" + n)),
      trees: [assets.image("cemetery/tree-3"), assets.image("cemetery/tree-1")],
      stones: [1, 2, 3, 4].map((n) => assets.image("cemetery/stone-" + n))
    };
    let titleStorm = new Storm();
    const leave = () => {
      if (world) tally = addRun(tally, world);
      world = null;
      stage = null;
    };
    const start = (i, demo = false) => {
      leave();
      index = i;
      scene = demo ? "demo" : "play";
      if (keeps && !demo && i > reached) {
        reached = i;
        store.set(REACHED_KEY, String(i));
      }
      const level = levels[i];
      world = new World(level);
      world.invincible = cheat;
      levelCheated = cheat;
      runCheated ||= cheat;
      world.mercy = settings.difficulty === "easy" ? 0.5 : 1;
      levelEased = world.mercy < 1;
      runEased ||= levelEased;
      result = null;
      naming = null;
      const boss = !!world.boss, beast = !!world.beast;
      stage = new Stage(world, assets, openingWords(level.settings.title, boss ? "boss" : beast ? "beast" : world.fall ? "fall" : world.braziers.length ? "fires" : ""), wonWords(i, levels.length, boss || beast, beast ? "BEAST SLAIN" : "DEMON SLAIN"));
      stage.ash = ashen();
      recorder = new Recorder();
      stage.rival = settings.rival && !demo ? bestRun(store, level.settings.name) : null;
      hint = stage.rival && settings.hints ? { text: "THE PALE LIGHT IS YOUR BEST RUN", t: 0 } : null;
      if (demo) {
        world.invincible = true;
        levelCheated = true;
        stage.demo = true;
        mind = makeDemoMind();
        demoT = 0;
      }
      if (!demo) sound.setMusic(level.settings.music, level.settings.intro);
      sound.setPlace({ rain: level.settings.rain, drips: level.settings.water > 0 });
      const next = levels[i + 1]?.settings;
      sound.preload([level.settings.music, level.settings.intro, next ? next.music : endPlace.settings.ending || place.settings.music, next?.intro ?? ""].filter(Boolean));
      paused = false;
      sound.hush(false);
      bank = 0;
      world.waiting = !demo;
      letGo = false;
      lighting = null;
      leftLevel = true;
      if (!demo && i !== lastLevel) comingIn = true;
      if (!demo) lastLevel = i;
    };
    const show = (s) => {
      lastLevel = -1;
      if (s === "credits") {
        scene = s;
        sceneT = 0;
        return;
      }
      leave();
      scene = s;
      sceneT = 0;
      naming = null;
      endNote = null;
      if (s === "title") titleStorm = new Storm();
      if (s === "end") {
        const counts = fromTitle && !runCheated && !runEased, at = counts ? board.place("run", tally.time) : null;
        endLines = endWords(tally, counts ? { best: board.best("run") ?? tally.time, isNew: at === 0 } : void 0, !ashen());
        if (at !== null) naming = { name: new Initials(board.lastName), key: "run", time: tally.time };
      }
      if (s === "end" && endPlace !== place) {
        ending = new Stage(new World(endPlace), assets, [], { title: "", lines: [] }, true);
        ending.dawn();
        ending.ash = ashen();
      }
      const where = s === "end" ? endPlace : place, st = s === "end" ? ending : scenery;
      st.look(...panAim(0, where.width, where.height), true);
      sound.setMusic(s === "end" ? endPlace.settings.ending || place.settings.music : TITLE_TUNE);
      sound.setPlace({ rain: s === "title", drips: false });
      sound.setUnder(false);
      sound.preload((s === "title" ? [TITLE_TUNE, levels[0].settings.music] : [endPlace.settings.ending || place.settings.music, TITLE_TUNE]).filter(Boolean));
      paused = false;
      sound.hush(false);
    };
    const startDemo = () => {
      if (demoLevels.length) start(demoLevels[demoTurn++ % demoLevels.length], true);
      idleT = 0;
    };
    if (asked === null) show("title");
    else {
      fromTitle = false;
      start(asked);
    }
    if (new URLSearchParams(location.search).get("light") === "canvas") lightMode.gl = false;
    let relief = null;
    const comeIn = (st) => {
      if (!relief) {
        try {
          relief = new Relief(document.getElementById("tube"));
        } catch (err) {
          console.warn("no relief:", err);
          return;
        }
      }
      if (relief.ok) lighting = st.lightRoom(relief.layers);
    };
    function seeAs(view) {
      if (view === "relief" && !relief) {
        try {
          relief = new Relief(document.getElementById("tube"));
        } catch (err) {
          console.warn("no relief:", err);
          return;
        }
      }
      if (relief) relief.on = view === "relief";
    }
    window.addEventListener("keydown", (e) => {
      if (e.code !== "KeyU" || e.repeat) return;
      lightMode.bumps = !lightMode.bumps;
      hint = { text: lightMode.bumps ? "STONE UNDER THE LAMPS: ON" : "STONE UNDER THE LAMPS: OFF", t: 0 };
    });
    window.addEventListener("keydown", (e) => {
      if (e.code !== "KeyB" || e.repeat || options || naming) return;
      apply({ ...settings, view: settings.view === "relief" ? "flat" : "relief" }, "view");
      hint = { text: settings.view === "relief" ? "RELIEF" : "FLAT", t: 0 };
    });
    if (settings.view === "relief") seeAs("relief");
    window.addEventListener("keydown", (e) => {
      if (e.code !== "KeyT" || e.repeat) return;
      lightMode.gl = !lightMode.gl;
      hint = { text: lightMode.gl ? "LIGHT: GRAPHICS CARD" : "LIGHT: CANVAS", t: 0 };
    });
    window.__game = { direct: (pose) => {
      if (relief) relief.directed = pose;
    }, get film() {
      return relief?.cinema ?? null;
    }, get clock() {
      return clock;
    }, lightMode, probe, relief: (on) => {
      if (!relief) relief = new Relief(document.getElementById("tube"));
      relief.on = on;
      return relief;
    }, version: VERSION, get titleStorm() {
      return titleStorm;
    }, get hints() {
      return [...hintsSeen];
    }, demo: startDemo, get pauseAt() {
      return pauseMenu.line;
    }, get reached() {
      return reached;
    }, get startAt() {
      return startAt;
    }, get options() {
      return options;
    }, get settings() {
      return settings;
    }, get world() {
      return world;
    }, get scene() {
      return scene;
    }, get detail() {
      return detail.level;
    }, get paused() {
      return paused;
    }, get level() {
      return index;
    }, get run() {
      return tally;
    }, get stage() {
      return stage;
    }, get naming() {
      return naming;
    }, board, scenery, sound, start };
    const showScene = (c, elapsed) => {
      const dt = Math.min(MAX_FRAME, Math.max(0, elapsed));
      sceneT += dt;
      clock += dt;
      const go2 = c.jumpPressed || c.restartPressed;
      const offer = scene === "title" ? startWords(reached, levels[reached].settings.title) : null;
      if (offer) {
        for (const k of c.typed) {
          if (k === "ArrowUp" || k === "z" || k === "w") startAt = 0;
          else if (k === "ArrowDown" || k === "s") startAt = 1;
        }
        if (c.pad.up) startAt = 0;
        if (c.pad.down) startAt = 1;
      }
      if (scene === "title") {
        idleT = c.any || options ? 0 : idleT + dt;
        if (idleT > IDLE && !trial) {
          startDemo();
          return;
        }
      }
      if (scene === "title" && go2) {
        tally = NO_RUN;
        runCheated = cheat;
        runEased = false;
        hintsSeen.clear();
        if (offer && startAt === 0) {
          fromTitle = false;
          start(reached);
        } else {
          fromTitle = true;
          start(0);
        }
        return;
      }
      if (scene === "end" && go2 && sceneT > 1.5 && !naming) {
        show("credits");
        return;
      }
      if (scene === "credits" && (go2 && sceneT > 1 || sceneT > creditsLength() + 8)) {
        show("title");
        return;
      }
      const after = scene === "end" || scene === "credits";
      if (after) {
        ending.look(...panAim(sceneT, endPlace.width, endPlace.height));
        ending.update(dt);
        for (const name2 of ending.heard()) sound.play(name2);
        ending.draw(g, clock, false);
      } else {
        if (titleStorm.update(dt).thunder) sound.play("thunder");
        for (const name2 of overtureSounds(sceneT - dt, sceneT)) sound.play(name2);
        drawOverture(g, sceneT, titleStorm, overture);
      }
      if (scene === "title") {
        const page = pages[titlePage(sceneT, pages.length)];
        const offer2 = startWords(reached, levels[reached].settings.title);
        drawTitle(g, sceneT, page === "controls" ? page : page && { title: page.title, entries: board.table(page.key) }, options, sound.musicOn, offer2 && { lines: offer2, at: startAt }, titleMonk);
      } else if (scene === "credits") drawCredits(g, sceneT);
      else drawEnd(g, sceneT, endLines, naming?.name ?? null, endNote);
      if (trial) text(g, "TEST  RECORDS APART", 8, 8, "#ff8a2a");
    };
    const play = (w, st, c, elapsed) => {
      if (trial && c.winPressed && w.state === "play") {
        w.clock = 15 + Math.random() * 120;
        w.state = "won";
        sound.play("win");
      }
      if (c.pausePressed && w.state === "play") {
        paused = !paused;
        sound.hush(paused);
        pauseMenu.line = 0;
      }
      if (c.restartPressed) {
        start(index);
        return;
      }
      if (w.state !== "play" && w.slow <= 0 && c.jumpPressed && !naming) {
        const next = w.state === "won" ? afterWin(index, levels.length) : index;
        if (next === "end") show("end");
        else start(next);
        return;
      }
      if (w.waiting && !letGo) {
        if (c.x === 0 && !c.up && !c.down && !c.jump && !c.guard) letGo = true;
        Object.assign(c, { x: 0, up: false, down: false, jump: false, guard: false, jumpPressed: false, attackPressed: false, specialPressed: false });
      }
      if (!paused) {
        const rate = w.slow > 0 && w.hitStop <= 0 ? SLOW_RATE : 1;
        const due = stepsFor(elapsed * rate, bank);
        bank = due.bank;
        for (let i = 0; i < due.steps; i++) {
          const events = w.step(i === 0 ? c : { ...c, jumpPressed: false, attackPressed: false, specialPressed: false });
          st.apply(events);
          for (const e of events) if (e.type === "sound") sound.play(e.name);
          st.update(STEP);
          for (const name2 of st.heard()) sound.play(name2);
          clock += STEP;
        }
      }
      if (w.state === "play" && scene === "play") recorder.sample(w.clock, st.heroPose(clock));
      if (w.state === "won" && !result) {
        if (scene === "play" && !levelCheated) keepBest(store, w.level.settings.name, { time: w.clock, poses: recorder.poses });
        const key = w.level.settings.name, at = levelCheated || levelEased ? null : board.place(key, w.clock);
        result = { time: w.clock, best: board.best(key), place: at, cheated: levelCheated, easy: levelEased };
        if (at !== null) naming = { name: new Initials(board.lastName), key, time: w.clock };
        st.setResult(result, naming?.name ?? null);
      }
      st.collisions = collisions;
      st.pauseAt = pauseMenu.line;
      if (leftLevel) {
        leftLevel = false;
        if (relief) relief.cinema = null;
      }
      if (comingIn) {
        comingIn = false;
        lighting = null;
        comeIn(st);
      }
      if (w.state === "won" && scene === "play" && relief?.ok && !relief.cinema?.out && !lighting?.out) lighting = { ...st.lightRoom(relief.layers), out: true };
      if (lighting && relief && lighting.step()) {
        if (lighting.out) relief.goOut(lighting.room);
        else relief.comeIn(lighting.room);
        lighting = null;
      }
      st.layers = relief && relief.ok && relief.wants(st.closing) ? relief.layers : null;
      st.filming = !!st.layers && !!relief?.cinema;
      if (relief?.cinema && !relief.cinema.out && c.any && relief.cinema.t > 0.3) relief.cinema.hurry = true;
      if (hint && !paused && !w.waiting) {
        hint.t += elapsed;
        if (hint.t > HINT_TIME) hint = null;
      }
      if (!hint && !paused && scene === "play" && settings.hints) {
        const h = hintFor(w, hintsSeen, touch?.active ? "touch" : input.usingPad ? "pad" : input.letters ? "letters" : "keys");
        if (h) {
          hintsSeen.add(h.key);
          hint = { text: h.text, t: 0 };
        }
      }
      st.hint = scene === "play" && !options ? hint : null;
      st.draw(g, clock, paused && !options);
      if (options) drawOptions(g, clock, options, sound.musicOn);
      if (trial) text(g, "TEST  N WINS THE LEVEL", 16, VIEW_H - 20, "#ff8a2a");
      if (st.layers && relief) relief.draw(w.grid, st.drawnAt[0], st.drawnAt[1], w.hero.vx, w.hero.x + w.hero.w / 2, g.canvas, elapsed, st.skyHoles, st.planes, w.level.settings.water, st.painted, st.closing, w.level.settings.rain || !!w.level.settings.snow, st.feetDark, st.lamps, st.windows, st.depths, st.ownPictures);
    };
    const glaze = () => {
      if (relief) {
        if (!relief.drew) relief.hide();
        relief.drew = false;
      }
      if (settings.screen === "sharp" || !tube?.ok) return;
      tube.draw();
      if (!tube.ok) screenAs(settings.screen);
    };
    let watched = { frames: 0, between: 0, work: 0, warm: false }, lastWork = 0;
    const frame = (now) => {
      const elapsed = (now - last) / 1e3 || 0;
      last = now;
      if (scene !== "title" && !paused && !options && elapsed > 0 && elapsed < 0.5) {
        watched.frames++;
        watched.between += elapsed * 1e3;
        watched.work += lastWork;
        if (watched.frames >= 90) {
          const seen = { work: watched.work / watched.frames, between: watched.between / watched.frames, touch: !!touch?.active };
          if (watched.warm) detail.level = nextDetail(detail.level, seen);
          watched = { frames: 0, between: 0, work: 0, warm: true };
        }
      } else watched = { frames: 0, between: 0, work: 0, warm: false };
      const began = performance.now();
      touch?.setMode(naming ? "name" : options || paused || scene !== "play" || world?.state !== "play" ? "menu" : "play");
      const c = input.read();
      if (c.any) sound.unlock();
      const giving = naming;
      if (giving) {
        feedName(giving.name, c.typed, c.pad);
        if (giving.name.done) {
          const at = board.add(giving.key, giving.name.text, giving.time);
          if (scene === "play") stage?.setNamed(giving.name.text, at);
          else endNote = `${giving.name.text} IS NUMBER ${at + 1}`;
          naming = null;
        }
        Object.assign(c, { jumpPressed: false, attackPressed: false, specialPressed: false, restartPressed: false, pausePressed: false });
      } else if (options) {
        const menu = options, changed = feedOptions(menu, c.typed, c.pad);
        if (changed === "tune" && menu.playing) {
          ownTune ??= { tune: sound.tuneName, intro: "" };
          if (!sound.musicOn) sound.toggleMusic();
          sound.setMusic(menu.playing.tune, menu.playing.intro);
        } else if (changed) apply(menu.options, changed);
        if (changed === "rival" && stage && world && scene === "play") stage.rival = menu.options.rival ? bestRun(store, world.level.settings.name) : null;
        if (menu.done) {
          options = null;
          if (ownTune) {
            sound.setMusic(ownTune.tune, ownTune.intro);
            ownTune = null;
          }
          if (scene === "play" && paused) sound.hush(true);
        }
        Object.assign(c, { x: 0, up: false, down: false, jump: false, guard: false, jumpPressed: false, attackPressed: false, specialPressed: false, restartPressed: false, pausePressed: false, winPressed: false, typed: [], pad: { ...c.pad, up: false, down: false, left: false, right: false } });
      } else {
        if (c.musicPressed) sound.toggleMusic();
        if (c.fullPressed) toggleFull();
        if (c.viewPressed) collisions = !collisions;
        if (c.cheatPressed) {
          cheat = !cheat;
          if (world) world.invincible = cheat;
          if (cheat) {
            levelCheated = true;
            runCheated = true;
          }
        }
        const playing = scene === "play" && world?.state === "play";
        const open = scene === "title" ? c.optionsPressed || c.pad.select : playing && (c.optionsPressed || paused && c.pad.options);
        if (open) {
          if (scene === "play") {
            if (!paused) pauseMenu.line = 0;
            paused = true;
            sound.hush(false);
          }
          options = openOptions();
          Object.assign(c, { jumpPressed: false, attackPressed: false, specialPressed: false, restartPressed: false, pausePressed: false });
        } else if (scene === "play" && paused && world?.state === "play") {
          const choice = feedPause(pauseMenu, c.typed, c.pad);
          if (choice === "resume") {
            paused = false;
            sound.hush(false);
          } else if (choice === "options") {
            sound.hush(false);
            options = openOptions();
          } else if (choice === "title") show("title");
          Object.assign(c, { jumpPressed: false, attackPressed: false, specialPressed: false, restartPressed: false, typed: [] });
          if (choice) c.pausePressed = false;
        }
      }
      if (scene === "demo" && world && stage && mind) {
        if (c.any) {
          show("title");
          Object.assign(c, { jumpPressed: false, restartPressed: false });
        } else {
          demoT += Math.min(MAX_FRAME, elapsed);
          const bot = demoControls(world, mind, Math.min(MAX_FRAME, elapsed));
          play(world, stage, { ...c, ...bot, restartPressed: false, pausePressed: false, winPressed: false }, elapsed);
          if (demoT > DEMO_LENGTH || world.state !== "play") show("title");
          glaze();
          lastWork = performance.now() - began;
          requestAnimationFrame(frame);
          return;
        }
      }
      if (scene === "play" && world && !paused) {
        sound.tick(Math.min(MAX_FRAME, elapsed));
        const water = world.level.settings.water;
        sound.setUnder(water > 0 && world.hero.y > water + 2);
      }
      if (scene === "play" && world && stage) play(world, stage, c, elapsed);
      else showScene(c, elapsed);
      glaze();
      lastWork = performance.now() - began;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  fit();
  document.getElementById("boot")?.remove();
  g.fillStyle = "#0a0814";
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  centered(g, "LOADING", 170, "#9d93b8");
  loadAssets().then((assets) => {
    if (!LEVEL_NAMES.length) {
      showError("NO LEVEL", "no level file was loaded: index.html must load levels/<name>.js before dist/game.js");
      return;
    }
    let levels;
    try {
      levels = LEVEL_NAMES.map((name2) => parseLevel(LEVELS2[name2], KIND_NAMES, name2));
    } catch (err) {
      showError("LEVEL ERROR", err);
      return;
    }
    run(assets, levels);
  }).catch((err) => showError("MISSING PICTURE", err));
})();
//# sourceMappingURL=game.js.map
