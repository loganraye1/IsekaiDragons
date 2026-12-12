process.chdir(process.argv[2]);
const fs = require("fs"), path = require("path"), Module = require("module");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));
const dir = path.join(process.cwd(), "src", "idle"); const cache = {};
let stored = null;
const asyncStub = { __esModule: true, default: { getItem: async () => stored, setItem: async (k, v) => { stored = v; }, removeItem: async () => { stored = null; } } };
function loadTs(n) { if (cache[n]) return cache[n].exports; const f = path.join(dir, n + ".ts");
  const { outputText } = ts.transpileModule(fs.readFileSync(f, "utf8"), { compilerOptions: { module: 1, target: 7, esModuleInterop: true } });
  const m = new Module(f); cache[n] = m;
  m.require = (r) => (r.startsWith("./") ? loadTs(r.slice(2)) : r === "../content" ? loadTs("../content") : r === "@react-native-async-storage/async-storage" ? asyncStub : require(r));
  m._compile(outputText, f); return m.exports; }
const S = loadTs("idleState"), store = loadTs("idleStorage"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
(async () => {
  const st = { ...S.createIdleState(0), phase: "fight", element: "fire" };
  const rich = { ...st, goldEarnedThisRun: 1e12, stage: 999 };
  ok(!S.canEvolve(rich) && S.evolveWait(rich) === 60, "enough gold but no fighting yet: wait 60s");
  const later = S.advance(rich, 59).state;
  ok(!S.canEvolve(later) && Math.abs(S.evolveWait(later) - 1) < 1e-6, "59s later: 1s to go");
  const ready = S.advance(later, 1).state;
  ok(S.canEvolve(ready), "60s of fighting: ready");
  const evolved = S.evolve(ready, () => 0.5, 0);
  ok(evolved.tier === ready.tier + 1 && evolved.stats.runStartSeconds === evolved.stats.fightSeconds && S.evolveWait({ ...evolved, goldEarnedThisRun: 1e15, stage: 999 }) === 60, "Evolve starts a new 60s run");
  ok(!S.canEvolve({ ...ready, stage: 60 }) && S.canEvolve({ ...ready, stage: 61, goldEarnedThisRun: 0 }), "time alone isn't enough: the last landmark (gold doesn't matter)");
  // Old saves (no runStartSeconds) count from 0 and are not blocked
  stored = JSON.stringify({ ...ready, version: 2, stats: { ...ready.stats, runStartSeconds: undefined } });
  const l = await store.loadIdleState();
  ok(S.canEvolve(l), "old save without runStartSeconds isn't held back");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
