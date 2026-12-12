// Landmark dungeons: each zone guardian's first clear opens that landmark's
// dungeon (six per floor). A run costs a key and goes room by room: fights,
// elites, treasure, shrines and rests (some rooms offer a choice of two doors),
// then the boss. Every fight won, and every shrine, offers run-only skills: pick
// one of three, and the build decides how far the dragon gets. Fights are the
// Arena's turn-based auto-battle (idlePvp.simulateBattle) against monsters built
// from the dragon's own numbers, so a dungeon is the same test at any form; HP
// carries from room to room. Loot piles up as the run goes and is paid when it
// ends (won, lost or left). Pure: the UI (ui/DungeonsTab.tsx) calls these.

import { IDLE_CONFIG, type IdleElement, type RelicId, type VaultFloor } from "./idleConfig";
import { idleGoldRate } from "./idleBounties";
import { dayKey } from "./idleDaily";
import { rotationAverage, seededRandom, simulateBattle, snapshotOf, type BattleResult, type DragonSnapshot } from "./idlePvp";
import { earnStones, shopOf } from "./idleShopState";
import { relicIsDungeon, relicLevel, type IdleState } from "./idleState";
import { addJewels, floorJewel } from "./idleTreasure";
import { zoneKey, zoneName } from "./idleZones";

const D = () => IDLE_CONFIG.dungeon;

// ---------- Skills (this run only) ----------

export type SkillId =
  | "claws"
  | "tail"
  | "breath"
  | "crit"
  | "critDamage"
  | "combo"
  | "dodge"
  | "lifesteal"
  | "hp"
  | "guard"
  | "regen"
  | "slayer"
  | "spoils"
  | "phoenix"
  | "spirit"
  | "haste";

/** What each skill does per level (max level is dungeon.skillMaxLevel; Phoenix Ember only 1). */
export const SKILLS: Record<SkillId, { name: string; text: string; max?: number }> = {
  claws: { name: "Razor Claws", text: "Claws +35%" },
  tail: { name: "Thunder Tail", text: "Tail Swipe +40% (learns it if it hasn't)" },
  breath: { name: "Dragonfire", text: "Breath +40% (learns it if it hasn't)" },
  crit: { name: "Keen Eye", text: "Crit chance +12%" },
  critDamage: { name: "Brutal Strikes", text: "Crits hit +50% harder" },
  combo: { name: "Twin Fangs", text: "+12% chance to strike twice" },
  dodge: { name: "Shadow Step", text: "Dodge +8%" },
  lifesteal: { name: "Blood Drinker", text: "Heal 10% of damage dealt" },
  hp: { name: "Iron Scales", text: "Max HP +25% (and heal it)" },
  guard: { name: "Stone Hide", text: "Take 12% less damage" },
  regen: { name: "Second Breath", text: "Heal 12% after each fight" },
  slayer: { name: "Giant Slayer", text: "+40% damage to elites and the boss" },
  spoils: { name: "Treasure Sense", text: "Loot +30%" },
  phoenix: { name: "Phoenix Ember", text: "Once: rise at 40% HP instead of falling", max: 1 },
  spirit: { name: "Spirit Call", text: "Every attack adds 30% of a Claw" },
  haste: { name: "Quickening", text: "Attack 10% faster" }
};
export const SKILL_ORDER = Object.keys(SKILLS) as SkillId[];

export type RoomKind = "fight" | "elite" | "treasure" | "shrine" | "rest" | "boss";
/** A room, or a choice of two doors (resolved when picked). */
export type Room = RoomKind | [RoomKind, RoomKind];

export type DungeonLoot = { ore: number; shards: number; essence: number; goldSeconds: number; jewels: number; stones: number; relic: RelicId | null };

export type DungeonRun = {
  id: string; // the dungeon (zoneKey: floor:zone)
  seed: number;
  room: number; // index into rooms of the room being faced
  rooms: Room[]; // the last is the boss
  hp: number; // share of max HP left
  skills: Partial<Record<SkillId, number>>;
  offer: SkillId[] | null; // skills to pick from, before moving on
  loot: DungeonLoot;
  phoenixUsed: boolean;
  result: "won" | "lost" | null;
};

export type DungeonState = {
  keys: number;
  keyDay: string | null; // local day the daily keys were last topped up
  adKeys: number; // keys from rewarded ads that day
  cleared: Record<string, number>; // dungeon id -> times its boss was beaten
  run: DungeonRun | null;
};

export function createDungeons(): DungeonState {
  return { keys: 0, keyDay: null, adKeys: 0, cleared: {}, run: null };
}

/** The dungeon record as of `now`: on a new local day the free keys are topped up and the ad count resets. */
export function dungeonNow(state: Pick<IdleState, "dungeon">, now: number): DungeonState {
  const d = state.dungeon ?? createDungeons();
  const day = dayKey(now);
  if (d.keyDay === day) return d;
  return { ...d, keys: Math.max(d.keys, D().keys.daily), keyDay: day, adKeys: 0 };
}

// ---------- The dungeons ----------

export type DungeonInfo = { id: string; floor: VaultFloor; zone: number; index: number; name: string };

/** Every landmark dungeon, floor by floor (Light's six first). */
export function allDungeons(): DungeonInfo[] {
  const out: DungeonInfo[] = [];
  IDLE_CONFIG.floors.forEach((floor, fi) => {
    for (let zone = 0; zone < IDLE_CONFIG.zones.landmarks; zone += 1) {
      out.push({ id: zoneKey(floor, zone), floor, zone, index: fi * IDLE_CONFIG.zones.landmarks + zone, name: zoneName(floor, zone) });
    }
  });
  return out;
}

export function dungeonInfo(id: string): DungeonInfo | null {
  return allDungeons().find((d) => d.id === id) ?? null;
}

/** Open once that landmark's Zone Guardian has been beaten. */
export function dungeonUnlocked(state: IdleState, id: string) {
  return !!dungeonInfo(id) && (state.stats.guardiansBeaten ?? []).includes(id);
}

/** Is any dungeon open (the Dungeons tab shows from then)? */
export function anyDungeonUnlocked(state: IdleState) {
  return allDungeons().some((d) => dungeonUnlocked(state, d.id));
}

/** Dungeons whose boss has been beaten at least once (each is a permanent blessing). */
export function dungeonsCleared(state: Pick<IdleState, "dungeon">) {
  return Object.values(state.dungeon?.cleared ?? {}).filter((n) => n > 0).length;
}

// ---------- Starting a run ----------

/** Lay out a run's rooms from its seed: a fight first, the boss last, forks at dungeon.forkRooms. */
export function layRooms(seed: number): Room[] {
  const rng = seededRandom(seed);
  const { rooms: n, forkRooms, roomWeights, eliteFrom, restFrom } = D();
  const pick = (r: number, not: RoomKind[]): RoomKind => {
    const kinds = (Object.keys(roomWeights) as (keyof typeof roomWeights)[]).filter(
      (k) => !not.includes(k) && !(k === "elite" && r < eliteFrom) && !(k === "rest" && r < restFrom)
    );
    const total = kinds.reduce((a, k) => a + roomWeights[k], 0);
    let x = rng() * total;
    for (const k of kinds) {
      x -= roomWeights[k];
      if (x < 0) return k;
    }
    return kinds[kinds.length - 1];
  };
  const out: Room[] = ["fight"];
  for (let r = 1; r < n; r += 1) {
    const prev = out[r - 1];
    const notAgain: RoomKind[] = prev === "rest" || prev === "treasure" ? [prev] : [];
    if ((forkRooms as readonly number[]).includes(r)) {
      const a = pick(r, notAgain);
      out.push([a, pick(r, [...notAgain, a])]);
    } else out.push(pick(r, notAgain));
  }
  out.push("boss");
  return out;
}

function emptyLoot(): DungeonLoot {
  return { ore: 0, shards: 0, essence: 0, goldSeconds: 0, jewels: 0, stones: 0, relic: null };
}

/** Spend a key and enter a dungeon. Null if it's locked, there's no key, or a run is already going. */
export function startRun(state: IdleState, id: string, now: number, seed = Math.floor(Math.random() * 2 ** 31)): IdleState | null {
  const d = dungeonNow(state, now);
  if (d.run || d.keys < 1 || !dungeonUnlocked(state, id) || !state.element) return null;
  const run: DungeonRun = { id, seed, room: 0, rooms: layRooms(seed), hp: 1, skills: {}, offer: null, loot: emptyLoot(), phoenixUsed: false, result: null };
  return { ...state, dungeon: { ...d, keys: d.keys - 1, run } };
}

/** A key from a rewarded ad (adPerDay a day, up to the key cap). */
export function adKey(state: IdleState, now: number): IdleState | null {
  const d = dungeonNow(state, now);
  if (d.adKeys >= D().keys.adPerDay || d.keys >= D().keys.max) return null;
  return { ...state, dungeon: { ...d, keys: d.keys + 1, adKeys: d.adKeys + 1 } };
}

/** A key for Dragonstones (up to the key cap). */
export function buyKey(state: IdleState, now: number): IdleState | null {
  const d = dungeonNow(state, now);
  const shop = shopOf(state);
  if (d.keys >= D().keys.max || shop.stones < D().keys.stoneCost) return null;
  return { ...state, shop: { ...shop, stones: shop.stones - D().keys.stoneCost }, dungeon: { ...d, keys: d.keys + 1 } };
}

// ---------- In the run ----------

const lvl = (run: DungeonRun, id: SkillId) => run.skills[id] ?? 0;

/** The room being faced (a fork until a door is picked). */
export function currentRoom(run: DungeonRun): Room {
  return run.rooms[run.room];
}

function setRun(state: IdleState, run: DungeonRun): IdleState {
  return { ...state, dungeon: { ...(state.dungeon ?? createDungeons()), run } };
}

/** Pick door 0 or 1 of a fork. */
export function chooseDoor(state: IdleState, door: 0 | 1): IdleState {
  const run = state.dungeon?.run;
  if (!run || run.result || run.offer) return state;
  const room = currentRoom(run);
  if (!Array.isArray(room)) return state;
  const rooms = [...run.rooms];
  rooms[run.room] = room[door];
  return setRun(state, { ...run, rooms });
}

/** The dragon as it fights in this run: its own numbers plus the skills picked. */
export function runDragon(state: IdleState, run: DungeonRun, big = false): DragonSnapshot | null {
  const base = snapshotOf(state);
  if (!base) return null;
  const L = (id: SkillId) => lvl(run, id);
  const slay = big ? 1 + 0.4 * L("slayer") : 1;
  const claw = base.claw * (1 + 0.35 * L("claws"));
  const learn = (own: number, firstAt: number, k: number) => (k === 0 ? own : (own > 0 ? own : base.claw * firstAt) * (1 + 0.4 * (own > 0 ? k : k - 1)));
  return {
    ...base,
    hp: base.hp * (1 + 0.25 * L("hp")),
    claw: claw * slay,
    tail: learn(base.tail, 1.2, L("tail")) * slay,
    breath: learn(base.breath, 2, L("breath")) * slay,
    assist: (base.assist + base.claw * 0.3 * L("spirit")) * slay,
    interval: base.interval * Math.pow(0.9, L("haste")),
    critChance: Math.min(1, base.critChance + 0.12 * L("crit")),
    critBonus: base.critBonus + 0.5 * L("critDamage"),
    combo: Math.min(0.9, base.combo + 0.12 * L("combo")),
    dodge: Math.min(0.6, base.dodge + 0.08 * L("dodge")),
    lifesteal: base.lifesteal + 0.1 * L("lifesteal"),
    freeze: 1 - (1 - base.freeze) * Math.pow(0.88, L("guard"))
  };
}

/** How strong a room's monster is, x the dragon's own HP and damage. */
export function monsterStrength(index: number, room: number, kind: RoomKind) {
  const s = D().strength;
  const k = kind === "boss" ? s.boss : kind === "elite" ? s.elite : 1;
  return (s.base + s.perDungeon * index) * (1 + s.perRoom * room) * k;
}

/**
 * A room's monster, built from the dragon's own numbers (without the run's
 * skills). Its HP and bite match the dragon's effective damage and toughness,
 * extras included (crits and combo; dodge, Freeze and lifesteal), so a
 * dungeon is as hard for a fresh Hatchling as for a Dragon full of crits:
 * the difficulty comes from the dungeon and the room, not the dragon's form.
 */
export function runMonster(state: IdleState, run: DungeonRun, kind: RoomKind): DragonSnapshot | null {
  const base = snapshotOf(state);
  const info = dungeonInfo(run.id);
  if (!base || !info) return null;
  const m = monsterStrength(info.index, run.room, kind);
  const hits = (1 + base.critChance * base.critBonus) * (1 + base.combo);
  const tough = (1 + base.lifesteal) / ((1 - Math.min(0.9, base.dodge)) * (1 - Math.min(0.9, base.freeze)));
  const bite = rotationAverage(base) * m * tough;
  return {
    ...base,
    name: kind === "boss" ? "Boss" : kind === "elite" ? "Elite" : "Monster",
    element: info.floor as IdleElement,
    spirits: {},
    hp: base.hp * m * hits,
    claw: bite,
    tail: 0,
    breath: kind === "boss" ? bite * D().bossBreath : 0,
    assist: 0,
    critChance: 0,
    critBonus: 0,
    combo: 0,
    dodge: 0,
    lifesteal: 0,
    freeze: 0,
    title: "",
    aura: ""
  };
}

/** Three skills to pick from (seeded by the run and room), none already at its cap. */
export function rollSkills(run: DungeonRun, salt: number): SkillId[] {
  const rng = seededRandom(run.seed * 31 + run.room * 101 + salt);
  const pool = SKILL_ORDER.filter((id) => lvl(run, id) < (SKILLS[id].max ?? D().skillMaxLevel));
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, D().skillOffer);
}

function addLoot(run: DungeonRun, kind: "fight" | "elite" | "treasure" | "boss"): DungeonLoot {
  const info = dungeonInfo(run.id)!;
  const base = D().loot[kind];
  const k = (1 + D().lootPerDungeon * info.index) * (1 + 0.3 * lvl(run, "spoils"));
  const l = run.loot;
  return {
    ...l,
    ore: l.ore + base.ore * k,
    shards: l.shards + base.shards * k,
    essence: l.essence + base.essence * k,
    goldSeconds: l.goldSeconds + base.goldSeconds * k,
    jewels: l.jewels + (kind === "boss" ? D().bossJewels : 0)
  };
}

export type RoomOutcome = { state: IdleState; battle: BattleResult | null; dragon: DragonSnapshot | null; monster: DragonSnapshot | null; healed: number };

/**
 * Face the current room: fight it (fight, elite, boss), open it (treasure),
 * rest, or kneel at the shrine. Returns the new state and, for a fight, the
 * battle to play back. A fight won (and a shrine) leaves a skill offer to pick
 * from before moving on; beating the boss wins the run; falling loses it.
 */
export function enterRoom(state: IdleState): RoomOutcome {
  const none: RoomOutcome = { state, battle: null, dragon: null, monster: null, healed: 0 };
  const run = state.dungeon?.run;
  if (!run || run.result || run.offer) return none;
  const kind = currentRoom(run);
  if (Array.isArray(kind)) return none;
  if (kind === "rest") {
    const hp = Math.min(1, run.hp + D().rest);
    return { ...none, state: setRun(state, nextRoom({ ...run, hp })), healed: hp - run.hp };
  }
  if (kind === "treasure") return { ...none, state: setRun(state, nextRoom({ ...run, loot: addLoot(run, "treasure") })) };
  if (kind === "shrine") return { ...none, state: setRun(state, { ...run, offer: rollSkills(run, 7) }) };
  const big = kind !== "fight";
  const dragon = runDragon(state, run, big);
  const monster = runMonster(state, run, kind);
  if (!dragon || !monster) return none;
  const battle = simulateBattle(dragon, monster, run.seed * 13 + run.room * 7919 + 1, [run.hp * dragon.hp, monster.hp]);
  const last = battle.events[battle.events.length - 1];
  let hp = last ? last.hp[0] / dragon.hp : run.hp;
  if (battle.winner !== 0) {
    // Phoenix Ember: once a run, rise at 40% instead of falling (the foe flees, no loot).
    if (lvl(run, "phoenix") > 0 && !run.phoenixUsed) {
      const risen = { ...run, hp: 0.4, phoenixUsed: true };
      return { state: setRun(state, kind === "boss" ? risen : { ...risen, offer: rollSkills(run, 3) }), battle, dragon, monster, healed: 0 };
    }
    return { state: setRun(state, { ...run, hp: 0, result: "lost" }), battle, dragon, monster, healed: 0 };
  }
  hp = Math.min(1, hp + 0.12 * lvl(run, "regen"));
  const loot = addLoot(run, kind);
  if (kind === "boss") return { state: setRun(state, { ...run, hp, loot, result: "won" }), battle, dragon, monster, healed: 0 };
  return { state: setRun(state, { ...run, hp, loot, offer: rollSkills(run, 3) }), battle, dragon, monster, healed: 0 };
}

function nextRoom(run: DungeonRun): DungeonRun {
  return { ...run, room: Math.min(run.rooms.length - 1, run.room + 1), offer: null };
}

/** Take one of the offered skills (Iron Scales heals what it adds) and move on. */
export function pickSkill(state: IdleState, id: SkillId): IdleState {
  const run = state.dungeon?.run;
  if (!run || !run.offer?.includes(id)) return state;
  const skills = { ...run.skills, [id]: lvl(run, id) + 1 };
  // More max HP comes in full: keep the HP lost the same.
  const hp = id === "hp" ? Math.min(1, (run.hp * (1 + 0.25 * lvl(run, "hp")) + 0.25) / (1 + 0.25 * (lvl(run, "hp") + 1))) : run.hp;
  return setRun(state, nextRoom({ ...run, skills, hp }));
}

// ---------- The end ----------

export type RunReward = { ore: number; shards: number; essence: number; gold: number; jewels: number; jewel: string; stones: number; relic: RelicId | null; firstClear: boolean };

/** What ending the run now pays: everything picked up, plus the boss's spoils if it was beaten. */
export function runReward(state: IdleState): RunReward | null {
  const run = state.dungeon?.run;
  const info = run && dungeonInfo(run.id);
  if (!run || !info) return null;
  const firstClear = run.result === "won" && !(state.dungeon?.cleared[run.id] ?? 0);
  let relic: RelicId | null = null;
  if (run.result === "won") {
    const own = IDLE_CONFIG.relics.order.filter((id) => relicIsDungeon(id) && IDLE_CONFIG.relics.list[id].floor === info.floor);
    const open = own.filter((id) => relicLevel(state, id) < IDLE_CONFIG.relics.maxLevel);
    const zones = D().relicZones as readonly number[];
    const rng = seededRandom(run.seed * 17 + 5);
    if (firstClear && zones.includes(info.zone)) relic = own[zones.indexOf(info.zone)] ?? null;
    else if (open.length && rng() < D().relicChance) relic = open[Math.floor(rng() * open.length)];
  }
  const l = run.loot;
  return {
    ore: Math.round(l.ore),
    shards: Math.round(l.shards),
    essence: Math.round(l.essence),
    gold: l.goldSeconds * idleGoldRate(state),
    jewels: l.jewels,
    jewel: floorJewel(info.floor),
    stones: firstClear ? D().firstClearStones : 0,
    relic,
    firstClear
  };
}

/** End the run (won, lost or left partway) and pay its reward. */
export function endRun(state: IdleState): IdleState {
  const run = state.dungeon?.run;
  const r = runReward(state);
  if (!run || !r || !state.dungeon) return state;
  const cleared = run.result === "won" ? { ...state.dungeon.cleared, [run.id]: (state.dungeon.cleared[run.id] ?? 0) + 1 } : state.dungeon.cleared;
  let next: IdleState = {
    ...state,
    gold: state.gold + r.gold,
    spiritEssence: state.spiritEssence + r.essence,
    forge: { ...state.forge, ore: state.forge.ore + r.ore, shards: state.forge.shards + r.shards },
    treasure: r.jewels > 0 ? addJewels(state.treasure, { [r.jewel]: r.jewels }) : state.treasure,
    dungeon: { ...state.dungeon, cleared, run: null },
    stats: { ...state.stats, goldEarned: state.stats.goldEarned + r.gold }
  };
  if (r.relic) {
    const level = Math.min(IDLE_CONFIG.relics.maxLevel, relicLevel(next, r.relic) + 1);
    const equip = !next.equippedRelics.includes(r.relic) && next.equippedRelics.length < IDLE_CONFIG.relics.slots;
    next = {
      ...next,
      relics: { ...next.relics, [r.relic]: level },
      equippedRelics: equip ? [...next.equippedRelics, r.relic] : next.equippedRelics,
      stats: { ...next.stats, relicsFound: next.stats.relicsFound + 1 }
    };
  }
  return earnStones(next, r.stones);
}

// ---------- Saves ----------

const num = (x: unknown, d = 0) => (typeof x === "number" && Number.isFinite(x) ? x : d);
const ROOM_KINDS: RoomKind[] = ["fight", "elite", "treasure", "shrine", "rest", "boss"];
const isKind = (x: unknown): x is RoomKind => ROOM_KINDS.includes(x as RoomKind);

/** A saved dungeon record, checked (a bad run is dropped; the keys and clears are kept). */
export function cleanDungeons(x: unknown): DungeonState | undefined {
  if (!x || typeof x !== "object") return undefined;
  const o = x as Record<string, unknown>;
  const cleared: Record<string, number> = {};
  if (o.cleared && typeof o.cleared === "object") {
    for (const [k, v] of Object.entries(o.cleared as Record<string, unknown>)) if (dungeonInfo(k) && num(v) > 0) cleared[k] = Math.floor(num(v));
  }
  let run: DungeonRun | null = null;
  const r = o.run as Record<string, unknown> | null | undefined;
  if (r && typeof r === "object" && typeof r.id === "string" && dungeonInfo(r.id) && Array.isArray(r.rooms)) {
    const rooms = (r.rooms as unknown[]).map((room) => (Array.isArray(room) && room.length === 2 && isKind(room[0]) && isKind(room[1]) ? ([room[0], room[1]] as [RoomKind, RoomKind]) : isKind(room) ? room : null));
    const skills: Partial<Record<SkillId, number>> = {};
    if (r.skills && typeof r.skills === "object") {
      for (const [k, v] of Object.entries(r.skills as Record<string, unknown>)) if (SKILL_ORDER.includes(k as SkillId) && num(v) > 0) skills[k as SkillId] = Math.min(D().skillMaxLevel, Math.floor(num(v)));
    }
    const l = (r.loot ?? {}) as Record<string, unknown>;
    const room = Math.floor(num(r.room));
    if (rooms.length > 1 && rooms.every(Boolean) && room >= 0 && room < rooms.length) {
      run = {
        id: r.id,
        seed: Math.floor(num(r.seed)),
        room,
        rooms: rooms as Room[],
        hp: Math.max(0, Math.min(1, num(r.hp, 1))),
        skills,
        offer: Array.isArray(r.offer) ? (r.offer as unknown[]).filter((s): s is SkillId => SKILL_ORDER.includes(s as SkillId)) : null,
        loot: {
          ore: num(l.ore),
          shards: num(l.shards),
          essence: num(l.essence),
          goldSeconds: num(l.goldSeconds),
          jewels: num(l.jewels),
          stones: num(l.stones),
          relic: null
        },
        phoenixUsed: r.phoenixUsed === true,
        result: r.result === "won" || r.result === "lost" ? r.result : null
      };
      if (run.offer && run.offer.length === 0) run.offer = null;
    }
  }
  return {
    keys: Math.max(0, Math.min(D().keys.max, Math.floor(num(o.keys)))),
    keyDay: typeof o.keyDay === "string" ? o.keyDay : null,
    adKeys: Math.max(0, Math.floor(num(o.adKeys))),
    cleared,
    run
  };
}
