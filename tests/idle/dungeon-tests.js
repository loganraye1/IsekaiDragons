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
const S = loadTs("idleState"), store = loadTs("idleStorage"), Dg = loadTs("idleDungeon"), Sh = loadTs("idleShopState"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const DAY = Date.UTC(2027, 2, 1, 12);
const base = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", tier: 1, stage: 30, upgrades: { ...S.createIdleState(0).upgrades, claws: 40, tail: 6, breath: 4, scales: 30 }, stats: { ...S.createStats(0), guardiansBeaten: ["light:0", "light:1", "water:0"] }, ...over });
// Play a run to the end, picking skills with `pick` (default: the first offered) and the first door.
const play = (st, pick = (o) => o[0]) => {
  for (let i = 0; i < 200 && st.dungeon.run && !st.dungeon.run.result; i++) {
    const run = st.dungeon.run;
    if (run.offer) st = Dg.pickSkill(st, pick(run.offer, run));
    else if (Array.isArray(Dg.currentRoom(run))) st = Dg.chooseDoor(st, 0);
    else st = Dg.enterRoom(st).state;
  }
  return st;
};
(async () => {
  // The list and unlocks
  const all = Dg.allDungeons();
  ok(all.length === 30 && all[0].id === "light:0" && all[0].name === "Sunlit Meadow" && all[29].id === "dark:5" && all[29].index === 29, "30 dungeons, six a floor, Light first");
  const st = base();
  ok(Dg.dungeonUnlocked(st, "light:1") && !Dg.dungeonUnlocked(st, "light:2") && !Dg.dungeonUnlocked({ ...st, stats: { ...st.stats, guardiansBeaten: ["light:7"] } }, "light:7"), "a landmark's guardian opens its dungeon (the first six zones only)");
  // Keys
  const d0 = Dg.dungeonNow(st, DAY);
  ok(d0.keys === 3 && d0.keyDay !== null, "3 free keys a day");
  let s1 = Dg.startRun(st, "light:0", DAY, 42);
  ok(s1 && s1.dungeon.keys === 2 && s1.dungeon.run.rooms.length === IDLE_CONFIG.dungeon.rooms + 1 && s1.dungeon.run.rooms[0] === "fight" && s1.dungeon.run.rooms.at(-1) === "boss", "a run spends a key: a fight first, the boss last");
  ok(Dg.startRun(s1, "light:0", DAY, 1) === null && Dg.startRun(st, "light:2", DAY, 1) === null, "no second run, no locked dungeon");
  ok(IDLE_CONFIG.dungeon.forkRooms.every((r) => Array.isArray(s1.dungeon.run.rooms[r])), "fork rooms offer two doors");
  ok(Dg.dungeonNow({ dungeon: { ...s1.dungeon, keys: 1 } }, DAY).keys === 1 && Dg.dungeonNow({ dungeon: { ...s1.dungeon, keys: 1 } }, DAY + 86400000).keys === 3 && Dg.dungeonNow({ dungeon: { ...s1.dungeon, keys: 5 } }, DAY + 86400000).keys === 5, "next day: topped up to 3, never taken away");
  let ad = st; for (let i = 0; i < 4; i++) ad = Dg.adKey(ad, DAY) ?? ad;
  ok(ad.dungeon.keys === 5 && ad.dungeon.adKeys === 2, "2 ad keys a day, up to 5");
  const rich = Sh.earnStones(st, 100), bought = Dg.buyKey(rich, DAY);
  ok(bought.dungeon.keys === 4 && Sh.dragonstones(bought) === 70 && Dg.buyKey(st, DAY) === null, "a key for 30 Dragonstones");
  // A run: deterministic, skills apply, HP carries
  const a = play(s1), b = play(s1);
  ok(a.dungeon.run.result !== null && JSON.stringify(a.dungeon.run) === JSON.stringify(b.dungeon.run), `a run plays out the same from its seed (${a.dungeon.run.result} at room ${a.dungeon.run.room})`);
  const r0 = s1.dungeon.run;
  const dr = Dg.runDragon(st, { ...r0, skills: { claws: 2, hp: 1, breath: 1 } }), plain = Dg.runDragon(st, r0);
  ok(Math.abs(dr.claw / plain.claw - 1.7) < 1e-9 && Math.abs(dr.hp / plain.hp - 1.25) < 1e-9 && dr.breath > plain.breath, "skills: Claws +35% a level, Iron Scales +25% HP, Dragonfire");
  const fought = Dg.enterRoom(s1);
  ok(fought.battle && fought.state.dungeon.run.hp < 1 && (fought.state.dungeon.run.result === "lost" || fought.state.dungeon.run.offer.length === 3), "a fight costs HP and offers 3 skills");
  // Phoenix Ember saves a doomed run once
  const doomed = { ...s1, dungeon: { ...s1.dungeon, run: { ...r0, hp: 0.001, skills: { phoenix: 1 } } } };
  const saved = Dg.enterRoom(doomed).state.dungeon.run;
  ok(saved.result === null && saved.phoenixUsed && Math.abs(saved.hp - 0.4) < 1e-9, "Phoenix Ember: rise at 40% once");
  ok(Dg.enterRoom({ ...s1, dungeon: { ...s1.dungeon, run: { ...r0, hp: 0.001 } } }).state.dungeon.run.result === "lost", "without it, a doomed fight loses the run");
  // Winning pays: loot, first clear stones, a guaranteed relic on the floor's 3rd landmark, the blessing
  const third = base({ stats: { ...S.createStats(0), guardiansBeaten: ["light:2"] } });
  let w = Dg.startRun(third, "light:2", DAY, 7);
  w = { ...w, dungeon: { ...w.dungeon, run: { ...w.dungeon.run, room: w.dungeon.run.rooms.length - 1, skills: { claws: 3, hp: 3, lifesteal: 3 }, loot: { ...w.dungeon.run.loot, ore: 10 } } } };
  w = Dg.enterRoom(w).state;
  ok(w.dungeon.run.result === "won", "the boss falls to a strong build");
  const rw = Dg.runReward(w);
  ok(rw.firstClear && rw.stones === 15 && rw.relic === "dawnLantern" && rw.jewels === 2 && rw.ore > 10, `first clear: 15 Dragonstones, the floor's relic, jewels, ore ${rw.ore}`);
  const done = Dg.endRun(w);
  ok(done.dungeon.run === null && done.dungeon.cleared["light:2"] === 1 && done.relics.dawnLantern === 1 && Sh.dragonstones(done) === 15 && done.forge.ore === third.forge.ore + rw.ore, "ending pays it all and records the clear");
  const bd = 1 + IDLE_CONFIG.dungeon.blessingDamage, bg = 1 + IDLE_CONFIG.dungeon.blessingGold;
  ok(Math.abs(S.dungeonBlessing(done, "damage") - bd) < 1e-9 && Math.abs(S.damagePerHit({ ...done, equippedRelics: [] }) / S.damagePerHit(third) - bd) < 1e-6 && Math.abs(S.goldMultiplier({ ...done, equippedRelics: [], treasure: third.treasure }) / S.goldMultiplier(third) - bg) < 1e-6, `blessing: +${Math.round(IDLE_CONFIG.dungeon.blessingDamage * 100)}% damage and gold per dungeon cleared`);
  ok(!S.relicPool(S.createIdleState(0), 4).some((id) => IDLE_CONFIG.relics.list[id].dungeon), "dungeon relics never come from Evolve or Rebirth");
  // Leaving partway keeps what was picked up
  const left = Dg.endRun(fought.state);
  ok(left.dungeon.run === null && !left.dungeon.cleared["light:0"] && left.forge.ore >= st.forge.ore, "leaving keeps the loot so far, no clear");
  // Saves
  stored = JSON.stringify({ ...fought.state, version: 2, dungeon: { ...fought.state.dungeon, cleared: { "light:0": 2, "bad:9": 1 }, run: { ...fought.state.dungeon.run, skills: { claws: 9, nope: 1 } } } });
  const l = await store.loadIdleState();
  ok(l.dungeon.cleared["light:0"] === 2 && !("bad:9" in l.dungeon.cleared) && l.dungeon.run && l.dungeon.run.skills.claws === 3 && !("nope" in l.dungeon.run.skills), "dungeon record cleaned on load, the run kept");
  stored = JSON.stringify({ ...fought.state, version: 2, dungeon: { keys: 2, run: { id: "light:0", rooms: "x" } } });
  ok((await store.loadIdleState()).dungeon.run === null, "a broken run is dropped");
  ok(S.evolve({ ...done, stage: 999, stats: { ...done.stats, runStartSeconds: -1000 } }, () => 0.3, 0).dungeon.cleared["light:2"] === 1, "kept through Evolve");
  // Balance: clear rates with random skill picks, by dungeon (strong vs weak dragon makes no difference: monsters scale)
  const rate = (id, n = 40) => {
    let won = 0;
    const s = base({ stats: { ...S.createStats(0), guardiansBeaten: [id] } });
    for (let i = 0; i < n; i++) {
      const rnd = (() => { let x = i * 9973 + 1; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })();
      const end = play(Dg.startRun(s, id, DAY, 1000 + i), (o) => o[Math.floor(rnd() * o.length)]);
      if (end.dungeon.run.result === "won") won++;
    }
    return won / n;
  };
  // The curve's shape, at a fixed reference strength for this test dragon (the
  // real difficulty, for a geared player, is tuned with the timeline sim).
  const real = IDLE_CONFIG.dungeon.strength.base;
  IDLE_CONFIG.dungeon.strength.base = 0.37;
  const rates = ["light:0", "earth:0", "dark:5"].map((id) => rate(id));
  IDLE_CONFIG.dungeon.strength.base = real;
  console.log("clear rates (random picks):", rates.map((r) => (r * 100).toFixed(0) + "%").join(" "));
  ok(rates[0] >= 0.55 && rates[0] <= 0.9 && rates[1] >= 0.4 && rates[2] >= 0.08 && rates[2] <= 0.35, "random picks: the first dungeon mostly cleared, the last rarely");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
