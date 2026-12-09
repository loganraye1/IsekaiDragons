// Stand-in art for the cute Floor 1 enemies: the bouncy slime, cropped and
// hue-shifted into each element's color. Replace the files in
// assets/enemies/cute/ with real art (same names) whenever it's ready.
//   node scripts/gen-cute-placeholders.js

const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

const SRC = path.join(__dirname, "..", "assets", "enemies", "bouncy-slime-cutout.png");
const OUT = path.join(__dirname, "..", "assets", "enemies", "cute");
// Target hue (degrees) and saturation scale per element. The source slime is blue (~205).
const ELEMENTS = {
  light: { hue: 48, sat: 1.0, light: 1.12 },
  water: { hue: 205, sat: 1.0, light: 1.0 },
  earth: { hue: 105, sat: 0.75, light: 0.95 },
  fire: { hue: 18, sat: 1.0, light: 1.05 },
  dark: { hue: 275, sat: 0.8, light: 0.9 }
};

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  if (s === 0) return [l, l, l].map((v) => Math.round(v * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255));
}

const src = PNG.sync.read(fs.readFileSync(SRC));
// Crop to the visible pixels plus a margin, then pad to a square.
let x0 = src.width, y0 = src.height, x1 = 0, y1 = 0;
for (let y = 0; y < src.height; y++)
  for (let x = 0; x < src.width; x++)
    if (src.data[(y * src.width + x) * 4 + 3] > 12) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
const side = Math.ceil(Math.max(x1 - x0, y1 - y0) * 1.08);
const offX = Math.floor((side - (x1 - x0)) / 2) - x0;
const offY = side - (y1 - y0) - Math.floor(side * 0.02) - y0; // sit on the bottom edge

fs.mkdirSync(OUT, { recursive: true });
for (const [el, t] of Object.entries(ELEMENTS)) {
  const out = new PNG({ width: side, height: side });
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = (y * src.width + x) * 4;
      const a = src.data[i + 3];
      if (a === 0) continue;
      const [h, s, l] = rgbToHsl(src.data[i], src.data[i + 1], src.data[i + 2]);
      // Shift only colored pixels; keep whites/greys (highlights, eyes) as they are.
      const [r, g, b] = s > 0.15 ? hslToRgb(h - 205 + t.hue, Math.min(1, s * t.sat), Math.min(0.97, l * t.light)) : [src.data[i], src.data[i + 1], src.data[i + 2]];
      const j = ((y + offY) * side + (x + offX)) * 4;
      out.data[j] = r; out.data[j + 1] = g; out.data[j + 2] = b; out.data[j + 3] = a;
    }
  // Downscale 2x for size (box filter).
  const half = new PNG({ width: Math.floor(side / 2), height: Math.floor(side / 2) });
  for (let y = 0; y < half.height; y++)
    for (let x = 0; x < half.width; x++) {
      const acc = [0, 0, 0, 0];
      let wsum = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const k = ((y * 2 + dy) * side + (x * 2 + dx)) * 4;
        const a = out.data[k + 3];
        acc[0] += out.data[k] * a; acc[1] += out.data[k + 1] * a; acc[2] += out.data[k + 2] * a; acc[3] += a;
        wsum += a;
      }
      const k = (y * half.width + x) * 4;
      if (wsum > 0) { half.data[k] = acc[0] / wsum; half.data[k + 1] = acc[1] / wsum; half.data[k + 2] = acc[2] / wsum; }
      half.data[k + 3] = acc[3] / 4;
    }
  const buf = PNG.sync.write(half);
  fs.writeFileSync(path.join(OUT, `${el}-critter.png`), buf);
  fs.writeFileSync(path.join(OUT, `${el}-boss.png`), buf);
  console.log(`${el}: ${half.width}x${half.height}, ${(buf.length / 1024).toFixed(0)} KB`);
}
