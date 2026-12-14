// First meetings: the first time the dragon faces a kind of enemy, a quick
// splash names it (about 1.6 s). A stage boss, a Zone Guardian or a new elite
// trait gets the big card (about 2.6 s): letterbox bars, a flash, a shake.
// The fight holds still while one plays; tap to skip. The Codex replays them.

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { introArt } from "../../constants/laneArt";
import { uiTheme } from "../../constants/theme";
import { cue } from "../feedback";
import { ELITE_LOOK } from "../IdleBattleView";
import type { EliteTrait } from "../idleConfig";
import { dueIntro, introLine, introOf, rosterEnemyFor, VARIANTS, type IntroInfo, type RosterEnemy } from "../idleRoster";
import { currentFloor, currentWave, stageKills, waveFront } from "../idleState";
import { enemyImage } from "../idleVisuals";
import { guardianReward, zoneOf } from "../idleZones";
import type { IdleLoop } from "../useIdleLoop";

const KIND_COLOR = { enemy: "#8ff7ff", boss: "#ff5f7a", guardian: "#ffd25e", elite: "#c9a0ff" } as const;
const KIND_KICKER = { enemy: "NEW ENEMY", boss: "STAGE BOSS", guardian: "ZONE GUARDIAN", elite: "ELITE WAVE" } as const;

const ELITE_LINES: Record<EliteTrait, string> = {
  swarm: "They've stopped coming one at a time.",
  armored: "Plated head to tail. Claws skid off; Breath and Tail Swipe don't.",
  swift: "Fast, furious, and biting twice as hard.",
  shielded: "A bubble of light. Break it with Breath or a Tail Swipe, then hit it.",
  giant: "One enemy, with a whole wave's worth of HP."
};

type Shown = { info: IntroInfo; role: string; replay: boolean };

// Codex replays come from anywhere in the app: the host listens here.
const replayListeners = new Set<(info: IntroInfo) => void>();
/** Play a met enemy's intro again (the Codex). */
export function replayEnemyIntro(enemy: RosterEnemy) {
  const info = introOf(enemy);
  replayListeners.forEach((f) => f(info));
}

/** The front enemy of the wave now being fought. */
function frontEnemy(state: IdleLoop["state"]) {
  const floor = currentFloor(state.tier, state.depth);
  const wave = currentWave(state);
  const i = wave.start + waveFront(state);
  const last = stageKills(state.stage, state.depth, state.tier) - 1;
  return { enemy: rosterEnemyFor(floor, state.stage, i, state.tier, i === last, state.depth), trait: wave.trait };
}

function roleOf(info: IntroInfo, stage: number | null, tier = 0): string {
  if (info.kind === "boss") return "Stage boss · ends every stage";
  if (info.kind === "guardian") {
    if (stage === null) return "Zone Guardian · closes a zone";
    const r = guardianReward(zoneOf(stage, tier));
    return `Zone Guardian · first clear: +${r.ore} Ore, +${r.shards} Shards`;
  }
  if (info.kind === "elite" && info.trait) return `${ELITE_LOOK[info.trait].name} · ${ELITE_LOOK[info.trait].note}`;
  return "";
}

/**
 * Watches the fight and plays the intro due for the front enemy, while
 * `active` (the battle is on screen and nothing else is open). Also plays
 * Codex replays, at any time.
 */
export default function EnemyIntroHost({ idle, active }: { idle: IdleLoop; active: boolean }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const state = idle.state;
  const front = state.phase === "fight" ? frontEnemy(state) : null;
  const due = active && front && !shown ? dueIntro(state, front.enemy, front.trait) : null;

  useEffect(() => {
    if (!due) return;
    idle.holdFight(true);
    setShown({ info: due, role: roleOf(due, state.stage, state.tier), replay: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due?.id]);

  useEffect(() => {
    const f = (info: IntroInfo) => setShown((cur) => cur ?? { info, role: roleOf(info, null), replay: true });
    replayListeners.add(f);
    return () => {
      replayListeners.delete(f);
      idle.holdFight(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!shown) return null;
  return (
    <EnemyIntroCard
      key={shown.info.id + (shown.replay ? ":replay" : "")}
      info={shown.info}
      role={shown.role}
      onDone={() => {
        if (!shown.replay) {
          idle.meetEnemy(shown.info.id);
          idle.holdFight(false);
        }
        setShown(null);
      }}
    />
  );
}

export function EnemyIntroCard({ info, role, onDone }: { info: IntroInfo; role: string; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const big = info.kind !== "enemy";
  const color = info.kind === "elite" && info.trait ? ELITE_LOOK[info.trait].color : KIND_COLOR[info.kind];
  const holdMs = big ? 2300 : 1350;
  // The kicker already says Zone Guardian: the name goes without the prefix.
  const plain = info.enemy.name.replace(/^Guardian /, "");
  const name = info.kind === "elite" && info.trait ? `${ELITE_LOOK[info.trait].name} ${plain}` : plain;
  const line = info.kind === "elite" && info.trait ? ELITE_LINES[info.trait] : introLine(info.enemy);

  const enter = useRef(new Animated.Value(0)).current; // 0 -> 1 as it comes in
  const pop = useRef(new Animated.Value(0.35)).current; // the enemy zooming in
  const flash = useRef(new Animated.Value(big ? 1 : 0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const leave = useRef(new Animated.Value(0)).current; // 0 -> 1 as it goes
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    Animated.timing(leave, { toValue: 1, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => onDone());
  };

  useEffect(() => {
    cue(big ? "bossIntro" : "enemyIntro");
    Animated.parallel([
      Animated.timing(enter, { toValue: 1, duration: big ? 420 : 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, friction: big ? 5 : 6, tension: big ? 70 : 90, useNativeDriver: true }),
      Animated.timing(flash, { toValue: 0, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      big
        ? Animated.sequence([Animated.delay(260), Animated.timing(shake, { toValue: 1, duration: 480, easing: Easing.linear, useNativeDriver: true })])
        : Animated.delay(0)
    ]).start();
    const t = setTimeout(finish, holdMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fade = Animated.multiply(enter, leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }));
  const bandX = enter.interpolate({ inputRange: [0, 1], outputRange: [-width * 1.2, 0] });
  const bandOutX = leave.interpolate({ inputRange: [0, 1], outputRange: [0, width * 1.2] });
  const textY = enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });
  const shakeX = shake.interpolate({ inputRange: [0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1], outputRange: [0, -10, 9, -7, 5, -3, 2, 0] });
  const barH = Math.round(height * 0.1);
  const barIn = enter.interpolate({ inputRange: [0, 1], outputRange: [-barH, 0] });
  const barInLow = enter.interpolate({ inputRange: [0, 1], outputRange: [barH, 0] });
  const artSize = Math.min(width * (big ? 0.78 : 0.62), height * (big ? 0.42 : 0.34));

  return (
    <Pressable style={styles.root} onPress={finish} accessibilityRole="button" accessibilityLabel={`${KIND_KICKER[info.kind]}: ${name}. Tap to continue`}>
      <Animated.View style={[styles.backdrop, { opacity: fade }]} />
      {big ? (
        <>
          <Animated.View style={[styles.bar, { top: 0, height: barH, transform: [{ translateY: barIn }] }]} />
          <Animated.View style={[styles.bar, { bottom: 0, height: barH, transform: [{ translateY: barInLow }] }]} />
        </>
      ) : null}
      <Animated.View style={[styles.center, { opacity: fade, transform: [{ translateX: shakeX }] }]}>
        {/* A slanted band in the kind's color sweeps across behind the enemy. */}
        <Animated.View
          style={[
            styles.band,
            { width: width * 1.4, height: artSize * 0.55, backgroundColor: color, top: artSize * 0.3 },
            { transform: [{ translateX: bandX }, { translateX: bandOutX }, { rotate: "-8deg" }] }
          ]}
        />
        <View style={{ width: artSize, height: artSize, alignItems: "center", justifyContent: "center" }}>
          {[1, 0.72, 0.48].map((r) => (
            <View key={r} style={[styles.glow, { width: artSize * r, height: artSize * r, borderRadius: artSize, backgroundColor: color }]} />
          ))}
          <Animated.Image source={introArt[info.enemy.key] ?? enemyImage(info.enemy.key)} resizeMode="contain" style={{ width: artSize, height: artSize, transform: [{ scale: pop }] }} />
          {info.enemy.variant ? (
            <Animated.Image source={introArt[info.enemy.key] ?? enemyImage(info.enemy.key)} resizeMode="contain" style={{ position: "absolute", width: artSize, height: artSize, tintColor: VARIANTS[info.enemy.variant].tint, opacity: VARIANTS[info.enemy.variant].wash, transform: [{ scale: pop }] }} />
          ) : null}
        </View>
        <Animated.View style={[styles.words, { transform: [{ translateY: textY }] }]}>
          <Text style={[styles.kicker, { color }]}>{KIND_KICKER[info.kind]}</Text>
          <Text style={[styles.name, big && styles.nameBig]} numberOfLines={2} adjustsFontSizeToFit>
            {name}
          </Text>
          {line ? <Text style={styles.line}>{line}</Text> : null}
          {role ? <Text style={[styles.role, { color }]}>{role}</Text> : null}
        </Animated.View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.flash, { opacity: flash }]} />
      <Animated.Text style={[styles.skip, { opacity: fade }]}>Tap to skip</Animated.Text>
    </Pressable>
  );
}

const c = uiTheme.colors;
const shadow = { textShadowColor: "#000", textShadowRadius: 6 };
const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 30, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(4,3,10,0.82)" },
  bar: { position: "absolute", left: 0, right: 0, backgroundColor: "#000", zIndex: 2 },
  center: { alignItems: "center", paddingHorizontal: 24 },
  band: { position: "absolute", opacity: 0.22, alignSelf: "center" },
  glow: { position: "absolute", opacity: 0.12 },
  words: { alignItems: "center", gap: 6, marginTop: 4, maxWidth: 420 },
  kicker: { fontSize: 13, fontWeight: "900", letterSpacing: 3, ...shadow },
  name: { color: c.text, fontSize: 28, fontWeight: "900", textAlign: "center", ...shadow },
  nameBig: { fontSize: 36 },
  line: { color: c.text, fontSize: 15, fontStyle: "italic", textAlign: "center", opacity: 0.92, ...shadow },
  role: { fontSize: 12, fontWeight: "800", textAlign: "center", marginTop: 2, ...shadow },
  flash: { ...StyleSheet.absoluteFill, backgroundColor: "#fff6e8", zIndex: 3 },
  skip: { position: "absolute", bottom: 28, color: c.faint, fontSize: 12, fontWeight: "700", zIndex: 4 }
});
