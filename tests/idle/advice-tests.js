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
// What to buy next and what each currency is for (idleAdvice).
const S = loadTs("idleState"), Ad = loadTs("idleAdvice"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const base = S.createIdleState(0);
const fight = (over = {}) => ({ ...base, phase: "fight", element: "fire", temperament: "striker", ...over });
const withLv = (s, id, n) => ({ ...s, upgrades: { ...s.upgrades, [id]: s.upgrades[id] + n } });
const cost1 = (s, id) => S.bulkCost(id, s.upgrades[id], 1, S.costDiscount(s), S.upgradeScale(s, id));

// The wall: the first stage it can't survive, by the fight's own check.
const mid = fight({ tier: 1, evolvePath: [0], stage: 30, upgrades: { ...base.upgrades, claws: 60, tail: 5, scales: 30 } });
const wall = Ad.wallStage(mid);
ok(wall !== null && wall > 30, `a wall ahead of stage 30 (stage ${wall})`);
ok(wall && !S.survivesStage(mid, wall) && S.survivesStage(mid, wall - 1), "it's the first stage lost: the one before is survived");
const stuck = fight({ tier: 1, evolvePath: [0], stage: 118, upgrades: { ...base.upgrades, claws: 60, tail: 5, scales: 30 } });
ok(Ad.wallStage(stuck) === 118, "a dragon that can't survive its own stage: the wall is right there");

// The best buy: one of the fighting upgrades, never Plunder.
const b = Ad.bestBuy(mid);
ok(!!b && ["claws", "ferocity", "tail", "breath", "scales"].includes(b.id) && b.wall === wall, `a best buy at stage 30: ${b && b.id} toward stage ${b && b.wall}`);
ok(Ad.bestBuy({ ...mid, phase: "egg" }) === null, "nothing to buy at the egg");
// It does the most for the wall per gold: no other upgrade's next level beats it.
const margin = (s, st) => S.dragonMaxHp(s) / S.waveHurtAt(s, st);
const score = (s, id) => Math.log(margin(withLv(s, id, 1), wall) / margin(s, wall)) / cost1(s, id);
ok(b && ["claws", "ferocity", "tail", "breath", "scales"].every((id) => score(mid, id) <= score(mid, b.id) + 1e-15), "no other upgrade does more toward the wall for the gold");
// Lopsided builds get pointed at what's missing.
const glass = fight({ tier: 1, evolvePath: [0], stage: 40, upgrades: { ...base.upgrades, claws: 150, ferocity: 60, tail: 40, scales: 0 } });
ok(Ad.bestBuy(glass)?.id === "scales", `all damage, no HP: Scales (${Ad.bestBuy(glass)?.id})`);
const tank = fight({ tier: 1, evolvePath: [0], stage: 40, upgrades: { ...base.upgrades, claws: 5, scales: 150 } });
ok(Ad.bestBuy(tank)?.id !== "scales", `all HP, no damage: something that hits (${Ad.bestBuy(tank)?.id})`);

// Following the tag is a fair way to play: 10 minutes from the hatch, buying the
// best buy whenever affordable, gets at least as far as always buying the cheapest.
const play = (pick) => { let s = fight(); for (let sec = 0; sec < 600; sec++) { s = S.advance(s, 1).state; for (let k = 0; k < 20; k++) { const id = pick(s); if (!id) break; s = S.buyUpgrade(s, id, 1); } } return s; };
const follow = play((s) => { const x = Ad.bestBuy(s); return x && s.gold >= cost1(s, x.id) ? x.id : null; });
const cheap = play((s) => { let p = null; for (const id of IDLE_CONFIG.upgradeOrder) if (s.gold >= cost1(s, id) && (!p || cost1(s, id) < cost1(s, p))) p = id; return p; });
ok(follow.stage >= cheap.stage && (follow.stats.defeats ?? 0) === 0, `10 minutes following the tag: stage ${follow.stage} (cheapest-first: ${cheap.stage}), never knocked back`);

// The currency guide: a new game shows just gold and soulfire.
const fresh = fight();
const ids = (s) => Ad.currencyGuide(s).map((c) => c.id).join(",");
ok(ids(fresh) === "gold,soulfire", `a new game: ${ids(fresh)}`);
ok(Ad.currencyGuide(fresh).every((c) => c.name && c.does && c.from && c.keeps), "each entry says what it does, where it comes from and whether it's kept");
const g = Ad.currencyGuide({ ...fresh, gold: 1234 })[0];
ok(g.id === "gold" && g.have === 1234, "the guide shows how much you have");
// Opening up as the game does.
const withEssence = { ...fresh, spiritEssence: 3 };
ok(ids(withEssence).includes("essence"), "spirit essence once any is held");
const evolved = fight({ tier: 1, evolvePath: [0], stats: { ...base.stats, evolves: 1 } });
ok(["ore", "shards", "dragonstones"].every((x) => ids(evolved).includes(x)), `after the first Evolve: Ore, Shards and Dragonstones (${ids(evolved)})`);
ok(!ids(evolved).includes("starscale") && !ids(evolved).includes("jewels"), "no Starscale or Jewels before they're met");
const deep = { ...evolved, depth: 1, starscale: 4, treasure: { jewels: { ruby: 2 }, gold: 0 } };
ok(ids(deep).includes("starscale") && ids(deep).includes("jewels"), "Starscale after a Rebirth, Jewels once one drops");
const sf = Ad.currencyGuide({ ...fresh, soulfire: 3 }).find((c) => c.id === "soulfire");
ok(/×8 now/.test(sf.does), `soulfire shows its multiplier now (${sf.does})`);

console.log(fails ? `${fails} FAILED` : "ALL PASS");
process.exit(fails ? 1 : 0);
