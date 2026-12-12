process.chdir(process.argv[2]);
const fs = require("fs"), path = require("path"), Module = require("module");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));
const dir = path.join(process.cwd(), "src", "idle"); const cache = {};
function loadTs(n) { if (cache[n]) return cache[n].exports; const f = path.join(dir, n + ".ts");
  const { outputText } = ts.transpileModule(fs.readFileSync(f, "utf8"), { compilerOptions: { module: 1, target: 7 } });
  const m = new Module(f); cache[n] = m; m.require = (r) => (r.startsWith("./") ? loadTs(r.slice(2)) : r === "../content" ? loadTs("../content") : require(r)); m._compile(outputText, f); return m.exports; }
const S = loadTs("idleState"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const rng = (() => { let i = 0; const v = [0.1, 0.7, 0.4, 0.9, 0.2, 0.5]; return () => v[i++ % v.length]; })();

{ const c = loadTs("idleConfig").IDLE_CONFIG; c.rebirth.minGold = 0; c.offline.rateMultiplier = 0.5; c.offline.maxMs = 8 * 3600000; c.evolve.thresholds = [9000, 27000, 81000, 243000]; } // mechanics tests: the pre-timeline numbers
loadTs("idleConfig").IDLE_CONFIG.evolve.minRunSeconds = 0; // these tests evolve straight away
// 1. First Evolve offers exactly the three light relics.
let s = { ...S.createIdleState(0), phase: "fight", element: "fire", goldEarnedThisRun: 1e9, stage: 999 };
s = S.evolve(s, rng);
ok(s.tier === 1 && s.relicOffer?.length === 3 && s.relicOffer.every((id) => IDLE_CONFIG.relics.list[id].floor === "light"), "tier-0 Evolve offers 3 light relics: " + s.relicOffer);
// 2. Choosing: level 1, auto-equipped, offer cleared; a non-offered id is refused.
ok(S.chooseRelic(s, "coralLedger") === s, "can't pick a relic that wasn't offered");
s = S.chooseRelic({ ...s, relicOffer: ["wardensCoin", ...s.relicOffer.filter((x) => x !== "wardensCoin").slice(0, 2)] }, "wardensCoin");
ok(s.relics.wardensCoin === 1 && s.equippedRelics.includes("wardensCoin") && s.relicOffer === null, "pick -> Lv1, equipped, offer cleared");
// 3. Gold multiplier includes it.
ok(Math.abs(S.goldMultiplier(s) / S.soulfireMultiplier(1) - 1.1) < 1e-9, "Warden's Coin Lv1 = gold x1.1");
// 4. Duplicate levels up, stays equipped once.
s = S.chooseRelic({ ...s, relicOffer: ["wardensCoin"] }, "wardensCoin");
ok(s.relics.wardensCoin === 2 && s.equippedRelics.filter((x) => x === "wardensCoin").length === 1, "duplicate -> Lv2, not double-equipped");
// 5. Maxed relics leave the pool.
const maxed = { ...s, relics: { ...s.relics, wardensCoin: IDLE_CONFIG.relics.maxLevel } };
ok(!S.relicPool(maxed, 0).includes("wardensCoin") && S.relicPool(maxed, 0).length === S.relicPool(s, 0).length - 1, "max-level relic not offered again");
// 6. Pool grows with floors: tier 2 Evolve can offer water relics, never earth/fire.
const pool2 = S.relicPool(S.createIdleState(0), 1);
ok(pool2.includes("tidecallerPearl") && !pool2.includes("graniteHeart"), "Evolve from tier 1 includes water, not earth");
// 7. Slots: 4th relic owned but not auto-equipped; equip refused when full; swap works.
let f = { ...S.createIdleState(0), relics: { sunstoneFang: 1, auroraFeather: 1, wardensCoin: 1 }, equippedRelics: ["sunstoneFang", "auroraFeather", "wardensCoin"], relicOffer: ["coralLedger"] };
f = S.chooseRelic(f, "coralLedger");
ok(f.relics.coralLedger === 1 && !f.equippedRelics.includes("coralLedger") && f.equippedRelics.length === 3, "4th relic kept but not equipped when slots full");
ok(S.equipRelic(f, "coralLedger") === f, "equip refused when full");
f = S.equipRelic(S.unequipRelic(f, "auroraFeather"), "coralLedger");
ok(f.equippedRelics.includes("coralLedger") && !f.equippedRelics.includes("auroraFeather"), "swap: remove then equip");
ok(S.equipRelic(f, "graniteHeart") === f, "can't equip an unowned relic");
// 8. Unequipped relics give nothing.
ok(S.relicBonus(f, "speed") === 0, "unequipped Aurora Feather gives no speed");
// 9. Offline rate with Tidecaller Pearl, capped at 100%.
const pearl = (lv) => ({ ...S.createIdleState(0), relics: { tidecallerPearl: lv }, equippedRelics: ["tidecallerPearl"] });
ok(Math.abs(S.offlineRate(pearl(2)) - 0.7) < 1e-9 && S.offlineRate(pearl(5)) === 1, "offline 50% -> 70% at Lv2, 100% at Lv5");
// 10. Coral Ledger: price drops, buyUpgrade charges the discounted price.
const led = { ...S.createIdleState(0), phase: "fight", gold: 1000, relics: { coralLedger: 2 }, equippedRelics: ["coralLedger"] };
const after = S.buyUpgrade(led, "claws", 5);
ok(Math.abs((1000 - after.gold) - S.bulkCost("claws", 0, 5) * 0.76) < 1e-9, "Ledger Lv2: 5 Claws cost 24% less");
// 11. Granite Heart: exact live/offline agreement (stepped vs one jump), and it pays.
const gh = { ...S.createIdleState(0), phase: "fight", element: "fire", tier: 2, soulfire: 2, upgrades: { claws: 12, ferocity: 10, plunder: 6 }, relics: { graniteHeart: 2, sunstoneFang: 1 }, equippedRelics: ["graniteHeart", "sunstoneFang"] };
const jump = S.advance(gh, 900);
let step = gh; for (let i = 0; i < 9000; i++) step = S.advance(step, 0.1).state;
ok(Math.abs(jump.state.gold - step.gold) / jump.state.gold < 1e-9 && jump.state.stage === step.stage, `stepped == jump over 15 min (gold ${jump.state.gold.toFixed(1)} vs ${step.gold.toFixed(1)})`);
const noGh = S.advance({ ...gh, equippedRelics: ["sunstoneFang"] }, 900);
ok(jump.state.gold > noGh.state.gold * 1.15, `Granite Heart Lv2 earns more (${(jump.state.gold / noGh.state.gold).toFixed(3)}x)`);
// 12. Last Evolve (Dragon -> Ancient) still offers; no Evolve past Ancient.
const t3 = S.evolve({ ...S.createIdleState(0), phase: "fight", tier: 3, goldEarnedThisRun: 1e12, stage: 999 }, rng);
ok(t3.tier === 4 && t3.relicOffer.length === 3, "Dragon -> Ancient offers a relic (fire pool open)");
ok(!S.canEvolve({ ...t3, goldEarnedThisRun: 1e20, stage: 999 }), "no Evolve past Ancient");
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
