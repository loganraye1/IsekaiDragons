// Seasonal events: one is always running, a new theme each calendar month
// (UTC), cycling through four themes. Each event is a realm of stages fought
// as turn-based battles (the Arena's seeded fight, replayed in the scene)
// against themed enemy dragons. Enemy strength is set from your dragon when
// you first enter that month's event (your strongest loadout), then rises each
// stage, so growing your dragon and picking the right loadout takes you
// deeper. No energy: fight as often as you like. Wins pay the event currency,
// spent in a shop that closes when the month ends (what's left turns into
// Shards). Pure rules; the screen is ui/EventTab.

import { IDLE_CONFIG, type GearSlot, type GearStat, type IdleElement } from "./idleConfig";
import { arenaInBuild } from "./idleUnlocks";
import { currentFormName } from "./idleForms";
import type { GearPiece } from "./idleGear";
import { grantTitle, seededRandom, snapshotOf, snapshotPower, type DragonSnapshot } from "./idlePvp";
import type { IdleState } from "./idleState";

export type ThemeId = "frostfall" | "ember" | "bloom" | "starfall";

export type EventTheme = {
  id: ThemeId;
  name: string;
  tagline: string;
  currency: string; // e.g. "Snowflakes"
  color: string;
  elements: IdleElement[]; // enemies' elements (cycled by stage)
  enemies: string[];
  boss: string;
  title: string;
  aura: string; // the aura's name
  piece: { name: string; slot: GearSlot; main: GearStat; extras: GearStat[] };
};

export const EVENT_THEMES: Record<ThemeId, EventTheme> = {
  frostfall: {
    id: "frostfall",
    name: "Frostfall",
    tagline: "The Warden's Vault ices over. Frost wyrms wake in the deep halls.",
    currency: "Snowflakes",
    color: "#9fdcff",
    elements: ["water"],
    enemies: ["Rime Wyrm", "Glacier Drake", "Hoarfrost Serpent", "Blizzard Wyvern", "Sleet Whelp"],
    boss: "Frost Matriarch",
    title: "Frostbound",
    aura: "Frost aura",
    piece: { name: "Frostfall Wings", slot: "wings", main: "speed", extras: ["dodge", "element", "critChance", "hp"] }
  },
  ember: {
    id: "ember",
    name: "Ember Festival",
    tagline: "Lanterns and dragonfire: the festival champions want a fight.",
    currency: "Embers",
    color: "#ff9a3c",
    elements: ["fire"],
    enemies: ["Cinder Whelp", "Magma Drake", "Ashen Wyvern", "Pyre Serpent", "Lantern Drake"],
    boss: "Ember Tyrant",
    title: "Festival Flame",
    aura: "Ember aura",
    piece: { name: "Festival Claws", slot: "claws", main: "damage", extras: ["critDamage", "breath", "element", "critChance"] }
  },
  bloom: {
    id: "bloom",
    name: "Bloom Revel",
    tagline: "The vault's gardens run wild, and something old grows in them.",
    currency: "Petals",
    color: "#7fe08a",
    elements: ["earth"],
    enemies: ["Thornling", "Mossback Drake", "Briar Wyvern", "Root Serpent", "Pollen Whelp"],
    boss: "Elder Bloomwyrm",
    title: "Bloomwarden",
    aura: "Bloom aura",
    piece: { name: "Bloomheart Scales", slot: "scales", main: "hp", extras: ["lifesteal", "dodge", "gold", "damage"] }
  },
  starfall: {
    id: "starfall",
    name: "Starfall Night",
    tagline: "Stars fall into the vault, and the dragons that ride them follow.",
    currency: "Stardust",
    color: "#c48bff",
    elements: ["light", "dark"],
    enemies: ["Comet Whelp", "Nebula Drake", "Starlit Wyvern", "Void Serpent", "Meteor Drake"],
    boss: "Eclipse Dragon",
    title: "Starborn",
    aura: "Starlight aura",
    piece: { name: "Starfall Crown", slot: "crown", main: "gold", extras: ["critChance", "doubleStrike", "element", "damage"] }
  }
};

// The month's theme: Dec Frostfall, Jan Ember Festival, Feb Bloom Revel, Mar Starfall Night, Apr Frostfall...
const ORDER: ThemeId[] = ["ember", "bloom", "starfall", "frostfall"];

const E = () => IDLE_CONFIG.events;

/** The event running at a time: id ("E2026-12"), theme, and when it ends. */
export function currentEvent(now: number) {
  const d = new Date(now);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const theme = EVENT_THEMES[ORDER[(y * 12 + m) % ORDER.length]];
  return { id: `E${y}-${String(m + 1).padStart(2, "0")}`, theme, startsAt: Date.UTC(y, m, 1), endsAt: Date.UTC(y, m + 1, 1) };
}

export type EventShopItem = "title" | "aura" | "piece" | "ore" | "shards" | "essence" | "starscale";

export type EventState = {
  id: string; // the event this record is for
  baseline: DragonSnapshot; // your dragon when you first entered (sets enemy strength)
  stage: number; // the next stage to fight (from 1)
  best: number; // highest stage cleared
  currency: number;
  bought: Partial<Record<EventShopItem, number>>;
  wins: number;
  losses: number;
};

export type EventReport = { name: string; currency: number; shards: number; best: number };

export function eventsUnlocked(state: IdleState) {
  return !!state.element && (state.tier >= 1 || (state.stats.evolves ?? 0) > 0 || (state.depth ?? 0) > 0);
}

/** The strongest of your loadouts as a snapshot (the event's baseline). */
function strongestSnapshot(state: IdleState): DragonSnapshot | null {
  let best: DragonSnapshot | null = null;
  const n = state.forge?.loadouts?.length ?? 1;
  for (let i = 0; i < n; i += 1) {
    const s = snapshotOf({ ...state, forge: state.forge ? { ...state.forge, arenaLoadout: i } : state.forge });
    if (s && (!best || s.power > best.power)) best = s;
  }
  return best;
}

/**
 * The state with this month's event ready: a new month turns the old event's
 * leftover currency into Shards (the report says how many) and starts fresh.
 */
export function enterEvent(state: IdleState, now: number): { state: IdleState; report: EventReport | null } {
  const cur = currentEvent(now);
  const old = state.event;
  if (old && old.id === cur.id) return { state, report: null };
  const baseline = strongestSnapshot(state);
  if (!baseline) return { state, report: null };
  let s: IdleState = { ...state, event: { id: cur.id, baseline, stage: 1, best: 0, currency: 0, bought: {}, wins: 0, losses: 0 } };
  let report: EventReport | null = null;
  if (old && old.currency > 0) {
    const shards = Math.floor(old.currency * E().leftoverShards);
    if (s.forge) s = { ...s, forge: { ...s.forge, shards: s.forge.shards + shards } };
    report = { name: eventNameOf(old.id), currency: old.currency, shards, best: old.best };
  }
  return { state: s, report };
}

function eventNameOf(id: string) {
  const m = /^E(\d{4})-(\d{2})$/.exec(id);
  return m ? currentEvent(Date.UTC(Number(m[1]), Number(m[2]) - 1, 2)).theme.name : "The last event";
}

export function isBossStage(stage: number) {
  return stage % E().bossEvery === 0;
}

/** How strong a stage's enemy is, as a share of your baseline. */
export function stageScale(stage: number) {
  return E().startScale * Math.pow(E().stageGrowth, stage - 1) * (isBossStage(stage) ? E().bossScale : 1);
}

/** The enemy dragon on a stage (the same for everyone with this baseline). */
export function stageEnemy(ev: EventState, theme: EventTheme, stage: number): DragonSnapshot {
  const rng = seededRandom(stage * 7919 + theme.id.length * 104729);
  const boss = isBossStage(stage);
  const element = theme.elements[(stage - 1) % theme.elements.length];
  const f = stageScale(stage);
  const b = ev.baseline;
  const name = boss ? theme.boss : theme.enemies[Math.floor(rng() * theme.enemies.length)];
  const snap: DragonSnapshot = {
    ...b,
    name,
    element,
    form: currentFormName({ element, tier: b.tier, evolvePath: b.evolvePath }),
    spirits: {},
    freeze: element === "water" ? Math.max(b.freeze, 0.12) : 0,
    hp: b.hp * f * (boss ? E().bossHp : 1),
    claw: b.claw * f,
    tail: b.tail * f,
    breath: b.breath * f,
    assist: b.assist * f,
    lifesteal: element === "earth" ? Math.max(b.lifesteal, 0.05) : b.lifesteal,
    title: boss ? "Event boss" : "",
    aura: ""
  };
  snap.power = snapshotPower(snap);
  return snap;
}

/** Currency for clearing a stage. */
export function stageReward(stage: number) {
  const r = E().reward;
  return Math.round((r.base + r.perStage * stage) * (isBossStage(stage) ? r.bossMultiplier : 1));
}

/** Record a fight on the event's current stage (null if no event record). */
export function recordEventFight(state: IdleState, won: boolean): { state: IdleState; reward: number } | null {
  const ev = state.event;
  if (!ev) return null;
  if (!won) return { state: { ...state, event: { ...ev, losses: ev.losses + 1 } }, reward: 0 };
  const reward = stageReward(ev.stage);
  return {
    state: { ...state, event: { ...ev, stage: ev.stage + 1, best: Math.max(ev.best, ev.stage), currency: ev.currency + reward, wins: ev.wins + 1 } },
    reward
  };
}

// ---------- The shop ----------

export function shopItems(theme: EventTheme) {
  const s = E().shop;
  const items = [
    { id: "title" as const, name: `Title "${theme.title}"`, cost: s.title, limit: 1, exclusive: true },
    { id: "aura" as const, name: theme.aura, cost: s.aura, limit: 1, exclusive: true },
    { id: "piece" as const, name: `${theme.piece.name} (${IDLE_CONFIG.gear.rarities[4].name})`, cost: s.piece, limit: 1, exclusive: true },
    { id: "ore" as const, name: `${s.ore.amount} Ore`, cost: s.ore.cost, limit: s.ore.limit, exclusive: false },
    { id: "shards" as const, name: `${s.shards.amount} Shards`, cost: s.shards.cost, limit: s.shards.limit, exclusive: false },
    { id: "essence" as const, name: `${s.essence.amount} spirit essence`, cost: s.essence.cost, limit: s.essence.limit, exclusive: false },
    { id: "starscale" as const, name: `${s.starscale.amount} starscale`, cost: s.starscale.cost, limit: s.starscale.limit, exclusive: false }
  ];
  // A title only shows on the Arena card: not on sale while the Arena is held (v1.1).
  return arenaInBuild() ? items : items.filter((i) => i.id !== "title");
}

/** The event's Mythic piece: top rolls in the theme's stats. */
export function eventPiece(theme: EventTheme, id: number): GearPiece {
  const G = IDLE_CONFIG.gear;
  const mult = G.rarities[4].statMultiplier * (1 + G.strikes.strikeBonus);
  const roll = (stat: GearStat, range: [number, number]) => ({ stat, value: Math.round(range[1] * mult * 10000) / 10000 });
  const main = roll(theme.piece.main, G.slots[theme.piece.slot].range);
  const extras = theme.piece.extras.filter((s) => s !== theme.piece.main).slice(0, G.rarities[4].extras).map((s) => roll(s, G.extras[s].range));
  return { id, slot: theme.piece.slot, rarity: 4, level: 1, main, extras };
}

/** Why an item can't be bought right now (null if it can). */
export function cantBuy(state: IdleState, item: EventShopItem, now: number): string | null {
  const ev = state.event;
  const cur = currentEvent(now);
  if (!ev || ev.id !== cur.id) return "The event has ended";
  const it = shopItems(cur.theme).find((i) => i.id === item);
  if (!it) return "Not on sale";
  if ((ev.bought[item] ?? 0) >= it.limit) return it.limit === 1 ? "Owned" : "Sold out";
  if (ev.currency < it.cost) return `Need ${it.cost}`;
  if (item === "piece" && state.forge?.offer) return "Decide your Forge piece first";
  if ((item === "piece" || item === "ore" || item === "shards") && !state.forge) return "Open the Forge first";
  return null;
}

/** Buy from the shop (the same state back if it can't be bought). */
export function buyEventItem(state: IdleState, item: EventShopItem, now: number): IdleState {
  if (cantBuy(state, item, now)) return state;
  const ev = state.event!;
  const cur = currentEvent(now);
  const it = shopItems(cur.theme).find((i) => i.id === item)!;
  const s = E().shop;
  let next: IdleState = { ...state, event: { ...ev, currency: ev.currency - it.cost, bought: { ...ev.bought, [item]: (ev.bought[item] ?? 0) + 1 } } };
  if (item === "title") next = grantTitle(next, cur.theme.title, now);
  if (item === "aura") {
    const auras = [...new Set([...(next.cosmetics?.auras ?? []), cur.theme.id])];
    next = { ...next, cosmetics: { auras, aura: cur.theme.id } };
  }
  if (item === "piece") next = { ...next, forge: { ...next.forge, offer: eventPiece(cur.theme, next.forge.nextId), nextId: next.forge.nextId + 1 } };
  if (item === "ore") next = { ...next, forge: { ...next.forge, ore: next.forge.ore + s.ore.amount } };
  if (item === "shards") next = { ...next, forge: { ...next.forge, shards: next.forge.shards + s.shards.amount } };
  if (item === "essence") next = { ...next, spiritEssence: (next.spiritEssence ?? 0) + s.essence.amount };
  if (item === "starscale") next = { ...next, starscale: next.starscale + s.starscale.amount };
  return next;
}

// ---------- Cosmetics ----------

export function auraColor(id: string | undefined | null) {
  if (id && id in IDLE_CONFIG.shop.auras) return IDLE_CONFIG.shop.auras[id as keyof typeof IDLE_CONFIG.shop.auras].color;
  if (id && id in IDLE_CONFIG.story.destinies) return IDLE_CONFIG.story.destinies[id as keyof typeof IDLE_CONFIG.story.destinies].color;
  return id && id in EVENT_THEMES ? EVENT_THEMES[id as ThemeId].color : null;
}

export function auraName(id: string) {
  if (id in IDLE_CONFIG.shop.auras) return IDLE_CONFIG.shop.auras[id as keyof typeof IDLE_CONFIG.shop.auras].name;
  if (id in IDLE_CONFIG.story.destinies) return `${IDLE_CONFIG.story.destinies[id as keyof typeof IDLE_CONFIG.story.destinies].name} aura`;
  return id in EVENT_THEMES ? EVENT_THEMES[id as ThemeId].aura : id;
}

/** Wear one of your auras ("" for none). */
export function setAura(state: IdleState, id: string): IdleState {
  const c = state.cosmetics ?? { auras: [], aura: "" };
  if (id && !c.auras.includes(id)) return state;
  return { ...state, cosmetics: { ...c, aura: id } };
}

// ---------- Saves ----------

export function cleanEvent(raw: unknown, readSnap: (x: unknown) => DragonSnapshot | null): EventState | undefined {
  const o = raw as Partial<EventState> | null;
  if (!o || typeof o !== "object" || typeof o.id !== "string" || !/^E\d{4}-\d{2}$/.test(o.id)) return undefined;
  const baseline = readSnap(o.baseline);
  if (!baseline) return undefined;
  const int = (v: unknown, lo = 0) => (Number.isInteger(v) && (v as number) >= lo ? (v as number) : lo);
  const bought: Partial<Record<EventShopItem, number>> = {};
  for (const k of ["title", "aura", "piece", "ore", "shards", "essence", "starscale"] as EventShopItem[]) {
    const v = (o.bought as Record<string, unknown> | undefined)?.[k];
    if (Number.isInteger(v) && (v as number) > 0) bought[k] = Math.min(99, v as number);
  }
  const best = Math.min(int(o.best), 10000);
  return { id: o.id, baseline, stage: Math.max(1, Math.min(int(o.stage, 1), best + 1)), best, currency: Math.min(int(o.currency), 1e9), bought, wins: int(o.wins), losses: int(o.losses) };
}

export function cleanCosmetics(raw: unknown): { auras: string[]; aura: string } {
  const o = raw as { auras?: unknown; aura?: unknown } | null;
  const auras = Array.isArray(o?.auras) ? [...new Set((o!.auras as unknown[]).filter((a): a is string => typeof a === "string" && (a in EVENT_THEMES || a in IDLE_CONFIG.story.destinies || a in IDLE_CONFIG.shop.auras)))] : [];
  const aura = typeof o?.aura === "string" && auras.includes(o.aura) ? o.aura : "";
  return { auras, aura };
}

