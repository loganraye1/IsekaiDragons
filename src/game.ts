import { adventureNodes, dragonForms, encounters, quests, shopItems } from "./content";

declare const __DEV__: boolean;
import { BALANCE } from "./balance";
import {
  AchievementId,
  ActiveSkillSummary,
  AreaId,
  AutoBattleState,
  AdventureDifficultyId,
  AdventureNode,
  AdventureReward,
  AdventureRewardBundle,
  AdventureRun,
  BattleResult,
  DragonElement,
  DragonSkillDraft,
  DragonPathId,
  DragonStage,
  DragonState,
  Encounter,
  DailyGoalId,
  DailyGoalState,
  EquipmentBonusType,
  EquipmentItem,
  EquipmentRarity,
  EquipmentSlot,
  EvolutionTraitId,
  OfflineRewardBundle,
  StoryCard,
  FireStarterAdventureMilestone,
  GameAction,
  GameSettings,
  GameState,
  IdleQuestId,
  JourneyEventEffect,
  JourneyEventEffectType,
  JourneyEventId,
  PlaytestNote,
  ProductiveWorkNowSlice,
  ProcSkill,
  Stats,
  SupportingSystemRecommendation,
  TreasureRarity,
  TreasureId,
  RunCard,
  RunCardRarity,
  RunLevel,
  StatusEffect,
  StatusLogEntry
} from "./types";

const baseStats: Stats = {
  attack: 12,
  health: 95,
  defense: 5,
  speed: 5,
  block: 6,
  dodge: 5,
  critChance: 8,
  critDamage: 150
};

const defaultSettings: GameSettings = {
  hapticsEnabled: true,
  reducedMotion: false,
  numberFormat: "compact"
};

const ENERGY_MAX = 25;
export const ENERGY_RUN_COST = 5;
const ENERGY_REGEN_MS = 360_000; // +1 per 6 min
const ENERGY_DAILY_REFILL = 25;

export function getEnergyRegenMinutesLeft(state: GameState, now = Date.now()): number {
  const elapsed = Math.max(0, now - (state.lastEnergyAt ?? now));
  const msIntoTick = elapsed % ENERGY_REGEN_MS;
  return Math.ceil((ENERGY_REGEN_MS - msIntoTick) / 60_000);
}

export function getEffectiveEnergy(state: GameState, now = Date.now()): number {
  const elapsed = Math.max(0, now - (state.lastEnergyAt ?? now));
  const ticks = Math.floor(elapsed / ENERGY_REGEN_MS);
  return Math.min(state.energyMax ?? ENERGY_MAX, (state.energy ?? ENERGY_MAX) + ticks);
}

function applyEnergyRegen(state: GameState, now = Date.now()): GameState {
  const elapsed = Math.max(0, now - (state.lastEnergyAt ?? now));
  const ticks = Math.floor(elapsed / ENERGY_REGEN_MS);
  if (ticks === 0) return state;
  const energyMax = state.energyMax ?? ENERGY_MAX;
  const newEnergy = Math.min(energyMax, (state.energy ?? energyMax) + ticks);
  const newLastEnergyAt = (state.lastEnergyAt ?? now) + ticks * ENERGY_REGEN_MS;
  return { ...state, energy: newEnergy, lastEnergyAt: newLastEnergyAt };
}

function deductEnergy(state: GameState, amount: number): GameState {
  return { ...state, energy: Math.max(0, (state.energy ?? 0) - amount) };
}

function refundEnergy(state: GameState, amount: number): GameState {
  const energyMax = state.energyMax ?? ENERGY_MAX;
  return { ...state, energy: Math.min(energyMax, (state.energy ?? 0) + amount) };
}

export function getHighestClearedDifficultyId(state: GameState): AdventureDifficultyId | null {
  for (let i = adventureDifficultyOrder.length - 1; i >= 0; i--) {
    const id = adventureDifficultyOrder[i];
    if (id && (state.adventureCompletions?.[id] ?? 0) > 0) return id;
  }
  return null;
}

export const dragonSkillDrafts: DragonSkillDraft[] = [
  {
    id: "fire-ember-aegis",
    archetype: "fire",
    elementFocus: "fire",
    roleFocus: "guardian",
    name: "Ember Aegis",
    trigger: "When you block",
    effect: "Bank flame into a shield pulse that scorches attackers while softening the blow.",
    synergy: "Best with defense, block, health, and fire guardian mitigation.",
    pathPayoff: "Guardian payoff: makes fire wardens feel like burning shields that punish enemy contact.",
    activeBonus: { damageMultiplier: 1.03, damageReduction: 0.07, combatEffect: "+3% damage / +7% mitigation from Ember Aegis burn-shield" },
    statHooks: ["defense", "block", "health"]
  },
  {
    id: "fire-overheat",
    archetype: "fire",
    elementFocus: "fire",
    roleFocus: "raider",
    name: "Overheat Fang",
    trigger: "After a CRIT",
    effect: "Next breath hit burns hotter and gains bonus attack scaling.",
    synergy: "Best with crit chance, crit damage, and raider path burst.",
    pathPayoff: "Raider payoff: turns the high-offense fire evolution path into explosive crit breath chains.",
    activeBonus: { damageMultiplier: 1.1, damageReduction: 0, combatEffect: "+10% damage from Overheat Fang crit-breath pressure" },
    statHooks: ["attack", "critChance", "critDamage"]
  },
  {
    id: "fire-sunscale-read",
    archetype: "ancient",
    elementFocus: "fire",
    roleFocus: "mystic",
    name: "Sunscale Read",
    trigger: "Every third combat round",
    effect: "Read heat shimmer patterns to rotate between bite pressure and ember guard.",
    synergy: "Best with attack, defense, and tempo-focused fire mystic builds.",
    pathPayoff: "Mystic payoff: lets fire sages trade burst for predictive pressure and safer rotations.",
    activeBonus: { damageMultiplier: 1.06, damageReduction: 0.025, combatEffect: "+6% damage / +2.5% mitigation from Sunscale Read prediction" },
    statHooks: ["attack", "defense", "speed"]
  },
  {
    id: "frost-glacier-guard",
    archetype: "frost",
    elementFocus: "water",
    roleFocus: "guardian",
    name: "Glacier Guard",
    trigger: "When you block",
    effect: "Gain a frost shell that softens the next enemy strike.",
    synergy: "Best with defense, block, and guardian path mitigation.",
    pathPayoff: "Guardian payoff: converts water shield evolutions into repeatable damage smoothing.",
    activeBonus: { damageMultiplier: 1.015, damageReduction: 0.08, combatEffect: "+1.5% damage / +8% mitigation from Glacier Guard frost shell" },
    statHooks: ["defense", "block", "health"]
  },
  {
    id: "water-storm-surge",
    archetype: "storm",
    elementFocus: "water",
    roleFocus: "raider",
    name: "Surge Rush Combo",
    trigger: "After a speed tempo proc",
    effect: "Chain a second short surf slash before the enemy fully recovers.",
    synergy: "Best with speed, attack, and dodge to keep pressure moving.",
    pathPayoff: "Raider payoff: turns water raiders into fast combo evolutions that win through tempo.",
    activeBonus: { damageMultiplier: 1.07, damageReduction: 0.015, combatEffect: "+7% damage / +1.5% mitigation from Surge Rush combo tempo" },
    statHooks: ["speed", "attack", "dodge"]
  },
  {
    id: "storm-afterimage",
    archetype: "storm",
    elementFocus: "water",
    roleFocus: "mystic",
    name: "Afterimage Dive",
    trigger: "When you dodge",
    effect: "Counter with a fast wing slash before the next breath.",
    synergy: "Best with speed, dodge, and tempo-focused paths.",
    pathPayoff: "Mystic payoff: rewards water tempo evolutions with dodge-to-counter turns.",
    activeBonus: { damageMultiplier: 1.045, damageReduction: 0.045, combatEffect: "+4.5% damage / +4.5% mitigation from Afterimage Dive counters" },
    statHooks: ["speed", "dodge", "attack"]
  },
  {
    id: "gold-hoardflare",
    archetype: "gold",
    elementFocus: "earth",
    roleFocus: "guardian",
    name: "Hoardflare Dividend",
    trigger: "After earning treasure or equipment",
    effect: "Briefly boosts battle rewards and crit damage sparkle.",
    synergy: "Best with treasure drops, crit damage, and hoard progression.",
    pathPayoff: "Guardian payoff: lets earth hoard-build evolutions snowball safely after loot drops.",
    activeBonus: { damageMultiplier: 1.04, damageReduction: 0.05, combatEffect: "+4% damage / +5% mitigation from Hoardflare Dividend treasure guard" },
    statHooks: ["critDamage", "attack", "health"]
  },
  {
    id: "earth-crystal-break",
    archetype: "shadow",
    elementFocus: "earth",
    roleFocus: "raider",
    name: "Crystal Break",
    trigger: "Opening hit of a battle",
    effect: "Drive gem claws through armor for a sharper first strike.",
    synergy: "Best with attack, crit damage, and braced raider builds.",
    pathPayoff: "Raider payoff: makes earth raiders feel like armor-breaking bruisers instead of fragile glass cannons.",
    activeBonus: { damageMultiplier: 1.09, damageReduction: 0.02, combatEffect: "+9% damage / +2% mitigation from Crystal Break armor pierce" },
    statHooks: ["attack", "critDamage", "defense"]
  },
  {
    id: "ancient-rune-cycle",
    archetype: "ancient",
    elementFocus: "earth",
    roleFocus: "mystic",
    name: "Ancient Rune Cycle",
    trigger: "Every third combat round",
    effect: "Cycles between attack, block, and dodge blessings.",
    synergy: "Best with balanced mystic builds that use every combat stat.",
    pathPayoff: "Mystic payoff: makes earth root evolutions rotate offense, mitigation, and avoidance.",
    activeBonus: { damageMultiplier: 1.055, damageReduction: 0.035, combatEffect: "+5.5% damage / +3.5% mitigation from Ancient Rune Cycle rotation" },
    statHooks: ["attack", "block", "dodge"]
  },
  {
    id: "light-halo-guard",
    archetype: "gold",
    elementFocus: "light",
    roleFocus: "guardian",
    name: "Halo Guard",
    trigger: "When you block or fall below half HP",
    effect: "Raise a warm halo shield that softens the blow and makes protection readable.",
    synergy: "Best with health, block, defense, and Light guardian sustain.",
    pathPayoff: "Guardian payoff: turns Light protectors into visible shield-and-heal dragons instead of vague support.",
    activeBonus: { damageMultiplier: 1.025, damageReduction: 0.085, combatEffect: "+2.5% damage / +8.5% mitigation from Halo Guard radiance" },
    statHooks: ["health", "block", "defense"]
  },
  {
    id: "light-sunbeam-lance",
    archetype: "gold",
    elementFocus: "light",
    roleFocus: "raider",
    name: "Sunbeam Lance",
    trigger: "After a CRIT",
    effect: "Focus a second beam through the crit spark for a clean piercing hit.",
    synergy: "Best with attack, crit chance, crit damage, and speed.",
    pathPayoff: "Raider payoff: makes Light damage feel precise, flashy, and heroic instead of soft.",
    activeBonus: { damageMultiplier: 1.085, damageReduction: 0.01, combatEffect: "+8.5% damage / +1% mitigation from Sunbeam Lance crit focus" },
    statHooks: ["attack", "critChance", "critDamage"]
  },
  {
    id: "light-aurora-renewal",
    archetype: "ancient",
    elementFocus: "light",
    roleFocus: "mystic",
    name: "Aurora Renewal",
    trigger: "Every third combat round",
    effect: "Rotate a soft aurora pulse between recovery, speed, and a cleansing ray.",
    synergy: "Best with health, speed, dodge, and mystic tempo builds.",
    pathPayoff: "Mystic payoff: gives Light sages a clear recovery-tempo loop for long route survival.",
    activeBonus: { damageMultiplier: 1.045, damageReduction: 0.05, combatEffect: "+4.5% damage / +5% mitigation from Aurora Renewal pulse" },
    statHooks: ["health", "speed", "dodge"]
  }
];

export const productiveWorkNowSlices: ProductiveWorkNowSlice[] = [
  {
    id: "adventure-next-loop",
    lane: "Adventure path",
    productionTarget: "Turn the current 40-node route into an easier-to-review Capybara-style sequence: stop, fight, reward, recap.",
    visibleDeliverable: "Adventure path card now calls out the route loop and the next Dark-route handoff instead of hiding it in planning notes.",
    nextHook: "Add Dark Shadow Vale as the next 10-stop route slice after this visible proof stays green."
  },
  {
    id: "battle-flash-pass",
    lane: "Flashy battle",
    productionTarget: "Make every fight read faster with path-colored attack, brace, crit, block, dodge, and hit labels.",
    visibleDeliverable: "Battle card names the current flashy feedback contract so Topnotch can judge fight readability on phone.",
    nextHook: "Add element-specific breath/beam/impact variants for Fire, Water, Earth, Light, and Dark."
  },
  {
    id: "impact-stat-pass",
    lane: "Impact stats",
    productionTarget: "Keep ATK, DEF, HP, speed, block, dodge, crit, and crit damage tied to visible outcomes instead of passive numbers.",
    visibleDeliverable: "Stats card summarizes which combat levers are live and which stat hooks should become skill decisions next.",
    nextHook: "Add gear/relic affixes that visibly push guardian, raider, or mystic playstyles."
  },
  {
    id: "fire-forge-art-pass",
    lane: "Fire evolution",
    productionTarget: "Keep Fire as the flagship Living Forge Dragon with furnace chest, smoke mane, volcanic armor, and tail lantern motifs.",
    visibleDeliverable: "Fire evolution card keeps the approved art identity visible beside the gameplay roadmap.",
    nextHook: "Convert the best Living Forge concepts into final app-ready branch assets."
  }
];

export const supportingSystemRecommendations: SupportingSystemRecommendation[] = [
  {
    id: "gear-relic-foundation",
    lane: "gear-relics",
    name: "Gear + Relic Drops",
    purpose: "Make every fight capable of dropping something exciting beyond currency.",
    inGameProof: "Equipment inventory, equipped slots, treasure collection log, rarity colors, and sell/equip actions are wired.",
    nextHook: "Add set bonuses that reinforce guardian / raider / mystic evolution paths."
  },
  {
    id: "dragon-hoard-progression",
    lane: "hoard",
    name: "Dragon Hoard Progression",
    purpose: "Turn collected treasure into a visible dragon fantasy instead of a hidden multiplier table.",
    inGameProof: "Treasures persist through reincarnation and feed tap gold, EPS, offline rewards, battle rewards, and upgrade cost math.",
    nextHook: "Add a hoard room scene with piles, pedestals, and milestone unlocks."
  },
  {
    id: "idle-return-loop",
    lane: "idle",
    name: "Idle + Return Rewards",
    purpose: "Keep Capybara-style progress moving while the player is away.",
    inGameProof: "Idle upgrades generate EPS, offline rewards apply on return, and the dragon greets the player with return-presence copy.",
    nextHook: "Let adventure path depth increase the next offline reward chest."
  },
  {
    id: "daily-starter-loop",
    lane: "daily-starter",
    name: "Daily + Starter Rewards",
    purpose: "Give early players clear short-term reasons to return and claim progress.",
    inGameProof: "Daily login rewards, daily goals, achievements, and guided playtest prompts already create claimable starter structure.",
    nextHook: "Add a seven-day hatchling calendar with cosmetic egg-shell and banner rewards."
  },
  {
    id: "game-feel-regression-harness",
    lane: "automation",
    name: "Game-feel Regression Harness",
    purpose: "Stop flashy combat, adventure stops, and crunchy evolution identity from quietly regressing.",
    inGameProof: "npm run test:auto validates animation, route design, stat math, skill drafts, artifacts, and proof-chain consistency.",
    nextHook: "Add simulator screenshot capture once a stable device/browser target is available."
  }
];

export const v02UpdateObjectives = [
  {
    id: "adventure-path",
    status: "implemented",
    title: "Capybara-style adventure path",
    objective: "Make the main loop a visible route with travel, event stops, fight stops, and boss pressure.",
    playerProof: "Adventure screen now leads with Adventure Route → Combat Stop → Return Chest and a 30-node stop cadence.",
    nextHook: "Add alternate biomes and branching route choices after the Fire proof route feels right."
  },
  {
    id: "flashy-combat",
    status: "implemented",
    title: "Flashier readable combat",
    objective: "Make battles larger, faster, and easier to read at a glance.",
    playerProof: "Full-screen arena, HP bars, active skill recap, crit/block/dodge labels, and decisive four-exchange quick battles are visible.",
    nextHook: "Add bespoke attack animations per starter element."
  },
  {
    id: "impactful-stats",
    status: "implemented",
    title: "Impactful stats",
    objective: "Ensure ATK, DEF, block, dodge, crit, crit damage, speed, and HP have obvious battle meaning.",
    playerProof: "Stats page, battle logs, adventure HUD, and the v0.2 combat readout explain why hits land, spike, block, or miss.",
    nextHook: "Add pre/post upgrade previews that forecast expected damage and survival changes."
  },
  {
    id: "fire-starter",
    status: "implemented",
    title: "Fire starter first",
    objective: "Use Fire as the proof-of-concept starter with aggressive, burn, and crit-forward identity.",
    playerProof: "Fire Starter Expedition Focus maps Capybara lessons into ember route, fire combat, and evolution pressure targets.",
    nextHook: "Build Fire-only route events with more character dialogue and named rivals."
  },
  {
    id: "evolution-preview",
    status: "implemented",
    title: "Evolution map preview",
    objective: "Show that growth is a long-term dragon transformation path, not only level-up numbers.",
    playerProof: "Evolution Path Preview exposes element tabs, stage tabs, branch cards, hero art, and guardian/raider/mystic fantasy copy.",
    nextHook: "Lock real evolution choices behind milestone adventures and irreversible branch confirmation."
  },
  {
    id: "skill-foundation",
    status: "implemented",
    title: "Skills foundation",
    objective: "Connect active/passive skill fantasy to combat stats and evolution roles.",
    playerProof: "Skill Draft Preview lets players slot role-matched active skills and combat logs show skill trigger recaps.",
    nextHook: "Add a three-choice skill draft reward after elite fights."
  },
  {
    id: "reward-loop",
    status: "implemented",
    title: "Return chest reward loop",
    objective: "Make every run visibly return loot, stats, hoard progress, and evolution progress.",
    playerProof: "Adventure Return Chest summarizes loot gained, stats improved, hoard progress, evolution progress, gear drops, and next run guidance.",
    nextHook: "Add animated chest opening and rare relic reveal moments."
  },
  {
    id: "art-direction",
    status: "implemented",
    title: "Dragon art direction pass",
    objective: "Push the look toward cute-to-epic fantasy dragons with readable fire/glow/impact effects.",
    playerProof: "Adventure and battle now use large dragon/enemy staging, elemental badges, scene art, bright callouts, and stronger fantasy panels.",
    nextHook: "Replace placeholder UI art with a consistent illustrated dragon-book frame kit."
  },
  {
    id: "automation",
    status: "implemented",
    title: "Automated update verification",
    objective: "Prevent the v0.2 gameplay update from regressing into invisible constants.",
    playerProof: "npm run test:auto checks route stops, combat readability, stat hooks, skills, evolution preview, artifacts, and this v0.2 objective surface.",
    nextHook: "Add device screenshot tests when simulator/browser capture is stable."
  }
];

export const fireStarterAdventureMilestones: FireStarterAdventureMilestone[] = [
  {
    id: "capybara-research-loop",
    phase: "research",
    title: "Capybara Go loop to adapt",
    capybaraLesson: "Adventure is the main power ramp: short route pushes, frequent stops, gear/skill choices, and AFK returns make progress feel constant.",
    dragonTwist: "Every stop should read as a hatchling expedition that feeds hoard, evolution heat, and a chosen fire build instead of generic animal upgrades.",
    visibleProof: "Adventure Route → Combat Stop → Return Chest is already visible on route, battle, and reward surfaces."
  },
  {
    id: "fire-starter-route",
    phase: "route",
    title: "Fire starter first expedition",
    capybaraLesson: "The first route should teach stop cadence before it asks for deep optimization.",
    dragonTwist: "Lead with ember feed, bridge slimes, ember caches, claw drills, and a first elite gate so the player feels the Fire hatchling getting sharper.",
    visibleProof: "The 30-node adventure route includes shops, shrines, camps, treasures, fights, elites, and a boss with typed rewards."
  },
  {
    id: "impactful-fire-combat",
    phase: "combat",
    title: "Impactful fire combat stats",
    capybaraLesson: "Stats feel good when combat explains why a hit won: crit, block, dodge, speed, and gear all need readable payoffs.",
    dragonTwist: "Fire builds should visibly split into Ash Warden mitigation, Overheat Fang crit burst, and Sunscale Read tempo control.",
    visibleProof: "Battle results show active skill, skill trigger recap, HP bars, quick-battle pacing, and reward summary."
  },
  {
    id: "evolution-choice-pressure",
    phase: "evolution",
    title: "Evolution choices as build identity",
    capybaraLesson: "Long-term retention comes from permanent growth paths layered on top of short runs.",
    dragonTwist: "Fire evolution should ask: guard the hoard, raid harder, or read ancient flame patterns — each with stat hooks and skill synergy.",
    visibleProof: "Skill Draft Preview and dragon path choices already expose guardian / raider / mystic payoffs."
  }
];

const journeyEventMinDelayMs = 45 * 1000;
const journeyEventMaxDelayMs = 90 * 1000;
const journeyEventEffectDurationMs = 60 * 1000;
const returnPresenceThresholdMs = 10 * 60 * 1000;

const returnPresenceLines = [
  "I missed you.",
  "Look what I found!",
  "I kept your treasure safe.",
  "I think I'm getting stronger...",
  "While exploring, I found this!"
];

export const dragonPathDefinitions: Record<DragonPathId, {
  element: DragonElement;
  role: "guardian" | "raider" | "mystic";
  name: string;
  vow: string;
  description: string;
  bonus: string;
  combatVerb: string;
  combatStyle: string;
  statBoost: Partial<Stats>;
  battleModifier: {
    damageMultiplier: number;
    damageReduction: number;
    tempoLabel: string;
  };
}> = {
  fireGuardian: {
    element: "fire",
    role: "guardian",
    name: "Ash Warden",
    vow: "Protect others.",
    description: "Your hatchling banks its flame into a shield-warm ember glow.",
    bonus: "+8 health, +2 defense",
    combatVerb: "Ember Guard",
    combatStyle: "Protective counters: steadier damage with stronger mitigation.",
    statBoost: { health: 8, defense: 2 },
    battleModifier: { damageMultiplier: 1.04, damageReduction: 0.14, tempoLabel: "guards the line" }
  },
  fireRaider: {
    element: "fire",
    role: "raider",
    name: "Inferno Raider",
    vow: "Grow stronger.",
    description: "Your hatchling snaps forward, eager to turn sparks into a blazing charge.",
    bonus: "+3 attack, +1 speed",
    combatVerb: "Fire Rush",
    combatStyle: "Aggressive opener: highest damage with light mitigation.",
    statBoost: { attack: 3, speed: 1 },
    battleModifier: { damageMultiplier: 1.14, damageReduction: 0.04, tempoLabel: "presses the assault" }
  },
  fireMystic: {
    element: "fire",
    role: "mystic",
    name: "Sunscale Guide",
    vow: "Understand the world.",
    description: "Your hatchling studies the flame, learning to light the safest path ahead.",
    bonus: "+2 attack, +2 defense",
    combatVerb: "Guiding Flame",
    combatStyle: "Balanced reading: reliable damage and modest mitigation.",
    statBoost: { attack: 2, defense: 2 },
    battleModifier: { damageMultiplier: 1.09, damageReduction: 0.09, tempoLabel: "reads the enemy" }
  },
  waterGuardian: {
    element: "water",
    role: "guardian",
    name: "Reef Guardian",
    vow: "Protect others.",
    description: "Your hatchling gathers a calm tide around anyone who stands beside it.",
    bonus: "+10 health, +1 defense",
    combatVerb: "Reef Guard",
    combatStyle: "Tidal guard: absorbs pressure before answering.",
    statBoost: { health: 10, defense: 1 },
    battleModifier: { damageMultiplier: 1.03, damageReduction: 0.16, tempoLabel: "turns the tide" }
  },
  waterRaider: {
    element: "water",
    role: "raider",
    name: "Tide Runner",
    vow: "Grow stronger.",
    description: "Your hatchling darts like racing surf, chasing momentum before enemies can blink.",
    bonus: "+2 attack, +2 speed",
    combatVerb: "Surge Rush",
    combatStyle: "Fast combo: surging damage with slippery defense.",
    statBoost: { attack: 2, speed: 2 },
    battleModifier: { damageMultiplier: 1.12, damageReduction: 0.06, tempoLabel: "chains momentum" }
  },
  waterMystic: {
    element: "water",
    role: "mystic",
    name: "Tide Mystic",
    vow: "Understand the world.",
    description: "Your hatchling listens to moonlit currents and learns to bend the battlefield.",
    bonus: "+1 attack, +3 defense",
    combatVerb: "Moon Tide",
    combatStyle: "Control flow: measured damage with predictive mitigation.",
    statBoost: { attack: 1, defense: 3 },
    battleModifier: { damageMultiplier: 1.08, damageReduction: 0.11, tempoLabel: "bends the flow" }
  },
  earthGuardian: {
    element: "earth",
    role: "guardian",
    name: "Stoneback Sentinel",
    vow: "Protect others.",
    description: "Your hatchling plants its claws and promises nothing fragile will fall behind it.",
    bonus: "+12 health, +1 defense",
    combatVerb: "Stone Guard",
    combatStyle: "Fortress stance: low-risk strikes with the strongest mitigation.",
    statBoost: { health: 12, defense: 1 },
    battleModifier: { damageMultiplier: 1.02, damageReduction: 0.18, tempoLabel: "anchors the fight" }
  },
  earthRaider: {
    element: "earth",
    role: "raider",
    name: "Crystal Fang",
    vow: "Grow stronger.",
    description: "Your hatchling's claws glint like gems, hungry for decisive strikes and treasure.",
    bonus: "+3 attack, +1 defense",
    combatVerb: "Crystal Fang",
    combatStyle: "Heavy break: sharp damage while staying braced.",
    statBoost: { attack: 3, defense: 1 },
    battleModifier: { damageMultiplier: 1.13, damageReduction: 0.07, tempoLabel: "breaks armor" }
  },
  earthMystic: {
    element: "earth",
    role: "mystic",
    name: "Rootspeaker",
    vow: "Understand the world.",
    description: "Your hatchling listens beneath the soil, following old roots toward hidden power.",
    bonus: "+6 health, +2 defense",
    combatVerb: "Root Bind",
    combatStyle: "Battlefield control: steady damage and root-wrapped mitigation.",
    statBoost: { health: 6, defense: 2 },
    battleModifier: { damageMultiplier: 1.07, damageReduction: 0.12, tempoLabel: "binds the opening" }
  },
  lightGuardian: {
    element: "light",
    role: "guardian",
    name: "Halo Warden",
    vow: "Protect others.",
    description: "Your hatchling gathers a sunrise ring around the party and refuses to let the light go out.",
    bonus: "+10 health, +2 block",
    combatVerb: "Halo Guard",
    combatStyle: "Radiant guard: visible shields and recovery-leaning mitigation.",
    statBoost: { health: 10, block: 2 },
    battleModifier: { damageMultiplier: 1.025, damageReduction: 0.17, tempoLabel: "raises a halo" }
  },
  lightRaider: {
    element: "light",
    role: "raider",
    name: "Sunlance Striker",
    vow: "Grow stronger.",
    description: "Your hatchling focuses every sparkle into a sharp, decisive beam strike.",
    bonus: "+2 attack, +2 crit chance",
    combatVerb: "Sunbeam Lance",
    combatStyle: "Precise burst: crit-forward beam hits with clean visual payoff.",
    statBoost: { attack: 2, critChance: 2 },
    battleModifier: { damageMultiplier: 1.13, damageReduction: 0.05, tempoLabel: "focuses the beam" }
  },
  lightMystic: {
    element: "light",
    role: "mystic",
    name: "Aurora Seer",
    vow: "Understand the world.",
    description: "Your hatchling reads aurora bands, learning when to heal, dodge, or pierce.",
    bonus: "+6 health, +2 speed",
    combatVerb: "Aurora Cycle",
    combatStyle: "Sustain tempo: rotating recovery, speed, and cleansing rays.",
    statBoost: { health: 6, speed: 2 },
    battleModifier: { damageMultiplier: 1.07, damageReduction: 0.1, tempoLabel: "cycles aurora" }
  },
  darkGuardian: {
    element: "dark",
    role: "guardian",
    name: "Void Warden",
    vow: "Protect through fear.",
    description: "Your hatchling pulls danger into a moonless ward before it reaches allies.",
    bonus: "+9 health, +2 block",
    combatVerb: "Void Guard",
    combatStyle: "Curse guard: shields through debuffs and shadow mitigation.",
    statBoost: { health: 9, block: 2 },
    battleModifier: { damageMultiplier: 1.03, damageReduction: 0.165, tempoLabel: "folds the blow" }
  },
  darkRaider: {
    element: "dark",
    role: "raider",
    name: "Nightfang Stalker",
    vow: "Strike unseen.",
    description: "Your hatchling vanishes between sparks, then returns with a curse-marked bite.",
    bonus: "+2 attack, +2 crit chance",
    combatVerb: "Nightfang",
    combatStyle: "Ambush burst: high crit pressure with fragile but flashy sustain.",
    statBoost: { attack: 2, critChance: 2 },
    battleModifier: { damageMultiplier: 1.135, damageReduction: 0.04, tempoLabel: "marks the prey" }
  },
  darkMystic: {
    element: "dark",
    role: "mystic",
    name: "Eclipse Seer",
    vow: "Know hidden things.",
    description: "Your hatchling reads the silence between stars and times every curse.",
    bonus: "+5 health, +2 speed",
    combatVerb: "Eclipse Hex",
    combatStyle: "Debuff tempo: curses, dodge windows, and patient shadow recovery.",
    statBoost: { health: 5, speed: 2 },
    battleModifier: { damageMultiplier: 1.075, damageReduction: 0.095, tempoLabel: "turns the eclipse" }
  }
};

export function getDragonPathChoices(element: DragonElement) {
  return (Object.keys(dragonPathDefinitions) as DragonPathId[]).filter((pathId) => dragonPathDefinitions[pathId].element === element);
}

function getDefaultDragonPath(element: DragonElement): DragonPathId {
  const raiderPath = getDragonPathChoices(element).find((pathId) => dragonPathDefinitions[pathId].role === "raider");
  return raiderPath ?? getDragonPathChoices(element)[0] ?? "fireRaider";
}

export function getDragonPathBattleModifier(state: GameState) {
  const pathId = state.dragon.path;
  if (!pathId) {
    return { damageMultiplier: 1, damageReduction: 0, tempoLabel: "fights on instinct", combatVerb: "Dragon Strike" };
  }

  const path = dragonPathDefinitions[pathId];
  return {
    ...path.battleModifier,
    combatVerb: path.combatVerb
  };
}

export const ACTIVE_SKILL_CROSS_PATH_GOLD_COST = 250;

export function getActiveSkillUnlockState(state: GameState, skill: DragonSkillDraft) {
  const pathId = state.dragon.path;

  if (!pathId) {
    return {
      unlocked: false,
      requirement: "Choose a dragon path to slot a skill.",
      isPathDefault: false,
      cost: 0
    };
  }

  const path = dragonPathDefinitions[pathId];
  const isPathDefault = skill.elementFocus === path.element && skill.roleFocus === path.role;
  if (isPathDefault) {
    return {
      unlocked: true,
      requirement: "Unlocked: default path skill.",
      isPathDefault,
      cost: 0
    };
  }

  const unlocked = state.player.gold >= ACTIVE_SKILL_CROSS_PATH_GOLD_COST;
  return {
    unlocked,
    requirement: unlocked
      ? `Unlocked: ${ACTIVE_SKILL_CROSS_PATH_GOLD_COST} gold cross-path training.`
      : `Requires ${ACTIVE_SKILL_CROSS_PATH_GOLD_COST} gold to slot cross-path skills.`,
    isPathDefault,
    cost: ACTIVE_SKILL_CROSS_PATH_GOLD_COST
  };
}

export function getActiveDragonSkill(state: GameState): DragonSkillDraft | null {
  const selectedSkill = state.selectedActiveSkillId
    ? dragonSkillDrafts.find((skill) => skill.id === state.selectedActiveSkillId)
    : null;
  if (selectedSkill && getActiveSkillUnlockState(state, selectedSkill).unlocked) {
    return selectedSkill;
  }

  const pathId = state.dragon.path;
  if (!pathId) {
    return null;
  }

  const path = dragonPathDefinitions[pathId];
  return dragonSkillDrafts.find((skill) => skill.elementFocus === path.element && skill.roleFocus === path.role) ??
    dragonSkillDrafts.find((skill) => skill.roleFocus === path.role) ??
    null;
}

export function getActiveSkillBattleBonus(skill: DragonSkillDraft | null) {
  if (!skill) {
    return { damageMultiplier: 1, damageReduction: 0, combatEffect: "No active skill slotted yet." };
  }

  return skill.activeBonus;
}

function resolveActiveSkillTriggeredDamage(
  skill: DragonSkillDraft | null,
  playerCrit: boolean,
  playerDamage: number,
  round: number,
  enemyDefense: number
) {
  if (skill?.id === "fire-overheat" && playerCrit) {
    const damage = Math.max(1, Math.round(playerDamage * 0.18));
    return {
      damage,
      log: `Skill trigger: ${skill.name} crit-breath ignites for ${damage} bonus damage.`
    };
  }

  if (skill?.id === "earth-crystal-break" && round === 1) {
    const damage = Math.max(2, Math.round(enemyDefense * 0.35 + playerDamage * 0.08));
    return {
      damage,
      log: `Skill trigger: ${skill.name} opening hit shatters armor for ${damage} armor-pierce damage.`
    };
  }

  return { damage: 0, log: "" };
}

function resolveActiveSkillBlockCounter(skill: DragonSkillDraft | null, blocked: boolean, rawEnemyDamage: number, enemyDamage: number) {
  if (skill?.id === "fire-ember-aegis" && blocked) {
    const preventedDamage = Math.max(0, rawEnemyDamage - enemyDamage);
    const damage = Math.max(2, Math.round(preventedDamage * 0.5 + enemyDamage * 0.25));
    return {
      damage,
      log: `Skill trigger: ${skill.name} counter-burns the attacker for ${damage} counter-burn damage.`
    };
  }

  return { damage: 0, log: "" };
}

function resolveActiveSkillDodgeCounter(skill: DragonSkillDraft | null, dodged: boolean, dragonProfile: { speedTempo: number; attack: number }) {
  if (skill?.id === "storm-afterimage" && dodged) {
    const damage = Math.max(2, Math.round(dragonProfile.speedTempo * 0.55 + dragonProfile.attack * 0.12));
    return {
      damage,
      log: `Skill trigger: ${skill.name} snaps back for ${damage} afterimage slash damage.`
    };
  }

  return { damage: 0, log: "" };
}

function summarizeActiveSkill(skill: DragonSkillDraft | null, combatEffect: string): ActiveSkillSummary | undefined {
  if (!skill) {
    return undefined;
  }

  return {
    id: skill.id,
    name: skill.name,
    elementFocus: skill.elementFocus,
    roleFocus: skill.roleFocus,
    trigger: skill.trigger,
    combatEffect
  };
}

type JourneyEventChoiceDefinition = {
  id: string;
  label: string;
  detail: string;
  costGold?: number;
  requiredElement?: DragonElement;
  effect?: {
    label: string;
    type: JourneyEventEffectType;
    multiplier: number;
  };
  reward?: {
    gold?: number;
    treasure?: boolean;
  };
  risk?: {
    goldLossPercent?: number;
  };
};

export const journeyEventDefinitions: Record<JourneyEventId, { title: string; description: string; choices: JourneyEventChoiceDefinition[] }> = {
  wanderingMerchant: {
    title: "Wandering Merchant",
    description: "A hooded trader offers a crystal that hums near your dragon.",
    choices: [
      { id: "buyCrystal", label: "Buy crystal", detail: "Spend 120 gold for +20% EPS for 60s.", costGold: 120, effect: { label: "Merchant Crystal", type: "eps", multiplier: 1.2 } },
      { id: "ignoreMerchant", label: "Ignore", detail: "Keep moving. Nothing happens." },
      { id: "intimidateMerchant", label: "Intimidate", detail: "Fire: +25% battle damage for 60s. Otherwise risk losing gold.", requiredElement: "fire", effect: { label: "Frightened Foes", type: "battleDamage", multiplier: 1.25 }, risk: { goldLossPercent: 0.08 } }
    ]
  },
  injuredAdventurer: {
    title: "Injured Adventurer",
    description: "A wounded traveler asks for a spark of dragon magic.",
    choices: [
      { id: "helpAdventurer", label: "Help", detail: "Gain +15% quest rewards for 60s.", effect: { label: "Hero's Thanks", type: "questReward", multiplier: 1.15 } },
      { id: "takeMap", label: "Take map", detail: "Find a guaranteed treasure.", reward: { treasure: true } },
      { id: "walkPast", label: "Walk past", detail: "No delay. No reward." }
    ]
  },
  ancientShrine: {
    title: "Ancient Shrine",
    description: "Old runes pulse with a power your dragon recognizes.",
    choices: [
      { id: "prayForGrowth", label: "Pray", detail: "+20% EPS for 60s.", effect: { label: "Shrine Growth", type: "eps", multiplier: 1.2 } },
      { id: "absorbEnergy", label: "Absorb", detail: "+25% tap gold for 60s.", effect: { label: "Stored Spark", type: "tap", multiplier: 1.25 } },
      { id: "leaveShrine", label: "Leave", detail: "Avoid disturbing the shrine." }
    ]
  },
  treasureGoblin: {
    title: "Treasure Goblin",
    description: "A goblin jingles a pouch and bolts for the brush.",
    choices: [
      { id: "chaseGoblin", label: "Chase", detail: "Guaranteed treasure.", reward: { treasure: true } },
      { id: "blastGoblin", label: "Blast path", detail: "+30% battle damage for 60s.", effect: { label: "Battle Frenzy", type: "battleDamage", multiplier: 1.3 } },
      { id: "letGoblinGo", label: "Let go", detail: "+80 gold for staying focused.", reward: { gold: 80 } }
    ]
  },
  elementalStorm: {
    title: "Elemental Storm",
    description: "Wild magic cracks across the sky.",
    choices: [
      { id: "rideStorm", label: "Ride it", detail: "+15% EPS for 60s.", effect: { label: "Storm Charge", type: "eps", multiplier: 1.15 } },
      { id: "shieldNest", label: "Shield nest", detail: "Upgrades 15% cheaper for 60s.", effect: { label: "Settled Winds", type: "upgradeCost", multiplier: 0.85 } },
      { id: "waitStorm", label: "Wait", detail: "Quest rewards -15% for 60s.", effect: { label: "Storm Delay", type: "questReward", multiplier: 0.85 } }
    ]
  },
  sleepingBeast: {
    title: "Sleeping Beast",
    description: "A huge beast sleeps beside the trail.",
    choices: [
      { id: "sneakPast", label: "Sneak", detail: "Upgrades 10% cheaper for 60s.", effect: { label: "Quiet Focus", type: "upgradeCost", multiplier: 0.9 } },
      { id: "wakeBeast", label: "Wake it", detail: "+35% battle damage for 60s.", effect: { label: "Battle Frenzy", type: "battleDamage", multiplier: 1.35 } },
      { id: "feedBeast", label: "Feed it", detail: "Lose 10% gold, then gain +20% quest rewards for 60s.", risk: { goldLossPercent: 0.1 }, effect: { label: "Beast's Favor", type: "questReward", multiplier: 1.2 } }
    ]
  },
  lostCaravan: {
    title: "Lost Caravan",
    description: "Merchants are stuck at a fork in the road.",
    choices: [
      { id: "guideCaravan", label: "Guide", detail: "+100 gold.", reward: { gold: 100 } },
      { id: "tradeSupplies", label: "Trade", detail: "Spend 80 gold. Upgrades 20% cheaper for 60s.", costGold: 80, effect: { label: "Caravan Supplies", type: "upgradeCost", multiplier: 0.8 } },
      { id: "searchWagons", label: "Search", detail: "Small gamble: lose 8% gold or find treasure.", risk: { goldLossPercent: 0.08 }, reward: { treasure: true } }
    ]
  },
  dragonMemory: {
    title: "Dragon Memory",
    description: "A flash of an ancient dragon life burns behind your eyes.",
    choices: [
      { id: "rememberHunt", label: "The hunt", detail: "+30% critical tap chance for 60s.", effect: { label: "Memory of Claws", type: "criticalTap", multiplier: 1.3 } },
      { id: "rememberHoard", label: "The hoard", detail: "Guaranteed treasure.", reward: { treasure: true } },
      { id: "forgetMemory", label: "Let it fade", detail: "+60 gold.", reward: { gold: 60 } }
    ]
  }
};

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayKey() {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return yesterday.toISOString().slice(0, 10);
}

export function hasPendingDailyLoginReward(state: GameState) {
  return state.lastLoginRewardDate !== getTodayKey();
}

export function getPendingDailyLoginRewardDay(state: GameState) {
  if (!hasPendingDailyLoginReward(state)) {
    return state.loginStreakDay || 1;
  }

  const continuesStreak = state.lastLoginRewardDate === getYesterdayKey();
  if (!continuesStreak) {
    return 1;
  }

  return state.loginStreakDay >= 5 ? 1 : state.loginStreakDay + 1;
}

function createDailyGoals() {
  return {
    completeAdventure1: { progress: 0, claimed: false },
    completeQuest5: { progress: 0, claimed: false },
    buyUpgrade3: { progress: 0, claimed: false },
    earnTreasure1: { progress: 0, claimed: false }
  };
}

function normalizeDailyGoal(goal: Partial<DailyGoalState> | undefined): DailyGoalState {
  return {
    progress: Number(goal?.progress ?? 0),
    claimed: Boolean(goal?.claimed ?? false)
  };
}

function normalizeDailyGoals(goals: Partial<Record<DailyGoalId, Partial<DailyGoalState> | undefined>> | undefined): Record<DailyGoalId, DailyGoalState> {
  return {
    completeAdventure1: normalizeDailyGoal(goals?.completeAdventure1),
    completeQuest5: normalizeDailyGoal(goals?.completeQuest5),
    buyUpgrade3: normalizeDailyGoal(goals?.buyUpgrade3),
    earnTreasure1: normalizeDailyGoal(goals?.earnTreasure1)
  };
}

export const areaDefinitions: Record<AreaId, { name: string; rewardMultiplier: number; unlockDefeats: number }> = {
  mysticMeadow: { name: "Mystic Meadow", rewardMultiplier: BALANCE.questRewardScaling.areaMultipliers.mysticMeadow, unlockDefeats: 0 },
  emberWoods: { name: "Ember Woods", rewardMultiplier: BALANCE.questRewardScaling.areaMultipliers.emberWoods, unlockDefeats: 8 },
  tideCavern: { name: "Tide Cavern", rewardMultiplier: BALANCE.questRewardScaling.areaMultipliers.tideCavern, unlockDefeats: 20 },
  stonebackHills: { name: "Stoneback Hills", rewardMultiplier: BALANCE.questRewardScaling.areaMultipliers.stonebackHills, unlockDefeats: 40 },
  skyRuins: { name: "Sky Ruins", rewardMultiplier: BALANCE.questRewardScaling.areaMultipliers.skyRuins, unlockDefeats: 75 },
  voidNest: { name: "Void Nest", rewardMultiplier: BALANCE.questRewardScaling.areaMultipliers.voidNest, unlockDefeats: 125 }
};

export const areaOrder: AreaId[] = ["mysticMeadow", "emberWoods", "tideCavern", "stonebackHills", "skyRuins", "voidNest"];

export const autoBattleEnemyDefinitions: Record<AreaId, string[]> = {
  mysticMeadow: ["Slime", "Forest Imp", "Moss Sprite"],
  emberWoods: ["Ember Wolf", "Ash Goblin", "Cinder Stag"],
  tideCavern: ["Cave Crab", "Drowned Spirit", "Pearl Serpent"],
  stonebackHills: ["Rock Boar", "Stone Golem", "Basalt Ram"],
  skyRuins: ["Cloud Harpy", "Storm Sentinel", "Aether Drake"],
  voidNest: ["Voidling", "Nightmare Wyrm", "Rift Herald"]
};

export const idleQuestDefinitions: Record<IdleQuestId, { title: string; target: number; rewardGold: number }> = {
  defeatSlimes: { title: "Defeat 10 slimes", target: 10, rewardGold: 6 },
  gatherCrystals: { title: "Gather 25 crystals", target: 25, rewardGold: 8 },
  findScale: { title: "Find 1 ancient scale", target: 1, rewardGold: 18 }
};

export const idleQuestOrder: IdleQuestId[] = ["defeatSlimes", "gatherCrystals", "findScale"];

export const treasureRarityDefinitions: Record<TreasureRarity, { label: string; color: string }> = {
  common: { label: "Common", color: "#d8cfef" },
  rare: { label: "Rare", color: "#70d7ff" },
  epic: { label: "Epic", color: "#c58cff" },
  legendary: { label: "Legendary", color: "#f8d987" }
};

export const treasureDefinitions: Record<TreasureId, { name: string; bonus: string; rarity: TreasureRarity }> = {
  tinyCrown: { name: "Tiny Crown", bonus: "+5% tap gold", rarity: "common" },
  glowingScale: { name: "Glowing Scale", bonus: "+5% EPS", rarity: "common" },
  ancientCoin: { name: "Ancient Coin", bonus: "+5% quest rewards", rarity: "common" },
  dragonFang: { name: "Dragon Fang", bonus: "+5% battle damage", rarity: "rare" },
  manaPearl: { name: "Mana Pearl", bonus: "+4% EPS", rarity: "rare" },
  worldrootSeed: { name: "Worldroot Seed", bonus: "3% cheaper upgrades", rarity: "epic" },
  phoenixEmber: { name: "Phoenix Ember", bonus: "+8% tap gold", rarity: "epic" },
  leviathanTear: { name: "Leviathan Tear", bonus: "+8% offline rewards", rarity: "legendary" },
  titanStone: { name: "Titan Stone", bonus: "+8% battle rewards", rarity: "legendary" }
};

export const treasureOrder: TreasureId[] = [
  "tinyCrown",
  "glowingScale",
  "ancientCoin",
  "dragonFang",
  "manaPearl",
  "worldrootSeed",
  "phoenixEmber",
  "leviathanTear",
  "titanStone"
];

export const equipmentSlots: EquipmentSlot[] = ["horn", "scales", "claws", "relic"];

export const equipmentRarities: EquipmentRarity[] = ["common", "rare", "epic", "legendary"];

export const equipmentBonusLabels: Record<EquipmentBonusType, string> = {
  adventureLoot: "Adventure loot",
  questReward: "Quest rewards",
  battleDamage: "Battle damage",
  treasureDrop: "Treasure drop"
};

export const equipmentSlotLabels: Record<EquipmentSlot, string> = {
  horn: "Horn",
  scales: "Scales",
  claws: "Claws",
  relic: "Relic"
};

export const equipmentRarityDefinitions: Record<EquipmentRarity, { label: string; color: string; bonusRange: [number, number]; sellValue: number }> = {
  common: { label: "Common", color: "#d8cfef", bonusRange: [4, 7], sellValue: 40 },
  rare: { label: "Rare", color: "#70d7ff", bonusRange: [8, 12], sellValue: 120 },
  epic: { label: "Epic", color: "#c58cff", bonusRange: [13, 18], sellValue: 360 },
  legendary: { label: "Legendary", color: "#f8d987", bonusRange: [20, 28], sellValue: 950 }
};

export const elementBonusDefinitions: Record<DragonElement, { title: string; bonuses: string[]; lootTone: string }> = {
  fire: {
    title: "Fire Ferocity",
    bonuses: ["Quest actions every 8s", "+20% battle momentum", "Aggressive loot bursts"],
    lootTone: "The hoard burns brighter"
  },
  water: {
    title: "Water Flow",
    bonuses: ["+15% adventure loot flow", "+25% return rewards", "Calm mystical loot"],
    lootTone: "The tide reveals"
  },
  earth: {
    title: "Earth Endurance",
    bonuses: ["15% cheaper upgrades", "+20% treasure chance", "Ancient sturdy loot"],
    lootTone: "The old stone yields"
  },
  light: {
    title: "Light Radiance",
    bonuses: ["+10% crit clarity", "+15% recovery tempo", "Radiant hoard shine"],
    lootTone: "The light reveals"
  },
  dark: {
    title: "Dark Eclipse",
    bonuses: ["+10% curse pressure", "+15% ambush tempo", "Umbral hoard shine"],
    lootTone: "The eclipse reveals"
  }
};

export type EvolutionTraitDefinition = {
  id: EvolutionTraitId;
  name: string;
  bonus: string;
};

export type RewardDefinition = {
  gold?: number;
  dragonSouls?: number;
  shards?: Partial<Record<DragonElement, number>>;
};

export const achievementDefinitions: Record<AchievementId, { title: string; description: string; reward: RewardDefinition }> = {
  firstHatch: { title: "First Hatch", description: "Reach Hatchling.", reward: { gold: 50 } },
  firstDrake: { title: "First Drake", description: "Reach Drake.", reward: { gold: 150 } },
  firstDragon: { title: "First Dragon", description: "Reach Dragon.", reward: { dragonSouls: 1 } },
  firstWyrm: { title: "First Wyrm", description: "Reach Wyrm.", reward: { dragonSouls: 2 } },
  soulbound: { title: "Soulbound", description: "Reincarnate once.", reward: { dragonSouls: 1 } },
  treasureHoarder: { title: "Treasure Hoarder", description: "Collect 5 treasures.", reward: { gold: 500 } },
  essenceTycoon: { title: "Essence Tycoon", description: "Complete 10 adventures.", reward: { dragonSouls: 3 } }
};

export const achievementOrder: AchievementId[] = [
  "firstHatch",
  "firstDrake",
  "firstDragon",
  "firstWyrm",
  "soulbound",
  "treasureHoarder",
  "essenceTycoon"
];

export const dailyGoalDefinitions: Record<DailyGoalId, { title: string; target: number; reward: RewardDefinition }> = {
  completeAdventure1: { title: "Complete 1 adventure", target: 1, reward: { gold: 120, shards: { fire: 1 } } },
  completeQuest5: { title: "Complete 5 quest actions", target: 5, reward: { gold: 180, shards: { water: 1 } } },
  buyUpgrade3: { title: "Buy 3 upgrades", target: 3, reward: { gold: 220, shards: { earth: 1 } } },
  earnTreasure1: { title: "Earn 1 treasure", target: 1, reward: { gold: 300, shards: { fire: 1, water: 1, earth: 1 } } }
};

export const dailyGoalOrder: DailyGoalId[] = ["completeAdventure1", "completeQuest5", "buyUpgrade3", "earnTreasure1"];

export const dailyLoginRewardDefinitions: Record<number, { title: string; reward: RewardDefinition }> = {
  1: { title: "Gold Cache", reward: { gold: 150 } },
  2: { title: "Elemental Shards", reward: { shards: { fire: 1, water: 1, earth: 1, light: 1, dark: 1 } } },
  3: { title: "Treasure Find", reward: {} },
  4: { title: "Greater Gold Cache", reward: { gold: 500 } },
  5: { title: "Dragon Soul", reward: { dragonSouls: 1 } }
};

export const evolutionTraitDefinitions: Record<DragonElement, EvolutionTraitDefinition[]> = {
  fire: [
    { id: "flameclawDrake", name: "Flameclaw Drake", bonus: "+25% tap gold" },
    { id: "ashwingDrake", name: "Ashwing Drake", bonus: "+20% quest rewards" }
  ],
  water: [
    { id: "tideheartDrake", name: "Tideheart Drake", bonus: "+20% EPS" },
    { id: "mistveilDrake", name: "Mistveil Drake", bonus: "+25% offline rewards" }
  ],
  earth: [
    { id: "ironrootDrake", name: "Ironroot Drake", bonus: "Upgrades cost 10% less" },
    { id: "gemscaleDrake", name: "Gemscale Drake", bonus: "+25% treasure drop chance" }
  ],
  light: [
    { id: "haloheartDrake", name: "Haloheart Drake", bonus: "+15% block and recovery identity" },
    { id: "sunlanceDrake", name: "Sunlance Drake", bonus: "+20% crit damage clarity" }
  ],
  dark: [
    { id: "voidscaleDrake", name: "Voidscale Drake", bonus: "+15% curse mitigation identity" },
    { id: "nightfangDrake", name: "Nightfang Drake", bonus: "+20% ambush crit clarity" }
  ]
};

const runCardPool: RunCard[] = [
  // Commons
  { id: "ironScales", name: "Iron Scales", description: "+8 defense, but claws are dulled", rarity: "common", statEffects: { defense: 8, attack: -4 } },
  { id: "cinderBlood", name: "Cinder Blood", description: "+12 attack, but runs hot", rarity: "common", statEffects: { attack: 12, health: -6 } },
  { id: "thickHide", name: "Thick Hide", description: "+18 health, but slower reflexes", rarity: "common", statEffects: { health: 18, speed: -2 } },
  { id: "swiftTalon", name: "Swift Talon", description: "+4 speed, +5 attack", rarity: "common", statEffects: { speed: 4, attack: 5 } },
  { id: "stoneskin", name: "Stoneskin", description: "+10 defense, +8 health", rarity: "common", statEffects: { defense: 10, health: 8 } },
  { id: "razorWing", name: "Razor Wing", description: "+8 attack, +3 speed", rarity: "common", statEffects: { attack: 8, speed: 3 } },
  { id: "ashMaw", name: "Ash Maw", description: "+10 attack, -5 defense", rarity: "common", statEffects: { attack: 10, defense: -5 } },
  { id: "embertail", name: "Embertail", description: "+5 crit chance, +6 attack", rarity: "common", statEffects: { critChance: 5, attack: 6 } },
  // Rares
  { id: "voidEdge", name: "Void Edge", description: "+18 attack, but health thins", rarity: "rare", statEffects: { attack: 18, health: -12 } },
  { id: "elderWard", name: "Elder Ward", description: "+20 defense, +15 health, but slower", rarity: "rare", statEffects: { defense: 20, health: 15, attack: -8 } },
  { id: "bloodPact", name: "Blood Pact", description: "+22 attack, +10 crit chance, -15 health", rarity: "rare", statEffects: { attack: 22, critChance: 10, health: -15 } },
  { id: "stormScale", name: "Storm Scale", description: "+8 speed, +12 attack, +8 defense", rarity: "rare", statEffects: { speed: 8, attack: 12, defense: 8 } },
  { id: "moonveil", name: "Moonveil", description: "+15 dodge, +10 defense", rarity: "rare", statEffects: { dodge: 15, defense: 10 } },
  { id: "runebone", name: "Runebone", description: "+25 health, +12 defense, -5 speed", rarity: "rare", statEffects: { health: 25, defense: 12, speed: -5 } },
  // Mythics
  { id: "demonLordWrath", name: "Demon Lord's Wrath", description: "+35 attack, +20 crit damage, but health is halved", rarity: "mythic", statEffects: { attack: 35, critDamage: 20, health: -25 }, special: "demonWrath" },
  { id: "dragonheartCore", name: "Dragonheart Core", description: "+40 health, +20 defense, radiates power", rarity: "mythic", statEffects: { health: 40, defense: 20 } },
  { id: "voidDomain", name: "Void Domain", description: "+30 attack, +15 speed, -20 health", rarity: "mythic", statEffects: { attack: 30, speed: 15, health: -20 }, special: "voidAura" }
];

const RUN_LEVEL_XP_PER_LEVEL = 100;
const RARITY_WEIGHTS: Record<RunCardRarity, number> = { common: 60, rare: 30, mythic: 10 };

function pickRunLevelUpCards(): RunCard[] {
  const totalWeight = RARITY_WEIGHTS.common + RARITY_WEIGHTS.rare + RARITY_WEIGHTS.mythic;
  const roll = Math.random() * totalWeight;
  let rarity: RunCardRarity;
  if (roll < RARITY_WEIGHTS.common) {
    rarity = "common";
  } else if (roll < RARITY_WEIGHTS.common + RARITY_WEIGHTS.rare) {
    rarity = "rare";
  } else {
    rarity = "mythic";
  }
  const pool = runCardPool.filter((card) => card.rarity === rarity);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(3, shuffled.length));
}

function applyRunLevelXp(runLevel: RunLevel, xpGain: number): RunLevel {
  const newXp = runLevel.xp + xpGain;
  if (newXp >= RUN_LEVEL_XP_PER_LEVEL && runLevel.pendingLevelUpCards === null) {
    return {
      ...runLevel,
      xp: newXp - RUN_LEVEL_XP_PER_LEVEL,
      level: runLevel.level + 1,
      pendingLevelUpCards: pickRunLevelUpCards()
    };
  }
  return { ...runLevel, xp: newXp };
}

export const initialRunLevel: RunLevel = { xp: 0, level: 1, activeCards: [], pendingLevelUpCards: null };

const storyCards: Record<AdventureDifficultyId, { intro: StoryCard; outro: StoryCard }> = {
  hatchlingTrail: {
    intro: {
      id: "ch1-intro",
      title: "Chapter 1 — The Cracked Shell",
      body: "The egg didn't hatch. It woke up. The Warden's Vault is behind you, the Meadow is wrong, and the Slimes are already watching. Something has been waiting for this.",
      type: "intro",
      chapterId: "hatchlingTrail"
    },
    outro: {
      id: "ch1-outro",
      title: "First Breath Taken",
      body: "The Warden's Gate guardian falls. You are no longer just an egg that woke — you are something the world has begun to notice. The path ahead is open.",
      type: "outro",
      chapterId: "hatchlingTrail"
    }
  },
  drakeExpedition: {
    intro: {
      id: "ch2-intro",
      title: "Chapter 2 — First Fire",
      body: "Your element has crystallized and the Shadow Minions have noticed. The spires ahead remember that the Elder Wyrm walked this path once. They are waiting to see what you do with it.",
      type: "intro",
      chapterId: "drakeExpedition"
    },
    outro: {
      id: "ch2-outro",
      title: "The Meadow Takes Notice",
      body: "The spires are behind you. Something higher in the Shadow Minion hierarchy has been told. The Rift's immune response is beginning to calibrate to your presence.",
      type: "outro",
      chapterId: "drakeExpedition"
    }
  },
  shadowVale: {
    intro: {
      id: "ch3-intro",
      title: "Chapter 3 — Into the Shadow",
      body: "The Shadow Vale is what the Meadow becomes when the Rift pressure gets heavy enough. The creatures here were ordinary once. Something hollowed them out and filled the space with Void.",
      type: "intro",
      chapterId: "shadowVale"
    },
    outro: {
      id: "ch3-outro",
      title: "The Corruption Mapped",
      body: "The Shadow Hoard Warden falls. You understand now what the Rift does to things it touches — and what it would do to you if you weren't something it can't quite read. The long climb to Chapter 10 begins.",
      type: "outro",
      chapterId: "shadowVale"
    }
  },
  emberDepths: {
    intro: {
      id: "ch4-intro",
      title: "Chapter 4 — Ember Depths",
      body: "The Ember Woods opened, and you kept going down. The deep ash-veins remember a time before the Rift, when fire meant forge and warmth, not pressure and Void. What lives here now has forgotten that difference.",
      type: "intro",
      chapterId: "emberDepths"
    },
    outro: {
      id: "ch4-outro",
      title: "The Forge Remembers",
      body: "The Depths are behind you. Something in the ember-stone flickered recognition when you passed — not greeting, not threat. An old reflex from a world that had dragons in it and knew what they were for.",
      type: "outro",
      chapterId: "emberDepths"
    }
  },
  stonebackCrossing: {
    intro: {
      id: "ch5-intro",
      title: "Chapter 5 — Stoneback Sprint",
      body: "The Stoneback Hills are faster to cross than to understand. Stone Golems patrol routes they've held since before the Rift started coordinating them. Two warden-class encounters stand between you and the far side. Move quickly.",
      type: "intro",
      chapterId: "stonebackCrossing"
    },
    outro: {
      id: "ch5-outro",
      title: "Stone Held",
      body: "The wardens fall. The Hills remember every army that tried to cross them — most didn't. The garrison dragons who held this ground are gone now. You passed through the space they left behind.",
      type: "outro",
      chapterId: "stonebackCrossing"
    }
  },
  crystalCrag: {
    intro: {
      id: "ch6-intro",
      title: "Chapter 6 — Crystal Crag",
      body: "Tide Cavern meets the Stoneback shelf in a shelf of crystal-threaded rock where two kinds of Void pressure meet. The Pearl Serpents and Cave Crabs here were dangerous before the Rift. The Rift made them purposeful.",
      type: "intro",
      chapterId: "crystalCrag"
    },
    outro: {
      id: "ch6-outro",
      title: "The Tide Recedes",
      body: "The Crag warden falls and the tide-pulse dims. Water and earth remember different things about the Rift. You carry both now, in the way you move through tunnels that have seen three hundred years of slow pressure.",
      type: "outro",
      chapterId: "crystalCrag"
    }
  },
  moonlessHollow: {
    intro: {
      id: "ch7-intro",
      title: "Chapter 7 — Moonless Hollow",
      body: "There is no light in the Hollow that isn't borrowed. The trees here absorbed so much Void that they stopped being trees and became a kind of architecture the Rift built to hold something. Two wardens guard what it's holding.",
      type: "intro",
      chapterId: "moonlessHollow"
    },
    outro: {
      id: "ch7-outro",
      title: "What the Dark Held",
      body: "The second warden falls and the Hollow opens. Whatever the Rift was storing here dissipates into ordinary shadow. It wasn't anything special — just pressure that had nowhere to go. The dark is quieter now. For now.",
      type: "outro",
      chapterId: "moonlessHollow"
    }
  },
  skyRuins: {
    intro: {
      id: "ch8-intro",
      title: "Chapter 8 — Sky Ruins",
      body: "The Sunbeam Citadel was a Light dragon's capital before the first Rift surge. The Cloud Harpies were its defenders. The Storm Sentinels are its automated walls, still running. Thirty stops through a city that remembers what it protected and has no one left to protect.",
      type: "intro",
      chapterId: "skyRuins"
    },
    outro: {
      id: "ch8-outro",
      title: "The Citadel Quiets",
      body: "The Sky Ruins warden falls. Something in the automated sentinel network registers the outcome and goes still — not deactivated, just watching. The ruins have seen a dragon pass through them before. They aren't sure yet if this one is different.",
      type: "outro",
      chapterId: "skyRuins"
    }
  },
  riftEdge: {
    intro: {
      id: "ch9-intro",
      title: "Chapter 9 — Rift Edge",
      body: "The Void pressure here is not ambient — it has direction. The Ancient Rift is close enough that the shadow minions stop patrolling and start waiting. Three warden-class encounters guard the last approach. The Shadow of the First Demon Lord is one more chapter ahead.",
      type: "intro",
      chapterId: "riftEdge"
    },
    outro: {
      id: "ch9-outro",
      title: "The Edge Crossed",
      body: "Three wardens fall. The Rift registers the passage in its own way — a shift in how the Void pressure moves, a stillness that was not there before. Something on the other side of the Ancient Rift has been told that you are coming.",
      type: "outro",
      chapterId: "riftEdge"
    }
  },
  ancientRift: {
    intro: {
      id: "ch10-intro",
      title: "Chapter 10 — Stoneback Crossing",
      body: "The first place with walls, a name, and people who argue about politics. Some of them have opinions about a dragon passing through. The Ancient Rift is ahead. The Shadow of the First Demon Lord waits at its end.",
      type: "intro",
      chapterId: "ancientRift"
    },
    outro: {
      id: "ch10-outro",
      title: "The Drake Wakes",
      body: "The seal of the First Demon Lord is broken. The path crystallizes — Guardian, Raider, or Mystic. The world registered your drake form before you chose it. What you are is no longer anonymous.",
      type: "outro",
      chapterId: "ancientRift"
    }
  }
};

export const initialGameState: GameState = {
  dragon: {
    name: "Unnamed Egg",
    stage: "egg",
    element: null,
    path: null,
    level: 1,
    xp: 0,
    evolution: 0,
    stats: baseStats,
    chosenTraits: []
  },
  player: {
    gold: 80,
    gems: 0,
    inventory: [],
    unlockedStage: 1,
    battlesWon: 0,
    upgradesBought: 0,
    stagesCleared: 0,
    claimedQuests: []
  },
  currentArea: "mysticMeadow",
  idleQuestProgress: {
    defeatSlimes: 0,
    gatherCrystals: 0,
    findScale: 0
  },
  treasures: {
    tinyCrown: 0,
    glowingScale: 0,
    ancientCoin: 0,
    dragonFang: 0,
    manaPearl: 0,
    worldrootSeed: 0,
    phoenixEmber: 0,
    leviathanTear: 0,
    titanStone: 0
  },
  equippedItems: {},
  equipmentInventory: [],
  elementalShards: {
    fire: 0,
    water: 0,
    earth: 0,
    light: 0,
    dark: 0
  },
  selectedEvolutionTraits: {},
  selectedActiveSkillId: null,
  dragonSouls: 0,
  totalReincarnations: 0,
  unlockedAchievements: [],
  claimedAchievements: [],
  dailyGoals: createDailyGoals(),
  dailyResetDate: getTodayKey(),
  autoBattle: createAutoBattle("mysticMeadow"),
  lastLoot: null,
  lastSavedAt: Date.now(),
  eggAnswers: {},
  eggTaps: 0,
  phase: "egg",
  currentQuestionIndex: 0,
  journeyStep: 0,
  activeScreen: "egg",
  lastBattle: null,
  adventureRun: null,
  adventureCompletions: {
    hatchlingTrail: 0,
    drakeExpedition: 0,
    shadowVale: 0,
    emberDepths: 0,
    stonebackCrossing: 0,
    crystalCrag: 0,
    moonlessHollow: 0,
    skyRuins: 0,
    riftEdge: 0,
    ancientRift: 0
  },
  completedAdventureRuns: 0,
  furthestChapterReached: "hatchlingTrail" as AdventureDifficultyId,
  lastAdventureRewards: null,
  hasSeenIntro: false,
  tutorialCompleted: false,
  lastLoginRewardDate: null,
  loginStreakDay: 0,
  settings: defaultSettings,
  playtestNotes: [],
  guidedPlaytest: {
    active: false,
    completedStepIds: [],
    startedAt: null
  },
  journeyEvents: {
    activeEventId: null,
    nextEventAt: Date.now() + journeyEventMinDelayMs,
    activeEffects: []
  },
  returnPresence: {
    active: false,
    startedAt: null,
    awayDurationMs: 0,
    line: "",
    offlineReward: 0,
    pendingOfflineReward: 0,
    offlineBundle: null,
    rewardApplied: false,
    lastSaveDateBefore: null,
    lastSaveDateAfter: null
  },
  statUpgrades: { attack: 0, defense: 0, health: 0 },
  buyUpgrades: {},
  pendingStoryCard: null,
  runLevel: initialRunLevel,
  energy: ENERGY_MAX,
  energyMax: ENERGY_MAX,
  lastEnergyAt: Date.now(),
  lastDailyEnergyRefillDate: null
};

const elementStatBonus: Record<DragonElement, Partial<Stats>> = {
  fire: { attack: 8, speed: 2 },
  water: { health: 22, speed: 3 },
  earth: { health: 14, defense: 6 },
  light: { attack: 4, health: 12, critChance: 3, speed: 1 },
  dark: { attack: 5, health: 8, critChance: 3, speed: 2 }
};

export const elementAdvantage: Record<DragonElement, DragonElement[]> = {
  fire: ["earth"],
  earth: ["water"],
  water: ["fire"],
  light: ["dark"],
  dark: ["light"]
};

export function getElementMatchupMultiplier(attacker: DragonElement, defender: DragonElement) {
  return elementAdvantage[attacker]?.includes(defender) ? 1.22 : 1;
}

export function getDragonForm(stage: DragonStage, element: DragonElement | null) {
  const resolvedElement = element ?? "fire";
  return dragonForms.find((form) => form.stage === stage && form.element === resolvedElement) ?? dragonForms[0];
}

export function getUpgradeCost(state: GameState, stat: keyof Stats) {
  const statValue = state.dragon.stats[stat];
  const base = stat === "health" ? BALANCE.upgrades.statUpgrade.healthBaseCost : BALANCE.upgrades.statUpgrade.otherBaseCost;
  return applyUpgradeCostBonus(
    state,
    Math.round(base + statValue * BALANCE.upgrades.statUpgrade.statValueMultiplier + state.player.upgradesBought * BALANCE.upgrades.statUpgrade.purchaseScaling)
  );
}

const STAT_UPGRADE_BASE_COST: Record<"attack" | "defense" | "health", number> = {
  attack: 50,
  defense: 75,
  health: 100
};

export function getStatUpgradeCost(stat: "attack" | "defense" | "health", level: number): number {
  return Math.round(STAT_UPGRADE_BASE_COST[stat] * Math.pow(1.5, level));
}

function getJourneyEventDelayMs() {
  return journeyEventMinDelayMs + Math.floor(Math.random() * (journeyEventMaxDelayMs - journeyEventMinDelayMs));
}

export function scheduleNextJourneyEvent(now = Date.now()) {
  return now + getJourneyEventDelayMs();
}

function pickJourneyEventId(): JourneyEventId {
  const eventIds = Object.keys(journeyEventDefinitions) as JourneyEventId[];
  return eventIds[Math.floor(Math.random() * eventIds.length)] ?? "ancientShrine";
}

function pickReturnPresenceLine() {
  return returnPresenceLines[Math.floor(Math.random() * returnPresenceLines.length)] ?? "I missed you.";
}

function createReturnPresence(awayDurationMs: number, bundle: OfflineRewardBundle, lastSaveDateBefore: number | null) {
  return {
    active: true,
    startedAt: Date.now(),
    awayDurationMs,
    line: pickReturnPresenceLine(),
    offlineReward: bundle.gold,
    pendingOfflineReward: bundle.gold,
    offlineBundle: bundle,
    rewardApplied: false,
    lastSaveDateBefore,
    lastSaveDateAfter: null
  };
}

export function getActiveJourneyEffects(state: GameState, now = Date.now()) {
  return state.journeyEvents.activeEffects.filter((effect) => effect.expiresAt > now);
}

export function getJourneyEventEffectMultiplier(state: GameState, type: JourneyEventEffectType) {
  return getActiveJourneyEffects(state)
    .filter((effect) => effect.type === type)
    .reduce((multiplier, effect) => multiplier * effect.multiplier, 1);
}

function removeExpiredJourneyEffects(state: GameState, now = Date.now()) {
  const activeEffects = getActiveJourneyEffects(state, now);
  return activeEffects.length === state.journeyEvents.activeEffects.length
    ? state
    : {
        ...state,
        journeyEvents: {
          ...state.journeyEvents,
          activeEffects
        }
      };
}

export function getGoldPerSecond(state: GameState) {
  const base = 0;
  const treasureMultiplier = 1 + (state.treasures.glowingScale ?? 0) * 0.05 + (state.treasures.manaPearl ?? 0) * 0.04;
  const elementMultiplier = state.dragon.element === "water" ? 1.15 : 1;
  const traitMultiplier = hasEvolutionTrait(state, "tideheartDrake") ? 1.2 : 1;
  return Math.round(base * treasureMultiplier * elementMultiplier * traitMultiplier * getDragonSoulMultiplier(state) * getEquipmentBonusMultiplier(state, "adventureLoot") * getJourneyEventEffectMultiplier(state, "eps") * 10) / 10;
}

export function getTapGold(state: GameState) {
  const stageBonus = state.dragon.stage === "wyrm" ? 10 : state.dragon.stage === "dragon" ? 8 : state.dragon.stage === "drake" ? 4 : 1;
  const base = stageBonus + Math.floor(getGoldPerSecond(state) / 20);
  const treasureMultiplier = 1 + (state.treasures.tinyCrown ?? 0) * 0.05 + (state.treasures.phoenixEmber ?? 0) * 0.08;
  const elementMultiplier = state.dragon.element === "fire" ? 1.2 : 1;
  const traitMultiplier = hasEvolutionTrait(state, "flameclawDrake") ? 1.25 : 1;
  return Math.max(1, Math.floor(base * treasureMultiplier * elementMultiplier * traitMultiplier * getDragonSoulMultiplier(state) * getEquipmentBonusMultiplier(state, "adventureLoot") * getJourneyEventEffectMultiplier(state, "tap")));
}

export function getQuestIntervalMs(state: GameState) {
  const baseInterval = state.dragon.element === "fire" ? 2800 : 3400;
  const speedTempoBonus = Math.max(0, state.dragon.stats.speed) * 45;
  const stageTempoBonus =
    state.dragon.stage === "wyrm"
      ? 520
      : state.dragon.stage === "dragon"
        ? 380
        : state.dragon.stage === "drake"
          ? 220
          : 0;

  return Math.max(1600, Math.round(baseInterval - speedTempoBonus - stageTempoBonus));
}

export function getTreasureDropChance(state: GameState) {
  const power = getQuestPower(state);
  const baseChance = Math.min(BALANCE.dropRates.treasure.baseChanceCap, BALANCE.dropRates.treasure.baseChance + power * BALANCE.dropRates.treasure.powerScale);
  const elementMultiplier = state.dragon.element === "earth" ? BALANCE.dropRates.treasure.earthMultiplier : 1;
  const traitMultiplier = hasEvolutionTrait(state, "gemscaleDrake") ? BALANCE.dropRates.treasure.gemscaleMultiplier : 1;
  return Math.min(BALANCE.dropRates.treasure.maxChance, baseChance * elementMultiplier * traitMultiplier * getEquipmentBonusMultiplier(state, "treasureDrop"));
}

export function getOfflineRewardBundle(state: GameState, elapsedMs: number): OfflineRewardBundle {
  const chapters = state.completedAdventureRuns ?? 0;
  const hoursOffline = Math.min(elapsedMs / 3_600_000, 24);
  const offlineMultiplier = getOfflineRewardMultiplier(state);

  const goldPerHour = 50 + chapters * 25;
  const gold = Math.floor(goldPerHour * hoursOffline * offlineMultiplier);

  const gems = Math.floor(hoursOffline / 4);

  const equipChance = Math.min(0.9, (0.15 + chapters * 0.04) * (hoursOffline / 4));
  const equipmentItem = Math.random() < equipChance ? createEquipmentItem(state.currentArea) : null;

  const treasureChance = Math.min(0.9, (0.1 + chapters * 0.03) * (hoursOffline / 4));
  const treasureId = Math.random() < treasureChance ? pickTreasure(state.currentArea) : null;

  return { gold, gems, equipmentItem, treasureId };
}

export function getOfflineGoldReward(state: GameState, elapsedMs: number) {
  return getOfflineRewardBundle(state, elapsedMs).gold;
}

export function getDragonSoulMultiplier(state: GameState) {
  return 1 + state.dragonSouls * BALANCE.reincarnation.soulBonusPerSoul;
}

export function getReincarnationSoulsGained(state: GameState) {
  if (state.dragon.stage !== "wyrm") {
    return 0;
  }

  const totalPotentialSouls = Math.floor(Math.sqrt((state.completedAdventureRuns ?? 0) * 10));
  return Math.max(0, totalPotentialSouls - state.dragonSouls);
}

export function canReincarnate(state: GameState) {
  return state.dragon.stage === "wyrm";
}

export function getDragonPower(state: GameState) {
  const stagePower =
    state.dragon.stage === "wyrm"
      ? 900
      : state.dragon.stage === "dragon"
        ? 620
        : state.dragon.stage === "drake"
          ? 360
          : state.dragon.stage === "hatchling"
            ? 140
            : 40;
  const economyPower = getGoldPerSecond(state) * 9 + getTapGold(state) * 28;
  const treasurePower = getTreasureTotal(state) * 35;
  const soulPower = state.dragonSouls * 75;
  return Math.max(1, Math.floor((stagePower + economyPower + treasurePower + soulPower) * getDragonSoulMultiplier(state)));
}

export function getCombatStatProfile(stats: Stats) {
  const critChance = Math.min(0.6, Math.max(0, stats.critChance) / 100 + stats.speed * 0.002);
  const critDamage = Math.max(1.1, stats.critDamage / 100);
  const blockChance = Math.min(0.5, Math.max(0, stats.block) / 100 + stats.defense * 0.006);
  const dodgeChance = Math.min(0.42, Math.max(0, stats.dodge) / 100 + stats.speed * 0.005);
  const blockReduction = Math.min(0.75, 0.28 + stats.defense * 0.018 + stats.block * 0.006);
  const speedTempo = Math.max(0, stats.speed) * 0.55;

  return {
    attack: stats.attack,
    health: stats.health,
    defense: stats.defense,
    speed: stats.speed,
    block: stats.block,
    dodge: stats.dodge,
    critChance,
    critDamage,
    blockChance,
    dodgeChance,
    blockReduction,
    speedTempo,
    critSummary: `${Math.round(critChance * 100)}% / ${Math.round(critDamage * 100)}%`,
    mitigationSummary: `${Math.round(blockChance * 100)}% block / ${Math.round(dodgeChance * 100)}% dodge`
  };
}

function rollCombatChance(chance: number) {
  return Math.random() < chance;
}

export function getBattleDamage(state: GameState) {
  const elementMultiplier = state.dragon.element === "fire" ? 1.15 : 1;
  const treasureMultiplier = 1 + (state.treasures.dragonFang ?? 0) * 0.05;
  const pathDamageMultiplier = getDragonPathBattleModifier(state).damageMultiplier;
  const profile = getCombatStatProfile(getRunCardBoostedStats(state));
  const critMultiplier = 1 + profile.critChance * (profile.critDamage - 1);
  const statMultiplier = 1 + (profile.attack * 0.008) + (profile.speedTempo * 0.004);
  return Math.max(1, Math.floor(getDragonPower(state) * 0.18 * statMultiplier * critMultiplier * elementMultiplier * treasureMultiplier * pathDamageMultiplier * getEquipmentBonusMultiplier(state, "battleDamage") * getJourneyEventEffectMultiplier(state, "battleDamage")));
}

export function getBattleRewardGold(state: GameState) {
  const areaIndex = areaOrder.indexOf(state.autoBattle.areaId);
  const areaMultiplier = Math.max(1, areaIndex + 1);
  const baseReward = 12 * areaMultiplier + getSoftCappedBattleRewardDefeats(state.autoBattle.defeatedCount) * (4 + areaMultiplier);
  const elementMultiplier = state.dragon.element === "earth" ? 1.1 : 1;
  const treasureMultiplier = 1 + (state.treasures.titanStone ?? 0) * 0.08;
  return Math.max(
    1,
    Math.floor(
      baseReward *
        BALANCE.essenceRewards.autoProgressionMultiplier *
        elementMultiplier *
        treasureMultiplier *
        getDragonSoulMultiplier(state) *
        getEquipmentBonusMultiplier(state, "questReward") *
        getJourneyEventEffectMultiplier(state, "questReward") *
        getNearEvolutionRewardAssistMultiplier(state)
    )
  );
}

function getSoftCappedBattleRewardDefeats(defeatedCount: number) {
  const { firstThreshold, firstReduction, secondThreshold, secondReduction } = BALANCE.battleRewardSoftCap;
  if (defeatedCount <= firstThreshold) {
    return defeatedCount;
  }

  const normalDefeats = firstThreshold;
  const midDefeats = Math.min(defeatedCount, secondThreshold) - firstThreshold;
  const lateDefeats = Math.max(0, defeatedCount - secondThreshold);
  return normalDefeats + midDefeats * (1 - firstReduction) + lateDefeats * (1 - secondReduction);
}

function applyUpgradeCostBonus(state: GameState, cost: number) {
  return Math.max(1, Math.floor(cost * getUpgradeCostMultiplier(state)));
}

export function getQuestRewardMultiplier(state: GameState) {
  return (
    BALANCE.essenceRewards.autoProgressionMultiplier *
    areaDefinitions[state.currentArea].rewardMultiplier *
    (1 + (state.treasures.ancientCoin ?? 0) * BALANCE.questRewardScaling.ancientCoinBonus) *
    (hasEvolutionTrait(state, "ashwingDrake") ? BALANCE.questRewardScaling.ashwingTraitMultiplier : 1) *
    getDragonSoulMultiplier(state) *
    getEquipmentBonusMultiplier(state, "questReward") *
    getJourneyEventEffectMultiplier(state, "questReward") *
    getNearEvolutionRewardAssistMultiplier(state)
  );
}

export function canEvolveToNextStage(state: GameState): boolean {
  if (state.dragon.stage === "hatchling") {
    return (state.adventureCompletions?.ancientRift ?? 0) >= 1;
  }
  const requirement = getEvolutionChapterRequirement(state.dragon.stage);
  return requirement !== null && (state.completedAdventureRuns ?? 0) >= requirement;
}

export function getEvolutionProgressRatio(state: GameState) {
  if (state.dragon.stage === "hatchling") {
    return (state.adventureCompletions?.ancientRift ?? 0) >= 1 ? 1 : Math.min(0.95, (state.completedAdventureRuns ?? 0) / 10);
  }
  const requirement = getEvolutionChapterRequirement(state.dragon.stage);
  if (!requirement) return 0;
  return Math.min(1, (state.completedAdventureRuns ?? 0) / requirement);
}

export function getNearEvolutionRewardAssistMultiplier(state: GameState) {
  return getEvolutionProgressRatio(state) >= BALANCE.softProgressionAssist.rewardAssistThreshold ? BALANCE.softProgressionAssist.rewardAssistMultiplier : 1;
}

export function isNearEvolutionExcitement(state: GameState) {
  return getEvolutionProgressRatio(state) >= BALANCE.softProgressionAssist.excitementThreshold;
}

export function getCriticalTapChance(state: GameState) {
  const baseChance = isNearEvolutionExcitement(state) ? BALANCE.softProgressionAssist.excitedCriticalTapChance : BALANCE.softProgressionAssist.baseCriticalTapChance;
  return Math.min(0.75, baseChance * getJourneyEventEffectMultiplier(state, "criticalTap"));
}

export function getUpgradeCostMultiplier(state: GameState) {
  const elementMultiplier = state.dragon.element === "earth" ? 0.85 : 1;
  const traitMultiplier = hasEvolutionTrait(state, "ironrootDrake") ? 0.9 : 1;
  const treasureMultiplier = Math.max(0.5, 1 - (state.treasures.worldrootSeed ?? 0) * 0.03);
  return elementMultiplier * traitMultiplier * treasureMultiplier * getJourneyEventEffectMultiplier(state, "upgradeCost");
}

export function getOfflineRewardMultiplier(state: GameState) {
  const elementMultiplier = state.dragon.element === "water" ? 1.25 : 1;
  const traitMultiplier = hasEvolutionTrait(state, "mistveilDrake") ? 1.25 : 1;
  const treasureMultiplier = 1 + (state.treasures.leviathanTear ?? 0) * 0.08;
  return elementMultiplier * traitMultiplier * treasureMultiplier;
}

export function getEquipmentBonusTotal(state: GameState, bonusType: EquipmentBonusType) {
  return Object.values(state.equippedItems ?? {}).reduce((total, item) => {
    return item?.bonusType === bonusType ? total + item.bonusPercent : total;
  }, 0);
}

function getEquipmentBonusMultiplier(state: GameState, bonusType: EquipmentBonusType) {
  return 1 + getEquipmentBonusTotal(state, bonusType) / 100;
}

function getEquipmentDropChance(state: GameState) {
  const areaIndex = Math.max(0, areaOrder.indexOf(state.currentArea));
  return Math.min(BALANCE.dropRates.equipment.maxChance, BALANCE.dropRates.equipment.baseChance + areaIndex * BALANCE.dropRates.equipment.areaBonus);
}

function pickEquipmentRarity(areaId: AreaId, lootTier = 0): EquipmentRarity {
  const areaIndex = Math.max(0, areaOrder.indexOf(areaId)) + Math.max(0, Math.floor(lootTier / 3));
  const roll = Math.random();
  const legendaryChance = BALANCE.dropRates.equipmentRarity.legendaryBase + areaIndex * BALANCE.dropRates.equipmentRarity.legendaryAreaBonus;
  const epicChance = BALANCE.dropRates.equipmentRarity.epicBase + areaIndex * BALANCE.dropRates.equipmentRarity.epicAreaBonus;
  const rareChance = BALANCE.dropRates.equipmentRarity.rareBase + areaIndex * BALANCE.dropRates.equipmentRarity.rareAreaBonus;

  if (roll < legendaryChance) {
    return "legendary";
  }
  if (roll < legendaryChance + epicChance) {
    return "epic";
  }
  if (roll < legendaryChance + epicChance + rareChance) {
    return "rare";
  }
  return "common";
}

function createEquipmentItem(areaId: AreaId, lootTier = 0): EquipmentItem {
  const slot = equipmentSlots[Math.floor(Math.random() * equipmentSlots.length)] ?? "horn";
  const rarity = pickEquipmentRarity(areaId, lootTier);
  const bonusTypes: EquipmentBonusType[] = ["adventureLoot", "questReward", "battleDamage", "treasureDrop"];
  const bonusType = bonusTypes[Math.floor(Math.random() * bonusTypes.length)] ?? "adventureLoot";
  const rarityDefinition = equipmentRarityDefinitions[rarity];
  const [minBonus, maxBonus] = rarityDefinition.bonusRange;
  const bonusPercent = minBonus + Math.floor(Math.random() * (maxBonus - minBonus + 1));
  const slotNames: Record<EquipmentSlot, string[]> = {
    horn: ["Moon Horn", "Cinder Horn", "Runed Horn"],
    scales: ["Guard Scales", "Gleam Scales", "Ancient Scales"],
    claws: ["Razor Claws", "Wild Claws", "Crystal Claws"],
    relic: ["Dragon Relic", "Lost Charm", "Elder Sigil"]
  };
  const name = slotNames[slot][Math.floor(Math.random() * slotNames[slot].length)] ?? equipmentSlotLabels[slot];

  return {
    id: `gear-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
    name,
    slot,
    rarity,
    bonusType,
    bonusPercent,
    sellValue: rarityDefinition.sellValue + bonusPercent * 6
  };
}

export function getSelectedEvolutionTrait(state: GameState) {
  const traitId = state.selectedEvolutionTraits.drake;
  if (!traitId) {
    return null;
  }

  return getEvolutionTraitById(traitId);
}

export function getEvolutionTraitById(traitId: EvolutionTraitId) {
  return Object.values(evolutionTraitDefinitions)
    .flat()
    .find((trait) => trait.id === traitId) ?? null;
}

function hasEvolutionTrait(state: GameState, traitId: EvolutionTraitId) {
  return Object.values(state.selectedEvolutionTraits).includes(traitId);
}

const EVOLUTION_CHAPTER_REQUIREMENTS: Partial<Record<DragonStage, number>> = {
  hatchling: 10,
  drake: 50,
  dragon: 100
};

export function getEvolutionChapterRequirement(stage: DragonStage): number | null {
  return EVOLUTION_CHAPTER_REQUIREMENTS[stage] ?? null;
}

function getManualNextStage(stage: DragonStage): DragonStage {
  switch (stage) {
    case "egg":
      return "hatchling";
    case "hatchling":
      return "drake";
    case "drake":
      return "dragon";
    case "dragon":
      return "wyrm";
    case "wyrm":
      return "wyrm";
    default:
      return stage;
  }
}

function getQuestPower(state: GameState) {
  const stagePower = state.dragon.stage === "wyrm" ? 10 : state.dragon.stage === "dragon" ? 8 : state.dragon.stage === "drake" ? 5 : 2;
  return stagePower + Math.floor(state.dragon.stats.attack / 10) + Math.floor(getGoldPerSecond(state) / 10);
}

function getNextArea(areaId: AreaId) {
  const currentIndex = areaOrder.indexOf(areaId);
  return areaOrder[Math.min(areaOrder.length - 1, currentIndex + 1)] ?? areaId;
}

function canUnlockArea(state: GameState, areaId: AreaId) {
  return state.autoBattle.defeatedCount >= areaDefinitions[areaId].unlockDefeats;
}

function createAutoBattle(areaId: AreaId, defeatedCount = 0): AutoBattleState {
  const enemies = autoBattleEnemyDefinitions[areaId];
  const enemyName = enemies[defeatedCount % enemies.length] ?? enemies[0];
  const areaIndex = areaOrder.indexOf(areaId);
  const enemyMaxHp = Math.floor(
    (BALANCE.enemyHpScaling.baseHp * Math.pow(BALANCE.enemyHpScaling.areaGrowth, Math.max(0, areaIndex)) +
      defeatedCount * (BALANCE.enemyHpScaling.defeatedBaseGrowth + areaIndex * BALANCE.enemyHpScaling.defeatedAreaGrowth)) *
      BALANCE.enemyHpScaling.hpMultiplier
  );
  return {
    areaId,
    enemyName,
    enemyHp: enemyMaxHp,
    enemyMaxHp,
    defeatedCount
  };
}

function getQuestIncrement(state: GameState, questId: IdleQuestId) {
  const power = getQuestPower(state);
  switch (questId) {
    case "defeatSlimes":
      return Math.max(1, Math.floor(power / 3));
    case "gatherCrystals":
      return Math.max(2, Math.floor(power / 2));
    case "findScale":
      return 1;
    default:
      return 1;
  }
}

function pickTreasure(areaId: AreaId = "mysticMeadow", lootTier = 0) {
  const areaIndex = Math.max(0, areaOrder.indexOf(areaId)) + Math.max(0, Math.floor(lootTier / 3));
  const roll = Math.random();
  const legendaryChance = BALANCE.dropRates.treasureRarity.legendaryBase + areaIndex * BALANCE.dropRates.treasureRarity.legendaryAreaBonus;
  const epicChance = BALANCE.dropRates.treasureRarity.epicBase + areaIndex * BALANCE.dropRates.treasureRarity.epicAreaBonus;
  const rareChance = BALANCE.dropRates.treasureRarity.rareBase + areaIndex * BALANCE.dropRates.treasureRarity.rareAreaBonus;
  const rarity: TreasureRarity =
    roll < legendaryChance
      ? "legendary"
      : roll < legendaryChance + epicChance
        ? "epic"
        : roll < legendaryChance + epicChance + rareChance
          ? "rare"
          : "common";
  const pool = treasureOrder.filter((treasureId) => treasureDefinitions[treasureId].rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)] ?? "tinyCrown";
}

function getTreasureTotal(state: GameState) {
  return treasureOrder.reduce((total, treasureId) => total + (state.treasures[treasureId] ?? 0), 0);
}

function resetDailyIfNeeded(state: GameState) {
  const today = getTodayKey();
  if (state.dailyResetDate === today) {
    return state;
  }

  return {
    ...state,
    dailyGoals: createDailyGoals(),
    dailyResetDate: today
  };
}

function addDailyProgress(state: GameState, goalId: DailyGoalId, amount: number) {
  const dailyState = resetDailyIfNeeded(state);
  const goal = dailyGoalDefinitions[goalId];
  const current = dailyState.dailyGoals[goalId] ?? { progress: 0, claimed: false };
  return {
    ...dailyState,
    dailyGoals: {
      ...dailyState.dailyGoals,
      [goalId]: {
        ...current,
        progress: Math.min(goal.target, current.progress + amount)
      }
    }
  };
}

function applyReward(state: GameState, reward: RewardDefinition) {
  const gold = reward.gold ?? 0;
  return syncAchievements({
    ...state,
    dragonSouls: state.dragonSouls + (reward.dragonSouls ?? 0),
    elementalShards: {
      fire: state.elementalShards.fire + (reward.shards?.fire ?? 0),
      water: state.elementalShards.water + (reward.shards?.water ?? 0),
      earth: state.elementalShards.earth + (reward.shards?.earth ?? 0),
      light: state.elementalShards.light + (reward.shards?.light ?? 0),
      dark: (state.elementalShards.dark ?? 0) + (reward.shards?.dark ?? 0)
    },
    player: {
      ...state.player,
      gold: state.player.gold + gold
    }
  });
}

function applyDailyLoginReward(state: GameState) {
  if (!hasPendingDailyLoginReward(state)) {
    return state;
  }

  const rewardDay = getPendingDailyLoginRewardDay(state);
  const definition = dailyLoginRewardDefinitions[rewardDay] ?? dailyLoginRewardDefinitions[1];
  if (rewardDay === 3) {
    const treasureDrop = pickTreasure(state.currentArea);
    return syncAchievements({
      ...state,
      loginStreakDay: rewardDay,
      lastLoginRewardDate: getTodayKey(),
      treasures: {
        ...state.treasures,
        [treasureDrop]: (state.treasures[treasureDrop] ?? 0) + 1
      },
      lastLoot: {
        id: Date.now(),
        message: `Daily login reward: ${treasureDefinitions[treasureDrop].name}.`,
        treasureId: treasureDrop
      }
    });
  }

  return applyReward(
    {
      ...state,
      loginStreakDay: rewardDay,
      lastLoginRewardDate: getTodayKey(),
      lastLoot: {
        id: Date.now(),
        message: `Daily login reward claimed: ${definition.title}.`
      }
    },
    definition.reward
  );
}

function resolveJourneyEventChoice(state: GameState, choiceId: string) {
  const now = Date.now();
  const eventId = state.journeyEvents.activeEventId;
  const event = eventId ? journeyEventDefinitions[eventId] : null;
  const choice = event?.choices.find((entry) => entry.id === choiceId);
  if (!eventId || !event || !choice) {
    return state;
  }

  if (choice.costGold && state.player.gold < choice.costGold) {
    return {
      ...state,
      lastLoot: {
        id: now,
        message: "Not enough gold for that choice."
      }
    };
  }

  const elementMatches = !choice.requiredElement || state.dragon.element === choice.requiredElement;
  const appliedEffect = elementMatches ? choice.effect : undefined;
  const riskApplies = choice.risk && (!choice.requiredElement || !elementMatches || Math.random() < 0.5);
  const treasureDrop = choice.reward?.treasure && (!riskApplies || Math.random() < 0.5) ? pickTreasure(state.currentArea) : null;
  const goldReward = choice.reward?.gold ?? 0;
  const goldCost = choice.costGold ?? 0;
  const goldLoss = riskApplies ? Math.floor(state.player.gold * (choice.risk?.goldLossPercent ?? 0)) : 0;
  const nextEffect: JourneyEventEffect | null = appliedEffect
    ? {
        id: `event-effect-${now}-${choice.id}`,
        label: appliedEffect.label,
        type: appliedEffect.type,
        multiplier: appliedEffect.multiplier,
        expiresAt: now + journeyEventEffectDurationMs
      }
    : null;

  const messages = [
    event.title,
    nextEffect ? nextEffect.label : null,
    treasureDrop ? `Found ${treasureDefinitions[treasureDrop].name}` : null,
    goldReward > 0 ? `+${goldReward} gold` : null,
    goldCost > 0 ? `-${goldCost} gold` : null,
    goldLoss > 0 ? `Risk cost -${goldLoss} gold` : null
  ].filter(Boolean);

  const nextState: GameState = {
    ...state,
    player: {
      ...state.player,
      gold: Math.max(0, state.player.gold - goldCost - goldLoss + goldReward)
    },
    treasures: treasureDrop
      ? {
          ...state.treasures,
          [treasureDrop]: (state.treasures[treasureDrop] ?? 0) + 1
        }
      : state.treasures,
    journeyEvents: {
      activeEventId: null,
      nextEventAt: scheduleNextJourneyEvent(now),
      activeEffects: nextEffect ? [...getActiveJourneyEffects(state, now), nextEffect] : getActiveJourneyEffects(state, now)
    },
    lastLoot: {
      id: now,
      message: messages.join(" | "),
      treasureId: treasureDrop ?? undefined
    }
  };

  return treasureDrop ? addDailyProgress(syncAchievements(nextState), "earnTreasure1", 1) : syncAchievements(nextState);
}

function createPlaytestNote(state: GameState, text: string): PlaytestNote {
  return {
    id: `note-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
    text: text.trim(),
    timestamp: Date.now(),
    stage: state.dragon.stage,
    element: state.dragon.element,
    essence: state.player.gold,
    area: state.currentArea,
    defeatedCount: state.autoBattle.defeatedCount
  };
}

function syncAchievements(state: GameState) {
  const unlocked = new Set(state.unlockedAchievements);
  if (state.dragon.stage !== "egg") {
    unlocked.add("firstHatch");
  }
  if (state.dragon.stage === "drake" || state.dragon.stage === "dragon" || state.dragon.stage === "wyrm") {
    unlocked.add("firstDrake");
  }
  if (state.dragon.stage === "dragon" || state.dragon.stage === "wyrm") {
    unlocked.add("firstDragon");
  }
  if (state.dragon.stage === "wyrm") {
    unlocked.add("firstWyrm");
  }
  if (state.totalReincarnations >= 1) {
    unlocked.add("soulbound");
  }
  if (getTreasureTotal(state) >= 5) {
    unlocked.add("treasureHoarder");
  }
  if ((state.completedAdventureRuns ?? 0) >= 10) {
    unlocked.add("essenceTycoon");
  }

  return {
    ...state,
    unlockedAchievements: achievementOrder.filter((achievementId) => unlocked.has(achievementId))
  };
}

function formatElementLootMessage(state: GameState, questTitle: string, lootParts: Array<string | null>) {
  const element = state.dragon.element ?? "fire";
  const lootText = lootParts.filter(Boolean).join(", ");
  switch (element) {
    case "fire":
      return `${elementBonusDefinitions.fire.lootTone}: ${questTitle} crushed for ${lootText}!`;
    case "water":
      return `${elementBonusDefinitions.water.lootTone}: ${questTitle} flows into ${lootText}.`;
    case "earth":
      return `${elementBonusDefinitions.earth.lootTone}: ${questTitle} grants ${lootText}.`;
    default:
      return `${questTitle}: ${lootText}`;
  }
}

export function getQuestProgress(state: GameState, questId: string) {
  const quest = quests.find((item) => item.id === questId);
  if (!quest) {
    return 0;
  }
  return Math.min(state.player[quest.metric], quest.target);
}

export function getXpToLevel(level: number) {
  return 70 + level * 35;
}

export function getElementScores(answers: Record<string, DragonElement>) {
  const scores: Record<DragonElement, number> = { fire: 0, water: 0, earth: 0, light: 0, dark: 0 };
  Object.values(answers).forEach((element) => {
    scores[element] += 1;
  });
  return scores;
}

export function getLeadingElement(answers: Record<string, DragonElement>): DragonElement {
  const scores = getElementScores(answers);
  return (Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0] as DragonElement) ?? "fire";
}

export function getAdventureNodeById(nodeId: string) {
  return adventureNodes.find((node) => node.id === nodeId);
}

export function getNodeKindLabel(kind: AdventureNode["kind"]) {
  switch (kind) {
    case "battle":
      return "Battle";
    case "elite":
      return "Elite";
    case "treasure":
      return "Treasure";
    case "shrine":
      return "Shrine";
    case "camp":
      return "Camp";
    case "shop":
      return "Shop";
    case "boss":
      return "Boss";
    default:
      return "Node";
  }
}

function applyAutoBattleAction(state: GameState) {
  const battle = state.autoBattle.areaId === state.currentArea ? state.autoBattle : createAutoBattle(state.currentArea);
  const damage = getBattleDamage({ ...state, autoBattle: battle });
  const nextHp = Math.max(0, battle.enemyHp - damage);

  if (nextHp > 0) {
    return {
      ...state,
      autoBattle: {
        ...battle,
        enemyHp: nextHp
      }
    };
  }

  const stateForReward = { ...state, autoBattle: battle };
  const rewardGold = getBattleRewardGold(stateForReward);
  const treasureDrop = Math.random() < getTreasureDropChance(stateForReward) ? pickTreasure(state.currentArea) : null;
  const equipmentDrop = Math.random() < getEquipmentDropChance(stateForReward) ? createEquipmentItem(state.currentArea) : null;
  const nextBattle = createAutoBattle(state.currentArea, battle.defeatedCount + 1);
  const victoryFlavor =
    state.dragon.element === "water"
      ? "A calm ward washes over your dragon."
      : state.dragon.element === "earth"
        ? "Stonebound strength turns victory into richer spoils."
        : "Flames tear through the enemy line.";
  const rewardParts = [
    `+${rewardGold} gold`,
    treasureDrop ? treasureDefinitions[treasureDrop].name : null,
    equipmentDrop ? `${equipmentRarityDefinitions[equipmentDrop.rarity].label} ${equipmentDrop.name}` : null
  ].filter(Boolean);

  const rewardedState: GameState = {
    ...state,
    autoBattle: nextBattle,
    treasures: treasureDrop
      ? {
          ...state.treasures,
          [treasureDrop]: (state.treasures[treasureDrop] ?? 0) + 1
        }
      : state.treasures,
    equipmentInventory: equipmentDrop ? [equipmentDrop, ...(state.equipmentInventory ?? [])] : state.equipmentInventory,
    player: {
      ...state.player,
      gold: state.player.gold + rewardGold
    },
    lastLoot: {
      id: Date.now(),
      message: `${battle.enemyName} defeated. ${victoryFlavor} ${rewardParts.join(", ")}`,
      treasureId: treasureDrop ?? undefined,
      equipmentId: equipmentDrop?.id
    }
  };

  return treasureDrop ? addDailyProgress(rewardedState, "earnTreasure1", 1) : rewardedState;
}

function addStats(stats: Stats, boost: Partial<Stats>): Stats {
  return {
    attack: stats.attack + (boost.attack ?? 0),
    health: stats.health + (boost.health ?? 0),
    defense: stats.defense + (boost.defense ?? 0),
    speed: stats.speed + (boost.speed ?? 0),
    block: stats.block + (boost.block ?? 0),
    dodge: stats.dodge + (boost.dodge ?? 0),
    critChance: stats.critChance + (boost.critChance ?? 0),
    critDamage: stats.critDamage + (boost.critDamage ?? 0)
  };
}

function stageStatBonus(stage: DragonStage, base: Stats): Partial<Stats> {
  const m = stage === "wyrm" ? 0.8 : stage === "dragon" ? 0.5 : stage === "drake" ? 0.25 : 0;
  if (m === 0) return {};
  return {
    attack: Math.floor(base.attack * m),
    health: Math.floor(base.health * m),
    defense: Math.floor(base.defense * m),
    speed: Math.floor(base.speed * m),
    block: Math.floor(base.block * m),
    dodge: Math.floor(base.dodge * m),
    critChance: Math.floor(base.critChance * m),
    critDamage: Math.floor(base.critDamage * m)
  };
}

function statUpgradeBonus(statUpgrades: { attack: number; defense: number; health: number } | undefined): Partial<Stats> {
  return {
    attack: (statUpgrades?.attack ?? 0) * 5,
    defense: (statUpgrades?.defense ?? 0) * 3,
    health: (statUpgrades?.health ?? 0) * 10
  };
}

function buyUpgradeStatBonus(buyUpgrades: Partial<Record<keyof Stats, number>>): Partial<Stats> {
  const result: Partial<Stats> = {};
  for (const key of Object.keys(buyUpgrades) as Array<keyof Stats>) {
    const count = buyUpgrades[key] ?? 0;
    if (count === 0) continue;
    (result as Record<string, number>)[key] = key === "health" ? count * 16 : key === "speed" ? count * 1 : count * 3;
  }
  return result;
}

function shopItemStatBonus(inventory: string[]): Partial<Stats> {
  const result: Partial<Stats> = {};
  for (const id of inventory) {
    const item = shopItems.find((s) => s.id === id);
    if (!item) continue;
    for (const key of Object.keys(item.statBoost) as Array<keyof Stats>) {
      (result as Record<string, number>)[key] = ((result as Record<string, number>)[key] ?? 0) + ((item.statBoost as Record<string, number>)[key] ?? 0);
    }
  }
  return result;
}

export function getStartingStats(state: GameState): Stats {
  const element = state.dragon.element ?? "fire";
  const base = addStats(baseStats, elementStatBonus[element]);
  const withStage = addStats(base, stageStatBonus(state.dragon.stage, base));
  const withPath = state.dragon.path ? addStats(withStage, dragonPathDefinitions[state.dragon.path].statBoost) : withStage;
  const withStatUpgrades = addStats(withPath, statUpgradeBonus(state.statUpgrades));
  const withBuyUpgrades = addStats(withStatUpgrades, buyUpgradeStatBonus(state.buyUpgrades ?? {}));
  return addStats(withBuyUpgrades, shopItemStatBonus(state.player.inventory));
}

export const adventureDifficultyDefinitions: Record<AdventureDifficultyId, { id: AdventureDifficultyId; chapter: number; title: string; nodeCount: 10 | 30 | 60; background: AdventureNode["scene"]; backgroundReveal?: { fromNode: number; scene: AdventureNode["scene"] }; enemyFamilies: string[]; difficultyMultiplier: number; lootTierBonus: number; unlockCompletions: number; description: string; element: DragonElement; enemyPool: string[]; bossEncounterId?: string }> = {
  hatchlingTrail: {
    id: "hatchlingTrail",
    chapter: 1,
    title: "Chapter 1: Warden's Gate",
    nodeCount: 30,
    background: "vaultStone",
    backgroundReveal: { fromNode: 22, scene: "lightMeadow" },
    enemyFamilies: ["gleam moths", "dawn sentinels", "sunmane lions"],
    difficultyMultiplier: 1.0,
    lootTierBonus: 0,
    unlockCompletions: 0,
    element: "light",
    enemyPool: ["gleam-moth", "dawn-sentinel", "sunmane-lion"],
    bossEncounterId: "aurora-warden",
    description: "The hatchling's first 30 steps out of the Warden's Vault wind through light crossings, shrines, trader camps, and elite ambushes. The Meadow's creatures are already coordinated. The Aurora Crown Warden waits at step 30 — pass it and the chapter closes."
  },
  drakeExpedition: {
    id: "drakeExpedition",
    chapter: 2,
    title: "Chapter 2: Sunbeam Spires",
    nodeCount: 30,
    background: "chapter2Light",
    enemyFamilies: ["gleam moths", "dawn sentinels", "sunmane lions"],
    difficultyMultiplier: 1,
    lootTierBonus: 2,
    unlockCompletions: 1,
    element: "light",
    enemyPool: ["gleam-moth", "dawn-sentinel", "sunmane-lion"],
    description: "The drake's element has crystallized and the Shadow Minions have noticed. This 30-stop expedition through the Sunbeam Spires chains light corridors, radiant shrines, and hoard caches. The creatures here are further corrupted than anything near the Vault. Some remember what they used to be."
  },
  shadowVale: {
    id: "shadowVale",
    chapter: 3,
    title: "Chapter 3: Tideglass Hollow",
    nodeCount: 30,
    background: "chapter3Water",
    enemyFamilies: ["tidecaller serpents", "deepmaw anglers", "coral golems"],
    difficultyMultiplier: 1.12,
    lootTierBonus: 3,
    unlockCompletions: 2,
    element: "water",
    enemyPool: ["tidecaller-serpent", "deepmaw-angler", "coral-golem"],
    description: "Tideglass Hollow sits where the tide meets the cavern shelf — glass-still water above, pressure and predators below. Thirty stops through flooded passages, tidal shrines, and deepmaw ambushes end at the Hollow Warden before the descent continues."
  },
  emberDepths: {
    id: "emberDepths",
    chapter: 4,
    title: "Chapter 4: Drowned Galleries",
    nodeCount: 30,
    background: "chapter4Water",
    enemyFamilies: ["tidecaller serpents", "deepmaw anglers", "coral golems"],
    difficultyMultiplier: 1.20,
    lootTierBonus: 4,
    unlockCompletions: 4,
    element: "water",
    enemyPool: ["tidecaller-serpent", "deepmaw-angler", "coral-golem"],
    description: "The Drowned Galleries are flooded ruin-halls the Rift pressure submerged generations ago. Thirty stops through sunken corridors, coral formations, and Drowned Gallery ambushes end at the Gallery Warden."
  },
  stonebackCrossing: {
    id: "stonebackCrossing",
    chapter: 5,
    title: "Chapter 5: Stoneback",
    nodeCount: 10,
    background: "chapter5Earth",
    enemyFamilies: ["crag tortoises", "quartz stags", "granite brutes"],
    difficultyMultiplier: 1.22,
    lootTierBonus: 4,
    unlockCompletions: 5,
    element: "earth",
    enemyPool: ["crag-tortoise", "quartz-stag", "granite-brute"],
    description: "Ten stops, two warden-class bosses. The Stoneback Hills garrison once held this crossing against the Rift's second push. The garrison dragons are gone. Their orders remain, absorbed by the Crag Tortoises and Granite Brutes that still patrol the route. Cross fast."
  },
  crystalCrag: {
    id: "crystalCrag",
    chapter: 6,
    title: "Chapter 6: Crystal Crag",
    nodeCount: 30,
    background: "chapter6Earth",
    enemyFamilies: ["crag tortoises", "quartz stags", "granite brutes"],
    difficultyMultiplier: 1.23,
    lootTierBonus: 5,
    unlockCompletions: 6,
    element: "earth",
    enemyPool: ["crag-tortoise", "quartz-stag", "granite-brute"],
    description: "Crystal Crag is where the Stoneback shelf meets the deep earth — quartz formations and granite pressure in the same passage, Void threading between the seams. Thirty stops through crystal corridors, Quartz Stag ambushes, and Granite Brute standoffs end at the Crystal Crag Warden."
  },
  moonlessHollow: {
    id: "moonlessHollow",
    chapter: 7,
    title: "Chapter 7: Ember Depths",
    nodeCount: 10,
    background: "chapter7Fire",
    enemyFamilies: ["cinder hounds", "ashwing phoenixes", "magma colossi"],
    difficultyMultiplier: 1.24,
    lootTierBonus: 5,
    unlockCompletions: 7,
    element: "fire",
    enemyPool: ["cinder-hound", "ashwing-phoenix", "magma-colossus"],
    description: "Ten stops, two warden-class bosses. The Ember Depths are fire-root corridors the Elder Wyrm's era used for forge tempering. The Rift filled them with Void pressure between the coal seams. Two wardens hold the exits. Move through fast."
  },
  skyRuins: {
    id: "skyRuins",
    chapter: 8,
    title: "Chapter 8: Ashfall Forge",
    nodeCount: 30,
    background: "chapter8Fire",
    enemyFamilies: ["cinder hounds", "ashwing phoenixes", "magma colossi"],
    difficultyMultiplier: 1.26,
    lootTierBonus: 6,
    unlockCompletions: 8,
    element: "fire",
    enemyPool: ["cinder-hound", "ashwing-phoenix", "magma-colossus"],
    description: "The Ashfall Forge is what remains of the old fire citadel — forge-halls and cooling chambers now choked with Void pressure. Thirty stops through ash corridors, Ashwing Phoenix rookeries, and Magma Colossus standoffs end at the Forge Warden."
  },
  riftEdge: {
    id: "riftEdge",
    chapter: 9,
    title: "Chapter 9: Shadow Vale",
    nodeCount: 10,
    background: "chapter9Dark",
    enemyFamilies: ["void wretches", "gloom hounds", "wraith knights"],
    difficultyMultiplier: 1.28,
    lootTierBonus: 6,
    unlockCompletions: 9,
    element: "dark",
    enemyPool: ["void-wretch", "gloom-hound", "wraith-knight"],
    description: "Ten stops, three warden-class bosses. The Void pressure here has direction — everything points toward the Ancient Rift. Void Wretches and Wraith Knights patrol the approach. The Shadow of the First Demon Lord is one chapter ahead. The wardens here are its advance notice that something is coming."
  },
  ancientRift: {
    id: "ancientRift",
    chapter: 10,
    title: "Chapter 10: The Moonless Throne",
    nodeCount: 60,
    background: "chapter10Dark",
    enemyFamilies: ["void wretches", "gloom hounds", "wraith knights"],
    difficultyMultiplier: 1.32,
    lootTierBonus: 5,
    unlockCompletions: 3,
    element: "dark",
    enemyPool: ["void-wretch", "gloom-hound", "wraith-knight"],
    bossEncounterId: "shadow-demon-lord",
    description: "Chapter 10 is a 60-stop mythic descent through the Moonless Throne. The Shadow of the First Demon Lord waits at stop 60 — defeat it to break the seal and unlock drake evolution."
  }
};

const adventureDifficultyOrder: AdventureDifficultyId[] = [
  "hatchlingTrail",
  "drakeExpedition",
  "shadowVale",
  "emberDepths",
  "stonebackCrossing",
  "crystalCrag",
  "moonlessHollow",
  "skyRuins",
  "riftEdge",
  "ancientRift"
];

export function getNextAdventureDifficultyId(currentId?: AdventureDifficultyId): AdventureDifficultyId {
  const currentIndex = adventureDifficultyOrder.indexOf(currentId ?? "hatchlingTrail");
  return adventureDifficultyOrder[Math.min(adventureDifficultyOrder.length - 1, Math.max(0, currentIndex) + 1)] ?? "drakeExpedition";
}

function getAdventureDifficulty(id?: AdventureDifficultyId) {
  return adventureDifficultyDefinitions[id ?? "hatchlingTrail"] ?? adventureDifficultyDefinitions.hatchlingTrail;
}

function getAdventureLootTier(state: GameState, difficultyId: AdventureDifficultyId = "drakeExpedition") {
  const completedAdventureRuns = state.completedAdventureRuns ?? 0;
  const difficulty = getAdventureDifficulty(difficultyId);
  return completedAdventureRuns * 2 + (state.adventureCompletions?.[difficultyId] ?? 0) * 3 + difficulty.lootTierBonus + Math.floor(getEquipmentBonusTotal(state, "adventureLoot") / 5);
}

const shadowValeStopTitles = [
  "Gloamroot Crossing",
  "Duskmire Cache",
  "Nightglass Ambush",
  "Eclipse Shrine",
  "Umbral Camp",
  "Shadow Boar Ravine",
  "Moonless Market",
  "Void Wisp Veil",
  "Eclipse Knight Gate",
  "Shadow Hoard Warden"
];

function getShadowValeNodeTitle(node: AdventureNode, step: number) {
  if (node.kind === "boss") {
    return "Shadow Hoard Warden";
  }
  return shadowValeStopTitles[(step - 1) % shadowValeStopTitles.length] ?? `Shadow Vale Stop ${step}`;
}

function getShadowValeNodeDescription(node: AdventureNode, step: number) {
  if (node.kind === "boss") {
    return "The Shadow Hoard Warden was a guardian once — the kind that protected rather than threatened. What the Rift left behind kept the job but forgot the reason. Light and Dark strikes both land harder here.";
  }
  if (node.kind === "elite") {
    return `An elite creature crosses the path at stop ${step}. Whatever it was before the Vale claimed it, it carries that history in the way it moves — not mindless, not fully gone.`;
  }
  if (node.kind === "battle") {
    return `The creature blocking the path at stop ${step} has shadow edges where its natural element used to show. It was something ordinary before the Rift reached this deep. Light and Dark strikes hit harder — read the enemy before committing.`;
  }
  if (node.kind === "camp") {
    return "A low purple campfire holds its circle against the mist. Someone built this camp knowing the Vale would press in. The warmth is deliberate — a kindness left by whoever passed through before the shadow came.";
  }
  if (node.kind === "shrine") {
    return "An eclipse shrine offers recovery, but the blessing requires the dragon to acknowledge what the darkness used to be. The Vale tests whether the hatchling can tell the difference between corruption and the thing that was corrupted.";
  }
  if (node.kind === "shop") {
    return "Nightglass traders work the vale because the profit margin is high and the questions are few. They sell charms that work against Shadow Minions without asking why the hatchling needs so many.";
  }
  return "The Shadow Vale folds the path into moonless roots, hidden caches, and creatures that remember — faintly — what it felt like to be something else.";
}

const emberDepthsStopTitles = [
  "Ash-Vein Corridor",
  "Cinder Golem Post",
  "Forge-Stone Cache",
  "Ember Boar Den",
  "Soot Shrine",
  "Smoldering Camp",
  "Coalclaw Ambush",
  "Deep Forge Ruin",
  "Cinderwall Gate",
  "Ember Depths Warden"
];

function getEmberDepthsNodeTitle(node: AdventureNode, step: number) {
  if (node.kind === "boss") return "Ember Depths Warden";
  return emberDepthsStopTitles[(step - 1) % emberDepthsStopTitles.length] ?? `Ember Depths Stop ${step}`;
}

function getEmberDepthsNodeDescription(node: AdventureNode, step: number) {
  if (node.kind === "boss") return "The Ember Depths Warden was a forge guardian before the Rift reached this deep. It kept the forge fires burning when everything else went cold. The job survived the corruption. The purpose did not.";
  if (node.kind === "elite") return `An elite creature guards the ash-vein at stop ${step}. Whatever it forged here before the Rift took it, it carries the weight of it in every movement — purposeful, like it still knows what the work was for.`;
  if (node.kind === "battle") return `The creature at stop ${step} has cinder edges where its natural element used to glow clean. The Rift filled the spaces between the fire with Void. It still burns, but in the wrong direction.`;
  if (node.kind === "camp") return "A forge-stone hollow that still radiates warmth without flame. Someone sheltered here long enough to carve a rest-mark into the wall. The carving is old. The warmth isn't.";
  if (node.kind === "shrine") return "An ember shrine built into the rock-face by the Elder Wyrm's workers, or someone who knew her methods. The blessing is fire-aligned — it restores what the Depths tried to drain.";
  if (node.kind === "shop") return "A scavenger works the deep ash-veins because the forge relics down here are worth more than anything surface traders see. They don't ask how you got past the sentinels.";
  return "The Ember Depths fold inward — ash corridors, pressurized chambers, and creatures that remember a time when the fire served a forge and not a Rift.";
}

const stonebackCrossingStopTitles = [
  "Garrison Trail",
  "Basalt Rampart",
  "Stone Warden Post",
  "Rock Boar Ravine",
  "Crossing Shrine",
  "Militia Checkpoint",
  "Warden's Crossing Boss",
  "Basalt Golem Gate",
  "Stoneback Summit",
  "Crossing Warden"
];

function getStonebackCrossingNodeTitle(node: AdventureNode, step: number) {
  if (step === 5 || node.kind === "boss") return step === 10 ? "Crossing Warden" : "Stoneback Garrison Commander";
  return stonebackCrossingStopTitles[(step - 1) % stonebackCrossingStopTitles.length] ?? `Stoneback Stop ${step}`;
}

function getStonebackCrossingNodeDescription(node: AdventureNode, step: number) {
  if (node.kind === "boss" && step === 10) return "The Crossing Warden held this post through two Rift surges. It is not malicious. It was given orders it cannot stop following — guard the crossing, let nothing through. Defeating it doesn't dishonor it. It means the crossing needs a new kind of guardian now.";
  if (node.kind === "boss") return "The Stoneback Garrison Commander was the strategic center of the Hills defense before coordination passed to the Rift. It still commands. The commands are just wrong now.";
  if (node.kind === "elite") return `An elite Stone Golem blocks the trail at stop ${step}. These were the Stoneback garrison's heavy line — slow, methodical, and very difficult to move. They've been standing here since orders stopped coming and the Rift started giving new ones.`;
  if (node.kind === "battle") return `A patrol creature at stop ${step} holds its position with the discipline of something that was trained to hold positions. Whatever gave the orders changed. The discipline remained.`;
  if (node.kind === "camp") return "A militia outpost that still has supply crates in it. The militia itself is long gone — some moved toward Stoneback Crossing, some didn't move at all. The supplies remained organized.";
  if (node.kind === "shrine") return "A shrine carved into the crossing-stone by the garrison dragons before they fell. The blessing is defensive — it holds what the Hills would otherwise take.";
  return "The Stoneback Hills move fast for something made of stone. The trail through them is ten stops that used to take a militia a day to clear. You are not a militia.";
}

const crystalCragStopTitles = [
  "Tideroot Passage",
  "Pearl Serpent Shallows",
  "Crystal Cache",
  "Cave Crab Narrows",
  "Moonwell Shrine",
  "Drowned Spirit Hollow",
  "Gemvein Ambush",
  "Crystal Crag Depths",
  "Tide Warden Gate",
  "Crystal Crag Warden"
];

function getCrystalCragNodeTitle(node: AdventureNode, step: number) {
  if (node.kind === "boss") return "Crystal Crag Warden";
  return crystalCragStopTitles[(step - 1) % crystalCragStopTitles.length] ?? `Crystal Crag Stop ${step}`;
}

function getCrystalCragNodeDescription(node: AdventureNode, step: number) {
  if (node.kind === "boss") return "The Crystal Crag Warden emerged from the intersection of tide-pressure and stone-memory. It was neither fish nor golem before the Rift harmonized them into something purposeful. Both elements fight through it now. Read which one leads before you commit.";
  if (node.kind === "elite") return `An elite cave creature blocks the crystal passage at stop ${step}. The Tide Cavern's elite fauna were already apex predators before the Rift enhanced them. The crystal growth along its flanks is the Rift's annotation — it marked the things worth keeping.`;
  if (node.kind === "battle") return `A Rift-touched creature guards the crystal vein at stop ${step}. The Tide Cavern's creatures have been absorbing Void pressure from the underground shelf for years. The crystal growths are the Rift's weight, visibly carried.`;
  if (node.kind === "camp") return "A tide-smoothed alcove where the current doesn't reach. Someone built a rest-point here using the crystal formations as windbreak. The crystal catches sound oddly — the camp is quieter than it should be underground.";
  if (node.kind === "shrine") return "A moonwell shrine fed by an underground spring that carries faint tidal essence. The blessing is water-aligned — it restores what the pressure and the Void have drained.";
  if (node.kind === "shop") return "A gem trader works the crystal veins because Crag crystals are worth more than surface gems once the Void pressure has been properly removed from them. They have tools for that. They don't explain where they got them.";
  return "Crystal Crag folds water and earth together in passages that flood, drain, and reform around the tidal cycle. The Rift's creatures here follow the same rhythm — regular, predictable, and precisely as dangerous as the tide.";
}

const moonlessHollowStopTitles = [
  "Rootveil Passage",
  "Hollow Bat Roost",
  "Void-Tree Ambush",
  "Dark Shrine",
  "First Hollow Warden",
  "Nightroot Depths",
  "Eclipsed Camp",
  "Gloamheart Crossing",
  "Hollow Summit",
  "Second Hollow Warden"
];

function getMoonlessHollowNodeTitle(node: AdventureNode, step: number) {
  if (node.kind === "boss" && step <= 5) return "First Hollow Warden";
  if (node.kind === "boss") return "Second Hollow Warden";
  return moonlessHollowStopTitles[(step - 1) % moonlessHollowStopTitles.length] ?? `Moonless Hollow Stop ${step}`;
}

function getMoonlessHollowNodeDescription(node: AdventureNode, step: number) {
  if (node.kind === "boss" && step <= 5) return "The First Hollow Warden was the forest's edge guardian — the thing that kept larger Void incursions from reaching the trees. The trees are gone now. The guardian remained, reclassified by the Rift as something to hold the void in rather than keep it out.";
  if (node.kind === "boss") return "The Second Hollow Warden sits at the Hollow's exit — the thing the Rift placed here to ensure whatever it stored in the Hollow couldn't easily leave. It doesn't know you're trying to get out, not in. That's a small advantage.";
  if (node.kind === "elite") return `An elite Hollow creature guards the rootveil at stop ${step}. The Moonless Hollow's apex fauna evolved to hunt without light. The Rift gave them something to hunt toward — Void pressure has direction, and they follow it.`;
  if (node.kind === "battle") return `A Void-touched creature crosses the path at stop ${step}. The Hollow's creatures don't navigate by sight — they navigate by essence. Whatever you are reads differently to them than ordinary prey, which makes this fight uncertain for both of you.`;
  if (node.kind === "camp") return "A campfire that burns cold — blue-white and very still in the Hollow's permanent dark. Whoever lit it knew that real warmth would draw the wrong attention. The cold flame is accurate about what it illuminates.";
  if (node.kind === "shrine") return "A dark shrine that the Hollow's original inhabitants built before the Void arrived. It was a prayer for moon-return. The Rift repurposed it into a marker. The blessing still works — the intent survives in the stone.";
  return "The Moonless Hollow moves without landmarks because there is no light to anchor memory to. The ten stops through it are brief and unforgiving. What the Rift stored here doesn't want company.";
}

const skyRuinsStopTitles = [
  "Citadel Outer Wall",
  "Cloud Harpy Rookery",
  "Sentinel Gate",
  "Aether Drake Crossing",
  "Sunbeam Shrine",
  "Storm Sentinel Array",
  "Upper Citadel Cache",
  "Aether Archive Ruins",
  "Citadel Spire Approach",
  "Sky Ruins Warden"
];

function getSkyRuinsNodeTitle(node: AdventureNode, step: number) {
  if (node.kind === "boss") return "Sky Ruins Warden";
  return skyRuinsStopTitles[(step - 1) % skyRuinsStopTitles.length] ?? `Sky Ruins Stop ${step}`;
}

function getSkyRuinsNodeDescription(node: AdventureNode, step: number) {
  if (node.kind === "boss") return "The Sky Ruins Warden is what the Citadel's final defensive AI became when the Rift reached its command architecture. It is still running its protection protocol — it simply has a different definition of what needs protecting now. The ruins, the Void pressure, and anything the Rift has deemed worth guarding.";
  if (node.kind === "elite") return `An elite Sky Ruins creature guards the Citadel approach at stop ${step}. The Cloud Harpies were the Citadel's defenders. The Aether Drakes were its dragons. Both are still doing their jobs — the job description just changed when the Rift reissued their orders.`;
  if (node.kind === "battle") return `A Storm Sentinel runs its patrol route at stop ${step}. The Sentinel network has been running automated defense protocols since the Citadel fell. It does not distinguish between Void-touched intruders and a hatchling dragon. Protocol is protocol.`;
  if (node.kind === "camp") return "A sheltered alcove in the Citadel walls where the automated defenses have a patrol gap. Someone found this gap a long time ago — there's evidence of extended stays. The gap is still there. So is the evidence.";
  if (node.kind === "shrine") return "A Sunbeam shrine built into the Citadel's foundation by the Light dragons who lived here. The Rift couldn't repurpose it — the intent was too specific, too clearly light-origin. It still blesses. It's the only thing in the ruins that still does what it was made to do.";
  if (node.kind === "shop") return "A salvager works the ruins because Citadel-era relics command extraordinary prices from the factions who know what they were. They do not ask how you got through the Sentinel network. They assume you have your reasons.";
  return "The Sky Ruins are thirty stops through a city that was magnificent and remembers it. The Cloud Harpies, the Storm Sentinels, the Aether Drakes — none of them chose what they became. They were just still there when the Rift arrived.";
}

const riftEdgeStopTitles = [
  "Void Threshold Approach",
  "Rift Scout Patrol",
  "First Edge Warden",
  "Void Pressure Ridge",
  "Herald Outpost",
  "Rift-Stone Cache",
  "Second Edge Warden",
  "Void Convergence",
  "Final Approach Gate",
  "Third Edge Warden"
];

function getRiftEdgeNodeTitle(node: AdventureNode, step: number) {
  if (node.kind === "boss" && step <= 3) return "First Edge Warden";
  if (node.kind === "boss" && step <= 7) return "Second Edge Warden";
  if (node.kind === "boss") return "Third Edge Warden";
  return riftEdgeStopTitles[(step - 1) % riftEdgeStopTitles.length] ?? `Rift Edge Stop ${step}`;
}

function getRiftEdgeNodeDescription(node: AdventureNode, step: number) {
  if (node.kind === "boss" && step <= 3) return "The First Edge Warden was placed here by the Rift's immune response at the moment it detected something significant approaching. It is a suppression measure. It is not expecting the thing it was sent to suppress to actually arrive.";
  if (node.kind === "boss" && step <= 7) return "The Second Edge Warden is the Rift's second-stage response. It registered that the first warden fell and escalated. It is heavier, more deliberate, and has been told exactly what it is guarding against. That information has not made it more confident.";
  if (node.kind === "boss") return "The Third Edge Warden stands at the last approach before the Ancient Rift itself. It is not the final challenge — that is one chapter ahead. But it was sent here to ensure that what arrives at the Rift's gate is worth the attention. Prove it.";
  if (node.kind === "elite") return `An elite Rift creature guards the approach at stop ${step}. The Void pressure here is high enough that ordinary Shadow Minions have been replaced with something the Rift considers more appropriate for this proximity to the source. They are correct to feel territorial.`;
  if (node.kind === "battle") return `A Rift-threshold creature holds the path at stop ${step}. The Void pressure here has direction — everything points toward the Rift's center, including the creatures. They are not lost. They know exactly where they are and what they are protecting.`;
  if (node.kind === "camp") return "A fortified shelter built by someone who spent significant time at the Rift's edge. The walls are thick, the markings are deliberate, and the entrance faces away from the Rift. Whoever built it knew which direction the pressure came from.";
  if (node.kind === "shrine") return "A shrine at the Rift's approach, built by someone who understood what they were asking for. The blessing does not fight the Void pressure — it acknowledges it and moves through it. There is a difference.";
  return "The Rift Edge is ten stops of concentrated Void pressure, three warden-class encounters, and the last measured distance between you and the Ancient Rift. The Shadow of the First Demon Lord can be felt from here.";
}

const hatchlingTrailBattleTitles: Partial<Record<number, string>> = {
  3: "Glimmer Slime Crossing",
  6: "Sunhide Boar Charge",
  9: "Radiant Wisp Ambush",
  10: "Dawnward Sentinel",
  12: "Prism Slime Crossing",
  15: "Gleamwing Dive",
  18: "Lightwell Gate",
  21: "Sunspire Basecamp",
  24: "Prism Vow Trial",
  27: "Dawn Sentinel Gate",
  30: "Aurora Crown Warden",
};

const hatchlingTrailBattleDescriptions: Partial<Record<number, string>> = {
  3: "Crystalline slimes block the crossing, refracting light in unpredictable arcs. Dodge or shatter them before their formations close.",
  6: "A sunhide boar bursts through radiant undergrowth. Fast and direct — its telegraphed charge doesn't make it easier to stop.",
  9: "Light-born wisps converge from above, drawn by the dragon's aura. Curious first, aggressive second — both phases are dangerous.",
  10: "A Vault perimeter construct holds its checkpoint. It was told to guard the gate. No one told it the Vault's purpose had changed.",
  12: "Prism slimes fill the meadow crossing, splitting light into angles that obscure impact windows. Read timing, not color.",
  15: "A gleamwing manta circles high before diving — light-fast, precise, and committed once it commits. Dodge windows are narrow.",
  18: "The lightwell's crossing guardian holds a narrow approach. Ancient in placement, deliberate in movement — it hasn't updated its threat assessment in a long time.",
  21: "Dawn sentinels at the sunspire basecamp move with more coordination than the earlier scouts. Something near the gate is directing them.",
  24: "The prism trial is a combat test set at the shrine's approach — not to block entry, but to measure what arrives.",
  27: "Two sentinels hold the final approach, reinforced by whatever has been coordinating the meadow since the first crossing.",
  30: "The Aurora Crown Warden is what the Vault's gate was built around — not protecting the gate, but testing what arrives at it. Pass it and the chapter closes.",
};

function getHatchlingTrailNodeTitle(node: AdventureNode, step: number): string {
  if (node.kind === "battle" || node.kind === "elite" || node.kind === "boss") {
    return hatchlingTrailBattleTitles[step] ?? node.title;
  }
  return node.title;
}

function getHatchlingTrailNodeDescription(node: AdventureNode, step: number): string {
  if (node.kind === "battle" || node.kind === "elite" || node.kind === "boss") {
    return hatchlingTrailBattleDescriptions[step] ?? node.description;
  }
  return node.description;
}

const SHADOW_DEMON_LORD_TITLE = "Shadow of the First Demon Lord";
const SHADOW_DEMON_LORD_DESCRIPTION =
  "A memory the Rift could not dissolve — the echo of the last soul who tried to command the Void before it consumed them. It does not fight out of hatred. It fights because it must know whether you are worthy of what comes next. Prove your power here, and the seal that has held back your drake form will finally crack. Fall here, and the Rift takes you instead.";

const SPRINT_CHAPTER_BOSS_STOPS: Partial<Record<AdventureDifficultyId, number[]>> = {
  stonebackCrossing: [5, 10],
  moonlessHollow: [5, 10],
  riftEdge: [3, 7, 10]
};

const shadowPool = ["shade-wisp", "creeping-shade", "hollow-shade"];
const SHADOW_EVERY = 4;

function scaleAdventureNodeForDifficulty(node: AdventureNode, step: number, difficultyId: AdventureDifficultyId): AdventureNode {
  const difficulty = getAdventureDifficulty(difficultyId);
  const cycle = Math.floor((step - 1) / 60);
  const shadowVale = difficultyId === "shadowVale";
  const isAncientRiftFinalBoss = difficultyId === "ancientRift" && step === difficulty.nodeCount && node.kind === "boss";
  const sprintBossStops = SPRINT_CHAPTER_BOSS_STOPS[difficultyId];
  const isSprintBoss = sprintBossStops?.includes(step) ?? false;
  const resolvedKind = isSprintBoss ? ("boss" as const) : node.kind;

  // Encounter + element resolution
  const isBossNode = resolvedKind === "boss";
  const isCombatNode = resolvedKind === "battle" || resolvedKind === "elite";
  const isChOne = difficulty.chapter === 1;
  const isShadowNode = !isChOne && isCombatNode && !isBossNode && step % SHADOW_EVERY === 0;

  const getEncounterId = (): string => {
    if (isBossNode && difficulty.bossEncounterId) return difficulty.bossEncounterId;
    if (isShadowNode) return shadowPool[(Math.floor(step / SHADOW_EVERY) - 1) % shadowPool.length] ?? shadowPool[0];
    const explicitId = node.encounterId && encounters.some(e => e.id === node.encounterId) ? node.encounterId : null;
    return explicitId ?? difficulty.enemyPool[(step - 1) % difficulty.enemyPool.length] ?? "";
  };

  const getNodeElement = (): DragonElement => {
    if (isShadowNode) return "dark";
    return difficulty.element;
  };

  const getTitle = () => {
    if (isAncientRiftFinalBoss) return SHADOW_DEMON_LORD_TITLE;
    if (shadowVale) return getShadowValeNodeTitle(node, step);
    if (difficultyId === "emberDepths") return getEmberDepthsNodeTitle({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "stonebackCrossing") return getStonebackCrossingNodeTitle({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "crystalCrag") return getCrystalCragNodeTitle({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "moonlessHollow") return getMoonlessHollowNodeTitle({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "skyRuins") return getSkyRuinsNodeTitle({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "riftEdge") return getRiftEdgeNodeTitle({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "hatchlingTrail") return getHatchlingTrailNodeTitle({ ...node, kind: resolvedKind }, step);
    return cycle > 0 ? `${difficulty.title}: ${node.title}` : node.title;
  };

  const getDescription = () => {
    if (isAncientRiftFinalBoss) return SHADOW_DEMON_LORD_DESCRIPTION;
    if (shadowVale) return getShadowValeNodeDescription(node, step);
    if (difficultyId === "emberDepths") return getEmberDepthsNodeDescription({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "stonebackCrossing") return getStonebackCrossingNodeDescription({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "crystalCrag") return getCrystalCragNodeDescription({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "moonlessHollow") return getMoonlessHollowNodeDescription({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "skyRuins") return getSkyRuinsNodeDescription({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "riftEdge") return getRiftEdgeNodeDescription({ ...node, kind: resolvedKind }, step);
    if (difficultyId === "hatchlingTrail") return getHatchlingTrailNodeDescription({ ...node, kind: resolvedKind }, step);
    return node.description;
  };

  return {
    ...node,
    kind: resolvedKind,
    id: (cycle > 0 || shadowVale || sprintBossStops) ? `${node.id}-${difficultyId}-${step}` : node.id,
    step,
    chapter: difficulty.chapter,
    chapterStop: step,
    evolutionMilestone: isAncientRiftFinalBoss,
    scene: (difficulty.backgroundReveal && step >= difficulty.backgroundReveal.fromNode ? difficulty.backgroundReveal.scene : difficulty.background),
    encounterId: getEncounterId(),
    element: getNodeElement(),
    title: getTitle(),
    description: getDescription(),
    difficulty: Math.round((node.difficulty * difficulty.difficultyMultiplier + cycle * 0.12) * 100) / 100
  };
}

function createAdventureRun(step = 1, difficultyId: AdventureDifficultyId = "hatchlingTrail", maxHp = baseStats.health): AdventureRun {
  const difficulty = getAdventureDifficulty(difficultyId);
  return {
    id: `run-${Date.now()}`,
    difficultyId,
    title: difficulty.title,
    background: difficulty.background,
    enemyFamilies: difficulty.enemyFamilies,
    step,
    maxSteps: difficulty.nodeCount,
    currentHp: maxHp,
    maxHp,
    nodes: getAdventureChoices(step, difficultyId),
    visitedNodeIds: [],
    pendingNodeId: null,
    status: "active",
    message: difficultyId === "ancientRift"
      ? `${difficulty.title}: clear all ${difficulty.nodeCount} stops. The Shadow of the First Demon Lord waits at stop ${difficulty.nodeCount} — defeat it to unlock the drake evolution.`
      : `${difficulty.title}: clear ${difficulty.nodeCount} chapter stops. Prep rewards and fights build toward the final boss.`
  };
}

function normalizeAdventureRun(run: AdventureRun | null | undefined, dragonMaxHp = baseStats.health): AdventureRun | null {
  if (!run) {
    return null;
  }

  const difficulty = getAdventureDifficulty(run.difficultyId);
  const step = Math.min(Math.max(1, run.step ?? 1), difficulty.nodeCount);
  const maxHp = Math.max(1, run.maxHp ?? dragonMaxHp);
  const currentHp = Math.min(maxHp, Math.max(0, run.currentHp ?? maxHp));
  return {
    ...run,
    title: difficulty.title,
    background: difficulty.background,
    enemyFamilies: difficulty.enemyFamilies,
    step,
    maxSteps: difficulty.nodeCount,
    currentHp,
    maxHp,
    nodes: getAdventureChoices(step, run.difficultyId),
    pendingNodeId: run.pendingNodeId ?? null,
    status: run.status ?? "active",
    message: (run.message ?? `${difficulty.title}: clear ${difficulty.nodeCount} chapter stops.`).replace("10 stops", `${difficulty.nodeCount} stops`)
  };
}

function getAdventureChoices(step: number, difficultyId: AdventureDifficultyId = "drakeExpedition") {
  const difficulty = getAdventureDifficulty(difficultyId);
  const normalizedStep = ((step - 1) % difficulty.nodeCount) + 1;
  const nodesForStep = adventureNodes.filter((node) => node.step === normalizedStep);
  const fallback = adventureNodes.filter((node) => node.kind === "boss");
  return (nodesForStep.length > 0 ? nodesForStep : fallback).map((node) =>
    scaleAdventureNodeForDifficulty(
      step === difficulty.nodeCount && node.kind !== "boss" ? (adventureNodes.find((candidate) => candidate.kind === "boss") ?? node) : node,
      step,
      difficultyId
    )
  );
}

function isFightNode(node: AdventureNode) {
  return node.kind === "battle" || node.kind === "elite" || node.kind === "boss";
}

function isChapterFinalBoss(run: AdventureRun, node: AdventureNode) {
  return node.kind === "boss" && run.step >= run.maxSteps;
}

function isChapterEvolutionMilestone(node?: AdventureNode) {
  return Boolean(node?.evolutionMilestone);
}

function getAdventureHpAfterFight(run: AdventureRun, battle: BattleResult, node: AdventureNode) {
  if (!battle.won) {
    return 0;
  }
  return Math.max(1, battle.playerHp);
}

function withAdventureHp(run: AdventureRun, currentHp: number) {
  return {
    ...run,
    currentHp: Math.min(run.maxHp, Math.max(0, currentHp))
  };
}

function getAdventureHpAfterRecoveryStop(run: AdventureRun, node: AdventureNode) {
  if (node.kind === "shrine") {
    const shrineBlessing = Math.ceil(run.maxHp * 0.5);
    const shrineFloor = Math.ceil(run.maxHp * 0.75);
    return Math.max(shrineFloor, run.currentHp + shrineBlessing);
  }
  if (node.kind === "camp") {
    const campMeal = Math.ceil(run.maxHp * 0.35);
    const campFloor = Math.ceil(run.maxHp * 0.55);
    return Math.max(campFloor, run.currentHp + campMeal);
  }
  return run.currentHp;
}

function withAdventureRecoveryStop(run: AdventureRun, node: AdventureNode) {
  return withAdventureHp(run, getAdventureHpAfterRecoveryStop(run, node));
}

function getNextRunState(run: AdventureRun, visitedNodeId: string, message: string, status: AdventureRun["status"] = "active") {
  if (status !== "active") {
    return {
      ...run,
      visitedNodeIds: [...run.visitedNodeIds, visitedNodeId],
      pendingNodeId: null,
      status,
      message
    };
  }

  const nextStep = Math.min(run.maxSteps, run.step + 1);
  return {
    ...run,
    step: nextStep,
    nodes: getAdventureChoices(nextStep, run.difficultyId),
    visitedNodeIds: [...run.visitedNodeIds, visitedNodeId],
    pendingNodeId: null,
    status,
    message
  };
}

function summarizeReward(reward: AdventureReward) {
  const parts = [
    reward.gold ? `${reward.gold} gold` : null,
    reward.xp ? `${reward.xp} XP` : null,
    reward.evolution && reward.evolution >= 10 ? "major boss reward" : null,
    reward.statBoostPct ? formatStatBoost(reward.statBoostPct) : null,
    reward.statBoostFlat ? formatStatBoost(reward.statBoostFlat) : null
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(", ") : "No reward";
}

function formatStatBoost(boost: Partial<Stats>) {
  return (Object.entries(boost) as Array<[keyof Stats, number]>)
    .map(([stat, amount]) => `+${amount} ${stat}`)
    .join(", ");
}

type AdventureRewardContext = {
  node?: AdventureNode;
  status?: AdventureRun["status"];
  nextStep?: number;
};

function shouldGrantAdventureTreasure(node?: AdventureNode) {
  return Boolean(node && (node.kind === "treasure" || node.kind === "elite" || node.kind === "boss"));
}

function shouldGrantAdventureEquipment(node?: AdventureNode) {
  return Boolean(node && (node.kind === "elite" || node.kind === "boss" || node.kind === "shop"));
}

function createAdventureRewardBundle(
  before: GameState,
  after: GameState,
  reward: AdventureReward,
  context: AdventureRewardContext,
  treasureDrop: TreasureId | null,
  equipmentDrop: EquipmentItem | null,
  energyRefund = 0
): AdventureRewardBundle {
  const lootGained = [
    reward.gold ? `${reward.gold} gold` : null,
    reward.xp ? `${reward.xp} XP` : null,
    treasureDrop ? treasureDefinitions[treasureDrop].name : null,
    equipmentDrop ? `${equipmentRarityDefinitions[equipmentDrop.rarity].label} ${equipmentDrop.name}` : null
  ].filter(Boolean) as string[];

  const statsImproved = (Object.keys(after.dragon.stats) as Array<keyof Stats>)
    .map((stat) => {
      const gained = after.dragon.stats[stat] - before.dragon.stats[stat];
      return gained > 0 ? `+${gained} ${stat}` : null;
    })
    .filter(Boolean) as string[];

  const beforeHoard = getTreasureTotal(before);
  const afterHoard = getTreasureTotal(after);
  const runMaxSteps = after.adventureRun?.maxSteps ?? 30;
  const runDifficultyId = after.adventureRun?.difficultyId ?? "hatchlingTrail";
  const nextStep = context.status === "complete" ? 1 : Math.min(runMaxSteps, context.nextStep ?? after.adventureRun?.step ?? 1);
  const isEvolutionBoss = isChapterEvolutionMilestone(context.node);
  const nextRecommendedAdventure = context.status === "complete"
    ? isEvolutionBoss
      ? "The seal is broken. Return to your Den and choose your Drake path."
      : "Return to the den, equip new loot, then start the next chapter."
    : runDifficultyId === "ancientRift"
      ? `Push to stop ${nextStep}/${runMaxSteps} — the Shadow of the First Demon Lord waits at stop ${runMaxSteps}.`
      : `Push to stop ${nextStep}/${runMaxSteps}.`;
  const evolutionProgress = isEvolutionBoss
    ? "The seal of the First Demon Lord is broken — drake evolution is now available"
    : runDifficultyId === "ancientRift"
      ? `Locked — defeat the Shadow of the First Demon Lord at stop ${runMaxSteps}`
      : "Complete the Ancient Rift to unlock drake evolution";

  const goldEarned = after.adventureRun?.runGoldEarned ?? (reward.gold ?? 0);
  const runLevelReached = after.runLevel?.level ?? 1;
  const fightsWon = after.adventureRun?.runFightsWon ?? 0;

  return {
    lootGained: lootGained.length > 0 ? lootGained : ["Route knowledge gained"],
    statsImproved: statsImproved.length > 0 ? statsImproved : ["No stat jump yet — claim the next node for a visible upgrade."],
    hoardProgress: `${afterHoard} treasures secured${afterHoard > beforeHoard ? ` (+${afterHoard - beforeHoard})` : ""}`,
    evolutionProgress,
    nextRecommendedAdventure,
    treasureDrop: treasureDrop ?? undefined,
    equipmentDrop: equipmentDrop ?? undefined,
    goldEarned,
    runLevelReached,
    fightsWon,
    energyRefund
  };
}

function reconcileRunHp(state: GameState, healOnPositiveDelta: boolean): GameState {
  const run = state.adventureRun;
  if (!run || run.status !== "active") return state;
  const newMax = getRunEffectiveStats(state).health;
  const oldMax = run.maxHp;
  if (newMax === oldMax) return state;
  const delta = newMax - oldMax;
  const newCurrent = healOnPositiveDelta
    ? Math.min(newMax, run.currentHp + Math.max(0, delta))
    : Math.min(newMax, run.currentHp);
  return {
    ...state,
    adventureRun: { ...run, maxHp: newMax, currentHp: Math.max(0, newCurrent) }
  };
}

function applyMidRunReward(state: GameState, reward: AdventureReward, isFightWin = false): GameState {
  let nextState = state;
  const goldGain = reward.gold ?? 0;
  if (goldGain > 0 || (reward.gems ?? 0) > 0) {
    nextState = {
      ...nextState,
      player: { ...nextState.player, gold: nextState.player.gold + goldGain, gems: nextState.player.gems + (reward.gems ?? 0) }
    };
  }
  if (nextState.adventureRun) {
    const runGoldEarned = (nextState.adventureRun.runGoldEarned ?? 0) + goldGain;
    const runFightsWon = isFightWin ? (nextState.adventureRun.runFightsWon ?? 0) + 1 : (nextState.adventureRun.runFightsWon ?? 0);
    const current = nextState.adventureRun.eventStatBoosts ?? {};
    const merged: Partial<Stats> = { ...current };
    if (reward.statBoostPct) {
      const startStats = nextState.adventureRun?.startStats ?? {};
      for (const key of Object.keys(reward.statBoostPct) as Array<keyof Stats>) {
        const pct = (reward.statBoostPct as Record<string, number>)[key] ?? 0;
        if (pct === 0) continue;
        const base = (startStats as Record<string, number>)[key] ?? 0;
        const raw = Math.round(base * pct / 100);
        const delta = raw !== 0 ? raw : (pct > 0 ? 1 : -1);
        (merged as Record<string, number>)[key] = ((merged as Record<string, number>)[key] ?? 0) + delta;
      }
    }
    if (reward.statBoostFlat) {
      for (const key of Object.keys(reward.statBoostFlat) as Array<keyof Stats>) {
        const delta = (reward.statBoostFlat as Record<string, number>)[key] ?? 0;
        if (delta === 0) continue;
        (merged as Record<string, number>)[key] = ((merged as Record<string, number>)[key] ?? 0) + delta;
      }
    }
    nextState = { ...nextState, adventureRun: { ...nextState.adventureRun, eventStatBoosts: merged, runGoldEarned, runFightsWon } };
  }
  // Reconcile after event stat boost: heal on positive HP delta (shrine/camp rewards raise both ceiling and current).
  nextState = reconcileRunHp(nextState, true);
  const xpGain = (reward.xp ?? 0) + (reward.evolution ?? 0);
  if (xpGain > 0) {
    nextState = { ...nextState, runLevel: applyRunLevelXp(nextState.runLevel ?? initialRunLevel, xpGain) };
  }
  return nextState;
}

function applyAdventureReward(state: GameState, reward: AdventureReward, fallbackEvolution = 0, context: AdventureRewardContext = {}, energyRefund = 0): GameState {
  if (context.status === "active") {
    return state;
  }

  const permanentReward = { ...reward, statBoostPct: undefined };
  const lootTier = getAdventureLootTier(state, context.node ? (state.adventureRun?.difficultyId ?? "drakeExpedition") : "drakeExpedition");
  const treasureDrop = shouldGrantAdventureTreasure(context.node) ? pickTreasure(state.currentArea, lootTier) : null;
  const equipmentDrop = shouldGrantAdventureEquipment(context.node) ? createEquipmentItem(state.currentArea, lootTier) : null;
  const withCurrencies: GameState = {
    ...state,
    dragon: {
      ...state.dragon,
      stats: state.dragon.stats
    },
    treasures: treasureDrop
      ? {
          ...state.treasures,
          [treasureDrop]: (state.treasures[treasureDrop] ?? 0) + 1
        }
      : state.treasures,
    equipmentInventory: equipmentDrop ? [equipmentDrop, ...(state.equipmentInventory ?? [])] : state.equipmentInventory,
    player: {
      ...state.player,
      gold: state.player.gold + (permanentReward.gold ?? 0),
      gems: state.player.gems + (permanentReward.gems ?? 0)
    }
  };

  const energyRefunded = energyRefund > 0 ? refundEnergy(withCurrencies, energyRefund) : withCurrencies;
  const evolutionGain = isChapterEvolutionMilestone(context.node) ? (permanentReward.evolution ?? fallbackEvolution) : 0;
  const leveledState = levelUpDragon(energyRefunded, permanentReward.xp ?? 0, evolutionGain);
  const adventureRewardBundle = createAdventureRewardBundle(state, leveledState, permanentReward, context, treasureDrop, equipmentDrop, energyRefund);
  const rewardedState: GameState = {
    ...leveledState,
    lastAdventureRewards: adventureRewardBundle,
    lastLoot: {
      id: Date.now(),
      message: `Adventure Return Chest: ${adventureRewardBundle.lootGained.join(", ")} | ${adventureRewardBundle.hoardProgress} | ${adventureRewardBundle.evolutionProgress} | loot improves after completed adventures`,
      treasureId: treasureDrop ?? undefined,
      equipmentId: equipmentDrop?.id
    }
  };

  return treasureDrop ? addDailyProgress(rewardedState, "earnTreasure1", 1) : rewardedState;
}

function levelUpDragon(state: GameState, _xpGain: number, _evolutionGain: number): GameState {
  const nextStage = getNextStage(state.dragon.stage, state.completedAdventureRuns ?? 0);
  if (nextStage === state.dragon.stage) return state;
  const withNewStage = { ...state, dragon: { ...state.dragon, stage: nextStage } };
  return { ...withNewStage, dragon: { ...withNewStage.dragon, stats: getStartingStats(withNewStage) } };
}

function getNextStage(stage: DragonStage, completedRuns: number): DragonStage {
  if (stage === "dragon" && completedRuns >= 100) return "wyrm";
  if (stage === "drake" && completedRuns >= 50) return "dragon";
  if (stage === "hatchling" && completedRuns >= 10) return "drake";
  return stage;
}

function chooseElement(answers: Record<string, DragonElement>, selectedElement?: DragonElement | null): DragonElement {
  return selectedElement ?? getLeadingElement(answers);
}

function scaleStats(stats: Stats, difficulty: number): Stats {
  return {
    attack: Math.round(stats.attack * difficulty),
    health: Math.round(stats.health * difficulty),
    defense: Math.round(stats.defense * difficulty),
    speed: Math.round(stats.speed * Math.max(0.9, difficulty * 0.96)),
    block: Math.round(stats.block * Math.max(0.85, difficulty * 0.9)),
    dodge: Math.round(stats.dodge * Math.max(0.85, difficulty * 0.88)),
    critChance: Math.round(stats.critChance * Math.max(0.9, difficulty * 0.92)),
    critDamage: Math.round(stats.critDamage * Math.max(1, 1 + (difficulty - 1) * 0.12))
  };
}

function getAdventureEnemyPressureMultiplier(node?: AdventureNode) {
  if (node?.chapter !== 3) {
    return 1;
  }
  const routeProgress = Math.min(1, Math.max(0, ((node.chapterStop ?? node.step) - 1) / 29));
  return Math.round((0.94 + routeProgress * 0.14) * 100) / 100;
}

export function getRunEffectiveStats(state: GameState): Stats {
  const run = state.adventureRun;
  const startStats = run?.startStats ?? getStartingStats(state);
  const eventBoosts = run?.eventStatBoosts ?? {};
  const baseForRun = addStats(startStats, eventBoosts);
  const activeRunCards = state.runLevel?.activeCards ?? [];
  if (activeRunCards.length === 0) return baseForRun;
  const delta = activeRunCards.reduce<Partial<Stats>>((acc, card) => {
    for (const key of Object.keys(card.statEffects) as Array<keyof Stats>) {
      (acc as Record<string, number>)[key] = ((acc as Record<string, number>)[key] ?? 0) + (card.statEffects[key] ?? 0);
    }
    return acc;
  }, {});
  return addStats(baseForRun, delta);
}

export function getRunCardBoostedStats(state: GameState): Stats {
  return getRunEffectiveStats(state);
}

// ─── Status effect engine ───────────────────────────────────────────────────
const BURN_ROUNDS = 3;
const BURN_DAMAGE_PER_TICK_MULT = 0.15;
const FREEZE_ROUNDS = 1;
const POISON_DAMAGE_PER_TICK_MULT = 0.10;
const POISON_STACKS_PER_APPLY = 1;
const POISON_ROUNDS = 3;
const CURSE_ROUNDS = 3;
const CURSE_VALUE = 20;
const BLESSING_ROUNDS = 3;
const BLESSING_VALUE = 20;

// ─── Proc skill catalog — 15 skills, one per (element, role) ────────────────

const PROC_SKILL_CATALOG: Record<string, ProcSkill> = {
  "fire-guardian": {
    id: "fire-guardian", name: "Ember Bulwark", attackVerb: "sear",
    trigger: { kind: "onCounter" }, chance: 0.60,
    effect: { secondaryAttack: { atkPct: 30 }, applyStatus: { type: "burn", damageAtkPct: 15, stacks: 1, rounds: 3 } }
  },
  "fire-raider": {
    id: "fire-raider", name: "Cinder Flurry", attackVerb: "blaze",
    trigger: { kind: "onHitLanded" }, chance: 0.45,
    effect: { secondaryAttack: { atkPct: 35 }, applyStatus: { type: "burn", damageAtkPct: 15, stacks: 1, rounds: 3 } }
  },
  "fire-mystic": {
    id: "fire-mystic", name: "Kindling Rhythm", attackVerb: "ignite",
    trigger: { kind: "everyNRounds", n: 3 }, chance: 1.0,
    effect: { secondaryAttack: { atkPct: 50 }, applyStatus: { type: "burn", damageAtkPct: 15, stacks: 1, rounds: 4 } }
  },
  "water-guardian": {
    id: "water-guardian", name: "Frost Ward", attackVerb: "chill",
    trigger: { kind: "onCounter" }, chance: 0.40,
    effect: { secondaryAttack: { atkPct: 25 }, applyStatus: { type: "freeze", damage: 0, stacks: 1, rounds: 1 } }
  },
  "water-raider": {
    id: "water-raider", name: "Riptide Strike", attackVerb: "surge",
    trigger: { kind: "onHitLanded" }, chance: 0.50,
    effect: { secondaryAttack: { atkPct: 55 } }
  },
  "water-mystic": {
    id: "water-mystic", name: "Glacial Cadence", attackVerb: "freeze",
    trigger: { kind: "everyNRounds", n: 4 }, chance: 1.0,
    effect: { secondaryAttack: { atkPct: 40 }, applyStatus: { type: "freeze", damage: 0, stacks: 1, rounds: 1 } }
  },
  "earth-guardian": {
    id: "earth-guardian", name: "Thornskin", attackVerb: "rake",
    trigger: { kind: "onCounter" }, chance: 0.70,
    effect: { secondaryAttack: { atkPct: 25 }, applyStatus: { type: "poison", damageAtkPct: 10, stacks: 1, rounds: 3 } }
  },
  "earth-raider": {
    id: "earth-raider", name: "Sparks", attackVerb: "fly",
    trigger: { kind: "everyNRounds", n: 2 }, chance: 0.60,
    effect: { secondaryAttack: { atkPct: 45 }, applyStatus: { type: "poison", damageAtkPct: 10, stacks: 1, rounds: 3 } }
  },
  "earth-mystic": {
    id: "earth-mystic", name: "Spore Cycle",
    trigger: { kind: "onHitCount", n: 3 }, chance: 1.0,
    effect: { applyStatus: { type: "poison", damageAtkPct: 12, stacks: 2, rounds: 3 } }
  },
  "light-guardian": {
    id: "light-guardian", name: "Sanctuary",
    trigger: { kind: "atHpThreshold", pct: 40 }, chance: 1.0,
    effect: { applyStatus: { type: "blessing", damage: 0, stacks: 1, rounds: 3, value: -20 }, healPct: 0 }
  },
  "light-raider": {
    id: "light-raider", name: "Radiant Lance", attackVerb: "pierce",
    trigger: { kind: "onHitLanded" }, chance: 0.40,
    effect: { secondaryAttack: { atkPct: 60 } }
  },
  "light-mystic": {
    id: "light-mystic", name: "Dawn Tempo",
    trigger: { kind: "everyNRounds", n: 3 }, chance: 1.0,
    effect: { applyStatus: { type: "blessing", damage: 0, stacks: 1, rounds: 3, value: 20 } }
  },
  "dark-guardian": {
    id: "dark-guardian", name: "Dread Aura",
    trigger: { kind: "onCounter" }, chance: 0.60,
    effect: { applyStatus: { type: "curse", damage: 0, stacks: 1, rounds: 3, value: 20 } }
  },
  "dark-raider": {
    id: "dark-raider", name: "Hex Fang", attackVerb: "rend",
    trigger: { kind: "onHitLanded" }, chance: 0.45,
    effect: { secondaryAttack: { atkPct: 30 }, applyStatus: { type: "curse", damage: 0, stacks: 1, rounds: 3, value: 15 } }
  },
  "dark-mystic": {
    id: "dark-mystic", name: "Withering Cycle",
    trigger: { kind: "everyNRounds", n: 3 }, chance: 1.0,
    effect: { applyStatus: { type: "curse", damage: 0, stacks: 1, rounds: 3, value: 30 } }
  }
};

export function getProcSkillsForDragon(dragon: DragonState): ProcSkill[] {
  const element = dragon.element ?? "fire";
  const role = dragon.path ? dragonPathDefinitions[dragon.path].role : null;
  const key = `${element}-${role ?? "raider"}`;
  const skill = PROC_SKILL_CATALOG[key];
  return skill ? [skill] : [];
}

export function getProcSkillsForEncounter(encounter: Encounter, node?: AdventureNode): ProcSkill[] {
  if (!node || (node.kind !== "elite" && node.kind !== "boss")) return [];
  const skill = PROC_SKILL_CATALOG[`${encounter.element}-mystic`];
  return skill ? [skill] : [];
}

// ─── Proc/trigger engine ────────────────────────────────────────────────────

type ProcOutcome = {
  targetHpDelta: number;
  attackerRageDelta: number;
  targetStatuses: StatusEffect[];
  attackerStatuses: StatusEffect[];
};

function matchesProcTrigger(
  skillTrigger: ProcSkill["trigger"],
  momentKind: ProcSkill["trigger"]["kind"],
  round: number,
  hitCount: number,
  attackerHpPct: number,
  hpThresholdFired: Set<number>
): boolean {
  if (skillTrigger.kind !== momentKind) return false;
  switch (skillTrigger.kind) {
    case "everyNRounds":  return round > 0 && round % skillTrigger.n === 0;
    case "onHitLanded":
    case "onCounter":
    case "atBattleStart": return true;
    case "onHitCount":    return hitCount === skillTrigger.n;
    case "atHpThreshold": {
      if (attackerHpPct <= skillTrigger.pct && !hpThresholdFired.has(skillTrigger.pct)) {
        hpThresholdFired.add(skillTrigger.pct);
        return true;
      }
      return false;
    }
  }
}

function tickProcs(
  skills: ProcSkill[],
  momentKind: ProcSkill["trigger"]["kind"],
  round: number,
  hitCount: number,
  attackerAtk: number,
  attackerHp: number,
  attackerMaxHp: number,
  attackerStatuses: StatusEffect[],
  targetStatuses: StatusEffect[],
  targetHp: number,
  hpThresholdFired: Set<number>,
  attackerLabel: string,
  log: string[]
): ProcOutcome {
  let targetHpDelta = 0;
  let attackerRageDelta = 0;
  let curTargetStatuses = targetStatuses;
  let curAttackerStatuses = attackerStatuses;
  const attackerHpPct = (attackerHp / Math.max(1, attackerMaxHp)) * 100;

  for (const skill of skills) {
    if (!matchesProcTrigger(skill.trigger, momentKind, round, hitCount, attackerHpPct, hpThresholdFired)) continue;
    if (!rollCombatChance(skill.chance)) continue;

    const { effect } = skill;
    const currentTargetHp = Math.max(0, targetHp - targetHpDelta);

    if (effect.secondaryAttack) {
      const base = Math.max(1, Math.round(attackerAtk * effect.secondaryAttack.atkPct / 100));
      const final = Math.max(1, Math.round(
        base *
        getCurseDamageDealtMult(curAttackerStatuses) *
        getBlessingDamageDealtMult(curAttackerStatuses) *
        getCurseDamageTakenMult(curTargetStatuses) *
        getBlessingDamageTakenMult(curTargetStatuses)
      ));
      targetHpDelta += final;
      const verb = skill.attackVerb ?? "hits";
      log.push(`${attackerLabel}${skill.name} ${verb} for ${final}!`);
    }

    if (effect.applyStatus) {
      const s = effect.applyStatus;
      const statusDamage = s.damage ?? (s.damageAtkPct ? Math.max(1, Math.round(attackerAtk * s.damageAtkPct / 100)) : 0);
      const newStatus: StatusEffect = { type: s.type, damage: statusDamage, stacks: s.stacks ?? 1, rounds: s.rounds, value: s.value };
      if (s.type === "blessing") {
        curAttackerStatuses = applyStatus(curAttackerStatuses, newStatus);
      } else if (currentTargetHp > 0) {
        curTargetStatuses = applyStatus(curTargetStatuses, newStatus);
      }
    }

    if (effect.gainRage !== undefined) {
      attackerRageDelta += effect.gainRage;
    }

    // effect.healPct: INERT — no heal system yet
    // TODO: implement healPct when heal path exists

    // effect.shieldPct: INERT — no shield system yet
    // TODO: implement shieldPct when shield system exists
  }

  return { targetHpDelta, attackerRageDelta, targetStatuses: curTargetStatuses, attackerStatuses: curAttackerStatuses };
}

function getBreathStatusLog(status: StatusEffect, breather: "dragon" | "enemy"): string {
  const isEnemy = breather === "enemy";
  switch (status.type) {
    case "burn":
      return isEnemy
        ? `The enemy breath ignites your dragon — burns for ${status.damage}/round (${status.rounds} rounds).`
        : `The breath ignites — enemy burns for ${status.damage}/round (${status.rounds} rounds).`;
    case "freeze":
      return isEnemy
        ? `The enemy frost breath freezes your dragon — turn lost!`
        : `The frost breath chills the enemy — frozen for a turn!`;
    case "poison":
      return isEnemy
        ? `The enemy earth breath poisons your dragon — ${status.damage}/round (${status.rounds} rounds).`
        : `The earth breath poisons the enemy — ${status.damage}/round (${status.rounds} rounds).`;
    case "curse":
      return isEnemy
        ? `The enemy shadow breath curses your dragon — takes +${status.value}% damage (${status.rounds} rounds).`
        : `The shadow breath curses the enemy — takes +${status.value}% damage (${status.rounds} rounds).`;
    case "blessing":
      return isEnemy
        ? `The enemy radiant breath blesses the enemy — deals +${status.value}% damage (${status.rounds} rounds).`
        : `The radiant breath blesses your dragon — deals +${status.value}% damage (${status.rounds} rounds).`;
    default:
      return `${isEnemy ? "Enemy" : "Dragon"} breath applies ${status.type}.`;
  }
}

function getBreathStatus(element: DragonElement, attackerAttack: number): { status: StatusEffect; target: "opponent" | "self" } | null {
  switch (element) {
    case "fire":  return { status: { type: "burn",     damage: Math.max(1, Math.round(attackerAttack * BURN_DAMAGE_PER_TICK_MULT)),   stacks: 1,                    rounds: BURN_ROUNDS    }, target: "opponent" };
    case "water": return { status: { type: "freeze",   damage: 0,                                                                      stacks: 1,                    rounds: FREEZE_ROUNDS  }, target: "opponent" };
    case "earth": return { status: { type: "poison",   damage: Math.max(1, Math.round(attackerAttack * POISON_DAMAGE_PER_TICK_MULT)), stacks: POISON_STACKS_PER_APPLY, rounds: POISON_ROUNDS }, target: "opponent" };
    case "dark":  return { status: { type: "curse",    damage: 0, stacks: 1, rounds: CURSE_ROUNDS,    value: CURSE_VALUE    }, target: "opponent" };
    case "light": return { status: { type: "blessing", damage: 0, stacks: 1, rounds: BLESSING_ROUNDS, value: BLESSING_VALUE }, target: "self" };
    default:      return null;
  }
}

function applyStatus(statuses: StatusEffect[], incoming: StatusEffect): StatusEffect[] {
  const existing = statuses.find(s => s.type === incoming.type);
  if (!existing) return [...statuses, incoming];
  return statuses.map(s => {
    if (s.type !== incoming.type) return s;
    if (s.type === "poison") return { ...s, stacks: s.stacks + incoming.stacks, damage: s.damage + incoming.damage, rounds: Math.max(s.rounds, incoming.rounds) };
    if (s.type === "curse") return { ...s, value: (s.value ?? 0) + (incoming.value ?? 0), rounds: Math.max(s.rounds, incoming.rounds) };
    if (s.type === "blessing") return { ...s, value: (s.value ?? 0) + (incoming.value ?? 0), rounds: Math.max(s.rounds, incoming.rounds) };
    return { ...s, rounds: Math.max(s.rounds, incoming.rounds) };
  });
}

function getCurseDamageTakenMult(statuses: StatusEffect[]): number {
  const curse = statuses.find(s => s.type === "curse");
  if (!curse || !curse.value || curse.value <= 0) return 1;
  return 1 + curse.value / 100;
}

function getCurseDamageDealtMult(statuses: StatusEffect[]): number {
  const curse = statuses.find(s => s.type === "curse");
  if (!curse || !curse.value || curse.value >= 0) return 1;
  return 1 + curse.value / 100;
}

function getBlessingDamageDealtMult(statuses: StatusEffect[]): number {
  const blessing = statuses.find(s => s.type === "blessing");
  if (!blessing || !blessing.value || blessing.value <= 0) return 1;
  return 1 + blessing.value / 100;
}

function getBlessingDamageTakenMult(statuses: StatusEffect[]): number {
  const blessing = statuses.find(s => s.type === "blessing");
  if (!blessing || !blessing.value || blessing.value >= 0) return 1;
  return 1 + blessing.value / 100;
}

function tickStatuses(
  statuses: StatusEffect[],
  hp: number,
  sideLabel: string,
  log: string[]
): { hp: number; statuses: StatusEffect[]; frozen: boolean } {
  let resultHp = hp;
  let frozen = false;
  const next: StatusEffect[] = [];
  for (const s of statuses) {
    if (s.type === "burn") {
      resultHp = Math.max(0, resultHp - s.damage);
      log.push(`${sideLabel}Burn sears for ${s.damage}!${s.rounds > 1 ? ` (${s.rounds - 1} round${s.rounds - 1 > 1 ? "s" : ""} left)` : " (fades)"}`);
    } else if (s.type === "poison") {
      const dmg = s.damage * s.stacks;
      resultHp = Math.max(0, resultHp - dmg);
      log.push(`${sideLabel}Poison seeps — ${dmg} damage (${s.stacks} stack${s.stacks > 1 ? "s" : ""}${s.rounds > 1 ? `, ${s.rounds - 1} left` : ", fades"}).`);
    } else if (s.type === "freeze") {
      frozen = true;
      log.push(`${sideLabel}Frozen — action lost!${s.rounds > 1 ? ` (${s.rounds - 1} round${s.rounds - 1 > 1 ? "s" : ""} left)` : " (thaws)"}`);
    } else if (s.type === "curse") {
      if (s.rounds === 1) {
        const label = (s.value ?? 0) >= 0 ? "Amplify" : "Weaken";
        log.push(`${sideLabel}${label} curse fades.`);
      }
    } else if (s.type === "blessing") {
      if (s.rounds === 1) {
        log.push(`${sideLabel}Blessing fades.`);
      }
    }
    if (s.rounds > 1) next.push({ ...s, rounds: s.rounds - 1 });
  }
  return { hp: resultHp, statuses: next, frozen };
}

// ─── Rage mechanic ──────────────────────────────────────────────────────────
const RAGE_CAP = 100;
const RAGE_FROM_LANDING_HIT = 40;
const RAGE_FROM_TAKING_HIT = 25;
const RAGE_BREATH_MULT = 0.35;

const rageBreathByElement: Record<DragonElement, string> = {
  fire: "Inferno Breath",
  water: "Glacial Breath",
  earth: "Venom Burst",
  light: "Radiant Burst",
  dark: "Shadow Strike"
};

// Side-agnostic rage tick + auto-cast helper.
// Call once per round per combatant: hitLanded = this side dealt a hit, hitTaken = received one.
// gainMultiplier hooks combo chains, class skills, and item bonuses without touching the formula.
// breathMult overrides per-enemy breath strength; isEnemy switches the log prefix.
// preFireRage = rage at cap before reset (used by UI to hold bar full until breath event).
function tickRageAndCast(
  currentRage: number,
  hitLanded: boolean,
  hitTaken: boolean,
  gainMultiplier: number,
  attackStat: number,
  element: DragonElement,
  targetAlive: boolean,
  breathMult: number = RAGE_BREATH_MULT,
  isEnemy: boolean = false
): { rage: number; preFireRage: number; breathDamage: number; log: string | null } {
  const gain = ((hitLanded ? RAGE_FROM_LANDING_HIT : 0) + (hitTaken ? RAGE_FROM_TAKING_HIT : 0)) * gainMultiplier;
  const newRage = currentRage + gain;
  if (newRage >= RAGE_CAP && targetAlive) {
    const breathDamage = Math.max(1, Math.round(attackStat * breathMult));
    const log = isEnemy
      ? `Enemy rage erupts — ${rageBreathByElement[element]} hits for ${breathDamage}!`
      : `Rage builds — ${rageBreathByElement[element]} erupts for ${breathDamage}!`;
    return { rage: 0, preFireRage: RAGE_CAP, breathDamage, log };
  }
  return { rage: newRage, preFireRage: newRage, breathDamage: 0, log: null };
}

function createBattle(state: GameState, node?: AdventureNode): BattleResult {
  const baseEncounter =
    encounters.find((item) => item.id === node?.encounterId) ??
    encounters.find((item) => item.stage === state.player.unlockedStage) ??
    encounters[encounters.length - 1];
  const encounter = node
    ? {
        ...baseEncounter,
        element: node.element ?? baseEncounter.element,
        stats: scaleStats(baseEncounter.stats, node.difficulty),
        rewardGold: baseEncounter.rewardGold + (node.reward.gold ?? 0),
        rewardXp: baseEncounter.rewardXp + (node.reward.xp ?? 0)
      }
    : baseEncounter;
  const dragonElement = state.dragon.element ?? "fire";
  const advantage = getElementMatchupMultiplier(dragonElement, encounter.element);
  const disadvantage = getElementMatchupMultiplier(encounter.element, dragonElement) > 1 ? 0.9 : 1;
  const pathBattleModifier = getDragonPathBattleModifier(state);
  const activeSkill = getActiveDragonSkill(state);
  const activeSkillBonus = getActiveSkillBattleBonus(activeSkill);
  const enemyPressureMultiplier = getAdventureEnemyPressureMultiplier(node);
  const dragonProfile = getCombatStatProfile(getRunCardBoostedStats(state));
  const enemyProfile = getCombatStatProfile(encounter.stats);
  let playerHp = node && state.adventureRun?.status === "active"
    ? Math.min(state.adventureRun.maxHp, Math.max(1, state.adventureRun.currentHp))
    : state.dragon.stats.health;
  const battleStartHp = playerHp;
  let enemyHp = encounter.stats.health;
  const rounds: string[] = [];
  let latestPlayerDamage = 0;
  let latestEnemyCounterDamage = 0;
  let totalPlayerDamage = 0;
  let totalEnemyCounterDamage = 0;
  const quickBattleRounds = 15;
  const quickBattleDamageMultiplier = 0.9;
  let rage = 0;
  let enemyRage = 0;
  const rageGainMultiplier = 1; // hook: combo %, counters, class skills, items multiply rage gain here
  const rageLog: Array<{ round: number; dragonRage: number; enemyRage: number }> = [];
  let playerStatuses: StatusEffect[] = [];
  let enemyStatuses: StatusEffect[] = [];
  const statusLog: StatusLogEntry[] = [];
  const playerMaxHp = playerHp;
  const enemyMaxHp = enemyHp;
  const playerProcSkills: ProcSkill[] = getProcSkillsForDragon(state.dragon);
  const enemyProcSkills: ProcSkill[] = getProcSkillsForEncounter(encounter, node);
  let playerHitCount = 0;
  let enemyHitCount = 0;
  const playerHpThresholdFired = new Set<number>();
  const enemyHpThresholdFired = new Set<number>();

  rounds.push("The clash begins.");
  if (node?.chapter === 3) {
    rounds.push(`Shadow pressure: enemy damage ramps from guarded early ambushes to ${Math.round(enemyPressureMultiplier * 100)}% pressure at this stop.`);
  }

  // --- atBattleStart procs ---
  {
    const r = tickProcs(playerProcSkills, "atBattleStart", 0, 0, dragonProfile.attack, playerHp, playerMaxHp, playerStatuses, enemyStatuses, enemyHp, playerHpThresholdFired, "", rounds);
    enemyHp = Math.max(0, enemyHp - r.targetHpDelta); totalPlayerDamage += r.targetHpDelta;
    enemyStatuses = r.targetStatuses; playerStatuses = r.attackerStatuses;
    rage = Math.min(RAGE_CAP, rage + r.attackerRageDelta);
  }
  {
    const r = tickProcs(enemyProcSkills, "atBattleStart", 0, 0, enemyProfile.attack, enemyHp, enemyMaxHp, enemyStatuses, playerStatuses, playerHp, enemyHpThresholdFired, `${encounter.name}: `, rounds);
    playerHp = Math.max(0, playerHp - r.targetHpDelta); totalEnemyCounterDamage += r.targetHpDelta;
    playerStatuses = r.targetStatuses; enemyStatuses = r.attackerStatuses;
    enemyRage = Math.min(RAGE_CAP, enemyRage + r.attackerRageDelta);
  }

  for (let round = 1; round <= quickBattleRounds && playerHp > 0 && enemyHp > 0; round += 1) {
    // --- everyNRounds + atHpThreshold procs (round top, before status ticks) ---
    {
      const r = tickProcs(playerProcSkills, "everyNRounds", round, playerHitCount, dragonProfile.attack, playerHp, playerMaxHp, playerStatuses, enemyStatuses, enemyHp, playerHpThresholdFired, "", rounds);
      enemyHp = Math.max(0, enemyHp - r.targetHpDelta); totalPlayerDamage += r.targetHpDelta;
      enemyStatuses = r.targetStatuses; playerStatuses = r.attackerStatuses;
      rage = Math.min(RAGE_CAP, rage + r.attackerRageDelta);
    }
    {
      const r = tickProcs(playerProcSkills, "atHpThreshold", round, playerHitCount, dragonProfile.attack, playerHp, playerMaxHp, playerStatuses, enemyStatuses, enemyHp, playerHpThresholdFired, "", rounds);
      enemyHp = Math.max(0, enemyHp - r.targetHpDelta); totalPlayerDamage += r.targetHpDelta;
      enemyStatuses = r.targetStatuses; playerStatuses = r.attackerStatuses;
      rage = Math.min(RAGE_CAP, rage + r.attackerRageDelta);
    }
    {
      const r = tickProcs(enemyProcSkills, "everyNRounds", round, enemyHitCount, enemyProfile.attack, enemyHp, enemyMaxHp, enemyStatuses, playerStatuses, playerHp, enemyHpThresholdFired, `${encounter.name}: `, rounds);
      playerHp = Math.max(0, playerHp - r.targetHpDelta); totalEnemyCounterDamage += r.targetHpDelta;
      playerStatuses = r.targetStatuses; enemyStatuses = r.attackerStatuses;
      enemyRage = Math.min(RAGE_CAP, enemyRage + r.attackerRageDelta);
    }
    {
      const r = tickProcs(enemyProcSkills, "atHpThreshold", round, enemyHitCount, enemyProfile.attack, enemyHp, enemyMaxHp, enemyStatuses, playerStatuses, playerHp, enemyHpThresholdFired, `${encounter.name}: `, rounds);
      playerHp = Math.max(0, playerHp - r.targetHpDelta); totalEnemyCounterDamage += r.targetHpDelta;
      playerStatuses = r.targetStatuses; enemyStatuses = r.attackerStatuses;
      enemyRage = Math.min(RAGE_CAP, enemyRage + r.attackerRageDelta);
    }
    if (enemyHp <= 0 || playerHp <= 0) break;

    // --- Tick player statuses (DoT, freeze) before player acts ---
    const playerTick = tickStatuses(playerStatuses, playerHp, "", rounds);
    playerHp = playerTick.hp;
    playerStatuses = playerTick.statuses;
    const playerFrozen = playerTick.frozen;
    if (playerHp <= 0) break;

    // --- Player attacks (skipped if frozen) ---
    let playerCrit = false;
    let playerDamage = 0;
    if (playerFrozen) {
      rounds.push(`Round ${round}: your dragon is frozen — attack lost.`);
    } else {
      playerCrit = rollCombatChance(dragonProfile.critChance);
      playerDamage = Math.max(
        4,
        Math.round(
          ((dragonProfile.attack * advantage + dragonProfile.speedTempo) - enemyProfile.defense) *
            pathBattleModifier.damageMultiplier *
            activeSkillBonus.damageMultiplier *
            quickBattleDamageMultiplier *
            (playerCrit ? dragonProfile.critDamage : 1) *
            getCurseDamageDealtMult(playerStatuses) *
            getBlessingDamageDealtMult(playerStatuses) *
            getCurseDamageTakenMult(enemyStatuses) *
            getBlessingDamageTakenMult(enemyStatuses)
        )
      );
      enemyHp = Math.max(0, enemyHp - playerDamage);
      latestPlayerDamage = playerDamage;
      totalPlayerDamage += playerDamage;
      rounds.push(`Round ${round}: ${pathBattleModifier.combatVerb} ${pathBattleModifier.tempoLabel}; your dragon ${playerCrit ? "CRIT " : ""}hits ${encounter.name} for ${playerDamage} (${Math.round(dragonProfile.critChance * 100)}% crit, ${Math.round(dragonProfile.critDamage * 100)}% crit damage).`);
      // --- onHitLanded + onHitCount procs (player hit) ---
      playerHitCount += 1;
      {
        const r = tickProcs(playerProcSkills, "onHitLanded", round, playerHitCount, dragonProfile.attack, playerHp, playerMaxHp, playerStatuses, enemyStatuses, enemyHp, playerHpThresholdFired, "", rounds);
        enemyHp = Math.max(0, enemyHp - r.targetHpDelta); totalPlayerDamage += r.targetHpDelta;
        enemyStatuses = r.targetStatuses; playerStatuses = r.attackerStatuses;
        rage = Math.min(RAGE_CAP, rage + r.attackerRageDelta);
      }
      {
        const r = tickProcs(playerProcSkills, "onHitCount", round, playerHitCount, dragonProfile.attack, playerHp, playerMaxHp, playerStatuses, enemyStatuses, enemyHp, playerHpThresholdFired, "", rounds);
        enemyHp = Math.max(0, enemyHp - r.targetHpDelta); totalPlayerDamage += r.targetHpDelta;
        enemyStatuses = r.targetStatuses; playerStatuses = r.attackerStatuses;
        rage = Math.min(RAGE_CAP, rage + r.attackerRageDelta);
      }
      if (activeSkill) {
        rounds.push(`Active bonus: ${activeSkill.name} (${activeSkill.trigger}) is slotted — ${activeSkillBonus.combatEffect}.`);
      }
      const activeSkillTrigger = resolveActiveSkillTriggeredDamage(activeSkill, playerCrit, playerDamage, round, enemyProfile.defense);
      if (activeSkillTrigger.damage > 0) {
        const triggeredDamage = Math.round(activeSkillTrigger.damage * getCurseDamageTakenMult(enemyStatuses) * getBlessingDamageTakenMult(enemyStatuses));
        enemyHp = Math.max(0, enemyHp - triggeredDamage);
        totalPlayerDamage += triggeredDamage;
        rounds.push(activeSkillTrigger.log);
      }
    }

    if (enemyHp <= 0) break;

    // --- Tick enemy statuses (DoT, freeze) before enemy acts ---
    const enemyHpBeforeStatusTick = enemyHp;
    const enemyTick = tickStatuses(enemyStatuses, enemyHp, `${encounter.name}: `, rounds);
    enemyHp = enemyTick.hp;
    enemyStatuses = enemyTick.statuses;
    totalPlayerDamage += enemyHpBeforeStatusTick - enemyHp;
    const enemyFrozen = enemyTick.frozen;
    if (enemyHp <= 0) break;

    // --- Enemy counter (skipped if frozen) ---
    let tookHit = false;
    if (enemyFrozen) {
      rounds.push(`${encounter.name} is frozen — counter skipped.`);
    } else if (rollCombatChance(dragonProfile.dodgeChance)) {
      rounds.push(`${encounter.name} lunges, but your dragon dodged with ${dragonProfile.speed} speed and ${Math.round(dragonProfile.dodgeChance * 100)}% dodge.`);
      const activeSkillDodgeCounter = resolveActiveSkillDodgeCounter(activeSkill, true, dragonProfile);
      if (activeSkillDodgeCounter.damage > 0) {
        const dodgeCounterDamage = Math.round(activeSkillDodgeCounter.damage * getCurseDamageTakenMult(enemyStatuses) * getBlessingDamageTakenMult(enemyStatuses));
        enemyHp = Math.max(0, enemyHp - dodgeCounterDamage);
        totalPlayerDamage += dodgeCounterDamage;
        rounds.push(activeSkillDodgeCounter.log);
      }
      // --- onCounter procs (player dodged, counter fires) ---
      {
        const r = tickProcs(playerProcSkills, "onCounter", round, playerHitCount, dragonProfile.attack, playerHp, playerMaxHp, playerStatuses, enemyStatuses, enemyHp, playerHpThresholdFired, "", rounds);
        enemyHp = Math.max(0, enemyHp - r.targetHpDelta); totalPlayerDamage += r.targetHpDelta;
        enemyStatuses = r.targetStatuses; playerStatuses = r.attackerStatuses;
        rage = Math.min(RAGE_CAP, rage + r.attackerRageDelta);
      }
    } else {
      tookHit = true;
      const enemyCrit = rollCombatChance(enemyProfile.critChance);
      const blocked = rollCombatChance(dragonProfile.blockChance);
      const rawEnemyDamage = Math.max(
        3,
        Math.round(
          ((enemyProfile.attack * disadvantage + enemyProfile.speedTempo) - dragonProfile.defense) *
            enemyPressureMultiplier *
            (1 - Math.min(0.85, pathBattleModifier.damageReduction + activeSkillBonus.damageReduction)) *
            (enemyCrit ? enemyProfile.critDamage : 1)
        )
      );
      const postBlockDamage = blocked ? Math.max(1, Math.round(rawEnemyDamage * (1 - dragonProfile.blockReduction))) : rawEnemyDamage;
      const enemyDamage = Math.max(1, Math.round(postBlockDamage * getCurseDamageDealtMult(enemyStatuses) * getBlessingDamageDealtMult(enemyStatuses) * getCurseDamageTakenMult(playerStatuses) * getBlessingDamageTakenMult(playerStatuses)));
      playerHp = Math.max(0, playerHp - enemyDamage);
      latestEnemyCounterDamage = enemyDamage;
      totalEnemyCounterDamage += enemyDamage;
      rounds.push(`${encounter.name} strikes back for ${enemyDamage}${enemyCrit ? " CRIT" : ""}${blocked ? `; blocked ${rawEnemyDamage - postBlockDamage} damage with ${Math.round(dragonProfile.blockChance * 100)}% block` : ""}.`);
      // --- onHitLanded + onHitCount procs (enemy hit) ---
      enemyHitCount += 1;
      {
        const r = tickProcs(enemyProcSkills, "onHitLanded", round, enemyHitCount, enemyProfile.attack, enemyHp, enemyMaxHp, enemyStatuses, playerStatuses, playerHp, enemyHpThresholdFired, `${encounter.name}: `, rounds);
        playerHp = Math.max(0, playerHp - r.targetHpDelta); totalEnemyCounterDamage += r.targetHpDelta;
        playerStatuses = r.targetStatuses; enemyStatuses = r.attackerStatuses;
        enemyRage = Math.min(RAGE_CAP, enemyRage + r.attackerRageDelta);
      }
      {
        const r = tickProcs(enemyProcSkills, "onHitCount", round, enemyHitCount, enemyProfile.attack, enemyHp, enemyMaxHp, enemyStatuses, playerStatuses, playerHp, enemyHpThresholdFired, `${encounter.name}: `, rounds);
        playerHp = Math.max(0, playerHp - r.targetHpDelta); totalEnemyCounterDamage += r.targetHpDelta;
        playerStatuses = r.targetStatuses; enemyStatuses = r.attackerStatuses;
        enemyRage = Math.min(RAGE_CAP, enemyRage + r.attackerRageDelta);
      }
      const activeSkillBlockCounter = resolveActiveSkillBlockCounter(activeSkill, blocked, rawEnemyDamage, postBlockDamage);
      if (activeSkillBlockCounter.damage > 0) {
        const blockCounterDamage = Math.round(activeSkillBlockCounter.damage * getCurseDamageTakenMult(enemyStatuses) * getBlessingDamageTakenMult(enemyStatuses));
        enemyHp = Math.max(0, enemyHp - blockCounterDamage);
        rounds.push(activeSkillBlockCounter.log);
      }
      // --- onCounter procs (player blocked) ---
      if (blocked) {
        const r = tickProcs(playerProcSkills, "onCounter", round, playerHitCount, dragonProfile.attack, playerHp, playerMaxHp, playerStatuses, enemyStatuses, enemyHp, playerHpThresholdFired, "", rounds);
        enemyHp = Math.max(0, enemyHp - r.targetHpDelta); totalPlayerDamage += r.targetHpDelta;
        enemyStatuses = r.targetStatuses; playerStatuses = r.attackerStatuses;
        rage = Math.min(RAGE_CAP, rage + r.attackerRageDelta);
      }
    }

    // --- Rage ticks ---
    const rageResult = tickRageAndCast(rage, !playerFrozen, tookHit, rageGainMultiplier, dragonProfile.attack, dragonElement, enemyHp > 0);
    rage = rageResult.rage;
    if (rageResult.breathDamage > 0 && rageResult.log) {
      const breathToEnemy = Math.max(1, Math.round(rageResult.breathDamage * getCurseDamageDealtMult(playerStatuses) * getBlessingDamageDealtMult(playerStatuses) * getCurseDamageTakenMult(enemyStatuses) * getBlessingDamageTakenMult(enemyStatuses)));
      enemyHp = Math.max(0, enemyHp - breathToEnemy);
      totalPlayerDamage += breathToEnemy;
      rounds.push(rageResult.log);
      const breathEffect = getBreathStatus(dragonElement, dragonProfile.attack);
      if (breathEffect) {
        if (breathEffect.target === "opponent" && enemyHp > 0) {
          enemyStatuses = applyStatus(enemyStatuses, breathEffect.status);
          rounds.push(getBreathStatusLog(breathEffect.status, "dragon"));
        } else if (breathEffect.target === "self") {
          playerStatuses = applyStatus(playerStatuses, breathEffect.status);
          rounds.push(getBreathStatusLog(breathEffect.status, "dragon"));
        }
      }
    }

    const enemyRageResult = tickRageAndCast(
      enemyRage, tookHit, !enemyFrozen,
      encounter.rageGainMultiplier ?? 1,
      enemyProfile.attack,
      encounter.element,
      playerHp > 0,
      encounter.rageBreathMult ?? RAGE_BREATH_MULT,
      true
    );
    enemyRage = enemyRageResult.rage;
    if (enemyRageResult.breathDamage > 0 && enemyRageResult.log) {
      const breathToPlayer = Math.max(1, Math.round(enemyRageResult.breathDamage * getCurseDamageDealtMult(enemyStatuses) * getBlessingDamageDealtMult(enemyStatuses) * getCurseDamageTakenMult(playerStatuses) * getBlessingDamageTakenMult(playerStatuses)));
      playerHp = Math.max(0, playerHp - breathToPlayer);
      totalEnemyCounterDamage += breathToPlayer;
      rounds.push(enemyRageResult.log);
      const enemyBreathEffect = getBreathStatus(encounter.element, enemyProfile.attack);
      if (enemyBreathEffect) {
        if (enemyBreathEffect.target === "opponent" && playerHp > 0) {
          playerStatuses = applyStatus(playerStatuses, enemyBreathEffect.status);
          rounds.push(getBreathStatusLog(enemyBreathEffect.status, "enemy"));
        } else if (enemyBreathEffect.target === "self") {
          enemyStatuses = applyStatus(enemyStatuses, enemyBreathEffect.status);
          rounds.push(getBreathStatusLog(enemyBreathEffect.status, "enemy"));
        }
      }
    }

    rageLog.push({ round, dragonRage: rageResult.preFireRage, enemyRage: enemyRageResult.preFireRage });
    statusLog.push({
      round,
      playerStatuses: playerStatuses.map(s => ({ type: s.type, rounds: s.rounds, stacks: s.stacks, value: s.value })),
      enemyStatuses: enemyStatuses.map(s => ({ type: s.type, rounds: s.rounds, stacks: s.stacks, value: s.value }))
    });
  }

  if (playerHp > 0 && enemyHp > 0) {
    playerHp = 0;
    rounds.push("Fast fight result: the encounter forces a retreat.");
  }

  return {
    encounter,
    won: playerHp > 0,
    playerHp,
    enemyHp,
    battleStartHp,
    rounds,
    rageLog,
    statusLog,
    damageSummary: {
      playerDamage: latestPlayerDamage,
      enemyCounterDamage: latestEnemyCounterDamage,
      totalPlayerDamage,
      totalEnemyCounterDamage
    },
    activeSkill: summarizeActiveSkill(activeSkill, activeSkillBonus.combatEffect),
    nodeKind: node?.kind,
    scene: node?.scene,
    title: node?.title,
    rewardSummary: node ? summarizeReward({ ...node.reward, gold: encounter.rewardGold, xp: encounter.rewardXp }) : undefined
  };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  state = action.type === "hydrate" || action.type === "resetGame" ? state : removeExpiredJourneyEffects(resetDailyIfNeeded(state));
  switch (action.type) {
    case "selectEgg": {
      if ((state.phase !== "egg" && state.phase !== "question") || state.dragon.stage !== "egg") {
        return state;
      }

      return {
        ...state,
        activeScreen: "egg",
        eggAnswers: { selectedEgg: action.element },
        eggTaps: 3,
        currentQuestionIndex: 0,
        phase: "hatching",
        dragon: {
          ...state.dragon,
          element: action.element,
          evolution: 8,
          chosenTraits: [`${action.element} egg`]
        }
      };
    }
    case "tapEgg": {
      if ((state.phase !== "egg" && state.phase !== "question") || state.dragon.stage !== "egg" || !state.dragon.element) {
        return state;
      }

      const nextEggTaps = Math.min(3, (state.eggTaps ?? 0) + 1);
      const nextAnswers = {
        selectedEgg: state.dragon.element,
        tapOne: state.dragon.element,
        ...(nextEggTaps >= 2 ? { tapTwo: state.dragon.element } : {}),
        ...(nextEggTaps >= 3 ? { tapThree: state.dragon.element } : {})
      };

      return {
        ...state,
        activeScreen: "egg",
        eggTaps: nextEggTaps,
        eggAnswers: nextAnswers,
        phase: nextEggTaps >= 3 ? "hatching" : "egg",
        currentQuestionIndex: Math.min(nextEggTaps, 2),
        dragon: {
          ...state.dragon,
          evolution: Math.min(100, 8 + nextEggTaps * 26)
        }
      };
    }
    case "chooseEggAnswer": {
      if ((state.phase !== "egg" && state.phase !== "question") || state.dragon.stage !== "egg") {
        return state;
      }

      const nextAnswers = {
        ...state.eggAnswers,
        [action.choiceId]: action.element
      };
      const answeredCount = Object.keys(nextAnswers).length;
      const nextPhase = answeredCount >= 3 ? "hatching" : "egg";
      return {
        ...state,
        phase: nextPhase,
        currentQuestionIndex: Math.min(answeredCount, 2),
        eggAnswers: nextAnswers,
        dragon: {
          ...state.dragon,
          element: getLeadingElement(nextAnswers),
          evolution: Math.min(100, answeredCount * 28),
          chosenTraits: Array.from(new Set([...state.dragon.chosenTraits, action.trait]))
        }
      };
    }
    case "hatchDragon": {
      const legacyAnsweredCount = Object.keys(state.eggAnswers ?? {}).length;
      const canHatchSelectedEgg = Boolean(state.dragon.element) && (state.eggTaps ?? 0) >= 3;
      const canHatchLegacyQuiz = legacyAnsweredCount >= 3;
      if (state.dragon.stage !== "egg" || (!canHatchSelectedEgg && !canHatchLegacyQuiz)) {
        return state;
      }

      const element = chooseElement(state.eggAnswers, state.dragon.element);
      const boostedStats = addStats(baseStats, elementStatBonus[element]);

      return syncAchievements({
        ...state,
        selectedActiveSkillId: null,
        activeScreen: "den",
        phase: "journey",
        tutorialCompleted: true,
        lastLoginRewardDate: state.lastLoginRewardDate ?? getTodayKey(),
        journeyStep: 0,
        dragon: {
          ...state.dragon,
          name: `${element[0].toUpperCase()} Hatchling`,
          element,
          path: null,
          stage: "hatchling",
          evolution: 12,
          stats: boostedStats,
          chosenTraits: state.dragon.chosenTraits.filter((trait) => !trait.startsWith("path:"))
        },
        journeyEvents: {
          activeEventId: null,
          nextEventAt: scheduleNextJourneyEvent(),
          activeEffects: []
        }
      });
    }
    case "finishHatching": {
      if (state.phase !== "hatching" && state.dragon.stage !== "hatchling") {
        return state;
      }
      if (state.dragon.stage === "hatchling") {
        return {
          ...state,
          phase: state.hasSeenIntro ? "journey" : "intro",
          activeScreen: "den"
        };
      }
      const hatched = gameReducer(state, { type: "hatchDragon" });
      return state.hasSeenIntro ? hatched : { ...hatched, phase: "intro" };
    }
    case "completeIntro": {
      return {
        ...state,
        hasSeenIntro: true,
        phase: "journey",
        activeScreen: "den"
      };
    }
    case "selectDragonPath": {
      const path = dragonPathDefinitions[action.pathId];
      if (!path || state.dragon.stage !== "hatchling" || state.dragon.path || state.dragon.element !== path.element) {
        return state;
      }

      const defaultActiveSkill = dragonSkillDrafts.find((skill) => skill.elementFocus === path.element && skill.roleFocus === path.role) ?? null;

      const withPath = {
        ...state,
        selectedActiveSkillId: defaultActiveSkill?.id ?? state.selectedActiveSkillId,
        dragon: {
          ...state.dragon,
          path: action.pathId,
          chosenTraits: Array.from(new Set([...state.dragon.chosenTraits, `path:${action.pathId}`]))
        }
      };
      return { ...withPath, dragon: { ...withPath.dragon, stats: getStartingStats(withPath) } };
    }
    case "selectActiveSkill": {
      const selectedSkill = dragonSkillDrafts.find((skill) => skill.id === action.skillId);
      if (!selectedSkill || !getActiveSkillUnlockState(state, selectedSkill).unlocked) {
        return state;
      }
      return {
        ...state,
        selectedActiveSkillId: selectedSkill.id
      };
    }
    case "advanceJourney": {
      return {
        ...state,
        phase: "journey",
        journeyStep: Math.min(3, state.journeyStep + 1)
      };
    }
    case "evolveDragon": {
      if (!canEvolveToNextStage(state)) {
        return state;
      }
      if (state.dragon.stage === "hatchling" && (!state.dragon.path || !action.traitId)) {
        return state;
      }

      const newStage = getManualNextStage(state.dragon.stage);
      const evolvedState = {
        ...state,
        dragon: { ...state.dragon, stage: newStage },
        selectedEvolutionTraits:
          state.dragon.stage === "hatchling" && action.traitId
            ? { ...state.selectedEvolutionTraits, drake: action.traitId }
            : state.selectedEvolutionTraits
      };
      return syncAchievements({
        ...evolvedState,
        dragon: { ...evolvedState.dragon, stats: getStartingStats(evolvedState) }
      });
    }
    case "autoQuestAction": {
      state = applyEnergyRegen(state);
      const incompleteQuestId = idleQuestOrder.find((questId) => {
        const quest = idleQuestDefinitions[questId];
        return (state.idleQuestProgress[questId] ?? 0) < quest.target;
      });

      if (!incompleteQuestId) {
        const nextArea = getNextArea(state.currentArea);
        const canAdvance = nextArea === state.currentArea || canUnlockArea(state, nextArea);
        if (!canAdvance) {
          return syncAchievements(applyAutoBattleAction(state));
        }
        if (nextArea === state.currentArea) {
          return syncAchievements(applyAutoBattleAction(state));
        }
        return {
          ...state,
          currentArea: nextArea,
          autoBattle: nextArea === state.currentArea ? state.autoBattle : createAutoBattle(nextArea),
          idleQuestProgress: {
            defeatSlimes: 0,
            gatherCrystals: 0,
            findScale: 0
          },
          lastLoot: {
            id: Date.now(),
            message: nextArea === state.currentArea ? "All area goals complete. Keep farming for loot." : `Advanced to ${areaDefinitions[nextArea].name}!`
          }
        };
      }

      const quest = idleQuestDefinitions[incompleteQuestId];
      const increment = getQuestIncrement(state, incompleteQuestId);
      const currentProgress = state.idleQuestProgress[incompleteQuestId] ?? 0;
      const nextProgress = Math.min(quest.target, currentProgress + increment);
      const rewardMultiplier = getQuestRewardMultiplier(state);
      const rewardGold = Math.max(1, Math.floor(quest.rewardGold * rewardMultiplier));
      const power = getQuestPower(state);
      const treasureDrop = Math.random() < getTreasureDropChance(state) ? pickTreasure(state.currentArea) : null;
      const shardDrop =
        Math.random() < Math.min(BALANCE.dropRates.shards.maxChance, BALANCE.dropRates.shards.baseChance + power * BALANCE.dropRates.shards.powerScale)
          ? (state.dragon.element ?? "fire")
          : null;
      const treasureName = treasureDrop ? treasureDefinitions[treasureDrop].name : null;
      const shardText = shardDrop ? `${shardDrop} shard` : null;
      const lootParts = [`+${rewardGold} gold`, treasureName, shardText].filter(Boolean);

      const nextState: GameState = {
        ...state,
        idleQuestProgress: {
          ...state.idleQuestProgress,
          [incompleteQuestId]: nextProgress
        },
        treasures: treasureDrop
          ? {
              ...state.treasures,
              [treasureDrop]: (state.treasures[treasureDrop] ?? 0) + 1
            }
          : state.treasures,
        elementalShards: shardDrop
          ? {
              ...state.elementalShards,
              [shardDrop]: (state.elementalShards[shardDrop] ?? 0) + 1
            }
          : state.elementalShards,
        player: {
          ...state.player,
          gold: state.player.gold + rewardGold
        },
        lastLoot: {
          id: Date.now(),
          message: formatElementLootMessage(state, quest.title, lootParts),
          treasureId: treasureDrop ?? undefined,
          shard: shardDrop ?? undefined
        }
      };
      const withQuestProgress = addDailyProgress(nextState, "completeQuest5", 1);
      const withQuestTreasure = treasureDrop ? addDailyProgress(withQuestProgress, "earnTreasure1", 1) : withQuestProgress;
      return syncAchievements(applyAutoBattleAction(withQuestTreasure));
    }
    case "reincarnate": {
      if (!canReincarnate(state)) {
        return state;
      }

      const soulsGained = getReincarnationSoulsGained(state);
      return syncAchievements({
        ...initialGameState,
        treasures: state.treasures,
        equippedItems: state.equippedItems,
        equipmentInventory: state.equipmentInventory,
        dragonSouls: state.dragonSouls + soulsGained,
        totalReincarnations: state.totalReincarnations + 1,
        tutorialCompleted: state.tutorialCompleted,
        lastLoginRewardDate: state.lastLoginRewardDate,
        loginStreakDay: state.loginStreakDay,
        settings: state.settings,
        journeyEvents: {
          activeEventId: null,
          nextEventAt: scheduleNextJourneyEvent(),
          activeEffects: []
        },
        returnPresence: initialGameState.returnPresence,
        lastSavedAt: Date.now(),
        lastLoot: {
          id: Date.now(),
          message: `Reincarnated stronger. +${soulsGained} Dragon Souls kept the hoard's memory.`
        }
      });
    }
    case "claimAchievement": {
      if (!state.unlockedAchievements.includes(action.achievementId) || state.claimedAchievements.includes(action.achievementId)) {
        return state;
      }

      return applyReward(
        {
          ...state,
          claimedAchievements: [...state.claimedAchievements, action.achievementId]
        },
        achievementDefinitions[action.achievementId].reward
      );
    }
    case "claimDailyGoal": {
      const goal = dailyGoalDefinitions[action.goalId];
      const progress = state.dailyGoals[action.goalId] ?? { progress: 0, claimed: false };
      if (progress.claimed || progress.progress < goal.target) {
        return state;
      }

      return applyReward(
        {
          ...state,
          dailyGoals: {
            ...state.dailyGoals,
            [action.goalId]: {
              ...progress,
              claimed: true
            }
          }
        },
        goal.reward
      );
    }
    case "equipItem": {
      const item = state.equipmentInventory.find((entry) => entry.id === action.itemId);
      if (!item) {
        return state;
      }

      const currentlyEquipped = state.equippedItems[item.slot];
      return {
        ...state,
        equippedItems: {
          ...state.equippedItems,
          [item.slot]: item
        },
        equipmentInventory: [
          ...state.equipmentInventory.filter((entry) => entry.id !== action.itemId),
          ...(currentlyEquipped ? [currentlyEquipped] : [])
        ]
      };
    }
    case "sellItem": {
      const inventoryItem = state.equipmentInventory.find((entry) => entry.id === action.itemId);
      const equippedEntry = Object.entries(state.equippedItems).find(([, item]) => item?.id === action.itemId) as [EquipmentSlot, EquipmentItem] | undefined;
      const item = inventoryItem ?? equippedEntry?.[1];
      if (!item) {
        return state;
      }

      const nextEquippedItems = { ...state.equippedItems };
      if (equippedEntry) {
        delete nextEquippedItems[equippedEntry[0]];
      }

      return syncAchievements({
        ...state,
        equippedItems: nextEquippedItems,
        equipmentInventory: state.equipmentInventory.filter((entry) => entry.id !== action.itemId),
        player: {
          ...state.player,
          gold: state.player.gold + item.sellValue
        },
        lastLoot: {
          id: Date.now(),
          message: `Sold ${equipmentRarityDefinitions[item.rarity].label} ${item.name} for +${item.sellValue} gold.`
        }
      });
    }
    case "completeTutorial":
      return {
        ...state,
        tutorialCompleted: true
      };
    case "claimDailyLoginReward":
      return applyDailyLoginReward(state);
    case "updateSettings":
      return {
        ...state,
        settings: {
          ...state.settings,
          ...action.settings
        }
      };
    case "addPlaytestNote": {
      const text = action.text.trim();
      if (!text) {
        return state;
      }

      return {
        ...state,
        playtestNotes: [createPlaytestNote(state, text), ...state.playtestNotes].slice(0, 100)
      };
    }
    case "clearPlaytestNotes":
      return {
        ...state,
        playtestNotes: []
      };
    case "startGuidedPlaytest":
      return {
        ...state,
        guidedPlaytest: {
          active: true,
          completedStepIds: ["freshSave"],
          startedAt: Date.now()
        }
      };
    case "endGuidedPlaytest":
      return {
        ...state,
        guidedPlaytest: {
          ...state.guidedPlaytest,
          active: false
        }
      };
    case "completeGuidedPlaytestSteps": {
      if (!state.guidedPlaytest.active || action.stepIds.length === 0) {
        return state;
      }
      const completed = new Set(state.guidedPlaytest.completedStepIds);
      action.stepIds.forEach((stepId) => completed.add(stepId));
      return {
        ...state,
        guidedPlaytest: {
          ...state.guidedPlaytest,
          completedStepIds: Array.from(completed)
        }
      };
    }
    case "toggleGuidedPlaytestStep": {
      if (!state.guidedPlaytest.active) {
        return state;
      }
      const completed = new Set(state.guidedPlaytest.completedStepIds);
      if (completed.has(action.stepId)) {
        completed.delete(action.stepId);
      } else {
        completed.add(action.stepId);
      }
      return {
        ...state,
        guidedPlaytest: {
          ...state.guidedPlaytest,
          completedStepIds: Array.from(completed)
        }
      };
    }
    case "triggerJourneyEvent": {
      if (state.phase !== "journey" || state.journeyEvents.activeEventId) {
        return state;
      }

      return {
        ...state,
        journeyEvents: {
          ...state.journeyEvents,
          activeEventId: action.eventId ?? pickJourneyEventId()
        }
      };
    }
    case "resolveJourneyEvent":
      return resolveJourneyEventChoice(state, action.choiceId);
    case "completeReturnPresence": {
      const bundle = state.returnPresence.rewardApplied ? null : state.returnPresence.offlineBundle;
      const goldToApply = bundle?.gold ?? (state.returnPresence.rewardApplied ? 0 : state.returnPresence.pendingOfflineReward);
      const gemsToApply = bundle?.gems ?? 0;
      const equipItem = bundle?.equipmentItem ?? null;
      const treasureId = bundle?.treasureId ?? null;
      const now = Date.now();
      if (__DEV__) {
        console.log("[ReturnPresence]", {
          awayDurationMs: state.returnPresence.awayDurationMs,
          calculatedOfflineGold: state.returnPresence.offlineReward,
          pendingOfflineReward: state.returnPresence.pendingOfflineReward,
          bundle,
          returnPhase: "rewards",
          rewardApplied: goldToApply > 0,
          lastSaveDateBefore: state.returnPresence.lastSaveDateBefore,
          lastSaveDateAfter: now
        });
      }
      return syncAchievements({
        ...state,
        returnPresence: {
          ...initialGameState.returnPresence,
          rewardApplied: (goldToApply > 0 || gemsToApply > 0 || !!equipItem || !!treasureId) || state.returnPresence.rewardApplied,
          lastSaveDateBefore: state.returnPresence.lastSaveDateBefore,
          lastSaveDateAfter: now
        },
        player: {
          ...state.player,
          gold: state.player.gold + goldToApply,
          gems: state.player.gems + gemsToApply
        },
        equipmentInventory: equipItem
          ? [...state.equipmentInventory, equipItem]
          : state.equipmentInventory,
        treasures: treasureId
          ? { ...state.treasures, [treasureId]: (state.treasures[treasureId] ?? 0) + 1 }
          : state.treasures,
        lastSavedAt: now,
        lastLoot:
          goldToApply > 0
            ? {
                id: now,
                message:
                  state.dragon.element === "water"
                    ? `The tide carried back +${goldToApply} offline gold.`
                    : `Returned to +${goldToApply} offline gold.`
              }
            : state.lastLoot
      });
    }
    case "startReturnPresenceTest": {
      const emptyBundle: OfflineRewardBundle = { gold: 0, gems: 0, equipmentItem: null, treasureId: null };
      const bundle = action.withRewards ? getOfflineRewardBundle(state, action.awayDurationMs) : emptyBundle;
      const lastSaveDateBefore = Date.now() - action.awayDurationMs;
      if (__DEV__) {
        console.log("[ReturnPresence]", {
          awayDurationMs: action.awayDurationMs,
          bundle,
          returnPhase: "resting",
          rewardApplied: false,
          lastSaveDateBefore,
          lastSaveDateAfter: null
        });
      }
      return {
        ...state,
        returnPresence: createReturnPresence(action.awayDurationMs, bundle, lastSaveDateBefore)
      };
    }
    case "startAdventureRun": {
      if (!state.dragon.element) {
        return { ...state, activeScreen: "egg" };
      }
      const now = Date.now();
      const regenState = applyEnergyRegen(state, now);
      const currentEnergy = regenState.energy ?? ENERGY_MAX;
      const isUnlimited = regenState.settings?.unlimitedEnergy ?? false;
      if (!isUnlimited && currentEnergy < ENERGY_RUN_COST) {
        return regenState;
      }

      const nextDifficultyId = action.difficultyId ?? (state.adventureRun?.status === "complete"
        ? getNextAdventureDifficultyId(state.adventureRun.difficultyId)
        : "hatchlingTrail");

      const startStep = action.startStep ?? 1;
      const startStats = getStartingStats(regenState);
      const afterEnergy = isUnlimited ? regenState : deductEnergy(regenState, ENERGY_RUN_COST);
      const updatedFurthest = adventureDifficultyOrder.indexOf(nextDifficultyId) > adventureDifficultyOrder.indexOf(afterEnergy.furthestChapterReached ?? "hatchlingTrail")
        ? nextDifficultyId
        : (afterEnergy.furthestChapterReached ?? "hatchlingTrail");
      return {
        ...afterEnergy,
        activeScreen: "adventure",
        selectedActiveSkillId: null,
        furthestChapterReached: updatedFurthest,
        adventureRun: {
          ...createAdventureRun(startStep, nextDifficultyId, startStats.health),
          startStats,
          eventStatBoosts: {},
          runGoldEarned: 0,
          runFightsWon: 0
        },
        lastAdventureRewards: null,
        pendingStoryCard: startStep === 1 ? storyCards[nextDifficultyId].intro : regenState.pendingStoryCard,
        runLevel: initialRunLevel
      };
    }
    case "selectAdventureNode": {
      const run = state.adventureRun?.status === "active" ? state.adventureRun : createAdventureRun(1, "hatchlingTrail", state.dragon.stats.health);
      const node = run.nodes.find((item) => item.id === action.nodeId) ?? getAdventureNodeById(action.nodeId);
      if (!node) {
        return state;
      }

      if (run.pendingNodeId === node.id && isFightNode(node)) {
        const battle = createBattle(state, node);
        let nextState: GameState = {
          ...state,
          activeScreen: "battle",
          lastBattle: battle
        };

        if (!battle.won) {
          const deathRefund = Math.min(4, Math.floor(ENERGY_RUN_COST * run.step / run.maxSteps));
          const failedWithRefund = deathRefund > 0 ? refundEnergy(nextState, deathRefund) : nextState;
          const failedRunState = {
            ...failedWithRefund,
            lastAdventureRewards: createAdventureRewardBundle(failedWithRefund, failedWithRefund, {}, { node, status: "failed", nextStep: run.step }, null, null, deathRefund),
            selectedActiveSkillId: state.selectedActiveSkillId,
            adventureRun: {
              ...withAdventureHp(run, 0),
              visitedNodeIds: [...run.visitedNodeIds, node.id],
              pendingNodeId: null,
              status: "failed" as const,
              message: `${node.title} forced a retreat. Chapter vitality returns at the den.`
            }
          };
          return failedRunState;
        }

        nextState = {
          ...nextState,
          player: {
            ...nextState.player,
            battlesWon: nextState.player.battlesWon + 1,
            stagesCleared: Math.max(nextState.player.stagesCleared, node.step),
            unlockedStage: Math.min(encounters.length, Math.max(nextState.player.unlockedStage, node.step + 1))
          }
        };
        const chapterFinalBoss = isChapterFinalBoss(run, node);
        if (chapterFinalBoss) {
          nextState = applyAdventureReward(
            nextState,
            { ...node.reward, gold: battle.encounter.rewardGold, xp: battle.encounter.rewardXp },
            18,
            { node, status: "complete", nextStep: Math.min(run.maxSteps, run.step + 1) },
            ENERGY_RUN_COST
          );
        } else {
          nextState = applyMidRunReward(nextState, { gold: battle.encounter.rewardGold, xp: battle.encounter.rewardXp, statBoostPct: node.reward.statBoostPct }, true);
        }

        const battleXpGain = (node.kind === "boss" || node.kind === "elite") ? 55 : 35;
        const updatedRunLevel = applyRunLevelXp(nextState.runLevel ?? initialRunLevel, battleXpGain);
        nextState = { ...nextState, runLevel: updatedRunLevel };

        const completedAdventureRuns = chapterFinalBoss ? (nextState.completedAdventureRuns ?? 0) + 1 : nextState.completedAdventureRuns;
        const adventureCompletions = chapterFinalBoss
          ? {
              ...nextState.adventureCompletions,
              [run.difficultyId]: (nextState.adventureCompletions?.[run.difficultyId] ?? 0) + 1
            }
          : nextState.adventureCompletions;
        const completionProgressState = chapterFinalBoss ? addDailyProgress({ ...nextState, completedAdventureRuns, adventureCompletions }, "completeAdventure1", 1) : nextState;

        const ancientRiftFinalBossWon = chapterFinalBoss && run.difficultyId === "ancientRift";
        const finalBossMessage = ancientRiftFinalBossWon
          ? "The Shadow of the First Demon Lord is broken. The seal cracks. Return to your Den — the drake form now awaits."
          : "Boss defeated. Chapter summary unlocked.";
        return {
          ...completionProgressState,
          selectedActiveSkillId: completionProgressState.selectedActiveSkillId,
          pendingStoryCard: chapterFinalBoss ? storyCards[run.difficultyId].outro : completionProgressState.pendingStoryCard,
          lastLoot: ancientRiftFinalBossWon
            ? {
                id: Date.now(),
                message: "The Seal of the First Demon Lord is broken. Drake evolution is now available — open the Evolve panel in your Den."
              }
            : completionProgressState.lastLoot,
          adventureRun: getNextRunState(
            withAdventureHp(run, getAdventureHpAfterFight(run, battle, node)),
            node.id,
            chapterFinalBoss ? finalBossMessage : `${node.title} cleared. Choose your next stop.`,
            chapterFinalBoss ? "complete" : "active"
          )
        };
      }

      if (run.pendingNodeId === node.id && !node.choices?.length) {
        const rewardedState = applyMidRunReward(state, node.reward);
        const recoveredRun = withAdventureRecoveryStop(rewardedState.adventureRun ?? run, node);
        const shrineXpGain = (node.kind === "shrine" || node.kind === "camp") ? 15 : 0;
        const shrineRunLevel = shrineXpGain > 0 ? applyRunLevelXp(rewardedState.runLevel ?? initialRunLevel, shrineXpGain) : rewardedState.runLevel;
        const recoveryMessage = node.kind === "shrine"
          ? `${node.title} blessed the hatchling. Chapter HP restored; choose your next stop.`
          : node.kind === "camp"
            ? `${node.title} gave the hatchling a safe meal. Chapter HP restored; choose your next stop.`
            : `${node.title} resolved. Choose your next stop.`;
        return {
          ...rewardedState,
          runLevel: shrineRunLevel,
          activeScreen: "adventure",
          adventureRun: getNextRunState(recoveredRun, node.id, recoveryMessage)
        };
      }

      if (node.choices?.length) {
        return {
          ...state,
          activeScreen: "adventure",
          adventureRun: {
            ...run,
            pendingNodeId: node.id,
            message: `${node.title}: choose how your dragon handles this event.`
          }
        };
      }

      if (node.kind === "treasure" || node.kind === "camp" || node.kind === "shrine" || node.kind === "shop") {
        return {
          ...state,
          activeScreen: "adventure",
          adventureRun: {
            ...run,
            pendingNodeId: node.id,
            message: `${node.title}: claim or choose before the route advances.`
          }
        };
      }

      if (isFightNode(node)) {
        return {
          ...state,
          activeScreen: "adventure",
          adventureRun: {
            ...run,
            pendingNodeId: node.id,
            message: `${node.title}: fight this enemy to keep moving.`
          }
        };
      }

      return state;
    }
    case "resolveAdventureChoice": {
      const run = state.adventureRun;
      const node = run?.nodes.find((item) => item.id === action.nodeId) ?? getAdventureNodeById(action.nodeId);
      const choice = node?.choices?.find((item) => item.id === action.choiceId);
      if (!run || !node || !choice || run.pendingNodeId !== node.id) {
        return state;
      }

      const rewardedState = applyMidRunReward(state, choice.reward);
      const recoveredRun = withAdventureRecoveryStop(rewardedState.adventureRun ?? run, node);
      const recoveryMessage = node.kind === "shrine"
        ? `${choice.label} chosen. Shrine light restored Chapter HP; choose your next stop.`
        : node.kind === "camp"
          ? `${choice.label} chosen. Camp rest restored Chapter HP; choose your next stop.`
          : `${choice.label} chosen. Choose your next stop.`;
      return {
        ...rewardedState,
        activeScreen: "adventure",
        adventureRun: getNextRunState(recoveredRun, node.id, recoveryMessage)
      };
    }
    case "runAdventure": {
      if (!state.dragon.element) {
        return { ...state, activeScreen: "egg" };
      }

      const battle = createBattle(state);
      let nextState: GameState = {
        ...state,
        activeScreen: "battle",
        lastBattle: battle
      };

      if (!battle.won) {
        return nextState;
      }

      return {
        ...nextState,
        player: {
          ...nextState.player,
          gold: nextState.player.gold + battle.encounter.rewardGold,
          unlockedStage: Math.min(encounters.length, nextState.player.unlockedStage + 1),
          battlesWon: nextState.player.battlesWon + 1,
          stagesCleared: Math.max(nextState.player.stagesCleared, battle.encounter.stage)
        }
      };
    }
    case "buyUpgrade": {
      const cost = getUpgradeCost(state, action.stat);
      if (state.player.gold < cost) {
        return state;
      }
      const newBuyUpgrades = {
        ...(state.buyUpgrades ?? {}),
        [action.stat]: ((state.buyUpgrades ?? {})[action.stat] ?? 0) + 1
      };
      const withBuy = {
        ...state,
        buyUpgrades: newBuyUpgrades,
        player: { ...state.player, gold: state.player.gold - cost, upgradesBought: state.player.upgradesBought + 1 }
      };
      return addDailyProgress({
        ...withBuy,
        dragon: { ...withBuy.dragon, stats: getStartingStats(withBuy) }
      }, "buyUpgrade3", 1);
    }
    case "upgradeStats": {
      const currentLevel = (state.statUpgrades ?? { attack: 0, defense: 0, health: 0 })[action.stat];
      const upgradeCost = getStatUpgradeCost(action.stat, currentLevel);
      if (state.player.gold < upgradeCost) return state;
      const newStatUpgrades = {
        ...(state.statUpgrades ?? { attack: 0, defense: 0, health: 0 }),
        [action.stat]: currentLevel + 1
      };
      const withUpgrade = { ...state, player: { ...state.player, gold: state.player.gold - upgradeCost }, statUpgrades: newStatUpgrades };
      return { ...withUpgrade, dragon: { ...withUpgrade.dragon, stats: getStartingStats(withUpgrade) } };
    }
    case "dismissStoryCard":
      return { ...state, pendingStoryCard: null };
    case "selectLevelUpCard": {
      const chosen = state.runLevel?.pendingLevelUpCards?.find((card) => card.id === action.cardId);
      if (!chosen || !state.runLevel) return state;
      const withCard = {
        ...state,
        runLevel: {
          ...state.runLevel,
          activeCards: [...state.runLevel.activeCards, chosen],
          pendingLevelUpCards: null
        }
      };
      // Ceiling-only: positive HP cards raise the max without healing; negative HP cards clamp current.
      return reconcileRunHp(withCard, false);
    }
    case "claimQuest": {
      const quest = quests.find((item) => item.id === action.questId);
      if (!quest || state.player.claimedQuests.includes(action.questId)) {
        return state;
      }
      if (state.player[quest.metric] < quest.target) {
        return state;
      }

      return {
        ...state,
        player: {
          ...state.player,
          gold: state.player.gold + quest.rewardGold,
          claimedQuests: [...state.player.claimedQuests, action.questId]
        }
      };
    }
    case "buyShopItem": {
      const item = shopItems.find((entry) => entry.id === action.itemId);
      if (!item || state.player.inventory.includes(item.id) || state.player.gold < item.cost) {
        return state;
      }
      const withItem = {
        ...state,
        player: { ...state.player, gold: state.player.gold - item.cost, inventory: [...state.player.inventory, item.id] }
      };
      return { ...withItem, dragon: { ...withItem.dragon, stats: getStartingStats(withItem) } };
    }
    case "setScreen":
      return { ...state, activeScreen: action.screen };
    case "resetGame":
      return {
        ...initialGameState,
        lastSavedAt: Date.now(),
        journeyEvents: {
          activeEventId: null,
          nextEventAt: scheduleNextJourneyEvent(),
          activeEffects: []
        },
        returnPresence: initialGameState.returnPresence
      };
    case "hydrate":
      const hydratedDragonStage = action.state.dragon?.stage ?? initialGameState.dragon.stage;
      const hydratedDragonElement = action.state.dragon?.element ?? initialGameState.dragon.element;
      const shouldNormalizeStarterHatchling = hydratedDragonStage === "hatchling" && (action.state.completedAdventureRuns ?? 0) === 0;
      const starterHatchlingStats = hydratedDragonElement ? addStats(baseStats, elementStatBonus[hydratedDragonElement]) : initialGameState.dragon.stats;
      const hydrated = {
        ...initialGameState,
        ...action.state,
        player: {
          ...initialGameState.player,
          ...action.state.player
        },
        idleQuestProgress: {
          ...initialGameState.idleQuestProgress,
          ...(action.state.idleQuestProgress ?? {})
        },
        treasures: {
          ...initialGameState.treasures,
          ...(action.state.treasures ?? {})
        },
        equippedItems: action.state.equippedItems ?? {},
        adventureCompletions: {
          ...initialGameState.adventureCompletions,
          ...(action.state.adventureCompletions ?? {})
        },
        completedAdventureRuns: action.state.completedAdventureRuns ?? Object.values(action.state.adventureCompletions ?? {}).reduce((total, count) => total + Number(count ?? 0), 0),
        furthestChapterReached: action.state.furthestChapterReached ?? (() => {
          const runId = action.state.adventureRun?.difficultyId;
          const clearedId = getHighestClearedDifficultyId({ ...initialGameState, adventureCompletions: { ...initialGameState.adventureCompletions, ...(action.state.adventureCompletions ?? {}) } });
          const runIdx = runId ? adventureDifficultyOrder.indexOf(runId) : -1;
          const clearedIdx = clearedId ? adventureDifficultyOrder.indexOf(clearedId) : -1;
          return adventureDifficultyOrder[Math.max(0, runIdx, clearedIdx)] ?? "hatchlingTrail";
        })(),
        equipmentInventory: action.state.equipmentInventory ?? [],
        elementalShards: {
          ...initialGameState.elementalShards,
          ...(action.state.elementalShards ?? {})
        },
        selectedEvolutionTraits: {
          ...initialGameState.selectedEvolutionTraits,
          ...(action.state.selectedEvolutionTraits ?? {})
        },
        selectedActiveSkillId: shouldNormalizeStarterHatchling ? null : action.state.selectedActiveSkillId ?? initialGameState.selectedActiveSkillId,
        unlockedAchievements: action.state.unlockedAchievements ?? [],
        claimedAchievements: action.state.claimedAchievements ?? [],
        dailyGoals: normalizeDailyGoals(action.state.dailyGoals),
        autoBattle: action.state.autoBattle ?? createAutoBattle(action.state.currentArea ?? initialGameState.currentArea),
        dailyResetDate: action.state.dailyResetDate ?? getTodayKey(),
        lastLoginRewardDate: action.state.lastLoginRewardDate ?? null,
        loginStreakDay: action.state.loginStreakDay ?? 0,
        dragonSouls: action.state.dragonSouls ?? 0,
        totalReincarnations: action.state.totalReincarnations ?? 0,
        settings: {
          ...initialGameState.settings,
          ...(action.state.settings ?? {})
        },
        playtestNotes: action.state.playtestNotes ?? [],
        guidedPlaytest: {
          ...initialGameState.guidedPlaytest,
          ...(action.state.guidedPlaytest ?? {}),
          completedStepIds: action.state.guidedPlaytest?.completedStepIds ?? []
        },
        journeyEvents: {
          ...initialGameState.journeyEvents,
          ...(action.state.journeyEvents ?? {}),
          activeEventId: action.state.journeyEvents?.activeEventId ?? null,
          nextEventAt: action.state.journeyEvents?.nextEventAt ?? scheduleNextJourneyEvent(),
          activeEffects: action.state.journeyEvents?.activeEffects ?? []
        },
        returnPresence: {
          ...initialGameState.returnPresence,
          ...(action.state.returnPresence ?? {}),
          active: false
        },
        statUpgrades: {
          ...initialGameState.statUpgrades,
          ...(action.state.statUpgrades ?? {})
        },
        buyUpgrades: action.state.buyUpgrades ?? {},
        pendingStoryCard: null,
        runLevel: {
          ...initialRunLevel,
          ...(action.state.runLevel ?? {}),
          pendingLevelUpCards: null
        },
        dragon: {
          ...initialGameState.dragon,
          ...(action.state.dragon ?? {}),
          stats: shouldNormalizeStarterHatchling
            ? starterHatchlingStats
            : {
              ...initialGameState.dragon.stats,
              ...(action.state.dragon?.stats ?? {})
            },
          path: shouldNormalizeStarterHatchling ? null : action.state.dragon?.path ?? initialGameState.dragon.path,
          chosenTraits: shouldNormalizeStarterHatchling
            ? (action.state.dragon?.chosenTraits ?? initialGameState.dragon.chosenTraits).filter((trait) => !trait.startsWith("path:"))
            : action.state.dragon?.chosenTraits ?? initialGameState.dragon.chosenTraits
        },
        lastBattle: action.state.lastBattle ?? null,
        adventureRun: normalizeAdventureRun(action.state.adventureRun, shouldNormalizeStarterHatchling ? starterHatchlingStats.health : action.state.dragon?.stats?.health ?? initialGameState.dragon.stats.health),
        lastAdventureRewards: action.state.lastAdventureRewards ?? null,
        eggAnswers: action.state.eggAnswers ?? {},
        eggTaps: action.state.eggTaps ?? initialGameState.eggTaps,
        activeScreen: action.state.activeScreen ?? initialGameState.activeScreen
      };
      const savedHasProgress =
        action.state.phase === "journey" ||
        (action.state.completedAdventureRuns ?? 0) > 0 ||
        (action.state.dragonSouls ?? 0) > 0 ||
        (action.state.totalReincarnations ?? 0) > 0;
      const savedPendingReturn =
        (action.state.returnPresence?.pendingOfflineReward ?? 0) > 0 && !action.state.returnPresence?.rewardApplied
          ? action.state.returnPresence
          : null;
      const lastSaveDateBefore = action.state.lastSavedAt ?? Date.now();
      const elapsedSinceSaveMs = Date.now() - lastSaveDateBefore;
      const offlineBundle = getOfflineRewardBundle(hydrated, elapsedSinceSaveMs);
      const offlineReward = offlineBundle.gold;
      const shouldShowReturnPresence = savedHasProgress && elapsedSinceSaveMs >= returnPresenceThresholdMs;
      const applyBundleSilently = offlineReward > 0 && !shouldShowReturnPresence && !savedPendingReturn;
      if (__DEV__) {
        console.log("[ReturnPresence]", {
          awayDurationMs: savedPendingReturn?.awayDurationMs ?? elapsedSinceSaveMs,
          offlineBundle,
          pendingOfflineReward: savedPendingReturn?.pendingOfflineReward ?? (shouldShowReturnPresence ? offlineReward : 0),
          returnPhase: shouldShowReturnPresence || savedPendingReturn ? "resting" : "complete",
          rewardApplied: false,
          lastSaveDateBefore,
          lastSaveDateAfter: null
        });
      }
      const hydratedFinal: GameState = {
        ...hydrated,
        player: {
          ...hydrated.player,
          gold: shouldShowReturnPresence || savedPendingReturn ? hydrated.player.gold : hydrated.player.gold + offlineReward,
          gems: applyBundleSilently ? hydrated.player.gems + offlineBundle.gems : hydrated.player.gems
        },
        equipmentInventory: applyBundleSilently && offlineBundle.equipmentItem
          ? [...hydrated.equipmentInventory, offlineBundle.equipmentItem]
          : hydrated.equipmentInventory,
        treasures: applyBundleSilently && offlineBundle.treasureId
          ? { ...hydrated.treasures, [offlineBundle.treasureId]: (hydrated.treasures[offlineBundle.treasureId] ?? 0) + 1 }
          : hydrated.treasures,
        phase: action.state.phase ?? (action.state.dragon?.stage === "hatchling" ? "journey" : "egg"),
        currentQuestionIndex: action.state.currentQuestionIndex ?? Math.min(Object.keys(action.state.eggAnswers ?? {}).length, 2),
        journeyStep: action.state.journeyStep ?? 0,
        currentArea: action.state.currentArea ?? initialGameState.currentArea,
        hasSeenIntro: action.state.hasSeenIntro ?? false,
        tutorialCompleted: action.state.tutorialCompleted ?? savedHasProgress,
        returnPresence: savedPendingReturn
          ? {
              ...initialGameState.returnPresence,
              ...savedPendingReturn,
              offlineBundle: savedPendingReturn.offlineBundle ?? null,
              active: true,
              startedAt: Date.now()
            }
          : shouldShowReturnPresence
            ? createReturnPresence(elapsedSinceSaveMs, offlineBundle, lastSaveDateBefore)
            : initialGameState.returnPresence,
        lastLoot:
          applyBundleSilently
            ? {
                id: Date.now(),
                message:
                  hydrated.dragon.element === "water"
                    ? `The tide carried back +${offlineReward} offline gold.`
                    : `Returned to +${offlineReward} offline gold.`
              }
            : action.state.lastLoot ?? null,
        lastSavedAt: shouldShowReturnPresence || savedPendingReturn ? lastSaveDateBefore : Date.now()
      };
      const hydratedWithEnergy = applyEnergyRegen({
        ...hydratedFinal,
        dragon: { ...hydratedFinal.dragon, stats: getStartingStats(hydratedFinal) }
      });
      return syncAchievements(resetDailyIfNeeded(hydratedWithEnergy));
    case "quickClearChapter": {
      const now = Date.now();
      const regenState = applyEnergyRegen(state, now);
      const currentEnergy = regenState.energy ?? ENERGY_MAX;
      const isUnlimited = regenState.settings?.unlimitedEnergy ?? false;
      if (!isUnlimited && currentEnergy < ENERGY_RUN_COST) {
        return regenState;
      }
      const difficultyId = getHighestClearedDifficultyId(regenState);
      if (!difficultyId) {
        return regenState;
      }
      const difficulty = getAdventureDifficulty(difficultyId);
      const lootTier = getAdventureLootTier(regenState, difficultyId);
      const quickClearGold = Math.max(40, 30 + lootTier * 12);
      const treasureDrop = pickTreasure(regenState.currentArea, lootTier);
      const treasureName = treasureDefinitions[treasureDrop].name;
      const afterEnergy = isUnlimited ? regenState : deductEnergy(regenState, ENERGY_RUN_COST);
      return {
        ...afterEnergy,
        player: { ...afterEnergy.player, gold: afterEnergy.player.gold + quickClearGold },
        treasures: { ...afterEnergy.treasures, [treasureDrop]: (afterEnergy.treasures[treasureDrop] ?? 0) + 1 },
        lastLoot: {
          id: Date.now(),
          message: `Quick Clear: ${difficulty.title} — +${quickClearGold} gold, ${treasureName}`,
          treasureId: treasureDrop
        }
      };
    }
    case "refillEnergy": {
      const now = Date.now();
      const regenState = applyEnergyRegen(state, now);
      const energyMax = regenState.energyMax ?? ENERGY_MAX;
      if (action.gems) {
        const gemCost = 10;
        if ((regenState.player.gems ?? 0) < gemCost) {
          return regenState;
        }
        return {
          ...regenState,
          player: { ...regenState.player, gems: regenState.player.gems - gemCost },
          energy: energyMax,
          lastEnergyAt: now
        };
      }
      const todayKey = getTodayKey();
      if (regenState.lastDailyEnergyRefillDate === todayKey) {
        return regenState;
      }
      return {
        ...regenState,
        energy: energyMax,
        lastEnergyAt: now,
        lastDailyEnergyRefillDate: todayKey
      };
    }
    default:
      return state;
  }
}
