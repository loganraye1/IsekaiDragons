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
// Kindle's guided first taps (idleCoach): what it points at, in order, and when it stops.
const S = loadTs("idleState"), C = loadTs("idleCoach"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const h = S.hatch(S.chooseEgg(S.createIdleState(0), "fire"));
const up = (u) => ({ claws: 0, tail: 0, breath: 0, ferocity: 0, scales: 0, plunder: 0, ...u });
const at = (gold, u) => C.coachStep({ ...h, gold, upgrades: up(u) });
ok(C.coachOn(h) && at(0, {}) === null, "a Hatchling with no gold: nothing to point at");
ok(C.coachStep(h)?.key === "claws0", "a fresh hatch has the gold for its first Claws, and Kindle points at it");
ok(at(1e3, {})?.key === "claws0" && at(1e3, {}).target.id === "claws", "first gold: point at Claws");
ok(at(1e3, { claws: 1 })?.key === "claws", "keep pointing at Claws while it's cheap and low");
ok(at(1e6, { claws: C.COACH_CLAWS - 2 })?.key === "tail", "a few Claws in: learn Tail Swipe");
ok(at(1e6, { claws: C.COACH_CLAWS, tail: 1 })?.key === "breath", "then Breath");
ok(at(1e9, { claws: C.COACH_CLAWS, tail: 1, breath: 1 }) === null, "then Kindle lets go");
ok(C.coachStep({ ...h, gold: 1e3, tier: 1, stats: { ...h.stats, evolves: 1 } }) === null && C.coachStep({ ...h, gold: 1e3, depth: 1 }) === null, "no upgrade pointing after the first Evolve or in a later life");
const ab = IDLE_CONFIG.abilities.order[0];
const drake = { ...h, tier: 1, gold: 1e3, stats: { ...h.stats, evolves: 1 }, abilities: { [ab]: { activeUntil: 0, readyAt: 0 } } };
const withAbility = drake;
if (S.abilityUnlocked(withAbility, ab) && S.abilityReadyIn(withAbility, ab) <= 0) {
  ok(C.coachStep(withAbility)?.target.kind === "ability", "an unused, ready ability comes first");
  ok(C.coachStep({ ...withAbility, stats: { ...withAbility.stats, abilityUses: 1 } })?.target.kind !== "ability", "once used, no more pointing at it");
} else ok(false, "test setup: the Drake's first ability should be ready");
ok(!C.buyModesShown(h) && C.buyModesShown({ ...h, upgrades: up({ claws: 10 }) }) && C.buyModesShown({ ...h, tier: 1, stats: { ...h.stats, evolves: 1 } }), "x5 / x10 / Max wait until Claws 10 (always shown after the first Evolve)");
ok(!S.temperamentDue(h), "the tips aren't held back for a temperament a Hatchling doesn't have");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
