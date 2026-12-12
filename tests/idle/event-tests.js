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
const Ev = loadTs("idleEvents"), Gr = loadTs("idleGear");
(async () => {
  const D = (y, m, d = 5) => Date.UTC(y, m, d, 12);
  // Calendar: one always running, rotating monthly
  const dec = Ev.currentEvent(D(2026, 11)), jan = Ev.currentEvent(D(2027, 0)), feb = Ev.currentEvent(D(2027, 1)), mar = Ev.currentEvent(D(2027, 2)), apr = Ev.currentEvent(D(2027, 3));
  ok(dec.id === "E2026-12" && dec.theme.id === "frostfall" && dec.endsAt === Date.UTC(2027, 0, 1), "December 2026 is Frostfall, ends Jan 1");
  ok(jan.theme.id === "ember" && feb.theme.id === "bloom" && mar.theme.id === "starfall" && apr.theme.id === "frostfall", "themes rotate monthly (Ember, Bloom, Starfall, Frostfall)");
  ok(Ev.currentEvent(Date.UTC(2027, 0, 1) - 1).id === "E2026-12" && Ev.currentEvent(Date.UTC(2027, 0, 1)).id === "E2027-01", "switches at midnight UTC on the 1st");
  // Unlock
  ok(!Ev.eventsUnlocked({ ...S.createIdleState(0), element: "fire" }) && Ev.eventsUnlocked(dragon()), "opens after the first Evolve");
  // Entering: baseline from the strongest loadout
  const weakPiece = { id: 1, slot: "claws", rarity: 0, level: 1, main: { stat: "damage", value: 0.01 }, extras: [] };
  const bigPiece = { id: 2, slot: "claws", rarity: 4, level: 1, main: { stat: "damage", value: 3 }, extras: [] };
  const f0 = { ...Gr.createForge(), bag: [weakPiece, bigPiece], loadouts: [{ claws: 1 }, { claws: 2 }, {}], active: 0 };
  const st0 = Gr.syncGear(dragon({ forge: f0 }));
  const e1 = Ev.enterEvent(st0, D(2026, 11));
  const strong = P.snapshotOf({ ...st0, forge: { ...f0, arenaLoadout: 1 } });
  ok(e1.state.event.id === "E2026-12" && e1.state.event.stage === 1 && e1.report === null, "entering starts the month's event at stage 1");
  ok(near(e1.state.event.baseline.power, strong.power), "enemy strength is set from your strongest loadout (not the weak one you're wearing)");
  ok(Ev.enterEvent(e1.state, D(2026, 11, 20)).state === e1.state, "entering again the same month changes nothing");
  // Enemies
  const ev = e1.state.event, th = dec.theme;
  const s1 = Ev.stageEnemy(ev, th, 1), s2 = Ev.stageEnemy(ev, th, 2), s10 = Ev.stageEnemy(ev, th, 10), s1b = Ev.stageEnemy(ev, th, 1);
  ok(JSON.stringify(s1) === JSON.stringify(s1b) && s1.element === "water", "stage enemies are fixed, in the theme's element");
  ok(near(s2.power / s1.power, IDLE_CONFIG.events.stageGrowth, 1e-3), "each stage 5% stronger");
  ok(s10.name === th.boss && s10.hp > Ev.stageEnemy(ev, th, 9).hp * 1.4, "a boss every 10th stage");
  const star = Ev.currentEvent(D(2027, 2)).theme;
  ok(Ev.stageEnemy(ev, star, 1).element === "light" && Ev.stageEnemy(ev, star, 2).element === "dark", "Starfall alternates light and dark");
  // Difficulty curve against the baseline dragon itself
  const me = ev.baseline;
  const wc = (n) => P.winChance(me, Ev.stageEnemy(ev, th, n), 40);
  const c1 = wc(1), c8 = wc(8), c15 = wc(15), c25 = wc(25);
  ok(c1 > 0.85 && c25 < 0.2 && c1 >= c8 && c8 >= c15 && c15 >= c25, `harder each stage without growing (win ${Math.round(c1 * 100)}% / ${Math.round(c8 * 100)}% / ${Math.round(c15 * 100)}% / ${Math.round(c25 * 100)}% at stages 1/8/15/25)`);
  const grown = { ...me, hp: me.hp * 2, claw: me.claw * 2, tail: me.tail * 2, breath: me.breath * 2, assist: me.assist * 2 };
  ok(P.winChance(grown, Ev.stageEnemy(ev, th, 15), 40) > c15 + 0.3, "growing your dragon takes you deeper");
  // Fights and rewards
  let s = e1.state;
  const r = Ev.recordEventFight(s, true);
  ok(r.reward === Ev.stageReward(1) && r.state.event.stage === 2 && r.state.event.best === 1 && r.state.event.currency === r.reward, `a win pays ${r.reward} and opens the next stage`);
  const l = Ev.recordEventFight(r.state, false);
  ok(l.reward === 0 && l.state.event.stage === 2 && l.state.event.losses === 1, "a loss: try again, no cost");
  ok(Ev.stageReward(10) === Math.round((20 + 30) * 3), "bosses pay triple");
  const exclusive = IDLE_CONFIG.events.shop.title + IDLE_CONFIG.events.shop.aura + IDLE_CONFIG.events.shop.piece;
  let total = 0, need = 0; while (total < exclusive) { need += 1; total += Ev.stageReward(need); }
  const ratio = Ev.stageScale(need);
  ok(need <= 25 && ratio < 2, `all three exclusives by stage ${need}, an enemy ${ratio.toFixed(2)}x your starting dragon`);
  // Shop
  s = { ...r.state, event: { ...r.state.event, currency: 5000 } };
  const now = D(2026, 11, 9);
  const held = IDLE_CONFIG.arena.enabled;
  IDLE_CONFIG.arena.enabled = false;
  ok(Ev.buyEventItem(s, "title", now) === s && Ev.cantBuy(s, "title", now) === "Not on sale" && !Ev.shopItems(Ev.currentEvent(now).theme).some((i) => i.id === "title"), "no title on sale while the Arena is held");
  IDLE_CONFIG.arena.enabled = true;
  let b = Ev.buyEventItem(s, "title", now);
  ok(b.arena.title === "Frostbound" && b.arena.titles.includes("Frostbound") && b.event.currency === 5000 - IDLE_CONFIG.events.shop.title && Ev.cantBuy(b, "title", now) === "Owned", "title: shown, owned once");
  IDLE_CONFIG.arena.enabled = held;
  b = Ev.buyEventItem(b, "aura", now);
  ok(b.cosmetics.aura === "frostfall" && b.cosmetics.auras.includes("frostfall") && P.snapshotOf(b).aura === "frostfall" && Ev.auraColor("frostfall") === th.color, "aura worn, carried by your Arena dragon");
  ok(Ev.setAura(b, "").cosmetics.aura === "" && Ev.setAura(b, "ember") === b, "take the aura off; can't wear one you don't own");
  b = Ev.buyEventItem(b, "piece", now);
  const piece = b.forge.offer;
  ok(piece && piece.rarity === 4 && piece.slot === "wings" && piece.main.stat === "speed" && piece.extras.length === 4 && Gr.cleanPiece(piece), "the Legendary event piece arrives at the Forge");
  ok(Ev.cantBuy({ ...b, event: { ...b.event, bought: {} } }, "piece", now) === "Decide your Forge piece first", "not while another piece waits");
  const ore0 = b.forge.ore, sh0 = b.forge.shards, es0 = b.spiritEssence, sc0 = b.starscale;
  b = Ev.buyEventItem(Ev.buyEventItem(Ev.buyEventItem(Ev.buyEventItem(b, "ore", now), "shards", now), "essence", now), "starscale", now);
  const sh = IDLE_CONFIG.events.shop;
  ok(b.forge.ore === ore0 + sh.ore.amount && b.forge.shards === sh0 + sh.shards.amount && b.spiritEssence === es0 + sh.essence.amount && b.starscale === sc0 + sh.starscale.amount, "useful items pay out");
  let lim = b; for (let i = 0; i < 10; i++) lim = Ev.buyEventItem(lim, "starscale", now);
  ok(lim.event.bought.starscale === sh.starscale.limit && Ev.cantBuy(lim, "starscale", now) === "Sold out", "limits per event");
  ok(Ev.cantBuy({ ...s, event: { ...s.event, currency: 10 } }, "ore", now) === "Need 60", "can't afford");
  ok(Ev.cantBuy(s, "ore", D(2027, 0, 2)) === "The event has ended", "the shop closes with the month");
  // Next month: leftovers into Shards
  const left = { ...b, event: { ...b.event, currency: 401, best: 18 } };
  const nx = Ev.enterEvent(left, D(2027, 0, 3));
  ok(nx.state.event.id === "E2027-01" && nx.state.event.currency === 0 && nx.state.event.stage === 1 && nx.state.forge.shards === left.forge.shards + 200, "a new month: fresh event, leftovers became Shards");
  ok(nx.report && nx.report.name === "Frostfall" && nx.report.shards === 200 && nx.report.best === 18, "and a report says so");
  ok(nx.state.cosmetics.auras.includes("frostfall") && nx.state.arena.titles.includes("Frostbound"), "exclusives are kept forever");
  // Kept through Evolve; saved and loaded
  const evo = S.evolve({ ...b, goldEarnedThisRun: 1e40, stage: 999, stats: { ...b.stats, fightSeconds: 1e7 } }, Math.random);
  ok(evo.event && evo.event.currency === b.event.currency && evo.cosmetics.aura === "frostfall", "event and auras kept through Evolve");
  stored = JSON.stringify({ ...b, version: 2 });
  const ld = await store.loadIdleState();
  ok(ld.event && ld.event.id === b.event.id && ld.event.currency === b.event.currency && ld.event.bought.title === 1 && near(ld.event.baseline.power, b.event.baseline.power, 1e-3) && ld.cosmetics.aura === "frostfall", "event and auras survive a reload");
  stored = JSON.stringify({ ...b, version: 2, event: { ...b.event, id: "nope" }, cosmetics: { auras: ["frostfall", "hack"], aura: "hack" } });
  const bad = await store.loadIdleState();
  ok(!bad.event && JSON.stringify(bad.cosmetics) === JSON.stringify({ auras: ["frostfall"], aura: "" }), "bad event data dropped");
  ok(Ev.cleanEvent({ ...b.event, stage: 999, best: 3 }, P.readSnapshot).stage === 4, "a saved stage can't skip past the best cleared");
  console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL crashed", e.stack); process.exit(1); });
