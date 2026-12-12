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
const S = loadTs("idleState"), A = loadTs("idleAchievements"), store = loadTs("idleStorage"), { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const fresh = () => ({ ...S.createIdleState(0), phase: "fight", element: "fire" });
(async () => {
  ok(new Set(A.ACHIEVEMENTS.map((a) => a.id)).size === A.ACHIEVEMENTS.length, `${A.ACHIEVEMENTS.length} achievements, unique ids`);
  let s = fresh();
  ok(A.claimAchievements(s).earned.length === 0 && A.claimAchievements(s).state === s, "nothing earned at start (same state back)");
  s = { ...s, stats: { ...s.stats, kills: 150, bestStage: 12 } };
  const r = A.claimAchievements(s);
  ok(JSON.stringify(r.earned.sort()) === JSON.stringify(["kills100", "stage10"]), "earns First Hunt + Into the Vault");
  ok(A.claimAchievements(r.state).earned.length === 0, "not earned twice");
  ok(Math.abs(S.goldMultiplier(r.state) / S.goldMultiplier(s) - 1.04) < 1e-9, "2 achievements = +4% gold");
  // Kept through Evolve and Rebirth
  const ev = S.evolve({ ...r.state, goldEarnedThisRun: 1e12, stage: 999 }, () => 0.2);
  ok(ev.achievements.length === 2, "Evolve keeps achievements");
  const rb = S.rebirth({ ...r.state, tier: MAX_TIER, stage: 200, goldEarnedThisRun: 1e12, stage: 999 }, () => 0.2);
  ok(rb.achievements.length === 2, "Rebirth keeps achievements");
  // Lower-is-better: fastest life
  const fast = A.ACHIEVEMENTS.find((a) => a.id === "fastLife");
  ok(!A.achievementDone(fast, fresh()) && A.achievementDone(fast, { ...fresh(), stats: { ...fresh().stats, fastestLifeSeconds: 900 } }), "fastest life under 20m counts; no life yet doesn't");
  ok(A.achievementProgress(fast, { ...fresh(), stats: { ...fresh().stats, fastestLifeSeconds: 2400 } }) === 0.5, "fastest life progress 20m/40m = 0.5");
  // Companion-based
  ok(A.claimAchievements({ ...fresh(), companions: { water: 25 } }).earned.includes("bonded1"), "bonding a companion earns Kindred");
  // advance never claims (stays exact); live claim happens outside
  const adv = S.advance({ ...fresh(), stats: { ...fresh().stats, kills: 99 } }, 120).state;
  ok(adv.achievements.length === 0 && adv.stats.kills > 100, "advance itself doesn't claim");
  // Old save without the field: earned quietly on load; with field: kept as saved
  const old = { ...fresh(), version: 2, stats: { ...S.createStats(0), kills: 2000, evolves: 1 } }; delete old.achievements;
  stored = JSON.stringify(old);
  const l = await store.loadIdleState();
  ok(["kills100", "kills1000", "evolve1"].every((id) => l.achievements.includes(id)), "old save: earned achievements claimed on load");
  stored = JSON.stringify({ ...fresh(), achievements: ["kills100", 5], stats: { ...S.createStats(0), kills: 2000 } });
  const l2 = await store.loadIdleState();
  ok(JSON.stringify(l2.achievements) === JSON.stringify(["kills100"]), "new-format save: list kept as saved (junk dropped), rest claimed live");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
