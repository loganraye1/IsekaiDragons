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
const S = loadTs("idleState"), E = loadTs("idleElements"), F = loadTs("idleForms"), { IDLE_CONFIG } = loadTs("idleConfig");
loadTs("idleConfig").IDLE_CONFIG.combat.waveSizes = [5, 5, 5, 5, 5]; // mechanics tests: full waves at every form
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", tier: 1, ...over });
const piece = (slot, extras) => ({ id: 1, slot, rarity: 3, level: 1, main: { stat: "damage", value: 0 }, extras });
const base0 = S.createIdleState(0).upgrades;
const strong = { claws: 60, tail: 20, breath: 20, scales: 40 };
const b = IDLE_CONFIG.signature.base;
// Each element at strength b, on a normal wave and on the stage's last wave.
const L = (el, over = {}) => S.loadout(fight({ element: el, upgrades: up(strong), stage: 12, ...over }));
const raw = (el, over = {}) => { const st = fight({ element: el, upgrades: up(strong), stage: 12, ...over }); return { claw: S.clawDamage(st), tail: S.tailDamage(st), breath: S.breathDamage(st) }; };
{
  const l = L("fire"), r = raw("fire");
  ok(near(l.claw, r.claw * (1 + b)) && near(l.tail, r.tail * (1 + 2 * b)) && near(l.breath, r.breath * (1 + 2 * b)), "Fire Burn: Claws +s, Breath and Tail +2s");
}
{
  const l = L("water"), r = raw("water"), lf = L("fire"), u = Math.min(IDLE_CONFIG.signature.freezeCap, IDLE_CONFIG.signature.freezeUptime * b);
  ok(near(l.bite, lf.bite * (1 - u)) && near(l.claw, r.claw * (1 + u * 0.5)), `Water Freeze: frozen ${Math.round(u * 100)}% of the time (bites x${(1 - u).toFixed(2)}), frozen take more`);
}
{
  const r = raw("earth"), armored = fight({ element: "earth", upgrades: up(strong), tier: 1, stage: 20, killsInStage: 2 });
  const l = L("earth");
  ok(near(l.tail, r.tail * (1 + 3 * b)) && near(l.claw, r.claw * (1 + b)), "Earth Armor Break: hits +s, Tail Swipe +3s");
  ok(S.eliteTrait(20, 0, 1) === "armored" && near(S.loadout(armored).claw, S.clawDamage(armored) * (IDLE_CONFIG.elites.armoredClaw + 2 * b) * (1 + b)), "Earth: Armored elites keep less armor");
}
{
  const l = L("light"), r = raw("light");
  const st = fight({ element: "light", upgrades: up(strong) });
  ok(near(S.critChance(st), b * IDLE_CONFIG.signature.radianceCrit) && near(l.lifesteal, b * IDLE_CONFIG.signature.radianceHeal) && near(l.breath, r.breath * (1 + b)), "Light Radiance: crit chance, healing, brighter Breath");
}
{
  const l = L("dark"), r = raw("dark"), boss = L("dark", { killsInStage: 19 }), rb = raw("dark", { killsInStage: 19 });
  ok(near(l.claw, r.claw * (1 + b)) && near(boss.claw, rb.claw * (1 + 3 * b)), "Dark Poison: +s, +3s on the last wave");
}
// Companions don't carry the dragon's effect
ok(near(L("fire").assist, S.assistDamage(fight({ element: "fire", upgrades: up(strong), stage: 12 }))), "companions' assist has no signature effect");
// Element power from gear, relics and forms adds up
{
  const st = fight({ element: "fire", upgrades: up(strong), gear: { heart: piece("heart", [{ stat: "element", value: 0.5 }]) }, relics: { kindlingCore: 2 }, equippedRelics: ["kindlingCore"] });
  const power = 0.5 + 2 * IDLE_CONFIG.relics.list.kindlingCore.effectPerLevel;
  ok(near(S.combatStat(st, "element"), power) && near(S.signaturePower(st), b * (1 + power)), `element power: gear + relic = ${power} -> strength ${(b * (1 + power)).toFixed(3)}`);
  const young = fight({ element: "fire", tier: 2, evolvePath: [0, 1] });
  ok(near(S.combatStat(young, "element"), F.FORM_UNIT.element), "a Young form can give signature power");
}
// Crit, combo, dodge, lifesteal from relics; caps on the total
{
  const st = fight({ relics: { prismLens: 5, reapersMark: 5, frostCharm: 3, mirrorScale: 2, bloodstone: 4, phoenixTalon: 1 }, equippedRelics: ["prismLens", "reapersMark", "frostCharm"] });
  ok(near(S.combatStat(st, "critChance"), 0.15 + 0.2) && near(S.combatStat(st, "doubleStrike"), 0.09), "relics add crit chance and combo");
  const capped = { ...st, gear: { fangs: piece("fangs", [{ stat: "critChance", value: 0.5 }]) } };
  ok(near(S.critChance(capped), IDLE_CONFIG.gear.caps.critChance), "crit chance capped in total");
  const st2 = fight({ relics: { phoenixTalon: 2 }, equippedRelics: ["phoenixTalon"], gear: { fangs: piece("fangs", [{ stat: "critChance", value: 0.2 }]) } });
  ok(near(S.critMultiplier(st2), 1 + 0.2 * (IDLE_CONFIG.gear.baseCritDamage + 0.3)), "crit damage from a relic");
}
// Milestones for attacks
ok(S.milestoneMultiplier(9) === 1 && S.milestoneMultiplier(10) === 2 && S.milestoneMultiplier(100) === 16 && S.milestoneMultiplier(200) === 64, "milestones x2 at 10, 25, 50, 100, then every 50");
{
  const a = fight({ upgrades: up({ claws: 24 }) }), c = fight({ upgrades: up({ claws: 25 }) });
  { const b = IDLE_CONFIG.dragon.baseDamagePerHit, e = IDLE_CONFIG.upgrades.claws.effectPerLevel; ok(near(S.clawDamage(c) / S.clawDamage(a), ((b + 25 * e) / (b + 24 * e)) * 2), "Claws double at a milestone"); }
}
// Unbreakable shield turns the dragon back at once, the same stepped or in one jump
{
  const s0 = fight({ upgrades: up({ claws: 200, scales: 80 }), stage: 40, killsInStage: 5 });
  const x = S.advance(s0, 30).state;
  let y = s0; for (let i = 0; i < 120; i++) y = S.advance(y, 0.25).state;
  ok(x.stage === y.stage && x.killsInStage === y.killsInStage && x.stats.defeats === y.stats.defeats && near(x.gold, y.gold) && x.stage >= 40, `no Breath/Tail vs a shield: cracks it with Claws (stepped = jumped, stage ${x.stage})`);
}
// Exactness for every element
const steps = (st, total, dt) => { const n = Math.round(total / dt); for (let i = 0; i < n; i++) st = S.advance(st, dt).state; return st; };
for (const el of ["fire", "water", "earth", "light", "dark"]) {
  const s0 = fight({ element: el, upgrades: up({ claws: 30, tail: 8, breath: 8, scales: 30 }), stage: 15, gear: { heart: piece("heart", [{ stat: "element", value: 1 }, { stat: "lifesteal", value: 0.05 }]) } });
  const x = S.advance(s0, 600).state, y = steps(s0, 600, 0.25);
  ok(x.stage === y.stage && x.killsInStage === y.killsInStage && near(x.gold, y.gold) && x.stats.defeats === y.stats.defeats, `${el}: steps match one jump (stage ${x.stage}/${y.stage}, defeats ${x.stats.defeats}/${y.stats.defeats})`);
}
ok(Object.keys(E.SIGNATURE).length === 5 && ["fire", "water", "earth", "light", "dark"].every((el) => E.signatureText(el, 0.2).length > 10), "every element has a named effect and text");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
