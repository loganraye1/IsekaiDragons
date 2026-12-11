// Daily gift: one claim per calendar day (the device's local date), walking a
// 7-day calendar that then starts over. Missing days pauses it: the next claim
// is simply the next day of the calendar. Pure rules; the card is ui/DailyCard.

import { IDLE_CONFIG } from "./idleConfig";
import { idleGoldRate } from "./idleBounties";
import type { IdleState } from "./idleState";
import { dailiesOpen } from "./idleUnlocks";
import { earnStones } from "./idleShopState";

export type DailyState = { claimed: number; lastDay: string | null };
export type DailyGift = (typeof IDLE_CONFIG.daily.calendar)[number];

/** Local calendar day of a time, as YYYY-MM-DD. */
export function dayKey(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Index in the calendar (0-6) of the next gift. */
export function dailyIndex(state: IdleState) {
  return (state.daily?.claimed ?? 0) % IDLE_CONFIG.daily.calendar.length;
}

/** Can today's gift be claimed? (Once a day, while fighting.) */
export function dailyReady(state: IdleState, today: string) {
  return state.phase === "fight" && dailiesOpen(state) && state.daily?.lastDay !== today;
}

/** Abilities that can be recharged right now (unlocked, cooling down, not running). */
function cooling(state: IdleState) {
  const now = state.stats.fightSeconds;
  return Object.values(state.abilities ?? {}).filter((a) => a && a.readyAt > now && a.activeUntil <= now).length;
}

/** What a gift gives the player now: gold, abilities recharged and starscale. */
export function dailyReward(state: IdleState, gift: DailyGift = IDLE_CONFIG.daily.calendar[dailyIndex(state)]) {
  // A recharge with nothing to recharge pays its stand-in gold instead.
  const recharge = !!gift.recharge && cooling(state) > 0;
  const seconds = gift.goldSeconds + (gift.recharge && !recharge ? IDLE_CONFIG.daily.rechargeGoldSeconds : 0);
  return { gold: idleGoldRate(state) * seconds, recharge, starscale: gift.starscale, ore: gift.ore };
}

/** Claim today's gift. */
export function claimDaily(state: IdleState, today: string): IdleState {
  if (!dailyReady(state, today)) return state;
  const r = dailyReward(state);
  const cal = IDLE_CONFIG.daily.calendar;
  const stones = dailyIndex(state) === cal.length - 1 ? IDLE_CONFIG.shop.earn.dailyWeekEnd : IDLE_CONFIG.shop.earn.daily;
  const now = state.stats.fightSeconds;
  const abilities = r.recharge
    ? Object.fromEntries(Object.entries(state.abilities ?? {}).map(([id, a]) => [id, a && a.activeUntil <= now ? { ...a, readyAt: Math.min(a.readyAt, now) } : a]))
    : state.abilities;
  return earnStones({
    ...state,
    gold: state.gold + r.gold,
    goldEarnedThisRun: state.goldEarnedThisRun + r.gold,
    starscale: state.starscale + r.starscale,
    abilities,
    forge: { ...state.forge, ore: (state.forge?.ore ?? 0) + r.ore },
    // Gift gold isn't fight gold: keep it out of a gold bounty's progress.
    bounties: (state.bounties ?? []).map((s) => (s.kind === "gold" ? { ...s, base: s.base + r.gold } : s)),
    daily: { claimed: (state.daily?.claimed ?? 0) + 1, lastDay: today },
    stats: {
      ...state.stats,
      goldEarned: state.stats.goldEarned + r.gold,
      starscaleEarned: state.stats.starscaleEarned + r.starscale,
      dailiesClaimed: (state.stats.dailiesClaimed ?? 0) + 1,
      oreEarned: (state.stats.oreEarned ?? 0) + r.ore
    }
  }, stones);
}
