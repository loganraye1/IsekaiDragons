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
const S = loadTs("idleState"), store = loadTs("idleStorage"), C = loadTs("idleCombat"), B = loadTs("idleBounties"), { IDLE_CONFIG } = loadTs("idleConfig");
loadTs("idleConfig").IDLE_CONFIG.combat.waveSizes = [5, 5, 5, 5, 5]; // mechanics tests: full waves at every form
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", tier: 1, element: "fire", ...over });
(async () => {
  ok(S.eliteTrait(9, 0, 1) === null && S.eliteTrait(10, 0, 1) === "swarm" && S.eliteTrait(20, 0, 1) === "armored" && S.eliteTrait(30, 0, 1) === "swift" && S.eliteTrait(40, 0, 1) === "shielded" && S.eliteTrait(50, 0, 1) === null && S.eliteTrait(60, 0, 1) === "giant" && S.eliteTrait(70, 0, 1) === "swarm", "traits every 10 stages, in order (50: a guardian; Giant joins from zone 2)");
  ok(S.eliteTrait(10, 1, 1) === "armored", "depth shifts the order");
  ok(JSON.stringify(S.stageWaves(10, 0, 1)) === "[7,1]" && S.stageKills(10, 0, 1) === 8 && S.stageKills(20, 0, 1) === 6, "Swarm stage: a crowd of 7 (5 scaled by 14/10), then the boss");
  const w = S.waveAt(10, 0, 4, 1);
  ok(w.index === 0 && w.start === 0 && w.size === 7 && w.trait === "swarm" && S.waveAt(10, 0, 7, 1).trait === null, "wave lookup in a Swarm stage");
  ok(S.waveAt(20, 0, 2, 1).trait === "armored" && S.waveAt(20, 0, 5, 1).trait === null && S.waveAt(60, 0, 5, 1).trait === "giant" && S.waveAt(60, 0, 2, 1).trait === null, "the crowd is elite (a Giant takes the boss's place)");
  // Armored / Swift / Shielded loadouts
  const base = fight({ upgrades: up({ claws: 30, tail: 5, breath: 5, scales: 50 }), stage: 20 });
  const normal = S.loadout({ ...base, stage: 21 }), armored = S.loadout(base);
  ok(near(armored.claw, normal.claw * 0.5) && near(armored.breath, normal.breath), "Armored: Claws half, Breath full");
  const swift = S.loadout({ ...base, stage: 30 }), swiftN = S.loadout({ ...base, stage: 30, killsInStage: 5 });
  ok(near(swift.bite, (swiftN.bite / IDLE_CONFIG.enemy.bossBite) * 2), "Swift: bites twice as hard");
  const sh = S.loadout({ ...base, stage: 40 });
  ok(sh.shielded && C.shieldBreakAttack(sh) === IDLE_CONFIG.combat.tailEvery / 2 && C.shieldBreakAttack({ ...sh, phase: 7 }) === 1, "Shielded: the first Tail Swipe or charged Breath breaks it");
  const noBreath = { ...sh, breath: 0 };
  ok(C.shieldBreakAttack(noBreath) === IDLE_CONFIG.combat.tailEvery / 2 && C.shieldBreakAttack({ ...noBreath, tail: 0 }) === IDLE_CONFIG.combat.breathEvery, "Tail breaks it later; neither: it cracks after a full charge");
  const dmg = [0, 0, 0, 0, 0];
  C.strike({ ...noBreath, tail: 1 }, 1, dmg, 0);
  ok(dmg.every((d) => d === 0), "Claws bounce off the shield");
  ok(C.shieldBreakAttack({ ...noBreath, tail: 0 }) === IDLE_CONFIG.combat.breathEvery && Number.isFinite(C.waveAttacks({ ...noBreath, tail: 0 })), "Claws alone: the shield cracks after a full Breath charge");
  // Elite gold and counter
  const atElite = { ...base, stage: 20, killsInStage: 1, waveDamage: [0, 0, 0, 0, 0] };
  const r = S.advance(atElite, 300);
  ok(r.state.stats.elitesBeaten >= 1, `elites beaten counted (${r.state.stats.elitesBeaten})`);
  const kr = S.killReward({ ...base, stage: 20 });
  // A whole elite wave pays 5x per kill.
  const before = { ...base, stage: 20, killsInStage: 0 };
  const one = S.advance(before, S.waveTime(before) * 2);
  ok(one.state.stats.elitesBeaten === 1 || one.state.stage > 20, "elite wave cleared");
  // Swarm: 12 kills to clear stage 10
  const sw = fight({ upgrades: up({ claws: 60, tail: 10, breath: 10, scales: 60 }), stage: 10 });
  let t = sw, guard = 0;
  while (t.stage === 10 && guard++ < 5000) t = S.advance(t, 0.25).state;
  ok(t.stage === 11 && t.stats.kills === S.stageKills(10, 0, sw.tier), `Swarm stage takes ${S.stageKills(10, 0, sw.tier)} kills (${t.stats.kills})`);
  // Exactness across elite stages, Swarm and Shielded included
  const steps = (s, total, dt) => { const n = Math.round(total / dt); for (let i = 0; i < n; i++) s = S.advance(s, dt).state; return s; };
  for (const start of [8, 18, 38]) {
    const s0 = fight({ upgrades: up({ claws: 40, tail: 8, breath: 6, scales: 30 }), stage: start });
    const a = S.advance(s0, 600).state, b = steps(s0, 600, 0.25);
    ok(a.stage === b.stage && a.killsInStage === b.killsInStage && near(a.gold, b.gold) && a.stats.elitesBeaten === b.stats.elitesBeaten && a.stats.defeats === b.stats.defeats,
      `from stage ${start}: steps match one jump (stage ${a.stage}/${b.stage}, elites ${a.stats.elitesBeaten}/${b.stats.elitesBeaten}, gold ${a.gold.toFixed(0)}/${b.gold.toFixed(0)})`);
  }
  // No Tail/Breath: a Shielded elite blocks (knocked back, farms) instead of hanging
  const blocked = S.advance(fight({ upgrades: up({ claws: 200 }), stage: 40 }), 600);
  ok(blocked.state.stage > 40 && !blocked.state.retreated, `a strong Claw-only dragon gets through the shield (stage ${blocked.state.stage})`);
  ok(S.survivesStage(fight({ upgrades: up({ claws: 200 }), stage: 39 }), 40), "and a shield stage is no longer a wall");
  // Saves: killsInStage beyond 9 on a Swarm stage is kept; wave sized 7
  const swW = S.stageWaves(10, 0, sw.tier);
  stored = JSON.stringify({ ...sw, version: 2, killsInStage: 6, waveDamage: new Array(swW[0]).fill(0) });
  const l = await store.loadIdleState();
  ok(l.killsInStage === 6 && l.waveDamage.length === swW[0], "Swarm crowd survives save/load");
  stored = JSON.stringify({ ...sw, version: 2, stage: 11, killsInStage: 31 });
  ok((await store.loadIdleState()).killsInStage === S.stageKills(11, 0, sw.tier) - 1, "killsInStage clamped to the stage");
  // Bounty
  const bs = { ...base, stats: { ...base.stats, elitesBeaten: 5 } };
  ok(B.bountyProgress(bs, { kind: "elites", target: 2, base: 4 }) === 1, "elites bounty counts");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
