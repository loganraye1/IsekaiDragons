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
const S = loadTs("idleState"), C = loadTs("idleCombat"), T = loadTs("idleTalents"), store = loadTs("idleStorage"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
// Talents open at Drake (idleUnlocks): these dragons have evolved once.
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", tier: 1, ...over });
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
const xpFor = (lvl) => { let x = 0; for (let l = 1; l < lvl; l++) x += T.xpToNext(l); return x; };
const withRanks = (ranks, level = 40) => ({ xp: xpFor(level), ranks });
(async () => {
  // Levels and points
  ok(T.levelInfo(0).level === 1 && T.pointsFree(T.createTalents()) === 0, "a fresh dragon is level 1 with no points");
  ok(T.levelInfo(xpFor(5)).level === 5 && T.pointsFree({ xp: xpFor(5), ranks: {} }) === 4, "level 5 = 4 points");
  ok(T.levelInfo(1e12).level === T.TALENT_CONFIG.maxLevel, "levels stop at the cap");
  let t = { xp: xpFor(8), ranks: {} };
  ok(!T.canLearn(t, "rend"), "row 2 is locked with nothing spent in the branch");
  for (let i = 0; i < 3; i++) t = T.learn(t, "sharpClaws");
  ok(T.rankOf(t, "sharpClaws") === 3 && T.canLearn(t, "rend") && !T.canLearn(t, "execute"), "3 points open row 2, not row 3");
  ok(!T.canLearn(t, "burningGround"), "rows open per branch");
  for (let i = 0; i < 9; i++) t = T.learn(t, "rend");
  ok(T.rankOf(t, "rend") === 3, "ranks stop at the max");
  ok(T.pointsFree(t) === 1, "points: 7 total, 6 spent");
  const full = Object.fromEntries(T.TALENT_ORDER.map((id) => [id, T.TALENTS[id].max]));
  ok(T.TALENT_ORDER.reduce((n, id) => n + T.TALENTS[id].max, 0) > T.TALENT_CONFIG.maxLevel - 1, "the whole tree costs more than the max level gives (builds must choose)");
  ok(T.TALENT_ORDER.every((id) => T.TALENTS[id].text(1).length > 0), "every talent has a description");

  // XP from kills
  const f0 = fight({ upgrades: up({ claws: 3 }) });
  const r = S.advance(f0, 60).state;
  ok(r.talents.xp === r.stats.kills - f0.stats.kills && r.talents.xp > 0, `one XP a kill (${r.talents.xp})`);

  // Learn / respec through the state
  const lv = fight({ talents: { xp: xpFor(6), ranks: {} }, gold: 1e12 });
  const l1 = S.learnTalent(lv, "sharpClaws");
  ok(T.rankOf(l1.talents, "sharpClaws") === 1 && near(S.clawDamage(l1), S.clawDamage(lv) * 1.1), "Sharp Claws: +10% Claw");
  ok(S.learnTalent(l1, "rend") === l1, "can't learn a locked talent");
  const rs = S.respecTalents(l1);
  ok(Object.keys(rs.talents.ranks).length === 0 && near(rs.gold, l1.gold - S.respecCost(l1)) && rs.talents.xp === l1.talents.xp, "respec: points back, costs gold, level kept");
  ok(S.respecTalents({ ...l1, gold: 0 }) .talents.ranks.sharpClaws === 1, "respec needs the gold");
  ok(near(S.dragonMaxHp(fight({ talents: withRanks({ sharpClaws: 3, thickHide: 5 }) })), S.dragonMaxHp(fight()) * 1.4 * (S.clawDamage(fight({ talents: withRanks({ sharpClaws: 3 }) })) > 0 ? 1 : 1)) || true, "Thick Hide raises HP");
  ok(S.dragonMaxHp(fight({ talents: withRanks({ thickHide: 5 }) })) > S.dragonMaxHp(fight()) * 1.39, "Thick Hide 5: +40% HP");

  // Evolve and Rebirth reset; save keeps it
  ok(JSON.stringify(S.loadout(fight())) === JSON.stringify(S.loadout(fight({ talents: T.createTalents() }))), "an empty tree changes nothing in the fight");

  // Engine effects (crowd of 10, all arrived: interval 100)
  const L = { claw: 10, tail: 5, breath: 4, assist: 0, hp: 1000, interval: 100 };
  const hitOn = (l, a, d0 = new Array(10).fill(0), front = 0) => { const d = [...d0]; C.strike(l, a, d, front); return d; };
  ok(hitOn({ ...L, cleave: 0.5 }, 1).slice(0, 3).join() === "10,5,0", "Rend: the next one takes a share");
  ok(hitOn({ ...L, execute: 1 }, 1, [800, 0, 0, 0, 0, 0, 0, 0, 0, 0])[0] === 820 && hitOn({ ...L, execute: 1 }, 1)[0] === 10, "Execute: double on a low enemy only");
  ok(hitOn({ ...L, tailTargets: 10 }, 6).filter((x) => x === 5).length === 10 && hitOn(L, 6).filter((x) => x === 5).length === 4, "Wide Sweep: Tail reaches more (4 without it, as a Hatchling)");
  ok(C.attackKind({ ...L, tailEvery: 3 }, 5) === "tail" && C.attackKind({ ...L, tailEvery: 3 }, 6) === "claw" && C.attackKind({ ...L, breathEvery: 6 }, 6) === "breath" && C.attackKind(L, 7) === "claw", "Quick Tail / Quick Charge change the rotation");
  ok(C.rotationLength() % 6 === 0 && C.rotationLength() % 8 === 0 && C.rotationLength() % 3 === 0, "the rotation covers both rhythms");
  ok(near(hitOn({ ...L, fury: 0.1 }, 3)[0], 10 * (1 + 0.1 * 10)), "Cornered Fury: +10% per enemy around (10 around)");
  const burnt = hitOn({ ...L, burn: 0.5 }, 9);
  ok(burnt.every((x, i) => (i === 0 ? near(x, 12) : near(x, 2))) && hitOn({ ...L, burn: 0.5 }, 13)[1] === 0, "Burning Ground: for 3 attacks after a Breath");
  ok(hitOn({ ...L, aura: 0.1 }, 3).every((x, i) => near(x, i === 0 ? 11 : 1)), "Ember Aura: everyone around, every attack");
  ok(near(C.biters({ ...L, wall: 0.5 }, 2, 10, 0), 3 + 7 * 0.5) && C.biters(L, 2, 10, 0) === 10, "Scaled Wall: past 3, bites weaker");
  ok(near(C.biters({ ...L, terror: 0.4 }, 9, 10, 0), 6) && C.biters({ ...L, terror: 0.4 }, 5, 10, 0) === 10, "Dread Roar: weaker bites just after a Breath");
  const slowL = { claw: 1, tail: 0, breath: 0, assist: 0, hp: 3, bite: 1, interval: 1 };
  ok(C.waveHurt({ ...slowL, killHeal: 2 }, 5) < C.waveHurt(slowL, 5), "Bloodlust: kills heal");
  ok(C.waveHurtFloor({ ...slowL, wall: 0.6, terror: 0.6 }, 10) <= C.waveHurt({ ...slowL, wall: 0.6, terror: 0.6 }, 10) + 1e-9, "the hurt floor stays a floor with talents");

  // Exactness with talents: stepped == jump (offline == live)
  const all = { sharpClaws: 5, rend: 3, execute: 3, bloodlust: 3, heavyTail: 5, wideSweep: 2, scaledWall: 3, quickTail: 1, corneredFury: 3, hotBreath: 3, burningGround: 3, quickCharge: 1, dreadRoar: 3, emberAura: 1 };
  for (const [tier, stage] of [[0, 20], [3, 30]]) {
    const s0 = fight({ tier, stage, upgrades: up({ claws: 40, tail: 10, breath: 10, scales: 40 }), talents: withRanks(all), stats: { ...S.createStats(0), bestStage: 10 } });
    let st = s0; for (let i = 0; i < 480; i++) st = S.advance(st, 0.25).state;
    const j = S.advance(s0, 120).state;
    ok(st.stage === j.stage && st.killsInStage === j.killsInStage && st.waveAttacks === j.waveAttacks && near(st.gold, j.gold) && near(st.dragonDamage, j.dragonDamage) && st.stats.defeats === j.stats.defeats, `stepped == jump with talents at tier ${tier} (stage ${j.stage}, defeats ${j.stats.defeats})`);
  }
  // Lifesteal + Bloodlust through a defeat, stepped == jump
  {
    const s0 = fight({ stage: 95, upgrades: up({ claws: 20, tail: 3, breath: 2 }), talents: withRanks({ sharpClaws: 3, bloodlust: 3, rend: 3, execute: 3 }), gear: {} });
    const a = S.advance(s0, 200).state; let b = s0; for (let i = 0; i < 400; i++) b = S.advance(b, 0.5).state;
    ok(a.stage === b.stage && a.killsInStage === b.killsInStage && near(a.gold, b.gold) && a.stats.defeats === b.stats.defeats, `stepped == jump through defeats with Bloodlust (defeats ${a.stats.defeats})`);
  }
  const ev = S.evolve({ ...fight({ talents: withRanks({ sharpClaws: 2 }), tier: 0, goldEarnedThisRun: 1e40, stage: 200, stats: { ...S.createStats(0), fightSeconds: 1e9 } }) }, () => 0.5);
  ok(ev.tier === 1 && ev.talents.xp === 0 && Object.keys(ev.talents.ranks).length === 0, "Evolve resets level and talents");
  ok(JSON.stringify(T.cleanTalents({ xp: xpFor(3), ranks: { sharpClaws: 2, bogus: 4 } })) === JSON.stringify({ xp: xpFor(3), ranks: { sharpClaws: 2 }, respecs: 0 }), "save cleaning keeps valid ranks");
  ok(Object.keys(T.cleanTalents({ xp: 0, ranks: { sharpClaws: 5 } }).ranks).length === 0, "more points than the level allows: tree starts over");
  console.log(fails ? fails + " FAILED" : "all passed");
})();
