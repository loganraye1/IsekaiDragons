#!/usr/bin/env node
// Encode enemy sprite sheets as WebP (about a fifth the size of the PNG, no
// visible difference at game size) and point src/constants/spriteSheets.ts at
// the .webp. The PNG stays next to it as the editable master: touch-ups go on
// the PNG, then run this again. Only files the code requires ship in the app,
// so the masters add nothing to the download.
//
//   node scripts/sheets-webp.js            every sheet whose .webp is missing or older than its .png
//   node scripts/sheets-webp.js <key>...   just these (always re-encoded)
//   --dragon                                the dragons' sheets (assets/dragons/sheets) instead
//   [--quality 90]
//
// Needs ffmpeg (winget install Gyan.FFmpeg). animate-enemy.js runs this itself.

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const DIR = process.argv.includes("--dragon") ? "assets/dragons/sheets" : "assets/enemies/sheets";
const SHEETS = path.join(ROOT, ...DIR.split("/"));
const SPEC = path.join(ROOT, "src", "constants", "spriteSheets.ts");

function ffmpeg() {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch {
    const root = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages");
    for (const pkg of fs.existsSync(root) ? fs.readdirSync(root) : []) {
      if (!pkg.startsWith("Gyan.FFmpeg")) continue;
      for (const sub of fs.readdirSync(path.join(root, pkg))) {
        const exe = path.join(root, pkg, sub, "bin", "ffmpeg.exe");
        if (fs.existsSync(exe)) return exe;
      }
    }
    throw new Error('ffmpeg not found: install it with "winget install Gyan.FFmpeg"');
  }
}

/** Encode <key>.png to <key>.webp and switch its require in spriteSheets.ts (dir: the dragons' sheets live in assets/dragons/sheets). */
function toWebp(key, quality = 90, dir = "assets/enemies/sheets") {
  const png = path.join(ROOT, ...dir.split("/"), `${key}.png`);
  const webp = path.join(ROOT, ...dir.split("/"), `${key}.webp`);
  execFileSync(ffmpeg(), ["-v", "error", "-y", "-i", png, "-c:v", "libwebp", "-lossless", "0", "-quality", String(quality), "-compression_level", "6", "-pix_fmt", "yuva420p", webp]);
  let s = fs.readFileSync(SPEC, "utf8");
  const from = `${dir}/${key}.png"`;
  if (s.includes(from)) fs.writeFileSync(SPEC, s.split(from).join(`${dir}/${key}.webp"`));
  return { png: fs.statSync(png).size, webp: fs.statSync(webp).size };
}

module.exports = { toWebp };

if (require.main === module) {
  const args = process.argv.slice(2);
  const qi = args.indexOf("--quality");
  const quality = qi >= 0 ? Number(args[qi + 1]) : 90;
  const named = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--quality");
  const keys = named.length
    ? named
    : (fs.existsSync(SHEETS) ? fs.readdirSync(SHEETS) : []).filter((f) => f.endsWith(".png")).map((f) => f.slice(0, -4)).filter((k) => {
        const w = path.join(SHEETS, `${k}.webp`);
        return !fs.existsSync(w) || fs.statSync(w).mtimeMs < fs.statSync(path.join(SHEETS, `${k}.png`)).mtimeMs;
      });
  let a = 0, b = 0;
  for (const k of keys) {
    const r = toWebp(k, quality, DIR);
    a += r.png;
    b += r.webp;
  }
  const mb = (n) => (n / 1048576).toFixed(1);
  console.log(`${keys.length} sheets: ${mb(a)} MB as PNG -> ${mb(b)} MB as WebP`);
}
