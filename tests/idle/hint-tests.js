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
loadTs("idleConfig").IDLE_CONFIG.evolve.minRunSeconds = 0; // these tests evolve straight away
const S = loadTs("idleState"), H = loadTs("idleHints"), store = loadTs("idleStorage"), { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const fresh = () => ({ ...S.createIdleState(0), phase: "fight", element: "fire" });
const due = (s) => H.dueHint(s)?.id ?? null;
(async () => {
  ok(due({ ...S.createIdleState(0) }) === null, "no tips during the egg phase");
  let s = fresh();
  ok(due(s) === "firstFight", "new fight: firstFight tip");
  s = H.dismissHint(s, "firstFight");
  ok(due(s) === null, "dismissed tip stays gone, nothing else due at stage 1");
  s = { ...s, stage: 5 };
  ok(due(s) === "companion0", "stage 5: first companion tip");
  s = H.dismissHint(s, "companion0");
  s = { ...s, stage: 61, goldEarnedThisRun: 1e12 };
  ok(due(s) === "companion1", "priority: companion1 before evolveReady");
  // (By the last landmark, stage 61, the later companions have unlocked too.)
  s = ["companion1", "companion2", "companion3"].reduce((a, h) => H.dismissHint(a, h), s);
  ok(due(s) === "evolveReady", "then evolveReady");
  s = H.dismissHint(s, "evolveReady");
  const ev = S.evolve(s, () => 0.1);
  ok(ev.seenHints.includes("evolveReady") && ev.seenHints.length === 7, "Evolve keeps seen tips (and Kindle's hello)");
  ok(due(ev) === "evolved", "Kindle cheers the first Evolve");
  ok(H.dismissHint(ev, "firstFight") === ev, "dismissing a seen tip is a no-op");
  const picked = H.dismissHint(S.chooseRelic(ev, ev.relicOffer[0]), "evolved");
  ok(due(picked) === "firstRelic", "first relic pick: relic tip");
  // Bond tip from levels; Ancient tip
  const b = ["firstRelic", "abilityFrenzy", "eggStats"].reduce((a, h) => H.dismissHint(a, h), picked);
  ok(due({ ...b, companions: { water: IDLE_CONFIG.companions.bondLevel } }) === "firstBond", "Lv 25 companion: bond tip");
  ok(due({ ...H.markReachedHints({ ...b }), tier: MAX_TIER }) === "ancient", "reaching Ancient: ancient tip");
  // Old save (no seenHints): reached tips are pre-marked, later ones still due
  const old = { ...fresh(), version: 2, stage: 22, tier: 1, stats: { ...S.createStats(0), evolves: 1, relicsFound: 1, bestStage: 30 } };
  delete old.seenHints;
  stored = JSON.stringify(old);
  const loaded = await store.loadIdleState();
  ok(["firstFight", "companion0", "companion1", "companion2", "companion3", "evolveReady", "firstRelic"].every((h) => loaded.seenHints.includes(h)) && due(loaded) === null, "old save: reached tips marked seen, none shown");
  ok(due({ ...loaded, tier: MAX_TIER }) === "ancient", "old save: later tips still come");
  // New-format save keeps its list as-is
  stored = JSON.stringify({ ...fresh(), stage: 30, seenHints: ["kindleHello", "firstFight"] });
  const l2 = await store.loadIdleState();
  ok(l2.seenHints.length === 2 && due(l2) === "companion0", "saved list kept; unseen reached tips still show");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
