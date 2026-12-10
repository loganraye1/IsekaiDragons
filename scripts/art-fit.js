#!/usr/bin/env node
// Cut a Midjourney sprite out of its plain background and fit it to the game's
// sprite rules (docs/ART_NEEDED.md): square transparent PNG, the figure about
// 85% of the height, centered, its lowest point 4% above the bottom.
//
//   node scripts/art-fit.js <in.png> <out.png> [--size 768] [--bg white|black|none]
//        [--height 0.85] [--margin 0.04] [--soft 22] [--hard 70]
//
// --bg: the plain background to remove (white by default; black for pale or
// glowing subjects; none if the file is already transparent). Background is
// what's connected to the picture's edge and close to that color: pixels within
// --soft of it go fully clear, ones between --soft and --hard fade, so soft
// edges (fur, smoke, glow) keep a smooth outline. Colors on the faded edge are
// un-mixed from the background so there's no white fringe.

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
const BG = opt("bg", "white");
const HEIGHT = Number(opt("height", 0.85));
const MARGIN = Number(opt("margin", 0.04));
const SOFT = Number(opt("soft", 22));
const HARD = Number(opt("hard", 70));

const src = PNG.sync.read(fs.readFileSync(input));
const { width: W, height: H, data } = src;
const N = W * H;
const alpha = new Float32Array(N).fill(1);

if (BG !== "none") {
  const bg = BG === "black" ? 0 : 255;
  const dist = new Uint8Array(N);
  for (let i = 0; i < N; i += 1) {
    const o = i * 4;
    dist[i] = Math.max(Math.abs(data[o] - bg), Math.abs(data[o + 1] - bg), Math.abs(data[o + 2] - bg));
  }
  // Flood from the border through near-background pixels.
  const seen = new Uint8Array(N);
  const stack = [];
  const push = (i) => {
    if (!seen[i] && dist[i] < HARD) {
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
  while (stack.length) {
    const i = stack.pop();
    const x = i % W;
    if (x > 0) push(i - 1);
    if (x < W - 1) push(i + 1);
    if (i >= W) push(i - W);
    if (i < N - W) push(i + W);
  }
  for (let i = 0; i < N; i += 1) {
    if (!seen[i]) continue;
    const a = Math.max(0, Math.min(1, (dist[i] - SOFT) / (HARD - SOFT)));
    alpha[i] = a;
    if (a > 0 && a < 1) {
      // Un-mix the background: observed = a * color + (1 - a) * bg.
      const o = i * 4;
      for (let c = 0; c < 3; c += 1) data[o + c] = Math.max(0, Math.min(255, Math.round((data[o + c] - (1 - a) * bg) / a)));
    }
  }
}
for (let i = 0; i < N; i += 1) alpha[i] *= data[i * 4 + 3] / 255;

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
