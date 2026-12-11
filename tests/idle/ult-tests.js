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
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", stage: 3, ...over });
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
(async () => {
  // Wave sizes by form
  ok([0, 1, 2, 3, 4].map((t) => S.ordinaryWaveSize(t)).join() === "20,20,20,20,20", "a crowd of 20 at every form");
  ok(S.stageWaves(3, 0, 0).join() === "20,1" && S.stageKills(3, 0, 1) === 21 && S.stageWaves(3, 0, 3).join() === "20,1", "a stage: 20, then the boss alone");
  ok(S.currentWave(fight()).size === 20 && S.currentWave(fight({ killsInStage: 20 })).size === 1 && S.isBossWave(3, 0, S.currentWave(fight({ stage: 3, killsInStage: 20 })), 0), "the fight: the crowd, then the boss");
  { const st = fight({ stage: 3 }), c = S.loadout(st), b = S.loadout({ ...st, killsInStage: 20 });
    ok(Math.abs(b.hp - c.hp * IDLE_CONFIG.enemy.bossHp) < 1e-9 && Math.abs(b.bite - c.bite * IDLE_CONFIG.enemy.bossBite) < 1e-9, "the boss: bossHp x HP, bossBite x bite"); }
  // Charge carries across waves; never fires on attack 1 of the very first wave
  const L0 = S.loadout(fight({ upgrades: up({ breath: 1, tail: 1 }) }));
  ok(C.attackKind(L0, 1) === "claw", "Breath does not open a fresh fight");
  let s = fight({ upgrades: up({ claws: 3, breath: 1 }) });
  const r = S.advance(s, 30);
  ok((r.state.wavePhase ?? 0) >= 0 && (r.state.wavePhase ?? 0) < C.rotationLength() && r.attacks > 0, "phase stays in the rotation");
  ok(((r.state.wavePhase ?? 0) + r.state.waveAttacks) % C.rotationLength() === r.attacks % C.rotationLength(), `charge = attacks made, carried between waves (${r.attacks} attacks)`);
  // Exact: stepped == jump
  for (const tier of [0, 1, 2]) {
    const f0 = fight({ tier, stage: 20, upgrades: up({ claws: 40, tail: 10, breath: 10 }) });
    let st = f0; for (let i = 0; i < 400; i++) st = S.advance(st, 0.25).state;
    const j = S.advance(f0, 100).state;
    ok(st.stage === j.stage && st.killsInStage === j.killsInStage && st.wavePhase === j.wavePhase && st.waveAttacks === j.waveAttacks && near(st.gold, j.gold), `stepped == jump at tier ${tier} (stage ${j.stage}, phase ${j.wavePhase})`);
  }
  // Knocked back: charge lost
  const weak = fight({ stage: 200, wavePhase: 5 });
  const k = S.advance(weak, 60).state;
  ok(k.retreated && k.wavePhase === 0, "a knock-back loses the charge");
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})();
