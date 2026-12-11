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
// In-game feedback questions (idleFeedback): which is due, and when.
const S = loadTs("idleState"), F = loadTs("idleFeedback");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const st = (stats = {}, over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", stats: { ...S.createStats(0), ...stats }, ...over });
const T0 = 10_000_000, LATER = T0 + 3600e3;

ok(F.dueFeedback(st({ fightSeconds: 60 }), [], 0, T0, LATER) === null, "nothing in the first minutes");
ok(F.dueFeedback(st({ fightSeconds: 200 }), [], 0, T0, LATER)?.id === "firstFight", "3 minutes in: how does the fighting feel");
ok(F.dueFeedback(st({ fightSeconds: 200 }), ["firstFight"], 0, T0, LATER) === null, "each question once");
ok(F.dueFeedback(st({ fightSeconds: 200 }), [], LATER - 60e3, T0, LATER) === null, "at most one every few minutes");
ok(F.dueFeedback(st({ fightSeconds: 200 }), [], 0, LATER - 10e3, LATER) === null, "never right as the app opens");
ok(F.dueFeedback(st({ fightSeconds: 200 }, { phase: "egg" }), [], 0, T0, LATER) === null, "not before hatching");
const evolved = st({ fightSeconds: 1200, runStartSeconds: 1100, evolves: 1 }, { tier: 1 });
ok(F.dueFeedback(evolved, ["firstFight"], 0, T0, LATER)?.id === "firstEvolve", "after the first Evolve");
ok(F.FEEDBACK_PROMPTS.every((p) => p.id.length <= 40 && p.answers.length >= 3 && p.answers.length <= 4 && p.answers.every((a) => a.length <= 40)), "every question has 3-4 short answers (fits the table)");
const ctx = F.feedbackContext(evolved);
ok(ctx.tier === 1 && ctx.minutes === 20 && Object.keys(ctx).length === 5, "context: stage, form, depth, minutes, days only");
console.log(fails ? `${fails} FAILED` : "ALL PASS");
process.exitCode = fails ? 1 : 0;
