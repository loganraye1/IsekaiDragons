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
const S = loadTs("idleState"), store = loadTs("idleStorage"), D = loadTs("idleDaily"), B = loadTs("idleBounties"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
(async () => {
  const st = { ...S.createIdleState(0), phase: "fight", element: "fire", tier: 2, upgrades: { ...S.createIdleState(0).upgrades, claws: 20 } };
  ok(D.dayKey(new Date(2026, 11, 9, 23, 59).getTime()) === "2026-12-09" && D.dayKey(new Date(2026, 0, 3, 0, 1).getTime()) === "2026-01-03", "local day keys");
  ok(D.dailyReady(st, "2026-12-09") && !D.dailyReady({ ...st, phase: "egg" }, "2026-12-09"), "ready while fighting, not as an egg");
  const rate = B.idleGoldRate(st);
  const a = D.claimDaily(st, "2026-12-09");
  ok(near(a.gold - st.gold, rate * 600) && a.daily.claimed === 1 && a.daily.lastDay === "2026-12-09", "day 1: 10 minutes of gold");
  ok(D.claimDaily(a, "2026-12-09") === a, "once a day");
  // Day 2: recharge. With no ability cooling it pays 10 min gold instead.
  const b = D.claimDaily(a, "2026-12-10");
  ok(near(b.gold - a.gold, B.idleGoldRate(a) * 600) && b.daily.claimed === 2, "recharge with nothing cooling: gold instead");
  // With a cooling ability, recharge it
  const now = a.stats.fightSeconds;
  const cool = { ...a, abilities: { frenzy: { activeUntil: now - 1, readyAt: now + 500 }, inferno: { activeUntil: now + 10, readyAt: now + 300 } } };
  const c = D.claimDaily(cool, "2026-12-10");
  ok(c.abilities.frenzy.readyAt === now && c.abilities.inferno.readyAt === now + 300 && c.gold === cool.gold, "recharge: cooling ability ready, running one untouched");
  // Missing days just pauses: day 3 next
  const d = D.claimDaily(b, "2027-01-20");
  ok(d.daily.claimed === 3 && near(d.gold - b.gold, B.idleGoldRate(b) * 1200), "missed days: calendar continues at day 3");
  // Day 7: starscale; then it wraps
  let s = { ...st, daily: { claimed: 6, lastDay: "2026-12-01" } };
  const s7 = D.claimDaily(s, "2026-12-02");
  ok(s7.starscale === st.starscale + 2 && s7.stats.starscaleEarned === st.stats.starscaleEarned + 2 && D.dailyIndex(s7) === 0, "day 7: 2 starscale, then back to day 1");
  ok(s7.stats.dailiesClaimed === 1, "dailies counted");
  // Gold bounty progress ignores gift gold
  const gb = { ...st, bounties: [{ kind: "gold", target: 1000, base: st.stats.goldEarned }] };
  const gb2 = D.claimDaily(gb, "2026-12-09");
  ok(B.bountyProgress(gb2, gb2.bounties[0]) === 0, "gift gold doesn't count toward a gold bounty");
  // Kept through Evolve and Rebirth; saves
  const ev = S.evolve({ ...a, tier: 2, evolvePath: [0, 0], goldEarnedThisRun: 1e40, stage: 999, stats: { ...a.stats, runStartSeconds: -1000 } }, () => 0.5, 0);
  ok(ev.daily.claimed === 1, "kept through Evolve");
  stored = JSON.stringify({ ...a, version: 2 });
  const l = await store.loadIdleState();
  ok(l.daily.claimed === 1 && l.daily.lastDay === "2026-12-09", "saved and loaded");
  stored = JSON.stringify({ ...a, version: 2, daily: { claimed: -3, lastDay: "garbage" } });
  const l2 = await store.loadIdleState();
  ok(l2.daily.claimed === 0 && l2.daily.lastDay === null, "bad daily data cleaned");
  stored = JSON.stringify({ ...a, version: 2, daily: undefined });
  ok((await store.loadIdleState()).daily.claimed === 0, "old save: fresh calendar");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
