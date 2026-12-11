// Bounties: a few short goals at a time ("Defeat 150 enemies"). Progress is
// read from lifetime counters (state.stats) against the value when the bounty
// was rolled, so it carries through Evolve and Rebirth. Claiming pays a gold
// burst scaled to the current idle gold rate; the slot refills after a wait.
// Rolls are seeded from state.bountySeed, so they're repeatable. Pure rules;
// the words live in ui/BountyList.

import { IDLE_CONFIG } from "./idleConfig";
import { dailiesOpen } from "./idleUnlocks";
import { earnStones } from "./idleShopState";
import { abilityUnlocked, hoardLevel, killReward, killTime, type IdleState } from "./idleState";

export type BountyKind = keyof typeof IDLE_CONFIG.bounties.kinds;
export type BountySlot = { kind: BountyKind; target: number; base: number } | { kind: null; readyAt: number };

const KINDS = Object.keys(IDLE_CONFIG.bounties.kinds) as BountyKind[];

/** The lifetime counter a bounty kind reads. */
function counter(state: IdleState, kind: BountyKind) {
  const s = state.stats;
  switch (kind) {
    case "kills":
      return s.kills;
    case "stages":
      return s.stagesCleared;
    case "gold":
      return s.goldEarned;
    case "abilities":
      return s.abilityUses ?? 0;
    case "levels":
      return s.levelsBought ?? 0;
    case "elites":
      return s.elitesBeaten ?? 0;
  }
}

/** Idle gold per second at the current stage (no abilities): what targets and rewards scale with. */
export function idleGoldRate(state: IdleState) {
  const t = killTime(state);
  return Number.isFinite(t) && t > 0 ? killReward(state) / t : 0;
}

function available(state: IdleState, kind: BountyKind) {
  if (kind === "abilities") return IDLE_CONFIG.abilities.order.some((id) => abilityUnlocked(state, id));
  return true;
}

// Small integer hash -> [0, 1), so a seed always rolls the same bounty.
function rand(seed: number) {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function roll(state: IdleState, held: BountyKind[]): BountySlot {
  const pool = KINDS.filter((k) => available(state, k) && !held.includes(k));
  const choices = pool.length > 0 ? pool : KINDS.filter((k) => available(state, k));
  const kind = choices[Math.floor(rand(state.bountySeed ?? 0) * choices.length)];
  const def = IDLE_CONFIG.bounties.kinds[kind];
  const target = kind === "gold" ? Math.max(1, Math.ceil(idleGoldRate(state) * def.target)) : def.target;
  return { kind, target, base: counter(state, kind) };
}

/** Fill empty slots and slots whose wait is over. Returns the same object when nothing changed. */
export function refreshBounties(state: IdleState): IdleState {
  if (state.phase !== "fight") return state;
  const now = state.stats.fightSeconds;
  const slots = [...(state.bounties ?? [])];
  let seed = state.bountySeed ?? 0;
  let changed = false;
  for (let i = 0; i < IDLE_CONFIG.bounties.slots; i += 1) {
    const slot = slots[i];
    if (slot && (slot.kind !== null || slot.readyAt > now)) continue;
    const held = slots.flatMap((s) => (s && s.kind ? [s.kind] : []));
    slots[i] = roll({ ...state, bountySeed: seed }, held);
    seed += 1;
    changed = true;
  }
  return changed ? { ...state, bounties: slots, bountySeed: seed } : state;
}

/** Progress toward a bounty, 0..target. */
export function bountyProgress(state: IdleState, slot: BountySlot) {
  if (slot.kind === null) return 0;
  return Math.max(0, Math.min(slot.target, counter(state, slot.kind) - slot.base));
}

export function bountyDone(state: IdleState, slot: BountySlot | undefined) {
  return !!slot && slot.kind !== null && bountyProgress(state, slot) >= slot.target;
}

/** Number of bounties ready to claim. */
export function claimableBounties(state: IdleState) {
  return dailiesOpen(state) ? (state.bounties ?? []).filter((s) => bountyDone(state, s)).length : 0;
}

/** Gold a bounty pays if claimed now. */
export function bountyReward(state: IdleState, slot: BountySlot) {
  if (slot.kind === null) return 0;
  const hunter = 1 + hoardLevel(state, "bountyHunter") * IDLE_CONFIG.hoard.list.bountyHunter.effect;
  return idleGoldRate(state) * IDLE_CONFIG.bounties.kinds[slot.kind].rewardSeconds * hunter;
}

/** Seconds of fight time until a waiting slot refills (0 when not waiting). */
export function bountyWait(state: IdleState, slot: BountySlot) {
  return slot.kind === null ? Math.max(0, slot.readyAt - state.stats.fightSeconds) : 0;
}

/** Claim bounty `index`: pay its gold (it counts toward the Evolve target) and start the refill wait. */
export function claimBounty(state: IdleState, index: number): IdleState {
  const slot = state.bounties?.[index];
  if (!slot || !dailiesOpen(state) || !bountyDone(state, slot)) return state;
  const reward = bountyReward(state, slot);
  // The reward isn't fight gold: keep it out of a gold bounty's progress.
  const bounties: BountySlot[] = state.bounties.map((s, i) =>
    i === index ? { kind: null, readyAt: state.stats.fightSeconds + IDLE_CONFIG.bounties.refreshSeconds } : s.kind === "gold" ? { ...s, base: s.base + reward } : s
  );
  return earnStones({
    ...state,
    gold: state.gold + reward,
    goldEarnedThisRun: state.goldEarnedThisRun + reward,
    bounties,
    forge: { ...state.forge, ore: (state.forge?.ore ?? 0) + IDLE_CONFIG.gear.ore.bounty },
    stats: {
      ...state.stats,
      goldEarned: state.stats.goldEarned + reward,
      bountiesClaimed: (state.stats.bountiesClaimed ?? 0) + 1,
      oreEarned: (state.stats.oreEarned ?? 0) + IDLE_CONFIG.gear.ore.bounty
    }
  }, IDLE_CONFIG.shop.earn.bounty);
}
