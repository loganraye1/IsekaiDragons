// The Arena's server calls (Supabase; see supabase/arena.sql and
// arena-seasons.sql). Trophies live on the server and only change through its
// functions (arena_sync, arena_record_fight); the weekly ladder and the
// biweekly tournament are kept there too. The connection is in supabaseClient.ts.

import { IDLE_CONFIG } from "./idleConfig";
import { readSnapshot, type DragonSnapshot } from "./idlePvp";
import { rest, serverConfigured, signedIn } from "./supabaseClient";

export function arenaOnline() {
  return serverConfigured();
}

export type ArenaPlayer = { id: string; name: string; snapshot: DragonSnapshot; trophies: number; wins: number; losses: number; updatedAt: string };

type PlayerRow = { id: string; name: string; snapshot: unknown; trophies: number; wins: number; losses: number; updated_at: string; season?: string };

function player(r: PlayerRow): ArenaPlayer | null {
  const snapshot = readSnapshot(r.snapshot);
  if (!snapshot) return null;
  return { id: r.id, name: snapshot.name, snapshot, trophies: Math.max(0, Math.floor(Number(r.trophies) || 0)), wins: r.wins ?? 0, losses: r.losses ?? 0, updatedAt: r.updated_at };
}

export async function myId() {
  return (await signedIn()).userId;
}

export type ServerRecord = { trophies: number; wins: number; losses: number; season: string; lastSeason: string | null; lastSeasonTrophies: number | null };

/** Put up (or refresh) this player's defending dragon; the server's record back (this week's). */
export async function uploadDragon(snapshot: DragonSnapshot): Promise<ServerRecord> {
  await myId();
  const r = await rest<{ trophies: number; wins: number; losses: number; season: string; last_season: string | null; last_season_trophies: number | null }>("rpc/arena_sync", {
    method: "POST",
    body: { p_name: snapshot.name, p_snapshot: snapshot, p_power: snapshot.power }
  });
  return { trophies: r.trophies, wins: r.wins, losses: r.losses, season: r.season, lastSeason: r.last_season, lastSeasonTrophies: r.last_season_trophies };
}

const COLS = "id,name,snapshot,trophies,wins,losses,updated_at,season";

/** Up to `count` opponents near these trophies (widening if few are close), never yourself. */
export async function findOpponents(trophies: number, count = 3): Promise<ArenaPlayer[]> {
  const id = await myId();
  const r = IDLE_CONFIG.arena.matchRange;
  const near = await rest<PlayerRow[]>(`arena_dragons?select=${COLS}&id=neq.${id}&trophies=gte.${Math.max(0, trophies - r)}&trophies=lte.${trophies + r}&order=updated_at.desc&limit=30`);
  let pool = near.map(player).filter((p): p is ArenaPlayer => !!p);
  if (pool.length < count) {
    const wide = await rest<PlayerRow[]>(`arena_dragons?select=${COLS}&id=neq.${id}&order=updated_at.desc&limit=60`);
    const seen = new Set(pool.map((p) => p.id));
    const more = wide.map(player).filter((p): p is ArenaPlayer => !!p && !seen.has(p.id));
    more.sort((a, b) => Math.abs(a.trophies - trophies) - Math.abs(b.trophies - trophies));
    pool = [...pool, ...more];
  }
  // A random few of the closest, so the list changes between visits.
  const closest = pool.slice(0, Math.max(count * 3, count));
  for (let i = closest.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [closest[i], closest[j]] = [closest[j], closest[i]];
  }
  return closest.slice(0, count).sort((a, b) => b.trophies - a.trophies);
}

/** The top of this week's ladder (players who have fought or synced this week). */
export async function leaderboard(season: string, limit = 20): Promise<ArenaPlayer[]> {
  const rows = await rest<PlayerRow[]>(`arena_dragons?select=${COLS}&season=eq.${encodeURIComponent(season)}&order=trophies.desc&limit=${limit}`);
  return rows.map(player).filter((p): p is ArenaPlayer => !!p);
}

export type ArenaBattleRecord = {
  id: number;
  attackerName: string;
  attackerWon: boolean;
  seed: number;
  attacker: DragonSnapshot;
  defender: DragonSnapshot;
  at: string;
  defenderDelta: number; // what the fight did to your trophies
};

/** Record a fight on the server: it moves both dragons' trophies and logs it for the defender. */
export async function recordServerFight(defenderId: string, attacker: DragonSnapshot, defender: DragonSnapshot, seed: number, attackerWon: boolean) {
  return rest<{ trophies: number; delta: number; defender_delta: number }>("rpc/arena_record_fight", {
    method: "POST",
    body: { p_defender: defenderId, p_won: attackerWon, p_seed: seed, p_attacker_snapshot: attacker, p_defender_snapshot: defender }
  });
}

/** Recent fights where someone attacked this player's dragon. */
export async function defenseLog(limit = 10): Promise<ArenaBattleRecord[]> {
  const id = await myId();
  type Row = { id: number; attacker_name: string; attacker_won: boolean; seed: number; attacker_snapshot: unknown; defender_snapshot: unknown; created_at: string; defender_delta?: number };
  const rows = await rest<Row[]>(`arena_battles?select=id,attacker_name,attacker_won,seed,attacker_snapshot,defender_snapshot,created_at,defender_delta&defender=eq.${id}&order=created_at.desc&limit=${limit}`);
  const out: ArenaBattleRecord[] = [];
  for (const r of rows) {
    const attacker = readSnapshot(r.attacker_snapshot), defender = readSnapshot(r.defender_snapshot);
    if (!attacker || !defender) continue;
    out.push({ id: r.id, attackerName: attacker.name, attackerWon: !!r.attacker_won, seed: Number(r.seed) || 0, attacker, defender, at: r.created_at, defenderDelta: Number(r.defender_delta) || 0 });
  }
  return out;
}

// ---------- The biweekly tournament ----------

export type TournamentEntry = { userId: string; name: string; snapshot: DragonSnapshot; power: number };
export type TournamentMatch = { id: number; bracket: number; round: number; slot: number; a: string | null; b: string | null; winner: string | null };
export type TournamentView = {
  id: string;
  startsAt: number;
  bracketAt: number;
  serverNow: number;
  entries: TournamentEntry[]; // everyone signed up
  joined: boolean;
  seeded: boolean;
  myBracket: number | null; // null: not in a bracket (not signed up, or the odd one out)
  matches: TournamentMatch[]; // my bracket's matches
};

type Cur = { id: string; starts_at: string; bracket_at: string; now: string };

/** The current tournament as this player sees it (makes the brackets if sign-ups just closed). */
export async function tournamentView(): Promise<TournamentView> {
  const me = await myId();
  let cur = await rest<Cur>("rpc/tournament_current", { method: "POST", body: {} });
  const bracketAt = Date.parse(cur.bracket_at);
  if (Date.parse(cur.now) >= bracketAt) cur = await rest<Cur>("rpc/tournament_seed", { method: "POST", body: {} });
  const id = encodeURIComponent(cur.id);
  type E = { user_id: string; name: string; snapshot: unknown; power: number };
  const rows = await rest<E[]>(`tournament_entries?select=user_id,name,snapshot,power&tournament=eq.${id}&order=power.desc&limit=512`);
  const entries: TournamentEntry[] = [];
  for (const r of rows) {
    const snapshot = readSnapshot(r.snapshot);
    if (snapshot) entries.push({ userId: r.user_id, name: snapshot.name, snapshot, power: Number(r.power) || 0 });
  }
  const t = await rest<{ seeded_at: string | null }[]>(`tournaments?select=seeded_at&id=eq.${id}`);
  const seeded = !!t[0]?.seeded_at;
  let myBracket: number | null = null;
  let matches: TournamentMatch[] = [];
  if (seeded) {
    type M = { id: number; bracket: number; round: number; slot: number; a: string | null; b: string | null; winner: string | null };
    const mine = await rest<M[]>(`tournament_matches?select=bracket&tournament=eq.${id}&round=eq.1&or=(a.eq.${me},b.eq.${me})&limit=1`);
    if (mine.length) {
      myBracket = mine[0].bracket;
      matches = await rest<M[]>(`tournament_matches?select=id,bracket,round,slot,a,b,winner&tournament=eq.${id}&bracket=eq.${myBracket}&order=round.asc,slot.asc`);
    }
  }
  return {
    id: cur.id,
    startsAt: Date.parse(cur.starts_at),
    bracketAt,
    serverNow: Date.parse(cur.now),
    entries,
    joined: entries.some((e) => e.userId === me),
    seeded,
    myBracket,
    matches
  };
}

/** Sign up (or update the dragon you've locked in) while sign-ups are open. */
export async function tournamentJoin(snapshot: DragonSnapshot) {
  await myId();
  await rest("rpc/tournament_join", { method: "POST", body: { p_name: snapshot.name, p_snapshot: snapshot, p_power: snapshot.power } });
}

/** Report a match's winner (the fight is seeded, so every phone gets the same one). */
export async function tournamentReport(matchId: number, winner: string) {
  await rest("rpc/tournament_report", { method: "POST", prefer: "return=minimal", body: { p_match: matchId, p_winner: winner } });
}

// ---------- Seasonal event leaderboard (supabase/events.sql) ----------

export type EventScore = { userId: string; name: string; element: string; stage: number };

/** Report your deepest stage in this month's event (the server keeps the best). */
export async function eventSubmit(eventId: string, name: string, element: string, stage: number) {
  await myId();
  await rest("rpc/event_submit", { method: "POST", prefer: "return=minimal", body: { p_event: eventId, p_name: name, p_element: element, p_stage: stage } });
}

/** The deepest climbers in an event. */
export async function eventLeaderboard(eventId: string, limit = 20): Promise<EventScore[]> {
  type Row = { user_id: string; name: string; element: string; stage: number };
  const rows = await rest<Row[]>(`event_scores?select=user_id,name,element,stage&event=eq.${encodeURIComponent(eventId)}&order=stage.desc,updated_at.asc&limit=${limit}`);
  return rows.map((r) => ({ userId: r.user_id, name: r.name, element: r.element, stage: Number(r.stage) || 0 }));
}
