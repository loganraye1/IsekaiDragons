process.chdir(process.argv[2]);
const fs = require("fs"), path = require("path"), Module = require("module");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));
const dir = path.join(process.cwd(), "src", "idle"); const cache = {};
function loadTs(n) { if (cache[n]) return cache[n].exports; const f = path.join(dir, n + ".ts");
  const { outputText } = ts.transpileModule(fs.readFileSync(f, "utf8"), { compilerOptions: { module: 1, target: 7 } });
  const m = new Module(f); cache[n] = m; m.require = (r) => (r.startsWith("./") ? loadTs(r.slice(2)) : r === "../content" ? loadTs("../content") : require(r)); m._compile(outputText, f); return m.exports; }
const S = loadTs("idleState"), { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig");
// Pin the Rebirth dials these checks were written against (logic, not tuning).
Object.assign(IDLE_CONFIG.rebirth, { minStage: 40, minStagePerDepth: 3, baseStarscale: 4, stagesPerStarscale: 4, hpGrowthPerDepth: 3, thresholdGrowthPerDepth: 3 });
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
{ const c = loadTs("idleConfig").IDLE_CONFIG; c.rebirth.minGold = 0; c.offline.rateMultiplier = 0.5; c.offline.maxMs = 8 * 3600000; c.evolve.thresholds = [9000, 27000, 81000, 243000]; } // mechanics tests: the pre-timeline numbers
loadTs("idleConfig").IDLE_CONFIG.evolve.minRunSeconds = 0; // these tests evolve straight away
Object.assign(loadTs("idleConfig").IDLE_CONFIG.zones, { landmarks: 3, stagesByTier: [10, 25, 36, 50, 13] }); // Rebirth gate: beat stage 39 (3 landmarks of 13), so it opens at 40 like the payout baseline
const rng = (() => { let i = 0; const v = [0.3, 0.8, 0.1, 0.6, 0.9, 0.2, 0.5]; return () => v[i++ % v.length]; })();

const ancient = (over = {}) => ({
  ...S.createIdleState(0), phase: "fight", element: "water", tier: MAX_TIER, soulfire: 4, stage: 40,
  eggBoosts: { warmth: 3, gilding: 1 }, relics: { wardensCoin: 2, sunstoneFang: 1 }, equippedRelics: ["wardensCoin", "sunstoneFang"],
  upgrades: { claws: 20, ferocity: 25, plunder: 20 }, gold: 5e6, goldEarnedThisRun: 9e6, ...over
});

// 1. Gate: Ancient + min stage; not before Ancient; not one stage short.
ok(S.canRebirth(ancient()) && !S.canRebirth(ancient({ stage: 39 })) && !S.canRebirth(ancient({ tier: 3, stage: 99 })), "Rebirth needs Ancient and stage 40 at depth 0");
ok(S.rebirthMinStage(2) === 46, "min stage rises 3 per depth (46 at depth 2)");
// 2. Payout: base at min stage, +1 per 4 stages, preview of next step.
ok(S.starscaleGain(ancient()) === 4 && S.starscaleGain(ancient({ stage: 47 })) === 5 && S.starscaleGain(ancient({ stage: 48 })) === 6, "payout 4 at stage 40, 5 at 47, 6 at 48");
ok(S.nextStarscaleStage(ancient({ stage: 41 })) === 44, "next payout step at stage 44");
ok(S.starscaleGain(ancient({ stage: 39 })) === 0, "no payout before unlock");
// 3. Rebirth result: keeps egg + relics, resets the rest, depth+1, starscale added, relic offer.
const r = S.rebirth(ancient({ stage: 45 }), rng);
ok(r.tier === 0 && r.stage === 1 && r.soulfire === 0 && r.gold === 0 && r.upgrades.claws === 0, "resets tier, stage, soulfire, gold, upgrades");
ok(r.element === "water" && r.eggBoosts.warmth === 3 && r.relics.wardensCoin === 2 && r.equippedRelics.length === 2, "keeps egg, egg boosts and relics");
ok(r.depth === 1 && r.starscale === 5 && r.phase === "fight", "depth 1, +5 starscale (stage 45)");
ok(r.relicOffer?.length === 3, "Rebirth offers 3 relics: " + r.relicOffer);
ok(S.rebirth(ancient({ stage: 10 }), rng).tier === MAX_TIER, "Rebirth refused before unlock");
// 4. Rebirth pool includes Dark relics; first-life Evolves never do.
ok(S.relicPool(S.createIdleState(0), IDLE_CONFIG.floors.length - 1).includes("umbralEye"), "Rebirth pool includes Dark relics");
const evo = S.evolve({ ...S.createIdleState(0), phase: "fight", tier: 3, goldEarnedThisRun: 1e15, stage: 999 }, rng);
ok(!evo.relicOffer.some((id) => IDLE_CONFIG.relics.list[id].floor === "dark"), "first-life Evolve never offers Dark relics");
// 5. Deeper lives: Evolves draw from every floor, and carry depth/starscale.
let deep = { ...S.createIdleState(0), phase: "fight", depth: 2, starscale: 9, goldEarnedThisRun: 1e15, stage: 999 };
let seenDark = false;
for (let i = 0; i < 40 && !seenDark; i++) seenDark = S.evolve(deep, Math.random).relicOffer.some((id) => IDLE_CONFIG.relics.list[id].floor === "dark");
ok(seenDark, "depth-2 Evolve can offer Dark relics");
const de = S.evolve(deep, rng);
ok(de.depth === 2 && de.starscale === 9, "Evolve keeps depth and starscale");
// 6. Difficulty and power by depth.
ok(Math.abs(S.enemyHp(10, 2) / S.enemyHp(10, 0) - 9) < 1e-9, "enemy HP x3 per depth");
ok(Math.abs(S.evolveThreshold(1, 2) / S.evolveThreshold(1, 0) - 9) < 1e-9, "Evolve threshold x3 per depth");
const base = { ...S.createIdleState(0), phase: "fight" };
ok(Math.abs(S.damagePerHit({ ...base, starscale: 2 }) / S.damagePerHit(base) - 1.5625) < 1e-9, "2 starscale = damage x1.5625 (compounding 1.25)");
ok(Math.abs(S.goldMultiplier({ ...base, starscale: 2 }) / S.goldMultiplier(base) - 1.5625) < 1e-9, "2 starscale = gold x1.5625");
// 7. Floors cycle with depth.
ok(S.currentFloor(0, 0) === "light" && S.currentFloor(0, 1) === "water" && S.currentFloor(4, 1) === "light" && S.currentFloor(4, 0) === "dark", "floors shift one per depth and cycle");
// 8. Dark relics.
const eye = { ...base, depth: 3, relics: { umbralEye: 2 }, equippedRelics: ["umbralEye"] };
ok(Math.abs(S.goldMultiplier(eye) / S.goldMultiplier({ ...eye, equippedRelics: [] }) - 1.9) < 1e-9, "Umbral Eye Lv2 at depth 3: gold x1.9");
const vh = { ...base, relics: { voidHourglass: 3 }, equippedRelics: ["voidHourglass"] };
ok(S.offlineCapMs(vh) === 14 * 3_600_000, "Void Hourglass Lv3: offline cap 14h");
const away = S.offlineEarnings({ ...vh, lastSeenAt: 0 }, 20 * 3_600_000);
ok(away.elapsedMs === 14 * 3_600_000 && away.capped, "20h away counts 14h with Void Hourglass Lv3");
// 9. Live == offline at depth with starscale.
const d = { ...S.createIdleState(0), phase: "fight", tier: 2, depth: 2, starscale: 8, soulfire: 2, upgrades: { claws: 15, ferocity: 12, plunder: 9 } };
const jump = S.advance(d, 600); let step = d; for (let i = 0; i < 6000; i++) step = S.advance(step, 0.1).state;
ok(Math.abs(jump.state.gold - step.gold) / jump.state.gold < 1e-9 && jump.state.stage === step.stage, `depth 2: stepped == jump over 10 min (stage ${step.stage})`);
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
