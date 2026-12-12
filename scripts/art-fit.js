#!/usr/bin/env node
// Cut a Midjourney sprite out of its plain background and fit it to the game's
// sprite rules (docs/ART_NEEDED.md): square transparent PNG, the figure about
// 85% of the height, centered, its lowest point 4% above the bottom.
//
//   node scripts/art-fit.js <in.png> <out.png> [--size 768] [--bg white|black|none]
//        [--height 0.85] [--margin 0.04] [--soft 22] [--hard 70]
//
// --bg: the plain background to remove: auto (the default: the average color
// along the picture's edge, so white, black or grey all work), white, black, or
// none if the file is already transparent. Background is
// what's connected to the picture's edge and close to that color: pixels within
// --soft of it go fully clear, ones between --soft and --hard fade, so soft
// edges (fur, smoke, glow) keep a smooth outline. --shadow 0.6 also clears a
// drop shadow (greyish and darker than the background) touching the background
// below 60% of the picture's height; leave it off for grey subjects (stone). Colors on the faded edge are
// un-mixed from the background so there's no white fringe.
// --holes 400 also clears pockets of background the figure closes in (between a
// wing and a leg, say) of at least that many pixels; small ones (eye glints) stay.
// --islands 0.02 drops loose bits not joined to the figure (bubbles, fish, flying
// debris) smaller than that share of the biggest piece.
// --shadow-chroma 45: how colorful a drop shadow may be (raise it for tinted shadows).

const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const [input, output] = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!input || !output) {
  console.error("usage: node scripts/art-fit.js <in.png> <out.png> [--size 768] [--bg white|black|none] [--height 0.85] [--margin 0.04]");
  process.exit(1);
}
const SIZE = Number(opt("size", 768));
const BG = opt("bg", "auto");
const HEIGHT = Number(opt("height", 0.85));
const MARGIN = Number(opt("margin", 0.04));
const SOFT = Number(opt("soft", 22));
const HARD = Number(opt("hard", 70));
const SHADOW = opt("shadow", null) === null ? null : Number(opt("shadow", 0.6));
const HOLES = Number(opt("holes", 0));
const SHADOW_CHROMA = Number(opt("shadow-chroma", 45));
const ISLANDS = Number(opt("islands", 0));

const src = PNG.sync.read(fs.readFileSync(input));
const { width: W, height: H, data } = src;
const N = W * H;
const alpha = new Float32Array(N).fill(1);

if (BG !== "none") {
  let bgc;
  if (BG === "auto") {
    // The median of each channel along the edge (robust to a corner of the figure touching it).
    const ch = [[], [], []];
    const take = (i) => { for (let c = 0; c < 3; c += 1) ch[c].push(data[i * 4 + c]); };
    for (let x = 0; x < W; x += 4) { take(x); take((H - 1) * W + x); }
    for (let y = 0; y < H; y += 4) { take(y * W); take(y * W + W - 1); }
    bgc = ch.map((l) => l.sort((a, b) => a - b)[l.length >> 1]);
  } else bgc = BG === "black" ? [0, 0, 0] : [255, 255, 255];
  const dist = new Uint8Array(N);
  for (let i = 0; i < N; i += 1) {
    const o = i * 4;
    dist[i] = Math.max(Math.abs(data[o] - bgc[0]), Math.abs(data[o + 1] - bgc[1]), Math.abs(data[o + 2] - bgc[2]));
  }
  // A drop shadow: low color, darker than the background (but not black), low in the picture.
  const bgLum = (bgc[0] + bgc[1] + bgc[2]) / 3;
  const shadowFrom = SHADOW === null ? Infinity : Math.floor(H * SHADOW) * W;
  const shadow = new Uint8Array(N);
  for (let i = shadowFrom; i < N; i += 1) {
    const o = i * 4;
    const mx = Math.max(data[o], data[o + 1], data[o + 2]);
    const mn = Math.min(data[o], data[o + 1], data[o + 2]);
    const lum = (data[o] + data[o + 1] + data[o + 2]) / 3;
    if (mx - mn < SHADOW_CHROMA && lum <= bgLum + 4 && lum >= bgLum * 0.35) shadow[i] = 1;
  }
  // Flood from the border through near-background (and shadow) pixels.
  const seen = new Uint8Array(N);
  const stack = [];
  const push = (i) => {
    if (!seen[i] && (dist[i] < HARD || shadow[i])) {
      seen[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < W; x += 1) {
    push(x);
    push((H - 1) * W + x);
  }
  for (let y = 0; y < H; y += 1) {
    push(y * W);
    push(y * W + W - 1);
  }
  const flood = () => {
    while (stack.length) {
      const i = stack.pop();
      const x = i % W;
      if (x > 0) push(i - 1);
      if (x < W - 1) push(i + 1);
      if (i >= W) push(i - W);
      if (i < N - W) push(i + W);
    }
  };
  flood();
  if (HOLES > 0) {
    // Enclosed pockets: near-background pixels the border flood couldn't reach.
    const done = new Uint8Array(N);
    for (let s0 = 0; s0 < N; s0 += 1) {
      if (seen[s0] || done[s0] || dist[s0] >= SOFT) continue;
      const comp = [s0];
      done[s0] = 1;
      for (let k = 0; k < comp.length; k += 1) {
        const i = comp[k];
        const x = i % W;
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < N - W ? i + W : -1]) {
          if (j >= 0 && !done[j] && !seen[j] && dist[j] < SOFT) {
            done[j] = 1;
            comp.push(j);
          }
        }
      }
      if (comp.length >= HOLES) {
        for (const i of comp) push(i);
        flood();
      }
    }
  }
  for (let i = 0; i < N; i += 1) {
    if (!seen[i]) continue;
    if (shadow[i]) {
      alpha[i] = 0;
      continue;
    }
    const a = Math.max(0, Math.min(1, (dist[i] - SOFT) / (HARD - SOFT)));
    alpha[i] = a;
    if (a > 0 && a < 1) {
      // Un-mix the background: observed = a * color + (1 - a) * bg.
      const o = i * 4;
      for (let c = 0; c < 3; c += 1) data[o + c] = Math.max(0, Math.min(255, Math.round((data[o + c] - (1 - a) * bgc[c]) / a)));
    }
  }
}
for (let i = 0; i < N; i += 1) alpha[i] *= data[i * 4 + 3] / 255;

if (ISLANDS > 0) {
  // Pieces of the figure: pixels with some opacity, joined side by side.
  const comp = new Int32Array(N).fill(-1);
  const sizes = [];
  for (let s0 = 0; s0 < N; s0 += 1) {
    if (comp[s0] >= 0 || alpha[s0] <= 0.04) continue;
    const id = sizes.length;
    const list = [s0];
    comp[s0] = id;
    for (let k = 0; k < list.length; k += 1) {
      const i = list[k];
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < N - W ? i + W : -1]) {
        if (j >= 0 && comp[j] < 0 && alpha[j] > 0.04) {
          comp[j] = id;
          list.push(j);
        }
      }
    }
    sizes.push(list.length);
  }
  const keep = Math.max(...sizes) * ISLANDS;
  for (let i = 0; i < N; i += 1) if (comp[i] >= 0 && sizes[comp[i]] < keep) alpha[i] = 0;
  // Faint pixels never joined a piece; clear them too.
  for (let i = 0; i < N; i += 1) if (comp[i] < 0) alpha[i] = 0;
}

// Bounding box of what's left.
let x0 = W, y0 = H, x1 = -1, y1 = -1;
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    if (alpha[y * W + x] > 0.04) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
}
if (x1 < 0) {
  console.error("nothing left after removing the background: try --bg black or a lower --hard");
  process.exit(1);
}
const bw = x1 - x0 + 1;
const bh = y1 - y0 + 1;

// Fit: the figure HEIGHT of the canvas tall (or 94% wide, whichever is smaller), feet MARGIN above the bottom.
const scale = Math.min((SIZE * HEIGHT) / bh, (SIZE * 0.94) / bw);
const dw = bw * scale;
const dh = bh * scale;
const left = (SIZE - dw) / 2;
const top = SIZE * (1 - MARGIN) - dh;

// Area-average resample (premultiplied, so edges don't darken).
const out = new PNG({ width: SIZE, height: SIZE });
for (let Y = 0; Y < SIZE; Y += 1) {
  const sy0 = (Y - top) / scale + y0;
  const sy1 = (Y + 1 - top) / scale + y0;
  for (let X = 0; X < SIZE; X += 1) {
    const sx0 = (X - left) / scale + x0;
    const sx1 = (X + 1 - left) / scale + x0;
    let r = 0, g = 0, b = 0, a = 0, wsum = 0;
    for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy += 1) {
      if (sy < y0 || sy > y1) continue;
      const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
      for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx += 1) {
        if (sx < x0 || sx > x1) continue;
        const w = (Math.min(sx + 1, sx1) - Math.max(sx, sx0)) * wy;
        const i = sy * W + sx;
        const al = alpha[i];
        r += data[i * 4] * al * w;
        g += data[i * 4 + 1] * al * w;
        b += data[i * 4 + 2] * al * w;
        a += al * w;
        wsum += w;
      }
    }
    const o = (Y * SIZE + X) * 4;
    const area = (sx1 - sx0) * (sy1 - sy0);
    if (a > 0) {
      out.data[o] = Math.round(r / a);
      out.data[o + 1] = Math.round(g / a);
      out.data[o + 2] = Math.round(b / a);
    }
    out.data[o + 3] = Math.round(Math.min(1, a / area) * 255);
  }
}
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, PNG.sync.write(out));
console.log(`${path.basename(output)}: ${SIZE}x${SIZE}, figure ${Math.round(dw)}x${Math.round(dh)} from ${bw}x${bh} (bg ${BG})`);
