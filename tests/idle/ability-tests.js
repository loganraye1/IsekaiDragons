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
const S = loadTs("idleState"), store = loadTs("idleStorage"), H = loadTs("idleHints"), { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const up = { ...S.createIdleState(0).upgrades, claws: 30, tail: 10, breath: 6, ferocity: 5 };
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", upgrades: up, ...over });
(async () => {
  // Unlocks
  let st = fight({ goldEarnedThisRun: 1e15, stage: 999 });
  ok(Object.keys(st.abilities).length === 0, "Hatchling: no abilities");
  st = S.evolve(st, () => 0.3, 1); // Smoke Drake
  ok(S.abilityUnlocked(st, "frenzy") && !S.abilityUnlocked(st, "inferno"), "Drake unlocks Frenzy");
  st = S.evolve({ ...st, goldEarnedThisRun: 1e15, stage: 999 }, () => 0.3, 0);
  ok(S.abilityUnlocked(st, "inferno") && !S.abilityUnlocked(st, "goldRush"), "Young Dragon unlocks Inferno");
  st = S.evolve({ ...st, goldEarnedThisRun: 1e15, stage: 999 }, () => 0.3, 0);
  ok(S.abilityUnlocked(st, "goldRush"), "Dragon unlocks Gold Rush");
  const rb = S.rebirth({ ...st, tier: MAX_TIER, stage: 999 }, () => 0.3);
  ok(Object.keys(rb.abilities).length === 3, "Rebirth keeps all abilities");
  // Trigger & cooldown
  const base = fight({ tier: 3, abilities: S.unlockAbilities({}, 3), stats: { ...S.createStats(0), fightSeconds: 1000 } });
  const f = S.triggerAbility(base, "frenzy");
  ok(f.abilities.frenzy.activeUntil === 1015 && f.abilities.frenzy.readyAt === 1180 && S.abilityActive(f, "frenzy"), "Frenzy: 15 s, recharge 180 s");
  ok(S.triggerAbility(f, "frenzy") === f, "can't use it again while recharging");
  ok(near(S.attacksPerSecond(f), 2 * S.attacksPerSecond(base)), "Frenzy doubles attack speed");
  const g = S.triggerAbility(base, "goldRush");
  ok(near(S.goldMultiplier(g), 3 * S.goldMultiplier(base)), "Gold Rush triples gold");
  const inf = S.triggerAbility({ ...base, upgrades: { ...up, breath: 0 } }, "inferno");
  ok(S.loadout(inf).inferno === true, "Inferno flags the loadout");
  const r = S.advance(inf, 3);
  ok(r.lastAttack === "breath" && r.kills > 0, `Inferno with Breath unlearned still breathes (kills ${r.kills})`);
  // Expiry inside an advance; exact stepped vs jump across it
  const after = S.advance(f, 60).state;
  ok(!S.abilityActive(after, "frenzy") && near(after.stats.fightSeconds, 1060), "Frenzy wears off");
  let stepped = f; for (let i = 0; i < 240; i++) stepped = S.advance(stepped, 0.25).state;
  const jumped = S.advance(f, 60).state;
  ok(stepped.stage === jumped.stage && stepped.killsInStage === jumped.killsInStage && stepped.waveAttacks === jumped.waveAttacks && near(stepped.gold, jumped.gold), `stepped == jump across the Frenzy's end (stage ${jumped.stage})`);
  // A dragon that one-shots waits for enemies to walk in (range), so speed only pays where fights take a while.
  const hard = { ...base, stage: 80, killsInStage: 0 };
  const noF = S.advance(hard, 60).state;
  const withF = S.advance(S.triggerAbility(hard, "frenzy"), 60).state;
  ok(withF.gold > noF.gold, `Frenzy earned more than no Frenzy where fights take a while (${withF.gold.toFixed(0)} vs ${noF.gold.toFixed(0)})`);
  // Recharge while away (fight time at the offline rate)
  const away = S.offlineEarnings({ ...f, lastSeenAt: 0 }, 600 * 1000).state;
  ok(S.abilityReadyIn(away, "frenzy") === 0, "recharged after 10 min away");
  // Relics and forms
  const horn = { ...base, relics: { roaringHorn: 5, stormSigil: 5 }, equippedRelics: ["roaringHorn", "stormSigil"] };
  ok(near(S.abilityDuration(horn, "frenzy"), 15 * 1.75) && near(S.abilityCooldown(horn, "frenzy"), 180 * 0.5), "relics: +75% duration, half cooldown at Lv 5");
  const smoke = { ...base, evolvePath: [1, 1] }; // Smoke (claw) -> Cinderfang (broaden: damage); Mist has speed
  const mist = { ...base, element: "water", evolvePath: [2, 0, 0] }; // Mist: speed, deepen, deepen
  ok(near(S.abilityDuration(mist, "frenzy"), 15 * (1 + 3 * 0.2)) && near(S.abilityDuration(smoke, "frenzy"), 15), "3 speed choices: Frenzy +60%; none: base");
  // Saves
  stored = JSON.stringify({ ...fight({ tier: 2 }), version: 2, abilities: undefined });
  const l = await store.loadIdleState();
  ok(S.abilityUnlocked(l, "frenzy") && S.abilityUnlocked(l, "inferno") && !S.abilityUnlocked(l, "goldRush"), "old Young Dragon save: Frenzy + Inferno");
  stored = JSON.stringify({ ...fight({ tier: 0, depth: 2 }), version: 2, abilities: undefined });
  ok(Object.keys((await store.loadIdleState()).abilities).length === 3, "old save past its first life: all three");
  stored = JSON.stringify({ ...f, version: 2 });
  ok((await store.loadIdleState()).abilities.frenzy.readyAt === 1180, "timers survive save/load");
  // Tips
  const due = H.dueHint({ ...base, seenHints: ["kindleHello", "firstFight", "companion0", "companion1", "companion2", "companion3", "evolveReady", "firstRelic"] });
  ok(due?.id === "abilityFrenzy", "Frenzy tip is due: " + due?.id);
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
