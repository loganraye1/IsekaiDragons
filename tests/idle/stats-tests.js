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
{ const c = loadTs("idleConfig").IDLE_CONFIG; c.rebirth.minGold = 0; c.offline.rateMultiplier = 0.5; c.offline.maxMs = 8 * 3600000; c.evolve.thresholds = [9000, 27000, 81000, 243000]; } // mechanics tests: the pre-timeline numbers
const S = loadTs("idleState"), { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig"), store = loadTs("idleStorage");
// Pin the Rebirth dials these checks were written against (logic, not tuning).
Object.assign(IDLE_CONFIG.rebirth, { minStage: 40, minStagePerDepth: 3, baseStarscale: 4, stagesPerStarscale: 4, hpGrowthPerDepth: 3, thresholdGrowthPerDepth: 3 });
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

(async () => {
  // 1. Kills, gold, stages, best stage, fight time.
  const f0 = { ...S.createIdleState(0), phase: "fight", element: "fire", upgrades: { claws: 8, ferocity: 5, plunder: 3 } };
  const r = S.advance(f0, 300);
  ok(r.state.stats.kills === r.kills && close(r.state.stats.goldEarned, r.goldGained), `kills/gold tracked (${r.kills} kills)`);
  ok(r.state.stats.stagesCleared === r.state.stage - 1 && r.state.stats.bestStage === r.state.stage, `stages cleared ${r.state.stats.stagesCleared}, best stage ${r.state.stats.bestStage}`);
  ok(close(r.state.stats.fightSeconds, 300), "fight time +300s");
  // 2. Stepped == jump for every counter.
  let st = f0; for (let i = 0; i < 3000; i++) st = S.advance(st, 0.1).state;
  ok(st.stats.kills === r.state.stats.kills && st.stats.stagesCleared === r.state.stats.stagesCleared && close(st.stats.goldEarned, r.state.stats.goldEarned) && Math.abs(st.stats.fightSeconds - 300) < 1e-6, "stepped play gives the same stats as one jump");
  // 3. Egg phase: taps count, essence time is not fight time.
  let egg = S.chooseEgg(S.createIdleState(0), "water");
  egg = S.tapEgg(S.tapEgg(egg)); egg = S.advance(egg, 50).state;
  ok(egg.stats.eggTaps === 2 && egg.stats.fightSeconds === 0, "egg taps 2, no fight time in the egg phase");
  // 4. Evolve, relic pick, Rebirth, fastest life, Ancient best.
  let g = { ...S.createIdleState(0), phase: "fight", element: "fire", goldEarnedThisRun: 1e30, stage: 999 };
  g = S.advance(g, 100).state;                       // 100s of life 1
  g = S.evolve(g, () => 0.4); g = S.chooseRelic(g, g.relicOffer[0]);
  ok(g.stats.evolves === 1 && g.stats.relicsFound === 1 && g.stats.fightSeconds >= 100, "Evolve and relic pick counted; stats survive Evolve");
  g = { ...g, tier: MAX_TIER, stage: 400, upgrades: { ...g.upgrades, scales: 100000 }, stats: { ...g.stats, bestAncientStage: 400 } };
  g = S.advance(g, 20).state;
  ok(g.stats.bestAncientStage >= 400, "highest Ancient stage tracked");
  const gain = S.starscaleGain(g);
  const life1 = g.stats.fightSeconds;
  g = S.rebirth(g, () => 0.4);
  ok(g.stats.rebirths === 1 && g.stats.deepestDepth === 1 && g.stats.starscaleEarned === gain, `Rebirth counted, depth 1, +${gain} starscale`);
  ok(close(g.stats.fastestLifeSeconds, life1) && S.lifeSeconds(g) === 0, `fastest life ${life1.toFixed(1)}s, new life starts at 0`);
  g = { ...S.advance({ ...g, relicOffer: null, goldEarnedThisRun: 0 }, 30).state };
  ok(close(S.lifeSeconds(g), 30), "time this life counts from Rebirth");
  // 5. Offline: away time counted (capped), fight time at the offline rate.
  const away = S.offlineEarnings({ ...f0, lastSeenAt: 0 }, 2 * 3_600_000);
  ok(away.state.stats.awayMs === 2 * 3_600_000 && close(away.state.stats.fightSeconds, 3600), "2h away: 2h counted, 1h of fight time");
  // 6. Reset clears; dev save keeps the record.
  ok(S.createIdleState(5).stats.kills === 0, "fresh game: empty record");
  const dev = loadTs("devSaves").buildDevSave("ancientReady", g);
  ok(dev.stats === g.stats && dev.tier === MAX_TIER, "dev test save keeps the real record");
  // 7. Load: an older save without stats is backfilled; a save with stats round-trips.
  stored = JSON.stringify({ ...S.createIdleState(0), phase: "fight", element: "earth", depth: 2, tier: 3, stage: 37, starscale: 9,
    relics: { wardensCoin: 3, umbralEye: 1 }, equippedRelics: ["wardensCoin"], stats: undefined });
  const old = await store.loadIdleState();
  ok(old.stats.evolves === 11 && old.stats.rebirths === 2 && old.stats.deepestDepth === 2 && old.stats.starscaleEarned === 9 && old.stats.relicsFound === 4 && old.stats.bestStage === 37 && old.stats.goldEarned === 0,
    `old save backfilled: evolves ${old.stats.evolves}, rebirths ${old.stats.rebirths}, relics ${old.stats.relicsFound}`);
  await store.saveIdleState(g);
  const back = await store.loadIdleState();
  ok(JSON.stringify(back.stats) === JSON.stringify(g.stats), "stats survive save and load");
  console.log(fails ? `${fails} FAILED` : "all passed");
  process.exit(fails ? 1 : 0);
})();
