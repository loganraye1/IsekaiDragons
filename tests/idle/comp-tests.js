process.chdir(process.argv[2]);
const fs = require("fs"), path = require("path"), Module = require("module");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));
const dir = path.join(process.cwd(), "src", "idle"); const cache = {};
function loadTs(n) { if (cache[n]) return cache[n].exports; const f = path.join(dir, n + ".ts");
  const { outputText } = ts.transpileModule(fs.readFileSync(f, "utf8"), { compilerOptions: { module: 1, target: 7 } });
  const m = new Module(f); cache[n] = m; m.require = (r) => (r.startsWith("./") ? loadTs(r.slice(2)) : r === "../content" ? loadTs("../content") : require(r)); m._compile(outputText, f); return m.exports; }
const S = loadTs("idleState"), { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const rng = (() => { let i = 0; const v = [0.3, 0.8, 0.1, 0.6, 0.9, 0.2, 0.5]; return () => v[i++ % v.length]; })();
const C = IDLE_CONFIG.companions;
{ const c = loadTs("idleConfig").IDLE_CONFIG; c.rebirth.minGold = 0; c.offline.rateMultiplier = 0.5; c.offline.maxMs = 8 * 3600000; c.evolve.thresholds = [9000, 27000, 81000, 243000]; } // mechanics tests: the pre-timeline numbers
loadTs("idleConfig").IDLE_CONFIG.evolve.minRunSeconds = 0; // these tests evolve straight away
const run = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "water", stage: 15, gold: 1e6, spiritEssence: 100, goldEarnedThisRun: 1e3, upgrades: { ...S.createIdleState(0).upgrades, claws: 10 }, ...over });

// Roster
ok(JSON.stringify(S.clutchMates("water")) === JSON.stringify(IDLE_CONFIG.egg.elements.filter((e) => e !== "water")) && S.clutchMates("water").length === 4, "clutch-mates are the 4 other elements");
const [a, b, c3, d] = S.clutchMates("water");
// Unlocks by stage, and stay unlocked via bestStage after a reset to stage 1
ok(S.companionUnlocked(run(), a) && S.companionUnlocked(run(), b) && !S.companionUnlocked(run(), c3), "slots 1-2 open at stage 15, slot 3 not");
const s1 = run({ stage: 1 }); s1.stats = { ...s1.stats, bestStage: 30 };
ok(S.companionUnlocked(s1, d), "unlock stays once bestStage reached it");
ok(!S.companionUnlocked(run(), "water"), "own element is never a companion");
// Buying
let s = S.buyCompanion(run(), a, 10);
ok(S.companionLevel(s, a) === 10 && s.gold === 1e6 && s.spiritEssence < 100, "buy 10 levels spends spirit essence, not gold");
const locked = run(); ok(S.buyCompanion(locked, c3, 1) === locked, "can't buy a locked companion");
const poor = run({ spiritEssence: 1 }); ok(S.buyCompanion(poor, a, 1) === poor, "can't buy without essence");
const m = S.companionMaxAffordable(run(), a);
ok(m > 0 && S.companionBulkCost(run(), a, m) <= 100 && S.companionBulkCost(run(), a, m + 1) > 100, `max affordable is exact (${m})`);
ok(Math.abs(S.companionCost(run(), a, 5) - C.essenceCost * Math.pow(C.costGrowth, 5)) < 1e-9 && S.companionCost(run({ tier: 3 }), a, 5) === S.companionCost(run(), a, 5), "essence price per level, the same at every tier");
// Damage: assist adds to every hit; milestone doubles
const base = S.damagePerHit(run());
ok(Math.abs(S.damagePerHit(s) - base - S.companionDamage(s, a)) < 1e-9 && S.companionDamage(s, a) > 0, "hit = dragon + companion assist");
const l10 = S.companionDamage(run({ companions: { [a]: 10 } }), a), claw = S.clawDamage(run());
ok(Math.abs(l10 / claw - C.damageShare * 10) < 1e-9, "each level adds damageShare of the dragon's Claw damage");
ok(S.nextCompanionMilestone(10) === 25 && S.nextCompanionMilestone(100) === 150 && S.nextCompanionMilestone(160) === 200 && S.companionMilestoneMultiplier(150) === 32, "next milestone lookup (then every 50 after 100)");
// Bond perk at bond level
const perkEl = S.clutchMates("water").find((e) => C.roster[e].stat === "speed") ?? null;
const fireRun = run({ element: "fire" });
ok(S.attacksPerSecond({ ...fireRun, companions: { water: C.bondLevel } }) > S.attacksPerSecond({ ...fireRun, companions: { water: C.bondLevel - 1 } }), "Ripple's bond adds attack speed at Lv 25");
ok(S.combatStat({ ...fireRun, companions: { dark: 50 } }, "lifesteal") > 0 && S.costDiscount({ ...fireRun, companions: { dark: 50 } }) === 0, "Murk (dark spirit) gives lifesteal, no more discount");
// Evolve resets levels; Rebirth too
const ev = S.evolve(run({ tier: 0, goldEarnedThisRun: 1e9, stage: 999, companions: { [a]: 30 } }), Math.random);
ok(S.companionLevel(ev, a) === 30 && S.companionUnlocked(ev, a) && ev.spiritEssence === 100, "Evolve keeps spirit levels and essence");
const rb = S.rebirth(run({ tier: MAX_TIER, stage: 120, goldEarnedThisRun: 1e9, stage: 999, companions: { [a]: 30 } }), Math.random);
ok(S.companionLevel(rb, a) === 30, "Rebirth keeps spirit levels too");
// Exact advance: stepped == one jump
const f = run({ companions: { [a]: 12, [b]: 7 }, gold: 0, upgrades: { ...S.createIdleState(0).upgrades, claws: 10 } });
let st = f; for (let i = 0; i < 600; i++) st = S.advance(st, 0.5).state;
const jump = S.advance(f, 300).state;
ok(st.stage === jump.stage && st.killsInStage === jump.killsInStage && Math.abs(st.gold - jump.gold) < 1e-6 * Math.max(1, jump.gold) && st.waveAttacks === jump.waveAttacks, `stepped == jump (stage ${jump.stage})`);
ok(jump.stage >= S.advance(run({ gold: 0 }), 300).state.stage, "spirits push at least as far as without");
// Growth with depth
ok([0, 1, 2, 3, 9].map((d) => S.companionGrowth(d).stage).join() === "hatchling,drake,drake,young,young", "growth stages by depth 0/1/2/3/9");
const g0 = S.companionDamage(run({ companions: { [a]: 10 } }), a) / S.damagePerHit(run()) ;
const dAt = (depth) => { const x = run({ depth, companions: { [a]: 10 } }); return S.companionDamage(x, a) / (S.damagePerHit(x) - S.companionDamage(x, a)); };
ok(Math.abs(dAt(1) / dAt(0) - 2) < 1e-9 && Math.abs(dAt(3) / dAt(0) - 4) < 1e-9, "companion damage x2 as drakes, x4 as young dragons");
console.log(fails ? `${fails} FAILED` : "ALL PASS");
process.exit(fails ? 1 : 0);
