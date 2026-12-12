// The Arena scene: your dragon on the left, the opponent on the right. When a
// fight is picked in the Arena tab, it replays here strike by strike (the
// result is already decided by the seeded battle; this only shows it).

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { auraColor } from "../idleEvents";
import DragonImage from "../../components/DragonImage";
import { sceneImages } from "../../constants/assets";
import { finishReplay, useReplay, type ArenaReplay } from "../arenaReplay";
import { cue } from "../feedback";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG } from "../idleConfig";
import { SIGNATURE } from "../idleElements";
import { arenaNow, rankOf, snapshotOf, type BattleEvent, type DragonSnapshot } from "../idlePvp";
import { dragonElement, dragonLook, tierArt } from "../idleVisuals";
import type { IdleLoop } from "../useIdleLoop";
import { SceneFrame } from "./SceneParts";

const TURN_MS = 1150; // one turn on screen (a combo's second strike comes halfway)
const ATTACK_NAME = { claw: "Claw", tail: "Tail Swipe", breath: "Breath!" } as const;

/** The scene's look when used for something other than the Arena (a seasonal event). */
export type FightSceneLook = { title: string; subtitle: string; background: ImageSourcePropType; shade?: number; hint?: string; foe?: DragonSnapshot | null; me?: DragonSnapshot | null; foeImage?: ImageSourcePropType };

export default function ArenaScene({ idle, width, height, onBattle, look }: { idle: IdleLoop; width: number; height: number; onBattle: () => void; look?: FightSceneLook }) {
  const state = idle.state;
  const replay = useReplay();
  const mine = look?.me ?? snapshotOf(state);
  const arena = arenaNow(state, Date.now());
  const rank = rankOf(arena.trophies);
  return (
    <SceneFrame
      width={width}
      height={height}
      background={look?.background ?? sceneImages.boss}
      shade={look?.shade ?? 0.5}
      title={look?.title ?? "The Arena"}
      subtitle={look?.subtitle ?? `${rank.name} · ${formatNumber(arena.trophies)} trophies`}
      state={state}
      onBattle={onBattle}
    >
      {replay ? <Fight key={replay.key} replay={replay} width={width} height={height} /> : mine ? <Waiting me={mine} foe={look?.foe ?? null} foeImage={look?.foeImage} hint={look?.hint} width={width} height={height} /> : null}
    </SceneFrame>
  );
}

function Waiting({ me, foe, foeImage, hint, width, height }: { me: DragonSnapshot; foe: DragonSnapshot | null; foeImage?: ImageSourcePropType; hint?: string; width: number; height: number }) {
  const size = Math.min(width * 0.38, height * 0.5);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Fighter snap={me} size={size} left={width * 0.04} bottom={height * 0.12} faceRight />
      {foe ? (
        <Fighter snap={foe} image={foeImage} size={size} right={width * 0.04} bottom={height * 0.12} />
      ) : (
        <View style={[styles.mystery, { right: width * 0.1, bottom: height * 0.2, width: size * 0.8, height: size * 0.8, borderRadius: size }]}>
          <Text style={styles.mysteryText}>?</Text>
        </View>
      )}
      <Text style={[styles.hint, { bottom: 10 }]}>{hint ?? "Pick an opponent below"}</Text>
    </View>
  );
}

function Fighter({ snap, image, size, left, right, bottom, faceRight }: { snap: DragonSnapshot; image?: ImageSourcePropType; size: number; left?: number; right?: number; bottom: number; faceRight?: boolean }) {
  const look = dragonLook(snap);
  const aura = auraColor(snap.aura);
  return (
    <View style={{ position: "absolute", left, right, bottom, width: size, height: size }}>
      {aura
        ? [0.62, 0.8, 1].map((r) => (
            <View key={r} pointerEvents="none" style={{ position: "absolute", left: "50%", top: "50%", width: size * 0.8 * r, height: size * 0.8 * r, marginLeft: (-size * 0.8 * r) / 2, marginTop: (-size * 0.8 * r) / 2, borderRadius: size, backgroundColor: aura, opacity: 0.22 }} />
          ))
        : null}
      {image ? (
        <Image source={image} resizeMode="contain" style={{ width: size, height: size }} />
      ) : (
        <DragonImage element={dragonElement(snap.element)} stage={tierArt(snap.tier).stage} dragonClass={look.dragonClass} path={look.path} size={size} style={faceRight ? styles.faceRight : undefined} />
      )}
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
  const [banner, setBanner] = useState<{ key: number; name: string; attack: string; color: string; kindColor: string } | null>(null);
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
      const t = (Date.now() - start.current) / TURN_MS;
      const fresh: BattleEvent[] = [];
      while (i < events.length && events[i].t <= t) fresh.push(events[i++]);
      if (fresh.length) {
        setShown(i);
        const last = fresh[fresh.length - 1];
        const who = screen(last.side);
        const attackerSnap = last.side === meSide ? me : foe;
        setBanner({
          key: i,
          name: attackerSnap.name,
          attack: last.combo ? "Combo!" : ATTACK_NAME[last.kind],
          color: who === 0 ? "#9fdcff" : "#ffb0b8",
          kindColor: last.kind === "breath" ? SIGNATURE[attackerSnap.element].color : last.combo ? "#ffe066" : "#fff"
        });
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
            text: e.dodged ? "Dodged!" : `${e.crit ? "CRIT " : ""}-${formatNumber(e.damage)}`,
            color: e.dodged ? "#9fdcff" : e.kind === "breath" ? "#ffb347" : e.crit ? "#ffe066" : "#ffffff",
            big: e.crit || e.kind === "breath"
          }))
        ]);
      }
      if (i >= events.length && t >= end + 0.9) {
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
  const hpMe = last ? last.hp[meSide] : replay.startHp?.[meSide] ?? me.hp;
  const hpFoe = last ? last.hp[(1 - meSide) as 0 | 1] : replay.startHp?.[(1 - meSide) as 0 | 1] ?? foe.hp;
  const size = Math.min(width * 0.36, height * 0.46);
  const won = result.winner === meSide;
  // Breath charge for a battle side: turns since its last Breath (from what's been shown).
  const chargeOf = (s: 0 | 1) => {
    for (let k = shown - 1; k >= 0; k -= 1) if (events[k].side === s) return events[k].turn % IDLE_CONFIG.arena.breathEvery;
    return 0;
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <HpBar snap={me} hp={hpMe} charge={chargeOf(meSide)} left={10} top={height * 0.3} width={width * 0.42} />
      <HpBar snap={foe} hp={hpFoe} charge={chargeOf((1 - meSide) as 0 | 1)} right={10} top={height * 0.3} width={width * 0.42} alignRight />
      {banner && !replay.done ? (
        <View key={banner.key} style={[styles.banner, { top: height * 0.47 }]} pointerEvents="none">
          <Text style={[styles.bannerWho, { color: banner.color }]} numberOfLines={1}>
            {banner.name}
          </Text>
          <Text style={[styles.bannerAttack, { color: banner.kindColor }]}>{banner.attack}</Text>
        </View>
      ) : !replay.done ? (
        <View style={[styles.banner, { top: height * 0.47 }]} pointerEvents="none">
          <Text style={styles.bannerAttack}>Fight!</Text>
          <Text style={styles.bannerWho}>{(result.first === meSide ? me : foe).name} goes first</Text>
        </View>
      ) : null}
      <Animated.View style={{ position: "absolute", left: 0, bottom: 0, width, height, transform: [{ translateX: lunge[0].interpolate({ inputRange: [0, 1], outputRange: [0, width * 0.06] }) }] }} pointerEvents="none">
        <Fighter snap={me} size={size} left={width * 0.04} bottom={height * 0.1} faceRight />
      </Animated.View>
      <Animated.View style={{ position: "absolute", left: 0, bottom: 0, width, height, transform: [{ translateX: lunge[1].interpolate({ inputRange: [0, 1], outputRange: [0, -width * 0.06] }) }] }} pointerEvents="none">
        <Fighter snap={foe} image={replay.foeImage} size={size} right={width * 0.04} bottom={height * 0.1} />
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

function HpBar({ snap, hp, charge, left, right, top, width, alignRight }: { snap: DragonSnapshot; hp: number; charge: number; left?: number; right?: number; top: number; width: number; alignRight?: boolean }) {
  const pips = IDLE_CONFIG.arena.breathEvery - 1;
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
      {snap.breath > 0 ? (
        <View style={[styles.pips, alignRight && { flexDirection: "row-reverse" }]}>
          <Text style={styles.pipLabel}>Breath</Text>
          {Array.from({ length: pips }, (_, k) => (
            <View key={k} style={[styles.pip, k < charge && { backgroundColor: charge >= pips ? "#ffd25e" : SIGNATURE[snap.element].color }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function FloatText({ f, x, y }: { f: Floater; x: number; y: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [a]);
  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.float,
        { left: x + ((f.id * 37) % 40) - 20, top: y, color: f.color, fontSize: f.big ? 24 : 18 },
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
  banner: { position: "absolute", alignSelf: "center", alignItems: "center", maxWidth: "86%", paddingVertical: 6, paddingHorizontal: 16, borderRadius: 14, backgroundColor: "rgba(10,6,24,0.72)" },
  bannerWho: { color: "#fff", fontSize: 12, fontWeight: "800", textAlign: "center" },
  bannerAttack: { color: "#fff", fontSize: 22, fontWeight: "900" },
  pips: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 4 },
  pipLabel: { color: "rgba(255,255,255,0.7)", fontSize: 10, fontWeight: "800", marginHorizontal: 2 },
  pip: { width: 16, height: 6, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.6)", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" },
  skip: { position: "absolute", right: 10, bottom: 10, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.55)" },
  skipText: { color: "#fff", fontSize: 13, fontWeight: "800" }
});
