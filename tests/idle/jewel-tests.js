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
const S = loadTs("idleState"), T = loadTs("idleTreasure"), St = loadTs("idleStorage"), { IDLE_CONFIG } = loadTs("idleConfig"), Z = loadTs("idleZones");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const J = IDLE_CONFIG.jewels;
const tierOn = (floor) => [0, 1, 2, 3, 4].find((t) => S.currentFloor(t, 0) === floor);
const fight = (o = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", temperament: "striker", ...o });
// Floors and the curve
ok(T.floorJewel("fire") === "ruby" && T.floorJewel("light") === "topaz" && T.floorJewel("water") === "sapphire" && T.floorJewel("earth") === "emerald" && T.floorJewel("dark") === "amethyst", "each floor drops its own gem");
ok(T.jewelEffect("ruby", 0) === 0 && Math.abs(T.jewelEffect("ruby", J.list.ruby.half) - J.list.ruby.max / 2) < 1e-12, "the bonus is half its max at `half` jewels");
let mono = true; for (let n = 1; n < 5000; n += 7) if (!(T.jewelEffect("diamond", n + 1) > T.jewelEffect("diamond", n) && T.jewelEffect("diamond", n) < J.list.diamond.max)) mono = false;
ok(mono, "each jewel adds a little less, never past the max");
const base = fight();
const rich = fight({ treasure: { jewels: { ruby: 300, topaz: 300, emerald: 300 }, gold: 0 } });
ok(Math.abs(S.statBonus(rich, "damage") - S.statBonus(base, "damage") - 0.5) < 1e-9, "300 rubies: +50% damage in statBonus");
ok(S.goldMultiplier(rich) > S.goldMultiplier(base) * 1.49 && S.dragonMaxHp(rich) > S.dragonMaxHp(base), "topaz raises gold, emerald raises HP");
// Drops
const fireTier = tierOn("fire");
const total = (s) => S.stageKills(s.stage, s.depth, s.tier);
const atEnd = (o) => { const s = fight({ tier: fireTier, ...o }); return { ...s, killsInStage: total(s) - 1, waveDamage: new Array(S.currentWave({ ...s, killsInStage: total(s) - 1 }).size).fill(0) }; };
const plain = 3; // not an elite or guardian stage
ok(S.eliteTrait(plain, 0) === null && !Z.isGuardianStage(plain), "stage 3 is ordinary");
const b = S.onKill(atEnd({ stage: plain }));
ok(T.jewelCount(b.treasure, "ruby") === 1 && T.totalJewels(b.treasure) === 1, "a stage boss on a fire floor drops one ruby");
const mid = S.onKill(fight({ tier: fireTier, stage: plain }));
ok(T.totalJewels(mid.treasure) === 0 && mid.treasure.gold > 0 && Math.abs(mid.treasure.gold - mid.goldEarnedThisRun) < 1e-6, "an ordinary kill: no jewel, its gold goes on the heap");
ok(T.totalJewels(S.onKill(atEnd({ stage: plain, retreated: true })).treasure) === 0, "farming after a knock-back finds no jewels");
const eliteStage = [...Array(60).keys()].find((st) => st > 0 && S.eliteTrait(st, 0, fireTier) && !Z.isGuardianStage(st, fireTier));
const eS = fight({ tier: fireTier, stage: eliteStage }), eW = S.currentWave(eS);
const e = S.onKill({ ...eS, killsInStage: eW.size - 1, waveDamage: new Array(eW.size).fill(0) });
ok(T.jewelCount(e.treasure, "ruby") === J.drops.elite && T.jewelCount(S.onKill(atEnd({ stage: eliteStage })).treasure, "ruby") === 1, `elite stage ${eliteStage}: the elite crowd's gems, then the boss gem`);
const gStage = Z.zoneStages(0, fireTier).guardian;
const g1 = S.onKill(atEnd({ stage: gStage }));
ok(T.jewelCount(g1.treasure, "diamond") === J.drops.guardian + J.drops.guardianFirst && T.jewelCount(g1.treasure, "ruby") === 0, "a Zone Guardian's first clear: 3 diamonds, no ruby");
const zk = Z.zoneKey(S.currentFloor(fireTier, 0), 0);
const g2 = S.onKill(atEnd({ stage: gStage, stats: { ...S.createStats(0), guardiansBeaten: [zk] } }));
ok(T.jewelCount(g2.treasure, "diamond") === J.drops.guardian, "beaten before: 1 diamond");
// Time passing finds jewels the same way
const r = S.advance(fight({ tier: 1, stage: 1 }), 3600);
ok(T.totalJewels(r.state.treasure) > 0 && Math.abs(r.state.treasure.gold - r.state.goldEarnedThisRun) < 1e-6 * r.state.goldEarnedThisRun, `an hour of fighting: ${T.totalJewels(r.state.treasure)} jewels, the heap holds the run's gold`);
ok(Object.keys(T.jewelGain(fight().treasure, r.state.treasure)).length > 0 && Object.keys(T.jewelGain(r.state.treasure, r.state.treasure)).length === 0, "jewelGain shows only what's new");
// Evolve and Rebirth
const tr = { jewels: { ruby: 5, diamond: 2 }, gold: 1e9 };
const ev = S.evolve(fight({ tier: 1, goldEarnedThisRun: 1e40, stage: 999, treasure: tr, stats: { ...S.createStats(0), fightSeconds: 1e9 } }), () => 0.5);
ok(ev.tier === 2 && ev.treasure.gold === 1e9 && ev.treasure.jewels.ruby === 5, "Evolve keeps the whole pile");
const rbState = fight({ tier: IDLE_CONFIG.evolve ? 4 : 4, stage: S.rebirthMinStage(0), goldEarnedThisRun: 1e300, stage: 999, treasure: tr });
ok(S.canRebirth(rbState), "test state can Rebirth");
const rb = S.rebirth(rbState, () => 0.5);
ok(rb.depth === 1 && rb.treasure.gold === 0 && rb.treasure.jewels.ruby === 5 && rb.treasure.jewels.diamond === 2, "Rebirth keeps the jewels, starts the gold over");
// Pile
ok(T.pileTier(0) === 0 && T.pileTier(999) === 0 && T.pileTier(1000) === 1 && T.pileTier(1e40) === J.pileTiers.length - 1, "pile tiers by gold");
ok(T.pileFill(0) === 0 && T.pileFill(1e6) > T.pileFill(1e3) && T.pileFill(1e50) === 1, "pile fill grows by orders of magnitude, capped");
// Saves
const old = JSON.parse(JSON.stringify(fight({ tier: 1, stage: 50, goldEarnedThisRun: 12345, stats: { ...S.createStats(0), floorsSeen: ["earth"], guardiansBeaten: ["earth:0", "earth:1"] } })));
delete old.treasure;
const lo = St.parseSave(old);
ok(lo.treasure.gold === 12345 && lo.treasure.jewels.diamond === 6 && T.totalJewels(lo.treasure) === 6, "old save: the run's gold on the heap, 3 diamonds per beaten guardian");
const junk = St.parseSave(JSON.parse(JSON.stringify(fight({ treasure: { jewels: { ruby: 4, topaz: -2, emerald: 1.5, pebble: 9 }, gold: "lots" } }))));
ok(junk.treasure.jewels.ruby === 4 && T.totalJewels(junk.treasure) === 4 && junk.treasure.gold === 0, "a damaged treasure keeps only whole jewels and drops bad gold");
const round = St.parseSave(JSON.parse(JSON.stringify(fight({ treasure: tr }))));
ok(round.treasure.jewels.ruby === 5 && round.treasure.gold === 1e9, "a saved pile loads back as it was");
ok(St.parseSave(JSON.parse(JSON.stringify(fight()))).treasure.gold === 0, "new game: empty pile");
console.log(fails ? `${fails} FAILED` : "ALL PASS");
