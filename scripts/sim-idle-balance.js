// Idle-core balance sim: a perfect-buying player, run through the real
// src/idle/idleState.ts rules. Prints minutes to each Evolve.
//
//   node scripts/sim-idle-balance.js            (all tiers)
//   node scripts/sim-idle-balance.js --tiers 1  (first Evolve only)
//   node scripts/sim-idle-balance.js --egg max  (egg boosts at max level; default 0)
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
const { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig");

const tiersArg = process.argv.indexOf("--tiers");
const tiersToRun = tiersArg > 0 ? Number(process.argv[tiersArg + 1]) : MAX_TIER;
const STEP = 0.1; // seconds
const eggArg = process.argv.indexOf("--egg");
const eggLevel = eggArg > 0 ? process.argv[eggArg + 1] : "0";

// Gold per second at the current stage if a fresh enemy were fought.
function goldRate(state) {
  return S.killReward(state) / S.killTime(state);
}

// Greedy: buy whichever affordable upgrade adds the most gold/sec per gold spent.
function bestBuy(state) {
  const base = goldRate(state);
  let best = null;
  for (const id of IDLE_CONFIG.upgradeOrder) {
    const cost = S.upgradeCost(id, state.upgrades[id]);
    const next = { ...state, upgrades: { ...state.upgrades, [id]: state.upgrades[id] + 1 } };
    const value = (goldRate(next) - base) / cost;
    if (!best || value > best.value) best = { id, cost, value };
  }
  return best;
}

// Start already hatched (the egg phase is untimed here), with the chosen egg boost levels.
const boostLevels = {};
for (const id of IDLE_CONFIG.egg.boostOrder) {
  boostLevels[id] = eggLevel === "max" ? IDLE_CONFIG.egg.boosts[id].maxLevel : Number(eggLevel);
}
let state = S.hatch({
  ...S.createIdleState(0),
  element: "fire",
  essenceEarned: IDLE_CONFIG.egg.hatchEssence,
  eggBoosts: boostLevels
});
if (state.phase !== "fight") throw new Error("sim could not hatch the egg");
console.log(`egg boosts: ${JSON.stringify(boostLevels)}`);
let total = 0;
console.log("tier  ->  next          minutes  total  stage  claws/quick/plunder");
for (let t = 0; t < tiersToRun; t += 1) {
  let runTime = 0;
  while (!S.canEvolve(state)) {
    // Buy the best upgrade whenever it's affordable (waiting for it, not cheaper ones).
    for (let b = bestBuy(state); b && state.gold >= b.cost; b = bestBuy(state)) {
      state = S.buyUpgrade(state, b.id);
    }
    state = S.advance(state, STEP).state;
    runTime += STEP;
    if (runTime > 6 * 3600) {
      console.log(`tier ${t}: no Evolve within 6h (stage ${state.stage})`);
      process.exit(1);
    }
  }
  total += runTime;
  const u = state.upgrades;
  console.log(
    `${S.tierName(t).padEnd(12)} -> ${S.tierName(t + 1).padEnd(12)} ${(runTime / 60).toFixed(1).padStart(6)}  ${(total / 60).toFixed(1).padStart(6)}  ${String(state.stage).padStart(5)}  ${u.claws}/${u.quickening}/${u.plunder}`
  );
  state = S.evolve(state);
}
