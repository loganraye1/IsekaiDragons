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
const S = loadTs("idleState"), store = loadTs("idleStorage"), H = loadTs("idleHints"), C = loadTs("idleCombat"), { IDLE_CONFIG } = loadTs("idleConfig");
loadTs("idleConfig").IDLE_CONFIG.combat.waveSizes = [5, 5, 5, 5, 5]; // mechanics tests: full waves at every form
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", ...over });
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
(async () => {
  // A fresh game survives stage 1 (the HP floor).
  const fresh = fight();
  ok(S.survivesStage(fresh, 1), "a fresh dragon survives stage 1");
  const r0 = S.advance(fresh, 120);
  ok(r0.state.stats.defeats === 0 && r0.state.stage > 1, `first 2 minutes: no defeats, stage ${r0.state.stage}`);
  // HP from damage and Scales
  const st = fight({ upgrades: up({ claws: 20, tail: 1 }), stage: 30 });
  const sc = { ...st, upgrades: { ...st.upgrades, scales: 10 } };
  ok(near(S.dragonMaxHp(sc), S.dragonMaxHp(st) * 2), "10 Scales = x2 HP");
  // Find a stage the dragon can't survive.
  let wall = 1; while (S.survivesStage(st, wall) && wall < 500) wall += 1;
  ok(wall > 1 && wall < 500, `weak dragon's wall at stage ${wall}`);
  { const sc4 = { ...st, upgrades: { ...st.upgrades, scales: 30 } }; let w2 = 1; while (S.survivesStage(sc4, w2) && w2 < 500) w2 += 1; ok(w2 > wall, `Scales push the wall back (stage ${wall} -> ${w2})`); }
  // Defeat: back one stage, retreated, healed
  const atWall = { ...st, stage: wall };
  const d = S.advance(atWall, 600);
  ok(d.defeats >= 1 && d.state.stats.defeats >= 1, `defeated at the wall (${d.defeats}x)`);
  // (The real fight can clear a stage or two past the cautious wall before it falls.)
  ok(d.state.retreated && d.state.stage === d.state.stats.bestStage - 1 && d.state.stage >= wall - 1, `farms one stage back from where it fell (no further, no forward): at ${d.state.stage}, best ${d.state.stats.bestStage}`);
  ok(d.state.stats.kills > 0 && d.state.gold > atWall.gold, "farming still earns gold");
  // Retreated + stronger: moves on at the next stage end
  const stronger = S.advance({ ...d.state, upgrades: { ...d.state.upgrades, scales: 30 } }, 600).state;
  ok(stronger.stage > wall, `moves on once survivable (stage ${stronger.stage})`);
  // Exactness: steps vs one jump, through defeats
  const steps = (s, total, dt) => { let n = Math.round(total / dt); for (let i = 0; i < n; i++) s = S.advance(s, dt).state; return s; };
  for (const dt of [0.05, 0.375, 2.5]) {
    const a = S.advance(atWall, 300).state, b = steps(atWall, 300, dt);
    ok(a.stage === b.stage && a.killsInStage === b.killsInStage && a.stats.defeats === b.stats.defeats && near(a.gold, b.gold) && near(a.dragonDamage, b.dragonDamage) && a.retreated === b.retreated,
      `steps of ${dt}s match one jump (defeats ${a.stats.defeats}/${b.stats.defeats}, gold ${a.gold.toFixed(1)}/${b.gold.toFixed(1)})`);
  }
  // Exactness without defeats (batching path) still holds
  const safe = fight({ upgrades: up({ claws: 40, scales: 40 }), stage: 10 });
  const a2 = S.advance(safe, 900).state, b2 = steps(safe, 900, 0.1);
  ok(a2.stage === b2.stage && near(a2.gold, b2.gold) && a2.stats.defeats === b2.stats.defeats, `long fight: steps match (stage ${a2.stage}/${b2.stage}, gold ${a2.gold}/${b2.gold}, defeats ${a2.stats.defeats}/${b2.stats.defeats})`);
  // HP drops during a wave and heals at wave end
  const mid = S.advance(fight({ upgrades: up({ claws: 3 }), stage: 8 }), 6).state;
  ok(mid.dragonDamage > 0 && mid.dragonDamage < S.dragonMaxHp(mid), "takes damage mid-wave");
  // It heals only when the stage ends: the damage carries from wave to wave within a stage.
  {
    let h = fight({ upgrades: up({ claws: 6, scales: 30 }), stage: 8 });
    const firstWave = S.stageWaves(8, 0, h.tier)[0];
    let carried = null, healed = null;
    for (let i = 0; i < 4000 && (carried === null || healed === null); i++) {
      const before = h;
      h = S.advance(h, 0.1).state;
      if (carried === null && before.killsInStage < firstWave && h.killsInStage >= firstWave && h.stage === 8) carried = h.dragonDamage;
      if (healed === null && h.stage === 9 && before.stage === 8) healed = h.dragonDamage;
    }
    ok(carried > 0, `damage carries into the next wave (${Math.round(carried)})`);
    ok(healed === 0, "healed when the stage ends");
    const j = S.advance(fight({ upgrades: up({ claws: 6, scales: 30 }), stage: 8 }), 200).state;
    let k = fight({ upgrades: up({ claws: 6, scales: 30 }), stage: 8 });
    for (let i = 0; i < 2000; i++) k = S.advance(k, 0.1).state;
    ok(j.stage === k.stage && j.killsInStage === k.killsInStage && Math.abs((j.dragonDamage ?? 0) - (k.dragonDamage ?? 0)) < 1e-6 * S.dragonMaxHp(j) + 1e-9, `carried damage: stepped == jump (stage ${j.stage}/${k.stage}, hurt ${(j.dragonDamage ?? 0).toFixed(2)}/${(k.dragonDamage ?? 0).toFixed(2)})`);
  }
  ok(S.waveHurtAt(mid) > 0 && C.waveHurt({ ...S.loadout(mid), bite: 0 }) === 0, "no bite, no hurt");
  // Saves
  stored = JSON.stringify({ ...d.state, version: 2 });
  const l = await store.loadIdleState();
  ok(l.retreated === true && l.stats.defeats === d.state.stats.defeats, "retreat and defeats survive save/load");
  stored = JSON.stringify({ ...d.state, version: 2, retreated: undefined, dragonDamage: -5, upgrades: { claws: 3 } });
  const l2 = await store.loadIdleState();
  ok(l2.retreated === false && l2.dragonDamage === 0 && l2.upgrades.scales === 0, "old saves: not retreated, healthy, Scales 0");
  // Evolve resets
  const ev = S.evolve({ ...d.state, goldEarnedThisRun: 1e30, stage: 999 }, () => 0.3, 0);
  ok(ev.retreated === false && ev.dragonDamage === 0 && ev.stats.defeats === d.state.stats.defeats, "Evolve: fresh fight, defeats kept");
  // Tip
  const tip = { ...d.state, seenHints: H.HINTS.map((h) => h.id).filter((id) => id !== "firstDefeat") };
  ok(H.dueHint(tip)?.id === "firstDefeat", "tip after the first defeat");
  // Defense hooks
  const F = loadTs("idleForms");
  const hp0 = S.dragonMaxHp(st);
  ok(near(S.dragonMaxHp({ ...st, relics: { dragonhide: 2 }, equippedRelics: ["dragonhide"] }), hp0 * 1.6), "Dragonhide Lv2: +60% HP");
  ok(near(S.dragonMaxHp({ ...st, hoard: { thickHide: 2 } }), hp0 * 1.5), "Thick Hide Lv2: +50% HP");
  ok(near(S.dragonMaxHp({ ...sc, hoard: { thickHide: 2 } }), hp0 * 2 * 1.5), "Scales and Hide multiply");
  const earth = fight({ element: "earth", upgrades: up({ claws: 20 }), stage: 30 });
  const stonePath = [F.formOptions("earth", []).findIndex((o) => o.stat === "hp" || /Stone/.test(o.name))];
  ok(stonePath[0] >= 0 && near(S.dragonMaxHp({ ...earth, tier: 1, evolvePath: stonePath }), S.dragonMaxHp(earth) * 1.25), `Stone Drake: +25% HP (option ${stonePath[0]})`);
  const pebbleBond = IDLE_CONFIG.companions.bondLevel ?? null;
  ok(IDLE_CONFIG.companions.roster.earth.stat === "dodge", "Pebble (earth spirit) gives dodge");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
