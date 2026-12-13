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
loadTs("idleConfig").IDLE_CONFIG.combat.waveSizes = [5, 5, 5, 5, 5]; // mechanics tests: full waves at every form
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", ...over });
(async () => {
  // Rotation
  const L = { claw: 1, tail: 1, breath: 1, assist: 0, hp: 10, interval: 1 };
  const kinds = Array.from({ length: 12 }, (_, i) => C.attackKind(L, i + 1)).join(",");
  ok(kinds === "claw,tail,claw,claw,claw,tail,claw,breath,claw,tail,claw,claw", "rotation: Claws charge Breath, it fires 8th; Tail Swipe every 4th, half a cycle off: " + kinds);
  { const k = Array.from({ length: 64 }, (_, i) => C.attackKind(L, i + 1)); ok(k.filter((x) => x === "tail").length === 16 && k.filter((x) => x === "breath").length === 8, "Breath never lands on a Tail Swipe (none lost)"); }
  ok(C.attackKind({ ...L, phase: 7 }, 1) === "breath" && C.attackKind({ ...L, phase: 5 }, 3) === "breath" && C.attackKind({ ...L, phase: 0 }, 1) === "claw", "charge carries over: phase shifts the rotation");
  ok(C.attackKind({ tail: 0, breath: 0 }, 1) === "claw" && C.attackKind({ tail: 0, breath: 0 }, 4) === "claw", "unlearned attacks fall back to Claw");
  // Front-to-back kills; breath hits all, tail front 3
  const d = [0, 0, 0, 0, 0];
  C.strike({ ...L, tail: 0, breath: 4 }, 8, d, 0);
  const cone = [0, 1, 2, 3, 4].map((i) => C.inBreathCone(0, i));
  ok(d.every((x, i) => x === (cone[i] ? 4 : 0)) && cone[0] && cone.some((c) => !c), "breath hits only its narrow cone, aimed at the front enemy: " + d.join());
  ok(C.crowdSide(5) > C.crowdSide(0) - 0.2 && C.crowdSide(5) < C.crowdSide(0) + 0.2 && C.inBreathCone(0, 5, 0.2) && !C.inBreathCone(0, 1, 0.2) && C.breathConeOf(0) < C.breathConeOf(2) && C.breathConeOf(2) < C.breathConeOf(4), "the cone: members within the cone of the front one's side; it widens with each form");
  const d2 = [0, 0, 0, 0, 0];
  C.strike({ ...L, tail: 3, interval: 2 }, 6, d2, 1);
  ok(d2.join() === "0,3,3,3,3", "tail hits everyone around the dragon (all 4 arrived by attack 6, 12 s in)");
  // Crowds walk in: the first arrives firstArrive s in, then one every gap; attacks have range
  const { firstArrive, gap, tailReach, breathReach, spiritReach, shootRange } = IDLE_CONFIG.combat.crowd;
  ok(C.arrivedBy(firstArrive - 0.01, 10) === 0 && C.arrivedBy(firstArrive, 10) === 1 && C.arrivedBy(firstArrive + 3 * gap, 10) === 4, "arrivals: first at firstArrive, then one every gap");
  ok(C.arrivedBy(1e6, 10) === 10, "never more than the crowd");
  const early = new Array(10).fill(0);
  C.strike({ ...L, claw: 5, interval: firstArrive / 2 }, 1, early, 0);
  ok(early.every((x) => x === 0), "Claw misses with nobody in reach (no step-up)");
  const tl = new Array(10).fill(0);
  C.strike({ ...L, tail: 3, interval: (firstArrive - 0.1) / 6 }, 6, tl, 0);
  ok(tailReach === 0 && tl.every((x) => x === 0), "Tail Swipe only hits enemies at the dragon (none just before the first arrives)");
  const tl2 = new Array(10).fill(0);
  C.strike({ ...L, tail: 3, interval: (firstArrive + 2 * gap + 0.01) / 6 }, 6, tl2, 0);
  ok(tl2.filter((x) => x === 3).length === 3, "Tail Swipe hits the ones that have arrived");
  const sp = new Array(10).fill(0);
  C.strike({ ...L, claw: 0, assist: 2, interval: (firstArrive - spiritReach - 0.2) / 2 }, 2, sp, 0);
  const sp2 = new Array(10).fill(0);
  C.strike({ ...L, claw: 0, assist: 2, interval: (firstArrive - spiritReach + 0.2) / 2 }, 2, sp2, 0);
  ok(sp.every((x) => x === 0) && sp2[0] === 2, "spirits shoot the front enemy only on the last stretch (spiritReach)");
  const d5 = new Array(10).fill(0);
  C.strike({ ...L, tail: 3, interval: 100 }, 6, d5, 0);
  ok(d5.filter((x) => x === 3).length === IDLE_CONFIG.combat.tailTargets, "tail hits at most the ring");
  ok(C.tailTargetsOf(0) === 4 && C.tailTargetsOf(1) === 5 && C.tailTargetsOf(4) === 8, "Tail Swipe reaches 4 as a Hatchling, one more per Evolve (8 for an Ancient)");
  ok(S.enemyBite(1) === S.enemyHp(1) * IDLE_CONFIG.enemy.biteShare * IDLE_CONFIG.enemy.biteRampFrom && S.enemyBite(10) === S.enemyHp(10) * IDLE_CONFIG.enemy.biteShare && S.enemyBite(5, 1) === S.enemyHp(5, 1) * IDLE_CONFIG.enemy.biteShare, "bites ease in over the first stages (full from stage 10, and on later floors)");
  { const base = { ...fight({ stage: 50 }), upgrades: { claws: 200, breath: 0 } }; const b1 = S.breathDamage({ ...base, upgrades: { claws: 200, breath: 1 } }), b21 = S.breathDamage({ ...base, upgrades: { claws: 200, breath: 21 } }), c400 = S.breathDamage({ ...base, upgrades: { claws: 400, breath: 1 } }); ok(S.breathDamage(base) === 0 && S.breathPower(1) === 2 && near(b21 / b1, (2 + 20 * 0.05) / 2) && c400 > b1 * 1.5, "Breath = raw Claw x (2 + 5% a level after the first): every level counts, and it grows with Claws"); }
  const d6 = new Array(10).fill(0);
  const tB = firstArrive - breathReach + 0.1; // just inside Breath's reach: nobody has arrived yet
  C.strike({ ...L, tail: 0, breath: 4, interval: tB / 8 }, 8, d6, 0);
  ok(C.arrivedBy(tB, 10) === 0 && d6[0] === 4 && d6.every((x, i) => x === (i < C.arrivedBy(tB + breathReach, 10) && C.inBreathCone(0, i) ? 4 : 0)), "Breath reaches the last stretch of the path, in its cone");
  const d6b = new Array(10).fill(0);
  C.strike({ ...L, tail: 0, breath: 4, interval: (firstArrive - breathReach - 0.2) / 8 }, 8, d6b, 0);
  ok(d6b.every((x) => x === 0), "nothing near the top of the path is breathed on");
  { const d7 = new Array(10).fill(0); C.strike({ ...L, breath: 0.5, claw: 2, interval: firstArrive / 8 }, 8, d7, 0); ok(d7[0] === 2, "a weak Breath still hits at least as hard as a Claw"); }
  { const d8 = new Array(10).fill(0); C.strike({ ...L, breath: 1, tail: 3, interval: 100, cone: 2 }, 8, d8, 0); ok(d8.every((x) => x === 1), "a cone of 2 is everyone (an Ancient's is still far narrower)"); }
  { const d9 = new Array(10).fill(0); const f9 = C.strike({ ...L, tail: 0, breath: 100, interval: (firstArrive - breathReach + 0.01) / 8 }, 8, d9, 0); ok(f9 === 1 && d9.slice(1).every((x) => x < L.hp), "the cone can't finish one further back before the front falls (it hangs on at a sliver)"); }
  const quick = { claw: 1e9, tail: 0, breath: 0, assist: 0, hp: 1, interval: 0.01 };
  ok(Math.abs(C.waveSeconds(quick, 10) - C.arriveTime(9)) < 0.02, "a dragon that one-shots waits for the crowd to walk in");
  const mel = { claw: 1, tail: 0, breath: 0, assist: 0, hp: 1e9, bite: 1, interval: 0.1 };
  const at = Math.floor(firstArrive / 0.1) - 5;
  ok(C.biters(mel, at, 10, 0) === 0 && C.biters({ ...mel, ranged: 1 }, at, 10, 0) === 1, "ranged enemies shoot before they arrive; melee ones don't bite yet");
  ok(C.biters({ ...mel, interval: firstArrive + 0.4 }, 1, 1, 0) > 0 && C.biters({ ...mel, interval: firstArrive + 0.4 }, 1, 1, 0) < 1, "an arrival partway through a gap bites for the part it's there");
  const slow = { claw: 1, tail: 0, breath: 0, assist: 0, hp: 10, bite: 1 };
  ok(C.waveHurt({ ...slow, interval: 0.5 }, 10) < C.waveHurt({ ...slow, interval: 2 }, 10), "a slow dragon takes more bites from the crowd");
  ok(C.arrivedBy(firstArrive + 0.2, 20) === 1 && C.arrivedBy(firstArrive + 5.6, 20) === 11 && C.arrivedBy(firstArrive + 10.4, 20) === 19 && C.arrivedBy(firstArrive + 10.46, 20) === 20, "a crowd trickles in (one every 0.55 s, all 20 within 10.45 s)");
  const d3 = [0, 0, 0, 0, 0];
  const f = C.strike({ ...L, tail: 0, breath: 10 }, 8, d3, 0);
  ok(f === 1 && d3.filter((x) => x > 0).length === [0, 1, 2, 3, 4].filter((i) => C.inBreathCone(0, i)).length, "a breath that one-shots kills the front one; the rest of its cone hang on till they're at the front");
  // Claw-only wave = 5 x hitsToKill attacks
  ok(C.waveAttacks({ claw: 3, tail: 0, breath: 0, assist: 0, hp: 10, interval: 2 }) === 10 * 4 + Math.floor(firstArrive / 2), "claw-only wave: a full wave of 10 x 4 hits (plus the misses before the first arrives)");
  ok(C.waveAttacks({ claw: 0, tail: 0, breath: 0, assist: 0, hp: 10, interval: 1 }) === Infinity, "no damage: hopeless wave = Infinity");
  // Exactness: stepped vs one jump, across several loadouts
  for (const up of [{ claws: 5 }, { claws: 20, tail: 8 }, { claws: 40, tail: 20, breath: 12, ferocity: 10 }]) {
    const st0 = fight({ stage: 3, upgrades: { ...S.createIdleState(0).upgrades, ...up }, companions: { water: 4 }, stats: { ...S.createStats(0), bestStage: 10 } });
    let st = st0; for (let i = 0; i < 1200; i++) st = S.advance(st, 0.25).state;
    let st2 = st0; for (let i = 0; i < 300; i++) st2 = S.advance(st2, 1).state;
    const j = S.advance(st0, 300).state;
    const same = (a, b) => a.stage === b.stage && a.killsInStage === b.killsInStage && a.waveAttacks === b.waveAttacks && near(a.gold, b.gold) && a.waveDamage.every((x, i) => near(x, b.waveDamage[i]));
    ok(same(st, j) && same(st2, j), `stepped == jump (${JSON.stringify(up)}): stage ${j.stage}, kills ${j.killsInStage}, wave attack ${j.waveAttacks}`);
  }
  // Kill/gold accounting matches stats
  const r = S.advance(fight({ upgrades: { ...S.createIdleState(0).upgrades, claws: 30, breath: 5 } }), 120);
  ok(r.state.stats.kills === r.kills && near(r.state.stats.goldEarned, r.goldGained) && r.attacks > 0 && r.lastAttack, `kills ${r.kills}, attacks ${r.attacks}, last ${r.lastAttack}`);
  // Long offline stays fast
  const t0 = Date.now(); const big = S.advance(fight({ upgrades: { ...S.createIdleState(0).upgrades, claws: 200, tail: 60, breath: 40, ferocity: 30 } }), 8 * 3600);
  ok(Date.now() - t0 < 1500, `8h advance in ${Date.now() - t0} ms (stage ${big.state.stage})`);
  // A stuck wall: 8h of attack-by-attack stays bounded
  const t1 = Date.now(); S.advance(fight({ stage: 400 }), 8 * 3600);
  ok(Date.now() - t1 < 3000, `8h at a wall in ${Date.now() - t1} ms`);
  // Old save: enemyDamageTaken becomes the front enemy's damage; new upgrades filled
  stored = JSON.stringify({ ...fight({ stage: 30, killsInStage: 2 }), version: 2, waveDamage: undefined, waveAttacks: undefined, enemyDamageTaken: 12, upgrades: { claws: 3, ferocity: 1, plunder: 0 } });
  const l = await store.loadIdleState();
  ok(l.waveDamage.join() === "0,0,12,0,0" && l.waveAttacks === 0 && l.upgrades.tail === 0 && l.upgrades.breath === 0 && !("enemyDamageTaken" in l), "old save migrates: " + l.waveDamage.join());
  ok(S.currentEnemyHp(l) === S.enemyHp(30) - 12, "front enemy keeps its damage");
  // The Drake's late stretch is eased (enemy.lateEase), and only the Drake's.
{
  const ez = IDLE_CONFIG.enemy.lateEase[1];
  ok(S.lateEase(ez.from, 1) === 1 && Math.abs(S.lateEase(ez.from + 10, 1) - Math.pow(ez.perStage, 10)) < 1e-12 && S.lateEase(ez.from + 10, 2) === 1 && S.lateEase(ez.from + 10, 0) === 1, "late ease: the Drake's enemies soften past stage " + ez.from + ", no other form's");
}
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
