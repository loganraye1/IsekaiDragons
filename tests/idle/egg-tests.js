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
const S = loadTs("idleState"), C = loadTs("idleCombat"), store = loadTs("idleStorage"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const P = loadTs("idlePvp");
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
const dragon = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", tier: 1, evolvePath: [0], stage: 60, upgrades: up({ claws: 80, tail: 40, breath: 30, ferocity: 20, scales: 30 }), ...over });
(async () => {
  const E = IDLE_CONFIG.egg;
  // Picking an egg: the budget
  let s = S.chooseEgg(S.createIdleState(0), "water");
  ok(s.element === "water" && s.essence === E.budget && S.canHatch(s), `taking an egg grants ${E.budget} essence; it can hatch right away`);
  const maxAll = E.boostOrder.length * E.levelCosts.reduce((a, b) => a + b, 0);
  ok(maxAll > E.budget * 2, `not enough to max everything (${maxAll} to max all five)`);
  ok(S.advance(s, 3600).state.essence === E.budget, "no essence trickles in any more");
  const tapped = S.tapEgg(s);
  ok(tapped.essence === s.essence && tapped.stats.eggTaps === s.stats.eggTaps + 1, "tapping wobbles the egg (counts for the achievement), no essence");
  // Buying levels
  s = S.buyEggBoost(s, "might"); s = S.buyEggBoost(s, "might"); s = S.buyEggBoost(s, "might");
  ok(s.eggBoosts.might === 3 && s.essence === E.budget - 60 - 150 - 300, "3 levels at 60 / 150 / 300");
  ok(S.buyEggBoost(s, "might") === s && S.eggBoostCost("might", 3) === null, "no 4th level");
  s = S.buyEggBoost(S.buyEggBoost(s, "vitality"), "vitality");
  ok(s.essence === E.budget - 510 - 210, "a second stat to level 2");
  const broke = { ...s, essence: 10 };
  ok(S.buyEggBoost(broke, "fortune") === broke, "can't buy what you can't afford");
  ok(S.eggSpent(s.eggBoosts) === 720, "essence spent adds up");
  // Undo and swap
  const undone = S.resetEggBoosts(s);
  ok(undone.essence === E.budget && Object.values(undone.eggBoosts).every((v) => v === 0), "undo all refunds everything");
  const back = S.unpickEgg(s);
  ok(back.element === null && back.essence === 0 && S.chooseEgg(back, "dark").essence === E.budget, "put the egg back and choose another, with a fresh budget");
  // Temperament at the egg (can change before hatching)
  s = S.setTemperament(s, "striker");
  ok(s.temperament === "striker" && S.setTemperament(s, "guardian").temperament === "guardian", "pick a temperament at the egg, change it freely");
  ok(S.setTemperament(s, "nope") === s, "unknown temperaments refused");
  // Hatch
  const h = S.hatch(s);
  ok(h.phase === "fight" && h.eggBoosts.might === 3 && h.temperament === "striker", "hatching keeps the stats and the temperament");
  ok(S.setTemperament(h, "guardian") === h, "once hatched, it can't be swapped mid-life");
  // The new start: hatch straight away, shape the egg later, temperament at the first Evolve
  const quick = S.hatch(S.chooseEgg(S.createIdleState(0), "earth"));
  ok(quick.phase === "fight" && quick.temperament === null && quick.essence === E.budget && quick.gold === E.startGold, "an egg hatches with no setup and a little gold; its essence waits");
  ok(!S.eggStatsOpen(quick) && S.buyEggBoost(quick, "might") === quick, "egg stats stay shut for a brand-new Hatchling");
  ok(!S.temperamentDue(quick), "a Hatchling isn't asked for a temperament");
  const grown = { ...quick, stats: { ...quick.stats, bestStage: E.statsOpenStage } };
  const shaped = S.buyEggBoost(grown, "might");
  ok(S.eggStatsOpen(grown) && shaped.eggBoosts.might === 1 && shaped.essence === E.budget - E.levelCosts[0], "at stage " + E.statsOpenStage + " the egg stats open and essence buys them");
  ok(S.resetEggBoosts(shaped).essence === E.budget && S.resetEggBoosts(shaped).eggBoosts.might === 0, "undo is free after the hatch too");
  ok(S.temperamentDue({ ...quick, tier: 1 }) && S.setTemperament({ ...quick, tier: 1 }, "hoarder").temperament === "hoarder", "after the first Evolve the temperament is asked for");
  // Effects
  const base = { ...dragon(), eggBoosts: { might: 0, vitality: 0, swiftness: 0, fortune: 0, instinct: 0 }, temperament: null };
  const withEgg = (b) => ({ ...base, eggBoosts: { ...base.eggBoosts, ...b } });
  ok(near(S.clawDamage(withEgg({ might: 3 })) / S.clawDamage(base), 1.24), "Might 3: +24% damage");
  ok(near(S.goldMultiplier(withEgg({ fortune: 3 })) / S.goldMultiplier(base), 1.24), "Fortune 3: +24% gold");
  ok(S.statBonus(withEgg({ vitality: 3 }), "hp") - S.statBonus(base, "hp") > 0.299 && S.dragonMaxHp(withEgg({ vitality: 3 })) > S.dragonMaxHp(base), "Vitality 3: +30% HP bonus");
  ok(S.attacksPerSecond(withEgg({ swiftness: 3 })) > S.attacksPerSecond(base) && near(S.statBonus(withEgg({ swiftness: 3 }), "speed") - S.statBonus(base, "speed"), 0.12), "Swiftness 3: +12% attack speed");
  ok(near(S.critChance(withEgg({ instinct: 3 })) - S.critChance(base), 0.06), "Instinct 3: +6% crit chance");
  const T = (t) => ({ ...base, temperament: t });
  ok(S.clawDamage(T("striker")) > S.clawDamage(base) * 1.14 && S.critChance(T("striker")) > S.critChance(base), "Striker: damage and crits");
  ok(S.dragonMaxHp(T("guardian")) > S.dragonMaxHp(base) && S.combatStat(T("guardian"), "dodge") >= 0.05, "Guardian: HP and dodge");
  ok(S.goldMultiplier(T("hoarder")) > S.goldMultiplier(base) && S.oreMultiplier(T("hoarder")) === 1.25, "Hoarder: gold and +25% Ore");
  const farm = (t) => S.advance({ ...base, temperament: t, stage: 8, upgrades: up({ claws: 40, tail: 6, breath: 6, scales: 30 }) }, 600).state;
  const o0 = farm(null).forge.ore, o1 = farm("hoarder").forge.ore;
  ok(o1 > o0 * 1.2, `Hoarder earns more Ore in play (${o0.toFixed(2)} -> ${o1.toFixed(2)})`);
  ok(S.attacksPerSecond(T("tempest")) > S.attacksPerSecond(base), "Tempest: faster attacks and combo");
  ok(S.signaturePower(T("mystic")) > S.signaturePower(base) * 1.3, "Mystic: much stronger signature effect");
  ok(P.snapshotOf(T("striker")).power > P.snapshotOf(base).power, "the Arena dragon carries its temperament");
  // Evolve keeps it; Rebirth asks again
  const ev = S.evolve({ ...T("tempest"), goldEarnedThisRun: 1e40, stage: 999, stats: { ...base.stats, fightSeconds: 1e7 } }, Math.random);
  ok(ev.temperament === "tempest" && ev.eggBoosts.might === base.eggBoosts.might, "Evolve keeps the temperament and egg stats");
  const rb = S.rebirth({ ...T("tempest"), eggBoosts: { ...base.eggBoosts, might: 2 }, tier: IDLE_CONFIG.forms ? 4 : 4, stage: 999, goldEarnedThisRun: 1e300, stage: 999, stats: { ...base.stats, fightSeconds: 1e9, evolves: 9 } }, Math.random);
  if (rb.phase === "fight" && rb.depth > 0) ok(rb.temperament === null && rb.eggBoosts.might === 2 && S.setTemperament(rb, "mystic").temperament === "mystic", "Rebirth: egg stats kept, temperament picked again");
  else ok(false, "rebirth didn't happen in the test");
  // Older saves
  stored = JSON.stringify({ ...dragon(), version: 2, eggBoosts: { warmth: 5, gilding: 2 }, temperament: undefined });
  const old = await store.loadIdleState();
  ok(old.eggBoosts.might === 3 && old.eggBoosts.fortune === 2 && old.eggBoosts.vitality === 0 && old.temperament === null, "old Warm Shell 5 / Gilded Yolk 2 become Might 3 / Fortune 2 (at least the same bonus), and a temperament is asked for");
  stored = JSON.stringify({ ...dragon(), version: 2, eggBoosts: { warmth: 1 } });
  ok((await store.loadIdleState()).eggBoosts.might === 1, "old level 1 becomes level 1");
  stored = JSON.stringify({ ...S.createIdleState(0), element: "fire", phase: "egg", essence: 42, essenceEarned: 300, eggBoosts: { warmth: 2, gilding: 0 }, version: 2 });
  const mid = await store.loadIdleState();
  ok(mid.eggBoosts.might === 2 && mid.essence === E.budget - 60 - 150 && S.canHatch(mid), "an egg mid-way gets the budget minus what its stats cost");
  stored = JSON.stringify({ ...dragon(), version: 2, eggBoosts: { might: 9, swiftness: 2, bogus: 3 }, temperament: "hacker" });
  const bad = await store.loadIdleState();
  ok(bad.eggBoosts.might === 3 && bad.eggBoosts.swiftness === 2 && !("bogus" in bad.eggBoosts) && bad.temperament === null, "bad egg data cleaned");
  stored = JSON.stringify({ ...dragon(), version: 2, temperament: "hoarder" });
  ok((await store.loadIdleState()).temperament === "hoarder", "temperament saved and loaded");
  console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL crashed", e.stack); process.exit(1); });
