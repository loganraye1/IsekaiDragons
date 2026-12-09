// The battle stage. Purely a view: it watches the idle state and plays
// animations when hits and kills happen. It never decides a hit or a kill —
// useIdleLoop does, from real elapsed time — so the visuals can't drift from
// the math. Reuses existing art only: dragon sprites, enemy sprites, fire
// breath, floor backgrounds, and the BattleScreen lunge/breath motion.
//
// Layout (Stage 6): floor badges in the top corners (current floor, next floor
// locked), enemy name + HP bar, the 10-kill progress row, floating damage
// numbers per hit and gold per kill, dragon and enemy filling the scene.

import { useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, Image, ImageBackground, StyleSheet, Text, View } from "react-native";
import DragonImage from "../components/DragonImage";
import { uiTheme } from "../constants/theme";
import { IDLE_CONFIG, MAX_TIER, type VaultFloor } from "./idleConfig";
import {
  attacksPerSecond,
  clutchMates,
  companionGrowth,
  companionLevel,
  currentEnemyHp,
  currentFloor,
  damagePerHit,
  enemyHp,
  tierName,
  visualKillTime,
  type IdleState
} from "./idleState";
import { formatNumber } from "./formatNumber";
import type { KillBatch } from "./useIdleLoop";
import { cue } from "./feedback";
import GameIcon from "./ui/GameIcon";
import GoldIcon from "./ui/GoldIcon";
import { currentFormName } from "./idleForms";
import { dragonBreathArt, dragonLook, dragonElement, enemyFor, floorBackground, tierArt, type IdleEnemyLook } from "./idleVisuals";

const clampMs = (ms: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, ms));
const MAX_DAMAGE_FLOATS = 5;

const FLOOR_LABEL: Record<VaultFloor, string> = { light: "Light", water: "Water", earth: "Earth", fire: "Fire", dark: "Dark" };

type DamageFloat = { id: number; text: string; x: number };

export default function IdleBattleView({
  state,
  lastKills,
  width,
  height
}: {
  state: IdleState;
  lastKills: KillBatch | null;
  width: number;
  height: number;
}) {
  // Floors cycle with depth, so the badge counts floors within this life (one per tier).
  const floor = currentFloor(state.tier, state.depth);
  const floorIndex = state.tier;
  const nextFloor = state.tier < MAX_TIER ? currentFloor(state.tier + 1, state.depth) : null;
  const art = tierArt(state.tier);
  const look = dragonLook(state);
  const breath = art.breathes ? dragonBreathArt(state.element) : undefined;

  // Sprites scale with the stage so they fill it on any phone.
  const groundHeight = height * 0.08;
  const fightHeight = height * 0.62; // room below the HUD
  const dragonSize = Math.min(fightHeight * 0.95, width * 0.46) * art.scale;
  // Companions: at the dragon's feet, only once they have a level. They grow
  // (hatchling -> drake -> young dragon) with Rebirth depth.
  const growth = companionGrowth(state.depth);
  const companionSize = Math.min(fightHeight * 0.95, width * 0.46) * 0.34 * growth.scale;
  const fighters = clutchMates(state.element).filter((el) => companionLevel(state, el) > 0);

  // The enemy on screen lags the state by one death animation, so the
  // dying sprite isn't swapped for the next one mid-fall.
  const [shownEnemy, setShownEnemy] = useState<IdleEnemyLook>(() => enemyFor(floor, state.stage, state.killsInStage, state.tier));
  const [dying, setDying] = useState(false);
  const [goldText, setGoldText] = useState("");
  const [damageFloats, setDamageFloats] = useState<DamageFloat[]>([]);
  const floatId = useRef(0);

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

  function addDamageFloat(text: string) {
    floatId.current += 1;
    const f = { id: floatId.current, text, x: (Math.random() - 0.5) * 50 };
    setDamageFloats((list) => [...list.slice(-(MAX_DAMAGE_FLOATS - 1)), f]);
  }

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
    addDamageFloat(formatNumber(damagePerHit(latest.current)));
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
      setDamageFloats([]);
      setShownEnemy(enemyFor(currentFloor(state.tier, state.depth), state.stage, state.killsInStage, state.tier));
    } else if (killId !== p.killId && lastKills) {
      playSwing();
      // A stage-end enemy fell (the stage moved on): coin chime. Otherwise a soft thump.
      cue(state.stage !== p.stage ? "stageClear" : "kill");
      // Kill: the shown enemy falls, then the next one walks in.
      setDying(true);
      setGoldText(`+${formatNumber(lastKills.gold)}${lastKills.kills > 1 ? `  ×${lastKills.kills}` : ""}`);
      goldFloat.setValue(0);
      Animated.timing(goldFloat, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      Animated.timing(enemyLife, { toValue: 0, duration: deathMs, delay: swingMs * 0.3, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
        if (!finished) return;
        const now = latest.current;
        setShownEnemy(enemyFor(currentFloor(now.tier, now.depth), now.stage, now.killsInStage, now.tier));
        setDying(false);
        Animated.timing(enemyLife, { toValue: 1, duration: walkInMs, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      });
    } else if (state.stage !== p.stage || state.killsInStage !== p.kills) {
      // Moved on without a live kill (offline catch-up on return): just show the right enemy.
      enemyLife.setValue(1);
      setDying(false);
      setShownEnemy(enemyFor(floor, state.stage, state.killsInStage, state.tier));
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
  // Floor 1 critters are drawn small (the boss a bit bigger) so they read as weak.
  const enemyScale0 = shownEnemy.cute ? (shownEnemy.stageEnd ? 0.82 : 0.6) : shownEnemy.stageEnd ? 1.05 : 0.88;
  const enemySize = (dragonSize * enemyScale0) / art.scale;
  const sideMargin = width * 0.03;
  const gapLeft = sideMargin + dragonSize * 0.7;
  const gapWidth = Math.max(40, width - sideMargin - enemySize * 0.55 - gapLeft);
  const hpRatio = dying ? 0 : Math.max(0, Math.min(1, currentEnemyHp(state) / enemyHp(state.stage, state.depth)));

  // Motion curves, same shapes as BattleScreen's dragonLunge / breath / recoil.
  const lungeX = attack.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, width * 0.1, 0] });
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
    <View style={[styles.scene, { width, height }]}>
      <ImageBackground source={floorBackground(floor)} resizeMode="cover" style={StyleSheet.absoluteFill}>
        <View style={styles.shade} />
      </ImageBackground>

      {/* Top: floor badges in the corners, enemy name + HP + kill row in the middle */}
      <View style={styles.hud}>
        <View style={styles.hudTop}>
          <View style={styles.badge}>
            <Text style={styles.badgeKicker}>FLOOR {floorIndex + 1}</Text>
            <Text style={styles.badgeText}>{FLOOR_LABEL[floor]}</Text>
          </View>
          <View style={styles.enemyBlock}>
            <View style={styles.enemyNameRow}>
              {shownEnemy.stageEnd ? <GameIcon name="skull" size={16} /> : null}
              <Text style={styles.enemyName} numberOfLines={1}>
                {shownEnemy.name}
              </Text>
            </View>
            <View style={styles.hpTrack}>
              <View style={[styles.hpFill, { width: `${hpRatio * 100}%` }]} />
            </View>
            <Text style={styles.hpText}>
              {dying ? "0" : formatNumber(Math.ceil(currentEnemyHp(state)))} / {formatNumber(Math.ceil(enemyHp(state.stage, state.depth)))}
            </Text>
          </View>
          {nextFloor ? (
            <View style={[styles.badge, styles.badgeLocked]}>
              <View style={styles.badgeKickerRow}>
                <GameIcon name="lock" size={10} />
                <Text style={styles.badgeKicker}>FLOOR {floorIndex + 2}</Text>
              </View>
              <Text style={[styles.badgeText, styles.badgeTextLocked]}>{FLOOR_LABEL[nextFloor]}</Text>
            </View>
          ) : (
            <View style={[styles.badge, styles.badgeLocked]}>
              <Text style={styles.badgeKicker}>REBIRTH</Text>
              <Text style={[styles.badgeText, styles.badgeTextLocked]}>Depth {state.depth + 1}</Text>
            </View>
          )}
        </View>
        <KillRow state={state} />
        <Text style={styles.stageText}>
          Stage {state.stage}
          {state.depth > 0 ? `  ·  Depth ${state.depth}` : ""}
        </Text>
      </View>

      {/* Breath, between dragon and enemy */}
      {breath ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.breath,
            { left: gapLeft, width: gapWidth, bottom: groundHeight + dragonSize * 0.32, height: Math.min(130, dragonSize * 0.55) },
            { opacity: breathOpacity, transform: [{ translateX: breathX }, { scaleX: breathScaleX }] }
          ]}
        >
          <Image source={breath} resizeMode="stretch" style={styles.fill} />
        </Animated.View>
      ) : null}

      {/* Companions: front row at the dragon's feet, hop forward with each attack (staggered) */}
      {fighters.map((el, i) => {
        const peak = 0.3 + i * 0.08;
        const hopX = attack.interpolate({ inputRange: [0, peak, 1], outputRange: [0, width * 0.06, 0] });
        const hopY = attack.interpolate({ inputRange: [0, peak, 1], outputRange: [0, -companionSize * 0.12, 0] });
        return (
          <Animated.View
            key={el}
            pointerEvents="none"
            style={[
              styles.sprite,
              {
                left: sideMargin + i * companionSize * (0.62 / growth.scale),
                bottom: groundHeight * 0.2 + (i % 2 === 0 ? 0 : companionSize * 0.08),
                width: companionSize,
                height: companionSize,
                zIndex: 4
              },
              { transform: [{ translateX: hopX }, { translateY: hopY }] }
            ]}
          >
            <DragonImage
              element={el}
              stage={growth.stage}
              dragonClass={IDLE_CONFIG.companions.roster[el].look.dragonClass}
              path={IDLE_CONFIG.companions.roster[el].look.path}
              size={companionSize}
              style={styles.faceRight}
            />
          </Animated.View>
        );
      })}

      {/* Dragon (faces right, like BattleScreen) */}
      <Animated.View
        style={[
          styles.sprite,
          { left: sideMargin, bottom: groundHeight, width: dragonSize, height: dragonSize, zIndex: 3 },
          { transform: [{ translateX: lungeX }, { translateY: bobY }, { scale: dragonPop }] }
        ]}
      >
        {/* Dragon and Ancient forms reuse Young art: a glow in the form's color sets them apart. */}
        {state.tier >= 3 ? (
          // Stacked faint rings fake a soft glow (shadows don't blur the same on every platform).
          [0.62, 0.8, 1].map((r) => (
            <View
              key={r}
              pointerEvents="none"
              style={[
                styles.aura,
                { width: dragonSize * 0.8 * r, height: dragonSize * 0.8 * r, marginLeft: (-dragonSize * 0.8 * r) / 2, marginTop: (-dragonSize * 0.8 * r) / 2 },
                { backgroundColor: look.color, opacity: state.tier >= 4 ? 0.13 : 0.09 }
              ]}
            />
          ))
        ) : null}
        <DragonImage
          element={dragonElement(state.element)}
          stage={art.stage}
          dragonClass={look.dragonClass}
          path={look.path}
          size={dragonSize}
          style={styles.faceRight}
        />
      </Animated.View>

      {/* Enemy */}
      <Animated.View
        style={[
          styles.sprite,
          { right: sideMargin, bottom: groundHeight, width: enemySize, height: enemySize, zIndex: 2 },
          { opacity: enemyLife, transform: [{ translateX: enemyWalkX }, { translateX: recoilX }, { scale: enemyScale }] }
        ]}
      >
        <Image source={shownEnemy.image} resizeMode="contain" style={styles.fill} />
        <Animated.View pointerEvents="none" style={[styles.impact, { opacity: impactOpacity, transform: [{ scale: impactScale }] }]} />
      </Animated.View>

      {/* Damage numbers over the enemy */}
      {damageFloats.map((f) => (
        <FloatingNumber
          key={f.id}
          text={f.text}
          style={{ right: sideMargin + enemySize * 0.35 - f.x, bottom: groundHeight + enemySize * 0.7 }}
          onDone={() => setDamageFloats((list) => list.filter((g) => g.id !== f.id))}
        />
      ))}

      {/* Gold per kill */}
      {goldText ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.goldFloat, { right: sideMargin + enemySize * 0.15, bottom: groundHeight + enemySize + 6 }, { opacity: goldOpacity, transform: [{ translateY: goldY }] }]}
        >
          <GoldIcon size={18} />
          <Text style={styles.gold}>{goldText}</Text>
        </Animated.View>
      ) : null}

      {/* Evolve flash */}
      <Animated.View pointerEvents="none" style={[styles.flash, { opacity: evolveFlash }]} />
      <Text style={styles.tier}>{currentFormName(state)}</Text>
    </View>
  );
}

function FloatingNumber({ text, style, onDone }: { text: string; style: object; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [0, -46] });
  const scale = t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.2, 1] });
  const opacity = t.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.Text pointerEvents="none" style={[styles.damage, style, { opacity, transform: [{ translateY: y }, { scale }] }]}>
      {text}
    </Animated.Text>
  );
}

function KillRow({ state }: { state: IdleState }) {
  const total = IDLE_CONFIG.enemy.killsPerStage;
  return (
    <View style={styles.killRow}>
      {Array.from({ length: total }, (_, i) => {
        const isLast = i === total - 1;
        const done = i < state.killsInStage;
        const current = i === state.killsInStage;
        return (
          <View
            key={i}
            style={[
              styles.killDot,
              done && styles.killDotDone,
              current && styles.killDotCurrent,
              isLast && styles.killDotBoss,
              isLast && current && styles.killDotBossCurrent
            ]}
          >
            {isLast ? <GameIcon name="skull" size={15} /> : null}
          </View>
        );
      })}
    </View>
  );
}

const c = uiTheme.colors;
const shadow = { textShadowColor: "#000", textShadowRadius: 4 };
const styles = StyleSheet.create({
  scene: { overflow: "hidden", backgroundColor: c.panel },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(8,6,17,0.3)" },
  fill: { width: "100%", height: "100%" },
  hud: { position: "absolute", top: 8, left: 8, right: 8, gap: 6, zIndex: 5, alignItems: "center" },
  hudTop: { flexDirection: "row", alignItems: "flex-start", gap: 8, width: "100%" },
  badge: {
    minWidth: 64,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: "rgba(10,7,21,0.75)",
    alignItems: "center"
  },
  badgeLocked: { borderColor: c.border, opacity: 0.75 },
  badgeKicker: { color: c.faint, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  badgeText: { color: c.gold, fontSize: 13, fontWeight: "800" },
  badgeTextLocked: { color: c.muted },
  enemyBlock: { flex: 1, alignItems: "center", gap: 3 },
  enemyName: { color: c.text, fontWeight: "800", fontSize: 15, ...shadow },
  hpTrack: {
    width: "100%",
    height: 12,
    borderRadius: 6,
    backgroundColor: "rgba(0,0,0,0.6)",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)"
  },
  hpFill: { height: "100%", backgroundColor: "#ff5f7a" },
  hpText: { color: c.text, fontSize: 10, fontWeight: "700", ...shadow },
  killRow: { flexDirection: "row", gap: 6, alignItems: "center" },
  killDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.45)",
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center"
  },
  killDotDone: { backgroundColor: c.gold, borderColor: c.gold },
  killDotCurrent: { borderColor: c.info, backgroundColor: "rgba(143,247,255,0.35)" },
  killDotBoss: { width: 22, height: 22, borderRadius: 11, borderColor: "#ff5f7a", backgroundColor: "rgba(60,0,10,0.7)" },
  killDotBossCurrent: { borderColor: "#ffb3c0", backgroundColor: "rgba(255,95,122,0.55)" },
  enemyNameRow: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%" },
  badgeKickerRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  stageText: { color: c.muted, fontSize: 11, fontWeight: "700", ...shadow },
  sprite: { position: "absolute" },
  faceRight: { transform: [{ scaleX: -1 }] },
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
  damage: { position: "absolute", zIndex: 7, color: "#fff", fontWeight: "900", fontSize: 20, ...shadow },
  goldFloat: { position: "absolute", zIndex: 6, flexDirection: "row", alignItems: "center", gap: 5 },
  gold: { color: c.gold, fontWeight: "900", fontSize: 20, ...shadow },
  flash: { ...StyleSheet.absoluteFill, backgroundColor: "#fff8ef", zIndex: 10 },
  aura: { position: "absolute", left: "50%", top: "58%", borderRadius: 999 },
  tier: { position: "absolute", bottom: 6, left: 10, color: c.text, fontSize: 11, fontWeight: "800", opacity: 0.85, zIndex: 5, ...shadow }
});
