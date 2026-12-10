// Idle-core balance sim: a perfect-buying player with the game open, run
// through the real src/idle/idleState.ts rules. Prints minutes to each Evolve.
// The game is now tuned for months (see scripts/sim-idle-timeline.js); this
// sim covers a few hours of open play, so it shows how a run plays minute to
// minute but stops before the later milestones.
//
//   node scripts/sim-idle-balance.js            (all tiers)
//   node scripts/sim-idle-balance.js --tiers 1  (first Evolve only)
//   node scripts/sim-idle-balance.js --egg max  (egg boosts at max level; default 0)
//   node scripts/sim-idle-balance.js --relics   (pick the best relic on each Evolve;
//                                                averages minutes over 40 seeded runs)
//   node scripts/sim-idle-balance.js --lives 4  (whole lives with Rebirth; implies --relics.
//                                                At Ancient, pushes until the next Starscale
//                                                is over 2 min away, then Rebirths)
//   node scripts/sim-idle-balance.js --lives 10 --hoard  (after each Rebirth, spend starscale
//                                                in the Dragon Hoard; see buyHoard below)
//
// Enemies hit back: the buyer keeps the dragon able to survive the waves two
// stages ahead (Scales or damage, whichever helps most per gold).
//   SIM_NO_SCALES=1  never buys for survival (see how far the dragon gets without)
//   SIM_BITE=0       turns hitting back off (compare with the old pacing)
//
// Loads the TypeScript sources by transpiling them in memory, so the sim can
// never drift from the game's math.

const fs = require("fs");
const path = require("path");
const Module = require("module");
const ts = require("typescript");

const idleDir = path.join(__dirname, "..", "src", "idle");
const cache = {};
function loadTs(name) {
  if (cache[name]) return cache[name].exports;
  const file = path.join(idleDir, `${name}.ts`);
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  });
  const mod = new Module(file);
  cache[name] = mod;
  mod.require = (request) => (request.startsWith("./") ? loadTs(request.slice(2)) : require(request));
  mod._compile(outputText, file);
  return mod.exports;
}

const S = loadTs("idleState");
if (process.env.SIM_BITE !== undefined) loadTs("idleConfig").IDLE_CONFIG.enemy.biteShare = Number(process.env.SIM_BITE);
const { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig");
const A = loadTs("idleAchievements");
// Achievements are claimed after every step, as the live loop does after each commit.
// --no-achievements leaves them out (to compare pacing with and without).
const useAchievements = !process.argv.includes("--no-achievements");
function step(state) {
  const next = S.advance(state, STEP).state;
  return useAchievements ? A.claimAchievements(next).state : next;
}

const tiersArg = process.argv.indexOf("--tiers");
const tiersToRun = tiersArg > 0 ? Number(process.argv[tiersArg + 1]) : MAX_TIER;
const STEP = 0.1; // seconds
const eggArg = process.argv.indexOf("--egg");
const eggLevel = eggArg > 0 ? process.argv[eggArg + 1] : "0";
const livesArg = process.argv.indexOf("--lives");
const lives = livesArg > 0 ? Number(process.argv[livesArg + 1]) : 0;
const useRelics = process.argv.includes("--relics") || lives > 0;
const SEEDS = Number(process.env.SIM_SEEDS ?? (useRelics ? 40 : 1));

// Small seeded RNG (mulberry32) so relic offers repeat run to run.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Gold per second at the current stage if a fresh enemy were fought.
function goldRate(state) {
  return S.killReward(state) / S.killTime(state);
}

// Greedy: buy whichever option adds the most gold/sec per gold spent. Options are
// one level of each upgrade, and for each unlocked companion either one level or
// all levels up to its next milestone (so the x2 jump is seen ahead of time).
function bestBuy(state) {
  // Survival first when the dragon wouldn't live through the waves two stages
  // on: buy whatever upgrade (Scales or damage) cuts the share of HP a wave
  // there would take the most per gold. More damage shortens the waves, which
  // helps as much as more HP.
  if (!process.env.SIM_NO_SCALES) {
    const danger = (st) => S.waveHurtAt(st, st.stage + 2) / S.dragonMaxHp(st);
    const now = danger(state);
    if (now >= 1) {
      let pick = null;
      for (const id of IDLE_CONFIG.upgradeOrder) {
        const cost = S.upgradeCost(id, state.upgrades[id], S.costDiscount(state), S.upgradeScale(state, id));
        const next = danger({ ...state, upgrades: { ...state.upgrades, [id]: state.upgrades[id] + 1 } });
        const gain = (Number.isFinite(now) ? now - next : Number.isFinite(next) ? 1e9 : 0) / cost;
        if (gain > 0 && (!pick || gain > pick.gain)) pick = { kind: "upgrade", id, n: 1, cost, gain };
      }
      // Companions add damage too (with x2 milestones): weigh them the same way.
      for (const el of S.clutchMates(state.element)) {
        if (!S.companionUnlocked(state, el)) continue;
        const level = S.companionLevel(state, el);
        const toMilestone = (S.nextCompanionMilestone(level) ?? level + 1) - level;
        for (const n of new Set([1, toMilestone])) {
          const cost = S.companionBulkCost(state, el, n);
          const next = danger({ ...state, companions: { ...state.companions, [el]: level + n } });
          const gain = (Number.isFinite(now) ? now - next : Number.isFinite(next) ? 1e9 : 0) / cost;
          if (gain > 0 && (!pick || gain > pick.gain)) pick = { kind: "companion", id: el, n, cost, gain };
        }
      }
      if (pick) return pick;
    }
  }
  const base = goldRate(state);
  let best = null;
  const consider = (opt, next) => {
    const value = (goldRate(next) - base) / opt.cost;
    if (!best || value > best.value) best = { ...opt, value };
  };
  for (const id of IDLE_CONFIG.upgradeOrder) {
    const cost = S.upgradeCost(id, state.upgrades[id], S.costDiscount(state), S.upgradeScale(state, id));
    consider({ kind: "upgrade", id, n: 1, cost }, { ...state, upgrades: { ...state.upgrades, [id]: state.upgrades[id] + 1 } });
  }
  for (const el of S.clutchMates(state.element)) {
    if (!S.companionUnlocked(state, el)) continue;
    const level = S.companionLevel(state, el);
    const toMilestone = (S.nextCompanionMilestone(level) ?? level + 1) - level;
    for (const n of new Set([1, toMilestone])) {
      const cost = S.companionBulkCost(state, el, n);
      consider({ kind: "companion", id: el, n, cost }, { ...state, companions: { ...state.companions, [el]: level + n } });
    }
  }
  return best;
}

// Evolution form: the option that gives the most gold/sec on the current
// (end-of-run) state, like a player picking what helps most right now.
// --form N forces option N at every Evolve (clamped), to compare paths.
const F = loadTs("idleForms");
const formArg = process.argv.indexOf("--form");
const forcedForm = formArg > 0 ? Number(process.argv[formArg + 1]) : null;
function pickForm(state) {
  const options = F.formOptions(state.element, state.evolvePath);
  if (forcedForm !== null) return Math.min(forcedForm, options.length - 1);
  let best = 0, bestRate = -1;
  for (const o of options) {
    const rate = goldRate({ ...state, evolvePath: [...state.evolvePath, o.index] });
    if (rate > bestRate) { bestRate = rate; best = o.index; }
  }
  return best;
}

function applyBuy(state, b) {
  return b.kind === "companion" ? S.buyCompanion(state, b.id, b.n) : S.buyUpgrade(state, b.id, b.n);
}

// Bought levels of each companion, as "a/b/c/d" in slot order.
function companionLevels(state) {
  return S.clutchMates(state.element).map((el) => S.companionLevel(state, el)).join("/");
}

// Live-pace value of a state: gold/sec, with a discount counted as gold saved.
function paceValue(state) {
  return goldRate(state) / (1 - S.costDiscount(state));
}

// Keep the offered relic that speeds live play most (offline-only relics score lowest).
// With all slots full, a new relic replaces the weakest equipped one if that helps.
// Judged on `midRun` (the finished run's stage and upgrades): right after an Evolve,
// stage-1 enemies die in so few hits that extra damage looks worthless.
function pickRelic(state, midRun) {
  const value = (s) => paceValue({ ...midRun, relics: s.relics, equippedRelics: s.equippedRelics });
  let best = null;
  for (const id of state.relicOffer) {
    let next = S.chooseRelic(state, id);
    if (!next.equippedRelics.includes(id)) {
      for (const out of next.equippedRelics) {
        const swapped = S.equipRelic(S.unequipRelic(next, out), id);
        if (value(swapped) > value(next)) next = swapped;
      }
    }
    if (!best || value(next) > value(best)) best = next;
  }
  return best;
}

// Start already hatched (the egg phase is untimed here), with the chosen egg boost levels.
const boostLevels = {};
for (const id of IDLE_CONFIG.egg.boostOrder) {
  boostLevels[id] = eggLevel === "max" ? IDLE_CONFIG.egg.boosts[id].maxLevel : Number(eggLevel);
}
const hatched = S.hatch({
  ...S.createIdleState(0),
  element: "fire",
  essenceEarned: IDLE_CONFIG.egg.hatchEssence,
  eggBoosts: boostLevels
});
if (hatched.phase !== "fight") throw new Error("sim could not hatch the egg");
console.log(`egg boosts: ${JSON.stringify(boostLevels)}${useRelics ? `, relics: best pick, average of ${SEEDS} runs` : ""}`);
if (lives > 0) {
  runLives();
  process.exit(0);
}

const rows = [];
for (let seed = 1; seed <= SEEDS; seed += 1) {
const rng = seeded(seed);
let state = hatched;
for (let t = 0; t < tiersToRun; t += 1) {
  let runTime = 0;
  while (!S.canEvolve(state)) {
    // Buy the best upgrade whenever it's affordable (waiting for it, not cheaper ones).
    for (let b = bestBuy(state); b && state.gold >= b.cost; b = bestBuy(state)) {
      state = applyBuy(state, b);
    }
    state = step(state);
    runTime += STEP;
    if (runTime > 6 * 3600) {
      console.log(`tier ${t}: no Evolve within 6h (stage ${state.stage})`);
      process.exit(1);
    }
  }
  const row = (rows[t] ??= { minutes: 0, stage: 0, relics: {} });
  row.minutes += runTime / 60 / SEEDS;
  row.stage += state.stage / SEEDS;
  row.upgrades = state.upgrades;
  row.companions = companionLevels(state);
  row.defeats = (row.defeats ?? 0) + (state.stats.defeats - (row.defeatsBefore ?? 0)) / SEEDS;
  for (const id of state.equippedRelics) row.relics[id] = (row.relics[id] ?? 0) + 1;
  const midRun = state;
  state = S.evolve(state, rng, pickForm(state));
  if (useRelics && state.relicOffer) state = pickRelic(state, midRun);
  else state = { ...state, relicOffer: null };
}
}

let total = 0;
console.log("tier  ->  next          minutes  total  stage  claw/tail/breath/quick/plunder/scales  companions  defeats" + (useRelics ? "  relics equipped (share of runs)" : ""));
rows.forEach((row, t) => {
  total += row.minutes;
  const u = row.upgrades;
  const relics = Object.entries(row.relics).map(([id, n]) => `${id} ${Math.round((n / SEEDS) * 100)}%`).join(", ");
  console.log(
    `${S.tierName(t).padEnd(12)} -> ${S.tierName(t + 1).padEnd(12)} ${row.minutes.toFixed(1).padStart(6)}  ${total.toFixed(1).padStart(6)}  ${String(Math.round(row.stage)).padStart(5)}  ${[u.claws, u.tail, u.breath, u.quickening, u.plunder, u.scales].map((x) => Math.round(x ?? 0)).join("/").padEnd(22)}  ${row.companions.padEnd(10)}  ${String(Math.round(row.defeats ?? 0)).padStart(7)}${useRelics ? "  " + relics : ""}`
  );
});

// ---------- Lives (Rebirth) ----------

function buyAll(state) {
  for (let b = bestBuy(state); b && state.gold >= b.cost; b = bestBuy(state)) state = applyBuy(state, b);
  return state;
}

// Dragon Hoard plan for an idle player: spend the whole pouch after each
// Rebirth. Starborn first while it will pay back before the sim ends, then
// the cheapest of Deep Pockets / Dragon Might / Swift Evolve.
function useHoard() { return process.argv.includes("--hoard"); }

function buyHoard(state, livesLeft) {
  for (;;) {
    const sb = S.hoardCost(state, "starborn");
    if (sb <= S.starscalePouch(state) && sb < livesLeft) { state = S.buyHoard(state, "starborn"); continue; }
    let best = null;
    for (const id of ["deepPockets", "dragonMight", "swiftEvolve"]) {
      const cost = S.hoardCost(state, id);
      if (cost <= S.starscalePouch(state) && (!best || cost < best.cost)) best = { id, cost };
    }
    if (!best) return state;
    state = S.buyHoard(state, best.id);
  }
}

function runLives() {
  const PUSH_LIMIT = 120; // seconds without a Starscale gain before Rebirthing
  const results = [];
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    const rng = seeded(seed);
    let state = hatched;
    for (let life = 0; life < lives; life += 1) {
      const r = (results[life] ??= { evolveMin: 0, ancientMin: 0, stage: 0, gain: 0, starscale: 0 });
      let time = 0;
      // Evolves up to Ancient.
      while (state.tier < MAX_TIER) {
        while (!S.canEvolve(state)) {
          state = step(buyAll(state));
          time += STEP;
          if (time > 12 * 3600) throw new Error(`life ${life + 1}: stuck at tier ${state.tier} stage ${state.stage}`);
        }
        const midRun = state;
        state = S.evolve(state, rng, pickForm(state));
        if (state.relicOffer) state = pickRelic(state, midRun);
      }
      r.evolveMin += time / 60 / SEEDS;
      // Ancient: push for Starscale.
      let ancient = 0;
      let sinceGain = 0;
      let lastGain = 0;
      while (true) {
        state = step(buyAll(state));
        ancient += STEP;
        sinceGain += STEP;
        const gain = S.starscaleGain(state);
        if (gain > lastGain) { lastGain = gain; sinceGain = 0; }
        if (S.canRebirth(state) && sinceGain > PUSH_LIMIT) break;
        if (ancient > 12 * 3600) { if (process.env.SIM_DEBUG) console.log(JSON.stringify({ hp: S.dragonMaxHp(state), hurt: S.waveHurtAt(state, state.stage + 1), up: state.upgrades, comp: state.companions, gold: state.gold, relics: state.equippedRelics, path: state.evolvePath, waveT: S.waveTime(state), retreated: state.retreated })); throw new Error(`life ${life + 1}: Ancient never reached Rebirth (stage ${state.stage}, ${state.stats.defeats} defeats)`); }
      }
      r.ancientMin += ancient / 60 / SEEDS;
      r.stage += state.stage / SEEDS;
      r.waveT = (r.waveT ?? 0) + S.waveTime(state) / SEEDS;
      r.gain += S.starscaleGain(state) / SEEDS;
      const midRun = state;
      state = S.rebirth(state, rng);
      if (state.relicOffer) state = pickRelic(state, midRun);
      if (useHoard()) state = buyHoard(state, lives - life - 1);
      r.starscale += state.starscale / SEEDS;
      r.hoard = state.hoard;
    }
  }
  console.log("life  depth  to Ancient  at Ancient  life total  rebirth stage  +starscale  starscale after");
  if (useHoard()) console.log("hoard at the end:", JSON.stringify(results[results.length - 1].hoard));
  results.forEach((r, i) => {
    console.log(
      `${String(i + 1).padStart(4)}  ${String(i).padStart(5)}  ${r.evolveMin.toFixed(1).padStart(10)}  ${r.ancientMin.toFixed(1).padStart(10)}  ${(r.evolveMin + r.ancientMin).toFixed(1).padStart(10)}  ${r.stage.toFixed(0).padStart(13)} (wave ${r.waveT.toFixed(1)}s)  ${r.gain.toFixed(1).padStart(10)}  ${r.starscale.toFixed(1).padStart(15)}`
    );
  });
}
