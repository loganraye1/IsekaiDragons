// The seasonal event (opened from the banner on the Dragon tab): this month's
// themed realm. Fight the next stage's enemy (the fight replays in the scene
// above), spend the event currency in its shop, wear event auras, and see
// the deepest climbers. Rules in idleEvents.

import { useEffect, useMemo, useRef, useState } from "react";
import { arenaInBuild } from "../idleUnlocks";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { setReplay, useReplay } from "../arenaReplay";
import { cue } from "../feedback";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG } from "../idleConfig";
import { SIGNATURE } from "../idleElements";
import {
  EVENT_THEMES,
  auraColor,
  auraName,
  buyEventItem,
  cantBuy,
  currentEvent,
  enterEvent,
  eventsUnlocked,
  isBossStage,
  recordEventFight,
  setAura,
  shopItems,
  stageEnemy,
  stageReward,
  type EventReport,
  type ThemeId
} from "../idleEvents";
import { simulateBattle, snapshotOf, winChance } from "../idlePvp";
import { arenaOnline, eventLeaderboard, eventSubmit, myId, type EventScore } from "../pvpServer";
import type { IdleLoop } from "../useIdleLoop";
import GameIcon from "./GameIcon";

const c = uiTheme.colors;

function timeLeft(ms: number) {
  const h = Math.max(0, Math.floor(ms / 3600000));
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h ${Math.max(0, Math.floor((ms % 3600000) / 60000))}m`;
}

/** The dragon as it fights in the event: the active loadout. */
export function eventFighter(state: IdleLoop["state"]) {
  return snapshotOf({ ...state, forge: state.forge ? { ...state.forge, arenaLoadout: state.forge.active ?? 0 } : state.forge });
}

export default function EventTab({ idle }: { idle: IdleLoop }) {
  const state = idle.state;
  const [now, setNow] = useState(Date.now());
  const [report, setReport] = useState<EventReport | null>(null);
  const [top, setTop] = useState<EventScore[] | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const replay = useReplay();
  const fighting = !!replay && !replay.done;
  const cur = currentEvent(now);
  const theme = cur.theme;
  const ev = state.event && state.event.id === cur.id ? state.event : null;
  const online = arenaOnline();
  const idleRef = useRef(idle);
  idleRef.current = idle;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => {
      clearInterval(t);
      setReplay(null);
    };
  }, []);

  // Enter this month's event (a new month turns last month's leftovers into Shards).
  useEffect(() => {
    if (!eventsUnlocked(idleRef.current.state)) return;
    const r = enterEvent(idleRef.current.state, Date.now());
    if (r.report) setReport(r.report);
    idleRef.current.updateArena(() => r.state);
  }, [cur.id]);

  const loadTop = () => {
    if (!online) return;
    eventLeaderboard(cur.id).then(setTop, () => setTop([]));
    myId().then(setMe, () => undefined);
  };
  useEffect(loadTop, [cur.id, online]); // eslint-disable-line react-hooks/exhaustive-deps

  const mine = useMemo(() => eventFighter(state), [state]);
  const foe = useMemo(() => (ev ? stageEnemy(ev, theme, ev.stage) : null), [ev?.stage, ev?.baseline, theme.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const chance = useMemo(() => (mine && foe ? winChance(mine, foe, 16) : 0), [mine?.power, foe]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!eventsUnlocked(state)) {
    return (
      <View style={styles.box}>
        <Text style={[styles.title, { color: theme.color }]}>{theme.name}</Text>
        <Text style={styles.muted}>Seasonal events open after your first Evolve.</Text>
      </View>
    );
  }
  if (!ev || !mine || !foe) return null;

  const fight = () => {
    if (fighting) return;
    const t = Date.now();
    const result = simulateBattle(mine, foe, Math.floor(Math.random() * 4294967296));
    const won = result.winner === 0;
    let reward = 0;
    const stage = ev.stage;
    idle.updateArena((s) => {
      const r = recordEventFight(s, won);
      if (!r) return null;
      reward = r.reward;
      return r.state;
    });
    cue("buy");
    setNote(null);
    setReplay({ key: t, me: mine, foe, meSide: 0, result, outcome: won ? `Stage ${stage} cleared · +${reward} ${theme.currency}` : `Stage ${stage}: try again`, done: false });
    if (won && online) {
      void eventSubmit(cur.id, mine.name, mine.element, stage)
        .then(loadTop)
        .catch(() => undefined);
    }
  };

  const loadoutNo = (state.forge?.active ?? 0) + 1;
  const cosm = state.cosmetics ?? { auras: [], aura: "" };

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={[styles.card, { borderColor: theme.color }]}>
        <Text style={[styles.title, { color: theme.color }]}>{theme.name}</Text>
        <Text style={styles.muted}>{theme.tagline}</Text>
        <View style={styles.row}>
          <Text style={[styles.currency, { color: theme.color }]}>
            {formatNumber(ev.currency)} {theme.currency}
          </Text>
          <Text style={styles.faint}>ends in {timeLeft(cur.endsAt - now)}</Text>
        </View>
        <Text style={styles.faint}>
          Best stage {ev.best} · {ev.wins} wins · {ev.losses} losses. Leftover {theme.currency} turn into Shards when the month ends.
        </Text>
      </View>

      {report ? (
        <Pressable style={[styles.card, styles.report]} onPress={() => setReport(null)}>
          <Text style={styles.reportTitle}>{report.name} is over</Text>
          <Text style={styles.muted}>
            You reached stage {report.best}. Your {formatNumber(report.currency)} leftover currency became {formatNumber(report.shards)} Shards. Tap to dismiss.
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.card}>
        <View style={styles.row}>
          <View style={[styles.dot, { backgroundColor: SIGNATURE[foe.element].color }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.foeName}>
              Stage {ev.stage} · {foe.name}
              {isBossStage(ev.stage) ? <Text style={[styles.boss, { color: theme.color }]}> BOSS</Text> : null}
            </Text>
            <Text style={styles.muted}>
              {foe.form} · power {formatNumber(foe.power)} · {Math.round(chance * 100)}% to win
            </Text>
            <Text style={styles.faint}>
              Reward {stageReward(ev.stage)} {theme.currency}. You fight with Loadout {loadoutNo} (power {formatNumber(mine.power)}); switch it in Gear.
            </Text>
          </View>
          <Pressable style={[styles.fightBtn, { backgroundColor: theme.color }, fighting && styles.dim]} disabled={fighting} onPress={fight} accessibilityRole="button" accessibilityLabel={`Fight stage ${ev.stage}`}>
            <Text style={styles.fightText}>Fight</Text>
          </Pressable>
        </View>
        <Text style={styles.faint}>
          No energy needed: lose and try again. Enemies grow {Math.round((IDLE_CONFIG.events.stageGrowth - 1) * 100)}% stronger each stage, with a boss every {IDLE_CONFIG.events.bossEvery}th. They were set from your dragon when you first came in this month, so every bit you grow takes you deeper.
        </Text>
      </View>

      <Text style={styles.section}>Event shop</Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {shopItems(theme).map((it) => {
        const why = cantBuy(state, it.id, now);
        const owned = (ev.bought[it.id] ?? 0) >= it.limit;
        return (
          <View key={it.id} style={[styles.shopRow, it.exclusive && { borderColor: theme.color }]}>
            <GameIcon name={it.id === "title" || it.id === "aura" ? "arena" : it.id === "piece" || it.id === "ore" ? "anvil" : it.id === "essence" ? "essence" : "coin"} size={22} />
            <View style={{ flex: 1 }}>
              <Text style={styles.shopName}>
                {it.name}
                {it.exclusive ? <Text style={[styles.exclusive, { color: theme.color }]}> · this event only</Text> : null}
              </Text>
              <Text style={styles.faint}>
                {it.limit > 1
                  ? `${ev.bought[it.id] ?? 0}/${it.limit} bought`
                  : it.id === "piece"
                    ? "top rolls; arrives at the Forge to Equip or Keep"
                    : it.id === "aura"
                      ? arenaInBuild() ? "a glow around your dragon, in fights and the Arena" : "a glow around your dragon in fights"
                      : "shown on your Arena card and the leaderboards"}
              </Text>
            </View>
            <Pressable
              style={[styles.buy, !!why && styles.dim]}
              disabled={!!why}
              onPress={() => {
                if (idle.updateArena((s) => buyEventItem(s, it.id, Date.now()))) {
                  cue("buy");
                  if (it.id === "piece") setNote(`${theme.piece.name} is waiting at the Forge (Gear tab).`);
                }
              }}
              accessibilityRole="button"
            >
              <Text style={styles.buyText}>{owned ? (it.limit === 1 ? "Owned" : "Sold out") : `${it.cost}`}</Text>
            </Pressable>
          </View>
        );
      })}

      {cosm.auras.length ? (
        <View style={styles.card}>
          <Text style={styles.section}>Auras</Text>
          <View style={styles.auraRow}>
            {["", ...cosm.auras].map((a) => (
              <Pressable key={a || "none"} onPress={() => idle.updateArena((s) => setAura(s, a))} style={[styles.auraChip, cosm.aura === a && { borderColor: auraColor(a) ?? c.gold }]} accessibilityRole="button">
                <View style={[styles.auraDot, { backgroundColor: auraColor(a) ?? "transparent" }]} />
                <Text style={styles.auraText}>{a ? auraName(a) : "None"}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {online ? (
        <>
          <Text style={styles.section}>Deepest climbers</Text>
          {top === null ? <Text style={styles.faint}>Loading…</Text> : top.length === 0 ? <Text style={styles.faint}>Nobody yet: clear a stage to be first.</Text> : null}
          {(top ?? []).map((p, i) => (
            <View key={p.userId} style={[styles.topRow, p.userId === me && styles.topMe]}>
              <Text style={styles.topPlace}>{i + 1}</Text>
              <View style={[styles.dot, { backgroundColor: SIGNATURE[(p.element in SIGNATURE ? p.element : "fire") as keyof typeof SIGNATURE].color }]} />
              <Text style={[styles.foeName, { flex: 1 }]} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={[styles.topStage, { color: theme.color }]}>Stage {p.stage}</Text>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 12, gap: 10, paddingBottom: 30 },
  box: { padding: 24, alignItems: "center", gap: 8 },
  card: { padding: 12, borderRadius: 14, backgroundColor: c.panel, borderWidth: 1, borderColor: c.border, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontSize: 20, fontWeight: "900" },
  currency: { flex: 1, fontSize: 18, fontWeight: "900" },
  muted: { color: "rgba(255,255,255,0.65)", fontSize: 12 },
  faint: { color: "rgba(255,255,255,0.45)", fontSize: 11 },
  note: { color: "#7dffa8", fontSize: 12 },
  section: { color: c.text, fontSize: 15, fontWeight: "900", marginTop: 4 },
  report: { borderColor: c.gold, backgroundColor: "rgba(255,210,94,0.08)" },
  reportTitle: { color: c.text, fontSize: 14, fontWeight: "900" },
  dot: { width: 12, height: 12, borderRadius: 6 },
  foeName: { color: c.text, fontSize: 15, fontWeight: "900" },
  boss: { fontSize: 12, fontWeight: "900" },
  fightBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  fightText: { color: "#1a1030", fontSize: 15, fontWeight: "900" },
  dim: { opacity: 0.45 },
  shopRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, backgroundColor: c.panel, borderWidth: 1, borderColor: c.border },
  shopName: { color: c.text, fontSize: 13, fontWeight: "800" },
  exclusive: { fontSize: 11, fontWeight: "800" },
  buy: { minWidth: 64, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: c.gold, alignItems: "center" },
  buyText: { color: "#1a1030", fontSize: 12, fontWeight: "900" },
  auraRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  auraChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1.5, borderColor: c.border },
  auraDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: "rgba(255,255,255,0.4)" },
  auraText: { color: c.text, fontSize: 12, fontWeight: "800" },
  topRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: c.panel },
  topMe: { borderWidth: 1, borderColor: c.gold },
  topPlace: { color: c.text, fontSize: 14, fontWeight: "900", width: 22 },
  topStage: { fontSize: 13, fontWeight: "900" }
});
