#!/usr/bin/env node
// Pack animation frames into one sprite sheet for the battle lane
// (src/constants/spriteSheets.ts, docs/ART_NEEDED.md "Sprite sheets").
//
//   node scripts/pack-sheet.js <out.png> <frame1.png> <frame2.png> ... [--size 384] [--cols 4]
//        [--bg auto|white|black|none] [--soft 22] [--hard 70] [--height 0.85] [--margin 0.04]
//   node scripts/pack-sheet.js <out.png> <sheet.png> --grid 4x2 ...      (split one picture into frames)
//
// Each frame is cut out of its plain background (like art-fit.js: --bg auto
// takes the colour along the picture's edge; none if already transparent).
// All frames share ONE scale and position (fitted to the union of their
// outlines: the figure --height of a frame tall, its lowest point --margin
// above the bottom), so the figure doesn't jump or change size between frames.
// Frames go left to right, then top to bottom, --cols to a row. Prints the
// line to add to spriteSheets.ts.

const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const files = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const [output, ...inputs] = files;
if (!output || inputs.length === 0) {
  console.error("usage: node scripts/pack-sheet.js <out.png> <frame.png>... [--size 384] [--cols 4] [--grid CxR] [--bg auto|white|black|none]");
  process.exit(1);
}
const SIZE = Number(opt("size", 384));
const BG = opt("bg", "auto");
const SOFT = Number(opt("soft", 22));
const HARD = Number(opt("hard", 70));
const HEIGHT = Number(opt("height", 0.85));
const MARGIN = Number(opt("margin", 0.04));
const GRID = opt("grid", null);

// ---- Read the frames (split a grid picture if asked) ----
let frames = inputs.map((f) => PNG.sync.read(fs.readFileSync(f)));
if (GRID) {
  const [gc, gr] = GRID.split("x").map(Number);
  const pic = frames[0];
  const fw = Math.floor(pic.width / gc);
  const fh = Math.floor(pic.height / gr);
  frames = [];
  for (let r = 0; r < gr; r += 1) {
    for (let c = 0; c < gc; c += 1) {
      const f = new PNG({ width: fw, height: fh });
      for (let y = 0; y < fh; y += 1) pic.data.copy(f.data, y * fw * 4, ((r * fh + y) * pic.width + c * fw) * 4, ((r * fh + y) * pic.width + c * fw + fw) * 4);
      frames.push(f);
    }
  }
}
const COLS = Number(opt("cols", Math.min(frames.length, 4)));
const ROWS = Math.ceil(frames.length / COLS);

// ---- Cut each frame out of its background: alpha per pixel ----
function cutOut(png) {
  const { width: W, height: H, data } = png;
  const N = W * H;
  const alpha = new Float32Array(N).fill(1);
  if (BG !== "none") {
    let bgc;
    if (BG === "auto") {
      const ch = [[], [], []];
      const take = (i) => { for (let c = 0; c < 3; c += 1) ch[c].push(data[i * 4 + c]); };
      for (let x = 0; x < W; x += 2) { take(x); take((H - 1) * W + x); }
      for (let y = 0; y < H; y += 2) { take(y * W); take(y * W + W - 1); }
      bgc = ch.map((l) => l.sort((a, b) => a - b)[l.length >> 1]);
    } else bgc = BG === "black" ? [0, 0, 0] : [255, 255, 255];
    const dist = new Uint8Array(N);
    for (let i = 0; i < N; i += 1) {
      const o = i * 4;
      dist[i] = Math.max(Math.abs(data[o] - bgc[0]), Math.abs(data[o + 1] - bgc[1]), Math.abs(data[o + 2] - bgc[2]));
    }
    // Background is what's connected to the edge and close to its colour.
    const seen = new Uint8Array(N);
    const stack = [];
    const push = (i) => { if (!seen[i] && dist[i] < HARD) { seen[i] = 1; stack.push(i); } };
    for (let x = 0; x < W; x += 1) { push(x); push((H - 1) * W + x); }
    for (let y = 0; y < H; y += 1) { push(y * W); push(y * W + W - 1); }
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
        const o = i * 4;
        for (let c = 0; c < 3; c += 1) data[o + c] = Math.max(0, Math.min(255, Math.round((data[o + c] - (1 - a) * bgc[c]) / a)));
      }
    }
  }
  for (let i = 0; i < N; i += 1) alpha[i] *= data[i * 4 + 3] / 255;
  return alpha;
}
const alphas = frames.map(cutOut);

// ---- One box round every frame's figure (frames must be the same size) ----
const W = frames[0].width;
const H = frames[0].height;
if (frames.some((f) => f.width !== W || f.height !== H)) {
  console.error("all frames must be the same size");
  process.exit(1);
}
let x0 = W, y0 = H, x1 = -1, y1 = -1;
for (const alpha of alphas) {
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
}
if (x1 < 0) {
  console.error("nothing left after removing the background: try --bg black, --bg none or a lower --hard");
  process.exit(1);
}
const bw = x1 - x0 + 1;
const bh = y1 - y0 + 1;
const scale = Math.min((SIZE * HEIGHT) / bh, (SIZE * 0.94) / bw);
const left = (SIZE - bw * scale) / 2;
const top = SIZE * (1 - MARGIN) - bh * scale;

// ---- Resample each frame into its cell (area average, premultiplied) ----
const out = new PNG({ width: COLS * SIZE, height: ROWS * SIZE });
frames.forEach((png, f) => {
  const { data } = png;
  const alpha = alphas[f];
  const ox = (f % COLS) * SIZE;
  const oy = Math.floor(f / COLS) * SIZE;
  for (let Y = 0; Y < SIZE; Y += 1) {
    const sy0 = (Y - top) / scale + y0;
    const sy1 = (Y + 1 - top) / scale + y0;
    for (let X = 0; X < SIZE; X += 1) {
      const sx0 = (X - left) / scale + x0;
      const sx1 = (X + 1 - left) / scale + x0;
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy += 1) {
        if (sy < y0 || sy > y1) continue;
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx += 1) {
          if (sx < x0 || sx > x1) continue;
          const w = (Math.min(sx + 1, sx1) - Math.max(sx, sx0)) * wy;
          const i = sy * W + sx;
          const al = alpha[i] * w;
          r += data[i * 4] * al;
          g += data[i * 4 + 1] * al;
          b += data[i * 4 + 2] * al;
          a += al;
        }
      }
      const o = ((oy + Y) * out.width + ox + X) * 4;
      const area = (sx1 - sx0) * (sy1 - sy0);
      if (a > 0) {
        out.data[o] = Math.round(r / a);
        out.data[o + 1] = Math.round(g / a);
        out.data[o + 2] = Math.round(b / a);
      }
      out.data[o + 3] = Math.round(Math.min(1, a / area) * 255);
    }
  }
});
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, PNG.sync.write(out));
const rel = path.relative(path.join(__dirname, "..", "src", "constants"), path.resolve(output)).split(path.sep).join("/");
console.log(`${path.basename(output)}: ${frames.length} frames of ${SIZE}x${SIZE}, ${COLS}x${ROWS} (figure ${Math.round(bw * scale)}x${Math.round(bh * scale)} from ${bw}x${bh}, bg ${BG})`);
console.log(`spriteSheets.ts:  { image: require("${rel.startsWith(".") ? rel : "./" + rel}"), cols: ${COLS}, rows: ${ROWS}, anims: { walk: { from: 0, count: ${frames.length}, fps: 8 } } }`);
