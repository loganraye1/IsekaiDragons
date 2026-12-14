// Progress events for analytics: what changed between two saves of the game
// state (an evolve, a Rebirth, a chapter, a guardian, the destiny). Pure, so
// it's tested without PostHog; IdleScreen sends what it returns.
import type { IdleState } from "./idleState";

export type Milestone = { event: string; props: Record<string, string | number | boolean | null> };

type Slice = Pick<IdleState, "tier" | "depth" | "story" | "stats">;

export function milestones(prev: Slice, next: Slice): Milestone[] {
  // A save loading or a cloud save replacing this one jumps many steps at once: not progress.
  if (next.stats.evolves - prev.stats.evolves > 1 || next.stats.rebirths - prev.stats.rebirths > 1 || (next.story?.seen.length ?? 0) - (prev.story?.seen.length ?? 0) > 2) return [];
  const out: Milestone[] = [];
  const minutes = Math.round((next.stats.fightSeconds ?? 0) / 60);
  const at = { tier: next.tier, depth: next.depth, minutes_played: minutes };
  if (next.stats.evolves > prev.stats.evolves) out.push({ event: "evolved", props: { ...at, first: next.stats.evolves === 1 } });
  if (next.stats.rebirths > prev.stats.rebirths) out.push({ event: "rebirth", props: at });
  const seen = prev.story?.seen ?? [];
  for (const id of next.story?.seen ?? []) if (!seen.includes(id)) out.push({ event: "chapter_seen", props: { ...at, chapter: id } });
  const destiny = next.story?.destiny ?? null;
  if (destiny && destiny !== (prev.story?.destiny ?? null)) out.push({ event: "destiny_chosen", props: { ...at, destiny } });
  const had = prev.stats.guardiansBeaten ?? [];
  for (const g of next.stats.guardiansBeaten ?? []) if (!had.includes(g)) out.push({ event: "guardian_beaten", props: { ...at, landmark: g } });
  return out;
}
