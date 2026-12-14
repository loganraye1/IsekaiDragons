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
const S = loadTs("idleState"), store = loadTs("idleStorage"), Z = loadTs("idleZones"), C = loadTs("idleCombat"), { IDLE_CONFIG } = loadTs("idleConfig");
loadTs("idleConfig").IDLE_CONFIG.combat.waveSizes = [10, 10, 10, 10, 10]; // mechanics tests: full waves at every form
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", tier: 1, element: "fire", tier: 1, ...over });
(async () => {
  ok(Z.zoneOf(1, 1) === 0 && Z.zoneOf(25, 1) === 0 && Z.zoneOf(26, 1) === 1 && Z.isGuardianStage(25, 1) && !Z.isGuardianStage(26, 1), "zones of 25 stages; stage 25 is the guardian");
  // Each form walks its own zone length to each landmark; the last landmark (6th) is the Evolve gate.
  ok(Z.zoneLength(0) === 10 && Z.zoneLength(1) === 25 && Z.zoneLength(4) === IDLE_CONFIG.zones.stagesByTier[4] && Z.zoneLength(4) > Z.zoneLength(3) && Z.landmarkGoal(0) === 60 && Z.landmarkGoal(1) === 150, "zone length by form; the 6th landmark is the goal");
  ok(Z.isGuardianStage(10, 0) && !Z.isGuardianStage(25, 0) && Z.zoneOf(11, 0) === 1, "Hatchling zones of 10");
  const hatch = []; for (let st = 1; st <= 60; st++) if (S.eliteTrait(st, 0, 0)) hatch.push(st);
  ok(JSON.stringify(hatch) === "[5,15,25,35,45,55]" && S.eliteTrait(5, 0, 0) === "swarm" && S.eliteTrait(15, 0, 0) === "armored", `Hatchling elites halfway between its guardians (${hatch})`);
  const ev = { ...fight({ tier: 0, stats: { ...S.createIdleState(0).stats, runStartSeconds: -1000 } }) };
  ok(!S.canEvolve({ ...ev, stage: 60, goldEarnedThisRun: 1e300 }) && S.canEvolve({ ...ev, stage: 61 }), "Evolve: beat the 6th landmark guardian (stage 60) - gold alone does nothing");
  ok(S.landmarksReached({ ...ev, stage: 1 }) === 0 && S.landmarksReached({ ...ev, stage: 11 }) === 1 && S.landmarksReached({ ...ev, stage: 999 }) === 6, "landmarks reached");
  { const g = Z.landmarkGoal(4); ok(g === 6 * Z.zoneLength(4) && !S.canRebirth({ ...ev, tier: 4, stage: g }) && S.canRebirth({ ...ev, tier: 4, stage: g + 1 }), `Rebirth: the Ancient beats the 6th landmark guardian (stage ${g})`); }
  const sw = { ...fight({ upgrades: up({ claws: 80, scales: 80 }), stage: 50, killsInStage: 10 }) };
  ok(near(S.loadout({ ...sw, hoard: { swiftEvolve: 2 } }).hp, S.loadout(sw).hp * 0.81), "Swift Evolve: guardians -10% HP per level");
  ok(Z.zoneName("light", 1) === "Dawn Ruins" && Z.zoneName("light", 6) === "Deep Sunlit Meadow" && Z.zoneName("light", 30).includes("Primeval"), `names, then deeper rounds (${Z.zoneName("light", 30)})`);
  ok(JSON.stringify(S.stageWaves(25, 0, 1)) === "[10,1]" && S.waveAt(25, 0, 10, 1).guardian && !S.waveAt(25, 0, 2, 1).guardian, "guardian stage: a wave of 10, then the guardian alone");
  ok(S.eliteTrait(50, 0, 1) === null && JSON.stringify(S.stageWaves(50, 0, 1)) === "[10,1]", "a guardian replaces the elite on stage 50");
  // Giant: from zone 2
  const giants = []; for (let st = 10; st <= 300; st += 10) if (S.eliteTrait(st, 0, 1) === "giant") giants.push(st);
  ok(giants.length > 0 && giants.every((st) => Z.zoneOf(st, 1) >= 2), `Giant only from zone 2 (stages ${giants.slice(0, 4)})`);
  const gs = giants[0];
  ok(JSON.stringify(S.stageWaves(gs, 0, 1)) === "[10,1]", "Giant: one enemy");
  const base = fight({ upgrades: up({ claws: 80, tail: 10, breath: 10, scales: 80 }), stage: gs });
  const Ln = S.loadout(base), Lg = S.loadout({ ...base, killsInStage: 10 });
  ok(near(Lg.hp, Ln.hp * 10) && near(Lg.bite, Ln.bite * 10), "Giant: the whole wave's HP and bite");
  const gd = fight({ upgrades: up({ claws: 80, tail: 10, breath: 10, scales: 80 }), stage: 50 });
  const Lgd = S.loadout({ ...gd, killsInStage: 10 }), L1 = S.loadout(gd);
  ok(near(Lgd.hp, L1.hp * IDLE_CONFIG.zones.guardianHp) && near(Lgd.bite, L1.bite * IDLE_CONFIG.zones.guardianBite), "guardian HP and bite multiples");
  ok(near(S.currentEnemyHp({ ...gd, killsInStage: 10, waveDamage: [0] }), Lgd.hp), "enemy HP shown for the guardian is its own");
  // First clear pays once
  const strong = fight({ upgrades: up({ claws: 400, tail: 60, breath: 60, scales: 300 }), stage: 25, killsInStage: 5, waveDamage: [0] });
  let a = strong; for (let i = 0; i < 4000 && a.stage === 25; i++) a = S.advance(a, 0.25).state;
  const r = Z.guardianReward(0);
  ok(a.stage === 26 && a.stats.guardiansBeaten.includes("water:0") && near(a.forge.ore, r.ore + IDLE_CONFIG.gear.ore.boss) && a.forge.shards === r.shards, `first clear: +${r.ore} Ore, +${r.shards} Shards`);
  let b = { ...a, stage: 25, killsInStage: 5, waveDamage: [0], forge: { ...a.forge, ore: 0, shards: 0 } };
  for (let i = 0; i < 4000 && b.stage === 25; i++) b = S.advance(b, 0.25).state;
  ok(b.forge.shards === 0 && b.forge.ore < 1, "a second clear pays nothing extra");
  ok(a.stats.zonesSeen.includes("water:0"), "zones recorded for the codex");
  // Exactness through guardian and Giant stages
  const steps = (st, total, dt) => { const n = Math.round(total / dt); for (let i = 0; i < n; i++) st = S.advance(st, dt).state; return st; };
  for (const start of [22, gs - 3, 47]) {
    const s0 = fight({ upgrades: up({ claws: 120, tail: 20, breath: 14, scales: 90 }), stage: start });
    const x = S.advance(s0, 900).state, y = steps(s0, 900, 0.25);
    ok(x.stage === y.stage && x.killsInStage === y.killsInStage && near(x.gold, y.gold) && x.stats.defeats === y.stats.defeats && near(x.forge.ore, y.forge.ore) && x.forge.shards === y.forge.shards,
      `from stage ${start}: steps match one jump (stage ${x.stage}/${y.stage}, shards ${x.forge.shards}/${y.forge.shards}, defeats ${x.stats.defeats}/${y.stats.defeats})`);
  }
  // Saves
  stored = JSON.stringify({ ...a, version: 2, stats: { ...a.stats, zonesSeen: ["water:0", "bad", 4, "fire:12"], guardiansBeaten: ["water:0", null] } });
  const l = await store.loadIdleState();
  ok(JSON.stringify(l.stats.zonesSeen) === '["water:0","fire:12"]' && JSON.stringify(l.stats.guardiansBeaten) === '["water:0"]', "zone lists cleaned on load");
  stored = JSON.stringify({ ...strong, version: 2, stage: 25, killsInStage: S.stageKills(25, 0, strong.tier) - 1, waveDamage: [3] });
  const l2 = await store.loadIdleState();
  ok(l2.waveDamage.length === 1 && l2.waveDamage[0] === 3, "a guardian fight in progress survives a reload");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
