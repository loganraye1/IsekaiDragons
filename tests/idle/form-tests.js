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
{ const c = loadTs("idleConfig").IDLE_CONFIG; c.rebirth.minGold = 0; c.offline.rateMultiplier = 0.5; c.offline.maxMs = 8 * 3600000; c.evolve.thresholds = [9000, 27000, 81000, 243000]; } // mechanics tests: the pre-timeline numbers
loadTs("idleConfig").IDLE_CONFIG.evolve.minRunSeconds = 0; // these tests evolve straight away
const S = loadTs("idleState"), F = loadTs("idleForms"), store = loadTs("idleStorage"), { MAX_TIER } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const ready = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", goldEarnedThisRun: 1e15, stage: 999, ...over });
(async () => {
  // Options and names
  const o0 = F.formOptions("fire", []);
  ok(o0.length === 3 && o0.map((o) => o.name).join() === "Flame Drake,Smoke Drake,Magma Drake", "3 Drake branches: " + o0.map((o) => o.name).join(", "));
  const o1 = F.formOptions("fire", [0]);
  ok(o1.map((o) => o.name).join() === "Inferno Young Dragon,Volcanic Young Dragon" && o1[0].stat === "breath" && o1[1].stat === "element", "Flame Young: deepen Breath / broaden signature power");
  ok(F.formName("fire", [0, 0, 0]) === "Inferno Sovereign Dragon" && F.formName("fire", [0, 0, 1]) === "Inferno Avatar Dragon", "Dragon names: Mastery Sovereign, Forbidden Avatar");
  ok(F.formName("fire", [0, 0, 0, 0]) === "Ancient Inferno Sovereign" && F.formName("fire", [0, 0, 0, 1]) === "Elder Inferno Sovereign" && F.formName("fire", [0, 0, 1, 0]) === "Doom Inferno Avatar" && F.formName("fire", [0, 0, 1, 1]) === "Primordial Inferno Avatar", "Ancient names: Ancient/Elder/Doom/Primordial");
  ok(F.formName("dark", [1, 0]) === "Bloodfang Young Dragon", "no 'Ravager Ravager' (Bloodfang)");
  ok(F.formOptions("fire", [0, 0, 0, 0]).length === 0, "no choice past Ancient");
  // Every element/path name unique
  const names = new Set(); let count = 0;
  for (const el of ["fire", "water", "earth", "light", "dark"]) {
    const walk = (p) => { if (p.length) { names.add(el + F.formName(el, p)); count++; } F.formOptions(el, p).forEach((o) => walk([...p, o.index])); };
    walk([]);
  }
  ok(count === 5 * F.FORMS_PER_ELEMENT && names.size === count, `${count} forms, all names unique per element`);
  // Default path keeps the old raider/elemental look
  const dp = F.defaultPath("water", 4); const look = F.formLook("water", dp);
  ok(dp.length === 4 && look.dragonClass === "raider" && look.path === "elemental", "default path = raider, elemental");
  // Evolve with a choice
  const e1 = S.evolve(ready(), () => 0.3, 2);
  ok(e1.tier === 1 && JSON.stringify(e1.evolvePath) === "[2]" && e1.stats.formsSeen.includes("fire:2"), "Evolve with choice 2 -> Magma Drake, recorded");
  ok(S.evolve(ready(), () => 0.3, 5) === ready().constructor ? false : S.evolve(ready(), () => 0.3, 5).tier === 0, "invalid choice: no Evolve");
  ok(S.evolve(ready(), () => 0.3).evolvePath[0] === 0, "no choice given: default branch (fire raider = Flame)");
  // Bonus applies: Flame (damage) raises damage; Smoke (speed) raises attack speed
  const base = ready({ tier: 1, evolvePath: [], upgrades: { ...S.createIdleState(0).upgrades, claws: 5, breath: 3 } });
  ok(S.breathDamage({ ...base, evolvePath: [0] }) > S.breathDamage(base) && S.clawDamage({ ...base, evolvePath: [0] }) === S.clawDamage(base), "Flame Drake adds Breath damage only");
  ok(S.clawDamage({ ...base, evolvePath: [1] }) > S.clawDamage(base) && S.tailDamage({ ...base, evolvePath: [2], upgrades: { ...base.upgrades, tail: 2 } }) > S.tailDamage({ ...base, upgrades: { ...base.upgrades, tail: 2 } }), "Smoke Drake adds Claw, Magma Drake adds Tail");
  ok(Math.abs(F.formStatBonus("fire", [0, 0, 0, 0], "breath") - F.FORM_UNIT.breath * (1 + 1 + 1.5 + 2)) < 1e-9, "full deepen Flame path = 5.5 Breath units");
  // Rebirth resets the path, keeps the record
  const rb = S.rebirth(ready({ tier: MAX_TIER, stage: 999, evolvePath: [0, 0, 0, 0], stats: { ...S.createStats(0), formsSeen: ["fire:0-0-0-0"] } }), () => 0.3);
  ok(rb.evolvePath.length === 0 && rb.stats.formsSeen.includes("fire:0-0-0-0"), "Rebirth: path cleared, record kept");
  // Old save at tier 3 without a path gets the default; bad path replaced
  stored = JSON.stringify({ ...ready(), version: 2, tier: 3, evolvePath: undefined });
  const l = await store.loadIdleState();
  ok(JSON.stringify(l.evolvePath) === JSON.stringify(F.defaultPath("fire", 3)) && l.stats.formsSeen.includes(F.formId("fire", l.evolvePath)), "old save: default path for its tier, recorded");
  stored = JSON.stringify({ ...ready(), version: 2, tier: 2, evolvePath: [1, 1] });
  ok(JSON.stringify((await store.loadIdleState()).evolvePath) === "[1,1]", "valid saved path kept");
  stored = JSON.stringify({ ...ready(), version: 2, tier: 2, evolvePath: [7, 0] });
  ok(JSON.stringify((await store.loadIdleState()).evolvePath) === JSON.stringify(F.defaultPath("fire", 2)), "invalid saved path replaced by default");
  // Exactness unaffected
  const f = ready({ tier: 2, evolvePath: [0, 1], goldEarnedThisRun: 0, gold: 0 });
  let st = f; for (let i = 0; i < 400; i++) st = S.advance(st, 0.5).state;
  const j = S.advance(f, 200).state;
  ok(st.stage === j.stage && Math.abs(st.gold - j.gold) < 1e-6 * Math.max(1, j.gold), "stepped == jump with a form");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
