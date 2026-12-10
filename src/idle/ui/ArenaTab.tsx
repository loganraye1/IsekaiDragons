// The Arena tab: your rank and glory, opponents to fight, the glory shop, who
// attacked your dragon while you were away, and the leaderboard. Fights are
// decided by the seeded battle in idlePvp and replayed in the Arena scene.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { setReplay, useReplay } from "../arenaReplay";
import { cue } from "../feedback";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG } from "../idleConfig";
import { SIGNATURE } from "../idleElements";
import {
  applyServerRecord,
  arenaBuy,
  arenaNow,
  claimLadder,
  ladderReward,
  setTitle,
  weekLabel,
  arenaUnlocked,
  nextFightIn,
  practiceRivals,
  rankOf,
  recordFight,
  setArenaName,
  simulateBattle,
  snapshotOf,
  spendFight,
  trophyChange,
  winChance,
  type ArenaShopItem,
  type DragonSnapshot
} from "../idlePvp";
import { arenaOnline, defenseLog, findOpponents, leaderboard, myId, recordServerFight, uploadDragon, type ArenaBattleRecord, type ArenaPlayer, type ServerRecord } from "../pvpServer";
import TournamentPanel from "./TournamentPanel";
import type { IdleLoop } from "../useIdleLoop";
import GameIcon from "./GameIcon";

const c = uiTheme.colors;
type View_ = "fight" | "cup" | "defense" | "top";

/** When this ladder week ends: next Monday 00:00 UTC. */
function weekEndsAt(now: number) {
  const d = new Date(now);
  const day = (d.getUTCDay() + 6) % 7; // Monday 0
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day + 7);
}

function daysLeft(ms: number) {
  const h = Math.max(0, Math.floor(ms / 3600000));
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : timeLeft(ms);
}

function timeLeft(ms: number) {
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export default function ArenaTab({ idle }: { idle: IdleLoop }) {
  const state = idle.state;
  const online = arenaOnline();
  const [now, setNow] = useState(Date.now());
  const [view, setView] = useState<View_>("fight");
  const [opponents, setOpponents] = useState<ArenaPlayer[] | null>(null);
  const [defense, setDefense] = useState<ArenaBattleRecord[] | null>(null);
  const [top, setTop] = useState<ArenaPlayer[] | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [record, setRecord] = useState<ServerRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [practiceSeed, setPracticeSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const replay = useReplay();
  const fighting = !!replay && !replay.done;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => {
      clearInterval(t);
      setReplay(null); // leaving: the scene goes back to waiting next time
    };
  }, []);

  const unlocked = arenaUnlocked(state);
  const arena = arenaNow(state, now);
  const rank = rankOf(arena.trophies);
  const mine = useMemo(() => snapshotOf(state), [state]);
  const [name, setName] = useState(arena.name);
  // The latest game state for async work (idle itself is a new object every tick).
  const idleRef = useRef(idle);
  idleRef.current = idle;

  // Online: put your dragon up as a defender, then look for opponents.
  const refresh = useCallback(async () => {
    if (!online) return;
    const st = idleRef.current.state;
    const snap = snapshotOf(st);
    if (!snap) return;
    setBusy(true);
    setError(null);
    try {
      const rec = await uploadDragon(snap);
      setRecord(rec);
      idleRef.current.updateArena((s) => applyServerRecord(s, rec, Date.now()));
      setMe(await myId());
      setOpponents(await findOpponents(rec.trophies));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't reach the Arena");
    } finally {
      setBusy(false);
    }
  }, [online]);

  useEffect(() => {
    if (unlocked && online) void refresh();
  }, [unlocked, online, refresh]);

  useEffect(() => {
    if (!online || !unlocked) return;
    if (view === "defense") defenseLog().then(setDefense, (e) => setError(String(e?.message ?? e)));
    if (view === "top" && record) leaderboard(record.season).then(setTop, (e) => setError(String(e?.message ?? e)));
  }, [view, online, unlocked, record?.season]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!unlocked) {
    return (
      <View style={styles.box}>
        <GameIcon name="arena" size={34} />
        <Text style={styles.title}>The Arena</Text>
        <Text style={styles.muted}>Opens after your first Evolve. Then your dragon can fight other players' dragons for trophies and glory.</Text>
      </View>
    );
  }
  if (!mine) return null;

  const practice = !online;
  const list: ArenaPlayer[] = practice ? practiceRivals(mine, practiceSeed) : opponents ?? [];

  const fight = (opp: ArenaPlayer) => {
    if (fighting) return;
    const t = Date.now();
    const seed = Math.floor(Math.random() * 4294967296);
    const result = simulateBattle(mine, opp.snapshot, seed);
    const won = result.winner === 0;
    let outcome = "Practice fight";
    if (!practice) {
      let delta = 0;
      let glory = 0;
      const ok = idle.updateArena((s) => {
        const spent = spendFight(s, t);
        if (!spent) return null;
        const r = recordFight(spent, won, opp.trophies, t);
        delta = r.delta;
        glory = r.glory;
        return r.state;
      });
      if (!ok) {
        cue("strikeMiss");
        setError("No fights left: one comes back every " + IDLE_CONFIG.arena.fights.refillHours + " hours (or buy one with glory).");
        return;
      }
      outcome = `${delta >= 0 ? "+" : ""}${delta} trophies · +${glory} glory`;
      // The server moves both dragons' trophies (its numbers win) and tells the defender.
      void (async () => {
        try {
          const r = await recordServerFight(opp.id, mine, opp.snapshot, seed, won);
          idleRef.current.updateArena((s) => applyServerRecord(s, { trophies: r.trophies }, Date.now()));
        } catch (e) {
          setError(e instanceof Error ? e.message : "Couldn't record the fight");
        }
        void refresh();
      })();
    }
    setError(null);
    cue("buy");
    setReplay({ key: t, me: mine, foe: opp.snapshot, meSide: 0, result, outcome, done: false });
    if (practice) setPracticeSeed(Math.floor(Math.random() * 1e9));
  };

  const watch = (b: ArenaBattleRecord) => {
    if (fighting) return;
    const result = simulateBattle(b.attacker, b.defender, b.seed);
    setReplay({ key: Date.now(), me: b.defender, foe: b.attacker, meSide: 1, result, outcome: "Defense replay", done: false });
  };

  const saveName = () => {
    if (name.trim() === arena.name) return;
    idle.updateArena((s) => setArenaName(s, name, Date.now()));
    if (online) void refresh();
  };

  const wait = nextFightIn(arena, now);
  const lastWeek = record?.lastSeason && record.lastSeasonTrophies != null && arena.ladderClaimed !== record.lastSeason ? { season: record.lastSeason, trophies: record.lastSeasonTrophies } : null;
  const titleChoices = ["", ...arena.titles];
  const nextTitle = () => {
    const i = titleChoices.indexOf(arena.title);
    const t = titleChoices[(i + 1) % titleChoices.length];
    idle.updateArena((s) => setTitle(s, t, Date.now()));
    if (online) void refresh();
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      {/* Rank card */}
      <View style={[styles.card, { borderColor: rank.color }]}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rank, { color: rank.color }]}>{rank.name}</Text>
            <Text style={styles.muted}>
              {formatNumber(arena.trophies)} trophies{rank.next ? ` · ${rank.next.name} at ${formatNumber(rank.next.trophies)}` : ""} · best {formatNumber(arena.best)}
            </Text>
            <Text style={styles.muted}>
              {arena.wins} wins · {arena.losses} losses
            </Text>
          </View>
          <View style={styles.right}>
            <Text style={styles.glory}>{formatNumber(arena.glory)} glory</Text>
            <Text style={styles.fights}>
              {arena.fights}/{IDLE_CONFIG.arena.fights.max} fights
            </Text>
            {wait > 0 ? <Text style={styles.faint}>next in {timeLeft(wait)}</Text> : null}
          </View>
        </View>
        <View style={styles.nameRow}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            onBlur={saveName}
            onSubmitEditing={saveName}
            placeholder={mine.form}
            placeholderTextColor="rgba(255,255,255,0.35)"
            maxLength={IDLE_CONFIG.arena.nameMax}
            style={styles.input}
            accessibilityLabel="Dragon name"
          />
        </View>
        {arena.titles.length ? (
          <Pressable style={styles.nameRow} onPress={nextTitle} accessibilityRole="button" accessibilityLabel="Change your title">
            <Text style={styles.label}>Title</Text>
            <Text style={[styles.titleChip, !arena.title && styles.faint]}>{arena.title || "None"}</Text>
            <Text style={styles.faint}>tap to change</Text>
          </Pressable>
        ) : null}
        <Text style={styles.faint}>
          Power {formatNumber(mine.power)} · {mine.form} · {SIGNATURE[mine.element].name}
        </Text>
        {online && record ? (
          <Text style={styles.season}>
            Weekly ladder · {weekLabel(record.season)} · ends in {daysLeft(weekEndsAt(now) - now)}. Finish in a higher tier for a bigger reward; trophies above {IDLE_CONFIG.arena.startTrophies} are halved each Monday.
          </Text>
        ) : null}
      </View>

      {lastWeek ? (
        <View style={[styles.card, styles.claim]}>
          <Text style={styles.claimTitle}>
            {weekLabel(lastWeek.season)} is over: you finished in <Text style={{ color: ladderReward(lastWeek.trophies).color }}>{ladderReward(lastWeek.trophies).rank}</Text> ({formatNumber(lastWeek.trophies)} trophies)
          </Text>
          <Text style={styles.muted}>
            Reward: {ladderReward(lastWeek.trophies).essence} spirit essence · {ladderReward(lastWeek.trophies).ore} Ore · the title "{ladderReward(lastWeek.trophies).rank} · {weekLabel(lastWeek.season)}"
          </Text>
          <Pressable
            style={styles.claimBtn}
            onPress={() => {
              if (idle.updateArena((s) => claimLadder(s, lastWeek.season, lastWeek.trophies, Date.now()))) cue("collect");
            }}
            accessibilityRole="button"
          >
            <Text style={styles.claimText}>Claim</Text>
          </Pressable>
        </View>
      ) : null}

      {practice ? (
        <Text style={styles.notice}>Practice mode: the Arena server isn't connected yet, so these rivals are built from your own dragon. Practice fights are free and give no trophies or glory.</Text>
      ) : (
        <Text style={styles.faint}>Your dragon defends while you're away: other players fight its latest snapshot.</Text>
      )}

      {online ? (
        <View style={styles.segments}>
          {(["fight", "cup", "defense", "top"] as const).map((v) => (
            <Pressable key={v} style={[styles.segment, view === v && styles.segmentOn]} onPress={() => setView(v)} accessibilityRole="tab" accessibilityState={{ selected: view === v }}>
              <Text style={[styles.segmentText, view === v && styles.segmentTextOn]}>{v === "fight" ? "Fight" : v === "cup" ? "Tournament" : v === "defense" ? "Defense" : "Top 20"}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {error ? (
        <Pressable onPress={() => void refresh()}>
          <Text style={styles.error}>{error}{online ? " · tap to retry" : ""}</Text>
        </Pressable>
      ) : null}

      {view === "fight" ? (
        <>
          <View style={styles.row}>
            <Text style={[styles.section, { flex: 1 }]}>Opponents</Text>
            <Pressable onPress={() => (practice ? setPracticeSeed(Math.floor(Math.random() * 1e9)) : void refresh())} disabled={busy} style={styles.small} accessibilityRole="button">
              <Text style={styles.smallText}>New opponents</Text>
            </Pressable>
          </View>
          {busy && list.length === 0 ? <ActivityIndicator color={c.gold} /> : null}
          {!busy && !practice && list.length === 0 ? <Text style={styles.muted}>No other dragons yet. Ask a friend to play, or check back soon.</Text> : null}
          {list.map((p) => (
            <Opponent key={p.id} me={mine} mine={arena.trophies} p={p} practice={practice} disabled={fighting || (!practice && arena.fights <= 0)} onFight={() => fight(p)} />
          ))}

          <Text style={styles.section}>Glory shop</Text>
          <View style={styles.shop}>
            {(Object.keys(IDLE_CONFIG.arena.shop) as ArenaShopItem[]).map((k) => {
              const it = IDLE_CONFIG.arena.shop[k];
              const can = arena.glory >= it.cost && (k !== "ore" || !!state.forge);
              return (
                <Pressable
                  key={k}
                  style={[styles.shopItem, !can && styles.dim]}
                  disabled={!can}
                  onPress={() => {
                    if (idle.updateArena((s) => arenaBuy(s, k, Date.now()))) cue("buy");
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Buy ${it.amount} ${it.name} for ${it.cost} glory`}
                >
                  <GameIcon name={k === "essence" ? "essence" : k === "ore" ? "anvil" : "arena"} size={22} />
                  <Text style={styles.shopName}>
                    {it.amount} {it.name}
                  </Text>
                  <Text style={styles.shopCost}>{it.cost} glory</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.faint}>
            Win: +{IDLE_CONFIG.arena.glory.win} glory (+{IDLE_CONFIG.arena.glory.rankBonus} per rank above Bronze), loss: +{IDLE_CONFIG.arena.glory.loss}. Breath fires when your attacks have charged it, never on the opening blow; crits, combos, dodges, lifesteal, your signature effect and your spirits all count, and an element that beats theirs hits harder.
          </Text>
        </>
      ) : view === "cup" ? (
        <TournamentPanel idle={idle} mine={mine} me={me} fighting={fighting} />
      ) : view === "defense" ? (
        <>
          <Text style={styles.section}>Who attacked you</Text>
          {defense === null ? <ActivityIndicator color={c.gold} /> : defense.length === 0 ? <Text style={styles.muted}>Nobody yet.</Text> : null}
          {(defense ?? []).map((b) => (
            <View key={b.id} style={styles.card}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.oppName}>{b.attackerName}</Text>
                  <Text style={[styles.muted, { color: b.attackerWon ? "#ff8f9c" : "#7dffa8" }]}>
                    {b.attackerWon ? "beat your dragon" : "lost to your dragon"}
                    {b.defenderDelta ? ` · ${b.defenderDelta > 0 ? "+" : "−"}${Math.abs(b.defenderDelta)} trophies` : ""} · {ago(b.at)}
                  </Text>
                </View>
                <Pressable style={styles.small} onPress={() => watch(b)} disabled={fighting} accessibilityRole="button">
                  <Text style={styles.smallText}>Watch</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </>
      ) : (
        <>
          <Text style={styles.section}>Top 20 · {record ? weekLabel(record.season) : "this week"}</Text>
          {top === null ? <ActivityIndicator color={c.gold} /> : null}
          {(top ?? []).map((p, i) => (
            <View key={p.id} style={[styles.topRow, p.id === me && styles.topMe]}>
              <Text style={styles.topPlace}>{i + 1}</Text>
              <View style={[styles.dot, { backgroundColor: SIGNATURE[p.snapshot.element].color }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.oppName} numberOfLines={1}>
                  {p.name}
                </Text>
                <Text style={styles.faint} numberOfLines={1}>
                  {p.snapshot.title ? `${p.snapshot.title} · ` : ""}
                  {p.snapshot.form}
                </Text>
              </View>
              <Text style={[styles.topTrophies, { color: rankOf(p.trophies).color }]}>{formatNumber(p.trophies)}</Text>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

function Opponent({ me, mine, p, practice, disabled, onFight }: { me: DragonSnapshot; mine: number; p: ArenaPlayer; practice: boolean; disabled: boolean; onFight: () => void }) {
  const chance = useMemo(() => winChance(me, p.snapshot, 16), [me.power, p.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const ch = trophyChange(mine, p.trophies);
  const r = rankOf(p.trophies);
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: SIGNATURE[p.snapshot.element].color }]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.oppName} numberOfLines={1}>
            {p.name}
          </Text>
          <Text style={styles.muted} numberOfLines={1}>
            {p.snapshot.form} · power {formatNumber(p.snapshot.power)}
          </Text>
          {p.snapshot.title ? (
            <Text style={styles.titleSmall} numberOfLines={1}>
              {p.snapshot.title}
            </Text>
          ) : null}
          <Text style={styles.faint}>
            {practice ? "Practice rival" : `${r.name} · ${formatNumber(p.trophies)} trophies`} · {Math.round(chance * 100)}% to win
          </Text>
        </View>
        <Pressable style={[styles.fightBtn, disabled && styles.dim]} disabled={disabled} onPress={onFight} accessibilityRole="button" accessibilityLabel={`Fight ${p.name}`}>
          <Text style={styles.fightText}>Fight</Text>
          {practice ? null : (
            <Text style={styles.fightSub}>
              +{ch.win} / −{ch.loss}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 12, gap: 10, paddingBottom: 30 },
  box: { padding: 24, alignItems: "center", gap: 8 },
  title: { color: c.text, fontSize: 20, fontWeight: "900" },
  card: { padding: 12, borderRadius: 14, backgroundColor: c.panel, borderWidth: 1, borderColor: c.border, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  right: { alignItems: "flex-end" },
  rank: { fontSize: 22, fontWeight: "900" },
  glory: { color: "#ffd25e", fontSize: 16, fontWeight: "900" },
  fights: { color: c.text, fontSize: 13, fontWeight: "800" },
  muted: { color: "rgba(255,255,255,0.65)", fontSize: 12 },
  faint: { color: "rgba(255,255,255,0.45)", fontSize: 11 },
  notice: { color: "#9fdcff", fontSize: 12, paddingHorizontal: 2 },
  error: { color: "#ff8f9c", fontSize: 12, fontWeight: "700" },
  label: { color: "rgba(255,255,255,0.6)", fontSize: 12, fontWeight: "800" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: { flex: 1, color: c.text, fontSize: 14, fontWeight: "800", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: "rgba(0,0,0,0.35)", borderWidth: 1, borderColor: c.border },
  section: { color: c.text, fontSize: 15, fontWeight: "900", marginTop: 4 },
  segments: { flexDirection: "row", gap: 6 },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: c.border, alignItems: "center" },
  segmentOn: { backgroundColor: c.gold, borderColor: c.gold },
  segmentText: { color: c.text, fontSize: 13, fontWeight: "800" },
  segmentTextOn: { color: "#1a1030" },
  small: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: c.border },
  smallText: { color: c.text, fontSize: 12, fontWeight: "800" },
  dot: { width: 12, height: 12, borderRadius: 6 },
  oppName: { color: c.text, fontSize: 15, fontWeight: "900" },
  fightBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: "#d9473f", alignItems: "center", minWidth: 74 },
  fightText: { color: "#fff", fontSize: 15, fontWeight: "900" },
  fightSub: { color: "rgba(255,255,255,0.85)", fontSize: 10, fontWeight: "800" },
  dim: { opacity: 0.45 },
  shop: { flexDirection: "row", gap: 8 },
  shopItem: { flex: 1, padding: 10, borderRadius: 12, backgroundColor: c.panel, borderWidth: 1, borderColor: c.border, alignItems: "center", gap: 4 },
  shopName: { color: c.text, fontSize: 12, fontWeight: "800", textAlign: "center" },
  shopCost: { color: "#ffd25e", fontSize: 12, fontWeight: "900" },
  topRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: c.panel },
  topMe: { borderWidth: 1, borderColor: c.gold },
  topPlace: { color: c.text, fontSize: 14, fontWeight: "900", width: 22 },
  topTrophies: { fontSize: 14, fontWeight: "900" },
  season: { color: "#9fdcff", fontSize: 11 },
  titleChip: { color: "#ffd25e", fontSize: 13, fontWeight: "900", flexShrink: 1 },
  titleSmall: { color: "#ffd25e", fontSize: 11, fontWeight: "800" },
  claim: { borderColor: c.gold, backgroundColor: "rgba(255,210,94,0.08)" },
  claimTitle: { color: c.text, fontSize: 14, fontWeight: "900" },
  claimBtn: { alignSelf: "flex-start", paddingHorizontal: 18, paddingVertical: 8, borderRadius: 10, backgroundColor: c.gold },
  claimText: { color: "#1a1030", fontWeight: "900" }
});
