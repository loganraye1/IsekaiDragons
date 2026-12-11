// Runs every idle-game test suite in tests/idle and reports the failures.
//   npm test                 all suites
//   npm test -- combat pace  only the suites whose names contain "combat" or "pace"
// Each suite is a plain node script: it loads the game's TypeScript straight
// from src/idle (transpiled in memory, no build step), prints PASS / FAIL lines
// and exits non-zero on a failure. They take the repo root as their argument.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const dir = path.join(__dirname, "idle");
const only = process.argv.slice(2);
const suites = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith("-tests.js"))
  .filter((f) => only.length === 0 || only.some((o) => f.includes(o)))
  .sort();

let failedSuites = 0;
let passes = 0;
const started = Date.now();
for (const file of suites) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(dir, file), root], { encoding: "utf8", timeout: 300000 });
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`;
  const fails = out.split("\n").filter((l) => l.startsWith("FAIL"));
  passes += out.split("\n").filter((l) => l.startsWith("PASS")).length;
  const broke = r.status !== 0 || fails.length > 0 || /Error/.test(r.stderr ?? "");
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (broke) {
    failedSuites += 1;
    console.log(`FAIL ${file} (${secs}s)`);
    for (const l of fails) console.log(`     ${l}`);
    if (fails.length === 0) console.log(out.split("\n").slice(-15).map((l) => `     ${l}`).join("\n"));
  } else {
    console.log(`ok   ${file} (${secs}s)`);
  }
}
const total = ((Date.now() - started) / 1000).toFixed(0);
console.log(`\n${suites.length - failedSuites}/${suites.length} suites passed, ${passes} checks, ${total}s`);
process.exit(failedSuites > 0 ? 1 : 0);
