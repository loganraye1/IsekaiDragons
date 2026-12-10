// Shrink the art the game loads to the largest size it's ever shown at, so the
// web build (and phones) download far less. Finds every PNG the code requires
// (require("...assets/....png") under src/ and app/), and for each one larger
// than its cap, resamples it down (area average, premultiplied alpha, so
// cut-out edges don't darken) and keeps the result only if the file got smaller.
//
//   node scripts/shrink-art.js          (shrink in place; git keeps the originals)
//   node scripts/shrink-art.js --dry    (report only)
//
// Caps (longest side, px): art with transparency (dragons, enemies, eggs,
// effects) 1024: the biggest it's drawn is about a phone's width at 3x; opaque
// pictures (backgrounds, story scenes) 1400, as they fill the screen.

const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

const ROOT = path.join(__dirname, "..");
const DRY = process.argv.includes("--dry");
const CAP_CUTOUT = 1024;
const CAP_OPAQUE = 1400;

function usedPngs() {
  const found = new Set();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|jsx?)$/.test(e.name)) {
        const text = fs.readFileSync(p, "utf8");
        for (const m of text.matchAll(/require\(\s*["']([^"']+\.png)["']\s*\)/g)) {
          const abs = path.resolve(path.dirname(p), m[1]);
          if (abs.includes(`${path.sep}assets${path.sep}`)) found.add(abs);
        }
      }
    }
  };
  for (const d of ["src", "app"]) if (fs.existsSync(path.join(ROOT, d))) walk(path.join(ROOT, d));
  return [...found].filter((f) => fs.existsSync(f)).sort();
}

function resize(src, w, h) {
  const { width: W, height: H, data } = src;
  const out = new PNG({ width: w, height: h });
  const sx = W / w;
  const sy = H / h;
  for (let Y = 0; Y < h; Y += 1) {
    const y0 = Y * sy;
    const y1 = y0 + sy;
    for (let X = 0; X < w; X += 1) {
      const x0 = X * sx;
      const x1 = x0 + sx;
      let r = 0, g = 0, b = 0, a = 0, area = 0;
      for (let yy = Math.floor(y0); yy < Math.min(H, Math.ceil(y1)); yy += 1) {
        const wy = Math.min(yy + 1, y1) - Math.max(yy, y0);
        for (let xx = Math.floor(x0); xx < Math.min(W, Math.ceil(x1)); xx += 1) {
          const wgt = (Math.min(xx + 1, x1) - Math.max(xx, x0)) * wy;
          const i = (yy * W + xx) * 4;
          const al = data[i + 3] / 255;
          r += data[i] * al * wgt;
          g += data[i + 1] * al * wgt;
          b += data[i + 2] * al * wgt;
          a += al * wgt;
          area += wgt;
        }
      }
      const o = (Y * w + X) * 4;
      if (a > 0) {
        out.data[o] = Math.round(r / a);
        out.data[o + 1] = Math.round(g / a);
        out.data[o + 2] = Math.round(b / a);
      }
      out.data[o + 3] = Math.round((a / area) * 255);
    }
  }
  return out;
}

function opaque(png) {
  for (let i = 3; i < png.data.length; i += 4) if (png.data[i] < 255) return false;
  return true;
}

let before = 0;
let after = 0;
let changed = 0;
const files = usedPngs();
for (const f of files) {
  const size = fs.statSync(f).size;
  before += size;
  let png;
  try {
    png = PNG.sync.read(fs.readFileSync(f));
  } catch {
    after += size;
    continue;
  }
  const cap = opaque(png) ? CAP_OPAQUE : CAP_CUTOUT;
  const long = Math.max(png.width, png.height);
  if (long <= cap) {
    after += size;
    continue;
  }
  const k = cap / long;
  const w = Math.max(1, Math.round(png.width * k));
  const h = Math.max(1, Math.round(png.height * k));
  const buf = PNG.sync.write(resize(png, w, h), { deflateLevel: 9 });
  if (buf.length >= size) {
    after += size;
    continue;
  }
  after += buf.length;
  changed += 1;
  if (!DRY) fs.writeFileSync(f, buf);
  console.log(`${path.relative(ROOT, f)}: ${png.width}x${png.height} ${Math.round(size / 1024)}KB -> ${w}x${h} ${Math.round(buf.length / 1024)}KB`);
}
const mb = (n) => (n / 1048576).toFixed(1);
console.log(`${files.length} images, ${changed} shrunk${DRY ? " (dry run)" : ""}: ${mb(before)} MB -> ${mb(after)} MB`);
