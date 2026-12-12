// The Arena: dragon vs dragon. Pure rules, no I/O (the server lives in pvpServer.ts).
//
// A dragon is uploaded as a snapshot of its fight numbers. A battle between two
// snapshots is a seeded simulation, so the same (attacker, defender, seed)
// replays the same fight anywhere: on the attacker's phone, and later for the
// defender looking at who attacked them.

import { IDLE_CONFIG, type IdleElement } from "./idleConfig";
import { signatureMods } from "./idleElements";
import { loadoutGear } from "./idleGear";
import { currentFormName } from "./idleForms";
import {
  assistDamage,
  attacksPerSecond,
  breathDamage,
  clawDamage,
  combatStat,
  companionLevel,
  critChance,
  critMultiplier,
  dragonMaxHp,
  signaturePower,
  tailDamage,
  type IdleState
} from "./idleState";
import type { AttackKind } from "./idleCombat";

const A = () => IDLE_CONFIG.arena;

// ---------- Snapshots ----------

export type DragonSnapshot = {
  v: 1;
  name: string;
  element: IdleElement;
  tier: number;
  evolvePath: number[];
  form: string;
  spirits: Partial<Record<IdleElement, number>>; // spirit levels, for matchups
  hp: number;
  claw: number; // damage per hit before crits (signature effect included)
  tail: number;
  breath: number;
  assist: number; // spirits' damage added to every attack
  interval: number; // seconds between attacks (combo is rolled on top)
  critChance: number;
  critBonus: number; // a crit deals (1 + critBonus) x
  combo: number; // chance an attack strikes twice
  dodge: number;
  lifesteal: number;
  freeze: number; // Water: share of the foe's damage held back
  power: number; // one number to compare dragons by
  title: string; // the title the player shows (season and tournament titles), "" for none
  aura: string; // the event aura worn (a theme id), "" for none
};

/** The dragon's fight numbers, without abilities or anything about the current stage. */
export function snapshotOf(state: IdleState, name?: string): DragonSnapshot | null {
  if (!state.element) return null;
  // The Arena dragon wears its own loadout (Gear > Loadouts).
  const s: IdleState = { ...state, abilities: {} as IdleState["abilities"], gear: state.forge ? loadoutGear(state, state.forge.arenaLoadout ?? 0) : state.gear };
  const crit = critMultiplier(s);
  const sig = signatureMods(s.element, signaturePower(s), false);
  const combo = combatStat(s, "doubleStrike");
  const spirits: Partial<Record<IdleElement, number>> = {};
  for (const el of IDLE_CONFIG.egg.elements) {
    const lv = companionLevel(s, el);
    if (lv > 0) spirits[el] = lv;
  }
  const snap: DragonSnapshot = {
    v: 1,
    name: cleanName(name ?? state.arena?.name ?? "") || currentFormName(s),
    element: s.element!,
    tier: s.tier,
    evolvePath: [...(s.evolvePath ?? [])],
    form: currentFormName(s),
    spirits,
    hp: dragonMaxHp(s) * A().hpMultiplier,
    claw: (clawDamage(s) / crit) * sig.claw,
    tail: (tailDamage(s) / crit) * sig.tail,
    breath: (breathDamage(s) / crit) * sig.breath,
    assist: assistDamage(s) / crit,
    interval: (1 + combo) / attacksPerSecond(s),
    critChance: critChance(s),
    critBonus: IDLE_CONFIG.gear.baseCritDamage + combatStat(s, "critDamage"),
    combo,
    dodge: combatStat(s, "dodge"),
    lifesteal: Math.min(IDLE_CONFIG.gear.caps.lifesteal ?? 1, combatStat(s, "lifesteal") + sig.lifesteal),
    freeze: s.element === "water" ? 1 - sig.bite : 0,
    power: 0,
    title: state.arena?.title ?? "",
    aura: state.cosmetics?.aura ?? ""
  };
  snap.power = snapshotPower(snap);
  return snap;
}

/** Average damage per attack over one rotation (before crits). */
export function rotationAverage(d: Pick<DragonSnapshot, "claw" | "tail" | "breath" | "assist">) {
  const { breathEvery, tailEvery } = A();
  const len = (breathEvery * tailEvery) / gcd(breathEvery, tailEvery);
  let sum = 0;
  for (let n = 1; n <= len; n += 1) {
    const k = arenaAttack(d, n);
    sum += k === "breath" ? d.breath : k === "tail" ? d.tail : d.claw;
  }
  return sum / len + d.assist;
}

function gcd(x: number, y: number): number {
  return y === 0 ? x : gcd(y, x % y);
}

/** sqrt(damage per second x HP): doubles when both damage and HP double. */
export function snapshotPower(d: DragonSnapshot) {
  const dps = (rotationAverage(d) * (1 + d.critChance * d.critBonus) * (1 + d.combo)) / Math.max(1e-6, d.interval);
  return Math.sqrt(Math.max(0, dps * d.hp * (1 / (1 - Math.min(0.9, d.dodge)))));
}

/** A snapshot from the server: the right shape, finite numbers, sane ranges. Null if not. */
export function readSnapshot(x: unknown): DragonSnapshot | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const num = (k: string, lo = 0, hi = Infinity) => {
    const v = Number(o[k]);
    return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : NaN;
  };
  const element = o.element as IdleElement;
  if (!IDLE_CONFIG.egg.elements.includes(element)) return null;
  const caps = IDLE_CONFIG.gear.caps;
  const snap: DragonSnapshot = {
    v: 1,
    name: cleanName(String(o.name ?? "")) || "Wild dragon",
    element,
    tier: Math.round(num("tier", 0, 10)) || 0,
    evolvePath: Array.isArray(o.evolvePath) ? (o.evolvePath as unknown[]).map((n) => Math.max(0, Math.round(Number(n) || 0))).slice(0, 10) : [],
    form: String(o.form ?? "Dragon").slice(0, 40),
    spirits: {},
    hp: num("hp", 1),
    claw: num("claw"),
    tail: num("tail"),
    breath: num("breath"),
    assist: num("assist"),
    interval: num("interval", 0.02, 60),
    critChance: num("critChance", 0, 1),
    critBonus: num("critBonus", 0, 100),
    combo: num("combo", 0, caps.doubleStrike ?? 1),
    dodge: num("dodge", 0, caps.dodge ?? 1),
    lifesteal: num("lifesteal", 0, caps.lifesteal ?? 1),
    freeze: num("freeze", 0, IDLE_CONFIG.signature.freezeCap),
    power: 0,
    aura: /^[a-z]{1,16}$/.test(String(o.aura ?? "")) ? String(o.aura) : "",
    title: String(o.title ?? "").replace(/[^\p{L}\p{N} '\-_.·]/gu, "").slice(0, 40)
  };
  const sp = o.spirits as Record<string, unknown> | undefined;
  if (sp && typeof sp === "object") {
    for (const el of IDLE_CONFIG.egg.elements) {
      const lv = Math.round(Number(sp[el]));
      if (Number.isFinite(lv) && lv > 0) snap.spirits[el] = Math.min(lv, 100000);
    }
  }
  for (const k of ["hp", "claw", "tail", "breath", "assist", "interval", "critChance", "critBonus", "combo", "dodge", "lifesteal", "freeze"] as const) {
    if (!Number.isFinite(snap[k])) return null;
  }
  snap.power = snapshotPower(snap);
  return snap;
}

export function cleanName(name: string) {
  return name.replace(/[^\p{L}\p{N} '\-_.]/gu, "").replace(/\s+/g, " ").trim().slice(0, A().nameMax);
}

// ---------- Matchups ----------

/** One side's edge over the other: more damage dealt, less taken. */
export function matchup(me: DragonSnapshot, foe: DragonSnapshot) {
  const { beats, advantagePerLevel, advantageBite } = IDLE_CONFIG.spirits;
  const own = (beats as Record<string, string>)[me.element] === foe.element ? A().elementEdge : 0;
  // My spirit of the element that beats theirs (not my own element: that's the edge above).
  const spiritEl = (Object.keys(beats) as IdleElement[]).find((el) => el !== me.element && (beats as Record<string, string>)[el] === foe.element);
  const level = spiritEl ? me.spirits[spiritEl] ?? 0 : 0;
  const spiritDamage = level * advantagePerLevel;
  return { damage: 1 + own + spiritDamage, guard: Math.min(0.8, spiritDamage * advantageBite), spirit: level > 0 ? spiritEl ?? null : null, own: own > 0 };
}

// ---------- The battle ----------

export type BattleEvent = {
  t: number; // turn number (from 1); a combo's second strike is half a turn later
  turn: number; // the attacking dragon's own turn count (Breath charge)
  side: 0 | 1; // who attacked (0: attacker, 1: defender)
  kind: AttackKind;
  damage: number;
  crit: boolean;
  dodged: boolean;
  combo: boolean; // the second strike of a combo
  heal: number;
  hp: [number, number]; // both dragons' HP after this strike
};

export type BattleResult = { winner: 0 | 1; events: BattleEvent[]; turns: number; first: 0 | 1; hpShare: [number, number]; timeout: boolean };

/** mulberry32: small, fast, and the same on every device. */
export function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Which attack a dragon makes on its n-th turn: Claws charge the Breath, which fires every breathEvery-th turn. */
export function arenaAttack(d: Pick<DragonSnapshot, "tail" | "breath">, n: number): AttackKind {
  const { breathEvery, tailEvery } = A();
  if (d.breath > 0 && n % breathEvery === 0) return "breath";
  if (d.tail > 0 && n % tailEvery === 0) return "tail";
  return "claw";
}

/** Each side's damage per turn from attack speed: its speed over the pair's average (1 for equals). */
export function speedFactors(a: DragonSnapshot, b: DragonSnapshot): [number, number] {
  const sa = 1 / a.interval, sb = 1 / b.interval;
  const avg = (sa + sb) / 2;
  return [sa / avg, sb / avg];
}

/**
 * Fight two snapshots, turn by turn. The faster dragon goes first (a coin
 * flip when equal), then they alternate, one attack a turn: Claws, a Tail
 * Swipe every tailEvery-th turn, and the Breath ultimate every breathEvery-th
 * (never the opening blow). A combo strikes twice in one turn. Crits, combos
 * and dodges are rolled from the seed; attack speed makes turns hit harder.
 * After maxTurns each, the dragon with more of its HP left wins; the defender
 * wins exact ties. `startHp` starts either side hurt (a dungeon run carries HP
 * from room to room); left out, both start full.
 */
export function simulateBattle(attacker: DragonSnapshot, defender: DragonSnapshot, seed: number, startHp?: [number, number]): BattleResult {
  const rng = seededRandom(seed);
  const side = [attacker, defender] as const;
  const edge = [matchup(attacker, defender), matchup(defender, attacker)] as const;
  const speed = speedFactors(attacker, defender);
  const pace = fightPace(attacker, defender, speed, edge);
  const hp: [number, number] = startHp ? [Math.min(attacker.hp, startHp[0]), Math.min(defender.hp, startHp[1])] : [attacker.hp, defender.hp];
  const count = [0, 0];
  const events: BattleEvent[] = [];
  const coin = rng();
  const first: 0 | 1 = Math.abs(speed[0] - speed[1]) < 1e-9 ? (coin < 0.5 ? 0 : 1) : speed[0] > speed[1] ? 0 : 1;
  let winner: 0 | 1 | null = null;
  let turn = 0;

  const strike = (s: 0 | 1, kind: AttackKind, combo: boolean) => {
    const me = side[s];
    const o = (1 - s) as 0 | 1;
    const foe = side[o];
    const base = (kind === "breath" ? me.breath : kind === "tail" ? me.tail : me.claw) + me.assist;
    const dodged = rng() < foe.dodge;
    const crit = !dodged && rng() < me.critChance;
    const roll = 1 - A().damageSpread + 2 * A().damageSpread * rng();
    let damage = dodged ? 0 : base * roll * pace * speed[s] * (crit ? 1 + me.critBonus : 1) * edge[s].damage * (1 - foe.freeze) * (1 - edge[o].guard);
    damage = Math.min(damage, hp[o]);
    hp[o] -= damage;
    const heal = Math.min(me.hp - hp[s], damage * me.lifesteal);
    hp[s] += heal;
    events.push({ t: turn + (combo ? 0.5 : 0), turn: count[s], side: s, kind, damage, crit, dodged, combo, heal, hp: [hp[0], hp[1]] });
    if (hp[o] <= 0) winner = s;
  };

  const maxTurns = A().maxTurns * 2;
  while (winner === null && turn < maxTurns) {
    turn += 1;
    const s: 0 | 1 = turn % 2 === 1 ? first : ((1 - first) as 0 | 1);
    count[s] += 1;
    const kind = arenaAttack(side[s], count[s]);
    strike(s, kind, false);
    if (winner === null && rng() < side[s].combo) strike(s, kind, true);
  }
  const share: [number, number] = [hp[0] / attacker.hp, hp[1] / defender.hp];
  const timeout = winner === null;
  if (winner === null) winner = share[0] > share[1] ? 0 : 1;
  return { winner, events, turns: turn, first, hpShare: share, timeout };
}

/** Expected damage a dragon deals in one turn (before the fight's pace). */
function turnDamage(me: DragonSnapshot, foe: DragonSnapshot, speed: number, edge: ReturnType<typeof matchup>, foeEdge: ReturnType<typeof matchup>) {
  return rotationAverage(me) * speed * (1 + me.critChance * me.critBonus) * (1 + me.combo) * edge.damage * (1 - foe.freeze) * (1 - foeEdge.guard) * (1 - foe.dodge);
}

/** One damage scale for both dragons, so the fight takes about targetTurns turns each (who wins doesn't change). */
export function fightPace(a: DragonSnapshot, b: DragonSnapshot, speed = speedFactors(a, b), edge = [matchup(a, b), matchup(b, a)] as const) {
  const da = turnDamage(a, b, speed[0], edge[0], edge[1]);
  const db = turnDamage(b, a, speed[1], edge[1], edge[0]);
  const ta = da > 0 ? b.hp / da : Infinity; // turns a needs to beat b
  const tb = db > 0 ? a.hp / db : Infinity;
  const finite = [ta, tb].filter(Number.isFinite);
  if (finite.length === 0) return 1;
  // The quicker of the two kills sets the pace: the winner needs about targetTurns turns.
  return Math.max(1e-12, Math.min(...finite) / A().targetTurns);
}

/** Chance the attacker wins, from a few seeded fights (for showing the odds). */
export function winChance(attacker: DragonSnapshot, defender: DragonSnapshot, fights = 24) {
  let wins = 0;
  for (let i = 0; i < fights; i += 1) if (simulateBattle(attacker, defender, 7919 * (i + 1)).winner === 0) wins += 1;
  return wins / fights;
}

// ---------- Ranks, trophies, glory ----------

export type ArenaState = {
  name: string;
  trophies: number;
  best: number;
  glory: number;
  wins: number;
  losses: number;
  fights: number;
  refillAt: number; // when the last fight refill was counted (ms)
  season?: string; // the ladder week the server last reported, e.g. 2026-W50
  ladderClaimed?: string; // the last ladder week whose reward was claimed
  tournamentClaimed?: string; // the last tournament whose reward was claimed
  titles: string[]; // titles earned (newest last)
  title: string; // the one shown ("" for none)
};

export function createArena(now: number): ArenaState {
  return { name: "", trophies: A().startTrophies, best: A().startTrophies, glory: 0, wins: 0, losses: 0, fights: A().fights.max, refillAt: now, titles: [], title: "" };
}

export function arenaUnlocked(state: IdleState) {
  return state.tier >= A().unlockTier || (state.stats.evolves ?? 0) > 0 || (state.depth ?? 0) > 0;
}

/** The arena record with fights refilled up to now. */
export function arenaNow(state: IdleState, now: number): ArenaState {
  const a = state.arena ?? createArena(now);
  const { max, refillHours } = A().fights;
  const step = refillHours * 3600_000;
  if (a.fights >= max) return { ...a, refillAt: now };
  const gained = Math.max(0, Math.floor((now - a.refillAt) / step));
  if (gained <= 0) return a;
  const fights = Math.min(max, a.fights + gained);
  return { ...a, fights, refillAt: fights >= max ? now : a.refillAt + gained * step };
}

/** Milliseconds until the next fight refills (0 when full). */
export function nextFightIn(a: ArenaState, now: number) {
  if (a.fights >= A().fights.max) return 0;
  return Math.max(0, a.refillAt + A().fights.refillHours * 3600_000 - now);
}

export function rankOf(trophies: number) {
  const ranks = A().ranks;
  let i = 0;
  ranks.forEach((r, k) => {
    if (trophies >= r.trophies) i = k;
  });
  const next = ranks[i + 1] ?? null;
  return { index: i, ...ranks[i], next };
}

/** Elo: trophies won for a win, lost for a loss, against an opponent with `theirs`. */
export function trophyChange(mine: number, theirs: number) {
  const expected = 1 / (1 + Math.pow(10, (theirs - mine) / 400));
  const k = A().trophyK;
  return { win: Math.max(A().minGain, Math.round(k * (1 - expected))), loss: Math.max(A().minLoss, Math.round(k * expected)) };
}

/** Use one fight (null if none left). */
export function spendFight(state: IdleState, now: number): IdleState | null {
  const a = arenaNow(state, now);
  if (a.fights <= 0) return null;
  const full = a.fights >= A().fights.max;
  return { ...state, arena: { ...a, fights: a.fights - 1, refillAt: full ? now : a.refillAt } };
}

/** Record a finished fight. */
export function recordFight(state: IdleState, won: boolean, theirTrophies: number, now: number) {
  const a = arenaNow(state, now);
  const change = trophyChange(a.trophies, theirTrophies);
  const delta = won ? change.win : -Math.min(a.trophies, change.loss);
  const g = A().glory;
  const glory = won ? g.win + g.rankBonus * rankOf(a.trophies).index : g.loss;
  const trophies = a.trophies + delta;
  const arena: ArenaState = {
    ...a,
    trophies,
    best: Math.max(a.best, trophies),
    glory: a.glory + glory,
    wins: a.wins + (won ? 1 : 0),
    losses: a.losses + (won ? 0 : 1)
  };
  return { state: { ...state, arena }, delta, glory };
}

export type ArenaShopItem = keyof typeof IDLE_CONFIG.arena.shop;

/** Spend glory in the shop (the same state back if it can't be afforded). */
export function arenaBuy(state: IdleState, item: ArenaShopItem, now: number): IdleState {
  const a = arenaNow(state, now);
  const it = A().shop[item];
  if (!it || a.glory < it.cost) return state;
  const arena = { ...a, glory: a.glory - it.cost };
  if (item === "essence") return { ...state, arena, spiritEssence: (state.spiritEssence ?? 0) + it.amount };
  if (item === "ore") {
    if (!state.forge) return state;
    return { ...state, arena, forge: { ...state.forge, ore: state.forge.ore + it.amount } };
  }
  return { ...state, arena: { ...arena, fights: arena.fights + it.amount } };
}

export function setArenaName(state: IdleState, name: string, now: number): IdleState {
  return { ...state, arena: { ...arenaNow(state, now), name: cleanName(name) } };
}

/** A clean arena record from a save (null: start fresh when first opened). */
export function cleanArena(x: unknown, now: number): ArenaState | undefined {
  if (!x || typeof x !== "object") return undefined;
  const o = x as Record<string, unknown>;
  const int = (k: string, lo: number, fallback: number) => {
    const v = Number(o[k]);
    return Number.isFinite(v) ? Math.max(lo, Math.floor(v)) : fallback;
  };
  const start = A().startTrophies;
  const refill = Number(o.refillAt);
  return {
    name: cleanName(String(o.name ?? "")),
    trophies: int("trophies", 0, start),
    best: int("best", 0, start),
    glory: int("glory", 0, 0),
    wins: int("wins", 0, 0),
    losses: int("losses", 0, 0),
    fights: Math.min(int("fights", 0, A().fights.max), 99),
    refillAt: Number.isFinite(refill) && refill <= now ? refill : now,
    ...(typeof o.season === "string" ? { season: o.season.slice(0, 20) } : {}),
    ...(typeof o.ladderClaimed === "string" ? { ladderClaimed: o.ladderClaimed.slice(0, 20) } : {}),
    ...(typeof o.tournamentClaimed === "string" ? { tournamentClaimed: o.tournamentClaimed.slice(0, 20) } : {}),
    titles: Array.isArray(o.titles) ? (o.titles as unknown[]).filter((t): t is string => typeof t === "string").map((t) => t.slice(0, 40)).slice(-30) : [],
    title: typeof o.title === "string" ? o.title.slice(0, 40) : ""
  };
}

// ---------- The weekly ladder and the tournament ----------

/** The server's record after a sync or a fight: trophies are the server's. */
export function applyServerRecord(state: IdleState, rec: { trophies: number; wins?: number; losses?: number; season?: string }, now: number): IdleState {
  const a = arenaNow(state, now);
  const trophies = Math.max(0, Math.floor(rec.trophies));
  return {
    ...state,
    arena: {
      ...a,
      trophies,
      best: Math.max(a.best, trophies),
      ...(rec.wins !== undefined ? { wins: rec.wins } : {}),
      ...(rec.losses !== undefined ? { losses: rec.losses } : {}),
      ...(rec.season ? { season: rec.season } : {})
    }
  };
}

/** Give a title (from an event, say) and show it. */
export function grantTitle(state: IdleState, title: string, now: number): IdleState {
  return { ...state, arena: earnTitle(arenaNow(state, now), title) };
}

function earnTitle(a: ArenaState, title: string): ArenaState {
  const titles = [...a.titles.filter((t) => t !== title), title].slice(-30);
  return { ...a, titles, title };
}

/** What finishing a ladder week with these trophies pays. */
export function ladderReward(trophies: number) {
  const r = rankOf(trophies);
  return { rank: r.name, color: r.color, essence: r.essence, ore: r.ore };
}

/** "2026-W50" -> "Week 50". */
export function weekLabel(season: string) {
  const m = /W(\d+)$/.exec(season);
  return m ? `Week ${Number(m[1])}` : season;
}

/** Claim last week's ladder reward (once per week; the same state back if already claimed). */
export function claimLadder(state: IdleState, season: string, trophies: number, now: number): IdleState {
  const a = arenaNow(state, now);
  if (!season || a.ladderClaimed === season) return state;
  const r = ladderReward(trophies);
  const forge = state.forge ? { ...state.forge, ore: state.forge.ore + r.ore } : state.forge;
  return { ...state, spiritEssence: (state.spiritEssence ?? 0) + r.essence, forge, arena: earnTitle({ ...a, ladderClaimed: season }, `${r.rank} · ${weekLabel(season)}`) };
}

/** The tournament cycle at a time (display only; the server keeps the real schedule). */
export function tournamentCycle(now: number) {
  const t = A().tournament;
  const day = 86400_000;
  const k = Math.floor((now - t.epoch) / (14 * day));
  const startsAt = t.epoch + k * 14 * day;
  const bracketAt = startsAt + t.signupDays * day;
  const d = new Date(startsAt);
  const id = `T${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  return { id, startsAt, bracketAt, endsAt: startsAt + 14 * day, roundOpens: (round: number) => bracketAt + (round - 1) * t.roundGapDays * day, signupOpen: now < bracketAt };
}

/** What a tournament run pays: taking part, each round won, and winning the bracket. */
export function tournamentReward(roundsWon: number, champion: boolean) {
  const t = A().tournament;
  return {
    essence: t.reward.essence + roundsWon * t.perWin.essence + (champion ? t.championBonus.essence : 0),
    ore: t.reward.ore + roundsWon * t.perWin.ore + (champion ? t.championBonus.ore : 0)
  };
}

/** Claim a finished tournament's reward (once). Title for the champion and the finalist. */
export function claimTournament(state: IdleState, id: string, roundsWon: number, place: "champion" | "finalist" | null, now: number): IdleState {
  const a = arenaNow(state, now);
  if (a.tournamentClaimed === id) return state;
  const r = tournamentReward(roundsWon, place === "champion");
  const forge = state.forge ? { ...state.forge, ore: state.forge.ore + r.ore } : state.forge;
  let arena: ArenaState = { ...a, tournamentClaimed: id };
  if (place) arena = earnTitle(arena, `Tournament ${place === "champion" ? "Champion" : "Finalist"} · ${id.slice(1)}`);
  return { ...state, spiritEssence: (state.spiritEssence ?? 0) + r.essence, forge, arena };
}

/** Show one of the titles you've earned ("" for none). */
export function setTitle(state: IdleState, title: string, now: number): IdleState {
  const a = arenaNow(state, now);
  if (title && !a.titles.includes(title)) return state;
  return { ...state, arena: { ...a, title } };
}

/** The seed a tournament match is fought with (the same on every phone). */
export function matchSeed(matchId: number) {
  return Math.imul(matchId, 2654435761) >>> 0;
}

// ---------- Practice rivals (no server needed; no trophies or glory) ----------

const RIVAL_NAMES = ["Ashwing", "Brinefang", "Cragmaw", "Duskveil", "Emberly", "Frostbite", "Gloomtail", "Hollowroar", "Ironscale", "Jadeclaw", "Kestrel", "Lumen"];

/** Three practice dragons around your power: a bit weaker, about even, a bit stronger. */
export function practiceRivals(me: DragonSnapshot, seed: number) {
  const rng = seededRandom(seed);
  const elements = IDLE_CONFIG.egg.elements;
  return [0.8, 1, 1.2].map((scale, i) => {
    const element = elements[Math.floor(rng() * elements.length)];
    const f = scale * (0.95 + rng() * 0.1);
    const snap: DragonSnapshot = {
      ...me,
      name: RIVAL_NAMES[Math.floor(rng() * RIVAL_NAMES.length)],
      element,
      form: currentFormName({ element, tier: me.tier, evolvePath: me.evolvePath }),
      spirits: {},
      freeze: element === "water" ? Math.max(me.freeze, 0.1) : 0,
      hp: me.hp * f,
      claw: me.claw * f,
      tail: me.tail * f,
      breath: me.breath * f,
      assist: me.assist * f
    };
    snap.power = snapshotPower(snap);
    return { id: `practice-${seed}-${i}`, name: snap.name, snapshot: snap, trophies: 0, wins: 0, losses: 0, updatedAt: "" };
  });
}
