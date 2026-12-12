// Prepare a Midjourney ground strip (a flat, top-down path that repeats top to
// bottom) for the scrolling lane: the plain background Midjourney often leaves
// around the path (white, or black) is filled with ground in the strip's own
// colors, and it's shrunk to the size the game draws it at.
//
//   node scripts/ground-fit.js <in.png> <out.png> [--bg white|black|none] [--width 512]
//                              [--soft 18] [--hard 60] [--fill #rrggbb] [--all]
//                              [--wide 7 --side 0.3]
//
// --bg: the background to fill (found by flooding in from the image edges, so
// white petals inside the scenery are kept; --all fills every background-colored
// speck, for strips with nothing white or black worth keeping). --fill: the ground color to use
// (default: the average of the scenery along the strip's sides, a bit darker).
// The result stays seamless top to bottom: the fill is one color plus fine grain.
// --wide N: for a strip whose path runs up the middle with scenery to both edges,
// make it N strips wide: the strip in the middle, and beside it only its
// path-free scenery (the outer --side fraction of each edge) repeated outward,
// every other copy mirrored so the copies meet without a seam. One path in a
// wide field (repeating the whole strip would show a path beside the path).
// --width is then the width of the middle strip.
// Then give it soft sides with scripts/ground-edges.js (a strip drawn alone, not --wide),
// or make it a JPEG for a --wide strip (scripts/shrink-art.js does opaque pictures).

const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const [input, output] = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!input || !output) {
  console.error("usage: node scripts/ground-fit.js <in.png> <out.png> [--bg white|black|none] [--width 512]");
  process.exit(1);
}
const BG = opt("bg", "white");
const WIDTH = Number(opt("width", 512));
const SOFT = Number(opt("soft", 18));
const HARD = Number(opt("hard", 60));

const src = PNG.sync.read(fs.readFileSync(input));
const { width: W, height: H, data } = src;
const N = W * H;

// How far each pixel is from the background color (0 = exactly it).
const bgc = BG === "black" ? [0, 0, 0] : [255, 255, 255];
const dist = new Uint8Array(N);
for (let i = 0; i < N; i += 1) {
  const o = i * 4;
  dist[i] = Math.max(Math.abs(data[o] - bgc[0]), Math.abs(data[o + 1] - bgc[1]), Math.abs(data[o + 2] - bgc[2]));
}
// Flood in from the edges through background-ish pixels.
const bg = new Uint8Array(N);
if (BG !== "none" && args.includes("--all")) {
  for (let i = 0; i < N; i += 1) if (dist[i] < HARD) bg[i] = 1;
} else if (BG !== "none") {
  const stack = [];
  for (let x = 0; x < W; x += 1) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y += 1) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const i = stack.pop();
    if (bg[i] || dist[i] >= HARD) continue;
    bg[i] = 1;
    const x = i % W;
    const y = (i - x) / W;
    if (x > 0) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - W);
    if (y < H - 1) stack.push(i + W);
  }
}

// The fill: the scenery along both sides (outer fifth), averaged and darkened.
let fill = opt("fill", "");
let fc;
if (fill) fc = [1, 3, 5].map((k) => parseInt(fill.slice(k, k + 2), 16));
else {
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2) {
      if (x > W * 0.2 && x < W * 0.8) continue;
      const i = y * W + x;
      if (bg[i]) continue;
      r += data[i * 4];
      g += data[i * 4 + 1];
      b += data[i * 4 + 2];
      n += 1;
    }
  fc = n ? [r / n, g / n, b / n].map((v) => Math.round(v * 0.8)) : [60, 60, 60];
}

// Fill: background pixels become ground; edge pixels fade between the two.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const out = new PNG({ width: W, height: H });
for (let i = 0; i < N; i += 1) {
  const o = i * 4;
  const grain = (rand() - 0.5) * 14;
  const keep = bg[i] ? Math.max(0, Math.min(1, (dist[i] - SOFT) / (HARD - SOFT))) : 1;
  for (let c = 0; c < 3; c += 1) out.data[o + c] = Math.max(0, Math.min(255, Math.round(data[o + c] * keep + (fc[c] + grain) * (1 - keep))));
  out.data[o + 3] = 255;
}

// Widen: the strip in the middle, its edge scenery repeated outward (mirrored every other copy).
const WIDE = Number(opt("wide", 1));
let flat = out;
let FW = W;
if (WIDE > 1) {
  const side = Math.max(1, Math.round(W * Number(opt("side", 0.3))));
  FW = W * WIDE;
  flat = new PNG({ width: FW, height: H });
  const x0 = (FW - W) / 2;
  // Copy k of the scenery beside the strip (k = 0 touches it): which strip
  // column it shows at offset r into the copy, and how far it's slid up the
  // strip (each copy its own amount, so the field doesn't look like a
  // kaleidoscope; the strip tiles top to bottom, so sliding leaves no seam).
  const slide = (k, right) => (k === 0 ? 0 : Math.floor((((k * 0.618 + (right ? 0.31 : 0.77)) % 1) * H)));
  const colOf = (k, r, right) => {
    const m = k % 2 === 0 ? r : side - 1 - r;
    return right ? m : W - 1 - m;
  };
  const px = (sxx, yy) => (yy * W + sxx) * 4;
  const BLEND = Math.max(2, Math.round(side * 0.25));
  for (let y = 0; y < H; y += 1)
    for (let X = 0; X < FW; X += 1) {
      const o = (y * FW + X) * 4;
      if (X >= x0 && X < x0 + W) {
        out.data.copy(flat.data, o, px(X - x0, y), px(X - x0, y) + 4);
        continue;
      }
      const right = X >= x0 + W;
      const d = right ? X - (x0 + W) : x0 - 1 - X;
      const k = Math.floor(d / side);
      const r = d % side;
      const p1 = px(colOf(k, r, right), (y + slide(k, right)) % H);
      // Near the far edge of this copy, blend into the next copy (same column, its own slide).
      const toEdge = side - 1 - r;
      if (toEdge < BLEND) {
        const t = 0.5 * (1 - toEdge / BLEND);
        const p2 = px(colOf(k + 1, side - 1 - r, right), (y + slide(k + 1, right)) % H);
        for (let c = 0; c < 3; c += 1) flat.data[o + c] = Math.round(out.data[p1 + c] * (1 - t) + out.data[p2 + c] * t);
        flat.data[o + 3] = 255;
      } else if (r < BLEND && k > 0) {
        const t = 0.5 * (1 - r / BLEND);
        const p2 = px(colOf(k - 1, side - 1 - r, right), (y + slide(k - 1, right)) % H);
        for (let c = 0; c < 3; c += 1) flat.data[o + c] = Math.round(out.data[p1 + c] * (1 - t) + out.data[p2 + c] * t);
        flat.data[o + 3] = 255;
      } else out.data.copy(flat.data, o, p1, p1 + 4);
    }
}

// Shrink so the middle strip is WIDTH wide (area average).
const w = Math.min(WIDTH * WIDE, FW);
const h = Math.round((H * w) / FW);
const small = new PNG({ width: w, height: h });
const sx = FW / w;
const sy = H / h;
for (let Y = 0; Y < h; Y += 1)
  for (let X = 0; X < w; X += 1) {
    const acc = [0, 0, 0];
    let area = 0;
    for (let yy = Math.floor(Y * sy); yy < Math.min(H, Math.ceil((Y + 1) * sy)); yy += 1) {
      const wy = Math.min(yy + 1, (Y + 1) * sy) - Math.max(yy, Y * sy);
      for (let xx = Math.floor(X * sx); xx < Math.min(FW, Math.ceil((X + 1) * sx)); xx += 1) {
        const wgt = (Math.min(xx + 1, (X + 1) * sx) - Math.max(xx, X * sx)) * wy;
        const k = (yy * FW + xx) * 4;
        for (let c = 0; c < 3; c += 1) acc[c] += flat.data[k + c] * wgt;
        area += wgt;
      }
    }
    const o = (Y * w + X) * 4;
    for (let c = 0; c < 3; c += 1) small.data[o + c] = Math.round(acc[c] / area);
    small.data[o + 3] = 255;
  }
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, PNG.sync.write(small));
const hex = "#" + fc.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const filled = bg.reduce((n, v) => n + v, 0);
console.log(`${path.basename(output)}: ${w}x${h}, filled ${Math.round((filled / N) * 100)}% with ${hex}`);
