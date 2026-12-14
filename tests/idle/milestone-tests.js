process.chdir(process.argv[2]);
const fs = require("fs"), path = require("path"), Module = require("module");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));
const dir = path.join(process.cwd(), "src", "idle"); const cache = {};
const asyncStub = { __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } };
function loadTs(n) { if (cache[n]) return cache[n].exports; const f = path.join(dir, n + ".ts");
  const { outputText } = ts.transpileModule(fs.readFileSync(f, "utf8"), { compilerOptions: { module: 1, target: 7, esModuleInterop: true } });
  const m = new Module(f); cache[n] = m;
  m.require = (r) => (r.startsWith("./") ? loadTs(r.slice(2)) : r === "../content" ? loadTs("../content") : r === "@react-native-async-storage/async-storage" ? asyncStub : require(r));
  m._compile(outputText, f); return m.exports; }
const S = loadTs("idleState"), M = loadTs("idleMilestones");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const base = S.createIdleState(0);
const at = (over = {}, stats = {}, story = {}) => ({ ...base, ...over, stats: { ...base.stats, fightSeconds: 1200, ...stats }, story: { ...base.story, ...story } });
const names = (a, b) => M.milestones(a, b).map((m) => m.event);

ok(M.milestones(base, base).length === 0, "nothing changed, nothing sent");
const first = M.milestones(at(), at({ tier: 1 }, { evolves: 1 }));
ok(first.length === 1 && first[0].event === "evolved" && first[0].props.first === true && first[0].props.tier === 1 && first[0].props.minutes_played === 20, "the first Evolve, with the form and minutes played");
ok(M.milestones(at({ tier: 1 }, { evolves: 1 }), at({ tier: 2 }, { evolves: 2 }))[0].props.first === false, "later evolves aren't 'first'");
ok(names(at({ tier: 4 }, { evolves: 4 }), at({ tier: 0, depth: 1 }, { evolves: 4, rebirths: 1 })).includes("rebirth"), "a Rebirth");
ok(JSON.stringify(names(at({}, {}, { seen: ["shell"] }), at({}, {}, { seen: ["shell", "gate"] }))) === '["chapter_seen"]', "a new chapter");
ok(names(at({}, {}, { seen: ["shell"], destiny: null }), at({}, {}, { seen: ["shell"], destiny: "hero" })).includes("destiny_chosen"), "choosing a destiny");
const g = M.milestones(at({}, { guardiansBeaten: [] }), at({}, { guardiansBeaten: ["water:1"] }));
ok(g.length === 1 && g[0].event === "guardian_beaten" && g[0].props.landmark === "water:1", "a landmark guardian, by landmark");
ok(M.milestones(at(), at({ tier: 4, depth: 2 }, { evolves: 9, rebirths: 2 }, { seen: ["shell", "gate", "drake", "remember"] })).length === 0, "a save loading (many steps at once) isn't sent as progress");

console.log(fails ? `${fails} failed` : "all milestone tests passed");
process.exit(fails ? 1 : 0);
