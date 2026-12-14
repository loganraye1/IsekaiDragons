// Turn a short looping clip of an enemy (Midjourney Animate, Kling, Runway...,
// the enemy on a plain white background) into a sprite sheet the battle lane
// plays, in one go:
//
//   node scripts/animate-enemy.js <video.mp4> <key> [--frames 12|16] [--size 384] [--fps N] [--bg auto|white|black] [--keep-cool] [--keep-white] [--solid [--solid-fill ffffff]] [--loop 0-4.9] [--soft 22 --hard 70]
//   node scripts/animate-enemy.js --inbox "<Art Inbox folder>" [--force]
//   node scripts/animate-enemy.js --dragon <video.mp4> <key> | --dragon --inbox "<folder>"
//
// --dragon: the dragon seen from behind, walking in place (key = its
// laneDragonArt key, e.g. fire-hatchling, fire-drake-raider). The sheet goes to
// assets/dragons/sheets/ and into dragonSheets as its "idle" (the loop the
// fight plays all the time), at --size 512 unless set. Its loop is searched for
// over the whole clip (1-3.5 s, best-matching seam), and a seam that still jumps
// is blended over the last 6 frames (--blend N, 0 = off).
//
// 1. Finds one clean loop in the clip (the stretch whose end looks most like
//    its start), so the animation doesn't jump when it repeats.
// 2. Takes --frames evenly spaced frames from it (16 for a loop of 1.4 s or
//    more, 12 for a quicker one) (scripts/video-frames.js),
//    cuts them out and packs them at one shared scale (scripts/pack-sheet.js)
//    into assets/enemies/sheets/<key>.png.
// 3. Clears the floor shadow: faint bluish pixels (only visible on dark
//    ground), pale shadow touching the outside, and loose specks. --keep-cool
//    skips the bluish pass for blue or icy enemies (it would eat their edges).
//    Shut-in pockets of white background go too (--keep-white keeps them, for
//    white or very shiny enemies). --solid makes everything inside the
//    outline fully opaque, for pale bodies that come out half see-through
//    (--solid-fill ffffff for a white subject filmed on white). --soft/--hard
//    set how close to the background colour a pixel must be to go (lower =
//    tighter, e.g. --soft 6 --hard 22 for a pale subject on dark grey whose
//    shaded crevices are nearly the background colour). --holes 400 clears
//    pockets of the clip's background colour the figure closes in (a curled
//    tail), which a tight cut leaves. --grey-shadow clears a light-grey floor
//    shadow under a figure filmed on dark grey (the dragons' walks).
// 4. Encodes the sheet as WebP (scripts/sheets-webp.js; the PNG stays as the
//    editable master: after touching it up, run sheets-webp.js <key> again).
//    Adds or updates the enemy's line in src/constants/spriteSheets.ts (a walk,
//    which the attack falls back to), at a pace a bit quicker than the clip.
// 5. Writes <key>-preview.png next to the sheet's frames (in the temp folder),
//    on black and on green: check it on black, faint shadow only shows there.
//
// --inbox: every .mp4 in the folder whose name holds an enemy key (start the
// Midjourney prompt with the key, e.g. "lava-toad: hopping in place...", and
// the download's name carries it), skipping enemies that already have a sheet
// unless --force. Needs ffmpeg (winget install Gyan.FFmpeg).
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { PNG } = require("pngjs");

const ROOT = path.join(__dirname, "..");
const DRAGON = process.argv.includes("--dragon");
// Where the sheet goes, which table in spriteSheets.ts lists it, and as what.
const SHEET_DIR = DRAGON ? "assets/dragons/sheets" : "assets/enemies/sheets";
const SHEETS = path.join(ROOT, ...SHEET_DIR.split("/"));
const TABLE = DRAGON ? "dragonSheets" : "enemySheets";
const ANIM = DRAGON ? "idle" : "walk";
const SPEC = path.join(ROOT, "src", "constants", "spriteSheets.ts");
const LANE = path.join(ROOT, "src", "constants", "laneArt.ts");

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const opt = (f, d) => {
  const i = args.indexOf(f);
  return i >= 0 ? args[i + 1] : d;
};
const VALUE_FLAGS = ["--frames", "--size", "--fps", "--inbox", "--bg", "--solid-fill", "--loop", "--soft", "--hard", "--holes", "--blend"];
const plain = args.filter((a, i) => !a.startsWith("--") && !VALUE_FLAGS.includes(args[i - 1]));

function tool(name) {
  try {
    execFileSync(name, ["-version"], { stdio: "ignore" });
    return name;
  } catch {
    const root = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages");
    for (const pkg of fs.existsSync(root) ? fs.readdirSync(root) : []) {
      if (!pkg.startsWith("Gyan.FFmpeg")) continue;
      for (const sub of fs.readdirSync(path.join(root, pkg))) {
        const exe = path.join(root, pkg, sub, "bin", `${name}.exe`);
        if (fs.existsSync(exe)) return exe;
      }
    }
    throw new Error(`${name} not found: install it with "winget install Gyan.FFmpeg"`);
  }
}
const FFMPEG = tool("ffmpeg");

// ---- 1. The loop: small grey copies of every frame, then the best (start, length). ----
// --dragon: a walk cycle. The best loop anywhere in the clip, 1 to 3.5 s long,
// whose following frame best matches its first (the seam), measured against
// the clip's own frame-to-frame movement. findLoop below (for enemies) only
// starts in the first 2 s and can't pass half the clip, and on drake walks it
// settled for short loops that jumped once a cycle.
function findWalkLoop(video) {
  const S = 64, rate = 24;
  const raw = execFileSync(FFMPEG, ["-v", "error", "-i", video, "-vf", `fps=${rate},scale=${S}:${S},format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1e9 });
  const n = Math.floor(raw.length / (S * S));
  const fr = (i) => raw.subarray(i * S * S, (i + 1) * S * S);
  const diff = (x, y) => { let t = 0; for (let k = 0; k < x.length; k += 1) t += Math.abs(x[k] - y[k]); return t / x.length; };
  const step = [];
  for (let i = 0; i + 1 < n; i += 1) step.push(diff(fr(i), fr(i + 1)));
  let best = null;
  for (let st = 0; st < n; st += 1) {
    for (let p = rate; p <= Math.round(rate * 3.5) && st + p < n; p += 1) {
      let seam = diff(fr(st + p), fr(st));
      if (st + p + 1 < n) seam = (seam * 2 + diff(fr(st + p + 1), fr(st + 1))) / 3;
      let mv = 0;
      for (let i = st; i < st + p; i += 1) mv += step[i];
      mv /= p;
      if (mv < 0.6) continue; // standing still
      const r = seam / mv;
      if (!best || r < best.r - 0.02 || (Math.abs(r - best.r) <= 0.02 && p > best.p)) best = { st, p, r };
    }
  }
  if (!best) return findLoop(video);
  // err on the enemy scale (6 = clean): r is in clip frames, about a third of a sheet step.
  return { from: best.st / rate, to: (best.st + best.p) / rate, sec: best.p / rate, err: best.r * 3 };
}

// How far the loop jumps at its seam, against its usual frame-to-frame step (1 = invisible).
function seamRatio(file, cols, count) {
  const p = PNG.sync.read(fs.readFileSync(file));
  const C = p.width / cols, S = 64;
  const fr = (n) => {
    const fx = (n % cols) * C, fy = Math.floor(n / cols) * C, o = new Float32Array(S * S * 4);
    for (let y = 0; y < S; y += 1) for (let x = 0; x < S; x += 1) {
      const i = ((fy + Math.floor((y * C) / S)) * p.width + fx + Math.floor((x * C) / S)) * 4;
      for (let c = 0; c < 4; c += 1) o[(y * S + x) * 4 + c] = p.data[i + c];
    }
    return o;
  };
  const F = [...Array(count).keys()].map(fr);
  const diff = (a, b) => { let t = 0; for (let i = 0; i < a.length; i += 1) t += Math.abs(a[i] - b[i]); return t / a.length; };
  const steps = F.map((f, i) => diff(f, F[(i + 1) % count]));
  const avg = steps.slice(0, -1).reduce((a, b) => a + b, 0) / (count - 1);
  return steps[count - 1] / avg;
}

// Ease the last k frames toward frame 0 (premultiplied blend), so a loop whose
// end doesn't match its start blends into it instead of jumping.
function blendSeam(file, cols, count, k) {
  const p = PNG.sync.read(fs.readFileSync(file));
  const C = p.width / cols, d = p.data;
  const at = (n, x, y) => ((Math.floor(n / cols) * C + y) * p.width + (n % cols) * C + x) * 4;
  for (let m = 0; m < k; m += 1) {
    const j = count - k + m, w = (m + 1) / (k + 1);
    for (let y = 0; y < C; y += 1) for (let x = 0; x < C; x += 1) {
      const a = at(j, x, y), b = at(0, x, y);
      const aa = d[a + 3] / 255, ba = d[b + 3] / 255, oa = aa * (1 - w) + ba * w;
      for (let c = 0; c < 3; c += 1) d[a + c] = oa > 0 ? Math.round((d[a + c] * aa * (1 - w) + d[b + c] * ba * w) / oa) : 0;
      d[a + 3] = Math.round(oa * 255);
    }
  }
  fs.writeFileSync(file, PNG.sync.write(p));
}

function findLoop(video) {
  const S = 64;
  const raw = execFileSync(FFMPEG, ["-v", "error", "-i", video, "-vf", `scale=${S}:${S},format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1e9 });
  const fpsOut = execFileSync(FFMPEG.replace(/ffmpeg(\.exe)?$/, "ffprobe$1"), ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", video], { encoding: "utf8" }).trim();
  const [a, b] = fpsOut.split("/").map(Number);
  const rate = b ? a / b : a || 24;
  const n = Math.floor(raw.length / (S * S));
  const fr = (i) => raw.subarray(i * S * S, (i + 1) * S * S);
  const diff = (x, y) => {
    let s = 0;
    for (let k = 0; k < x.length; k += 1) s += Math.abs(x[k] - y[k]);
    return s / x.length;
  };
  // A loop of 0.5 to 3 s, starting in the first 2 s (clips often settle in at the start).
  const minP = Math.round(rate * 0.5);
  const maxP = Math.round(rate * 3);
  // The figure's outline per frame (top edge and height, against the corner's
  // background): a hop goes up and squashes, a walk barely changes them.
  const top = [];
  const tall = [];
  for (let i = 0; i < n; i += 1) {
    const f = fr(i);
    const bg = (f[0] + f[S - 1] + f[S * (S - 1)] + f[S * S - 1]) / 4;
    let t = S;
    let bt = 0;
    for (let y = 0; y < S; y += 1) for (let x = 0; x < S; x += 1) if (Math.abs(f[y * S + x] - bg) > 25) { if (y < t) t = y; bt = y; }
    top.push(t);
    tall.push(Math.max(0, bt - t));
  }
  const span = (arr, s, e) => { let lo = Infinity, hi = -Infinity; for (let i = s; i <= e; i += 1) { lo = Math.min(lo, arr[i]); hi = Math.max(hi, arr[i]); } return hi - lo; };
  const allTop = span(top, 0, n - 1);
  const allTall = span(tall, 0, n - 1);
  // A still stretch "loops" perfectly but shows nothing: a loop must reach the
  // movement's extremes (highest leap, deepest squash) seen anywhere in the
  // clip; of those, the one whose end best matches its start wins.
  let best = null;
  for (let s = 0; s < Math.min(n, Math.round(rate * 2)); s += 1) {
    for (let p = minP; p <= maxP && s + p < n; p += 1) {
      if (allTop > 2 && span(top, s, s + p) < 0.75 * allTop) continue;
      if (allTall > 2 && span(tall, s, s + p) < 0.75 * allTall) continue;
      let d = 0;
      let c = 0;
      for (let j = 0; j < Math.min(p, n - s - p); j += 2) {
        d += diff(fr(s + j), fr(s + p + j));
        c += 1;
      }
      d = d / c + 1.5 * (Math.abs(top[s] - top[s + p]) + Math.abs(tall[s] - tall[s + p]));
      if (!best || d < best.d - 0.05) best = { s, p, d };
    }
  }
  if (!best) return { from: 0, to: n / rate, sec: n / rate, err: 0 };
  return { from: best.s / rate, to: (best.s + best.p) / rate, sec: best.p / rate, err: best.d };
}

// ---- 3. Shadow clean-up on the packed sheet. ----
function clean(file, keepCool, size, bg) {
  const p = PNG.sync.read(fs.readFileSync(file));
  const { width: W, height: H, data: d } = p;
  // Faint bluish pixels: the soft edge of the floor shadow.
  if (!keepCool) {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] && d[i + 3] < 235 && d[i + 2] > d[i] + 10) d[i + 3] = 0;
    }
  }
  // Pale, cool, greyish pixels joined to the outside: the shadow's body.
  const pale = (i) => {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const mn = Math.min(r, g, b);
    return mn > 95 && b >= r + 5 && b >= g - 10 && Math.max(r, g, b) - mn < 110;
  };
  const seen = new Uint8Array(W * H);
  const q = [];
  for (let k = 0; k < W * H; k += 1) if (d[k * 4 + 3] < 20) { seen[k] = 1; q.push(k); }
  while (q.length && !keepCool) {
    const k = q.pop();
    const x = k % W, y = (k / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const K = Y * W + X;
      if (seen[K]) continue;
      if (d[K * 4 + 3] >= 20 && pale(K * 4)) { seen[K] = 1; d[K * 4 + 3] = 0; q.push(K); }
    }
  }
  // Pockets of the white background shut in by the figure (between an arm and
  // the body): patches of near-pure white, big enough not to be a highlight.
  // --keep-white skips it for white or shiny enemies.
  if (!has("--keep-white")) {
    const white = (k) => d[k * 4 + 3] > 0 && Math.min(d[k * 4], d[k * 4 + 1], d[k * 4 + 2]) > 232 && Math.max(d[k * 4], d[k * 4 + 1], d[k * 4 + 2]) - Math.min(d[k * 4], d[k * 4 + 1], d[k * 4 + 2]) < 22;
    const done = new Uint8Array(W * H);
    for (let s0 = 0; s0 < W * H; s0 += 1) {
      if (done[s0] || !white(s0)) continue;
      const st = [s0], comp = [];
      done[s0] = 1;
      while (st.length) {
        const k = st.pop();
        comp.push(k);
        const x = k % W, y = (k / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const K = Y * W + X;
          if (!done[K] && white(K)) { done[K] = 1; st.push(K); }
        }
      }
      if (comp.length >= 60) for (const k of comp) d[k * 4 + 3] = 0;
    }
  }
  // Loose bits: specks, and a shadow floating apart from the figure. In each
  // frame, anything much smaller than its biggest piece goes.
  const comps = [];
  const lab = new Int32Array(W * H).fill(-1);
  for (let s = 0; s < W * H; s += 1) {
    if (lab[s] >= 0 || d[s * 4 + 3] < 10) continue;
    const st = [s], comp = [];
    lab[s] = s;
    while (st.length) {
      const k = st.pop();
      comp.push(k);
      const x = k % W, y = (k / W) | 0;
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const K = Y * W + X;
        if (lab[K] < 0 && d[K * 4 + 3] >= 10) { lab[K] = s; st.push(K); }
      }
    }
    comps.push({ cell: Math.floor((s / W) / size) * 1000 + Math.floor((s % W) / size), px: comp });
  }
  const biggest = new Map();
  for (const c of comps) biggest.set(c.cell, Math.max(biggest.get(c.cell) || 0, c.px.length));
  for (const c of comps) if (c.px.length < Math.max(300, 0.12 * biggest.get(c.cell))) for (const k of c.px) d[k * 4 + 3] = 0;
  // --solid: pale bodies (a light or water slime) come out half see-through,
  // their colour too close to the background. Everything inside the outline
  // (more than 2 px in from the outside) goes fully opaque; the edge stays soft.
  if (has("--solid")) {
    const hex = opt("--solid-fill", "");
    const fillRgb = /^[0-9a-f]{6}$/i.test(hex) ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) : null;
    const dist = new Uint8Array(W * H).fill(255), q = [];
    for (let k = 0; k < W * H; k += 1) if (d[k * 4 + 3] < 24) { dist[k] = 0; q.push(k); }
    // Only the background reachable from the outside counts: shut-in faint
    // patches are body, and fill in.
    const outside = new Uint8Array(W * H), st = [];
    for (let x = 0; x < W; x += 1) for (const y of [0, H - 1]) st.push(y * W + x);
    for (let y = 0; y < H; y += 1) for (const x of [0, W - 1]) st.push(y * W + x);
    while (st.length) {
      const k = st.pop();
      if (outside[k] || dist[k] !== 0) continue;
      outside[k] = 1;
      const x = k % W, y = (k / W) | 0;
      if (x > 0) st.push(k - 1);
      if (x < W - 1) st.push(k + 1);
      if (y > 0) st.push(k - W);
      if (y < H - 1) st.push(k + W);
    }
    const near = new Uint8Array(W * H);
    let ring = [];
    for (let k = 0; k < W * H; k += 1) if (outside[k]) ring.push(k);
    for (let step = 0; step < 2; step += 1) {
      const next = [];
      for (const k of ring) {
        const x = k % W, y = (k / W) | 0;
        for (const K of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1]) {
          if (K >= 0 && !outside[K] && !near[K]) { near[K] = 1; next.push(K); }
        }
      }
      ring = next;
    }
    // A half see-through pixel's colour was un-mixed from the clip's
    // background, so on its own it's too dark or too strong: blend it with the
    // frame's average body colour (as if the background had been the body).
    const sum = new Map();
    for (let k = 0; k < W * H; k += 1) {
      if (d[k * 4 + 3] < 235) continue;
      const cell = Math.floor((k / W) / size) * 1000 + Math.floor((k % W) / size);
      const m = sum.get(cell) || [0, 0, 0, 0];
      m[0] += d[k * 4]; m[1] += d[k * 4 + 1]; m[2] += d[k * 4 + 2]; m[3] += 1;
      sum.set(cell, m);
    }
    for (let k = 0; k < W * H; k += 1) {
      if (outside[k] || near[k]) continue;
      const al = d[k * 4 + 3] / 255;
      const m = sum.get(Math.floor((k / W) / size) * 1000 + Math.floor((k % W) / size));
      // --solid-fill ffffff: blend with that colour instead (the clip's own
      // background, for a white subject filmed on white: gives back the colour
      // seen in the clip; the body average would turn white fur grey).
      const fill = fillRgb || (m ? [m[0] / m[3], m[1] / m[3], m[2] / m[3]] : null);
      if (fill && al < 1) for (let c = 0; c < 3; c += 1) d[k * 4 + c] = Math.round(d[k * 4 + c] * al + fill[c] * (1 - al));
      d[k * 4 + 3] = 255;
    }
  }
  // --grey-shadow: a neutral mid-grey floor shadow (Midjourney draws one under
  // dragons on dark grey, lighter than the background, so the cut keeps it):
  // flood from the outside through low-colour greys in the lower 40% of each
  // frame (the figure's dark outline stops it), then drop the thin leftovers
  // (pixels with under 11 opaque neighbours in a 5x5 window, lower 40%).
  if (has("--grey-shadow")) {
    const low = (k) => ((k / W) | 0) % size > size * 0.6;
    const greyPx = (k) => {
      const r = d[k * 4], g = d[k * 4 + 1], b = d[k * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      return d[k * 4 + 3] > 0 && mx - mn < 16 && mn > 55 && mx < 150 && low(k);
    };
    const seen = new Uint8Array(W * H), q = [];
    for (let k = 0; k < W * H; k += 1) if (d[k * 4 + 3] < 20) { seen[k] = 1; q.push(k); }
    while (q.length) {
      const k = q.pop(), x = k % W, y = (k / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const K = Y * W + X;
        if (!seen[K] && greyPx(K)) { seen[K] = 1; d[K * 4 + 3] = 0; q.push(K); }
      }
    }
    for (let pass = 0; pass < 2; pass += 1) {
      const a = new Uint8Array(W * H);
      for (let k = 0; k < W * H; k += 1) a[k] = d[k * 4 + 3] > 20 ? 1 : 0;
      for (let y = 0; y < H; y += 1) {
        if (y % size <= size * 0.6) continue;
        for (let x = 0; x < W; x += 1) {
          const k = y * W + x;
          if (!a[k]) continue;
          let c = 0;
          for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
            const X = x + dx, Y = y + dy;
            if (X >= 0 && Y >= 0 && X < W && Y < H) c += a[Y * W + X];
          }
          if (c < 11) d[k * 4 + 3] = 0;
        }
      }
    }
  }
  // --holes 400: pockets of the clip's own background colour the figure closes
  // in (inside a curled tail, between the legs) of at least that many pixels.
  // The cut only clears background joined to the frame's edge, so these stay
  // when it's tight (--soft/--hard). Small ones (eye glints) are kept.
  const holes = Number(opt("--holes", 0));
  if (holes && bg) {
    const near = (k) => d[k * 4 + 3] > 0 && Math.max(Math.abs(d[k * 4] - bg[0]), Math.abs(d[k * 4 + 1] - bg[1]), Math.abs(d[k * 4 + 2] - bg[2])) < 16;
    const done = new Uint8Array(W * H);
    for (let s0 = 0; s0 < W * H; s0 += 1) {
      if (done[s0] || !near(s0)) continue;
      const st = [s0], comp = [];
      done[s0] = 1;
      while (st.length) {
        const k = st.pop();
        comp.push(k);
        const x = k % W, y = (k / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const K = Y * W + X;
          if (!done[K] && near(K)) { done[K] = 1; st.push(K); }
        }
      }
      if (comp.length >= holes) for (const k of comp) d[k * 4 + 3] = 0;
    }
  }
  fs.writeFileSync(file, PNG.sync.write(p));
}

// ---- 5. Preview: the sheet on black, then on green. ----
function preview(file, out) {
  const p = PNG.sync.read(fs.readFileSync(file));
  const o = new PNG({ width: p.width * 2, height: p.height });
  const bgs = [[0, 0, 0], [70, 110, 90]];
  for (let half = 0; half < 2; half += 1) {
    for (let y = 0; y < p.height; y += 1) for (let x = 0; x < p.width; x += 1) {
      const i = (y * p.width + x) * 4, j = (y * o.width + x + half * p.width) * 4, a = p.data[i + 3] / 255;
      for (let c = 0; c < 3; c += 1) o.data[j + c] = Math.round(p.data[i + c] * a + bgs[half][c] * (1 - a));
      o.data[j + 3] = 255;
    }
  }
  fs.writeFileSync(out, PNG.sync.write(o));
}

// ---- 4. The spriteSheets.ts line. ----
function register(key, cols, rows, count, fps) {
  let s = fs.readFileSync(SPEC, "utf8");
  const crlf = s.includes("\r\n");
  s = s.split("\r\n").join("\n");
  const line = `  ${JSON.stringify(key)}: { image: require("../../${SHEET_DIR}/${key}.png"), cols: ${cols}, rows: ${rows}, anims: { ${ANIM}: { from: 0, count: ${count}, fps: ${fps} } } }`;
  const start = s.indexOf(`export const ${TABLE}`);
  const open = s.indexOf("{", s.indexOf("=", start));
  const close = s.indexOf("\n};", open);
  let body = s.slice(open + 1, close === -1 ? s.indexOf("};", open) : close);
  const lines = body.split("\n").filter((l) => l.trim() && !l.includes(`${JSON.stringify(key)}:`)).map((l) => l.replace(/,\s*$/, ""));
  const keep = lines.filter((l) => l.trim().startsWith("//"));
  const entries = lines.filter((l) => !l.trim().startsWith("//"));
  entries.push(line);
  const comment = keep.length ? keep : ["  // From image-to-video clips (scripts/animate-enemy.js), one loop each."];
  body = "\n" + [...comment, ...entries.map((l, i) => (i < entries.length - 1 ? l + "," : l))].join("\n");
  s = s.slice(0, open + 1) + body + "\n};" + s.slice((close === -1 ? s.indexOf("};", open) : close) + 3);
  fs.writeFileSync(SPEC, crlf ? s.split("\n").join("\r\n") : s);
}

function animate(video, key) {
  const size = Number(opt("--size", DRAGON ? 512 : 384));
  const cols = 4;
  // --loop 0-4.9: set the loop by hand (seconds), for a slow move the
  // picker can't find (it compares a loop with the stretch after it, so it
  // can't pick one longer than half the clip: the Sunmane Lion's head turn).
  const hand = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(opt("--loop", ""));
  const loop = hand ? { from: +hand[1], to: +hand[2], sec: +hand[2] - +hand[1], err: 0, hand: true } : DRAGON ? findWalkLoop(video) : findLoop(video);
  // More frames for a longer loop, so it plays smoothly (12 for a quick one).
  const frames = Number(opt("--frames", 0)) || (loop.sec >= 1.4 ? 16 : 12);
  const rows = Math.ceil(frames / cols);
  const dir = path.join(os.tmpdir(), `anim-${key}`);
  fs.rmSync(dir, { recursive: true, force: true });
  execFileSync("node", [path.join(__dirname, "video-frames.js"), video, dir, "--frames", String(frames), "--from", loop.from.toFixed(3), "--to", loop.to.toFixed(3)], { stdio: "ignore" });
  const shots = fs.readdirSync(dir).filter((f) => /^f\d+\.png$/.test(f)).sort().map((f) => path.join(dir, f));
  fs.mkdirSync(SHEETS, { recursive: true });
  const out = path.join(SHEETS, `${key}.png`);
  execFileSync("node", [path.join(__dirname, "pack-sheet.js"), out, ...shots, "--size", String(size), "--cols", String(cols), "--bg", opt("--bg", "auto"), ...(opt("--soft", "") ? ["--soft", opt("--soft")] : []), ...(opt("--hard", "") ? ["--hard", opt("--hard")] : [])], { stdio: "ignore" });
  // The clip's background colour, from the first frame's corners (for --holes).
  const f0 = PNG.sync.read(fs.readFileSync(shots[0]));
  const bg = [0, 1, 2].map((c) => [0, f0.width - 1, (f0.height - 1) * f0.width, f0.height * f0.width - 1].reduce((a, k) => a + f0.data[k * 4 + c], 0) / 4);
  clean(out, has("--keep-cool"), size, bg);
  // A dragon's walk plays all the time, so a jump at the seam shows: if the
  // loop's end still doesn't meet its start, blend the last frames into it
  // (--blend N sets how many; 0 turns it off).
  let blended = 0;
  if (DRAGON) {
    const ratio = seamRatio(out, cols, frames);
    blended = Number(opt("--blend", ratio > 1.3 ? 6 : 0));
    if (blended) blendSeam(out, cols, frames, blended);
  }
  // A bit quicker than the clip (clips run slow); 6 to 12 frames a second.
  const fps = Number(opt("--fps", 0)) || Math.max(7, Math.min(14, Math.round((frames / loop.sec) * 1.35)));
  register(key, cols, rows, frames, fps);
  // The game loads the WebP (a fifth the size); the PNG stays as the master.
  require("./sheets-webp").toWebp(key, 90, SHEET_DIR);
  const prev = path.join(dir, `${key}-preview.png`);
  preview(out, prev);
  const fit = blended ? `seam blended over ${blended} frames` : loop.hand ? "loop set by hand" : loop.err < 6 ? "clean loop" : loop.err < 12 ? "loop OK" : "loose loop: may hitch once a cycle";
  console.log(`${key}: ${frames} frames from ${loop.from.toFixed(2)}-${loop.to.toFixed(2)} s (${loop.sec.toFixed(2)} s, ${fit}), ${fps} fps -> ${SHEET_DIR}/${key}.webp (master: .png)\n  preview: ${prev}`);
}

if (has("--inbox")) {
  const inbox = opt("--inbox");
  // Every enemy key: lane art, the roster's monsters, and the first floor's slimes.
  const roster = fs.readFileSync(path.join(ROOT, "src", "idle", "idleRoster.ts"), "utf8");
  const mkAt = roster.indexOf("export const MONSTER_KEYS");
  const mk = roster.slice(mkAt, roster.indexOf("] as const", mkAt));
  // --dragon: every dragon-from-behind picture's key instead.
  const keys = (DRAGON
    ? [...fs.readFileSync(LANE, "utf8").matchAll(/^\s*"([a-z0-9-]+)": require\("\.\.\/\.\.\/assets\/dragons\/lane\//gm)].map((m) => m[1])
    : [...new Set([
        ...[...fs.readFileSync(LANE, "utf8").matchAll(/^\s*"([a-z0-9-]+)": require\("\.\.\/\.\.\/assets\/enemies\/lane\//gm)].map((m) => m[1]),
        ...[...mk.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]),
        ...["light", "water", "earth", "fire", "dark"].flatMap((fl) => [`cute-${fl}-critter`, `cute-${fl}-boss`])
      ])]
  ).sort((x, y) => y.length - x.length);
  // Keys that already have a sheet, in this table only.
  const spec = fs.readFileSync(SPEC, "utf8");
  const table = spec.slice(spec.indexOf(`export const ${TABLE}`));
  const done = new Set([...table.slice(0, table.indexOf("\n};")).matchAll(/^\s*"([a-z0-9-]+)": \{ image/gm)].map((m) => m[1]));
  let n = 0;
  for (const f of fs.readdirSync(inbox).filter((x) => x.toLowerCase().endsWith(".mp4"))) {
    const name = f.toLowerCase().replace(/_/g, "-");
    const key = keys.find((k) => name.includes(k));
    if (!key) { console.log(`skipped (no ${DRAGON ? "dragon" : "enemy"} key in the name): ${f}`); continue; }
    if (done.has(key) && !has("--force")) { console.log(`skipped (${key} already has a sheet; --force to redo): ${f}`); continue; }
    try {
      animate(path.join(inbox, f), key);
      done.add(key);
      n += 1;
    } catch (e) {
      console.log(`failed (${key}): ${f}: ${String(e.message).split("\n")[0].slice(0, 200)}`);
    }
  }
  console.log(`${n} animated`);
} else {
  const [video, key] = plain;
  if (!video || !key) {
    console.error("usage: node scripts/animate-enemy.js <video.mp4> <key> [--frames 12] [--size 384] [--fps N] [--keep-cool]\n       node scripts/animate-enemy.js --inbox <folder> [--force]");
    process.exit(1);
  }
  animate(video, key);
}
