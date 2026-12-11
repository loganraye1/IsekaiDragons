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
const S = loadTs("idleState"), B = loadTs("idleBounties"), store = loadTs("idleStorage"), H = loadTs("idleHints"), { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const up = { ...S.createIdleState(0).upgrades, claws: 30, tail: 10, breath: 6, ferocity: 5 };
const base = { ...S.createIdleState(0), phase: "fight", element: "fire", upgrades: up, stage: 40, depth: 3, starscale: 20 };
(async () => {
  ok(S.starscalePouch(base) === 20 && S.hoardSpent(base) === 0, "pouch starts at all starscale");
  ok(S.hoardCost(base, "deepPockets") === 3 && S.hoardCost(base, "starborn") === 8, "first level costs");
  let st = S.buyHoard(base, "deepPockets");
  ok(st.starscale === 20 && S.starscalePouch(st) === 17 && S.hoardLevel(st, "deepPockets") === 1, "buying spends the pouch, not starscale");
  ok(near(S.goldMultiplier(st), S.goldMultiplier(base) * 1.15), "Deep Pockets: gold x1.15");
  ok(S.hoardCost(st, "deepPockets") === 6, "next level costs more");
  st = S.buyHoard(st, "deepPockets"); // pouch 11
  ok(S.hoardSpent(st) === 9 && S.starscalePouch(st) === 11, "spent = sum of level costs");
  ok(S.buyHoard({ ...st, starscale: 9 + 8 }, "deepPockets") === undefined || S.hoardLevel(S.buyHoard({ ...st, starscale: 17 }, "deepPockets"), "deepPockets") === 2, "can't buy past the pouch");
  const dm = S.buyHoard(base, "dragonMight");
  ok(near(S.damagePerHit(dm), S.damagePerHit(base) * 1.15), "Dragon Might: damage x1.15");
  const sw = S.buyHoard(base, "swiftEvolve");
  ok(near(S.evolveTarget(sw), S.evolveThreshold(0, 3) * 0.9), "Swift Evolve: target -10%");
  const sb = S.buyHoard(base, "starborn");
  const reb = { tier: MAX_TIER, stage: S.rebirthMinStage(3) };
  ok(S.starscaleGain({ ...sb, ...reb }) === S.starscaleGain({ ...base, ...reb }) + 1, "Starborn: +1 starscale per Rebirth");
  const am = S.buyHoard({ ...base, abilities: S.unlockAbilities({}, 3) }, "abilityMastery");
  const am0 = { ...base, abilities: S.unlockAbilities({}, 3) };
  ok(near(S.abilityDuration(am, "frenzy"), S.abilityDuration(am0, "frenzy") * 1.2) && near(S.abilityCooldown(am, "frenzy"), S.abilityCooldown(am0, "frenzy") * 0.9), "Ability Mastery: +20% duration, 10% faster");
  const bh = S.buyHoard(base, "bountyHunter");
  const slot = { kind: "kills", target: 150, base: 0 };
  ok(near(B.bountyReward(bh, slot), B.bountyReward(base, slot) * 1.5), "Bounty Hunter: +50% rewards");
  const lr = S.buyHoard(base, "luckyRelics");
  ok(S.rollRelicOffer(lr, 4, () => 0.3).length === 4 && S.rollRelicOffer(base, 4, () => 0.3).length === 3, "Lucky Relics: 4 choices");
  const ph = S.buyHoard(base, "patientHoard");
  ok(near(S.offlineRate(ph), S.offlineRate(base) + 0.1) && S.offlineCapMs(ph) === S.offlineCapMs(base) + 3600000, "Patient Hoard: +10% rate, +1h");
  // max level
  let lucky = { ...base, starscale: 100 };
  lucky = S.buyHoard(S.buyHoard(lucky, "luckyRelics"), "luckyRelics");
  ok(S.hoardCost(lucky, "luckyRelics") === Infinity && S.buyHoard(lucky, "luckyRelics") === lucky, "stops at max level");
  // kept through Evolve and Rebirth
  const ev = S.evolve({ ...st, goldEarnedThisRun: 1e30, tier: 0 }, () => 0.3, 0);
  ok(S.hoardLevel(ev, "deepPockets") === 2, "Evolve keeps the Hoard");
  const rb = S.rebirth({ ...st, tier: MAX_TIER, stage: 999 }, () => 0.3);
  ok(S.hoardLevel(rb, "deepPockets") === 2 && S.starscalePouch(rb) === 11 + S.starscaleGain({ ...st, tier: MAX_TIER, stage: 999 }), "Rebirth keeps the Hoard and fills the pouch");
  // saves
  stored = JSON.stringify({ ...st, version: 2 });
  let l = await store.loadIdleState();
  ok(S.hoardLevel(l, "deepPockets") === 2 && l.starscale === 20, "Hoard survives save/load");
  stored = JSON.stringify({ ...st, version: 2, hoard: { deepPockets: 99, fake: 3, starborn: -1 } });
  l = await store.loadIdleState();
  ok(Object.keys(l.hoard).length === 0, "overspent save drops the Hoard");
  stored = JSON.stringify({ ...st, version: 2, hoard: { dragonMight: 1.5, swiftEvolve: 1 } });
  l = await store.loadIdleState();
  ok(JSON.stringify(l.hoard) === JSON.stringify({ swiftEvolve: 1 }), "bad levels dropped");
  stored = JSON.stringify({ ...st, version: 2, hoard: undefined });
  ok(JSON.stringify((await store.loadIdleState()).hoard) === "{}", "old saves start with an empty Hoard");
  // tip
  const tip = { ...base, seenHints: H.HINTS.map((h) => h.id).filter((id) => id !== "firstHoard") };
  ok(H.dueHint(tip)?.id === "firstHoard" && H.dueHint({ ...tip, starscale: 0 })?.id !== "firstHoard", "Hoard tip once there's starscale");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
