// The biweekly tournament (Arena > Tournament): sign up during the first week
// with your dragon as it is then; on day 7 the server sorts everyone by power
// into brackets of 8 (4 or 2 for the last few). Rounds open every 2 days. Each
// match is a seeded fight between the locked-in dragons, so every phone sees
// the same result: you play your own match, and matches you're not in are
// settled automatically by whoever in the bracket looks first.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { setReplay } from "../arenaReplay";
import { cue } from "../feedback";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG } from "../idleConfig";
import { SIGNATURE } from "../idleElements";
import { arenaNow, claimTournament, matchSeed, simulateBattle, tournamentReward, type DragonSnapshot } from "../idlePvp";
import { tournamentJoin, tournamentReport, tournamentView, type TournamentMatch, type TournamentView } from "../pvpServer";
import type { IdleLoop } from "../useIdleLoop";

const c = uiTheme.colors;
const DAY = 86400_000;

function inTime(ms: number) {
  const h = Math.max(0, Math.floor(ms / 3600000));
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h >= 1 ? `${h}h ${Math.floor((ms % 3600000) / 60000)}m` : `${Math.max(1, Math.ceil(ms / 60000))}m`;
}

function roundName(round: number, rounds: number) {
  const left = rounds - round;
  return left === 0 ? "Final" : left === 1 ? "Semifinal" : left === 2 ? "Quarterfinal" : `Round ${round}`;
}

/** Who wins a match (seeded: the same on every phone). */
function decide(m: TournamentMatch, snaps: Map<string, DragonSnapshot>) {
  const a = m.a ? snaps.get(m.a) : undefined;
  const b = m.b ? snaps.get(m.b) : undefined;
  if (!a || !b || !m.a || !m.b) return null;
  const result = simulateBattle(a, b, matchSeed(m.id));
  return { a, b, result, winner: result.winner === 0 ? m.a : m.b };
}

export default function TournamentPanel({ idle, mine, me, fighting }: { idle: IdleLoop; mine: DragonSnapshot; me: string | null; fighting: boolean }) {
  const [view, setView] = useState<TournamentView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [skew, setSkew] = useState(0); // server clock minus this phone's
  const [now, setNow] = useState(Date.now());
  const settling = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const v = await tournamentView();
      setSkew(v.serverNow - Date.now());
      setView(v);
      return v;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't reach the tournament");
      return null;
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const snaps = useMemo(() => new Map((view?.entries ?? []).map((e) => [e.userId, e.snapshot])), [view]);
  const names = useMemo(() => new Map((view?.entries ?? []).map((e) => [e.userId, e.name])), [view]);
  const t = now + skew;
  const rounds = view ? Math.max(0, ...view.matches.map((m) => m.round)) : 0;
  const opens = (round: number) => (view ? view.bracketAt + (round - 1) * IDLE_CONFIG.arena.tournament.roundGapDays * DAY : 0);

  // Settle the bracket's open matches I'm not in (the result is fixed by the seed).
  useEffect(() => {
    if (!view || !me || settling.current) return;
    const due = view.matches.filter((m) => !m.winner && m.a && m.b && m.a !== me && m.b !== me && opens(m.round) <= t);
    if (!due.length) return;
    settling.current = true;
    void (async () => {
      try {
        for (const m of due) {
          const d = decide(m, snaps);
          if (d) await tournamentReport(m.id, d.winner);
        }
        await load();
      } catch {
        // someone else may be settling it; try again next visit
      } finally {
        settling.current = false;
      }
    })();
  }, [view, me]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!view) {
    return error ? (
      <Pressable onPress={() => void load()}>
        <Text style={styles.error}>{error} · tap to retry</Text>
      </Pressable>
    ) : (
      <ActivityIndicator color={c.gold} />
    );
  }

  const cfg = IDLE_CONFIG.arena.tournament;
  const signupOpen = t < view.bracketAt;
  const nextStart = view.startsAt + 14 * DAY;
  const arena = arenaNow(idle.state, now);
  const myMatches = view.matches.filter((m) => m.a === me || m.b === me);
  const roundsWon = myMatches.filter((m) => m.winner === me).length;
  const lost = myMatches.some((m) => m.winner && m.winner !== me);
  const champion = rounds > 0 && myMatches.some((m) => m.round === rounds && m.winner === me);
  const finalist = rounds > 1 && myMatches.some((m) => m.round === rounds && m.winner && m.winner !== me);
  const oddOneOut = view.seeded && view.joined && view.myBracket === null;
  const runOver = oddOneOut || lost || champion;
  const claimed = arena.tournamentClaimed === view.id;
  const reward = tournamentReward(roundsWon, champion);

  const join = async () => {
    setBusy(true);
    try {
      await tournamentJoin(mine);
      cue("buy");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't sign up");
    } finally {
      setBusy(false);
    }
  };

  const play = (m: TournamentMatch, report: boolean) => {
    if (fighting || !me) return;
    const d = decide(m, snaps);
    if (!d) return;
    const mineSide: 0 | 1 = m.b === me ? 1 : 0;
    const label = `Tournament · ${roundName(m.round, rounds)}`;
    setReplay({ key: Date.now(), me: mineSide === 0 ? d.a : d.b, foe: mineSide === 0 ? d.b : d.a, meSide: mineSide, result: d.result, outcome: label, done: false });
    if (report && !m.winner) {
      cue("buy");
      void tournamentReport(m.id, d.winner)
        .then(() => load())
        .catch((e) => setError(e instanceof Error ? e.message : "Couldn't report the match"));
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, styles.head]}>
        <Text style={styles.title}>Dragon Cup · {view.id.slice(1)}</Text>
        {signupOpen ? (
          <Text style={styles.muted}>
            Sign-ups close in {inTime(view.bracketAt - t)} · {view.entries.length} signed up. Then dragons are sorted by power into brackets of 8, and a round opens every {cfg.roundGapDays} days.
          </Text>
        ) : (
          <Text style={styles.muted}>
            Brackets started {inTime(t - view.bracketAt)} ago · {view.entries.length} dragons · next cup starts in {inTime(nextStart - t)}.
          </Text>
        )}
        <Text style={styles.faint}>
          Rewards: {cfg.reward.essence} essence + {cfg.reward.ore} Ore for taking part, +{cfg.perWin.essence} essence + {cfg.perWin.ore} Ore per round won, and the champion gets +{cfg.championBonus.essence} essence + {cfg.championBonus.ore} Ore and a title (the finalist gets a title too).
        </Text>
        {signupOpen ? (
          <Pressable style={[styles.primary, busy && styles.dim]} disabled={busy} onPress={() => void join()} accessibilityRole="button">
            {busy ? <ActivityIndicator size="small" color="#1a1030" /> : <Text style={styles.primaryText}>{view.joined ? "Update my dragon" : "Sign up"}</Text>}
          </Pressable>
        ) : null}
        {signupOpen && view.joined ? <Text style={styles.ok}>You're in. Your dragon is locked in as it was when you signed up; tap Update to lock in a stronger one.</Text> : null}
      </View>

      {error ? (
        <Pressable onPress={() => void load()}>
          <Text style={styles.error}>{error} · tap to retry</Text>
        </Pressable>
      ) : null}

      {!signupOpen && !view.joined ? <Text style={styles.muted}>You didn't sign up for this cup. Sign-ups for the next one open in {inTime(nextStart - t)}.</Text> : null}
      {oddOneOut ? <Text style={styles.muted}>Not enough dragons were left to fill your bracket this time, so you sit this cup out with the taking-part reward.</Text> : null}

      {runOver && !claimed ? (
        <View style={[styles.card, styles.claim]}>
          <Text style={styles.claimTitle}>{champion ? "Champion!" : finalist ? "Finalist!" : oddOneOut ? "Thanks for taking part" : `Out in the ${roundName(roundsWon + 1, rounds)}`}</Text>
          <Text style={styles.muted}>
            {reward.essence} spirit essence · {reward.ore} Ore{champion ? " · the Champion title" : finalist ? " · the Finalist title" : ""}
          </Text>
          <Pressable
            style={styles.primary}
            onPress={() => {
              if (idle.updateArena((s) => claimTournament(s, view.id, roundsWon, champion ? "champion" : finalist ? "finalist" : null, Date.now()))) cue("collect");
            }}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>Claim</Text>
          </Pressable>
        </View>
      ) : null}

      {view.myBracket !== null
        ? Array.from({ length: rounds }, (_, i) => i + 1).map((round) => {
            const open = opens(round) <= t;
            return (
              <View key={round} style={styles.round}>
                <Text style={styles.section}>
                  {roundName(round, rounds)} {open ? "" : `· opens in ${inTime(opens(round) - t)}`}
                </Text>
                {view.matches
                  .filter((m) => m.round === round)
                  .map((m) => {
                    const mineMatch = m.a === me || m.b === me;
                    const ready = open && !!m.a && !!m.b;
                    return (
                      <View key={m.id} style={[styles.match, mineMatch && styles.mine]}>
                        <View style={{ flex: 1, gap: 2 }}>
                          {[m.a, m.b].map((p, k) => (
                            <View key={k} style={styles.player}>
                              <View style={[styles.dot, { backgroundColor: p && snaps.get(p) ? SIGNATURE[snaps.get(p)!.element].color : "rgba(255,255,255,0.2)" }]} />
                              <Text style={[styles.name, m.winner && m.winner === p && styles.winner, m.winner && p && m.winner !== p && styles.loser]} numberOfLines={1}>
                                {p ? `${names.get(p) ?? "Dragon"}${p === me ? " (you)" : ""}` : "To be decided"}
                              </Text>
                              {p && snaps.get(p) ? <Text style={styles.faint}>{formatNumber(snaps.get(p)!.power)}</Text> : null}
                            </View>
                          ))}
                        </View>
                        {ready && mineMatch && !m.winner ? (
                          <Pressable style={[styles.fight, fighting && styles.dim]} disabled={fighting} onPress={() => play(m, true)} accessibilityRole="button">
                            <Text style={styles.fightText}>Fight</Text>
                          </Pressable>
                        ) : m.winner ? (
                          <Pressable style={styles.small} disabled={fighting} onPress={() => play(m, false)} accessibilityRole="button">
                            <Text style={styles.smallText}>Watch</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  })}
              </View>
            );
          })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  card: { padding: 12, borderRadius: 14, backgroundColor: c.panel, borderWidth: 1, borderColor: c.border, gap: 6 },
  head: { borderColor: "#ffd25e" },
  title: { color: "#ffd25e", fontSize: 17, fontWeight: "900" },
  muted: { color: "rgba(255,255,255,0.65)", fontSize: 12 },
  faint: { color: "rgba(255,255,255,0.45)", fontSize: 11 },
  ok: { color: "#7dffa8", fontSize: 12 },
  error: { color: "#ff8f9c", fontSize: 12, fontWeight: "700" },
  section: { color: c.text, fontSize: 14, fontWeight: "900" },
  round: { gap: 6 },
  match: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, backgroundColor: c.panel, borderWidth: 1, borderColor: c.border },
  mine: { borderColor: c.gold },
  player: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { color: c.text, fontSize: 13, fontWeight: "800", flexShrink: 1 },
  winner: { color: "#7dffa8" },
  loser: { color: "rgba(255,255,255,0.4)", textDecorationLine: "line-through" },
  primary: { alignSelf: "flex-start", paddingHorizontal: 18, paddingVertical: 9, borderRadius: 10, backgroundColor: c.gold, minWidth: 90, alignItems: "center" },
  primaryText: { color: "#1a1030", fontWeight: "900" },
  fight: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: "#d9473f" },
  fightText: { color: "#fff", fontWeight: "900" },
  small: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: c.border },
  smallText: { color: c.text, fontSize: 12, fontWeight: "800" },
  dim: { opacity: 0.45 },
  claim: { borderColor: c.gold, backgroundColor: "rgba(255,210,94,0.08)" },
  claimTitle: { color: c.text, fontSize: 15, fontWeight: "900" }
});
