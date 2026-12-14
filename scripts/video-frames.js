// Pull evenly spaced frames out of a short animation video (Midjourney
// Animate, Kling, Runway...) for scripts/pack-sheet.js.
//
//   node scripts/video-frames.js <video.mp4> <out-dir> [--frames 12] [--from 0] [--to <end>]
//
// Writes <out-dir>/f01.png ... and prints the pack-sheet.js line to run next.
// --from / --to (seconds) keep only part of the clip (a loop that settles, an
// attack without the wind-down). Needs ffmpeg (winget install Gyan.FFmpeg).
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : dflt;
};
const [video, outDir] = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!video || !outDir) {
  console.error("usage: node scripts/video-frames.js <video.mp4> <out-dir> [--frames 12] [--from 0] [--to <end>]");
  process.exit(1);
}

// ffmpeg on PATH, or where winget puts it.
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

const ffmpeg = tool("ffmpeg");
const ffprobe = tool("ffprobe");
const duration = Number(execFileSync(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], { encoding: "utf8" }).trim());
const from = flag("--from", 0);
const to = Math.min(duration, flag("--to", duration));
const n = Math.max(2, flag("--frames", 12));
const span = to - from;
if (!(span > 0)) throw new Error(`nothing between --from ${from} and --to ${to} (clip is ${duration.toFixed(2)} s)`);

fs.mkdirSync(outDir, { recursive: true });
const files = [];
for (let i = 0; i < n; i += 1) {
  // Evenly spaced, the last one a step before the end so a loop doesn't repeat its first frame.
  const t = from + (span * i) / n;
  const file = path.join(outDir, `f${String(i + 1).padStart(2, "0")}.png`);
  execFileSync(ffmpeg, ["-v", "error", "-y", "-ss", t.toFixed(3), "-i", video, "-frames:v", "1", file]);
  files.push(file);
}
console.log(`${n} frames from ${from.toFixed(2)}-${to.toFixed(2)} s of ${path.basename(video)} -> ${outDir}`);
console.log(`next: node scripts/pack-sheet.js <out-sheet.png> ${files.map((f) => JSON.stringify(f)).join(" ")} --bg white`);
