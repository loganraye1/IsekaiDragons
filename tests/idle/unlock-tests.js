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
// The v1.0 scope (idleUnlocks): what a first-session player sees, and when the rest opens.
const S = loadTs("idleState"), U = loadTs("idleUnlocks"), Gr = loadTs("idleGear"), B = loadTs("idleBounties"), D = loadTs("idleDaily"), H = loadTs("idleHints"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const hatchling = S.hatch(S.setTemperament(S.chooseEgg(S.createIdleState(0), "fire"), "striker"));
const drake = { ...hatchling, tier: 1, stats: { ...hatchling.stats, evolves: 1 } };
const reborn = { ...hatchling, depth: 1 };
ok(!U.gearOpen(hatchling) && !U.talentsOpen(hatchling) && !U.dailiesOpen(hatchling), "a Hatchling has no Forge, Talents, bounties or daily gift");
ok(U.gearOpen(drake) && U.talentsOpen(drake) && U.dailiesOpen(drake), "they all open with the first Evolve");
ok(U.gearOpen(reborn) && U.talentsOpen(reborn) && U.dailiesOpen(reborn), "and stay open after a Rebirth (small again, but not new)");
ok(!U.relicsTabOpen(hatchling) && U.relicsTabOpen({ ...hatchling, treasure: { jewels: { ruby: 1 }, gold: 0 } }) && U.relicsTabOpen({ ...hatchling, stats: { ...hatchling.stats, relicsFound: 1 } }), "the Relics tab opens with the first jewel or relic");
{ const rich = { ...hatchling, talents: { xp: 1e9, ranks: {} } }; ok(S.learnTalent(rich, "sharpClaws") === rich, "a Hatchling can't learn talents, even with the XP"); }
ok(!D.dailyReady(hatchling, "2027-03-01") && D.dailyReady(drake, "2027-03-01"), "the daily gift waits for the first Evolve");
ok(B.claimableBounties(hatchling) === 0, "no claimable bounties before the first Evolve");
const ore = { ...hatchling, forge: { ...hatchling.forge, ore: 50 } };
ok(!Gr.canForge(ore) && Gr.canForge({ ...drake, forge: ore.forge }), "a Hatchling's Ore waits for the Forge");
ok(H.dueHint({ ...ore, seenHints: H.HINTS.map((h) => h.id).filter((id) => id !== "firstForge") }) === null, "no Forge tip before the Forge opens");
ok(IDLE_CONFIG.arena.enabled === false && U.arenaInBuild() === false, "v1.0 ships without the Arena (switch arena.enabled for v1.1)");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
