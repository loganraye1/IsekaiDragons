// Give a lane ground strip soft, slightly wavy transparent sides, so it fades
// smoothly into the floor's painting beside the path (the game draws it in one
// column; a hard-edged strip needed stepped fades that showed as a staircase).
// The waves repeat exactly over the strip's height, so it still tiles top to bottom.
//
//   node scripts/ground-edges.js <in.png> <out.png> [--fade 0.2] [--wave 0.035]
//
// --fade: how much of each side fades out (a fraction of the width).
// --wave: how far the fade's edge wanders in and out (a fraction of the width).
// Input is an opaque PNG (a JPEG strip: save it as a PNG first).

const fs = require("fs");
const { PNG } = require("pngjs");

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : def;
};
const [inFile, outFile] = args;
if (!inFile || !outFile) {
  console.error("usage: node scripts/ground-edges.js <in.png> <out.png> [--fade 0.2] [--wave 0.035]");
  process.exit(1);
}
const fade = opt("fade", 0.2);
const wave = opt("wave", 0.035);

const im = PNG.sync.read(fs.readFileSync(inFile));
const { width: W, height: H } = im;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
for (let y = 0; y < H; y += 1) {
  const a = (2 * Math.PI * y) / H;
  // Whole numbers of waves over the height, so the top and bottom rows match.
  const wl = wave * (0.6 * Math.sin(2 * a + 0.7) + 0.4 * Math.sin(5 * a + 2.1));
  const wr = wave * (0.6 * Math.sin(3 * a + 1.9) + 0.4 * Math.sin(4 * a + 0.3));
  for (let x = 0; x < W; x += 1) {
    const u = x / (W - 1);
    const left = smooth((u - wave - wl) / fade);
    const right = smooth((1 - u - wave - wr) / fade);
    const i = (y * W + x) * 4;
    im.data[i + 3] = Math.round(im.data[i + 3] * Math.min(left, right));
  }
}
fs.writeFileSync(outFile, PNG.sync.write(im, { deflateLevel: 9 }));
console.log(`${outFile}: ${W}x${H}, ${(fs.statSync(outFile).size / 1024).toFixed(0)} KB`);
