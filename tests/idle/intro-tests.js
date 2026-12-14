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
const S = loadTs("idleState"), R = loadTs("idleRoster"), St = loadTs("idleStorage"), { IDLE_CONFIG } = loadTs("idleConfig"), Z = loadTs("idleZones");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const fight = (o = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", temperament: "striker", ...o });
// Roster
ok(R.rosterEnemyFor("earth", 12, 20, 1).key === "granite-brute" && R.rosterEnemyFor("earth", 12, 20, 1).stageEnd, "earth stage boss is the Granite Brute");
ok(R.rosterEnemyFor("water", 3, 2, 0).key === "cute-water-critter" && R.rosterEnemyFor("water", 3, 20, 0).key === "cute-water-boss", "Floor 1 critters and their boss");
{
  const early = new Set(), later = new Set();
  for (let st = 1; st < R.CUTE_MIX_STAGE; st++) for (let k = 0; k < 19; k++) early.add(R.rosterEnemyFor("fire", st, k, 0, false).key);
  for (let k = 0; k < 19; k++) later.add(R.rosterEnemyFor("fire", 6, k, 0, false).key);
  ok(early.size === 1 && early.has("cute-fire-critter"), "Floor 1's first stages are slimes only");
  ok(later.has("cute-fire-critter") && later.has("cute-fire-ember-bat") && later.has("cute-fire-coal-mouse") && later.size === 3, "then the slime, Ember Bat and Coal Mouse take turns");
  ok(R.rosterEnemyFor("fire", 6, 19, 0, true).key === "cute-fire-boss", "the stage-end is still the big slime");
  ok(R.floorRosterKeys("dark", true).map((e) => e.key).join() === "cute-dark-critter,cute-dark-shadow-kit,cute-dark-gloom-cap,cute-dark-boss", "the codex lists all three critters and the boss");
  ok(R.introLine({ key: "cute-water-puddle-crab", name: "Puddle Crab", stageEnd: false, cute: true }).length > 10, "new critters have their own intro line");
}
const gStage = Z.zoneStages(0, 2).guardian;
const g = R.rosterEnemyFor("fire", gStage, 20, 2);
ok(g.guardian && g.name.startsWith("Guardian ") && g.key === "cinder-ogre", `zone 1 fire guardian: ${g.name}`);
let allNamed = true; for (const f of IDLE_CONFIG.floors) for (const cute of [true, false]) for (const e of R.floorRosterKeys(f, cute)) if (!e.name || e.name === e.key || !R.introLine(e)) allNamed = false;
ok(allNamed, "every enemy has a name and an intro line");
let pick = true; for (let st = 1; st < 200; st++) for (let k = 0; k < 10; k++) { const e = R.rosterEnemyFor("dark", st, k, 3); if (!R.floorRosterKeys("dark", false).some((x) => x.key === e.key) && !e.guardian) pick = false; }
ok(pick, "every enemy picked is on its floor's roster (or a guardian)");
// Due intros
const s0 = fight({ tier: 2, stage: 112 });
const front = R.rosterEnemyFor("fire", 112, 0, 2, false);
const d0 = R.dueIntro(s0, front, null);
ok(d0 && d0.id === front.key && d0.kind === "enemy", "a new enemy is due its intro");
const s1 = R.meetEnemy(s0, d0.id);
ok(R.dueIntro(s1, front, null) === null && R.meetEnemy(s1, d0.id) === s1, "met once, then never again");
ok(R.dueIntro(s0, { ...front, stageEnd: true }, null).kind === "boss", "a stage boss gets the big card");
const el = R.dueIntro(s1, front, "armored");
ok(el && el.kind === "elite" && el.id === "elite:armored" && el.trait === "armored", "a new elite trait comes first");
ok(R.dueIntro(R.meetEnemy(s1, "elite:armored"), front, "armored") === null, "...then the enemy (already met) needs none");
const gi = R.dueIntro(s1, { ...front, guardian: true, stageEnd: true }, null);
ok(gi && gi.kind === "guardian" && gi.id === "guardian:" + front.key, "a Zone Guardian gets its own intro even if the enemy is met");
ok(R.dueIntro({ ...s0, phase: "egg" }, front, null) === null, "no intros in the egg");
// Saves
const old = JSON.parse(JSON.stringify(fight({ tier: 1, stage: 50, stats: { ...S.createStats(0), floorsSeen: ["cute-fire", "earth"], elitesSeen: ["swarm"], guardiansBeaten: ["earth:0"] } })));
delete old.stats.enemiesMet;
const loaded = St.parseSave(old);
const met = loaded.stats.enemiesMet;
ok(met.includes("granite-brute") && met.includes("cute-fire-critter") && met.includes("cute-fire-boss") && met.includes("elite:swarm") && met.includes("guardian:mossback-troll"), "old save: everything it has fought counts as met");
ok(!met.includes("magma-colossus") && !met.includes("elite:armored"), "old save: new floors and traits still get intros");
ok(St.parseSave(JSON.parse(JSON.stringify(fight()))).stats.enemiesMet.length === 0, "new game: nothing met");
const kept = St.parseSave(JSON.parse(JSON.stringify(fight({ stats: { ...S.createStats(0), floorsSeen: ["earth"], enemiesMet: ["quartz-stag", 5] } }))));
ok(kept.stats.enemiesMet.length === 1 && kept.stats.enemiesMet[0] === "quartz-stag", "a save with intros keeps its list (junk dropped), no re-seeding");
// Deeper lives: the same kinds as variants (Rift-touched, Hollow, Elder), same key (no new intro)
ok(R.variantAt(0) === null && R.variantAt(1) === "rift" && R.variantAt(2) === "rift" && R.variantAt(3) === "hollow" && R.variantAt(7) === "hollow" && R.variantAt(8) === "elder" && R.variantAt(30) === "elder", "variants by depth follow the story");
const base0 = R.rosterEnemyFor("fire", 40, 3, 2, false, 0), deep = R.rosterEnemyFor("fire", 40, 3, 2, false, 4);
ok(!base0.variant && deep.variant === "hollow" && deep.key === base0.key && deep.name === "Hollow " + base0.name, `a Hollow ${base0.name} at depth 4, same kind`);
const vg = R.rosterEnemyFor("fire", Z.zoneLength(2), 99, 2, true, 1);
ok(vg.guardian && vg.name.startsWith("Guardian ") && vg.variant === "rift", `guardians keep their title first (${vg.name})`);
ok(["light","water","earth","fire","dark"].every((fl) => new Set(R.FLOOR_GUARDIANS[fl]).size === 6), "each floor has 6 different Zone Guardians");
const zl2 = Z.zoneLength(2), last = R.rosterEnemyFor("dark", zl2 * 6, 20, 2, true), lastV = R.rosterEnemyFor("dark", zl2 * 6, 20, 2, true, 8);
ok(last.name === "The Hollow King" && lastV.name === "The Elder Hollow King" && R.rosterEnemyFor("light", zl2, 20, 2, true).name === "Guardian Meadowhorn Ram", `landmark guardians in order, "The" names stand alone (${last.name}, ${lastV.name})`);
ok(R.rosterEnemyFor("fire", 40, 0, 2, false, 1).name !== undefined && ["fire","dark","earth","water","light"].every((fl) => [1, 3, 8].every((d) => { for (let k = 0; k < 21; k += 1) { const n = R.rosterEnemyFor(fl, 40 + k, k, 2, k === 20, d).name.toLowerCase().split(" "); if (new Set(n).size !== n.length || n.filter((w) => w.startsWith("rift")).length > 1) return false; } return true; })), "no doubled words (no Hollow Hollow Shade)");
ok(!R.rosterEnemyFor("fire", 5, 3, 0, false, 9).variant, "the Hatchling floor's critters stay cute");
console.log(fails ? `${fails} FAILED` : "ALL PASS");
