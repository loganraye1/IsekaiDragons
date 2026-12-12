// Generates the idle game's sound effects as small WAV files in assets/sfx/.
// Every sound is synthesized here from sine partials and filtered noise, so they
// are fully original and can be re-tuned by editing a recipe and re-running:
//
//   node scripts/gen-sfx.js
//
// Style: soft and warm (gentle attacks, bell-like decays, a little low-pass),
// quiet enough to sit under an idle loop that plays for hours.

const fs = require("fs");
const path = require("path");

const RATE = 44100;
const OUT = path.join(__dirname, "..", "assets", "sfx");

// ---------- building blocks ----------

const buf = (seconds) => new Float32Array(Math.ceil(seconds * RATE));

/** Attack/decay envelope: linear attack, exponential decay. */
function env(t, attack, decay) {
  if (t < 0) return 0;
  if (t < attack) return t / attack;
  return Math.exp(-(t - attack) / decay);
}

/** Add a sine tone (optionally gliding from f0 to f1) into `out`. */
function tone(out, { start = 0, f0, f1 = f0, glide = 0.1, amp = 0.5, attack = 0.004, decay = 0.2, length = 1 }) {
  let phase = 0;
  const s0 = Math.floor(start * RATE);
  const n = Math.min(out.length - s0, Math.floor(length * RATE));
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE;
    const k = Math.min(1, t / glide);
    const f = f0 + (f1 - f0) * k;
    phase += (2 * Math.PI * f) / RATE;
    out[s0 + i] += Math.sin(phase) * amp * env(t, attack, decay);
  }
}

/** Bell: inharmonic partials with shorter decays up the series. */
function bell(out, { start = 0, f, amp = 0.4, decay = 0.6, bright = 1 }) {
  const partials = [
    [1, 1, 1],
    [2.0, 0.45 * bright, 0.6],
    [2.76, 0.3 * bright, 0.45],
    [5.4, 0.12 * bright, 0.25]
  ];
  for (const [ratio, a, d] of partials) {
    tone(out, { start, f0: f * ratio, amp: amp * a, attack: 0.002, decay: decay * d, length: decay * d * 6 });
  }
}

/** Noise burst through a simple one-pole low-pass (and optional high-pass). */
function noise(out, { start = 0, amp = 0.3, attack = 0.001, decay = 0.05, length = 0.3, lowpass = 0.2, highpass = 0 }) {
  let seed = 12345;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  let lp = 0;
  let hpPrev = 0;
  let hp = 0;
  const s0 = Math.floor(start * RATE);
  const n = Math.min(out.length - s0, Math.floor(length * RATE));
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE;
    lp += lowpass * (rand() - lp);
    let v = lp;
    if (highpass > 0) {
      hp = highpass * (hp + v - hpPrev);
      hpPrev = v;
      v = hp;
    }
    out[s0 + i] += v * amp * env(t, attack, decay);
  }
}

/** Gentle one-pole low-pass over the whole sound, to take the edge off. */
function soften(out, amount = 0.5) {
  let y = 0;
  for (let i = 0; i < out.length; i += 1) {
    y += amount * (out[i] - y);
    out[i] = y;
  }
}

/** Scale so the loudest sample sits at `peak`, and fade the last 10ms to silence. */
function finish(out, peak) {
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  const g = max > 0 ? peak / max : 1;
  const fade = Math.floor(0.01 * RATE);
  for (let i = 0; i < out.length; i += 1) {
    const tail = out.length - i;
    out[i] *= g * (tail < fade ? tail / fade : 1);
  }
  return out;
}

const note = (semitonesFromA4) => 440 * Math.pow(2, semitonesFromA4 / 12);
const D5 = note(5), A5 = note(12), B5 = note(14), D6 = note(17);
const C5 = note(3), E5 = note(7), G5 = note(10), C6 = note(15), E6 = note(19), G6 = note(22), B6 = note(26), A2 = note(-24), E3 = note(-17), A3 = note(-12);

/** Soft, rounded mallet tone (marimba-like): warm fundamental, a faint knock on top, short decay. */
function mallet(out, { start = 0, f, amp = 0.5, decay = 0.16 }) {
  tone(out, { start, f0: f, amp, attack: 0.004, decay, length: decay * 5 });
  tone(out, { start, f0: f * 4, amp: amp * 0.08, attack: 0.002, decay: 0.03, length: 0.15 });
}

// Stage-end chime: two gentle mallet notes. It plays every 10-15 s, so it stays
// low, short and soft, and three note pairs rotate so it doesn't repeat exactly.
function stageChime(first, second) {
  const o = buf(0.55);
  mallet(o, { f: first, amp: 0.5, decay: 0.13 });
  mallet(o, { start: 0.07, f: second, amp: 0.42, decay: 0.17 });
  soften(o, 0.45);
  return finish(o, 0.5);
}

/** Buzzy, growling tone: a stack of harmonics (a soft saw), gliding, with a slow wobble. */
function growl(out, { start = 0, f0, f1 = f0, glide = 0.3, amp = 0.4, attack = 0.03, decay = 0.4, length = 1, harmonics = 8, wobble = 6, depth = 0.03 }) {
  let phase = 0;
  const s0 = Math.floor(start * RATE);
  const n = Math.min(out.length - s0, Math.floor(length * RATE));
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE;
    const k = Math.min(1, t / glide);
    const f = (f0 + (f1 - f0) * k) * (1 + depth * Math.sin(2 * Math.PI * wobble * t));
    phase += (2 * Math.PI * f) / RATE;
    let v = 0;
    for (let h = 1; h <= harmonics; h += 1) v += Math.sin(phase * h) / h;
    out[s0 + i] += v * 0.6 * amp * env(t, attack, decay);
  }
}

// ---------- recipes ----------

const SOUNDS = {
  // Regular kill: a soft, low thump. Plays often, so it is short and dull.
  kill() {
    const o = buf(0.16);
    tone(o, { f0: 150, f1: 55, glide: 0.08, amp: 0.9, attack: 0.003, decay: 0.045, length: 0.16 });
    noise(o, { amp: 0.25, decay: 0.02, length: 0.06, lowpass: 0.08 });
    soften(o, 0.35);
    return finish(o, 0.55);
  },

  // Stage-end enemy falls (rotating variants; see stageChime).
  stageClear: () => stageChime(D5, A5),
  stageClear2: () => stageChime(E5, B5),
  stageClear3: () => stageChime(G5, D6),

  // Upgrade bought: a short wooden pluck with a hint of coin.
  buy() {
    const o = buf(0.22);
    tone(o, { f0: 660, f1: 880, glide: 0.015, amp: 0.6, attack: 0.002, decay: 0.05, length: 0.2 });
    tone(o, { f0: 1760, amp: 0.15, attack: 0.002, decay: 0.03, length: 0.1 });
    noise(o, { amp: 0.12, decay: 0.008, length: 0.03, lowpass: 0.3 });
    soften(o, 0.5);
    return finish(o, 0.5);
  },

  // Evolve: a quick rising arpeggio over a warm pad, ending on a bright bell.
  evolve() {
    const o = buf(1.6);
    [C5, E5, G5, C6].forEach((f, i) => bell(o, { start: i * 0.085, f, amp: 0.38, decay: 0.55, bright: 0.5 }));
    for (const f of [C5 / 2, G5 / 2, E5]) tone(o, { f0: f, amp: 0.14, attack: 0.25, decay: 0.55, length: 1.5 });
    bell(o, { start: 0.34, f: E6, amp: 0.3, decay: 0.8, bright: 0.4 });
    soften(o, 0.45);
    return finish(o, 0.75);
  },

  // Rebirth: a deep swell rising into a high bell, slower and larger than Evolve.
  rebirth() {
    const o = buf(2.6);
    for (const f of [A2, E3, A3]) tone(o, { f0: f * 0.94, f1: f, glide: 0.9, amp: 0.22, attack: 0.7, decay: 0.9, length: 2.5 });
    noise(o, { amp: 0.18, attack: 0.8, decay: 0.25, length: 1.3, lowpass: 0.05 });
    [A3 * 2, C6 * 0.84, E6 * 0.75, A3 * 4].forEach((f, i) => bell(o, { start: 0.85 + i * 0.11, f, amp: 0.3, decay: 0.8, bright: 0.45 }));
    soften(o, 0.4);
    return finish(o, 0.8);
  },

  // Relic chosen: one clear, ringing bell.
  relic() {
    const o = buf(1.3);
    bell(o, { f: G5 * 2, amp: 0.55, decay: 0.75, bright: 0.8 });
    bell(o, { start: 0.012, f: G5, amp: 0.25, decay: 0.6, bright: 0.3 });
    soften(o, 0.6);
    return finish(o, 0.7);
  },

  // Egg tap: a small hollow knock.
  eggTap() {
    const o = buf(0.12);
    tone(o, { f0: 420, f1: 300, glide: 0.03, amp: 0.7, attack: 0.001, decay: 0.03, length: 0.12 });
    tone(o, { f0: 1150, amp: 0.2, attack: 0.001, decay: 0.012, length: 0.05 });
    noise(o, { amp: 0.18, decay: 0.006, length: 0.02, lowpass: 0.4 });
    soften(o, 0.55);
    return finish(o, 0.55);
  },

  // Hatch: the shell cracks, then a bright welcoming chime.
  hatch() {
    const o = buf(1.6);
    noise(o, { amp: 0.6, decay: 0.03, length: 0.1, lowpass: 0.5, highpass: 0.9 });
    noise(o, { start: 0.06, amp: 0.45, decay: 0.04, length: 0.12, lowpass: 0.5, highpass: 0.9 });
    [G5, C6, E6, G6].forEach((f, i) => bell(o, { start: 0.18 + i * 0.07, f, amp: 0.32, decay: 0.6, bright: 0.55 }));
    soften(o, 0.5);
    return finish(o, 0.75);
  },

  // Collecting away earnings: a short cascade of coins.
  collect() {
    const o = buf(0.9);
    [E6, G6, B6, E6 * 2, B6].forEach((f, i) => bell(o, { start: i * 0.055, f: f * (1 + ((i % 2) - 0.5) * 0.01), amp: 0.3, decay: 0.3, bright: 0.6 }));
    soften(o, 0.55);
    return finish(o, 0.6);
  },

  // Forge: a hammer on the anvil. A metallic clang (inharmonic, quick decay) over a knock.
  clang() {
    const o = buf(0.7);
    noise(o, { amp: 0.6, attack: 0.001, decay: 0.012, length: 0.05, lowpass: 0.7, highpass: 0.6 });
    tone(o, { f0: 180, f1: 120, glide: 0.04, amp: 0.5, attack: 0.001, decay: 0.05, length: 0.15 });
    [[1, 0.35, 0.35], [2.32, 0.22, 0.22], [3.71, 0.14, 0.16], [5.13, 0.08, 0.1]].forEach(([r, a, d]) =>
      tone(o, { f0: 820 * r, amp: a, attack: 0.001, decay: d, length: d * 5 }));
    soften(o, 0.6);
    return finish(o, 0.55);
  },
  // A perfect strike: a brighter, longer ring with a little chime on top.
  clangPerfect() {
    const o = buf(1.1);
    noise(o, { amp: 0.6, attack: 0.001, decay: 0.012, length: 0.05, lowpass: 0.75, highpass: 0.6 });
    tone(o, { f0: 200, f1: 130, glide: 0.04, amp: 0.5, attack: 0.001, decay: 0.05, length: 0.15 });
    [[1, 0.4, 0.6], [2.32, 0.26, 0.4], [3.71, 0.18, 0.3], [5.13, 0.1, 0.2]].forEach(([r, a, d]) =>
      tone(o, { f0: 980 * r, amp: a, attack: 0.001, decay: d, length: d * 5 }));
    bell(o, { start: 0.06, f: E6, amp: 0.22, decay: 0.5, bright: 0.5 });
    soften(o, 0.62);
    return finish(o, 0.6);
  },
  // A missed strike: a dull knock, no ring.
  clangMiss() {
    const o = buf(0.25);
    noise(o, { amp: 0.5, attack: 0.002, decay: 0.03, length: 0.12, lowpass: 0.15 });
    tone(o, { f0: 150, f1: 90, glide: 0.05, amp: 0.6, attack: 0.002, decay: 0.05, length: 0.15 });
    soften(o, 0.4);
    return finish(o, 0.45);
  },
  // A piece comes out of the forge: a rising shimmer.
  forgeReveal() {
    const o = buf(1.2);
    [B5, E6, G6, B6, E6 * 2].forEach((f, i) => bell(o, { start: i * 0.07, f, amp: 0.26, decay: 0.45, bright: 0.7 }));
    noise(o, { amp: 0.15, attack: 0.25, decay: 0.3, length: 0.8, lowpass: 0.5, highpass: 0.9 });
    soften(o, 0.55);
    return finish(o, 0.6);
  },

  // Claw: a quick, airy scratch. Plays often (throttled), so it is tiny and quiet.
  claw() {
    const o = buf(0.12);
    noise(o, { amp: 0.7, attack: 0.002, decay: 0.025, length: 0.1, lowpass: 0.6, highpass: 0.85 });
    tone(o, { f0: 900, f1: 420, glide: 0.05, amp: 0.25, attack: 0.001, decay: 0.03, length: 0.08 });
    soften(o, 0.55);
    return finish(o, 0.45);
  },
  // A second claw, pitched a little differently, so fast swipes don't repeat exactly.
  claw2() {
    const o = buf(0.12);
    noise(o, { start: 0.004, amp: 0.7, attack: 0.002, decay: 0.022, length: 0.1, lowpass: 0.55, highpass: 0.88 });
    tone(o, { f0: 760, f1: 360, glide: 0.05, amp: 0.25, attack: 0.001, decay: 0.03, length: 0.08 });
    soften(o, 0.55);
    return finish(o, 0.45);
  },

  // Tail Swipe: a soft whoosh that lands with a low thud.
  tail() {
    const o = buf(0.36);
    noise(o, { amp: 0.6, attack: 0.07, decay: 0.07, length: 0.26, lowpass: 0.12 });
    noise(o, { start: 0.03, amp: 0.25, attack: 0.05, decay: 0.05, length: 0.18, lowpass: 0.35, highpass: 0.7 });
    tone(o, { start: 0.12, f0: 140, f1: 60, glide: 0.08, amp: 0.8, attack: 0.003, decay: 0.06, length: 0.2 });
    soften(o, 0.4);
    return finish(o, 0.55);
  },

  // Breath: a warm rushing roar with a little crackle.
  breath() {
    const o = buf(0.75);
    noise(o, { amp: 0.8, attack: 0.06, decay: 0.28, length: 0.7, lowpass: 0.07 });
    tone(o, { f0: 95, f1: 75, glide: 0.4, amp: 0.35, attack: 0.05, decay: 0.3, length: 0.7 });
    tone(o, { f0: 190, f1: 150, glide: 0.4, amp: 0.12, attack: 0.05, decay: 0.25, length: 0.6 });
    for (let i = 0; i < 6; i += 1) noise(o, { start: 0.08 + i * 0.07, amp: 0.18, decay: 0.006, length: 0.02, lowpass: 0.7, highpass: 0.9 });
    soften(o, 0.35);
    return finish(o, 0.6);
  },

  // Frenzy: two quick rising zips.
  frenzy() {
    const o = buf(0.5);
    tone(o, { f0: 420, f1: 1250, glide: 0.12, amp: 0.45, attack: 0.004, decay: 0.09, length: 0.25 });
    tone(o, { start: 0.12, f0: 560, f1: 1680, glide: 0.12, amp: 0.45, attack: 0.004, decay: 0.12, length: 0.3 });
    noise(o, { amp: 0.12, attack: 0.02, decay: 0.08, length: 0.3, lowpass: 0.4, highpass: 0.8 });
    soften(o, 0.5);
    return finish(o, 0.7);
  },

  // Inferno: a deep whoomp swelling into a roar.
  inferno() {
    const o = buf(1.0);
    tone(o, { f0: 70, f1: 140, glide: 0.35, amp: 0.6, attack: 0.02, decay: 0.35, length: 0.9 });
    noise(o, { amp: 0.9, attack: 0.12, decay: 0.35, length: 0.95, lowpass: 0.06 });
    noise(o, { start: 0.1, amp: 0.25, attack: 0.1, decay: 0.2, length: 0.6, lowpass: 0.3, highpass: 0.8 });
    soften(o, 0.35);
    return finish(o, 0.75);
  },

  // Gold Rush: a bright shower of coins over a warm chord.
  goldRush() {
    const o = buf(1.1);
    [E6, G6, B6, E6 * 2, G6 * 2, B6, E6 * 2].forEach((f, i) =>
      bell(o, { start: i * 0.045, f: f * (1 + ((i % 3) - 1) * 0.008), amp: 0.26, decay: 0.32, bright: 0.65 })
    );
    for (const f of [E5, G5 * 1.0, B5]) tone(o, { f0: f, amp: 0.1, attack: 0.08, decay: 0.4, length: 1 });
    soften(o, 0.55);
    return finish(o, 0.65);
  },

  // Achievement: a soft rising mallet pair under a gentle, low bell.
  achievement() {
    const o = buf(1.1);
    mallet(o, { f: C5, amp: 0.45, decay: 0.18 });
    mallet(o, { start: 0.11, f: G5, amp: 0.45, decay: 0.22 });
    bell(o, { start: 0.11, f: C6, amp: 0.18, decay: 0.55, bright: 0.25 });
    soften(o, 0.65);
    return finish(o, 0.5);
  },
  // ---- Deaths, one per style (EnemyDeath). Kills come often: short and soft. ----
  // Splat (slimes): a wet, rounded bloop that drops in pitch.
  killSplat() {
    const o = buf(0.2);
    tone(o, { f0: 520, f1: 180, glide: 0.07, amp: 0.7, attack: 0.002, decay: 0.05, length: 0.18 });
    tone(o, { start: 0.012, f0: 260, f1: 110, glide: 0.06, amp: 0.4, attack: 0.002, decay: 0.05, length: 0.16 });
    noise(o, { amp: 0.25, decay: 0.03, length: 0.08, lowpass: 0.12 });
    soften(o, 0.4);
    return finish(o, 0.5);
  },
  // Spiral (flyers): a falling whistle that lands in a soft puff.
  killSpiral() {
    const o = buf(0.42);
    tone(o, { f0: 1300, f1: 420, glide: 0.28, amp: 0.28, attack: 0.01, decay: 0.16, length: 0.32 });
    noise(o, { start: 0.26, amp: 0.45, attack: 0.005, decay: 0.05, length: 0.14, lowpass: 0.1 });
    tone(o, { start: 0.27, f0: 130, f1: 70, glide: 0.06, amp: 0.4, attack: 0.003, decay: 0.05, length: 0.12 });
    soften(o, 0.45);
    return finish(o, 0.45);
  },
  // Burn (felled by Breath): a short sizzle with crackles.
  killBurn() {
    const o = buf(0.4);
    noise(o, { amp: 0.5, attack: 0.01, decay: 0.14, length: 0.38, lowpass: 0.5, highpass: 0.85 });
    for (let i = 0; i < 5; i += 1) noise(o, { start: 0.03 + i * 0.06, amp: 0.3, decay: 0.005, length: 0.015, lowpass: 0.8, highpass: 0.9 });
    tone(o, { f0: 120, f1: 80, glide: 0.1, amp: 0.25, attack: 0.005, decay: 0.08, length: 0.2 });
    soften(o, 0.5);
    return finish(o, 0.42);
  },
  // Crumble (bosses, Giants, Guardians): a heavy rocky collapse, longer and lower.
  killCrumble() {
    const o = buf(1.0);
    tone(o, { f0: 90, f1: 38, glide: 0.4, amp: 0.8, attack: 0.005, decay: 0.3, length: 0.9 });
    noise(o, { amp: 0.7, attack: 0.01, decay: 0.3, length: 0.9, lowpass: 0.05 });
    for (let i = 0; i < 7; i += 1) noise(o, { start: 0.08 + i * 0.09 + (i % 2) * 0.02, amp: 0.3 - i * 0.03, decay: 0.02, length: 0.05, lowpass: 0.3, highpass: 0.5 });
    soften(o, 0.35);
    return finish(o, 0.75);
  },

  // A new enemy's intro: two low, slightly ominous mallet notes and a soft bell.
  introSting() {
    const o = buf(0.9);
    mallet(o, { f: A3, amp: 0.5, decay: 0.2 });
    mallet(o, { start: 0.12, f: note(-9), amp: 0.5, decay: 0.24 });
    bell(o, { start: 0.12, f: note(3), amp: 0.16, decay: 0.5, bright: 0.3 });
    soften(o, 0.55);
    return finish(o, 0.55);
  },
  // A boss, Zone Guardian or elite: a deep growl swelling into a roar.
  bossRoar() {
    const o = buf(1.5);
    growl(o, { f0: 68, f1: 95, glide: 0.5, amp: 0.55, attack: 0.12, decay: 0.55, length: 1.45, harmonics: 10, wobble: 7, depth: 0.04 });
    growl(o, { f0: 102, f1: 140, glide: 0.5, amp: 0.25, attack: 0.15, decay: 0.45, length: 1.3, harmonics: 6, wobble: 5.3, depth: 0.05 });
    noise(o, { amp: 0.5, attack: 0.18, decay: 0.45, length: 1.4, lowpass: 0.09 });
    tone(o, { f0: 50, f1: 42, glide: 0.8, amp: 0.4, attack: 0.05, decay: 0.6, length: 1.4 });
    soften(o, 0.3);
    return finish(o, 0.8);
  },
  // Knocked back: a heavy thud and a sagging, falling tone.
  knock() {
    const o = buf(0.9);
    tone(o, { f0: 110, f1: 45, glide: 0.12, amp: 0.9, attack: 0.002, decay: 0.12, length: 0.4 });
    noise(o, { amp: 0.5, decay: 0.05, length: 0.15, lowpass: 0.1 });
    tone(o, { start: 0.1, f0: note(-5), f1: note(-12), glide: 0.55, amp: 0.25, attack: 0.04, decay: 0.35, length: 0.75 });
    tone(o, { start: 0.1, f0: note(-2), f1: note(-9), glide: 0.55, amp: 0.15, attack: 0.04, decay: 0.3, length: 0.7 });
    soften(o, 0.4);
    return finish(o, 0.65);
  },
  // A real-money purchase arrives: a warm chord under a rising sparkle, bigger than any in-game buy.
  purchase() {
    const o = buf(1.6);
    for (const f of [C5, E5, G5, C6]) tone(o, { f0: f, amp: 0.12, attack: 0.06, decay: 0.7, length: 1.5 });
    [C6, E6, G6, C6 * 2, E6 * 2].forEach((f, i) => bell(o, { start: 0.05 + i * 0.06, f, amp: 0.26, decay: 0.55, bright: 0.6 }));
    noise(o, { start: 0.05, amp: 0.12, attack: 0.2, decay: 0.3, length: 0.9, lowpass: 0.5, highpass: 0.9 });
    soften(o, 0.5);
    return finish(o, 0.7);
  }
};

// ---------- WAV writer (16-bit PCM mono) ----------

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

fs.mkdirSync(OUT, { recursive: true });
for (const [name, make] of Object.entries(SOUNDS)) {
  const samples = make();
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const file = path.join(OUT, `${name}.wav`);
  fs.writeFileSync(file, wav(samples));
  console.log(`${name.padEnd(11)} ${(samples.length / RATE).toFixed(2)}s  peak ${peak.toFixed(2)}  ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}
