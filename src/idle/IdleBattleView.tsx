// The battle stage. Purely a view: it watches the idle state and plays
// animations when attacks and kills happen. It never decides a hit or a kill:
// useIdleLoop does, from real elapsed time, so the visuals can't drift from
// the math (idleCombat).
//
// Layout: floor badges in the top corners (current floor, next floor locked),
// the front enemy's name + HP bar, the 10-kill progress row; the dragon on the
// left with its companions at its feet; the wave of enemies charging in from
// the right, front one nearest the dragon. Attacks: Claw (lunge, front enemy),
// Tail Swipe (twist and swoosh over the front three), Breath (the breath art
// across the whole wave).

import { useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, Image, ImageBackground, StyleSheet, Text, View } from "react-native";
import DragonImage from "../components/DragonImage";
import { uiTheme } from "../constants/theme";
import { IDLE_CONFIG, MAX_TIER, type EliteTrait, type VaultFloor } from "./idleConfig";
import { SIGNATURE } from "./idleElements";
// The front enemy's status from the dragon's signature effect.
const STATUS_WORD = { fire: "Burning", water: "Frozen", earth: "Cracked", light: "Dazzled", dark: "Poisoned" } as const;
import { gearStat } from "./idleGear";
import type { AttackKind } from "./idleCombat";
import {
  abilityActive,
  assistDamage,
  attacksPerSecond,
  breathDamage,
  clawDamage,
  clutchMates,
  companionGrowth,
  companionLevel,
  currentEnemyHp,
  waveEnemyHp,
  currentFloor,
  critMultiplier,
  currentWave,
  shieldUp,
  stageKills,
  stageWaves,
  damagePerHit,
  dragonHp,
  dragonMaxHp,
  enemyHp,
  tailDamage,
  waveFront,
  type IdleState
} from "./idleState";
import { formatNumber } from "./formatNumber";
import type { KillBatch } from "./useIdleLoop";
import { cue } from "./feedback";
import GameIcon from "./ui/GameIcon";
import GoldIcon from "./ui/GoldIcon";
import { ABILITY_LOOK } from "./ui/AbilityBar";
import { currentFormName } from "./idleForms";
import { dragonBreathArt, dragonLook, dragonElement, enemyFor, tierArt, zoneBackground, type IdleEnemyLook } from "./idleVisuals";
import { guardianReward, zoneKey, zoneName, zoneOf, zoneStages } from "./idleZones";

const clampMs = (ms: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, ms));
const MAX_DAMAGE_FLOATS = 5;

/** How each elite trait looks and reads in the battle HUD. */
export const ELITE_LOOK: Record<EliteTrait, { name: string; note: string; color: string }> = {
  swarm: { name: "Swarm", note: `${IDLE_CONFIG.elites.swarmSize} enemies`, color: "#9bd46a" },
  armored: { name: "Armored", note: "Claws do half damage", color: "#c9d2e0" },
  swift: { name: "Swift", note: "bites twice as hard", color: "#ff8f6b" },
  shielded: { name: "Shielded", note: "Breath or Tail Swipe breaks the shield", color: "#6fd3ff" },
  giant: { name: "Giant", note: "one huge enemy, the whole wave's HP", color: "#e0a060" }
};

const FLOOR_LABEL: Record<VaultFloor, string> = { light: "Light", water: "Water", earth: "Earth", fire: "Fire", dark: "Dark" };

type DamageFloat = { id: number; text: string; x: number; kind: AttackKind; crit?: boolean };
type Ghost = { key: string; look: IdleEnemyLook; x: number; bottom: number; size: number };
type Slot = { key: string; i: number; rank: number; look: IdleEnemyLook; x: number; bottom: number; size: number; hpRatio: number; elite: EliteTrait | null };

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
  const activeAbility = IDLE_CONFIG.abilities.order.find((id) => abilityActive(state, id));
  const activeColor = activeAbility ? ABILITY_LOOK[activeAbility].color : null;
  const breath = dragonBreathArt(state.element);

  // Sprites scale with the stage so they fill it on any phone.
  const groundHeight = height * 0.08;
  const fightHeight = height * 0.62; // room below the HUD
  const baseSize = Math.min(fightHeight * 0.95, width * 0.46);
  const dragonSize = baseSize * art.scale;
  const sideMargin = width * 0.03;
  // Companions: at the dragon's feet, only once they have a level. They grow
  // (hatchling -> drake -> young dragon) with Rebirth depth.
  const growth = companionGrowth(state.depth);
  const companionSize = baseSize * 0.34 * growth.scale;
  const fighters = clutchMates(state.element).filter((el) => companionLevel(state, el) > 0);

  // ---- The wave: alive enemies, front (rank 0) nearest the dragon ----
  const front = waveFront(state);
  const wave = currentWave(state);
  const waveSize = wave.size;
  const waveStart = wave.start; // index in the stage of this wave's first enemy
  const lastKill = stageKills(state.stage, state.depth) - 1;
  const shielded = shieldUp(state);
  const maxHp = waveEnemyHp(state);
  const laneLeft = sideMargin + dragonSize * 0.78;
  const laneRight = width - sideMargin;
  const slots: Slot[] = [];
  for (let i = front; i < waveSize; i += 1) {
    const rank = i - front;
    const enemyLook = enemyFor(floor, state.stage, waveStart + i, state.tier, waveStart + i === lastKill);
    // Floor 1 critters are drawn small (the boss a bit bigger) so they read as weak;
    // enemies further back are drawn a little smaller, for depth.
    // A Giant or Zone Guardian is one big enemy, drawn big.
    const big = wave.guardian ? 1.25 : wave.trait === "giant" ? 1.1 : 1;
    const scale0 = (enemyLook.cute ? (enemyLook.stageEnd ? 0.6 : 0.44) : enemyLook.stageEnd ? 0.8 : 0.6) * big;
    const size = baseSize * scale0 * (1 - rank * 0.06);
    const spacing = waveSize > 1 ? Math.max(22, (laneRight - laneLeft - baseSize * 0.5) / (waveSize - 1)) : 0;
    const x = Math.min(laneRight - size, laneLeft + rank * spacing);
    slots.push({
      key: `${state.depth}:${state.tier}:${state.stage}:${waveStart + i}`,
      i,
      rank,
      look: enemyLook,
      x,
      bottom: groundHeight + rank * 9,
      size,
      hpRatio: Math.max(0, Math.min(1, currentEnemyHp(state, i) / maxHp)),
      elite: wave.trait
    });
  }
  const frontSlot = slots[0];
  const zoneBg = zoneBackground(floor, state.stage);
  const guardianBeaten = (state.stats.guardiansBeaten ?? []).includes(zoneKey(floor, zoneOf(state.stage)));

  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [goldText, setGoldText] = useState("");
  const [damageFloats, setDamageFloats] = useState<DamageFloat[]>([]);
  const [hit, setHit] = useState<{ id: number; kind: AttackKind } | null>(null);
  const floatId = useRef(0);

  const lunge = useRef(new Animated.Value(0)).current; // Claw
  const twist = useRef(new Animated.Value(0)).current; // Tail Swipe
  const breathPulse = useRef(new Animated.Value(0)).current; // Breath
  const goldFloat = useRef(new Animated.Value(0)).current;
  const evolveFlash = useRef(new Animated.Value(0)).current;
  const dragonPop = useRef(new Animated.Value(1)).current;
  const idleBob = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current; // stage-end enemy fell
  const hurt = useRef(new Animated.Value(0)).current; // the dragon took a big hit
  const knocked = useRef(new Animated.Value(0)).current; // knocked back a stage
  // Banner over the fight: knocked back, or a new zone reached.
  const [banner, setBanner] = useState<{ title: string; text: string; zone: boolean }>({ title: "", text: "", zone: false });
  const lastHpRatio = useRef(1);

  const prev = useRef({ killId: lastKills?.id ?? 0, tier: state.tier, stage: state.stage, slots });
  // Animation callbacks read the newest state, not the one from when they started.
  const latest = useRef(state);
  latest.current = state;

  // Animation lengths follow the real fight speed, never longer than one attack.
  const attackIntervalMs = 1000 / attacksPerSecond(state);
  const swingMs = clampMs(attackIntervalMs * 0.8, 160, 420);

  function addDamageFloat(text: string, kind: AttackKind, crit = false) {
    floatId.current += 1;
    const f = { id: floatId.current, text: crit ? `${text}!` : text, kind, crit, x: (Math.random() - 0.5) * 40 };
    setDamageFloats((list) => [...list.slice(-(MAX_DAMAGE_FLOATS - 1)), f]);
  }

  function playAttack(kind: AttackKind) {
    const s = latest.current;
    cue(kind);
    const anim = kind === "breath" ? breathPulse : kind === "tail" ? twist : lunge;
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: kind === "breath" ? swingMs * 1.2 : swingMs, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    // Crits are shown, not simulated: the fight uses the average (critMultiplier),
    // so a shown hit is the average / that, or a crit's share of it.
    const avg = critMultiplier(s);
    const crit = Math.random() < gearStat(s, "critChance");
    const shown = (x: number) => formatNumber(crit ? (x / avg) * (1 + IDLE_CONFIG.gear.baseCritDamage + gearStat(s, "critDamage")) : x / avg);
    if (kind === "breath") addDamageFloat(shown(abilityActive(s, "inferno") ? Math.max(breathDamage(s), clawDamage(s)) : breathDamage(s)), kind, crit);
    else if (kind === "tail") addDamageFloat(`${shown(tailDamage(s))} ×${IDLE_CONFIG.combat.tailTargets}`, kind, crit);
    else if (shieldUp(s)) addDamageFloat("Blocked", kind);
    else addDamageFloat(shown(currentWave(s).trait === "armored" ? clawDamage(s) * IDLE_CONFIG.elites.armoredClaw + assistDamage(s) : damagePerHit(s)), kind, crit);
  }

  // ---- React to attacks, kills and Evolve ----
  useEffect(() => {
    const p = prev.current;
    const killId = lastKills?.id ?? 0;
    const aliveKeys = new Set(slots.map((s) => s.key));

    if (state.tier !== p.tier) {
      // Evolve: flash, then the new tier sprite pops in. A fresh wave charges in.
      evolveFlash.setValue(1);
      dragonPop.setValue(0.4);
      Animated.parallel([
        Animated.timing(evolveFlash, { toValue: 0, duration: 900, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.spring(dragonPop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true })
      ]).start();
      setGhosts([]);
      setDamageFloats([]);
    } else {
      // Enemies that were on screen and aren't any more fell: leave a ghost to play the fall.
      const fallen = p.slots.filter((s) => !aliveKeys.has(s.key));
      if (fallen.length > 0) {
        setGhosts((list) => [...list, ...fallen.slice(0, 8).map((s) => ({ key: `${s.key}:${killId}`, look: s.look, x: s.x, bottom: s.bottom, size: s.size }))].slice(-8));
      }
      if (killId !== p.killId && lastKills) {
        if (lastKills.defeats > 0) {
          setBanner({ title: "Knocked back!", text: `Farming stage ${state.stage} for now`, zone: false });
          knocked.setValue(0);
          Animated.timing(knocked, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true }).start();
          setGhosts([]);
        } else if (state.tier === p.tier && zoneOf(state.stage) > zoneOf(p.stage)) {
          // A new zone: its name, and where its guardian waits.
          const z = zoneOf(state.stage);
          setBanner({ title: zoneName(floor, z), text: `Zone ${z + 1} · Guardian at stage ${zoneStages(z).guardian}`, zone: true });
          knocked.setValue(0);
          Animated.timing(knocked, { toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: true }).start();
        }
        if (lastKills.attacks > 0 && lastKills.lastAttack) {
          playAttack(lastKills.lastAttack);
          setHit({ id: killId, kind: lastKills.lastAttack });
        }
        if (lastKills.kills > 0) {
          // A stage-end enemy fell (the stage moved on): coin chime. Otherwise a soft thump.
          const bossFell = state.stage !== p.stage;
          cue(bossFell ? "stageClear" : "kill");
          if (bossFell) {
            shake.setValue(0);
            Animated.timing(shake, { toValue: 1, duration: 360, easing: Easing.linear, useNativeDriver: true }).start();
          }
          setGoldText(`+${formatNumber(lastKills.gold)}${lastKills.kills > 1 ? `  ×${lastKills.kills}` : ""}`);
          goldFloat.setValue(0);
          Animated.timing(goldFloat, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
        }
      }
    }

    // A noticeable chunk of HP lost since the last update: the dragon flinches.
    const ratio = dragonHp(state) / dragonMaxHp(state);
    if (ratio < lastHpRatio.current - 0.04) {
      hurt.setValue(0);
      Animated.timing(hurt, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    }
    lastHpRatio.current = ratio;
    prev.current = { killId, tier: state.tier, stage: state.stage, slots };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKills?.id, state.tier, state.stage, state.killsInStage]);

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

  // ---- Motion curves ----
  const lungeX = lunge.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, width * 0.1, 0] });
  const recoilX = breathPulse.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, -width * 0.02, 0] });
  const twistDeg = twist.interpolate({ inputRange: [0, 0.35, 1], outputRange: ["0deg", "-24deg", "0deg"] });
  const twistX = twist.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, width * 0.04, 0] });
  const bobY = idleBob.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const shakeX = shake.interpolate({ inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1], outputRange: [0, -7, 6, -4, 2, 0] });
  const shakeY = shake.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 3, -2, 1, 0] });
  const hurtX = hurt.interpolate({ inputRange: [0, 0.3, 0.65, 1], outputRange: [0, -8, 3, 0] });
  const knockOpacity = knocked.interpolate({ inputRange: [0, 0.08, 0.8, 1], outputRange: [0, 1, 1, 0] });
  const knockScale = knocked.interpolate({ inputRange: [0, 0.08, 0.2, 1], outputRange: [0.7, 1.1, 1, 1] });
  const hpRatio = Math.max(0, Math.min(1, dragonHp(state) / dragonMaxHp(state)));
  const lastSlot = slots[slots.length - 1];
  const breathLeft = sideMargin + dragonSize * 0.7;
  const breathWidth = Math.max(60, (lastSlot ? lastSlot.x + lastSlot.size * 0.8 : laneRight) - breathLeft);
  const breathOpacity = breathPulse.interpolate({ inputRange: [0, 0.12, 0.75, 1], outputRange: [0, 1, 0.9, 0] });
  const breathX = breathPulse.interpolate({ inputRange: [0, 1], outputRange: [-breathWidth * 0.3, 0] });
  const breathScaleX = breathPulse.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.3, 1, 1.04] });
  const swooshOpacity = twist.interpolate({ inputRange: [0, 0.2, 0.7, 1], outputRange: [0, 0.95, 0.6, 0] });
  const swooshScale = twist.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.4, 1, 1.08] });
  const goldY = goldFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -48] });
  const goldOpacity = goldFloat.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] });
  const tailReach = slots.slice(0, IDLE_CONFIG.combat.tailTargets);
  const swooshRight = tailReach.length ? Math.max(...tailReach.map((s) => s.x + s.size)) : laneLeft + baseSize;
  const frontSize = frontSlot?.size ?? baseSize * 0.6;
  const frontX = frontSlot?.x ?? laneLeft;

  return (
    <Animated.View style={[styles.scene, { width, height }, { transform: [{ translateX: shakeX }, { translateY: shakeY }] }]}>
      <ImageBackground source={zoneBg.image} resizeMode="cover" style={StyleSheet.absoluteFill}>
        <View style={[styles.shade, zoneBg.shade > 0 && { backgroundColor: `rgba(4,3,10,${0.18 + zoneBg.shade})` }]} />
      </ImageBackground>

      {/* Top: floor badges in the corners, front enemy name + HP + kill row in the middle */}
      <View style={styles.hud}>
        <View style={styles.hudTop}>
          <View style={styles.badge}>
            <Text style={styles.badgeKicker}>FLOOR {floorIndex + 1}</Text>
            <Text style={styles.badgeText}>{FLOOR_LABEL[floor]}</Text>
          </View>
          <View style={styles.enemyBlock}>
            <View style={styles.enemyNameRow}>
              {frontSlot?.look.stageEnd ? <GameIcon name="skull" size={16} /> : null}
              <Text style={styles.enemyName} numberOfLines={1}>
                {frontSlot ? frontSlot.look.name : "—"}
                {slots.length > 1 ? <Text style={styles.enemyMore}>{`  +${slots.length - 1}`}</Text> : null}
              </Text>
            </View>
            <View style={styles.hpTrack}>
              <View style={[styles.hpFill, { width: `${(frontSlot?.hpRatio ?? 0) * 100}%` }]} />
            </View>
            <Text style={styles.hpText}>
              {formatNumber(Math.ceil(frontSlot ? currentEnemyHp(state, frontSlot.i) : 0))} / {formatNumber(Math.ceil(maxHp))}
              {state.element ? <Text style={[styles.statusTag, { color: SIGNATURE[state.element].color }]}>{`  · ${STATUS_WORD[state.element]}`}</Text> : null}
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
          <Text style={styles.zoneText}>{`  ·  ${zoneName(floor, zoneOf(state.stage))}`}</Text>
          {state.depth > 0 ? `  ·  Depth ${state.depth}` : ""}
          {/* Knocked back: repeating this stage until the next one is survivable. */}
          {state.retreated ? <Text style={styles.farmingText}>{"  ·  Farming"}</Text> : null}
        </Text>
        {wave.guardian ? (
          <Text style={[styles.eliteText, { color: "#ffd25e" }]}>
            Zone Guardian
            {guardianBeaten ? " · beaten before" : ` · first clear: +${guardianReward(zoneOf(state.stage)).ore} Ore, +${guardianReward(zoneOf(state.stage)).shards} Shards`}
          </Text>
        ) : null}
        {wave.trait ? (
          <Text style={[styles.eliteText, { color: ELITE_LOOK[wave.trait].color }]}>
            Elite: {ELITE_LOOK[wave.trait].name} · {ELITE_LOOK[wave.trait].note}
            {wave.trait === "shielded" && !shielded ? " (broken)" : ""}
          </Text>
        ) : null}
      </View>

      {/* The wave, back enemies first so the front one draws on top */}
      {[...slots].reverse().map((s) => (
        <WaveEnemy
          key={s.key}
          slot={s}
          enterFrom={width + 20}
          enterDelay={(s.rank + 1) * 70}
          moveMs={clampMs(attackIntervalMs * 0.9, 220, 520)}
          hit={hit && (hit.kind === "breath" || (hit.kind === "tail" && s.rank < IDLE_CONFIG.combat.tailTargets) || s.rank === 0) ? hit.id : 0}
          hitKind={hit?.kind ?? "claw"}
          shield={shielded}
        />
      ))}
      {ghosts.map((g) => (
        <FallingEnemy key={g.key} ghost={g} onDone={() => setGhosts((list) => list.filter((x) => x.key !== g.key))} />
      ))}

      {/* Breath, from the dragon across the whole wave */}
      {breath ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.breath,
            { left: breathLeft, width: breathWidth, bottom: groundHeight + dragonSize * 0.22, height: Math.min(150, dragonSize * 0.6) },
            { opacity: breathOpacity, transform: [{ translateX: breathX }, { scaleX: breathScaleX }] }
          ]}
        >
          <Image source={breath} resizeMode="stretch" style={styles.fill} />
        </Animated.View>
      ) : null}

      {/* Tail Swipe: a white arc sweeping over the front enemies */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swoosh,
          { left: laneLeft - baseSize * 0.12, width: swooshRight - laneLeft + baseSize * 0.2, bottom: groundHeight + frontSize * 0.15, height: frontSize * 0.75 },
          { opacity: swooshOpacity, transform: [{ scaleX: swooshScale }] }
        ]}
      />

      {/* Companions: front row at the dragon's feet, hop forward with each attack (staggered) */}
      {fighters.map((el, i) => {
        const peak = 0.3 + i * 0.08;
        const hopX = lunge.interpolate({ inputRange: [0, peak, 1], outputRange: [0, width * 0.06, 0] });
        const hopY = lunge.interpolate({ inputRange: [0, peak, 1], outputRange: [0, -companionSize * 0.12, 0] });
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
          {
            transform: [{ translateX: lungeX }, { translateX: recoilX }, { translateX: twistX }, { translateX: hurtX }, { translateY: bobY }, { rotate: twistDeg }, { scale: dragonPop }]
          }
        ]}
      >
        {/* Dragon and Ancient forms reuse Young art: a glow in the form's color sets
            them apart. An active ability glows in its own color, at any tier. */}
        {state.tier >= 3 || activeColor ? (
          // Stacked faint rings fake a soft glow (shadows don't blur the same on every platform).
          [0.62, 0.8, 1].map((r) => (
            <View
              key={r}
              pointerEvents="none"
              style={[
                styles.aura,
                { width: dragonSize * 0.8 * r, height: dragonSize * 0.8 * r, marginLeft: (-dragonSize * 0.8 * r) / 2, marginTop: (-dragonSize * 0.8 * r) / 2 },
                { backgroundColor: activeColor ?? look.color, opacity: activeColor ? 0.16 : state.tier >= 4 ? 0.13 : 0.09 }
              ]}
            />
          ))
        ) : null}
        <DragonImage element={dragonElement(state.element)} stage={art.stage} dragonClass={look.dragonClass} path={look.path} size={dragonSize} style={styles.faceRight} />
      </Animated.View>

      {/* Damage numbers over the front of the wave */}
      {damageFloats.map((f) => (
        <FloatingNumber
          key={f.id}
          text={f.text}
          color={f.crit ? "#ffe14d" : f.kind === "breath" ? "#ffc46b" : f.kind === "tail" ? "#d9c8ff" : "#fff"}
          style={[{ left: frontX + frontSize * 0.2 + f.x, bottom: groundHeight + frontSize * 0.85 }, f.crit && styles.critText]}
          onDone={() => setDamageFloats((list) => list.filter((g) => g.id !== f.id))}
        />
      ))}

      {/* Gold from kills */}
      {goldText ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.goldFloat, { left: frontX + frontSize * 0.1, bottom: groundHeight + frontSize + 26 }, { opacity: goldOpacity, transform: [{ translateY: goldY }] }]}
        >
          <GoldIcon size={18} />
          <Text style={styles.gold}>{goldText}</Text>
        </Animated.View>
      ) : null}

      {/* Knocked back a stage */}
      <Animated.View pointerEvents="none" style={[styles.knock, banner.zone && styles.zoneBanner, { opacity: knockOpacity, transform: [{ scale: knockScale }] }]}>
        <Text style={[styles.knockTitle, banner.zone && styles.zoneTitle]}>{banner.title}</Text>
        <Text style={styles.knockText}>{banner.text}</Text>
      </Animated.View>

      {/* Evolve flash */}
      <Animated.View pointerEvents="none" style={[styles.flash, { opacity: evolveFlash }]} />
      {/* Dragon HP for this wave (it heals fully between waves) */}
      <View style={styles.dragonHp} pointerEvents="none" accessibilityLabel={`Dragon HP ${Math.round(hpRatio * 100)}%`}>
        <GameIcon name="heart" size={12} />
        <View style={styles.dragonHpTrack}>
          <View style={[styles.dragonHpFill, { width: `${hpRatio * 100}%`, backgroundColor: hpRatio > 0.5 ? "#6fe39a" : hpRatio > 0.25 ? "#ffd25e" : "#ff6b7d" }]} />
        </View>
      </View>
      <Text style={styles.tier}>{currentFormName(state)}</Text>
    </Animated.View>
  );
}

/** One enemy of the wave: charges in when it first appears, steps forward as the ones ahead fall, flinches when hit. */
function WaveEnemy({
  slot,
  enterFrom,
  enterDelay,
  moveMs,
  hit,
  hitKind,
  shield
}: {
  slot: Slot;
  enterFrom: number;
  enterDelay: number;
  moveMs: number;
  hit: number;
  hitKind: AttackKind;
  shield: boolean;
}) {
  const x = useRef(new Animated.Value(enterFrom)).current;
  const flinch = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const mounted = useRef(false);

  useEffect(() => {
    const first = !mounted.current;
    mounted.current = true;
    Animated.parallel([
      Animated.timing(x, { toValue: slot.x, duration: first ? moveMs * 1.6 : moveMs, delay: first ? enterDelay : 0, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      // A little hop while charging in / stepping up.
      Animated.sequence([
        Animated.delay(first ? enterDelay : 0),
        Animated.timing(hop, { toValue: 1, duration: (first ? moveMs * 1.6 : moveMs) / 2, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0, duration: (first ? moveMs * 1.6 : moveMs) / 2, easing: Easing.in(Easing.quad), useNativeDriver: true })
      ])
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot.x]);

  // The kind of the hit being played (kept until the next hit, so a re-render doesn't swap it).
  const [shownKind, setShownKind] = useState<AttackKind>(hitKind);
  useEffect(() => {
    if (!hit) return;
    setShownKind(hitKind);
    flinch.setValue(0);
    Animated.timing(flinch, { toValue: 1, duration: hitKind === "breath" ? 420 : hitKind === "tail" ? 360 : 280, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hit]);

  // Claw: a small knock-back and three slash marks. Tail Swipe: a big shove
  // with a tilt. Breath: an orange glow over the whole enemy.
  const push = shownKind === "tail" ? 26 : shownKind === "breath" ? 6 : 12;
  const recoil = flinch.interpolate({ inputRange: [0, 0.25, 0.6, 1], outputRange: [0, push, -push / 3, 0] });
  const tilt = flinch.interpolate({ inputRange: [0, 0.25, 0.6, 1], outputRange: ["0deg", shownKind === "tail" ? "12deg" : "0deg", "-3deg", "0deg"] });
  const flash = flinch.interpolate({ inputRange: [0, 0.1, 0.5, 1], outputRange: [0, 0.9, 0.3, 0] });
  const flashScale = flinch.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.3] });
  const glow = flinch.interpolate({ inputRange: [0, 0.15, 0.6, 1], outputRange: [0, 0.6, 0.35, 0] });
  const slashOpacity = flinch.interpolate({ inputRange: [0, 0.08, 0.5, 1], outputRange: [0, 1, 0.6, 0] });
  const slashScale = flinch.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.2, 1, 1.05] });
  const hopY = hop.interpolate({ inputRange: [0, 1], outputRange: [0, -slot.size * (slot.look.cute ? 0.18 : 0.08)] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.sprite,
        { left: 0, bottom: slot.bottom, width: slot.size, height: slot.size, zIndex: 2 },
        { transform: [{ translateX: x }, { translateX: recoil }, { translateY: hopY }, { rotate: tilt }] }
      ]}
    >
      {/* Elite: a ring in the trait's color under the enemy; Shielded adds a bubble until broken */}
      {slot.elite ? (
        <View style={[styles.eliteRing, { width: slot.size * 0.8, height: slot.size * 0.2, borderRadius: slot.size * 0.4, borderColor: ELITE_LOOK[slot.elite].color }]} />
      ) : null}
      <Image source={slot.look.image} resizeMode="contain" style={styles.fill} />
      {slot.elite === "shielded" && shield ? (
        <View style={[styles.shield, { width: slot.size * 0.9, height: slot.size * 0.9, borderRadius: slot.size * 0.45 }]} />
      ) : null}
      {shownKind === "breath" ? (
        <Animated.View
          style={[styles.impact, styles.burn, { width: slot.size * 0.9, height: slot.size * 0.8, borderRadius: slot.size * 0.4 }, { opacity: glow }]}
        />
      ) : (
        <Animated.View
          style={[
            styles.impact,
            { width: slot.size * 0.5, height: slot.size * 0.5, borderRadius: slot.size * 0.25, backgroundColor: "rgba(255,255,255,0.35)" },
            { opacity: flash, transform: [{ scale: flashScale }] }
          ]}
        />
      )}
      {shownKind === "claw" ? (
        <Animated.View style={[styles.impact, styles.slashBox, { width: slot.size * 0.5, height: slot.size * 0.5 }, { opacity: slashOpacity, transform: [{ scale: slashScale }] }]}>
          {[-1, 0, 1].map((k) => (
            <View key={k} style={[styles.slash, { height: slot.size * 0.5, marginHorizontal: slot.size * 0.025, transform: [{ translateY: k * slot.size * 0.03 }, { rotate: "28deg" }] }]} />
          ))}
        </Animated.View>
      ) : null}
      <View style={[styles.miniTrack, { width: slot.size * 0.55 }]}>
        <View style={[styles.miniFill, { width: `${slot.hpRatio * 100}%` }, slot.look.stageEnd && styles.miniFillBoss]} />
      </View>
    </Animated.View>
  );
}

/** An enemy that just fell: drops, shrinks and fades where it stood. */
function FallingEnemy({ ghost, onDone }: { ghost: Ghost; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const opacity = t.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] });
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [0, ghost.size * 0.12] });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.sprite,
        { left: ghost.x, bottom: ghost.bottom, width: ghost.size, height: ghost.size, zIndex: 2 },
        { opacity, transform: [{ translateY: y }, { scale }] }
      ]}
    >
      <Image source={ghost.look.image} resizeMode="contain" style={styles.fill} />
    </Animated.View>
  );
}

function FloatingNumber({ text, color, style, onDone }: { text: string; color: string; style: object | Array<object | false>; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [0, -46] });
  const scale = t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.2, 1] });
  const opacity = t.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.Text pointerEvents="none" style={[styles.damage, style, { color, opacity, transform: [{ translateY: y }, { scale }] }]}>
      {text}
    </Animated.Text>
  );
}

function KillRow({ state }: { state: IdleState }) {
  const sizes = stageWaves(state.stage, state.depth);
  const total = sizes.reduce((a, b) => a + b, 0);
  const starts = sizes.map((_, w) => sizes.slice(0, w).reduce((a, b) => a + b, 0));
  const eliteStart = currentWave({ ...state, killsInStage: total - 1 }).trait ? starts[starts.length - 1] : Infinity;
  const eliteColor = eliteStart < Infinity ? ELITE_LOOK[currentWave({ ...state, killsInStage: total - 1 }).trait as EliteTrait].color : undefined;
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
              isLast && current && styles.killDotBossCurrent,
              // Elite wave: outlined in its trait's color.
              i >= eliteStart && !isLast && { borderColor: eliteColor },
              // A small gap between the waves.
              i > 0 && starts.includes(i) && styles.killDotWaveGap,
              total > 10 && styles.killDotSmall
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
  enemyMore: { color: c.muted, fontSize: 12, fontWeight: "800" },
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
  statusTag: { fontSize: 10, fontWeight: "900" },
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
  killDotWaveGap: { marginLeft: 8 },
  killDotSmall: { width: 12, height: 12, borderRadius: 6 },
  enemyNameRow: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%" },
  badgeKickerRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  stageText: { color: c.muted, fontSize: 11, fontWeight: "700", ...shadow },
  sprite: { position: "absolute" },
  faceRight: { transform: [{ scaleX: -1 }] },
  burn: { top: "12%", backgroundColor: "rgba(255,120,40,0.75)", shadowColor: "#ff7a2a", shadowOpacity: 0.9, shadowRadius: 16 },
  slashBox: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  slash: { width: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.95)", shadowColor: "#fff", shadowOpacity: 0.8, shadowRadius: 4 },
  impact: { position: "absolute", alignSelf: "center", top: "28%" },
  miniTrack: {
    position: "absolute",
    top: -6,
    alignSelf: "center",
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(0,0,0,0.65)",
    overflow: "hidden"
  },
  miniFill: { height: "100%", backgroundColor: "#ff7d93" },
  miniFillBoss: { backgroundColor: "#ff3d5e" },
  breath: { position: "absolute", zIndex: 4 },
  swoosh: {
    position: "absolute",
    zIndex: 4,
    borderTopWidth: 6,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: "rgba(240,232,255,0.95)",
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999
  },
  damage: { position: "absolute", zIndex: 7, fontWeight: "900", fontSize: 20, ...shadow },
  goldFloat: { position: "absolute", zIndex: 6, flexDirection: "row", alignItems: "center", gap: 5 },
  gold: { color: c.gold, fontWeight: "900", fontSize: 20, ...shadow },
  flash: { ...StyleSheet.absoluteFill, backgroundColor: "#fff8ef", zIndex: 10 },
  aura: { position: "absolute", left: "50%", top: "58%", borderRadius: 999 },
  critText: { fontSize: 24 },
  zoneText: { color: "#d8c9a0" },
  zoneTitle: { color: "#ffd98a" },
  zoneBanner: { backgroundColor: "rgba(20,14,4,0.85)", borderColor: "#ffd25e" },
  eliteText: { fontSize: 10, fontWeight: "800", marginTop: 1, ...shadow },
  eliteRing: { position: "absolute", bottom: "2%", alignSelf: "center", borderWidth: 2, opacity: 0.9 },
  shield: { position: "absolute", alignSelf: "center", top: "5%", borderWidth: 2, borderColor: "rgba(111,211,255,0.9)", backgroundColor: "rgba(111,211,255,0.18)" },
  dragonHp: { position: "absolute", bottom: 24, left: 10, flexDirection: "row", alignItems: "center", gap: 4, zIndex: 5 },
  dragonHpTrack: { width: 84, height: 6, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.6)", overflow: "hidden" },
  dragonHpFill: { height: "100%" },
  knock: { position: "absolute", top: "52%", alignSelf: "center", alignItems: "center", paddingVertical: 8, paddingHorizontal: 16, borderRadius: 14, backgroundColor: "rgba(40,8,16,0.82)", borderWidth: 1, borderColor: "#ff6b7d", zIndex: 9 },
  knockTitle: { color: "#ff8f9c", fontSize: 18, fontWeight: "900" },
  knockText: { color: c.text, fontSize: 12, fontWeight: "700" },
  farmingText: { color: "#7be0c0", fontWeight: "800" },
  tier: { position: "absolute", bottom: 6, left: 10, color: c.text, fontSize: 11, fontWeight: "800", opacity: 0.85, zIndex: 5, ...shadow }
});
