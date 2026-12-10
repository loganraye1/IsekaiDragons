// The Arena's server calls (Supabase tables arena_dragons and arena_battles;
// see supabase/arena.sql). The connection itself is in supabaseClient.ts.

import { IDLE_CONFIG } from "./idleConfig";
import { readSnapshot, type DragonSnapshot } from "./idlePvp";
import { rest, serverConfigured, signedIn } from "./supabaseClient";

export function arenaOnline() {
  return serverConfigured();
}

export type ArenaPlayer = { id: string; name: string; snapshot: DragonSnapshot; trophies: number; wins: number; losses: number; updatedAt: string };

type PlayerRow = { id: string; name: string; snapshot: unknown; trophies: number; wins: number; losses: number; updated_at: string };

function player(r: PlayerRow): ArenaPlayer | null {
  const snapshot = readSnapshot(r.snapshot);
  if (!snapshot) return null;
  return { id: r.id, name: snapshot.name, snapshot, trophies: Math.max(0, Math.floor(Number(r.trophies) || 0)), wins: r.wins ?? 0, losses: r.losses ?? 0, updatedAt: r.updated_at };
}

export async function myId() {
  return (await signedIn()).userId;
}

/** Upload (or update) this player's defending dragon and record. */
export async function uploadDragon(snapshot: DragonSnapshot, trophies: number, wins: number, losses: number) {
  const id = await myId();
  await rest("arena_dragons?on_conflict=id", {
    method: "POST",
    prefer: "resolution=merge-duplicates,return=minimal",
    body: { id, name: snapshot.name, snapshot, power: snapshot.power, trophies, wins, losses, updated_at: new Date().toISOString() }
  });
}

const COLS = "id,name,snapshot,trophies,wins,losses,updated_at";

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

/** The top of the leaderboard. */
export async function leaderboard(limit = 20): Promise<ArenaPlayer[]> {
  const rows = await rest<PlayerRow[]>(`arena_dragons?select=${COLS}&order=trophies.desc&limit=${limit}`);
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
};

/** Log a fight so the defender can see (and replay) it. */
export async function logBattle(defenderId: string, attacker: DragonSnapshot, defender: DragonSnapshot, seed: number, attackerWon: boolean) {
  await rest("arena_battles", {
    method: "POST",
    prefer: "return=minimal",
    body: { defender: defenderId, attacker_name: attacker.name, attacker_won: attackerWon, seed, attacker_snapshot: attacker, defender_snapshot: defender }
  });
}

/** Recent fights where someone attacked this player's dragon. */
export async function defenseLog(limit = 10): Promise<ArenaBattleRecord[]> {
  const id = await myId();
  type Row = { id: number; attacker_name: string; attacker_won: boolean; seed: number; attacker_snapshot: unknown; defender_snapshot: unknown; created_at: string };
  const rows = await rest<Row[]>(`arena_battles?select=id,attacker_name,attacker_won,seed,attacker_snapshot,defender_snapshot,created_at&defender=eq.${id}&order=created_at.desc&limit=${limit}`);
  const out: ArenaBattleRecord[] = [];
  for (const r of rows) {
    const attacker = readSnapshot(r.attacker_snapshot), defender = readSnapshot(r.defender_snapshot);
    if (!attacker || !defender) continue;
    out.push({ id: r.id, attackerName: attacker.name, attackerWon: !!r.attacker_won, seed: Number(r.seed) || 0, attacker, defender, at: r.created_at });
  }
  return out;
}
