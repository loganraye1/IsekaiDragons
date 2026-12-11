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
const P = loadTs("idlePvp");
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
const dragon = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", tier: 1, evolvePath: [0], stage: 60, upgrades: up({ claws: 80, tail: 40, breath: 30, ferocity: 20, scales: 30 }), ...over });
const H = loadTs("idleHints");
(async () => {
  // New games: Kindle was met in the intro
  const fresh = S.hatch(S.setTemperament(S.chooseEgg(S.createIdleState(0), "fire"), "striker"));
  ok(H.dueHint(fresh)?.id === "firstFight", "a new dragon's first tip is the first-fight tip (Kindle already said hello in the intro)");
  ok(H.dueHint(S.createIdleState(0)) === null, "no tips at the egg");
  // First Evolve reaction, then Rebirth
  let s = { ...fresh, seenHints: H.HINTS.map((h) => h.id).filter((id) => id !== "evolved" && id !== "reborn") };
  ok(H.dueHint(s) === null, "nothing due before the moments");
  s = { ...s, stats: { ...s.stats, evolves: 1 }, tier: 1 };
  ok(H.dueHint(s)?.id === "evolved" && H.dueHint(s).tab === "gear", "first Evolve: Kindle cheers and points at the newly lit Forge (no Arena in v1.0)");
  s = H.dismissHint(s, "evolved");
  ok(H.dueHint(s) === null, "and only once");
  s = { ...s, stats: { ...s.stats, rebirths: 1 }, depth: 1 };
  ok(H.dueHint(s)?.id === "reborn", "first Rebirth: welcome to your new life");
  // Old saves
  const veteran = { ...dragon(), stats: { ...dragon().stats, evolves: 12, rebirths: 3 }, depth: 3, seenHints: ["firstFight", "evolveReady"] };
  stored = JSON.stringify({ ...veteran, version: 2 });
  const v = await store.loadIdleState();
  ok(v.seenHints.includes("evolved") && v.seenHints.includes("reborn"), "a veteran isn't congratulated on a first Evolve or Rebirth from long ago");
  ok(H.dueHint(v)?.id === "kindleHello", "but Kindle says hello first");
  const v2 = H.dismissHint(v, "kindleHello");
  stored = JSON.stringify({ ...v2, version: 2 });
  const v3 = await store.loadIdleState();
  ok(v3.seenHints.includes("kindleHello") && H.dueHint(v3)?.id !== "kindleHello", "the hello is shown once");
  const newbie = { ...dragon(), tier: 0, evolvePath: [], stats: { ...dragon().stats, evolves: 0, rebirths: 0 }, seenHints: ["firstFight"] };
  stored = JSON.stringify({ ...newbie, version: 2 });
  const n = await store.loadIdleState();
  ok(!n.seenHints.includes("evolved"), "an old save that hasn't evolved yet still gets the Evolve cheer later");
  // Rebirth: the temperament prompt and the welcome
  ok(S.createIdleState(0).seenHints.includes("kindleHello"), "new saves start with the hello seen");
  console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL crashed", e.stack); process.exit(1); });
