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
const S = loadTs("idleState"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", tier: 1, stats: { ...S.createIdleState(0).stats, bestStage: 200 }, ...over });
// Four spirits, the other elements
ok(JSON.stringify(S.clutchMates("fire").sort()) === '["dark","earth","light","water"]', "a fire dragon's spirits: water, earth, light, dark");
// Same damage per level
const st = fight({ companions: { water: 20, earth: 20, light: 20, dark: 20 } });
const d = S.clutchMates("fire").map((el) => S.companionDamage(st, el));
ok(d.every((x) => near(x, d[0])) && d[0] > 0, "every spirit deals the same damage at the same level");
ok(S.companionCost(st, "water", 7) === S.companionCost(st, "dark", 7), "and costs the same");
// Element stats per level
const s2 = fight({ companions: { water: 40, earth: 40, light: 40, dark: 40 } });
ok(near(S.combatStat(s2, "doubleStrike"), 40 * IDLE_CONFIG.companions.roster.water.amount) && near(S.combatStat(s2, "dodge"), 40 * IDLE_CONFIG.companions.roster.earth.amount) && near(S.combatStat(s2, "critChance"), 40 * IDLE_CONFIG.companions.roster.light.amount) && near(S.combatStat(s2, "lifesteal"), 40 * IDLE_CONFIG.companions.roster.dark.amount), "water combo, earth dodge, light crit chance, dark lifesteal, per level");
const ws = fight({ element: "water", companions: { fire: 40 } });
ok(near(S.combatStat(ws, "critDamage"), 40 * IDLE_CONFIG.companions.roster.fire.amount), "fire spirit: crit damage");
// Resonance = average level x resonancePerLevel, into signature power
const rp = IDLE_CONFIG.spirits.resonancePerLevel;
ok(near(S.spiritResonance(s2), 40 * rp) && near(S.spiritResonance(fight({ companions: { water: 80 } })), 20 * rp), "resonance: the four spirits' average level");
ok(near(S.signaturePower(s2), IDLE_CONFIG.signature.base * (1 + 40 * rp)), "resonance powers the signature effect");
// Matchups: tier 1 = water floor; earth beats water
ok(S.enemyElement(fight()) === "water" && IDLE_CONFIG.spirits.beats.earth === "water", "tier 1 foes are Water; Earth beats Water");
const base = fight({ upgrades: up({ claws: 40, tail: 10, breath: 10 }), companions: { earth: 0, water: 30 }, stage: 30 });
const strong = { ...base, companions: { ...base.companions, earth: 50 } };
const adv = S.spiritAdvantage(strong);
const ap = IDLE_CONFIG.spirits.advantagePerLevel;
ok(adv.spirit === "earth" && near(adv.damage, 50 * ap) && near(adv.bite, 50 * ap * IDLE_CONFIG.spirits.advantageBite), `Earth spirit at Lv 50: +${Math.round(50 * ap * 100)}% damage vs Water, fewer bites`);
const Lb = S.loadout(base), Ls = S.loadout(strong);
// (The earth spirit's own dodge also cuts bites, so compare without it.)
const burn = (s) => 1 + S.signaturePower(s); /* Fire: Claws x(1 + strength); resonance rises too */
ok(near(Ls.claw / Lb.claw, (1 + 50 * ap) * burn(strong) / burn(base)) && near(Ls.bite / Lb.bite, (1 - 50 * ap * IDLE_CONFIG.spirits.advantageBite) * (1 - 50 * IDLE_CONFIG.companions.roster.earth.amount)), "applied to the fight: damage up, bites down");
ok(S.spiritAdvantage(strong, "fire").spirit === "water", "against Fire it's the Water spirit");
ok(S.spiritAdvantage(fight(), "earth").spirit === null, "a fire dragon has no spirit for Earth (Fire beats Earth)");
// Exactness with spirits
const steps = (s, total, dt) => { const n = Math.round(total / dt); for (let i = 0; i < n; i++) s = S.advance(s, dt).state; return s; };
const s0 = fight({ upgrades: up({ claws: 30, tail: 8, breath: 8, scales: 30 }), companions: { earth: 40, water: 20, light: 30, dark: 25 }, stage: 18 });
const x = S.advance(s0, 600).state, y = steps(s0, 600, 0.25);
ok(x.stage === y.stage && x.killsInStage === y.killsInStage && near(x.gold, y.gold) && x.stats.defeats === y.stats.defeats, `steps match one jump with spirits (stage ${x.stage}/${y.stage})`);
// Essence: elites and guardians while pushing; farming pays by the hour
{
  const e0 = fight({ upgrades: up({ claws: 200, tail: 40, breath: 40, scales: 200 }), stage: 24, killsInStage: 0 });
  const e1 = S.advance(e0, 120).state;
  const E = IDLE_CONFIG.companions.essence;
  ok(e1.stage > 25 && e1.stats.guardiansBeaten.length >= 1 && e1.spiritEssence >= E.guardian + E.guardianFirst, `a first guardian clear pays ${E.guardian + E.guardianFirst} essence (got ${e1.spiritEssence.toFixed(2)})`);
  const farm = fight({ upgrades: up({ claws: 5 }), stage: 150, retreated: true, killsInStage: 0 });
  const f1 = S.advance(farm, 3600).state;
  ok(f1.retreated && near(f1.spiritEssence, E.farmPerHour, 1e-6), `farming pays ${E.farmPerHour} essence an hour`);
  const ev = S.evolve({ ...fight({ companions: { water: 12 }, spiritEssence: 7, tier: 0, goldEarnedThisRun: 1e30, stage: 999 }), stats: { ...fight().stats, fightSeconds: 1e6 } }, Math.random);
  ok(ev.tier === 1 && ev.companions.water === 12 && ev.spiritEssence === 7, "levels and essence kept through Evolve");
}
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
