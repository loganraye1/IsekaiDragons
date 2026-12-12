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
const S = loadTs("idleState"), store = loadTs("idleStorage"), A = loadTs("idleAchievements"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
(async () => {
  const st = { ...S.createIdleState(0), phase: "fight", element: "fire", upgrades: { ...S.createIdleState(0).upgrades, claws: 40, tail: 6, breath: 6, scales: 40 } };
  ok(S.floorKey({ tier: 0, depth: 0 }) === "cute-light" && S.floorKey({ tier: 1, depth: 0 }) === "water" && S.floorKey({ tier: 0, depth: 1 }) === "cute-water", "floor keys");
  const a = S.advance(st, 5).state;
  ok(JSON.stringify(a.stats.floorsSeen) === '["cute-light"]', "a kill on Floor 1 records the critters");
  const b = S.advance({ ...a, tier: 1 }, 5).state;
  ok(b.stats.floorsSeen.length === 2 && b.stats.floorsSeen.includes("water"), "a new floor is added once");
  ok(S.advance(b, 5).state.stats.floorsSeen.length === 2, "no duplicates");
  const e = S.advance({ ...st, tier: 1, stage: 20, killsInStage: 5 }, 120).state;
  ok(e.stats.elitesSeen[0] === "armored", `Armored elite recorded (${e.stats.elitesSeen})`);
  // Achievements
  const full = { ...st, stats: { ...st.stats, floorsSeen: ["a","b","c","d","e","f","g","h","i","j"], elitesSeen: ["swarm","armored","swift","shielded"] } };
  const got = A.ACHIEVEMENTS.filter((x) => x.value(full) >= x.target).map((x) => x.id);
  ok(got.includes("floors10") && got.includes("eliteKinds4"), `codex achievements (${got.filter((g) => /floors|eliteKinds/.test(g))})`);
  // Old save: no codex lists -> current floor seeded, junk dropped
  stored = JSON.stringify({ ...st, version: 2, tier: 2, depth: 1, stats: { ...st.stats, floorsSeen: undefined, elitesSeen: ["armored", "bogus", 3] } });
  const l = await store.loadIdleState();
  ok(JSON.stringify(l.stats.floorsSeen) === '["fire"]' && JSON.stringify(l.stats.elitesSeen) === '["armored"]', `old save cleaned (${JSON.stringify(l.stats.floorsSeen)} ${JSON.stringify(l.stats.elitesSeen)})`);
  // Rebirth keeps the codex
  const r = S.rebirth ? S.rebirth({ ...b, tier: 4, stage: 200, goldEarnedThisRun: 1e30, stage: 999 }) : b;
  ok(r.stats.floorsSeen.length >= 2, "codex survives Rebirth");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
