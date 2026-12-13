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
// The Dragonstones shop (idleShop): earning, spending, daily limits, store products, saves.
const S = loadTs("idleState"), Sh = loadTs("idleShop"), D = loadTs("idleDaily"), A = loadTs("idleAchievements"), store = loadTs("idleStorage"), { IDLE_CONFIG } = loadTs("idleConfig");
const C = IDLE_CONFIG.shop;
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
const drake = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", tier: 1, evolvePath: [0], stage: 40, upgrades: up({ claws: 40, tail: 10, breath: 5 }), ...over });
const rich = (n, over = {}) => drake({ shop: { ...Sh.createShop(), stones: n }, ...over });
const DAY = "2027-03-01";

(async () => {
  // Earning
  ok(Sh.dragonstones(S.createIdleState(0)) === 0, "a new save has no Dragonstones");
  const d1 = D.claimDaily(drake(), DAY);
  ok(Sh.dragonstones(d1) === C.earn.daily && Sh.shopOf(d1).earned === C.earn.daily, "the daily gift pays 5");
  const d7 = D.claimDaily(drake({ daily: { claimed: 6, lastDay: "2027-02-28" } }), DAY);
  ok(Sh.dragonstones(d7) === C.earn.dailyWeekEnd, "day 7 of the gift calendar pays 25");
  const ach = A.claimAchievements(drake({ stats: { ...S.createStats(0), kills: 5000 } }));
  ok(ach.earned.length > 0 && Sh.dragonstones(ach.state) === ach.earned.length * C.earn.achievement, `each achievement pays 10 (${ach.earned.length} earned)`);
  const ev = S.evolve(rich(7, { tier: 0, evolvePath: [], goldEarnedThisRun: 1e40, stage: 999, stage: 200, stats: { ...S.createStats(0), fightSeconds: 1e9 } }), () => 0.5);
  ok(ev.tier === 1 && Sh.dragonstones(ev) === 7 + C.earn.evolve, "an Evolve pays 50 and keeps the Dragonstones");

  // Spending
  const poor = rich(10);
  ok(!Sh.canBuyItem(poor, "ore", DAY) && Sh.buyItem(poor, "ore", DAY) === poor, "can't buy without enough Dragonstones");
  const o1 = Sh.buyItem(rich(1000), "ore", DAY);
  ok(o1.forge.ore === drake().forge.ore + C.items.ore.amount && Sh.dragonstones(o1) === 1000 - C.items.ore.cost, "an Ore crate: 30 Ore for 60");
  let o = rich(10000); for (let i = 0; i < 9; i++) o = Sh.buyItem(o, "ore", DAY);
  ok(Sh.shopOf(o).bought.ore === C.items.ore.limit && Sh.leftToday(o, "ore", DAY) === 0, "Ore crates stop at 5 a day");
  ok(Sh.leftToday(o, "ore", "2027-03-02") === C.items.ore.limit && Sh.canBuyItem(o, "ore", "2027-03-02"), "the limit resets the next day");
  const w0 = rich(100);
  const w1 = Sh.buyItem(w0, "timeWarp", DAY);
  const warp = Sh.timeWarpGold(w0);
  ok(warp > 0 && Math.abs(w1.gold - (w0.gold + warp)) < 1e-6 * warp && w1.goldEarnedThisRun > w0.goldEarnedThisRun && Sh.dragonstones(w1) === 60, "a time warp pays 2 hours of gold for 40 and counts toward Evolve");
  let w = rich(10000); for (let i = 0; i < 20; i++) w = Sh.buyItem(w, "timeWarp", DAY);
  ok(Sh.shopOf(w).bought.timeWarp === 20, "time warps have no daily limit");
  const cooling = rich(100, { abilities: { frenzy: { activeUntil: 0, readyAt: 500 } }, stats: { ...S.createStats(0), fightSeconds: 100 } });
  ok(!Sh.canBuyItem(rich(100), "recharge", DAY) && Sh.buyItem(cooling, "recharge", DAY).abilities.frenzy.readyAt === 100, "a recharge only sells when an ability is cooling, and readies it");
  ok(Sh.shopAuras().every((id) => !C.auras[id].starterOnly) && !Sh.shopAuras().includes("emberCrown"), "the starter pack's aura isn't for sale");
  const au = Sh.buyAura(rich(500), "moonsilver");
  ok(Sh.ownsAura(au, "moonsilver") && au.cosmetics.aura === "moonsilver" && Sh.dragonstones(au) === 200 && Sh.buyAura(au, "moonsilver") === au, "an aura is bought once, and worn");

  // Store products
  const g1 = Sh.grantProduct(drake(), "stones_500", "tx1");
  ok(Sh.dragonstones(g1) === 500 && Sh.shopOf(g1).earned === 0, "a pouch grants 500 (bought, not earned)");
  ok(Sh.grantProduct(g1, "stones_500", "tx1") === g1 && Sh.dragonstones(Sh.grantProduct(g1, "stones_500", "tx2")) === 1000, "each transaction grants once; a new purchase grants again");
  const st = Sh.grantProduct(drake(), "starter_pack", "tx3");
  ok(Sh.dragonstones(st) === 500 && Sh.ownsProduct(st, "starter_pack") && Sh.ownsAura(st, "emberCrown") && Sh.goldBoostLeft(st) === 3 * 24 * 3600, "the starter pack: 500, 3 days of double gold, the Ember Crown");
  ok(Sh.dragonstones(Sh.grantProduct(st, "starter_pack", "tx4")) === 500, "a one-time product never grants twice (a restore)");
  const gh = Sh.grantProduct(drake(), "golden_hoard", "tx5");
  ok(Math.abs(S.goldMultiplier(gh) / S.goldMultiplier(drake()) - 2) < 1e-9, "Golden Hoard doubles gold");
  ok(Math.abs(S.goldMultiplier(Sh.adGoldBoost(gh)) / S.goldMultiplier(drake()) - 4) < 1e-9, "a double-gold boost stacks on it");
  const later = { ...st, stats: { ...st.stats, fightSeconds: st.stats.fightSeconds + 3 * 24 * 3600 + 1 } };
  ok(Sh.goldBoostLeft(later) === 0 && S.goldMultiplier(later) === S.goldMultiplier({ ...later, shop: Sh.createShop() }), "the boost runs out");
  ok(Sh.grantProduct(drake(), "bogus", "tx6") === drake() || Sh.dragonstones(Sh.grantProduct(drake(), "bogus", "tx6")) === 0, "unknown products grant nothing");

  // Catch-up and Restore
  const NOW = Date.parse("2027-03-02T12:00:00Z"), H = 3600e3;
  const txs = [{ productId: "golden_hoard", transactionId: "a", date: NOW - 90 * 24 * H }, { productId: "stones_500", transactionId: "b", date: NOW - 2 * H }, { productId: "stones_80", transactionId: "c", date: NOW - 72 * H }];
  const cu = Sh.catchUpPurchases(drake(), txs, NOW);
  ok(Sh.ownsProduct(cu, "golden_hoard") && Sh.dragonstones(cu) === 500, "catch-up: one-time products always, packs only from the last day");
  ok(Sh.catchUpPurchases(cu, txs, NOW) === cu || Sh.dragonstones(Sh.catchUpPurchases(cu, txs, NOW)) === 500, "catch-up twice grants nothing new");
  const rs = Sh.catchUpPurchases(drake(), txs, NOW, true);
  ok(Sh.ownsProduct(rs, "golden_hoard") && Sh.dragonstones(rs) === 0, "Restore brings back one-time products, never packs");
  const ad = Sh.buyItem(drake(), "adBoost", DAY);
  ok(Sh.goldBoostLeft(ad) === C.adGoldBoostSeconds && Sh.dragonstones(ad) === 0, "the ad bonus is free: 30 minutes of double gold");
  let ads = drake(); for (let i = 0; i < 10; i++) ads = Sh.buyItem(ads, "adBoost", DAY);
  ok(Sh.shopOf(ads).bought.adBoost === C.items.adBoost.limit, "ad bonuses stop at 6 a day");

  // Free bonuses for a rewarded ad: a Forge roll a day, doubled offline gold
  const G = loadTs("idleGear");
  const ff = Sh.buyItem(drake(), "freeForge", DAY);
  ok(ff.forge.ore === drake().forge.ore + G.forgeCost() && Sh.dragonstones(ff) === 0, "the free Forge roll gives one strike's Ore");
  ok(Sh.buyItem(ff, "freeForge", DAY) === ff, "one free Forge roll a day");
  ok(Sh.leftToday(Sh.buyItem(ff, "freeForge", "2027-03-02"), "freeForge", "2027-03-02") === 0 && Sh.leftToday(ff, "freeForge", "2027-03-02") === 1, "the free roll comes back the next day");
  const hatchling = drake({ tier: 0, evolvePath: [], stats: { ...S.createStats(0), evolves: 0 } });
  ok(Sh.buyItem(hatchling, "freeForge", DAY) === hatchling, "no free Forge roll before the Forge opens");
  const g0 = drake({ gold: 100 });
  const od = Sh.doubleOfflineGold(g0, 5000, DAY);
  ok(od.gold === 5100 && od.stats.goldEarned === g0.stats.goldEarned + 5000, "doubling offline gold adds the same gold again");
  ok(Sh.buyItem(g0, "offlineDouble", DAY) === g0 && Sh.doubleOfflineGold(g0, 0, DAY) === g0, "offline doubling only through a report with gold");
  let od3 = g0; for (let i = 0; i < 5; i++) od3 = Sh.doubleOfflineGold(od3, 10, DAY);
  ok(od3.gold === 130, "offline gold doubles at most 3 times a day");
  // Forge odds (shown before any Ore is bought)
  const odds = Sh.forgeOdds(drake());
  const sum = (xs) => xs.reduce((t, x) => t + x.chance, 0);
  ok(Math.abs(sum(odds.rarities) - 1) < 1e-9 && Math.abs(sum(odds.slots) - 1) < 1e-9 && Math.abs(sum(odds.extraTiers) - 1) < 1e-9, `Forge odds add up: ${odds.rarities.map((r) => r.name + " " + r.chance).join(", ")}, ${odds.slots.length} slots`);
  ok(odds.rarities.every((r) => r.chance === G.rarityOdds(drake())[IDLE_CONFIG.gear.rarities.findIndex((x) => x.name === r.name)]), "the odds shown are the ones the Forge rolls");

  // Kept through Rebirth; saved and cleaned
  const rb = S.rebirth({ ...st, tier: 4, evolvePath: [0, 0, 0, 0], stage: 999, goldEarnedThisRun: 1e60, stage: 999 }, () => 0.3);
  ok(rb.depth === 1 && Sh.dragonstones(rb) === 500 + C.earn.rebirth && Sh.ownsProduct(rb, "starter_pack"), "a Rebirth keeps purchases and pays 100");
  await store.saveIdleState(st);
  const l = await store.loadIdleState();
  ok(Sh.dragonstones(l) === 500 && Sh.ownsProduct(l, "starter_pack") && Sh.shopOf(l).granted.includes("tx3") && l.cosmetics.auras.includes("emberCrown"), "Dragonstones and purchases survive a reload");
  stored = JSON.stringify({ ...JSON.parse(stored), shop: { stones: -5, owned: ["stones_80", "golden_hoard", "nope"], granted: [1, "t"], bought: { ore: 2, x: 9 }, day: "bad" } });
  const l2 = await store.loadIdleState();
  ok(Sh.dragonstones(l2) === 0 && JSON.stringify(Sh.shopOf(l2).owned) === '["golden_hoard"]' && JSON.stringify(Sh.shopOf(l2).granted) === '["t"]' && Sh.shopOf(l2).day === null, "bad shop data cleaned");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
