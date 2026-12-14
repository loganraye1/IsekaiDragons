#!/usr/bin/env node
// Shrink the app's art: every PNG/JPG the code requires (src/**, App.tsx) of
// at least --min KB is encoded as WebP next to it and the require switched to
// the .webp. The original stays as the master (it no longer ships: only
// required files go in the app). Re-run after replacing a master: a .webp
// older than its master is re-encoded (also for requires already on .webp). Enemy sprite sheets have their own
// script (sheets-webp.js) but this handles them the same way.
//
//   node scripts/art-webp.js [--dry] [--min 60] [--quality 90]
//
// Needs ffmpeg (winget install Gyan.FFmpeg).

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const DRY = args.includes("--dry");
const MIN = Number(opt("--min", 60)) * 1024;
const Q = Number(opt("--quality", 90));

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

function codeFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) codeFiles(p, out);
    else if (/\.(ts|tsx|js|jsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = [...codeFiles(path.join(ROOT, "src")), ...["App.tsx", "App.js"].map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f))];
const RE = /require\((["'])([^"']+\.(?:png|jpe?g))\1\)/gi;
const FF = DRY ? null : ffmpeg();
let before = 0, after = 0, done = 0, skipped = 0;
const encoded = new Map(); // master path -> webp size

for (const file of files) {
  let s = fs.readFileSync(file, "utf8");
  let changed = false;
  s = s.replace(RE, (whole, q, rel) => {
    const master = path.resolve(path.dirname(file), rel);
    if (!fs.existsSync(master)) return whole;
    const size = fs.statSync(master).size;
    if (size < MIN) { skipped++; return whole; }
    const webp = master.replace(/\.(png|jpe?g)$/i, ".webp");
    if (!encoded.has(master)) {
      if (!DRY && (!fs.existsSync(webp) || fs.statSync(webp).mtimeMs < fs.statSync(master).mtimeMs)) {
        const png = /\.png$/i.test(master);
        execFileSync(FF, ["-v", "error", "-y", "-i", master, "-c:v", "libwebp", "-lossless", "0", "-quality", String(Q), "-compression_level", "6", "-pix_fmt", png ? "yuva420p" : "yuv420p", webp]);
      }
      encoded.set(master, DRY ? size / 5 : fs.statSync(webp).size);
      before += size;
      after += encoded.get(master);
      done++;
    }
    changed = true;
    return `require(${q}${rel.replace(/\.(png|jpe?g)$/i, ".webp")}${q})`;
  });
  if (changed && !DRY) fs.writeFileSync(file, s);
}

// Requires already on .webp whose master (the .png or .jpg beside it) was
// replaced since: re-encode, so a new picture dropped over its old master shows.
const WEBP_RE = /require\((["'])([^"']+)\.webp\1\)/gi;
const seen = new Set();
for (const file of files) {
  for (const m of fs.readFileSync(file, "utf8").matchAll(WEBP_RE)) {
    const webp = path.resolve(path.dirname(file), m[2] + ".webp");
    if (seen.has(webp) || !fs.existsSync(webp)) continue;
    seen.add(webp);
    const master = [".png", ".jpg", ".jpeg"].map((e) => webp.slice(0, -5) + e).find((p) => fs.existsSync(p));
    if (!master || fs.statSync(webp).mtimeMs >= fs.statSync(master).mtimeMs) continue;
    if (!DRY) execFileSync(FF, ["-v", "error", "-y", "-i", master, "-c:v", "libwebp", "-lossless", "0", "-quality", String(Q), "-compression_level", "6", "-pix_fmt", /\.png$/i.test(master) ? "yuva420p" : "yuv420p", webp]);
    console.log(`${DRY ? "[dry] would re-encode" : "re-encoded"} ${path.relative(ROOT, webp)} (its master is newer)`);
  }
}

const mb = (n) => (n / 1048576).toFixed(1);
console.log(`${DRY ? "[dry] " : ""}${done} pictures: ${mb(before)} MB -> ${mb(after)} MB${DRY ? " (guessed)" : ""}; ${skipped} small requires left as they are`);
