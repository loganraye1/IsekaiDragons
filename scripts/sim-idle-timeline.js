// Long-timeline sim: one player over months of game time, on the routine the
// game is tuned for. Runs the real src/idle rules (transpiled in memory).
//
//   node scripts/sim-idle-timeline.js              (until the first Rebirth or --days)
//   node scripts/sim-idle-timeline.js --days 30    (stop after 30 days)
//   node scripts/sim-idle-timeline.js --lives 3 --days 400  (Rebirth and play on: milestones per life)
//   SIM_SEEDS=3 node scripts/sim-idle-timeline.js  (average over seeds; default 1)
//   node scripts/sim-idle-timeline.js --trace --stop 1   (the first session, minute by minute)
//
// The routine:
//   - First session: plays 1 hour straight from hatching (buys as gold comes in).
//   - Then 4 check-ins a day (8:00, 12:30, 18:00, 22:00), 8 minutes each:
//     claim the daily gift and bounties, buy upgrades and companions, forge
//     and equip gear, spend Shards, Evolve or Rebirth when ready.
//   - Between check-ins the game is closed: offline time at offlineRate, up to
//     the offline cap.
// Prints when each milestone came (days) and a daily log of stage, Forge and gear.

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
  mod.require = (request) => (request.startsWith("./") ? loadTs(request.slice(2)) : request === "../content" ? loadTs("../content") : require(request));
  mod._compile(outputText, file);
  return mod.exports;
}

const S = loadTs("idleState");
const T = loadTs("idleTalents");
const { IDLE_CONFIG, MAX_TIER } = loadTs("idleConfig");
const A = loadTs("idleAchievements");
const B = loadTs("idleBounties");
const D = loadTs("idleDaily");
const Gr = loadTs("idleGear");
const F = loadTs("idleForms");
const Dg = loadTs("idleDungeon");

// SIM_SET='{"evolve.thresholds":[9000,1e6,1e8,1e10],"gear.ore.boss":0.05}' overrides
// config values for a run (dotted paths into IDLE_CONFIG), to try numbers fast.
if (process.env.SIM_SET) {
  for (const [key, value] of Object.entries(JSON.parse(process.env.SIM_SET))) {
    const parts = key.split(".");
    let o = IDLE_CONFIG;
    for (const k of parts.slice(0, -1)) o = o[k];
    o[parts[parts.length - 1]] = value;
  }
}

const arg = (name, dflt) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? Number(process.argv[i + 1]) : dflt;
};
const MAX_DAYS = arg("--days", 200);
const STOP_AFTER = arg("--stop", Infinity); // stop after this many milestones
const LIVES = arg("--lives", 1); // Rebirth this many times (1: stop at the first Rebirth)
const SEEDS = Number(process.env.SIM_SEEDS ?? 1);
const QUIET = process.argv.includes("--quiet");
// --trace: the first session minute by minute (stage, gold earned, upgrades).
const TRACE = process.argv.includes("--trace");
const DAY = 86400;
const CHECKINS = [8 * 3600, 12.5 * 3600, 18 * 3600, 22 * 3600];
const CHECKIN_SECONDS = 8 * 60;
const FIRST_SESSION = 3600;
const START = 18 * 3600; // the first session starts at 18:00 on day 0

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Player choices (the same as the balance sim) ----------

function goldRate(state) {
  return S.killReward(state) / S.killTime(state);
}

function bestBuy(state) {
  const danger = (st) => Math.max(S.waveHurtAt(st, st.stage + 1), S.waveHurtAt(st, st.stage + 2)) / S.dragonMaxHp(st);
  const now = danger(state);
  if (now >= 1) {
    let pick = null;
    for (const id of IDLE_CONFIG.upgradeOrder) {
      const cost = S.upgradeCost(id, state.upgrades[id], S.costDiscount(state), S.upgradeScale(state, id));
      const next = danger({ ...state, upgrades: { ...state.upgrades, [id]: state.upgrades[id] + 1 } });
      const gain = (Number.isFinite(now) ? now - next : Number.isFinite(next) ? 1e9 : 0) / cost;
      if (gain > 0 && (!pick || gain > pick.gain)) pick = { kind: "upgrade", id, n: 1, cost, gain };
    }
    if (pick) return pick;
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
  return best;
}

// Gold spent on each upgrade and on companions (for the spending split in the report).
let SPENT = {};
// Spirits: spend essence on the lowest-level unlocked spirit, as long as it lasts.
function spendEssence(state) {
  for (let guard = 0; guard < 1000; guard += 1) {
    const open = S.clutchMates(state.element).filter((el) => S.companionUnlocked(state, el));
    if (open.length === 0) break;
    const el = open.sort((x, y) => S.companionLevel(state, x) - S.companionLevel(state, y))[0];
    const next = S.buyCompanion(state, el, 1);
    if (next === state) break;
    state = next;
  }
  return state;
}

// Talents: each point on the first talent in this order that can be learned
// (a Claw-first build that picks up the crowd talents as rows open).
const TALENT_PLAN = ["sharpClaws", "rend", "execute", "bloodlust", "thickHide", "hotBreath", "quickCharge", "burningGround", "dreadRoar", "heavyTail", "scaledWall", "corneredFury", "wideSweep", "quickTail", "emberAura"];
function spendTalents(state) {
  for (let guard = 0; guard < 60; guard += 1) {
    const id = TALENT_PLAN.find((t) => T.canLearn(state.talents, t));
    if (!id) break;
    state = S.learnTalent(state, id);
  }
  return state;
}

function buyAll(state) {
  state = spendEssence(state);
  state = spendTalents(state);
  for (let b = bestBuy(state), guard = 0; b && state.gold >= b.cost && guard < 20000; b = bestBuy(state), guard += 1) {
    const key = b.kind === "companion" ? "comp" : b.id;
    SPENT[key] = (SPENT[key] ?? 0) + b.cost;
    state = b.kind === "companion" ? S.buyCompanion(state, b.id, b.n) : S.buyUpgrade(state, b.id, b.n);
  }
  return state;
}

function pickForm(state) {
  let best = 0, bestRate = -1;
  for (const o of F.formOptions(state.element, state.evolvePath)) {
    const rate = goldRate({ ...state, evolvePath: [...state.evolvePath, o.index] });
    if (rate > bestRate) { bestRate = rate; best = o.index; }
  }
  return best;
}

function paceValue(state) {
  return goldRate(state) / (1 - S.costDiscount(state));
}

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

// Gear: forge everything, keep a piece when it can become better than the one
// in its slot (score at max level), then spend Shards on the cheapest level-up.
function useForge(state, rng) {
  while (Gr.canForge(state)) {
    state = Gr.forgeGear(state, rng);
    const offer = state.forge.offer;
    const current = state.gear[offer.slot];
    state = !current || Gr.gearPotential(offer) > Gr.gearPotential(current) ? Gr.equipOffer(state) : Gr.salvageOffer(state);
  }
  for (;;) {
    let best = null;
    for (const [slot, p] of Object.entries(state.gear)) {
      const cost = Gr.upgradeCost(p);
      if (Number.isFinite(cost) && cost <= state.forge.shards && (!best || cost < best.cost)) best = { slot, cost };
    }
    if (!best) return state;
    state = Gr.upgradeGear(state, best.slot);
  }
}

// ---------- Egg stats, temperament, dungeons ----------

// The egg essence, spent as a player focused on damage would: Might 3, then Fortune 2, then a level of each other stat.
const EGG_PLAN = ["might", "might", "might", "fortune", "fortune", "vitality", "swiftness", "instinct"];
function shapeEgg(state) {
  if (state.temperament === null && S.temperamentDue(state)) state = S.setTemperament(state, "striker");
  if (!S.eggStatsOpen(state)) return state;
  for (const id of EGG_PLAN) {
    const next = S.buyEggBoost(state, id);
    if (next !== state) state = next;
  }
  return state;
}

// Dungeons (SIM_DUNGEONS=0 to leave them out): every key, on the newest dungeon
// not cleared yet (else the newest), taking the first door and the first skill.
const DUNGEONS = process.env.SIM_DUNGEONS !== "0";
const SIM_EPOCH = Date.UTC(2027, 0, 4, 0, 0, 0);
const DUNGEON_LOG = { runs: 0, clears: 0, firstTries: 0, firstWins: 0 };
const TRIED = new Set(); // dungeons tried this run (cleared at each seed)
function runDungeons(state, clock, rng) {
  if (!DUNGEONS) return state;
  const now = SIM_EPOCH + clock * 1000;
  for (let k = 0; k < 10; k += 1) {
    const d = Dg.dungeonNow(state, now);
    if (d.keys < 1) break;
    const open = Dg.allDungeons().filter((x) => Dg.dungeonUnlocked(state, x.id));
    if (!open.length) break;
    const fresh = open.filter((x) => !(d.cleared[x.id] > 0));
    const pick = (fresh.length ? fresh : open)[(fresh.length ? fresh : open).length - 1];
    const first = !TRIED.has(pick.id);
    TRIED.add(pick.id);
    const started = Dg.startRun(state, pick.id, now, Math.floor(rng() * 2 ** 31));
    if (!started) break;
    state = started;
    DUNGEON_LOG.runs += 1;
    if (first) DUNGEON_LOG.firstTries += 1;
    for (let step = 0; step < 200; step += 1) {
      const run = state.dungeon.run;
      if (!run) break;
      if (run.result) {
        if (run.result === "won") { DUNGEON_LOG.clears += 1; if (first) DUNGEON_LOG.firstWins += 1; }
        if (first && process.argv.includes("--dungeons")) console.log(`  first try ${pick.id.padEnd(8)} tier ${state.tier} stage ${state.stage}: ${run.result} at room ${run.room + 1}/${run.rooms.length}, hp ${Math.round(run.hp * 100)}%`);
        state = Dg.endRun(state);
        break;
      }
      if (run.offer) { state = Dg.pickSkill(state, run.offer[0]); continue; }
      const room = Dg.currentRoom(run);
      state = Array.isArray(room) ? Dg.chooseDoor(state, 0) : Dg.enterRoom(state).state;
    }
  }
  return state;
}

// ---------- The routine ----------

function settle(state) {
  return A.claimAchievements(B.refreshBounties(state)).state;
}

function run(seed) {
  const rng = seeded(seed);
  TRIED.clear();
  let state = S.hatch({ ...S.chooseEgg(S.createIdleState(0), "fire"), essenceEarned: IDLE_CONFIG.egg.hatchEssence });
  let clock = START; // seconds since day 0, 00:00
  const milestones = [];
  const daily = [];
  let lastDay = -1;

  const doCheckIn = () => {
    const today = `d${Math.floor(clock / DAY)}`;
    if (D.dailyReady(state, today)) state = D.claimDaily(state, today);
    for (let i = 0; i < (state.bounties ?? []).length; i += 1) state = B.claimBounty(state, i);
    state = useForge(state, rng);
    state = shapeEgg(state);
    state = runDungeons(state, clock, rng);
    for (let guard = 0; guard < 6; guard += 1) {
      if (S.canEvolve(state)) {
        const midRun = state;
        state = S.evolve(state, rng, pickForm(state));
        if (state.relicOffer) state = pickRelic(state, midRun);
        milestones.push({ what: `${state.depth > 0 ? `Life ${state.depth + 1}: ` : ""}Evolve to ${S.tierName(state.tier)}`, day: clock / DAY, stage: midRun.stage });
        if (milestones.length >= STOP_AFTER) return true;
        continue;
      }
      if (state.tier >= MAX_TIER && S.canRebirth(state)) {
        const n = state.depth + 1;
        milestones.push({ what: n === 1 ? "First Rebirth possible" : `Rebirth ${n}`, day: clock / DAY, stage: state.stage });
        if (n >= LIVES) return true;
        const before = state;
        state = S.rebirth(state, rng);
        if (state.relicOffer) state = pickRelic(state, before);
        continue;
      }
      break;
    }
    state = buyAll(state);
    return false;
  };

  // Plays `seconds` with the game open, buying as gold comes in.
  const playOpen = (seconds, every) => {
    for (let t = 0; t < seconds; t += every) {
      state = settle(S.advance(buyAll(shapeEgg(state)), every).state);
      clock += every;
      if (TRACE && seconds === FIRST_SESSION && (t + every) % 60 === 0) {
        const u = state.upgrades;
        console.log(`min ${String((t + every) / 60).padStart(2)}  stage ${String(state.stage).padStart(3)}  earned ${state.goldEarnedThisRun.toExponential(2)}  rate ${goldRate(state).toExponential(2)}/s  claws ${u.claws} tail ${u.tail} breath ${u.breath} scales ${u.scales ?? 0} ${state.retreated ? "FARMING" : ""}`);
      }
      // An Evolve that comes up while playing is taken right away.
      if (S.canEvolve(state) && doCheckIn()) return true;
    }
    return false;
  };

  // First session
  if (doCheckIn()) return { milestones, daily };
  if (playOpen(FIRST_SESSION, 2)) return { milestones, daily };
  if (doCheckIn()) return { milestones, daily };

  for (let guard = 0; guard < MAX_DAYS * 5 + 10; guard += 1) {
    // Closed until the next check-in.
    const dayStart = Math.floor(clock / DAY) * DAY;
    let next = CHECKINS.map((c) => dayStart + c).find((c) => c > clock + 1);
    if (next === undefined) next = dayStart + DAY + CHECKINS[0];
    const away = next - clock;
    const counted = Math.min(away, S.offlineCapMs(state) / 1000) * S.offlineRate(state);
    state = settle(S.advance(state, counted).state);
    clock = next;
    if (clock / DAY > MAX_DAYS) break;
    // Check in.
    if (process.argv.includes("--checkins")) {
      const u = state.upgrades;
      console.log(`day ${(clock / DAY - START / DAY).toFixed(2).padStart(6)}  tier ${state.tier}  stage ${String(state.stage).padStart(4)}  best ${String(state.stats.bestStage).padStart(4)}  gold ${state.gold.toExponential(1)}  claws ${u.claws} tail ${u.tail} breath ${u.breath} scales ${u.scales ?? 0}  defeats ${state.stats.defeats ?? 0}${state.retreated ? "  FARMING" : ""}`);
    }
    if (doCheckIn()) break;
    if (playOpen(CHECKIN_SECONDS, 10)) break;
    if (doCheckIn()) break;
    const day = Math.floor(clock / DAY);
    if (day !== lastDay && clock - dayStart >= CHECKINS[3]) {
      lastDay = day;
      daily.push({
        day,
        tier: state.tier,
        stage: state.stage,
        best: state.stats.bestStage,
        forge: Gr.forgeLevel(state),
        forged: state.stats.gearForged,
        gear: Object.values(state.gear).map((p) => `${"CURELx"[p.rarity]}${p.level}`).join(" "),
        spent: { ...SPENT },
        levels: (() => {
          // Dragon share: the dragon's own damage over a wave's attack rotation vs the companions'.
          const L = S.loadout(state), { breathEvery, tailEvery, tailTargets, waveSize } = IDLE_CONFIG.combat;
          let own = 0, comp = 0;
          const per = 40, br = L.breath > 0 ? per / breathEvery : 0, tl = L.tail > 0 ? per / tailEvery : 0;
          own = (per - br - tl) * L.claw + tl * L.tail * Math.min(tailTargets, 3) + br * L.breath * 3;
          comp = per * L.assist;
          const sp = S.clutchMates(state.element).map((el) => S.companionLevel(state, el)).join("/");
          return `C${state.upgrades.claws} T${state.upgrades.tail ?? 0} B${state.upgrades.breath ?? 0} dragon ${Math.round((own / (own + comp)) * 100)}% spirits ${sp} essence ${Math.round(state.stats.spiritEssenceEarned ?? 0)} stones ${state.shop?.earned ?? 0}`;
        })(),
        defeats: state.stats.defeats,
        jewels: Object.entries((state.treasure && state.treasure.jewels) || {}).map(([k, v]) => `${k[0]}${v}`).join(" "),
        ore: state.stats.oreEarned,
        level: T.dragonLevel(state.talents)
      });
    }
  }
  return { milestones, daily };
}

const t0 = Date.now();
const all = [];
for (let seed = 1; seed <= SEEDS; seed += 1) { SPENT = {}; all.push(run(seed)); }
const fmt = (d) => (d < 1 ? `${(d * 24).toFixed(1)}h` : `${d.toFixed(1)}d`);
console.log(`routine: 1h first session, then 4 check-ins a day; offline ${Math.round(IDLE_CONFIG.offline.rateMultiplier * 100)}% up to ${IDLE_CONFIG.offline.maxMs / 3600000}h; ${SEEDS} seed(s)`);
console.log("milestone                      when (from hatching)   stage");
if (DUNGEONS) console.log(`dungeons: ${DUNGEON_LOG.runs} runs, ${DUNGEON_LOG.clears} cleared; first tries ${DUNGEON_LOG.firstWins}/${DUNGEON_LOG.firstTries} (all seeds)`);
const names = [...new Set(all.flatMap((r) => r.milestones.map((m) => m.what)))];
for (const name of names) {
  const hits = all.map((r) => r.milestones.find((m) => m.what === name)).filter(Boolean);
  const day = hits.reduce((a, m) => a + m.day, 0) / hits.length - START / DAY;
  const stage = hits.reduce((a, m) => a + m.stage, 0) / hits.length;
  console.log(`${name.padEnd(30)} ${fmt(day).padStart(8)}${hits.length < all.length ? ` (${hits.length}/${all.length} runs)` : ""}           ${stage.toFixed(0).padStart(5)}`);
}
if (!QUIET) {
  console.log("\nday  tier  stage  best  forge  forged  ore/day  defeats  gear (rarity C/U/R/E/L + level)  jewels");
  const log = all[0].daily;
  const show = log.filter((d, i) => d.day <= 7 || d.day % 7 === 0 || i === log.length - 1);
  for (const d of show) {
    const i = log.indexOf(d);
    const perDay = i > 0 ? (d.ore - log[i - 1].ore) / Math.max(1, d.day - log[i - 1].day) : d.ore;
    console.log(`${String(d.day).padStart(3)}  ${String(d.tier).padStart(4)}  ${String(d.stage).padStart(5)}  ${String(d.best).padStart(4)}  ${String(d.forge).padStart(5)}  ${String(d.forged).padStart(6)}  ${perDay.toFixed(0).padStart(7)}  ${String(d.defeats).padStart(7)}  ${d.gear}  ${d.jewels}  Lv${d.level}`);
    if (process.argv.includes("--spend")) {
      const prev = i > 0 ? log[i - 1].spent : {};
      const delta = Object.fromEntries(Object.keys(d.spent).map((k) => [k, d.spent[k] - (prev[k] ?? 0)]));
      const tot = Object.values(delta).reduce((a, b) => a + b, 0) || 1;
      console.log(`     ${d.levels}  spend: ${Object.entries(delta).filter(([, v]) => v / tot >= 0.005).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / tot) * 100)}%`).join(" ")}`);
    }
  }
}
console.log(`(${((Date.now() - t0) / 1000).toFixed(0)}s)`);
