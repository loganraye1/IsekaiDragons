// The Arena scene: your dragon on the left, the opponent on the right. When a
// fight is picked in the Arena tab, it replays here strike by strike (the
// result is already decided by the seeded battle; this only shows it).

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import DragonImage from "../../components/DragonImage";
import { sceneImages } from "../../constants/assets";
import { finishReplay, useReplay, type ArenaReplay } from "../arenaReplay";
import { cue } from "../feedback";
import { formatNumber } from "../formatNumber";
import { SIGNATURE } from "../idleElements";
import { arenaNow, rankOf, snapshotOf, type BattleEvent, type DragonSnapshot } from "../idlePvp";
import { dragonElement, dragonLook, tierArt } from "../idleVisuals";
import type { IdleLoop } from "../useIdleLoop";
import { SceneFrame } from "./SceneParts";

const SPEED = 1.6; // replay runs this much faster than the fight's own clock

export default function ArenaScene({ idle, width, height, onBattle }: { idle: IdleLoop; width: number; height: number; onBattle: () => void }) {
  const state = idle.state;
  const replay = useReplay();
  const mine = snapshotOf(state);
  const arena = arenaNow(state, Date.now());
  const rank = rankOf(arena.trophies);
  return (
    <SceneFrame width={width} height={height} background={sceneImages.boss} shade={0.5} title="The Arena" subtitle={`${rank.name} · ${formatNumber(arena.trophies)} trophies`} state={state} onBattle={onBattle}>
      {replay ? <Fight key={replay.key} replay={replay} width={width} height={height} /> : mine ? <Waiting me={mine} width={width} height={height} /> : null}
    </SceneFrame>
  );
}

function Waiting({ me, width, height }: { me: DragonSnapshot; width: number; height: number }) {
  const size = Math.min(width * 0.38, height * 0.5);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Fighter snap={me} size={size} left={width * 0.04} bottom={height * 0.12} faceRight />
      <View style={[styles.mystery, { right: width * 0.1, bottom: height * 0.2, width: size * 0.8, height: size * 0.8, borderRadius: size }]}>
        <Text style={styles.mysteryText}>?</Text>
      </View>
      <Text style={[styles.hint, { bottom: 10 }]}>Pick an opponent below</Text>
    </View>
  );
}

function Fighter({ snap, size, left, right, bottom, faceRight }: { snap: DragonSnapshot; size: number; left?: number; right?: number; bottom: number; faceRight?: boolean }) {
  const look = dragonLook(snap);
  return (
    <View style={{ position: "absolute", left, right, bottom, width: size, height: size }}>
      <DragonImage element={dragonElement(snap.element)} stage={tierArt(snap.tier).stage} dragonClass={look.dragonClass} path={look.path} size={size} style={faceRight ? styles.faceRight : undefined} />
    </View>
  );
}

type Floater = { id: number; side: 0 | 1; text: string; color: string; big: boolean };

function Fight({ replay, width, height }: { replay: ArenaReplay; width: number; height: number }) {
  const { result, me, foe, meSide } = replay;
  const events = result.events;
  const end = events.length ? events[events.length - 1].t : 0;
  const [shown, setShown] = useState(0); // events shown so far
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const lunge = useRef([new Animated.Value(0), new Animated.Value(0)]).current; // by screen side: 0 left (me), 1 right (foe)
  const flash = useRef(new Animated.Value(0)).current;
  const [flashColor, setFlashColor] = useState("#ff9a3c");
  const start = useRef(Date.now());
  const idRef = useRef(0);

  // Screen side of a battle side.
  const screen = (s: 0 | 1): 0 | 1 => (s === meSide ? 0 : 1);

  useEffect(() => {
    if (replay.done) {
      setShown(events.length);
      return;
    }
    start.current = Date.now();
    let i = 0;
    const tick = setInterval(() => {
      const t = ((Date.now() - start.current) / 1000) * SPEED;
      const fresh: BattleEvent[] = [];
      while (i < events.length && events[i].t <= t) fresh.push(events[i++]);
      if (fresh.length) {
        setShown(i);
        const last = fresh[fresh.length - 1];
        const who = screen(last.side);
        lunge[who].setValue(0);
        Animated.sequence([
          Animated.timing(lunge[who], { toValue: 1, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(lunge[who], { toValue: 0, duration: 180, useNativeDriver: true })
        ]).start();
        if (fresh.some((e) => e.kind === "breath" && !e.dodged)) {
          const b = fresh.find((e) => e.kind === "breath")!;
          setFlashColor(SIGNATURE[(b.side === meSide ? me : foe).element].color);
          flash.setValue(0);
          Animated.sequence([
            Animated.timing(flash, { toValue: 1, duration: 80, useNativeDriver: true }),
            Animated.timing(flash, { toValue: 0, duration: 420, useNativeDriver: true })
          ]).start();
          cue("breath");
        } else if (fresh.some((e) => e.crit)) cue("tail");
        else cue("claw");
        setFloaters((fs) => [
          ...fs.slice(-6),
          ...fresh.map((e) => ({
            id: (idRef.current += 1),
            side: (1 - screen(e.side)) as 0 | 1, // numbers float over the one hit
            text: e.dodged ? "Dodge" : `${e.kind === "breath" ? "Breath " : ""}${formatNumber(e.damage)}${e.crit ? "!" : ""}`,
            color: e.dodged ? "#9fdcff" : e.kind === "breath" ? "#ffb347" : e.crit ? "#ffe066" : "#ffffff",
            big: e.crit || e.kind === "breath"
          }))
        ]);
      }
      if (i >= events.length && t >= end + 0.4) {
        clearInterval(tick);
        cue(result.winner === meSide ? "stageClear" : "defeat");
        finishReplay(replay.key);
      }
    }, 50);
    return () => clearInterval(tick);
    // One run per replay (keyed by the parent).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const last = shown > 0 ? events[shown - 1] : null;
  const hpMe = last ? last.hp[meSide] : me.hp;
  const hpFoe = last ? last.hp[(1 - meSide) as 0 | 1] : foe.hp;
  const size = Math.min(width * 0.36, height * 0.46);
  const won = result.winner === meSide;

  return (
    <View style={StyleSheet.absoluteFill}>
      <HpBar snap={me} hp={hpMe} left={10} top={height * 0.3} width={width * 0.42} />
      <HpBar snap={foe} hp={hpFoe} right={10} top={height * 0.3} width={width * 0.42} alignRight />
      <Animated.View style={{ position: "absolute", left: 0, bottom: 0, width, height, transform: [{ translateX: lunge[0].interpolate({ inputRange: [0, 1], outputRange: [0, width * 0.06] }) }] }} pointerEvents="none">
        <Fighter snap={me} size={size} left={width * 0.04} bottom={height * 0.1} faceRight />
      </Animated.View>
      <Animated.View style={{ position: "absolute", left: 0, bottom: 0, width, height, transform: [{ translateX: lunge[1].interpolate({ inputRange: [0, 1], outputRange: [0, -width * 0.06] }) }] }} pointerEvents="none">
        <Fighter snap={foe} size={size} right={width * 0.04} bottom={height * 0.1} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: flashColor, opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] }) }]} />
      {floaters.map((f) => (
        <FloatText key={f.id} f={f} x={f.side === 0 ? width * 0.18 : width * 0.62} y={height * 0.5} />
      ))}
      {replay.done ? (
        <View style={styles.result} pointerEvents="none">
          <Text style={[styles.resultTitle, { color: won ? "#7dffa8" : "#ff8f9c" }]}>{won ? "Victory!" : "Defeat"}</Text>
          <Text style={styles.resultText}>{replay.outcome}</Text>
          {result.timeout ? <Text style={styles.resultSub}>Time! More HP left wins</Text> : null}
        </View>
      ) : (
        <Pressable style={styles.skip} onPress={() => finishReplay(replay.key)} accessibilityRole="button" accessibilityLabel="Skip fight">
          <Text style={styles.skipText}>Skip ▸</Text>
        </Pressable>
      )}
    </View>
  );
}

function HpBar({ snap, hp, left, right, top, width, alignRight }: { snap: DragonSnapshot; hp: number; left?: number; right?: number; top: number; width: number; alignRight?: boolean }) {
  const ratio = Math.max(0, Math.min(1, hp / snap.hp));
  return (
    <View style={{ position: "absolute", left, right, top, width, alignItems: alignRight ? "flex-end" : "flex-start" }} pointerEvents="none">
      <Text style={styles.name} numberOfLines={1}>
        {snap.name}
      </Text>
      <Text style={[styles.form, { color: SIGNATURE[snap.element].color }]} numberOfLines={1}>
        {snap.form}
      </Text>
      <View style={[styles.track, { width }]}>
        <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: ratio > 0.5 ? "#6fe39a" : ratio > 0.25 ? "#ffd25e" : "#ff6b7d", alignSelf: alignRight ? "flex-end" : "flex-start" }]} />
      </View>
    </View>
  );
}

function FloatText({ f, x, y }: { f: Floater; x: number; y: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [a]);
  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.float,
        { left: x + ((f.id * 37) % 40) - 20, top: y, color: f.color, fontSize: f.big ? 20 : 15 },
        { opacity: a.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -50] }) }] }
      ]}
    >
      {f.text}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  faceRight: { transform: [{ scaleX: -1 }] },
  mystery: { position: "absolute", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.45)", borderWidth: 2, borderColor: "rgba(255,255,255,0.25)", borderStyle: "dashed" },
  mysteryText: { color: "rgba(255,255,255,0.6)", fontSize: 54, fontWeight: "900" },
  hint: { position: "absolute", alignSelf: "center", color: "rgba(255,255,255,0.7)", fontSize: 12, fontWeight: "700" },
  name: { color: "#fff", fontSize: 14, fontWeight: "900", textShadowColor: "#000", textShadowRadius: 4 },
  form: { fontSize: 11, fontWeight: "800", marginBottom: 3 },
  track: { height: 9, borderRadius: 5, backgroundColor: "rgba(0,0,0,0.6)", overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" },
  fill: { height: "100%" },
  float: { position: "absolute", fontWeight: "900", textShadowColor: "#000", textShadowRadius: 4 },
  result: { position: "absolute", alignSelf: "center", top: "40%", alignItems: "center", paddingVertical: 10, paddingHorizontal: 22, borderRadius: 16, backgroundColor: "rgba(10,6,24,0.85)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" },
  resultTitle: { fontSize: 26, fontWeight: "900" },
  resultText: { color: "#fff", fontSize: 13, fontWeight: "800", marginTop: 2 },
  resultSub: { color: "rgba(255,255,255,0.6)", fontSize: 11, marginTop: 2 },
  skip: { position: "absolute", right: 10, bottom: 10, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.55)" },
  skipText: { color: "#fff", fontSize: 13, fontWeight: "800" }
});
