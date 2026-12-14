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
const S = loadTs("idleState"), store = loadTs("idleStorage"), Gr = loadTs("idleGear"), { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", ...over });
(async () => {
  const th = IDLE_CONFIG.evolve.thresholds;
  ok(th.every((t, i) => i === 0 || t > th[i - 1]) && S.evolveThreshold(0) === th[0] && S.evolveThreshold(3) === th[3], "per-tier Evolve targets, increasing");
  ok(near(S.evolveThreshold(1, 2), th[1] * Math.pow(IDLE_CONFIG.rebirth.thresholdGrowthPerDepth, 2)), "depth still scales them");
  // Companion prices keep their old curve (not the new targets)
  const c0 = S.companionCost(fight({ tier: 0 }), "water", 0), c2 = S.companionCost(fight({ tier: 2 }), "water", 0);
  ok(near(c2 / c0, 1), "spirit prices (essence) don't scale with tier");
  // Rebirth needs the Ancient's last landmark (gold doesn't matter)
  const goal = S.evolveGoal(fight({ tier: MAX_TIER }));
  const anc = fight({ tier: MAX_TIER, stage: goal, goldEarnedThisRun: 1e300 });
  ok(!S.canRebirth(anc) && S.canRebirth({ ...anc, stage: goal + 1, goldEarnedThisRun: 0 }), "Rebirth needs the last landmark, not gold");
  ok(S.starscaleGain(anc) === 0 && S.starscaleGain({ ...anc, stage: goal + 1 }) > 0, "no starscale before it unlocks");
  // Offline: full speed, 12h, can go above 100%
  ok(IDLE_CONFIG.offline.rateMultiplier === 1 && IDLE_CONFIG.offline.maxMs === 12 * 3600000, "offline: 100% speed, 12h cap");
  const pearl = fight({ relics: { tidecallerPearl: 2 }, equippedRelics: ["tidecallerPearl"] });
  ok(near(S.offlineRate(pearl), 1.2), "Tidecaller Pearl: time away counts 120%");
  // Ore: fractions add up; elites pay only when pushing
  const s0 = fight({ tier: 1, upgrades: { ...S.createIdleState(0).upgrades, claws: 60, tail: 8, breath: 8, scales: 40 }, stage: 10, killsInStage: 5 });
  const pushed = S.advance(s0, 120).state;
  ok(pushed.stats.elitesBeaten >= 1 && pushed.forge.ore >= IDLE_CONFIG.gear.ore.elite, "elite cleared while pushing pays Ore");
  let farm = { ...s0, retreated: true }; for (let i = 0; i < 2000 && farm.stats.elitesBeaten === 0; i++) farm = S.advance(farm, 0.5).state;
  ok(farm.stats.elitesBeaten >= 1 && farm.forge.ore < IDLE_CONFIG.gear.ore.elite, `farming an elite pays only boss Ore (${farm.forge.ore.toFixed(2)})`);
  ok(!Gr.canForge(fight({ forge: { ...Gr.createForge(), ore: IDLE_CONFIG.gear.forge.oreCost - 0.01 } })), "fractional Ore below the cost can't forge");
  stored = JSON.stringify({ ...fight(), version: 2, forge: { ...Gr.createForge(), ore: 3.35 } });
  ok(near((await store.loadIdleState()).forge.ore, 3.35), "fractional Ore survives a reload");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
