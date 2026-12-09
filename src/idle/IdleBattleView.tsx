// Stage 5 battle visuals. Purely a view: it watches the idle state and plays
// animations when hits and kills happen. It never decides a hit or a kill —
// useIdleLoop does, from real elapsed time — so the visuals can't drift from
// the math. Reuses existing art only: dragon sprites, enemy sprites, fire
// breath, floor backgrounds, and the BattleScreen lunge/breath motion.

import { useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, Image, ImageBackground, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import DragonImage from "../components/DragonImage";
import { uiTheme } from "../constants/theme";
import { IDLE_CONFIG } from "./idleConfig";
import { attacksPerSecond, currentEnemyHp, currentFloor, enemyHp, tierName, visualKillTime, type IdleState } from "./idleState";
import { formatNumber } from "./formatNumber";
import type { KillBatch } from "./useIdleLoop";
import { IDLE_DRAGON_LOOK, dragonBreathArt, dragonElement, enemyFor, floorBackground, tierArt, type IdleEnemyLook } from "./idleVisuals";

const SCENE_HEIGHT = 300;
const DRAGON_BASE = 170;
const ENEMY_SIZE = 150;
const ENEMY_STAGE_END_SIZE = 185;

const clampMs = (ms: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, ms));

export default function IdleBattleView({ state, lastKills }: { state: IdleState; lastKills: KillBatch | null }) {
  const { width } = useWindowDimensions();
  const sceneWidth = Math.min(width - 32, 520);
  const floor = currentFloor(state.tier);
  const art = tierArt(state.tier);
  const breath = art.breathes ? dragonBreathArt(state.element) : undefined;
  const dragonSize = DRAGON_BASE * art.scale;

  // The enemy on screen lags the state by one death animation, so the
  // dying sprite isn't swapped for the next one mid-fall.
  const [shownEnemy, setShownEnemy] = useState<IdleEnemyLook>(() => enemyFor(floor, state.stage, state.killsInStage));
  const [dying, setDying] = useState(false);
  const [goldText, setGoldText] = useState("");

  const attack = useRef(new Animated.Value(0)).current; // dragon lunge
  const breathPulse = useRef(new Animated.Value(0)).current;
  const enemyHit = useRef(new Animated.Value(0)).current;
  const enemyLife = useRef(new Animated.Value(1)).current; // 1 = present, 0 = gone
  const goldFloat = useRef(new Animated.Value(0)).current;
  const evolveFlash = useRef(new Animated.Value(0)).current;
  const dragonPop = useRef(new Animated.Value(1)).current;
  const idleBob = useRef(new Animated.Value(0)).current;

  const prev = useRef({
    damage: state.enemyDamageTaken,
    killId: lastKills?.id ?? 0,
    tier: state.tier,
    stage: state.stage,
    kills: state.killsInStage
  });
  // Animation callbacks read the newest state, not the one from when they started.
  const latest = useRef(state);
  latest.current = state;

  // Animation lengths follow the real fight speed, never longer than one attack.
  const attackIntervalMs = 1000 / attacksPerSecond(state);
  const killMs = visualKillTime(state) * 1000;
  const swingMs = clampMs(attackIntervalMs * 0.8, 140, 420);
  const deathMs = clampMs(killMs * 0.25, 90, 220);
  const walkInMs = clampMs(killMs * 0.35, 120, 320);

  function playSwing() {
    attack.setValue(0);
    enemyHit.setValue(0);
    const anims = [
      Animated.timing(attack, { toValue: 1, duration: swingMs, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(swingMs * 0.3),
        Animated.timing(enemyHit, { toValue: 1, duration: swingMs * 0.7, useNativeDriver: true })
      ])
    ];
    if (breath) {
      breathPulse.setValue(0);
      anims.push(Animated.timing(breathPulse, { toValue: 1, duration: swingMs, easing: Easing.out(Easing.cubic), useNativeDriver: true }));
    }
    Animated.parallel(anims).start();
  }

  // ---- React to hits, kills and Evolve ----
  useEffect(() => {
    const p = prev.current;
    const killId = lastKills?.id ?? 0;

    if (state.tier !== p.tier) {
      // Evolve: flash, then the new tier sprite pops in. Fresh enemy, no death anim.
      evolveFlash.setValue(1);
      dragonPop.setValue(0.4);
      Animated.parallel([
        Animated.timing(evolveFlash, { toValue: 0, duration: 900, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.spring(dragonPop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true })
      ]).start();
      enemyLife.setValue(1);
      setDying(false);
      setShownEnemy(enemyFor(currentFloor(state.tier), state.stage, state.killsInStage));
    } else if (killId !== p.killId && lastKills) {
      playSwing();
      // Kill: the shown enemy falls, then the next one walks in.
      setDying(true);
      setGoldText(`+${formatNumber(lastKills.gold)}${lastKills.kills > 1 ? `  ×${lastKills.kills}` : ""}`);
      goldFloat.setValue(0);
      Animated.timing(goldFloat, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      Animated.timing(enemyLife, { toValue: 0, duration: deathMs, delay: swingMs * 0.3, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
        if (!finished) return;
        const now = latest.current;
        setShownEnemy(enemyFor(currentFloor(now.tier), now.stage, now.killsInStage));
        setDying(false);
        Animated.timing(enemyLife, { toValue: 1, duration: walkInMs, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      });
    } else if (state.stage !== p.stage || state.killsInStage !== p.kills) {
      // Moved on without a live kill (offline catch-up on return): just show the right enemy.
      enemyLife.setValue(1);
      setDying(false);
      setShownEnemy(enemyFor(floor, state.stage, state.killsInStage));
    } else if (state.enemyDamageTaken > p.damage) {
      playSwing();
    }

    prev.current = { damage: state.enemyDamageTaken, killId, tier: state.tier, stage: state.stage, kills: state.killsInStage };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.enemyDamageTaken, state.tier, state.stage, state.killsInStage, lastKills?.id]);

  // ---- Idle bob; paused while the app is backgrounded ----
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(idleBob, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(idleBob, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    if (AppState.currentState !== "background") loop.start();
    const sub = AppState.addEventListener("change", (s) => (s === "active" ? loop.start() : loop.stop()));
    return () => {
      sub.remove();
      loop.stop();
    };
  }, [idleBob]);

  // ---- Layout ----
  const enemySize = shownEnemy.stageEnd ? ENEMY_STAGE_END_SIZE : ENEMY_SIZE;
  const dragonLeft = sceneWidth * 0.04;
  const enemyRight = sceneWidth * 0.04;
  const gapLeft = dragonLeft + dragonSize * 0.7;
  const gapWidth = Math.max(40, sceneWidth - enemyRight - enemySize * 0.55 - gapLeft);
  const hpRatio = dying ? 0 : Math.max(0, Math.min(1, currentEnemyHp(state) / enemyHp(state.stage)));

  // Motion curves, same shapes as BattleScreen's dragonLunge / breath / recoil.
  const lungeX = attack.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 46, 0] });
  const bobY = idleBob.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const breathOpacity = breathPulse.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 0.9, 0] });
  const breathX = breathPulse.interpolate({ inputRange: [0, 1], outputRange: [-gapWidth * 0.35, 0] });
  const breathScaleX = breathPulse.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.3, 1, 1.05] });
  const recoilX = enemyHit.interpolate({ inputRange: [0, 0.25, 0.6, 1], outputRange: [0, 16, -6, 0] });
  const impactOpacity = enemyHit.interpolate({ inputRange: [0, 0.1, 0.5, 1], outputRange: [0, 0.9, 0.3, 0] });
  const impactScale = enemyHit.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.4] });
  const enemyWalkX = enemyLife.interpolate({ inputRange: [0, 1], outputRange: [dying ? -10 : 140, 0] });
  const enemyScale = enemyLife.interpolate({ inputRange: [0, 1], outputRange: [dying ? 0.7 : 1, 1] });
  const goldY = goldFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -48] });
  const goldOpacity = goldFloat.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] });

  return (
    <View style={[styles.scene, { width: sceneWidth }]}>
      <ImageBackground source={floorBackground(floor)} resizeMode="cover" style={StyleSheet.absoluteFill}>
        <View style={styles.shade} />
      </ImageBackground>

      {/* Enemy name + HP, follows the real enemy HP */}
      <View style={styles.hud}>
        <Text style={styles.enemyName} numberOfLines={1}>
          {shownEnemy.stageEnd ? "☠ " : ""}
          {shownEnemy.name}
        </Text>
        <View style={styles.hpTrack}>
          <View style={[styles.hpFill, { width: `${hpRatio * 100}%` }]} />
        </View>
        <Text style={styles.hudSub}>
          Stage {state.stage} · {state.killsInStage}/{IDLE_CONFIG.enemy.killsPerStage} · {floor} floor
        </Text>
      </View>

      {/* Breath, between dragon and enemy */}
      {breath ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.breath,
            { left: gapLeft, width: gapWidth, bottom: 24 + dragonSize * 0.32, height: Math.min(110, dragonSize * 0.55) },
            { opacity: breathOpacity, transform: [{ translateX: breathX }, { scaleX: breathScaleX }] }
          ]}
        >
          <Image source={breath} resizeMode="stretch" style={styles.fill} />
        </Animated.View>
      ) : null}

      {/* Dragon (faces right, like BattleScreen) */}
      <Animated.View
        style={[
          styles.dragon,
          { left: dragonLeft, width: dragonSize, height: dragonSize },
          { transform: [{ translateX: lungeX }, { translateY: bobY }, { scale: dragonPop }] }
        ]}
      >
        <DragonImage
          element={dragonElement(state.element)}
          stage={art.stage}
          dragonClass={IDLE_DRAGON_LOOK.dragonClass}
          path={IDLE_DRAGON_LOOK.path}
          size={dragonSize}
          style={styles.faceRight}
        />
      </Animated.View>

      {/* Enemy */}
      <Animated.View
        style={[
          styles.enemy,
          { right: enemyRight, width: enemySize, height: enemySize },
          { opacity: enemyLife, transform: [{ translateX: enemyWalkX }, { translateX: recoilX }, { scale: enemyScale }] }
        ]}
      >
        <Image source={shownEnemy.image} resizeMode="contain" style={styles.fill} />
        <Animated.View pointerEvents="none" style={[styles.impact, { opacity: impactOpacity, transform: [{ scale: impactScale }] }]} />
      </Animated.View>

      {/* Gold per kill */}
      {goldText ? (
        <Animated.Text
          pointerEvents="none"
          style={[styles.gold, { right: enemyRight + enemySize * 0.2, bottom: enemySize + 20 }, { opacity: goldOpacity, transform: [{ translateY: goldY }] }]}
        >
          {goldText}
        </Animated.Text>
      ) : null}

      {/* Evolve flash */}
      <Animated.View pointerEvents="none" style={[styles.flash, { opacity: evolveFlash }]} />
      <Text style={styles.tier}>{tierName(state.tier)}</Text>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  scene: {
    height: SCENE_HEIGHT,
    alignSelf: "center",
    borderRadius: uiTheme.radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.panel
  },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(8,6,17,0.35)" },
  fill: { width: "100%", height: "100%" },
  hud: { position: "absolute", top: 10, left: 14, right: 14, alignItems: "center", gap: 4, zIndex: 5 },
  enemyName: { color: c.text, fontWeight: "800", fontSize: 15, textShadowColor: "#000", textShadowRadius: 4 },
  hpTrack: { width: "80%", height: 10, borderRadius: 5, backgroundColor: "rgba(0,0,0,0.55)", overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" },
  hpFill: { height: "100%", backgroundColor: "#ff5f7a" },
  hudSub: { color: c.muted, fontSize: 11, textShadowColor: "#000", textShadowRadius: 3 },
  dragon: { position: "absolute", bottom: 18, zIndex: 3 },
  faceRight: { transform: [{ scaleX: -1 }] },
  enemy: { position: "absolute", bottom: 18, zIndex: 2 },
  impact: {
    position: "absolute",
    alignSelf: "center",
    top: "30%",
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 4,
    borderColor: "rgba(255,226,150,0.95)",
    backgroundColor: "rgba(255,140,66,0.35)"
  },
  breath: { position: "absolute", zIndex: 4 },
  gold: { position: "absolute", zIndex: 6, color: c.gold, fontWeight: "900", fontSize: 20, textShadowColor: "#000", textShadowRadius: 4 },
  flash: { ...StyleSheet.absoluteFill, backgroundColor: "#fff8ef", zIndex: 10 },
  tier: { position: "absolute", bottom: 6, left: 12, color: c.text, fontSize: 11, fontWeight: "700", opacity: 0.8, zIndex: 5 }
});
