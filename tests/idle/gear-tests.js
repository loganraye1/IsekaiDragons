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
const S = loadTs("idleState"), store = loadTs("idleStorage"), Gr = loadTs("idleGear"), C = loadTs("idleCombat"), B = loadTs("idleBounties"), D = loadTs("idleDaily"), { IDLE_CONFIG } = loadTs("idleConfig");
loadTs("idleConfig").IDLE_CONFIG.combat.waveSizes = [5, 5, 5, 5, 5]; // mechanics tests: full waves at every form
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
let seed = 1; const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", tier: 1, ...over });
const piece = (slot, rarity, main, extras = [], level = 1) => ({ id: 1, slot, rarity, level, main, extras });
(async () => {
  // Rarity: climbs with the story
  const at = (over) => fight({ stats: { ...S.createIdleState(0).stats, ...(over.stats ?? {}) }, ...over, stats: { ...S.createIdleState(0).stats, ...(over.stats ?? {}) } });
  const hatchling = at({ tier: 0 });
  { const o = Gr.rarityOdds(hatchling); const near = (a, b) => Math.abs(a - b) < 1e-9;
    ok(Gr.forgeRarity(hatchling) === 0 && near(o[0], 0.8) && near(o[1], 0.15) && near(o[2], 0.05) && o[3] === 0 && o[4] === 0, "a new dragon forges Common to Rare (80 / 15 / 5%)");
    const top = Gr.rarityOdds(at({ depth: 1 })); ok(near(top.reduce((a, b) => a + b, 0), 1) && near(top[4], 0.7) && near(top[3], 0.3), "at the top the odds stay within Mythic and add up");
    let n = [0, 0, 0, 0, 0]; let seed = 7; const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 20000; i++) n[Gr.rollRarity(hatchling, rng)]++;
    ok(Math.abs(n[0] / 20000 - 0.8) < 0.02 && Math.abs(n[2] / 20000 - 0.05) < 0.01 && n[3] === 0, `rolls follow the odds (${n.join(" / ")})`); }
  ok(Gr.forgeRarity(at({ tier: 0, stats: { guardiansBeaten: ["light:0"] } })) === 1, "The Warden's Gate (first Zone Guardian): Uncommon");
  ok(Gr.forgeRarity(at({ tier: 1 })) === 2 && Gr.forgeRarity(at({ tier: 2 })) === 2, "The Drake Wakes: Rare");
  ok(Gr.forgeRarity(at({ tier: 3 })) === 3 && Gr.forgeRarity(at({ tier: 4 })) === 3, "The Dragon Rises: Legendary");
  ok(Gr.forgeRarity(at({ tier: 0, depth: 1 })) === 4 && Gr.forgeRarity(at({ tier: 4, stats: { rebirths: 2 } })) === 4, "The Memory Cycle (first Rebirth): Mythic");
  ok(IDLE_CONFIG.gear.rarities.map((r) => r.name).join() === "Common,Uncommon,Rare,Legendary,Mythic", "Common, Uncommon, Rare, Legendary, Mythic");
  const nx = Gr.nextForgeRarity(at({ tier: 1 }));
  ok(nx.rarity === 3 && nx.chapter.id === "rises" && nx.number === 5 && Gr.nextForgeRarity(at({ depth: 1 })) === null, "next unlock names its chapter");
  ok(Gr.rarityUnlockedBy("gate") === 1 && Gr.rarityUnlockedBy("memory") === 4 && Gr.rarityUnlockedBy("shell") === null && Gr.rarityUnlockedBy("offers") === null, "which chapters unlock a rarity");
  const early = at({ tier: 0, forge: { ...Gr.createForge(), ore: 50 } });
  ok(!Gr.canForge(early) && Gr.forgeGear(early, rng) === early && Gr.canForge(at({ tier: 1, forge: { ...Gr.createForge(), ore: 50 } })), "the Forge opens with the first Evolve: a Hatchling's Ore waits");
  let fresh = Gr.forgeGear(at({ tier: 3, forge: { ...Gr.createForge(), ore: 50 } }), rng);
  ok(fresh.forge.offer.rarity >= 2 && Gr.forgeRarity(at({ tier: 3 })) === 3, `a Dragon forges around Legendary (got ${fresh.forge.offer.rarity})`);
  // Forge level: a small boost to every roll
  const seqv = () => { let i = 0; return () => [0.1, 0.5, 0.3, 0.7, 0.2, 0.9, 0.4, 0.6, 0.8][i++ % 9]; };
  const l1 = Gr.rollPiece(1, 1, seqv(), 0, 2), l20 = Gr.rollPiece(20, 1, seqv(), 0, 2);
  ok(near(l20.main.value / l1.main.value, 1 + 19 * IDLE_CONFIG.gear.levelRollBonus, 1e-3) && near(Gr.forgeLevelBonus(20), 0.095), "Forge Lv 20: +9.5% to every roll");
  // Gear Score
  const gsP = piece("claws", 0, { stat: "damage", value: 0.05 });
  ok(Gr.pieceGearScore(gsP, 1) === 50 && Gr.pieceGearScore(gsP, 11) === 100, "Gear Score: a Common +5% damage piece is 50, doubled by 10 slot levels");
  ok(Gr.pieceGearScore(piece("wings", 0, { stat: "speed", value: 0.025 }), 1) === 50, "rarer stats weigh more (speed x2)");
  ok(Gr.forgeLevel({ forge: { xp: 0 } }) === 1 && Gr.forgeLevel({ forge: { xp: Gr.forgeXpFor(5) } }) === 5 && Gr.forgeLevel({ forge: { xp: 1e12 } }) === 20, "Forge levels from XP, max 20");
  // Rolls
  const counts = [0, 0, 0, 0, 0]; const statCount = {};
  for (let i = 0; i < 4000; i++) {
    const p = Gr.rollPiece(20, i, rng, 0, 4);
    counts[p.rarity]++;
    ok.quiet = true;
    if (p.extras.length !== IDLE_CONFIG.gear.rarities[p.rarity].extras || p.main.stat !== IDLE_CONFIG.gear.slots[p.slot].main) { ok(false, "bad piece " + JSON.stringify(p)); break; }
    const stats = [p.main.stat, ...p.extras.map((e) => e.stat)];
    if (new Set(stats).size !== stats.length) { ok(false, "duplicate stat " + JSON.stringify(p)); break; }
    for (const e of p.extras) statCount[e.stat] = (statCount[e.stat] ?? 0) + 1;
  }
  ok(counts[4] === 4000, `every Mythic roll is Mythic (${counts[4]}/4000)`);
  ok((statCount.lifesteal ?? 0) < (statCount.critChance ?? 0) && (statCount.critChance ?? 0) < (statCount.damage ?? 0), `very rare < rare < common (lifesteal ${statCount.lifesteal}, crit ${statCount.critChance}, damage ${statCount.damage})`);
  // Forge flow
  let s = fight({ forge: { ...Gr.createForge(), ore: 12 } });
  ok(Gr.canForge(s), "can forge with 5+ Ore");
  s = Gr.forgeGear(s, rng);
  ok(s.forge.ore === 7 && s.forge.xp === 5 && s.forge.offer && !Gr.canForge(s), "forging spends Ore, gives XP, holds an offer (no second forge)");
  const offer = s.forge.offer;
  s = Gr.equipOffer(s);
  const SLOT = offer.slot, L = IDLE_CONFIG.gear.loadouts;
  ok(s.gear[SLOT].id === offer.id && s.forge.offer === null && s.forge.shards === 0 && s.forge.bag.length === 1, "equip into an empty slot (kept in the bag)");
  ok(s.forge.loadouts.every((lo) => lo[SLOT] === offer.id), "a piece for an empty slot fills it in every loadout");
  s = { ...s, forge: { ...s.forge, offer: { ...offer, id: 99, rarity: 2 } } };
  const before = s.forge.shards;
  s = Gr.equipOffer(s);
  ok(s.gear[SLOT].id === 99 && s.forge.loadouts[0][SLOT] === 99 && s.forge.loadouts[1][SLOT] === offer.id, "equip replaces it in the active loadout only");
  ok(s.forge.shards === before && s.forge.bag.some((x) => x.id === offer.id), "the old piece stays while another loadout uses it");
  s = { ...s, forge: { ...s.forge, offer: { ...offer, id: 100, rarity: 3 } } };
  s = Gr.salvageOffer(s);
  ok(s.forge.offer === null && s.forge.shards === before + IDLE_CONFIG.gear.rarities[3].salvage, "salvage an offer for Shards");
  // Slot levels
  s = { ...s, forge: { ...s.forge, shards: 1000 } };
  const lv = Gr.slotLevel(s, SLOT), cost = Gr.upgradeCost(s, SLOT);
  s = Gr.upgradeGear(s, SLOT);
  ok(Gr.slotLevel(s, SLOT) === lv + 1 && s.gear[SLOT].level === lv + 1 && s.forge.shards === 1000 - cost, "level up the slot with Shards");
  ok(cost === Gr.slotUpgradeCost(lv) && Gr.slotUpgradeCost(IDLE_CONFIG.gear.slotLevel.max) === Infinity, "slot cost; none past the max (" + IDLE_CONFIG.gear.slotLevel.max + ")");
  const maxed = { ...s, forge: { ...s.forge, slotLevels: { ...s.forge.slotLevels, [SLOT]: IDLE_CONFIG.gear.slotLevel.max } } };
  ok(Gr.upgradeGear(maxed, SLOT) === maxed, "no level past the max");
  // Loadouts
  let t = Gr.setActiveLoadout(s, 1);
  ok(t.forge.active === 1 && t.gear[SLOT].id === offer.id && t.gear[SLOT].level === lv + 1, "switching loadouts swaps the pieces; the slot's level comes along");
  t = Gr.equipFromBag(t, 99);
  ok(t.gear[SLOT].id === 99 && t.forge.bag.some((x) => x.id === offer.id), "equip from the bag (the old piece stays in the bag)");
  t = Gr.setActiveLoadout(Gr.setActiveLoadout(t, 2), 2);
  ok(t.gear[SLOT].id === offer.id, "loadout 3 still has its own piece");
  t = Gr.copyLoadout(Gr.setActiveLoadout(t, 0), 2);
  ok(t.forge.loadouts[2][SLOT] === 99, "copy a loadout");
  ok(Gr.salvagePiece(t, 99) === t, "can't salvage a piece a loadout uses");
  t = Gr.setActiveLoadout(t, 1); t = Gr.copyLoadout(t, 0); t = Gr.copyLoadout(t, 2);
  const unusedId = offer.id;
  t = Gr.setActiveLoadout(t, 0);
  t = { ...t, forge: { ...t.forge, loadouts: t.forge.loadouts.map((lo) => ({ ...lo, [SLOT]: 99 })) } };
  const sh = t.forge.shards;
  t = Gr.salvageAllUnused(t);
  ok(!t.forge.bag.some((x) => x.id === unusedId) && t.forge.shards === sh + Gr.salvageValue(offer), "salvage the unused pieces");
  t = { ...t, forge: { ...t.forge, offer: { ...offer, id: 120 } } };
  t = Gr.keepOffer(t);
  ok(t.forge.offer === null && t.forge.bag.some((x) => x.id === 120) && !Gr.pieceInUse(t.forge, 120) && t.gear[SLOT].id === 99, "Keep puts the offer in the bag, not equipped");
  const arena = Gr.setArenaLoadout(Gr.equipFromBag(Gr.setActiveLoadout(t, 2), 120), 2);
  const back = Gr.setActiveLoadout(arena, 0);
  ok(back.forge.arenaLoadout === 2 && Gr.loadoutGear(back, 2)[SLOT].id === 120 && back.gear[SLOT].id === 99, "the Arena loadout is separate from the active one");
  // Older saves: equipped pieces move into the bag, slots keep their levels
  const old = Gr.cleanForge({ ore: 3, shards: 7, xp: 40, nextId: 5 }, { [SLOT]: { ...offer, id: 4, level: 9 }, crown: { ...piece("crown", 1, { stat: "gold", value: 0.05 }), id: 0, level: 3 } });
  ok(old.bag.length === 2 && old.slotLevels[SLOT] === 9 && old.slotLevels.crown === 3 && old.loadouts.every((lo) => lo[SLOT] === 4 && lo.crown > 0) && old.nextId > old.loadouts[0].crown, "an older save keeps its gear and levels in every loadout");
  const oldState = fight({ gear: { [SLOT]: { ...offer, id: 4, level: 9 } }, forge: { ore: 0, shards: 500, xp: 0, offer: null, nextId: 5 } });
  const up1 = Gr.upgradeGear(oldState, SLOT);
  ok(up1.gear[SLOT] && up1.gear[SLOT].id === 4 && up1.gear[SLOT].level === 10, "an older in-memory state keeps its gear on the first action");
  const round = Gr.cleanForge(JSON.parse(JSON.stringify(back.forge)), {});
  ok(JSON.stringify({ ...round, nextId: 0 }) === JSON.stringify({ ...back.forge, nextId: 0 }) && round.nextId === 121, "loadouts saved and loaded");
  ok(Gr.cleanForge({ ...back.forge, loadouts: [{ [SLOT]: 777 }, { crown: 99 }, {}], active: 9, slotLevels: { [SLOT]: 999 } }, {}).loadouts.every((lo) => Object.keys(lo).length === 0) , "bad loadout ids dropped");
  // The Arena dragon wears the Arena loadout
  const Pv = loadTs("idlePvp");
  const strong = { ...fight({ element: "fire", tier: 1, evolvePath: [0] }), forge: back.forge };
  const strongBag = { ...strong, forge: { ...strong.forge, bag: strong.forge.bag.map((x) => (x.id === 120 ? { ...x, main: { ...x.main, value: 5 } } : x)) } };
  const s0 = Pv.snapshotOf(Gr.setArenaLoadout(strongBag, 0)), s2 = Pv.snapshotOf(Gr.setArenaLoadout(strongBag, 2));
  ok(s0 && s2 && s0.power !== s2.power, "the Arena snapshot follows the Arena loadout");
  // Stats into the fight
  const base = fight({ upgrades: up({ claws: 20, tail: 4, breath: 4, scales: 10 }), stage: 25 });
  const g = (gear) => ({ ...base, gear });
  ok(near(S.clawDamage(g({ claws: piece("claws", 0, { stat: "damage", value: 0.5 }) })) / S.clawDamage(base), (1 + S.statBonus(base, "damage") + 0.5) / (1 + S.statBonus(base, "damage"))), "gear damage adds to the damage bonus");
  const lvled = g({ claws: piece("claws", 0, { stat: "damage", value: 0.1 }, [], 6) });
  ok(near(Gr.gearStat(lvled, "damage"), 0.1 * 1.5), "levels raise the values (+10% per level)");
  const crit = g({ fangs: piece("fangs", 1, { stat: "critDamage", value: 0.5 }, [{ stat: "critChance", value: 0.2 }]) });
  ok(near(S.critMultiplier(crit), 1 + 0.2 * (0.5 + 0.5)) && near(S.clawDamage(crit) / S.clawDamage(base), 1.2), "crit: average damage x(1 + chance x bonus)");
  ok(near(S.critMultiplier(g({ fangs: piece("fangs", 1, { stat: "critDamage", value: 0 }, [{ stat: "critChance", value: 5 }]) })), 1 + 0.6 * 0.5), "crit chance capped at 60%");
  const ds = g({ wings: piece("wings", 1, { stat: "speed", value: 0 }, [{ stat: "doubleStrike", value: 0.2 }]) });
  ok(near(S.attacksPerSecond(ds) / S.attacksPerSecond(base), 1.2), "double strike: 20% more attacks");
  const dodge = g({ scales: piece("scales", 1, { stat: "hp", value: 0 }, [{ stat: "dodge", value: 0.3 }]) });
  ok(near(S.loadout(dodge).bite, S.loadout(base).bite * 0.7), "dodge lowers bites");
  const boss = g({ heart: piece("heart", 0, { stat: "bossDamage", value: 0.5 }) });
  ok(near(S.loadout(boss).claw, S.loadout(base).claw) && near(S.loadout({ ...boss, killsInStage: 19 }).claw, S.loadout({ ...base, killsInStage: 19 }).claw * 1.5), "boss damage only on the boss's wave");
  ok(near(S.tailDamage(g({ claws: piece("claws", 4, { stat: "damage", value: 0 }, [{ stat: "tail", value: 0.4 }]) })) / S.tailDamage(base), (1 + 0.4 + 0) / 1, 0.2), "Tail power raises Tail Swipe");
  // Lifesteal: heals, peak below total
  const steal = g({ heart: piece("heart", 4, { stat: "bossDamage", value: 0 }, [{ stat: "lifesteal", value: 0.2 }]) });
  // (Tough enemies, so the wave lasts long enough for healing to matter.)
  const L0 = { ...S.loadout(base), hp: S.loadout(base).hp * 400 }, L1 = { ...S.loadout(steal), hp: S.loadout(steal).hp * 400 };
  ok(L1.lifesteal === 0.2 && C.waveHurt(L1) < C.waveHurt(L0) && C.waveHurtFloor(L1) <= C.waveHurt(L1) + 1e-9, `lifesteal lowers the wave's peak damage (${C.waveHurt(L0).toFixed(0)} -> ${C.waveHurt(L1).toFixed(0)})`);
  // Exactness with every gear stat on
  const all = g({
    claws: piece("claws", 4, { stat: "damage", value: 0.3 }, [{ stat: "critChance", value: 0.1 }, { stat: "lifesteal", value: 0.05 }]),
    fangs: piece("fangs", 3, { stat: "critDamage", value: 0.4 }, [{ stat: "doubleStrike", value: 0.1 }]),
    scales: piece("scales", 2, { stat: "hp", value: 0.2 }, [{ stat: "dodge", value: 0.1 }]),
    heart: piece("heart", 2, { stat: "bossDamage", value: 0.3 }, [{ stat: "breath", value: 0.2 }])
  });
  const steps = (st, total, dt) => { const n = Math.round(total / dt); for (let i = 0; i < n; i++) st = S.advance(st, dt).state; return st; };
  for (const [stage, label] of [[25, "easy"], [60, "hard"], [38, "Shielded elite near"]]) {
    const s0 = { ...all, stage };
    const a = S.advance(s0, 900).state, b = steps(s0, 900, 0.25);
    ok(a.stage === b.stage && a.killsInStage === b.killsInStage && near(a.gold, b.gold) && a.stats.defeats === b.stats.defeats && near(a.dragonDamage, b.dragonDamage, 1e-5) && near(a.forge.ore, b.forge.ore, 1e-9),
      `${label}: steps match one jump (stage ${a.stage}/${b.stage}, defeats ${a.stats.defeats}/${b.stats.defeats}, ore ${a.forge.ore}/${b.forge.ore})`);
  }
  // Ore income
  const r = S.advance(fight({ upgrades: up({ claws: 40, tail: 6, breath: 6, scales: 30 }), stage: 8 }), 600).state;
  ok(r.stats.defeats === 0 && Math.abs(r.forge.ore - (r.stats.stagesCleared * IDLE_CONFIG.gear.ore.boss + r.stats.elitesBeaten * IDLE_CONFIG.gear.ore.elite + r.stats.guardiansBeaten.reduce((a, k) => a + loadTs("idleZones").guardianReward(Number(k.split(":")[1])).ore, 0))) < 1e-9 && r.forge.ore > 0 && r.stats.oreEarned === r.forge.ore, `Ore from bosses and elites (${r.forge.ore}: ${r.stats.stagesCleared} bosses, ${r.stats.elitesBeaten} elites)`);
  const daily = D.claimDaily(fight(), "2026-12-09");
  ok(daily.forge.ore === 10, "daily gift gives Ore");
  // Kept through Evolve / Rebirth
  const kept = { ...all, forge: { ...Gr.cleanForge({}, all.gear), ore: 50, shards: 9, xp: 30 }, goldEarnedThisRun: 1e40, stage: 999, stats: { ...all.stats, runStartSeconds: -1000 } };
  const ev = S.evolve(kept, () => 0.5, 0);
  ok(ev.gear.claws && ev.forge.ore === 50 && ev.forge.shards === 9, "gear and Forge kept through Evolve");
  // Saves
  stored = JSON.stringify({ ...kept, version: 2, forge: { ...kept.forge, offer: piece("crown", 1, { stat: "gold", value: 0.05 }) } });
  const l = await store.loadIdleState();
  ok(l.gear.claws.rarity === 4 && l.forge.offer && l.forge.offer.slot === "crown" && l.forge.nextId >= 2 && l.forge.ore === 50, "gear, Forge and the offer survive a reload");
  stored = JSON.stringify({ ...kept, version: 2, gear: { claws: piece("claws", 9, { stat: "damage", value: 0.1 }), fangs: piece("fangs", 1, { stat: "hp", value: 0.1 }), wings: { ...piece("wings", 0, { stat: "speed", value: 0.02 }), level: 99, extras: [{ stat: "bogus", value: 1 }] } }, forge: { ore: -5, shards: "x" } });
  const l2 = await store.loadIdleState();
  ok(!l2.gear.claws && !l2.gear.fangs && l2.gear.wings.level === 10 && l2.gear.wings.extras.length === 0 && l2.forge.ore === 0 && l2.forge.shards === 0, "bad gear and Forge data cleaned");
  stored = JSON.stringify({ ...kept, version: 2, gear: undefined, forge: undefined });
  const l3 = await store.loadIdleState();
  ok(JSON.stringify(l3.gear) === "{}" && l3.forge.ore === 0, "old save: empty gear, fresh Forge");
  // Roll quality: how well a piece rolled, for the Forge's reveal
  {
    const low = Gr.rollPiece(7, 1, () => 0, 0, 2), high = Gr.rollPiece(7, 2, () => 0.9999, 1, 2);
    const ql = Gr.rollQuality(low, 7), qh = Gr.rollQuality(high, 7);
    ok(ql < 0.01 && qh > 0.99, `roll quality: lowest plain roll 0, best perfect strike 1 (${ql.toFixed(3)}, ${qh.toFixed(3)})`);
    const mid = Gr.rollQuality(Gr.rollPiece(7, 3, () => 0.5, 0, 2), 7);
    ok(mid > 0.3 && mid < 0.6 && Gr.rollGrade(qh).tier === 3 && Gr.rollGrade(ql).tier === 0 && Gr.rollGrade(mid).tier === 1, `a middling roll grades Good (${mid.toFixed(2)}); the extremes Perfect and Plain`);
  }
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
