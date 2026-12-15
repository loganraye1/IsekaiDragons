// The battle stage. Purely a view: it watches the idle state and plays
// animations when attacks and kills happen. It never decides a hit or a kill:
// useIdleLoop does, from real elapsed time, so the visuals can't drift from
// the math (idleCombat).
//
// Layout: floor badges in the top corners (current floor, next floor locked),
// the front enemy's name + HP bar, the kill progress row. Below, a lane runs
// from the crest of the path down to the dragon at the bottom. The crowd being
// fought surrounds it: up to 8 in a melee ring (lunging at it; the front one,
// straight ahead, is the Claw's target), any more that have arrived shooting
// from just behind the ring. The rest of the stage is still coming down the
// path, tiny at the crest and growing as it nears, the boss at the back.
// Attacks: Claw (a lunge up at the front enemy), Tail Swipe (a sweep round the
// ring), Breath (fired up the lane through the whole crowd).

import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, AppState, Easing, Image, ImageBackground, PixelRatio, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path } from "react-native-svg";
import DragonImage from "../components/DragonImage";
import { auraColor } from "./idleEvents";
import { uiTheme } from "../constants/theme";
import { IDLE_CONFIG, MAX_TIER, type EliteTrait, type JewelId, type VaultFloor } from "./idleConfig";
import { jewelGain } from "./idleTreasure";
import JewelIcon from "./ui/JewelIcon";
import { SIGNATURE } from "./idleElements";
// The front enemy's status from the dragon's signature effect.
const STATUS_WORD = { fire: "Burning", water: "Frozen", earth: "Cracked", light: "Dazzled", dark: "Poisoned" } as const;
import { gearStat } from "./idleGear";
import { arriveTime, breathEveryOf, crowdSide, inBreathCone, type AttackKind } from "./idleCombat";
import { RANGED_ENEMIES, VARIANTS } from "./idleRoster";
import { type LaneProp, laneGroundArt } from "../constants/laneArt";
import { dragonLevel } from "./idleTalents";
import {
  waveAt,
  abilityActive,
  assistDamage,
  attacksPerSecond,
  breathDamage,
  clawDamage,
  clutchMates,
  companionGrowth,
  companionLevel,
  crowdAround,
  loadout,
  currentEnemyHp,
  waveEnemyHp,
  killTime,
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
import { BreathFx, ClawFx, TailFx, fxPalette } from "./ui/AttackFx";
import SpriteSheet from "./ui/SpriteSheet";
import EnemyDeath, { type DeathStyle, type EnemyDeathInfo } from "./ui/EnemyDeath";
import { SceneryBack, SceneryFlanks, sceneryArt } from "./ui/LaneScenery";
import { bandBend, bendAt, type BendGeom } from "./pathBend";
import { enemySheets } from "../constants/spriteSheets";
import GoldIcon from "./ui/GoldIcon";
import { ABILITY_LOOK } from "./ui/AbilityBar";
import { currentFormName } from "./idleForms";
import { dragonBackArt, dragonSheet, dragonLook, dragonElement, enemyFor, tierArt, zoneBackground, type IdleEnemyLook } from "./idleVisuals";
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

// value: the number shown (null for a word like "Blocked"); quick hits of one kind
// merge into the float still rising (bump counts merges, at: when it last grew).
type DamageFloat = { id: number; text: string; x: number; kind: AttackKind; crit?: boolean; value: number | null; suffix: string; bump: number; at: number };
// Hits of the same kind this close together add up into one number.
const MERGE_MS = 380;
// The dragon's HP below this share: the edges of the fight pulse red.
const LOW_HP = 0.3;
// Where an enemy stands in the lane: its center x, its feet (from the stage
// bottom), its drawn size at full scale (box) and its distance scale.
type Place = { cx: number; feet: number; box: number; s: number };
// One that just fell, playing its death (ui/EnemyDeath).
type Ghost = EnemyDeathInfo & { key: string };
// x, y: where the coins burst from (y measured up from the bottom of the fight).
type CoinBurstInfo = { key: string; x: number; y: number; n: number };
// One enemy in the lane: in the wave being fought (rank 0 = the front one), or marching up behind.
// d: how far up the lane (0 = front, 1 = the far end); heavy: a stage boss, Zone Guardian or Giant (stomps).
// around: in the melee ring round the dragon, shooting from range just behind it, or still coming (null).
// eta: ms until it reaches its spot by the dragon (walking in on the rules' schedule); ranged: a kind that shoots from range.
// dash: walks partway in, crouches, then dashes the rest (Swift elites and the quick kinds; same arrival time).
type Slot = Place & { key: string; i: number; rank: number; look: IdleEnemyLook; hpRatio: number; elite: EliteTrait | null; inWave: boolean; d: number; heavy: boolean; around: "melee" | "ranged" | null; eta: number | null; ranged: boolean; crowd: boolean; boss: boolean; dash: boolean };

// How each enemy moves on the march (pure look; the fight doesn't care).
type Gait = "walk" | "hop" | "fly" | "stomp";
const FLYERS = new Set([
  "gleam-moth", "willow-wisp", "sky-manta", "shade-wisp", "ashwing-phoenix",
  "bubble-jelly", "ember-imp", "lantern-owl", "sunflare-gryphon", "seraph-warden", "tideglass-queen", "flame-djinn", "bone-gargoyle",
  "cute-fire-ember-bat", "cute-water-bubble-tadpole"
]);
const HOPPERS = new Set(["bouncy-slime", "lava-toad"]);
function gaitOf(look: IdleEnemyLook, heavy: boolean): Gait {
  if (FLYERS.has(look.key)) return "fly";
  if (look.cute || HOPPERS.has(look.key)) return "hop";
  return heavy ? "stomp" : "walk";
}
/** A steady 0.85..1.15 per enemy, so a group doesn't move in lockstep. */
function jitter(key: string) {
  let h = 0;
  for (let k = 0; k < key.length; k += 1) h = (h * 31 + key.charCodeAt(k)) | 0;
  return 0.85 + ((h >>> 0) % 1000) / 1000 * 0.3;
}
// Enemy behaviour (pure look: the fight's numbers and arrival times don't change).
// Quick kinds that walk partway in, crouch, then dash the rest (as do Swift elites).
const CHARGERS = new Set(["cinder-hound", "gloom-hound", "quartz-stag", "briar-boar"]);
// The dash: the crouch before it and the dash itself, in ms; it sets off from this share of the way in.
const DASH_CROUCH_MS = 240;
const DASH_MS = 280;
const DASH_FROM = 0.5;
// Ranged kinds hang back this far out (in melee-ring radii), shooting, until they're among the
// ones a Tail Swipe reaches; then they step in, so the dragon's melee only ever hits enemies at it.
const STANDOFF_R = 1.25;
// One stride of the march clock (two steps of a walk, one hop, one stomp).
const STRIDE_MS = 900;
// Below this many seconds per kill, waves fall faster than anyone could walk in: they rush in instead.
const RUSH_KILL_SECONDS = 0.45;
// The ones arriving within this many seconds are already walking down to the dragon (the rest are further out).
const WALK_SECONDS = 5;
// The swarm round the dragon: a crowd member's side (crowdSide, -1..1) is this
// many degrees round from straight up the path, so the crowd wraps the dragon's
// sides and down past it. The Breath aims by the same measure.
const SWARM_ARC = 150;
// The landmarks beside the path repeat every this many ground strips.
const LANDMARK_LOOP = 6;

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
  // The dragon seen from behind (new lane art) where it exists; otherwise the side view, turned to face right.
  const backArt = dragonBackArt(state.element, state.tier, state.tier > 0 ? look.dragonClass : undefined, state.tier > 1 ? look.path : undefined);

  // ---- The lane. Sprites scale with the stage so they fill it on any phone. ----
  const groundHeight = height * 0.03;
  const baseSize = Math.min(height * 0.34, width * 0.42);
  const dragonSize = baseSize * art.scale;
  const sideMargin = width * 0.03;
  const laneCx = width / 2;
  // The front enemy stands just over the dragon's head (higher for the back view,
  // whose head is at the top of the picture); the farthest marchers under the HUD.
  const frontFeet = groundHeight + dragonSize * (backArt ? 0.8 : 0.6);
  const farFeet = height * 0.7;
  const feetAt = (d: number) => frontFeet + (farFeet - frontFeet) * Math.pow(d, 0.9);
  // Strong perspective: tiny at the crest of the path, full size at the dragon.
  const scaleAt = (d: number) => 1 - 0.86 * Math.pow(d, 0.7);
  // Companions grow (hatchling -> drake -> young dragon) with Rebirth depth.
  const growth = companionGrowth(state.depth);

  const front = waveFront(state);
  const wave = currentWave(state);
  const waveSize = wave.size;
  const shielded = shieldUp(state);
  const maxHp = waveEnemyHp(state);
  const keyAt = (stage: number, i: number) => `${state.depth}:${state.tier}:${stage}:${i}`;
  // The crowd being fought surrounds the dragon: up to tailTargets in a melee ring
  // around it, each in its own spot (any more waiting just behind the one in
  // theirs, shooting). A crowd comes over the crest at the far end when its turn
  // comes and walks the whole way down: tiny at the crest, growing as it nears.
  const fightL = loadout(state);
  const slots: Slot[] = []; // the wave being fought, rank order
  const marchers: Slot[] = []; // everyone in view, the wave included
  const ringCy = groundHeight + dragonSize * 0.42;
  const ringRx = width * 0.36;
  const ringRy = dragonSize * 0.44;
  {
    // eta: ms until it reaches its spot by the dragon (null: already there, or waiting in the pack).
    // stage: the next stage's first crowd, already coming over the hill while the last one is fought.
    // s: its size, where it isn't simply its distance down the path (d).
    // crowd: pressed round the dragon (bouncing at it). hold: the stage boss, looming behind the heap till its turn.
    type Spot = { i: number; cx: number; feet: number; around: "melee" | "ranged" | null; d: number; eta: number | null; stage: number; s?: number; crowd?: boolean };
    const spots: Spot[] = [];
    const around = crowdAround(state);
    const ring = IDLE_CONFIG.combat.tailTargets;
    // Each member of a crowd keeps its place in the crowd all the way in: its
    // side (blob, below) in the clump walking down the path, and the same side
    // in the heap round the dragon, so nobody crosses over or swaps.
    // blob: across the clump (about -1.4..1.4, + is right) and which row (0 = front) for member k of a crowd of size.
    // Its side is the fight's own (crowdSide: spread by the golden ratio), so the Breath's cone hits exactly who it looks like it hits.
    const blob = (_key: string, k: number, size: number) => {
      const wide = size >= 7 ? 4 : 3;
      const row = Math.floor(k / wide);
      return { across: crowdSide(k) * 1.35, row, rows: Math.ceil(size / wide), wide };
    };
    // Where member k of the crowd being fought stands: a swarm pressed up against
    // the dragon all the way round, on its own side. The first eight in stand
    // closest, the rest press into the gaps just behind them (never queued back
    // up the path), stepping in as the ones ahead fall.
    const bossI = stageKills(state.stage, state.depth, state.tier) - 1;
    const tailN = fightL.tailTargets ?? IDLE_CONFIG.combat.tailTargets;
    const spotOf = (k: number) => {
      // One alone (the stage boss, a Giant, a Zone Guardian) comes straight down the middle and stands right in front of the dragon.
      if (wave.size === 1) return { cx: laneCx, feet: ringCy + dragonSize * 0.62, behind: false };
      const key = keyAt(state.stage, wave.start + k);
      const rank = Math.max(0, k - front);
      // A ranged kind keeps its distance, up the path on its own side, shooting, till it's
      // near enough the front that the dragon's melee would reach it: then it steps in.
      const i = wave.start + k;
      if (!wave.guardian && rank >= tailN && RANGED_ENEMIES.has(enemyFor(floor, state.stage, i, state.tier, i === bossI).key)) {
        const back = ((90 - crowdSide(k) * 70 + (jitter(`${key}a`) - 1) * 40) * Math.PI) / 180;
        const r = STANDOFF_R + (jitter(`${key}r`) - 1) * 0.6;
        return { cx: laneCx + ringRx * 0.8 * r * Math.cos(back), feet: ringCy + ringRy * 1.9 * r * Math.sin(back), behind: true };
      }
      const ang = ((90 - crowdSide(k) * SWARM_ARC + (jitter(`${key}a`) - 1) * 30) * Math.PI) / 180;
      const ringNo = rank < 8 ? 0 : rank < 16 ? 1 : 2;
      const r = 0.55 + ringNo * 0.2 + (jitter(`${key}r`) - 1) * 0.4;
      return { cx: laneCx + ringRx * 0.72 * r * Math.cos(ang), feet: ringCy + ringRy * 1.9 * r * Math.sin(ang) + (jitter(`${key}y`) - 1) * dragonSize * 0.2, behind: false };
    };
    // The stage's last enemy (its boss, or a Zone Guardian or Giant in its place)
    // comes in last and on its own: it isn't seen till its turn, then comes
    // straight down the middle to the dragon.
    const bossK = bossI - wave.start;
    const bossHold = (k: number) => k === bossK && k > front;
    const holdD = 0.3;
    const pushHold = (k: number) => spots.push({ i: wave.start + k, cx: laneCx, feet: feetAt(holdD), around: null, d: holdD, eta: null, stage: state.stage });
    for (let r = 0; r < around; r += 1) {
      const k = front + r;
      const i = wave.start + k;
      if (bossHold(k)) {
        pushHold(k);
        continue;
      }
      const { cx, feet, behind } = spotOf(k);
      spots.push({ i, cx, feet, around: behind ? "ranged" : "melee", d: 0, eta: null, stage: state.stage, crowd: !behind });
    }
    // On the way: the crowd being fought charges the last stretch, each reaching
    // its spot right when the rules have it arrive.
    const elapsed = state.waveAttacks * fightL.interval + state.attackTimer;
    let k = front + around;
    for (; k < wave.size; k += 1) {
      const eta = arriveTime(k) - elapsed;
      if (bossHold(k)) {
        pushHold(k);
        continue;
      }
      // Not over the crest yet: they trickle in, each coming into sight when it sets off.
      if (eta > WALK_SECONDS) continue;
      const { cx, feet } = spotOf(k);
      spots.push({ i: wave.start + k, cx, feet, around: null, d: 0.15, eta: Math.max(0, eta) * 1000, stage: state.stage });
    }
    // The rest of the stage is coming too, all at once: the whole stage comes
    // over the crest together and walks slowly down the path, each later crowd
    // a clump of its own, and keeps coming till it has the dragon surrounded:
    // each later crowd a ring further out round the heap being fought, every
    // enemy on its own side. The next stage's enemies only appear once the
    // dragon has cleared this one and flown on.
    const coming: Array<{ i: number; stage: number }> = [];
    for (let j = wave.start + wave.size; j < stageKills(state.stage, state.depth, state.tier); j += 1) {
      // The boss (or a Guardian in its place): unseen before its turn (it used to stand round the heap, off to one side).
      if (j === bossI) {
        if (bossK < wave.size && !spots.some((p) => p.i === j && p.stage === state.stage)) pushHold(bossK);
        continue;
      }
      coming.push({ i: j, stage: state.stage });
    }
    const groups: Array<Array<{ i: number; stage: number }>> = [];
    let groupKey = "";
    for (const c of coming) {
      const w = waveAt(c.stage, state.depth, c.i, state.tier);
      const gk = `${c.stage}:${w.start}`;
      if (gk !== groupKey) groups.push([]);
      groups[groups.length - 1].push(c);
      groupKey = gk;
    }
    // How many rows of the heap being fought are still standing: the outer rings start beyond them.
    const heapRows = Math.max(1, Math.ceil(wave.size / blob("", 0, wave.size).wide) - Math.floor(front / blob("", 0, wave.size).wide));
    let ringOut = 0;
    groups.forEach((members) => {
      const nextStage = members[0].stage !== state.stage;
      members.forEach(({ i, stage }) => {
        // A loose blob, not a parade (the same every time for the same enemy).
        const key = keyAt(stage, i);
        const w = waveAt(stage, state.depth, i, state.tier);
        const b = blob(key, i - w.start, w.size);
        if (nextStage) {
          const dd = Math.min(0.98, 0.62 + (b.row - (b.rows - 1) / 2) * 0.06 + (jitter(`${key}d`) - 1) * 0.8);
          spots.push({ i, cx: laneCx + b.across * width * 0.21 * scaleAt(dd) * 1.6, feet: feetAt(dd), around: null, d: dd, eta: null, stage });
          return;
        }
        // Round the heap, on its own side, a ring further out per crowd (and per row of its crowd).
        const side = Math.max(-1, Math.min(1, b.across / 1.35));
        const ang = ((90 - side * 128 + (jitter(`${key}a`) - 1) * 60) * Math.PI) / 180;
        const out = heapRows + ringOut + b.row * 0.7;
        const r = 0.5 + out * 0.28 + (jitter(`${key}r`) - 1) * 0.9;
        const feet = ringCy + ringRy * 1.9 * r * Math.sin(ang) + out * height * 0.045 + (jitter(`${key}y`) - 1) * dragonSize * 0.6;
        spots.push({ i, cx: laneCx + ringRx * 0.72 * r * Math.cos(ang), feet, around: null, d: 0.15, eta: null, stage, s: Math.min(1.2, 1 + (frontFeet - feet) / height), crowd: true });
      });
      if (!nextStage) ringOut += Math.max(1, members.length > 4 ? 1.4 : 1);
    });
    for (const { i, cx, feet, around: near, d: dd, eta, stage, s: size, crowd } of spots) {
      const here = stage === state.stage;
      const w = waveAt(stage, state.depth, i, state.tier);
      const inWave = here && w.start === wave.start;
      const stageLast = stageKills(stage, state.depth, state.tier) - 1;
      // Nearer than the lane's front (the ring's low sides) is bigger still.
      const s = size ?? (near || eta !== null ? Math.min(1.25, 1 + (frontFeet - feet) / height) : scaleAt(dd));
      const look = enemyFor(floor, stage, i, state.tier, i === stageLast, state.depth);
      // Floor 1 critters are small (the boss a bit bigger); a Giant or Zone Guardian is one big enemy.
      const big = w.guardian ? 1.35 : w.trait === "giant" ? 1.15 : 1;
      // The stage boss towers over its crowd.
      const box = baseSize * (look.cute ? (look.stageEnd ? 0.5 : 0.3) : look.stageEnd ? 0.74 : 0.4) * big;
      const slot: Slot = {
        key: keyAt(stage, i),
        i: i - w.start,
        rank: inWave ? i - wave.start - front : -1,
        look,
        cx,
        feet,
        box,
        s,
        hpRatio: inWave ? Math.max(0, Math.min(1, currentEnemyHp(state, i - wave.start) / maxHp)) : 1,
        elite: w.trait,
        inWave,
        d: dd,
        around: near,
        eta,
        ranged: RANGED_ENEMIES.has(look.key) && !w.guardian,
        dash: inWave && !w.guardian && !look.stageEnd && (w.trait === "swift" || CHARGERS.has(look.key)),
        crowd: !!crowd,
        boss: !!look.stageEnd,
        heavy: !!(w.guardian || w.trait === "giant" || look.stageEnd)
      };
      marchers.push(slot);
      if (inWave) slots.push(slot);
    }
  }
  const frontSlot = slots[0];
  const sizeOf = (p: Place) => p.box * p.s;
  const zoneBg = zoneBackground(floor, state.stage, state.tier);
  // The ground: a flat strip laid on a plane tilted back from the bottom edge,
  // so it reaches to about the crest of the path (farFeet), repeated up it.
  const ground = laneGroundArt[floor];
  useEffect(preloadGround, []);
  // This stage's and the next one's enemies, picture and animation, fetched
  // ahead (all of them at once is too much for a phone).
  useEffect(() => {
    for (const st of [state.stage, state.stage + 1]) {
      const n = stageKills(st, state.depth, state.tier);
      for (let i = 0; i < n; i += 1) {
        const e = enemyFor(floor, st, i, state.tier, i === n - 1);
        prefetchArt(e.image);
        prefetchArt(enemySheets[e.key]?.image);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floor, state.stage, state.tier, state.depth]);
  // Tilted well back, so the far end of the path is about an eighth as wide as
  // the near end (about how small enemies are when they come over the crest).
  const GROUND_TILT = 60;
  const groundPerspective = height;
  const groundPlaneH = height * 8;
  const groundStripW = width * 1.15;
  const groundTileH = groundStripW * 2;
  // Where the plane's far edge lands on screen (from the bottom).
  const groundTop = (() => {
    const a = (GROUND_TILT * Math.PI) / 180;
    return (groundPlaneH * Math.cos(a) * groundPerspective) / (groundPerspective + groundPlaneH * Math.sin(a));
  })();
  const guardianBeaten = (state.stats.guardiansBeaten ?? []).includes(zoneKey(floor, zoneOf(state.stage, state.tier)));

  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  // Coins spraying out of the fallen, then flying down to the gold counter under the fight.
  const [coinBursts, setCoinBursts] = useState<CoinBurstInfo[]>([]);
  // Where each enemy is on screen right now (they walk on their own clock), so one that falls mid-walk falls where it is.
  const walkers = useRef(new Map<string, () => Walk>()).current;
  // Where an enemy's feet are on screen right now (its walk so far), or its spot if it hasn't set off.
  const feetNow = (m: Place & { key: string }) => {
    const w = walkers.get(m.key)?.();
    return w ? -w.y - ((w.s - 1) * m.box) / 2 : m.feet;
  };
  const [goldText, setGoldText] = useState("");
  // Jewels that just dropped: each pops out of the fallen enemy and floats up.
  const [jewelPops, setJewelPops] = useState<Array<{ id: number; jewel: JewelId; n: number; x: number }>>([]);
  const prevTreasure = useRef(state.treasure);
  const popId = useRef(0);
  useEffect(() => {
    const gain = jewelGain(prevTreasure.current, state.treasure);
    prevTreasure.current = state.treasure;
    const kinds = Object.keys(gain) as JewelId[];
    // A big jump is a catch-up (time away, a loaded save): the away report covers it.
    const total = kinds.reduce((n, id) => n + (gain[id] ?? 0), 0);
    if (total === 0 || total > 6) return;
    cue("jewel");
    setJewelPops((list) => [
      ...list.slice(-4),
      ...kinds.map((jewel, i) => {
        popId.current += 1;
        return { id: popId.current, jewel, n: gain[jewel] ?? 0, x: (i - (kinds.length - 1) / 2) * 46 };
      })
    ]);
  }, [state.treasure]);
  const [damageFloats, setDamageFloats] = useState<DamageFloat[]>([]);
  const [hit, setHit] = useState<{ id: number; kind: AttackKind; crit: boolean } | null>(null);
  // The dragon's sprite sheet, if it has one: idle loops, each attack plays its run once.
  const dSheet = dragonSheet(state.element, state.tier, state.tier > 0 ? look.dragonClass : undefined, state.tier > 1 ? look.path : undefined);
  // The dragon's own picture and walk, now (a new form's after an Evolve).
  useEffect(() => {
    prefetchArt(backArt);
    prefetchArt(dSheet?.image);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backArt, dSheet]);
  const [dragonAct, setDragonAct] = useState<{ kind: AttackKind | null; id: number }>({ kind: null, id: 0 });
  const floatId = useRef(0);

  const lunge = useRef(new Animated.Value(0)).current; // Claw
  const twist = useRef(new Animated.Value(0)).current; // Tail Swipe
  const breathPulse = useRef(new Animated.Value(0)).current; // Breath
  const goldFloat = useRef(new Animated.Value(0)).current;
  const evolveFlash = useRef(new Animated.Value(0)).current;
  const dragonPop = useRef(new Animated.Value(1)).current;
  const idleBob = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current; // stage-end enemy fell
  const impact = useRef(new Animated.Value(0)).current; // a boss falling: white flash + punch-in
  const quake = useRef(new Animated.Value(1)).current; // the stage boss landing
  // A boss's slam round the dragon: a short, lighter quake (none while a bigger one is running).
  const slamShake = useRef(() => {
    quake.stopAnimation((v) => {
      if (v < 0.6) {
        Animated.timing(quake, { toValue: 1, duration: Math.max(1, (1 - v) * 750), easing: Easing.linear, useNativeDriver: true }).start();
        return;
      }
      quake.setValue(0.55);
      Animated.timing(quake, { toValue: 1, duration: 330, easing: Easing.linear, useNativeDriver: true }).start();
    });
  }).current;
  // When the dragon last set off for the next fight: the new stage's enemies come into sight a moment into the flight.
  const flewAt = useRef(0);
  const bossWarn = useRef(new Animated.Value(1)).current;
  const hurt = useRef(new Animated.Value(0)).current; // the dragon took a big hit
  const knocked = useRef(new Animated.Value(0)).current; // knocked back a stage
  const stagger = useRef(new Animated.Value(0)).current; // the dragon knocked down: reels back, sags, then gets up
  // Banner over the fight: knocked back, or a new zone reached.
  const [banner, setBanner] = useState<{ title: string; text: string; zone: boolean }>({ title: "", text: "", zone: false });
  // A stage cleared: a short "Stage N" beat up the path while the next crowd comes over the hill.
  const [stageShown, setStageShown] = useState(0);
  const stageBeat = useRef(new Animated.Value(1)).current;
  // Walking on to the next stage (0 -> 1), the path zooming toward the camera.
  const advance = useRef(new Animated.Value(1)).current;
  // The scrolling ground (where the floor has the art): how far it has scrolled, in px of the flat strip.
  const groundScroll = useRef(new Animated.Value(0)).current;
  const groundOffset = useRef(0);
  // The landmarks beside the path move with the ground, but repeat much less often (LANDMARK_LOOP strips).
  const propScroll = useRef(new Animated.Value(0)).current;
  const propOffset = useRef(0);
  // The path winds (pathBend): everyone on it stands where the path is at their distance.
  const bendGeom: BendGeom = { perspective: groundPerspective, tilt: GROUND_TILT, stripW: groundStripW, tileH: groundTileH };
  const bendHere = (Y: number) => (ground ? bendAt(Y, bendGeom, propOffset.current) : 0);
  for (const m of marchers) m.cx += bendHere(m.feet);
  const lastHpRatio = useRef(1);

  const prev = useRef({ killId: lastKills?.id ?? 0, tier: state.tier, stage: state.stage, kills: state.killsInStage, slots });
  // Animation callbacks read the newest state, not the one from when they started.
  const latest = useRef(state);
  latest.current = state;

  // Animation lengths follow the real fight speed, never longer than one attack.
  const attackIntervalMs = 1000 / attacksPerSecond(state);
  const swingMs = clampMs(attackIntervalMs * 0.8, 160, 420);
  // Breath gets a little longer to roar (still within one attack).
  const breathMs = clampMs(attackIntervalMs * 0.95, 240, 700);

  function addDamageFloat(value: number | null, kind: AttackKind, crit = false, suffix = "", word = "") {
    const now = Date.now();
    setDamageFloats((list) => {
      const last = list[list.length - 1];
      // Quick hits of the same kind tick one number up instead of stacking (crits always stand alone).
      if (last && !crit && !last.crit && last.kind === kind && last.value !== null && value !== null && last.suffix === suffix && now - last.at < MERGE_MS) {
        const sum = last.value + value;
        return [...list.slice(0, -1), { ...last, value: sum, text: `${formatNumber(sum)}${suffix}`, bump: last.bump + 1, at: now }];
      }
      floatId.current += 1;
      const text = value === null ? word : `${formatNumber(value)}${suffix}`;
      return [...list.slice(-(MAX_DAMAGE_FLOATS - 1)), { id: floatId.current, text, kind, crit, value, suffix, bump: 0, at: now, x: (Math.random() - 0.5) * 40 }];
    });
  }

  /** Plays one attack; true when it's shown as a crit. */
  function playAttack(kind: AttackKind, landed = true): boolean {
    const s = latest.current;
    // A Claw with nobody in reach yet (melee: the front enemy hasn't reached the dragon) is no swing at all.
    if (kind === "claw" && !landed) return false;
    cue(kind);
    const anim = kind === "breath" ? breathPulse : kind === "tail" ? twist : lunge;
    if (dSheet?.anims[kind]) setDragonAct((a) => ({ kind, id: a.id + 1 }));
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: kind === "breath" ? breathMs : swingMs, easing: kind === "breath" ? Easing.linear : Easing.out(Easing.quad), useNativeDriver: true }).start();
    // Breath shakes the screen.
    if (kind === "breath") {
      shake.setValue(0);
      Animated.timing(shake, { toValue: 1, duration: 360, easing: Easing.linear, useNativeDriver: true }).start();
    }
    // Crits are shown, not simulated: the fight uses the average (critMultiplier),
    // so a shown hit is the average / that, or a crit's share of it.
    const avg = critMultiplier(s);
    const crit = Math.random() < gearStat(s, "critChance");
    const shown = (x: number) => (crit ? (x / avg) * (1 + IDLE_CONFIG.gear.baseCritDamage + gearStat(s, "critDamage")) : x / avg);
    if (kind === "breath") addDamageFloat(shown(Math.max(breathDamage(s), clawDamage(s))), kind, crit);
    else if (kind === "tail") addDamageFloat(shown(tailDamage(s)), kind, crit, ` ×${loadout(s).tailTargets ?? IDLE_CONFIG.combat.tailTargets}`);
    else if (shieldUp(s)) addDamageFloat(null, kind, false, "", "Blocked");
    else addDamageFloat(shown(currentWave(s).trait === "armored" ? clawDamage(s) * IDLE_CONFIG.elites.armoredClaw + assistDamage(s) : damagePerHit(s)), kind, crit);
    // A crit punches the picture a little.
    if (crit && kind !== "breath") {
      shake.setValue(0.55);
      Animated.timing(shake, { toValue: 1, duration: 160, easing: Easing.linear, useNativeDriver: true }).start();
    }
    return crit;
  }

  // ---- React to attacks, kills and Evolve ----
  const lastSeenAt = useRef(Date.now());
  // The sound for the kills just seen, by how they die (the loudest style wins).
  const deathCue = useRef<"kill" | "killSplat" | "killSpiral" | "killBurn" | "killCrumble" | null>(null);
  useEffect(() => {
    const p = prev.current;
    // A catch-up (back from another tab or from the background, or a big batch of
    // kills at once): the ones that fell meanwhile just go, rather than all dying
    // on screen together like one blast.
    const now = Date.now();
    const catchUp = now - lastSeenAt.current > 2500 || (lastKills?.kills ?? 0) > 3;
    lastSeenAt.current = now;
    deathCue.current = null;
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
      const fallen = catchUp ? [] : p.slots.filter((s) => !aliveKeys.has(s.key));
      if (fallen.length > 0) {
        // Felled by Breath, it burns (a heavy one still crumbles); otherwise it dies its kind's way.
        const byBreath = killId !== p.killId && lastKills?.lastAttack === "breath";
        setGhosts((list) =>
          [
            ...list,
            ...fallen.slice(0, 10).map((s): Ghost => {
              const w = walkers.get(s.key)?.();
              const sc = w ? w.s : s.s;
              const cx = w ? w.x + s.box / 2 : s.cx;
              const gait = gaitOf(s.look, s.heavy);
              const style: DeathStyle = s.heavy ? "crumble" : byBreath ? "burn" : gait === "hop" ? "splat" : gait === "fly" ? "spiral" : "topple";
              return {
                key: `${s.key}:${killId}`,
                image: s.look.image,
                cx,
                feet: w ? -w.y - ((sc - 1) * s.box) / 2 : s.feet,
                box: s.box,
                s: sc,
                style,
                boss: s.heavy,
                color: SHOT_COLOR[floor],
                away: cx < laneCx ? -1 : 1
              };
            })
          ].slice(-12)
        );
        const styles = new Set(fallen.map((s) => (s.heavy ? "crumble" : byBreath ? "burn" : gaitOf(s.look, s.heavy))));
        deathCue.current = styles.has("crumble") ? "killCrumble" : styles.has("burn") ? "killBurn" : styles.has("fly") ? "killSpiral" : styles.has("hop") ? "killSplat" : "kill";
        if (lastKills && lastKills.gold > 0 && killId !== p.killId) {
          setCoinBursts((list) =>
            [
              ...list,
              ...fallen.slice(0, 8).map((s) => {
                const w = walkers.get(s.key)?.();
                const sc = w ? w.s : s.s;
                const cx = w ? w.x + s.box / 2 : s.cx;
                const feet = w ? -w.y - ((sc - 1) * s.box) / 2 : s.feet;
                return { key: `coins:${s.key}:${killId}`, x: cx, y: feet + s.box * sc * 0.35, n: s.heavy ? 8 : fallen.length > 4 ? 2 : 3 };
              })
            ].slice(-10)
          );
        }
        if (walkers.size > 300) for (const k of [...walkers.keys()].slice(0, 150)) walkers.delete(k);
      }
      if (killId !== p.killId && lastKills) {
        if (lastKills.defeats > 0) {
          setBanner({ title: "Knocked back!", text: `Back to stage ${state.stage} to grow stronger`, zone: false });
          // The blow that did it: the dragon reels back down the path, sags, a red flash, then it gets up.
          stagger.setValue(0);
          Animated.sequence([
            Animated.timing(stagger, { toValue: 1, duration: 240, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.delay(520),
            Animated.timing(stagger, { toValue: 0, duration: 760, easing: Easing.inOut(Easing.quad), useNativeDriver: true })
          ]).start();
          shake.setValue(0);
          Animated.timing(shake, { toValue: 1, duration: 420, easing: Easing.linear, useNativeDriver: true }).start();
          knocked.setValue(0);
          Animated.timing(knocked, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true }).start();
          setGhosts([]);
        } else if (state.tier === p.tier && zoneOf(state.stage, state.tier) > zoneOf(p.stage, p.tier)) {
          // A new zone: its name, and where its guardian waits.
          const z = zoneOf(state.stage, state.tier);
          setBanner({ title: zoneName(floor, z), text: `Zone ${z + 1} · Guardian at stage ${zoneStages(z, state.tier).guardian}`, zone: true });
          knocked.setValue(0);
          Animated.timing(knocked, { toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: true }).start();
        } else if (state.tier === p.tier && (state.stage === p.stage + 1 || (state.stage === p.stage && state.killsInStage < p.kills))) {
          // A stage cleared (one on, or the same one again while farming; not a catch-up jump): the stage beat.
          setStageShown(state.stage);
          stageBeat.setValue(0);
          Animated.timing(stageBeat, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: true }).start();
          flewAt.current = Date.now();
          advance.setValue(0);
          Animated.timing(advance, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start();
          if (ground) {
            // Half a strip toward the camera, then wrap (the strip repeats, so wrapping doesn't show).
            const from = groundOffset.current;
            const to = from + groundTileH * 0.5;
            groundScroll.setValue(from);
            Animated.timing(groundScroll, { toValue: to, duration: 1800, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(() => {
              groundOffset.current = to % groundTileH;
              groundScroll.setValue(groundOffset.current);
            });
            const pFrom = propOffset.current;
            const pTo = pFrom + groundTileH * 0.5;
            propScroll.setValue(pFrom);
            Animated.timing(propScroll, { toValue: pTo, duration: 1800, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(() => {
              propOffset.current = pTo % (groundTileH * LANDMARK_LOOP);
              propScroll.setValue(propOffset.current);
            });
          }
        }
        if (lastKills.attacks > 0 && lastKills.lastAttack) {
          // A Claw only lands on an enemy that has reached the dragon (or the one it just felled).
          const crit = playAttack(lastKills.lastAttack, lastKills.lastAttack !== "claw" || crowdAround(state) > 0 || lastKills.kills > 0);
          setHit({ id: killId, kind: lastKills.lastAttack, crit });
        }
        if (lastKills.kills > 0) {
          // A stage-end enemy fell (the stage moved on): coin chime. Otherwise a soft thump.
          const bossFell = state.stage !== p.stage;
          cue(bossFell ? "stageClear" : deathCue.current ?? "kill");
          if (bossFell && deathCue.current === "killCrumble") cue("killCrumble");
          deathCue.current = null;
          if (bossFell) {
            // The boss falls: a freeze-frame beat (white flash, the picture punches in and holds), then a heavy quake.
            impact.setValue(0);
            Animated.timing(impact, { toValue: 1, duration: 520, easing: Easing.linear, useNativeDriver: true }).start();
            quake.setValue(0.25);
            Animated.sequence([Animated.delay(140), Animated.timing(quake, { toValue: 1, duration: 520, easing: Easing.linear, useNativeDriver: true })]).start();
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
    prev.current = { killId, tier: state.tier, stage: state.stage, kills: state.killsInStage, slots };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKills?.id, state.tier, state.stage, state.killsInStage]);

  // ---- The march clock: one stride every STRIDE_MS, shared by every enemy (half a stride apart on alternate ones) ----
  const stride = useRef(new Animated.Value(0)).current;
  const strideA = useRef(stride.interpolate({ inputRange: [0, 1], outputRange: [0, 1] })).current;
  const strideB = useRef(stride.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0.5, 1, 0, 0.5] })).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(stride, { toValue: 1, duration: STRIDE_MS, easing: Easing.linear, useNativeDriver: true }));
    if (AppState.currentState !== "background") loop.start();
    const sub = AppState.addEventListener("change", (s) => (s === "active" ? loop.start() : loop.stop()));
    return () => {
      sub.remove();
      loop.stop();
    };
  }, [stride]);
  // Fights faster than a walk: enemies rush in from just up the lane instead of marching from the top.
  const rush = killTime(state) < RUSH_KILL_SECONDS;
  // A boss (stage boss, Zone Guardian, Giant) reaching the front lands with a thump.
  const frontKey = frontSlot?.key;
  const frontHeavy = !!frontSlot?.heavy;
  useEffect(() => {
    if (!frontHeavy || rush) return;
    const t = setTimeout(() => {
      shake.setValue(0);
      Animated.timing(shake, { toValue: 1, duration: 360, easing: Easing.linear, useNativeDriver: true }).start();
    }, 420);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frontKey]);

  // The stage boss: a warning as it comes over the crest, and a heavy quake when it lands at the front.
  const bossSlot = marchers.find((m) => m.boss && m.inWave);
  const bossComing = bossSlot ? `${bossSlot.key}` : "";
  useEffect(() => {
    if (!bossComing || rush) return;
    bossWarn.setValue(0);
    Animated.timing(bossWarn, { toValue: 1, duration: 2200, easing: Easing.linear, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bossComing]);
  const bossFront = !!frontSlot?.boss;
  useEffect(() => {
    if (!bossFront || rush) return;
    const t = setTimeout(() => {
      quake.setValue(0);
      Animated.timing(quake, { toValue: 1, duration: 750, easing: Easing.linear, useNativeDriver: true }).start();
    }, 650);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frontKey, bossFront]);

  // Hits taken: a red "-N" springs off the dragon and it flashes red (a few a second at most, the HP lost since the last one).
  const hpNow = dragonHp(state);
  const hpSeen = useRef(hpNow);
  const hpLost = useRef(0);
  const hpShownAt = useRef(0);
  const [hurtFloats, setHurtFloats] = useState<Array<{ id: number; text: string; x: number }>>([]);
  const hurtFlash = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const lost = hpSeen.current - hpNow;
    hpSeen.current = hpNow;
    if (lost <= 0) return;
    hpLost.current += lost;
    const now = Date.now();
    if (now - hpShownAt.current < 380) return;
    hpShownAt.current = now;
    const amount = hpLost.current;
    hpLost.current = 0;
    setHurtFloats((list) => [...list.slice(-5), { id: now, text: `-${formatNumber(Math.max(1, Math.round(amount)))}`, x: (Math.random() - 0.5) * dragonSize * 0.6 }]);
    hurtFlash.setValue(0);
    Animated.timing(hurtFlash, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    hurt.setValue(0);
    Animated.timing(hurt, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hpNow]);
  // Made once: a new native animated node on every render, while the flash is
  // running on the native driver, crashed the iPhone app (14 Dec 2026).
  const hurtFlashOpacity = useMemo(() => hurtFlash.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 0.75, 0] }), [hurtFlash]);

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
  // Claw: a lunge up the lane. Breath: a kick back down.
  // It leaps up the path to meet the front enemy (looming a little bigger), then settles back.
  // Toward the front enemy, wherever it stands round the dragon (a short leap, never past it).
  const clawDx = frontSlot?.around ? Math.max(-width * 0.18, Math.min(width * 0.18, (frontSlot.cx - laneCx) * 0.45)) : 0;
  const clawDy = frontSlot?.around ? Math.max(-height * 0.11, Math.min(height * 0.05, -(frontSlot.feet - ringCy) * 0.5)) : -height * 0.06;
  // A quick wind-up (a pull back, crouching), then the leap, landing a little big, and back.
  const lungeY = lunge.interpolate({ inputRange: [0, 0.1, 0.28, 0.45, 1], outputRange: [0, -clawDy * 0.15, clawDy, clawDy * 0.9, 0] });
  const lungeX = lunge.interpolate({ inputRange: [0, 0.1, 0.28, 0.45, 1], outputRange: [0, -clawDx * 0.15, clawDx, clawDx * 0.9, 0] });
  const lungeScale = lunge.interpolate({ inputRange: [0, 0.1, 0.28, 0.5, 1], outputRange: [1, 0.95, 1.12, 1.04, 1] });
  // Tail Swipe steps into the crowd as it turns.
  const stepY = twist.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, -height * 0.03, 0] });
  const recoilY = breathPulse.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, height * 0.015, 0] });
  const twistDeg = twist.interpolate({ inputRange: [0, 0.35, 1], outputRange: ["0deg", "-24deg", "0deg"] });
  const twistX = twist.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, width * 0.04, 0] });
  const bobY = idleBob.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const shakeX = shake.interpolate({ inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1], outputRange: [0, -7, 6, -4, 2, 0] });
  const shakeY = shake.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 3, -2, 1, 0] });
  const quakeX = quake.interpolate({ inputRange: [0, 0.08, 0.2, 0.32, 0.45, 0.6, 0.78, 1], outputRange: [0, -14, 12, -10, 7, -4, 2, 0] });
  const quakeY = quake.interpolate({ inputRange: [0, 0.06, 0.16, 0.3, 0.5, 1], outputRange: [0, 10, -6, 4, -2, 0] });
  const bossWarnOpacity = bossWarn.interpolate({ inputRange: [0, 0.08, 0.75, 1], outputRange: [0, 1, 1, 0] });
  const bossWarnScale = bossWarn.interpolate({ inputRange: [0, 0.08, 0.16, 1], outputRange: [1.6, 0.95, 1, 1.03] });
  // Boss down: punch in fast, hold (the freeze-frame), ease back.
  const impactScale = impact.interpolate({ inputRange: [0, 0.06, 0.3, 1], outputRange: [1, 1.07, 1.065, 1] });
  const impactFlash = impact.interpolate({ inputRange: [0, 0.03, 0.12, 0.35], outputRange: [0, 0.85, 0.35, 0], extrapolate: "clamp" });
  const bossVignette = bossWarn.interpolate({ inputRange: [0, 0.1, 0.25, 0.4, 0.55, 0.7, 1], outputRange: [0, 0.8, 0.3, 0.8, 0.3, 0.6, 0] });
  const staggerY = stagger.interpolate({ inputRange: [0, 1], outputRange: [0, dragonSize * 0.14] });
  const staggerDeg = stagger.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-11deg"] });
  const staggerScale = stagger.interpolate({ inputRange: [0, 1], outputRange: [1, 0.93] });
  const staggerRed = stagger.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.32, 0.12] });
  const hurtX = hurt.interpolate({ inputRange: [0, 0.3, 0.65, 1], outputRange: [0, -8, 3, 0] });
  const BG_REST = 1.08;
  // With a scrolling ground the far background only drifts a touch (parallax); without one it zooms.
  const bgScale = ground ? advance.interpolate({ inputRange: [0, 0.5, 1], outputRange: [BG_REST, BG_REST + 0.03, BG_REST] }) : advance.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1, BG_REST] });
  const bgTopScale = advance.interpolate({ inputRange: [0, 1], outputRange: [BG_REST, 1.75] });
  const bgTopY = advance.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.12] });
  const bgTopOpacity = advance.interpolate({ inputRange: [0, 0.55, 0.95, 1], outputRange: [1, 1, 0, 0] });
  // The dragon flies on while the path moves: it lifts off (a little bigger, as if nearer the camera), glides, and settles back down.
  // It crouches, hops up, flies on (riding a little higher, as if nearer the camera) and lands.
  const walkY = advance.interpolate({ inputRange: [0, 0.08, 0.22, 0.45, 0.75, 0.94, 1], outputRange: [0, height * 0.015, -height * 0.08, -height * 0.06, -height * 0.07, 0, 0] });
  const glideScale = advance.interpolate({ inputRange: [0, 0.08, 0.22, 0.75, 0.94, 0.97, 1], outputRange: [1, 0.95, 1.08, 1.07, 1, 0.97, 1] });
  const stageBeatOpacity = stageBeat.interpolate({ inputRange: [0, 0.12, 0.7, 1], outputRange: [0, 1, 1, 0] });
  const stageBeatScale = stageBeat.interpolate({ inputRange: [0, 0.12, 0.22, 1], outputRange: [0.6, 1.12, 1, 1.04] });
  const knockOpacity = knocked.interpolate({ inputRange: [0, 0.08, 0.8, 1], outputRange: [0, 1, 1, 0] });
  const knockScale = knocked.interpolate({ inputRange: [0, 0.08, 0.2, 1], outputRange: [0.7, 1.1, 1, 1] });
  const hpRatio = Math.max(0, Math.min(1, dragonHp(state) / dragonMaxHp(state)));
  // Quick Charge (a talent) charges Breath in fewer attacks; Wide Sweep lets Tail Swipe reach further.
  const breathEvery = breathEveryOf(fightL);
  const tailReachN = fightL.tailTargets ?? IDLE_CONFIG.combat.tailTargets;
  const breathChargeShown = ((state.wavePhase ?? 0) + state.waveAttacks) % breathEvery;
  // Breath: from the dragon's mouth up the lane, past the farthest enemy of the wave.
  // Aimed at the front enemy's side (the fight's crowdSide), as narrow as the fight's cone, reaching to the crest (or the screen's edge).
  const breathAim = wave.size > 1 ? crowdSide(front) * SWARM_ARC : 0;
  const breathSpread = (fightL.cone ?? 0.1) * SWARM_ARC;
  const aimRad = (breathAim * Math.PI) / 180;
  const mouthY = groundHeight + dragonSize * (backArt ? 0.86 : 0.72);
  const breathLength = Math.max(60, Math.min(Math.cos(aimRad) > 0.05 ? (farFeet - mouthY) / Math.cos(aimRad) : Infinity, (width * 0.55) / Math.max(0.05, Math.abs(Math.sin(aimRad)))));
  const breathGlow = breathPulse.interpolate({ inputRange: [0, 0.15, 0.6, 1], outputRange: [0, 0.14, 0.08, 0] });
  const fx = fxPalette(state.element);
  const goldY = goldFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -48] });
  const goldOpacity = goldFloat.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] });
  // Tail Swipe: a sweep round the ring (the ones it hits).
  const tailReach = slots.filter((t) => !!t.around && t.rank < tailReachN);
  const swooshLeft = tailReach.length ? Math.min(...tailReach.map((t) => t.cx - sizeOf(t) * 0.55)) : laneCx - baseSize * 0.4;
  const swooshRight = tailReach.length ? Math.max(...tailReach.map((t) => t.cx + sizeOf(t) * 0.55)) : laneCx + baseSize * 0.4;
  const frontSize = frontSlot ? sizeOf(frontSlot) : baseSize * 0.6;
  const frontX = frontSlot ? frontSlot.cx - frontSize / 2 : laneCx - frontSize / 2;
  const frontFeetY = frontSlot?.feet ?? frontFeet;

  return (
    <Animated.View style={[styles.scene, { width, height }, { transform: [{ translateX: shakeX }, { translateY: shakeY }, { translateX: quakeX }, { translateY: quakeY }, { scale: impactScale }] }]}>
      {/* The path. A cleared stage walks the dragon on to the next fight: the
          path zooms toward the camera (a copy on top zooming on and fading out
          over the one underneath, which zooms in behind it), then it holds again. */}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: bgScale }] }]}>
        <ImageBackground source={zoneBg.image} resizeMode="cover" style={StyleSheet.absoluteFill} />
      </Animated.View>
      {ground ? (
        <>
          {/* The floor's scenery behind the whole fight (sky, the zone's landmark ahead),
              coming closer through the zone; the ground's far edge and soft sides fade into it. */}
          <SceneryBack key={`sc${floor}`} floor={floor} stage={state.stage} tier={state.tier} width={width} height={height} laneCx={laneCx} horizonY={height - groundTop} />
          {/* The ground, tilted back into the distance; it scrolls toward the camera when the dragon walks on. */}
          <GroundPlane
            key={floor}
            image={ground.image}
            full={!!ground.full}
            wide={ground.wide ?? 1}
            width={width}
            laneCx={laneCx}
            stripW={groundStripW}
            tileH={groundTileH}
            perspective={groundPerspective}
            tilt={GROUND_TILT}
            top={groundTop}
            scroll={groundScroll}
            bendScroll={propScroll}
            bendLoop={groundTileH * LANDMARK_LOOP}
          />
          <SceneryFlanks key={`fl${floor}`} floor={floor} width={width} height={height} laneCx={laneCx} horizonY={height - groundTop} advance={advance} />
          {ground.props?.length ? (
            <Landmarks
              key={`lm${floor}`}
              props={ground.props}
              width={width}
              height={height}
              laneCx={laneCx}
              stripW={groundStripW}
              tileH={groundTileH}
              planeH={groundPlaneH}
              perspective={groundPerspective}
              tilt={GROUND_TILT}
              scroll={propScroll}
            />
          ) : null}
        </>
      ) : (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: bgTopOpacity, transform: [{ translateY: bgTopY }, { scale: bgTopScale }] }]}>
          <ImageBackground source={zoneBg.image} resizeMode="cover" style={StyleSheet.absoluteFill} />
        </Animated.View>
      )}
      <View pointerEvents="none" style={[styles.shade, zoneBg.shade > 0 && { backgroundColor: `rgba(4,3,10,${0.18 + zoneBg.shade})` }]} />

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
          <Text style={styles.zoneText}>{`  ·  ${zoneName(floor, zoneOf(state.stage, state.tier))}`}</Text>
          {state.depth > 0 ? `  ·  Depth ${state.depth}` : ""}
          {/* Knocked back: repeating this stage until the next one is survivable. */}
          {state.retreated ? <Text style={styles.farmingText}>{"  ·  Farming"}</Text> : null}
        </Text>
        {wave.guardian ? (
          <Text style={[styles.eliteText, { color: "#ffd25e" }]}>
            Zone Guardian
            {guardianBeaten ? " · beaten before" : ` · first clear: +${guardianReward(zoneOf(state.stage, state.tier)).ore} Ore, +${guardianReward(zoneOf(state.stage, state.tier)).shards} Shards`}
          </Text>
        ) : null}
        {wave.trait ? (
          <Text style={[styles.eliteText, { color: ELITE_LOOK[wave.trait].color }]}>
            Elite: {ELITE_LOOK[wave.trait].name} · {ELITE_LOOK[wave.trait].note}
            {wave.trait === "shielded" && !shielded ? " (broken)" : ""}
          </Text>
        ) : null}
      </View>

      {/* The lane, farthest first so nearer enemies draw on top */}
      {/* The crest of the path, where packs come over: a band of haze they emerge from */}
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(10,8,20,0)", "rgba(10,8,20,0.45)", "rgba(10,8,20,0)"]}
        style={{ position: "absolute", left: 0, right: 0, bottom: farFeet - height * 0.06, height: height * 0.16, zIndex: 1 }}
      />
      {/* Drawn far to near by where each one is now (not where it's headed: one still walking in stays behind the ones it's coming up on). */}
      {marchers
        .map((m) => ({ m, now: feetNow(m) }))
        .sort((a, b) => b.now - a.now)
        .map(({ m, now }) => (
        <LaneEnemy
          key={m.key}
          onSlam={slamShake}
          slot={m}
          walkers={walkers}
          clock={m.i % 2 ? strideB : strideA}
          rush={rush}
          stageH={height}
          laneCx={laneCx}
          crestFeet={farFeet + height * 0.03}
          bend={bendHere}
          toward={m.around || m.crowd ? { x: laneCx - m.cx, y: m.feet - ringCy } : null}
          inFront={now < ringCy}
          hit={m.inWave && hit && ((hit.kind === "breath" && inBreathCone(front, m.i, fightL.cone) && (!!m.around || (m.eta !== null && m.eta <= IDLE_CONFIG.combat.crowd.breathReach * 1000))) || (hit.kind === "tail" && m.rank < tailReachN && (!!m.around || (m.eta !== null && m.eta <= IDLE_CONFIG.combat.crowd.tailReach * 1000))) || (m.rank === 0 && !!m.around)) ? hit.id : 0}
          hitKind={hit?.kind ?? "claw"}
          hitTint={fx.mid}
          shield={shielded}
          enterAfter={flewAt.current + 650}
        />
        ))}
      {/* The ones hanging back shoot at the dragon */}
      {rush
        ? null
        : marchers
            // The ones hanging back behind the ring, and ranged kinds in range (there, or close: they shoot on the way in).
            .filter((m) => m.inWave && (m.around === "ranged" || (m.ranged && (m.around !== null || (m.eta !== null && m.eta <= IDLE_CONFIG.combat.crowd.shootRange * 1000)))))
            .map((m) => <RangedShot key={`shot-${m.key}`} seed={m.key} from={{ x: m.cx, y: m.feet + sizeOf(m) * 0.55 }} to={{ x: laneCx, y: ringCy + dragonSize * 0.15 }} color={SHOT_COLOR[floor]} />)}
      {coinBursts.map((b) => (
        <CoinBurst key={b.key} burst={b} to={{ x: width * 0.14, y: -24 }} onDone={() => setCoinBursts((list) => list.filter((x) => x.key !== b.key))} />
      ))}
      {ghosts.map((g) => (
        <EnemyDeath key={g.key} death={g} onDone={() => setGhosts((list) => list.filter((x) => x.key !== g.key))} />
      ))}

      {/* Breath: a long, narrow cone of flame aimed at the front enemy, and the screen glowing with it */}
      <BreathFx progress={breathPulse} from={{ x: laneCx, y: mouthY }} length={breathLength} angle={breathAim} spread={breathSpread} palette={fx} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: fx.mid, opacity: breathGlow, zIndex: 4 }]} />

      {/* Tail Swipe: a crescent sweeping round the dragon through the ring */}
      <TailFx
        progress={twist}
        center={{ x: (swooshLeft + swooshRight) / 2, y: ringCy + dragonSize * 0.15 }}
        rx={Math.max(dragonSize * 0.65, (swooshRight - swooshLeft) / 2)}
        ry={Math.max(ringRy * 1.2, dragonSize * 0.35)}
        palette={fx}
      />

      {/* Claw: streaks raking across the front enemy (once it has reached the dragon) */}
      {frontSlot?.around ? <ClawFx progress={lunge} at={{ x: frontSlot.cx, y: frontFeetY + frontSize * 0.5 }} size={frontSize} palette={fx} crit={hit?.kind === "claw" && hit.crit} /> : null}


      {/* Dragon, at the foot of the lane (its art faces right, like BattleScreen) */}
      <Animated.View
        style={[
          styles.sprite,
          { left: laneCx - dragonSize / 2, bottom: groundHeight, width: dragonSize, height: dragonSize, zIndex: 3 },
          {
            transform: [{ translateY: lungeY }, { translateX: lungeX }, { translateY: stepY }, { translateY: walkY }, { translateY: recoilY }, { translateX: twistX }, { translateX: hurtX }, { translateY: bobY }, { translateY: staggerY }, { rotate: twistDeg }, { rotate: staggerDeg }, { scale: dragonPop }, { scale: lungeScale }, { scale: glideScale }, { scale: staggerScale }]
          }
        ]}
      >
        {/* Dragon and Ancient forms reuse Young art: a glow in the form's color sets
            them apart. An active ability glows in its own color, at any tier. */}
        {state.tier >= 3 || activeColor || auraColor(state.cosmetics?.aura) ? (
          // Stacked faint rings fake a soft glow (shadows don't blur the same on every platform).
          [0.62, 0.8, 1].map((r) => (
            <View
              key={r}
              pointerEvents="none"
              style={[
                styles.aura,
                { width: dragonSize * 0.8 * r, height: dragonSize * 0.8 * r, marginLeft: (-dragonSize * 0.8 * r) / 2, marginTop: (-dragonSize * 0.8 * r) / 2 },
                { backgroundColor: activeColor ?? auraColor(state.cosmetics?.aura) ?? look.color, opacity: activeColor ? 0.16 : auraColor(state.cosmetics?.aura) ? 0.24 : state.tier >= 4 ? 0.13 : 0.09 }
              ]}
            />
          ))
        ) : null}
        {dSheet && (dSheet.anims.idle || dragonAct.kind) ? (
          (() => {
            const act = dragonAct.kind ? dSheet.anims[dragonAct.kind] : undefined;
            const idle = dSheet.anims.idle;
            return act ? (
              <SpriteSheet sheet={dSheet} anim={act} loop={false} play={dragonAct.id} after={idle} size={dragonSize} flash={{ color: "#ff2236", opacity: hurtFlashOpacity }} />
            ) : idle ? (
              <SpriteSheet sheet={dSheet} anim={idle} size={dragonSize} flash={{ color: "#ff2236", opacity: hurtFlashOpacity }} />
            ) : null;
          })()
        ) : backArt ? (
          <View>
            <Image source={backArt} resizeMode="contain" style={{ width: dragonSize, height: dragonSize }} />
            {/* Hit: the dragon flashes red */}
            <Animated.Image source={backArt} resizeMode="contain" style={{ position: "absolute", left: 0, top: 0, width: dragonSize, height: dragonSize, tintColor: "#ff2236", opacity: hurtFlashOpacity }} />
          </View>
        ) : (
          <DragonImage element={dragonElement(state.element)} stage={art.stage} dragonClass={look.dragonClass} path={look.path} size={dragonSize} style={styles.faceRight} />
        )}
      </Animated.View>

      {/* Damage the dragon takes, springing off it in red */}
      {hurtFloats.map((f) => (
        <FloatingNumber
          key={`hurt${f.id}`}
          text={f.text}
          color="#ff4d5e"
          style={[{ left: laneCx + f.x - 22, bottom: groundHeight + dragonSize * 0.7 }, styles.hurtText]}
          onDone={() => setHurtFloats((list) => list.filter((g) => g.id !== f.id))}
        />
      ))}
      {/* Damage numbers over the front of the wave */}
      {damageFloats.map((f) => (
        <FloatingNumber
          key={f.id}
          text={f.text}
          color={f.crit ? "#ffe14d" : f.kind === "breath" ? "#ffc46b" : f.kind === "tail" ? "#d9c8ff" : "#fff"}
          crit={f.crit}
          bump={f.bump}
          style={[{ left: frontX + frontSize * 0.2 + f.x, bottom: frontFeetY + frontSize * 0.85 }, f.crit && styles.critText]}
          onDone={() => setDamageFloats((list) => list.filter((g) => g.id !== f.id))}
        />
      ))}

      {/* Gold from kills */}
      {goldText ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.goldFloat, { left: frontX + frontSize * 0.1, bottom: frontFeetY + frontSize + 26 }, { opacity: goldOpacity, transform: [{ translateY: goldY }] }]}
        >
          <GoldIcon size={18} />
          <Text style={styles.gold}>{goldText}</Text>
        </Animated.View>
      ) : null}

      {jewelPops.map((p) => (
        <JewelPop
          key={p.id}
          jewel={p.jewel}
          n={p.n}
          style={{ left: Math.min(width - 84, width / 2 + 36 + p.x), bottom: frontFeetY - 40 }}
          onDone={() => setJewelPops((list) => list.filter((q) => q.id !== p.id))}
        />
      ))}

      {/* The stage boss coming: red pulses at the screen's edges and a warning */}
      {bossSlot ? (
        <>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: bossVignette, zIndex: 7 }]}>
            <LinearGradient colors={["rgba(190,20,30,0.55)", "rgba(190,20,30,0)"]} style={{ position: "absolute", left: 0, right: 0, top: 0, height: height * 0.22 }} />
            <LinearGradient colors={["rgba(190,20,30,0)", "rgba(190,20,30,0.55)"]} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: height * 0.22 }} />
            <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} colors={["rgba(190,20,30,0.5)", "rgba(190,20,30,0)"]} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: width * 0.18 }} />
            <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} colors={["rgba(190,20,30,0)", "rgba(190,20,30,0.5)"]} style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: width * 0.18 }} />
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.bossWarn, { opacity: bossWarnOpacity, transform: [{ scale: bossWarnScale }] }]}>
            <Text style={styles.bossWarnText}>⚠ BOSS ⚠</Text>
            <Text style={styles.bossWarnName}>{bossSlot.look.name}</Text>
          </Animated.View>
        </>
      ) : null}
      {/* Stage cleared: the next stage's number, up the path */}
      {stageShown > 0 ? (
        <Animated.View pointerEvents="none" style={[styles.stageBeat, { opacity: stageBeatOpacity, transform: [{ scale: stageBeatScale }] }]}>
          <Text style={styles.stageBeatText}>Stage {stageShown}</Text>
        </Animated.View>
      ) : null}
      {/* Knocked down: the fight goes red for a moment */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#8a0614", opacity: staggerRed, zIndex: 5 }]} />
      {/* Knocked back a stage */}
      <Animated.View pointerEvents="none" style={[styles.knock, banner.zone && styles.zoneBanner, { opacity: knockOpacity, transform: [{ scale: knockScale }] }]}>
        <Text style={[styles.knockTitle, banner.zone && styles.zoneTitle]}>{banner.title}</Text>
        <Text style={styles.knockText}>{banner.text}</Text>
      </Animated.View>

      {/* Low HP: the fight's edges pulse red */}
      <LowHpGlow on={hpRatio < LOW_HP && crowdAround(state) > 0} width={width} height={height} />
      {/* Evolve flash, and the boss-down impact flash */}
      <Animated.View pointerEvents="none" style={[styles.flash, { opacity: evolveFlash }]} />
      <Animated.View pointerEvents="none" style={[styles.flash, { opacity: impactFlash }]} />
      {/* Dragon HP for this wave (it heals fully between waves) */}
      <View style={styles.dragonHp} pointerEvents="none" accessibilityLabel={`Dragon HP ${Math.round(hpRatio * 100)}%`}>
        <GameIcon name="heart" size={12} />
        <View style={styles.dragonHpTrack}>
          <View style={[styles.dragonHpFill, { width: `${hpRatio * 100}%`, backgroundColor: hpRatio > 0.5 ? "#6fe39a" : hpRatio > 0.25 ? "#ffd25e" : "#ff6b7d" }]} />
        </View>
      </View>
      {/* Breath ultimate charge: every attack fills it, it fires when full, and it carries between waves */}
      {(state.upgrades.breath ?? 0) > 0 ? (
        <View style={styles.charge} pointerEvents="none" accessibilityLabel={`Breath charge ${breathChargeShown} of ${breathEvery}`}>
          <GameIcon name="breath" size={12} />
          <View style={styles.chargeTrack}>
            {Array.from({ length: breathEvery - 1 }, (_, i) => (
              <View key={i} style={[styles.chargePip, i < breathChargeShown && styles.chargePipOn, breathChargeShown === breathEvery - 1 && styles.chargePipFull]} />
            ))}
          </View>
        </View>
      ) : null}
      <Text style={styles.tier}>
        {currentFormName(state)}
        <Text style={styles.tierLevel}>{`  Lv ${dragonLevel(state.talents)}`}</Text>
      </Text>
    </Animated.View>
  );
}

/** The transform that puts an enemy's box where its place says (scaled about its center). */
function placeTransform(p: Place) {
  return { x: p.cx - p.box / 2, y: -(p.feet + ((p.s - 1) * p.box) / 2) };
}

/**
 * One enemy in the lane. When it first comes into view it marches in from the
 * top of the stage with its group (rows a moment apart, bosses slower); it
 * steps down as the ones ahead fall, keeps marching in place while it waits,
 * and plants its feet once its wave is being fought. Its gait follows what it
 * is: a walk, a slime's hop, a flyer's float or a boss's stomp. In a fast
 * fight (rush) it only steps in from just up the lane. Flinches when hit; only
 * the wave being fought shows HP and takes hits.
 */
function LaneEnemy({
  slot,
  walkers,
  clock,
  rush,
  stageH,
  laneCx,
  crestFeet,
  bend,
  toward,
  inFront,
  hit,
  hitKind,
  hitTint,
  shield,
  enterAfter,
  onSlam
}: {
  /** A boss's slam landed (a light screen shake). */
  onSlam?: () => void;
  slot: Slot;
  walkers: Map<string, () => Walk>;
  clock: Animated.AnimatedInterpolation<number>;
  rush: boolean;
  stageH: number;
  laneCx: number;
  crestFeet: number;
  bend: (Y: number) => number;
  toward: { x: number; y: number } | null;
  inFront: boolean;
  hit: number;
  hitKind: AttackKind;
  /** The dragon's element colour: a Breath hit lights the enemy up in it. */
  hitTint: string;
  shield: boolean;
  enterAfter: number;
}) {
  const at = placeTransform(slot);
  const gait = gaitOf(slot.look, slot.heavy);
  // Every enemy comes over the crest of the path at the far end, small and
  // bunched toward the middle, and walks the whole way down.
  const crestS = 0.12;
  // Each comes into sight at its own point of the crest, some a little further down the path, so a clump walks in as a clump, not a row.
  const down = (jitter(`${slot.key}s`) - 0.85) / 0.3;
  const spawnFeet = crestFeet - down * stageH * 0.14;
  const spawnS = crestS + down * 0.12;
  // (Measured from the path where each stands: it winds.)
  const spawn = { x: laneCx + bend(spawnFeet) + (at.x + slot.box / 2 - laneCx - bend(slot.feet)) * (0.35 + down * 0.25) - slot.box / 2, y: -(spawnFeet + ((spawnS - 1) * slot.box) / 2), s: spawnS };
  const x = useRef(new Animated.Value(spawn.x)).current;
  const y = useRef(new Animated.Value(spawn.y)).current;
  const sc = useRef(new Animated.Value(spawn.s)).current;
  const fadeIn = useRef(new Animated.Value(0)).current;
  const flinch = useRef(new Animated.Value(0)).current;
  const dust = useRef(new Animated.Value(0)).current;
  const lunge = useRef(new Animated.Value(0)).current;
  const mounted = useRef(false);
  const dashFx = useRef(new Animated.Value(0)).current;
  // Which way its dash goes on screen (radians; 0 = right, + = down), for the lean and the streaks behind it.
  const dashAng = useRef(Math.PI / 2);
  // Its walk, in legs (a dash is three: walk, crouch, dash), kept here too so the
  // parent can ask where it is now (linear legs, so this matches the animation).
  const still = { x: spawn.x, y: spawn.y, s: spawn.s };
  const motion = useRef<Leg[]>([{ from: still, to: still, t0: Date.now(), dur: 0 }]);
  const where = (): Walk => walkAt(motion.current, Date.now());
  useEffect(() => {
    walkers.set(slot.key, where);
    // Gone (it fell): leave where it was, for the fall.
    return () => {
      const last = where();
      walkers.set(slot.key, () => last);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Round the dragon it holds its spot and attacks every so often, each on its own beat:
  // most wind up (lean back, squashed) and snap in to bite, a claw-slash flashing where it
  // lands; a boss or other heavy one rears up, slams down (dust, a light screen shake).
  const melee = (slot.around === "melee" || slot.crowd) && !rush;
  const slams = slot.heavy;
  useEffect(() => {
    if (!melee) return;
    const j = jitter(slot.key);
    const up = 105 + (j - 0.85) * 100;
    const t = (toValue: number, duration: number, easing: (v: number) => number) => Animated.timing(lunge, { toValue, duration, easing, useNativeDriver: true });
    const strike = slams
      ? Animated.sequence([t(WIND_HEAVY, 420 * j, Easing.out(Easing.quad)), Animated.delay(140), t(1, 120, Easing.in(Easing.quad))])
      : Animated.sequence([t(WIND, 150 + up * 0.4, Easing.out(Easing.quad)), Animated.delay(50), t(1, up * 0.8, Easing.in(Easing.quad))]);
    const back = Animated.sequence([t(0, slams ? 520 : up * 1.3, Easing.out(Easing.quad)), Animated.delay((slams ? 1100 : 260) + (1.15 - j) * 900)]);
    let live = true;
    const cycle = () => {
      if (!live) return;
      strike.reset();
      strike.start(({ finished }) => {
        if (!finished || !live) return;
        if (slams) {
          onSlam?.();
          dust.setValue(0);
          Animated.timing(dust, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
        }
        back.reset();
        back.start(({ finished: done }) => done && cycle());
      });
    };
    lunge.setValue(0);
    const start = setTimeout(cycle, (j - 0.85) * 1800);
    return () => {
      live = false;
      clearTimeout(start);
      strike.stop();
      back.stop();
      lunge.setValue(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [melee]);
  const dist = toward ? Math.max(1, Math.hypot(toward.x, toward.y)) : 1;
  const reach = Math.min(slot.box * 0.55, dist * 0.45);
  const lungeX = lunge.interpolate({ inputRange: [0, 1], outputRange: [0, toward ? (toward.x / dist) * reach : 0] });
  const lungeY = lunge.interpolate({ inputRange: [0, 1], outputRange: [0, toward ? (toward.y / dist) * reach : 0] });
  // The wind-up leans back, squashed for a bite or reared up tall for a slam.
  // (Below 0 the lunge runs backwards; a heavy one also rises as it rears.)
  const rear = lunge.interpolate({ inputRange: [-1, 0, 1], outputRange: [slams ? -slot.box * 0.5 : 0, 0, 0] });
  // Frame-by-frame art, if it has a sheet: walking on the path, attacking round the dragon.
  // It moves and squashes itself, so the code's squashes stay small on top of it.
  const sheet = enemySheets[slot.look.key];
  const biteSx = sheet
    ? lunge.interpolate({ inputRange: [0, 1], outputRange: [1, 1] })
    : slams
    ? lunge.interpolate({ inputRange: [WIND_HEAVY, 0, 0.8, 1], outputRange: [0.94, 1, 1, 1.12] })
    : lunge.interpolate({ inputRange: [WIND, 0, 0.8, 1], outputRange: [1.08, 1, 0.97, 0.93] });
  const biteSy = sheet
    ? lunge.interpolate({ inputRange: [0, 1], outputRange: [1, 1] })
    : slams
    ? lunge.interpolate({ inputRange: [WIND_HEAVY, 0, 0.8, 1], outputRange: [1.08, 1, 1, 0.88] })
    : lunge.interpolate({ inputRange: [WIND, 0, 0.8, 1], outputRange: [0.9, 1, 1.04, 1.08] });
  const slashOpacity = lunge.interpolate({ inputRange: [0, 0.75, 1], outputRange: [0, 0, 1] });
  const slashScale = lunge.interpolate({ inputRange: [0.75, 1], outputRange: [0.5, 1.15], extrapolate: "clamp" });

  // Walking: always at its own pace from wherever it is now to its spot, so it
  // keeps coming down the path at a steady walk (a charge once it heads into the
  // ring round the dragon). Its spot changes as the ones ahead fall; it turns
  // toward the new one without stopping. One killed on the way falls where it is.
  useEffect(() => {
    const first = !mounted.current;
    mounted.current = true;
    const now = where();
    const target = { x: at.x, y: at.y, s: slot.s };
    const j = jitter(slot.key);
    const walk = (gait === "stomp" ? 0.15 : gait === "fly" ? 0.24 : 0.2) * stageH * j; // px per second
    // The rest of the stage comes slowly; the crowd being fought charges in (its pace set by eta), and steps into the ring briskly.
    const pace = slot.around ? walk * 1.3 : walk * 0.45;
    const dist = Math.hypot(target.x - now.x, target.y - now.y);
    // A pack doesn't move as one: each sets off a ragged moment after the others.
    const delay = first ? Math.max(0, (j - 0.85) * 500, enterAfter - Date.now()) : 0;
    // On its way in, it still reaches the dragon right when the fight says it does.
    const dur = slot.eta !== null ? Math.max(120, slot.eta - delay) : Math.max(160, Math.min(5000, (dist / pace) * 1000));
    // A charger with the time for it walks to partway, crouches, and dashes the rest (arriving just when it would have).
    // (Already crouched or dashing when its spot moved: it just goes straight there.)
    const midDash = motion.current.length > 1 && Date.now() >= motion.current[1].t0;
    const dashing = slot.dash && slot.eta !== null && !rush && !midDash && dur > DASH_CROUCH_MS + DASH_MS + 400;
    if (dashing) dashAng.current = Math.atan2(target.y - now.y, target.x - now.x);
    const t0 = Date.now() + delay;
    let legs: Leg[];
    if (dashing) {
      const mid = { x: now.x + (target.x - now.x) * DASH_FROM, y: now.y + (target.y - now.y) * DASH_FROM, s: now.s + (target.s - now.s) * DASH_FROM };
      const walkDur = dur - DASH_CROUCH_MS - DASH_MS;
      legs = [
        { from: now, to: mid, t0, dur: walkDur },
        { from: mid, to: mid, t0: t0 + walkDur, dur: DASH_CROUCH_MS },
        { from: mid, to: target, t0: t0 + walkDur + DASH_CROUCH_MS, dur: DASH_MS }
      ];
    } else legs = [{ from: now, to: target, t0, dur }];
    motion.current = legs;
    x.stopAnimation();
    y.stopAnimation();
    sc.stopAnimation();
    dashFx.stopAnimation();
    dashFx.setValue(0);
    x.setValue(now.x);
    y.setValue(now.y);
    sc.setValue(now.s);
    const leg = (l: Leg) =>
      l.from === l.to
        ? Animated.delay(l.dur)
        : Animated.parallel([
            Animated.timing(x, { toValue: l.to.x, duration: l.dur, easing: Easing.linear, useNativeDriver: true }),
            Animated.timing(y, { toValue: l.to.y, duration: l.dur, easing: Easing.linear, useNativeDriver: true }),
            Animated.timing(sc, { toValue: l.to.s, duration: l.dur, easing: Easing.linear, useNativeDriver: true })
          ]);
    // dashFx: 0 walking, up to 1 crouched (squashed down), 2 dashing (stretched, streaks), back to 0 on arrival.
    const go = dashing
      ? Animated.parallel([
          Animated.sequence(legs.map(leg)),
          Animated.sequence([
            Animated.delay(legs[1].t0 - t0),
            Animated.timing(dashFx, { toValue: 1, duration: DASH_CROUCH_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(dashFx, { toValue: 2, duration: 70, useNativeDriver: true }),
            Animated.delay(DASH_MS - 70),
            Animated.timing(dashFx, { toValue: 0, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true })
          ])
        ])
      : leg(legs[0]);
    if (first) {
      Animated.sequence([Animated.delay(delay), Animated.parallel([go, Animated.timing(fadeIn, { toValue: 1, duration: 450, useNativeDriver: true })])]).start();
    } else go.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.x, at.y, slot.s]);

  // A boss reaching the front kicks up dust as it lands.
  const landed = slot.heavy && slot.rank === 0;
  useEffect(() => {
    if (!landed || rush) return;
    dust.setValue(0);
    Animated.sequence([Animated.delay(380), Animated.timing(dust, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: true })]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed]);

  // The kind of the hit being played (kept until the next hit, so a re-render doesn't swap it).
  const [shownKind, setShownKind] = useState<AttackKind>(hitKind);
  useEffect(() => {
    if (!hit) return;
    setShownKind(hitKind);
    flinch.setValue(0);
    Animated.timing(flinch, { toValue: 1, duration: hitKind === "breath" ? 420 : hitKind === "tail" ? 360 : 280, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hit]);

  // Claw: a small knock-back up the lane and three slash marks. Tail Swipe: a
  // shove to the side with a tilt. Breath: an orange glow over the whole enemy.
  const size = slot.box;
  const push = shownKind === "tail" ? 0 : shownKind === "breath" ? 5 : 12;
  const shove = shownKind === "tail" ? 22 : 0;
  const recoil = flinch.interpolate({ inputRange: [0, 0.25, 0.6, 1], outputRange: [0, -push, push / 3, 0] });
  const side = flinch.interpolate({ inputRange: [0, 0.25, 0.6, 1], outputRange: [0, shove, -shove / 3, 0] });
  const tilt = flinch.interpolate({ inputRange: [0, 0.25, 0.6, 1], outputRange: ["0deg", shownKind === "tail" ? "12deg" : "0deg", "-3deg", "0deg"] });
  const flash = flinch.interpolate({ inputRange: [0, 0.1, 0.5, 1], outputRange: [0, 0.9, 0.3, 0] });
  const flashScale = flinch.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.3] });
  const glow = flinch.interpolate({ inputRange: [0, 0.15, 0.6, 1], outputRange: [0, 0.6, 0.35, 0] });
  // Every hit flashes the enemy's own shape (white, or the element's colour for Breath) and squashes it.
  // Made once per look (see hurtFlashOpacity): not a new native node each render.
  const breathHit = shownKind === "breath";
  const hitFlash = useMemo(() => flinch.interpolate({ inputRange: [0, 0.04, 0.3, 1], outputRange: [0, breathHit ? 0.6 : 0.85, 0, 0], extrapolate: "clamp" }), [flinch, breathHit]);
  // (Animated art: a small jolt, the white flash does the rest.)
  const squashX = flinch.interpolate({ inputRange: [0, 0.08, 0.35, 0.7, 1], outputRange: sheet ? [1, 1.03, 0.99, 1, 1] : [1, 1.14, 0.95, 1.02, 1] });
  const squashY = flinch.interpolate({ inputRange: [0, 0.08, 0.35, 0.7, 1], outputRange: sheet ? [1, 0.97, 1.01, 1, 1] : [1, 0.86, 1.06, 0.98, 1] });
  // The gait. Waiting ones march in place; the wave being fought plants its feet (smaller moves); flyers keep floating.
  const amp = size * jitter(slot.key) * (slot.inWave && gait !== "fly" ? 0.4 : 1);
  // Bouncing at the dragon: the body leaps up on each lunge and squashes as it lands.
  const g = melee
    ? {
        lift: lunge.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.2] }),
        sway: lunge.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${(toward && toward.x < 0 ? -1 : 1) * 8}deg`] }),
        // (Animated art squashes itself: no extra squash on top.)
        sx: lunge.interpolate({ inputRange: [0, 0.12, 0.5, 1], outputRange: sheet ? [1, 1, 1, 1] : [1.14, 0.94, 0.97, 1] }),
        sy: lunge.interpolate({ inputRange: [0, 0.12, 0.5, 1], outputRange: sheet ? [1, 1, 1, 1] : [0.86, 1.1, 1.04, 1] })
      }
    : gaitCurves(clock, gait, amp, !!sheet);
  const sheetAnim = sheet ? (melee ? sheet.anims.attack ?? sheet.anims.walk : sheet.anims.walk ?? sheet.anims.attack) : undefined;
  // The stage boss: a dark red glow pulsing round it, on its own slow beat.
  const menace = slot.boss && !slot.look.cute;
  const auraOpacity = clock.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.35, 0.75, 0.35] });
  const auraScale = clock.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.95, 1.08, 0.95] });
  const opacity = slot.inWave ? fadeIn : Animated.multiply(fadeIn, 0.92);
  const dustOpacity = dust.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.75, 0] });
  const dustScale = dust.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.6] });
  // The dash: squash down in the crouch, stretch and lean into the dash, streaks trailing it.
  const lean = Math.cos(dashAng.current) >= 0 ? 1 : -1;
  const dashSx = dashFx.interpolate({ inputRange: [0, 1, 2], outputRange: sheet ? [1, 1.04, 0.98] : [1, 1.16, 0.9] });
  const dashSy = dashFx.interpolate({ inputRange: [0, 1, 2], outputRange: sheet ? [1, 0.95, 1.02] : [1, 0.78, 1.1] });
  const crouchY = dashFx.interpolate({ inputRange: [0, 1, 2], outputRange: [0, size * 0.1, 0] });
  const dashLean = dashFx.interpolate({ inputRange: [0, 1, 2], outputRange: ["0deg", `${-lean * 6}deg`, `${lean * 16}deg`] });
  const streakOpacity = dashFx.interpolate({ inputRange: [0, 1, 1.4, 2], outputRange: [0, 0, 0.9, 0.9] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.sprite,
        { left: 0, bottom: 0, width: size, height: size, zIndex: inFront ? 4 : 2, opacity },
        { transform: [{ translateX: x }, { translateY: y }, { translateX: lungeX }, { translateY: lungeY }, { translateY: rear }, { scale: sc }, { translateY: recoil }, { translateX: side }, { rotate: tilt }, { scaleX: squashX }, { scaleY: squashY }, { scaleX: biteSx }, { scaleY: biteSy }] }
      ]}
    >
      {slot.dash ? (
        <Animated.View style={[styles.dashStreaks, { width: size, height: size, opacity: streakOpacity, transform: [{ rotate: `${dashAng.current}rad` }] }]}>
          {[-0.18, 0, 0.18].map((k) => (
            <View key={k} style={[styles.dashStreak, { width: size * (k === 0 ? 0.75 : 0.5), top: size * (0.5 + k), right: size * 0.62 }]} />
          ))}
        </Animated.View>
      ) : null}
      {/* A soft shadow on the ground under it (it stays down while the body moves) */}
      <View style={[styles.groundShadow, { width: size * 0.62, height: size * 0.12, borderRadius: size * 0.31 }]} />
      {menace ? (
        <Animated.View style={[styles.bossAura, { width: size * 1.05, height: size * 0.95, borderRadius: size * 0.5, opacity: auraOpacity, transform: [{ scale: auraScale }] }]} />
      ) : null}
      {slot.heavy ? (
        <Animated.View style={[styles.dust, { width: size * 0.9, height: size * 0.2, borderRadius: size * 0.45, opacity: dustOpacity, transform: [{ scaleX: dustScale }] }]} />
      ) : null}
      <Animated.View style={[styles.fill, { transform: [{ translateY: crouchY }, { rotate: dashLean }, { scaleX: dashSx }, { scaleY: dashSy }, { translateY: g.lift }, { rotate: g.sway }, { scaleX: g.sx }, { scaleY: g.sy }] }]}>
      {/* Elite: a ring in the trait's color under the enemy; Shielded adds a bubble until broken */}
      {slot.elite && slot.inWave ? (
        <View style={[styles.eliteRing, { width: size * 0.8, height: size * 0.2, borderRadius: size * 0.4, borderColor: ELITE_LOOK[slot.elite].color }]} />
      ) : null}
      {sheetAnim && sheet ? <SpriteSheet sheet={sheet} anim={sheetAnim} size={size} wash={slot.look.variant ? { color: VARIANTS[slot.look.variant].tint, opacity: VARIANTS[slot.look.variant].wash } : undefined} flash={slot.inWave ? { color: shownKind === "breath" ? hitTint : "#ffffff", opacity: hitFlash } : undefined} /> : <Image source={slot.look.image} resizeMode="contain" style={styles.fill} />}
      {/* A later life's variant: a colour wash over its own shape */}
      {slot.look.variant && !sheetAnim ? (
        <Image source={slot.look.image} resizeMode="contain" style={[styles.fill, { position: "absolute", left: 0, top: 0, tintColor: VARIANTS[slot.look.variant].tint, opacity: VARIANTS[slot.look.variant].wash }]} />
      ) : null}
      {!sheetAnim && slot.inWave ? (
        <Animated.Image source={slot.look.image} resizeMode="contain" style={[styles.fill, { position: "absolute", left: 0, top: 0, tintColor: shownKind === "breath" ? hitTint : "#ffffff", opacity: hitFlash }]} />
      ) : null}
      </Animated.View>
      {/* The bite landing: three claw marks flashing on the side toward the dragon */}
      {melee && !slams && toward ? (
        <Animated.View
          style={[
            styles.biteSlash,
            { width: size * 0.36, height: size * 0.36, left: size * 0.32 + (toward.x / dist) * size * 0.4, top: size * 0.32 + (toward.y / dist) * size * 0.4 },
            { opacity: slashOpacity, transform: [{ rotate: `${Math.atan2(toward.y, toward.x) + Math.PI / 4}rad` }, { scale: slashScale }] }
          ]}
        >
          {[-0.28, 0, 0.28].map((k) => (
            <View key={k} style={[styles.biteMark, { width: size * 0.06, height: size * 0.32, left: size * (0.15 + k * 0.5) }]} />
          ))}
        </Animated.View>
      ) : null}
      {slot.elite === "shielded" && shield && slot.inWave ? (
        <View style={[styles.shield, { width: size * 0.9, height: size * 0.9, borderRadius: size * 0.45 }]} />
      ) : null}
      {slot.inWave ? (
        <>
          {shownKind === "breath" ? (
            <Animated.View style={[styles.impact, styles.burn, { width: size * 0.9, height: size * 0.8, borderRadius: size * 0.4 }, { opacity: glow }]} />
          ) : (
            <Animated.View
              style={[
                styles.impact,
                { width: size * 0.5, height: size * 0.5, borderRadius: size * 0.25, backgroundColor: "rgba(255,255,255,0.35)" },
                { opacity: flash, transform: [{ scale: flashScale }] }
              ]}
            />
          )}
          <View style={[styles.miniTrack, { width: size * 0.55 }]}>
            <View style={[styles.miniFill, { width: `${slot.hpRatio * 100}%` }, slot.look.stageEnd && styles.miniFillBoss]} />
          </View>
        </>
      ) : null}
    </Animated.View>
  );
}

/** How far back an enemy leans before it bites (a heavy one, before it slams), as a share of its lunge. */
const WIND = -0.25;
const WIND_HEAVY = -0.45;

const SHOT_COLOR: Record<VaultFloor, string> = { light: "#ffe7a0", water: "#7fd3ff", earth: "#a8e07a", fire: "#ff8a4c", dark: "#c49bff" };

/** A ranged enemy's shot: a glowing blob that flies from it to the dragon, again and again on its own beat. */
function RangedShot({ seed, from, to, color }: { seed: string; from: { x: number; y: number }; to: { x: number; y: number }; color: string }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const j = jitter(seed);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(200 + (j - 0.85) * 3500),
        Animated.timing(t, { toValue: 1, duration: 560, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(900 + (1.15 - j) * 2500)
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [seed, t]);
  const r = 9;
  const tx = t.interpolate({ inputRange: [0, 1], outputRange: [0, to.x - from.x] });
  // An arc: up a little, then down onto the dragon.
  const ty = t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, -(18 + (from.y - to.y) * 0.25), from.y - to.y] });
  const op = t.interpolate({ inputRange: [0, 0.05, 0.9, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: from.x - r,
        bottom: from.y - r,
        width: r * 2,
        height: r * 2,
        borderRadius: r,
        backgroundColor: color,
        borderWidth: 2,
        borderColor: "rgba(255,255,255,0.75)",
        zIndex: 5,
        opacity: op,
        transform: [{ translateX: tx }, { translateY: ty }]
      }}
    />
  );
}

/** Where an enemy is drawn: its transform x/y and scale. */
type Walk = { x: number; y: number; s: number };
/** One straight, steady stretch of an enemy's walk (from == to: standing still). */
type Leg = { from: Walk; to: Walk; t0: number; dur: number };

/** Where a walk made of legs (in order) has got to at time `now`. */
function walkAt(legs: Leg[], now: number): Walk {
  let at = legs[0].from;
  for (const l of legs) {
    if (now < l.t0) return at;
    const p = l.dur <= 0 ? 1 : Math.min(1, (now - l.t0) / l.dur);
    at = { x: l.from.x + (l.to.x - l.from.x) * p, y: l.from.y + (l.to.y - l.from.y) * p, s: l.from.s + (l.to.s - l.from.s) * p };
    if (p < 1) return at;
  }
  return at;
}

/** The body's motion over one stride, for each gait (amp: the enemy's size, already toned down when planted). */
function gaitCurves(clock: Animated.AnimatedInterpolation<number>, gait: Gait, amp: number, drawn = false) {
  const steps = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
  const still = { inputRange: [0, 1], outputRange: [1, 1] };
  // Animated art moves itself (its own hop, steps, squash): the body keeps only a
  // light sway and a little lift, so the motion doesn't double up. Flyers keep
  // their drift (the clip hovers in place).
  if (drawn && gait !== "fly") {
    return {
      lift: clock.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -amp * 0.01, 0] }),
      sway: clock.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["-1.5deg", "1.5deg", "-1.5deg"] }),
      sx: clock.interpolate(still),
      sy: clock.interpolate(still)
    };
  }
  if (gait === "hop") {
    // One hop a stride: squash on landing, stretch on the way up.
    const t = [0, 0.1, 0.3, 0.5, 0.6, 0.72, 1];
    return {
      lift: clock.interpolate({ inputRange: t, outputRange: [0, -amp * 0.05, -amp * 0.13, -amp * 0.05, 0, 0, 0] }),
      sway: clock.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["-2deg", "2deg", "-2deg"] }),
      sx: clock.interpolate({ inputRange: t, outputRange: [1.1, 0.95, 0.97, 0.98, 1.14, 1.02, 1.1] }),
      sy: clock.interpolate({ inputRange: t, outputRange: [0.9, 1.07, 1.03, 1.02, 0.86, 0.98, 0.9] })
    };
  }
  if (gait === "fly") {
    // Hovers a little off the ground and drifts up and down, banking gently.
    return {
      lift: clock.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [-amp * 0.1, -amp * 0.14, -amp * 0.1, -amp * 0.06, -amp * 0.1] }),
      sway: clock.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["-4deg", "4deg", "-4deg"] }),
      sx: clock.interpolate(still),
      sy: clock.interpolate(still)
    };
  }
  if (gait === "stomp") {
    // One heavy step a stride: a slow rise, a sharp drop, a lean into it.
    const t = [0, 0.35, 0.5, 0.56, 0.62, 1];
    return {
      lift: clock.interpolate({ inputRange: t, outputRange: [0, -amp * 0.035, -amp * 0.04, 0, amp * 0.006, 0] }),
      sway: clock.interpolate({ inputRange: [0, 0.5, 0.56, 1], outputRange: ["-2.5deg", "2.5deg", "2deg", "-2.5deg"] }),
      sx: clock.interpolate({ inputRange: t, outputRange: [1, 0.99, 0.99, 1.04, 1.01, 1] }),
      sy: clock.interpolate({ inputRange: t, outputRange: [1, 1.01, 1.01, 0.96, 0.99, 1] })
    };
  }
  // Walk: two steps a stride, a bounce on each and a sway from side to side.
  return {
    lift: clock.interpolate({ inputRange: steps, outputRange: [0, -0.7, -1, -0.7, 0, -0.7, -1, -0.7, 0].map((k) => k * amp * 0.04) }),
    sway: clock.interpolate({ inputRange: steps, outputRange: [-3, -2.1, 0, 2.1, 3, 2.1, 0, -2.1, -3].map((k) => `${k}deg`) }),
    sx: clock.interpolate(still),
    sy: clock.interpolate(still)
  };
}


/**
 * The ground: a flat strip that repeats up the path, seen in perspective (a
 * plane tilted `tilt` degrees back from the bottom edge, viewed from
 * `perspective` px away). Drawn as thin horizontal slices, each the strip
 * scaled for its distance, plain 2D scaling only, so it looks the same on every
 * platform (a real 3D-tilted layer this big doesn't draw on iOS). `scroll` (px
 * of the flat strip, 0..tileH) slides it toward the camera; `top` is how high
 * up the screen it reaches. Only the strip is drawn: its soft sides (baked
 * into the picture) and its far part fade into the zone's painted background
 * behind.
 */
/**
 * Landmarks standing beside the path (rocks, trees), set out along both sides
 * of the ground and drawn in the same perspective: tiny up the path, big
 * near. They stand still during a fight and pass by as the dragon flies on
 * (scroll, in strip units, repeating every LANDMARK_LOOP strips); one passing
 * the camera slides out past the side of the screen.
 */
function Landmarks({ props, width, height, laneCx, stripW, tileH, planeH, perspective: p, tilt, scroll }: {
  props: LaneProp[];
  width: number;
  height: number;
  laneCx: number;
  stripW: number;
  tileH: number;
  planeH: number;
  perspective: number;
  tilt: number;
  scroll: Animated.Value;
}) {
  const cos = Math.cos((tilt * Math.PI) / 180);
  const sin = Math.sin((tilt * Math.PI) / 180);
  const P = tileH * LANDMARK_LOOP;
  // Behind the camera it's gone (faded out) before it wraps round to the far end.
  const L = p * 0.3;
  const COUNT = 12;
  const items = Array.from({ length: COUNT }, (_, n) => {
    const j = jitter(`lm${n}`);
    const side = n % 2 === 0 ? -1 : 1;
    const prop = props[(n * 7 + Math.floor(j * 10)) % props.length];
    const y0 = ((n + 0.5) / COUNT) * P + (j - 1) * (P / COUNT) * 0.6;
    const xoff = side * (0.4 + (jitter(`lmx${n}`) - 0.85) * 1.4) * stripW;
    const h0 = prop.size * stripW * (0.8 + (jitter(`lms${n}`) - 0.85) * 1.3);
    const w0 = h0 * prop.aspect;
    // Sampled along the scroll (the wrap a sharp step), for the native driver.
    const input: number[] = [];
    const tx: number[] = [];
    const ty: number[] = [];
    const sc: number[] = [];
    const op: number[] = [];
    const at = (a: number) => {
      const k = p / (p + a * sin);
      const Y = (a * cos * p) / (p + a * sin);
      return { tx: xoff * k, ty: (h0 / 2) * (1 - k) - Y, k, o: Math.max(0, Math.min(1, Math.min((a + L) / L, (planeH * 0.9 - a) / (planeH * 0.2)))) };
    };
    const push = (sv: number, a: number) => {
      const v = at(a);
      input.push(sv);
      tx.push(v.tx);
      ty.push(v.ty);
      sc.push(v.k);
      op.push(v.o);
    };
    const end = P + tileH;
    const STEP = tileH / 10;
    for (let sv = 0; sv <= end + 0.001; sv += STEP) {
      const a = ((((y0 - sv + L) % P) + P) % P) - L;
      // A wrap between this sample and the next: step across it sharply.
      const aNext = ((((y0 - (sv + STEP) + L) % P) + P) % P) - L;
      push(sv, a);
      if (aNext > a) {
        const sw = sv + (a + L);
        if (sw - 0.01 > sv) push(sw - 0.01, -L);
        push(sw, P - L);
      }
    }
    return { n, prop, w0, h0, sideX: laneCx - w0 / 2, input, tx, ty, sc, op, near: at(((((y0 + L) % P) + P) % P) - L).k };
  });
  // Far ones first, so near ones stand in front.
  items.sort((u, v) => u.near - v.near);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, bottom: 0, width, height }}>
      {items.map((it) => (
        <Animated.Image
          key={it.n}
          source={it.prop.image}
          resizeMode="contain"
          style={{
            position: "absolute",
            left: it.sideX,
            bottom: 0,
            width: it.w0,
            height: it.h0,
            opacity: scroll.interpolate({ inputRange: it.input, outputRange: it.op }),
            transform: [
              { translateX: scroll.interpolate({ inputRange: it.input, outputRange: it.tx }) },
              { translateY: scroll.interpolate({ inputRange: it.input, outputRange: it.ty }) },
              { scale: scroll.interpolate({ inputRange: it.input, outputRange: it.sc }) }
            ]
          }}
        />
      ))}
    </View>
  );
}

/** Art that has been drawn once (so drawing it again needn't wait for it). */
const loadedArt = new Set<ImageSourcePropType>();

/** The far end of the path: shown once loaded (faded in the first time), never half drawn. */
/** Every floor's ground and horizon, fetched once ahead of need, so a new floor's path is ready when the dragon gets there. */
let groundPreloaded = false;
function preloadGround() {
  if (groundPreloaded) return;
  groundPreloaded = true;
  // Every floor's ground, horizon and scenery (so a new floor's path is there
  // when the dragon arrives). Not every enemy's and dragon's art and animation
  // any more: with all 97 animated that was about 230 files (55 MB on the web,
  // over 1 GB to decode) at app open, mostly for floors days away. Enemies are
  // fetched a stage ahead and the dragon's own art when it's shown (above).
  const sources = [
    ...Object.values(laneGroundArt).flatMap((g) => [g?.image, g?.horizon]),
    ...sceneryArt()
  ];
  sources.forEach(prefetchArt);
}

/** Start fetching one picture (once), so it's there when it's first drawn. */
const prefetched = new Set<ImageSourcePropType>();
function prefetchArt(src: ImageSourcePropType | undefined) {
  if (!src || prefetched.has(src)) return;
  prefetched.add(src);
  {
    // resolveAssetSource is native only (the web gets a uri or a number straight from require).
    try {
      const resolve = (Image as { resolveAssetSource?: (s: ImageSourcePropType) => { uri?: string } | undefined }).resolveAssetSource;
      const uri = !src ? undefined : resolve ? resolve(src)?.uri : typeof src === "string" ? src : (src as { uri?: string }).uri;
      if (uri) Image.prefetch(uri).catch(() => undefined);
    } catch {
      // Only a head start: the image still loads when it's drawn.
    }
  }
}

function GroundPlane({ image, full, wide, width, laneCx, stripW, tileH, perspective: p, tilt, top, scroll, bendScroll, bendLoop }: {
  image: ImageSourcePropType;
  full: boolean;
  wide: number;
  width: number;
  laneCx: number;
  stripW: number;
  tileH: number;
  perspective: number;
  tilt: number;
  top: number;
  scroll: Animated.Value;
  bendScroll: Animated.Value;
  bendLoop: number;
}) {
  const geom: BendGeom = { perspective: p, tilt, stripW, tileH };
  const cos = Math.cos((tilt * Math.PI) / 180);
  const sin = Math.sin((tilt * Math.PI) / 180);
  // Screen height Y (from the bottom) <-> distance y along the flat strip.
  const along = (Y: number) => (Y * p) / (cos * p - Y * sin);
  // Finer slices where it's cheap (a full-width strip needs no edge columns): their joins shimmer less as it scrolls.
  const BANDS = full ? 56 : 32;
  const px = (v: number) => PixelRatio.roundToNearestPixel(v);
  // Slice edges on whole screen pixels, touching exactly (an overlap or a gap shows as a line on iOS).
  const edge = (i: number) => px((top * i) / BANDS);
  // Hidden until the strip has loaded, then faded in whole (not slice by slice as
  // each one gets it). A strip that has loaded before shows straight away.
  const known = loadedArt.has(image);
  const shown = useRef(new Animated.Value(known ? 1 : 0)).current;
  const showing = useRef(known);
  const show = () => {
    loadedArt.add(image);
    if (showing.current) return;
    showing.current = true;
    Animated.timing(shown, { toValue: 1, duration: 200, useNativeDriver: true }).start();
  };
  useEffect(() => {
    const t = setTimeout(show, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, bottom: 0, width, height: top, opacity: shown }}>
      {Array.from({ length: BANDS }, (_, i) => {
        const Ya = edge(i);
        const Yb = edge(i + 1);
        const bandH = Yb - Ya;
        if (bandH <= 0) return null;
        const ya = along(Ya);
        const yb = along(Yb);
        const ym = along((Ya + Yb) / 2);
        const kx = p / (p + ym * sin);
        // Squeezed so the slice's bottom and top edges land exactly on strip
        // points ya and yb: neighbouring slices then meet with no step, still or scrolling.
        const ky = bandH / (yb - ya);
        // The strip tiles this band can show, scrolled by up to one tile.
        const t0 = Math.floor(ya / tileH);
        const n = Math.floor((yb + tileH) / tileH) - t0 + 1;
        const boxH = n * tileH;
        const mid = boxH / 2;
        // Put strip point ya (counted from the box's bottom) at the band's bottom edge, after scaling round the box's center.
        const bottom = -mid - (ya - t0 * tileH - mid) * ky;
        // Solid, but for its farthest sliver, which fades into what's beyond (the horizon, or the zone's painting).
        // (A long, eased fade: the path runs on into the distance, toward the landmark, rather than stopping at a line.)
        const fadeIn = Math.max(0, Math.min(1, (top - (Ya + Yb) / 2) / (top * 0.24)));
        const opacity = fadeIn * fadeIn * (3 - 2 * fadeIn);
        if (opacity <= 0.01) return null;
        // The strip on screen here, in one column: the strip's own soft sides
        // (scripts/ground-edges.js) fade it into the painting beside the path.
        const hw = (stripW * kx) / 2;
        // A full-width strip: one column across the screen, the strip repeated side to side (no edges to fade).
        const copies = wide > 1 ? 1 : full ? 2 * Math.ceil((width / 2 + Math.abs(width / 2 - laneCx)) / (stripW * kx) + 0.5) + 1 : 1;
        const cols = [full ? { x0: 0, x1: width } : { x0: laneCx - hw, x1: laneCx + hw }];
        return (
          // A solid slice reaches 1 px into the one above (the same strip carries on there,
          // so it can't be seen): when the screen shakes by part of a pixel, the joins
          // would otherwise open into thin lines. Fading slices don't (doubled alpha shows).
          <Animated.View key={i} style={{ position: "absolute", left: 0, right: 0, bottom: Ya, height: bandH + (opacity >= 0.999 ? 1 : 0), opacity, transform: [{ translateX: bandBend(bendScroll, ym, bendLoop, geom) }] }}>
            {cols.map((c, j) => {
              const x0 = px(c.x0);
              const x1 = px(c.x1);
              if (x1 <= x0) return null;
              return (
                <View key={j} style={{ position: "absolute", left: x0, width: x1 - x0, top: 0, bottom: 0, overflow: "hidden" }}>
                  <Animated.View
                    style={{
                      position: "absolute",
                      left: laneCx - stripW / 2 - x0,
                      width: stripW,
                      bottom,
                      height: boxH,
                      transform: [{ translateY: Animated.multiply(scroll, ky) }, { scaleX: kx }, { scaleY: ky }]
                    }}
                  >
                    {Array.from({ length: n * copies }, (_, t) => (
                      <Image
                        key={t}
                        source={image}
                        onLoad={i === 0 && j === 0 && t === 0 ? show : undefined}
                        resizeMode="stretch"
                        style={{ position: "absolute", left: (Math.floor(t / n) - (copies - 1) / 2) * stripW - (copies > 1 ? 0.5 : 0) - ((wide - 1) / 2) * stripW, bottom: (t % n) * tileH, width: stripW * wide + (copies > 1 ? 1 : 0), height: tileH + 1 }}
                      />
                    ))}
                  </Animated.View>
                </View>
              );
            })}
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

/** A few coins pop out of a fallen enemy, bounce on the path, then fly down to `to` (the gold counter's way). */
function CoinBurst({ burst, to, onDone }: { burst: CoinBurstInfo; to: { x: number; y: number }; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  // Each coin's own spray: sideways spread, how high it pops, a slight delay.
  const coins = useRef(
    Array.from({ length: burst.n }, (_, i) => ({
      dx: (Math.random() - 0.5) * 90 + (i - (burst.n - 1) / 2) * 12,
      up: 14 + Math.random() * 26,
      lag: Math.random() * 0.08
    }))
  ).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 1050, easing: Easing.linear, useNativeDriver: true }).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tx = to.x - burst.x;
  const ty = burst.y - to.y;
  return (
    <>
      {coins.map((c, i) => {
        const a = c.lag;
        const x = t.interpolate({ inputRange: [0, a + 0.001, a + 0.4, a + 0.5, 1], outputRange: [0, 0, c.dx, c.dx, tx], extrapolate: "clamp" });
        const y = t.interpolate({ inputRange: [0, a + 0.001, a + 0.18, a + 0.4, a + 0.5, 1], outputRange: [0, 0, -(c.up + 30), -c.up * 0.2, -c.up * 0.2, ty], extrapolate: "clamp" });
        const opacity = t.interpolate({ inputRange: [0, a + 0.001, a + 0.05, 0.9, 1], outputRange: [0, 0, 1, 1, 0], extrapolate: "clamp" });
        const scale = t.interpolate({ inputRange: [0, a + 0.1, 0.8, 1], outputRange: [0.5, 1, 0.85, 0.55], extrapolate: "clamp" });
        return (
          <Animated.View key={i} pointerEvents="none" style={[styles.coin, { left: burst.x - 8, bottom: burst.y - 8 }, { opacity, transform: [{ translateX: x }, { translateY: y }, { scale }] }]}>
            <GoldIcon size={16} />
          </Animated.View>
        );
      })}
    </>
  );
}

function FloatingNumber({ text, color, style, onDone, crit = false, bump = 0 }: { text: string; color: string; style: object | Array<object | false>; onDone: () => void; crit?: boolean; bump?: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: crit ? 900 : 650, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(({ finished }) => finished && onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A merged hit: the number re-pops and its rise starts over from near the bottom.
  useEffect(() => {
    if (bump === 0) return;
    t.stopAnimation();
    t.setValue(0.12);
    pop.setValue(1.3);
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }),
      Animated.timing(t, { toValue: 1, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true })
    ]).start(({ finished }) => finished && onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bump]);
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [0, crit ? -60 : -46] });
  const scale = crit ? t.interpolate({ inputRange: [0, 0.12, 0.3, 1], outputRange: [0.4, 1.7, 1.15, 1.1] }) : t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.2, 1] });
  const opacity = t.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] });
  if (crit) {
    const spin = t.interpolate({ inputRange: [0, 1], outputRange: ["-25deg", "20deg"] });
    return (
      <Animated.View pointerEvents="none" style={[styles.damage, style, styles.critWrap, { opacity, transform: [{ translateY: y }, { scale }, { rotate: "-6deg" }] }]}>
        <Animated.View style={[styles.critBurst, { transform: [{ rotate: spin }] }]}>
          <Svg width={74} height={74} viewBox="0 0 100 100">
            <Path d={BURST} fill="#ff8a1f" stroke="#ffe14d" strokeWidth={3} strokeLinejoin="round" opacity={0.9} />
          </Svg>
        </Animated.View>
        <Text style={styles.critLabel}>CRIT</Text>
        <Text style={[styles.critNumber, { color }]}>{text}</Text>
      </Animated.View>
    );
  }
  return (
    <Animated.Text pointerEvents="none" style={[styles.damage, style, { color, opacity, transform: [{ translateY: y }, { scale: Animated.multiply(scale, pop) }] }]}>
      {text}
    </Animated.Text>
  );
}

// A 10-point starburst behind a crit's number.
const BURST = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 48 : 26;
    pts.push(`${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
})();

/** Low HP: the fight's edges pulse red, like a heartbeat. */
function LowHpGlow({ on, width, height }: { on: boolean; width: number; height: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) {
      t.stopAnimation();
      Animated.timing(t, { toValue: 0, duration: 250, useNativeDriver: true }).start();
      return;
    }
    const beat = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0.45, duration: 160, useNativeDriver: true }),
        Animated.timing(t, { toValue: 0.85, duration: 140, useNativeDriver: true }),
        Animated.timing(t, { toValue: 0.15, duration: 520, easing: Easing.in(Easing.quad), useNativeDriver: true })
      ])
    );
    beat.start();
    return () => beat.stop();
  }, [on, t]);
  const red = "rgba(220,20,40,0.6)";
  const none = "rgba(220,20,40,0)";
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: t, zIndex: 8 }]}>
      <LinearGradient colors={[red, none]} style={{ position: "absolute", left: 0, right: 0, top: 0, height: height * 0.16 }} />
      <LinearGradient colors={[none, red]} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: height * 0.2 }} />
      <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} colors={[red, none]} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: width * 0.14 }} />
      <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} colors={[none, red]} style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: width * 0.14 }} />
    </Animated.View>
  );
}

/** A jewel that just dropped: pops up with a glint, floats a little and fades. */
function JewelPop({ jewel, n, style, onDone }: { jewel: JewelId; n: number; style: object; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 1500, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const y = t.interpolate({ inputRange: [0, 0.25, 1], outputRange: [10, -40, -70] });
  const scale = t.interpolate({ inputRange: [0, 0.2, 0.35, 1], outputRange: [0.3, 1.35, 1, 1] });
  const opacity = t.interpolate({ inputRange: [0, 0.08, 0.75, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.View pointerEvents="none" style={[styles.jewelPop, style, { opacity, transform: [{ translateY: y }, { scale }] }]}>
      <JewelIcon id={jewel} size={30} />
      <Text style={[styles.jewelPopText, { color: IDLE_CONFIG.jewels.list[jewel].color }]}>
        +{n} {IDLE_CONFIG.jewels.list[jewel].name}
      </Text>
    </Animated.View>
  );
}

function KillRow({ state }: { state: IdleState }) {
  const sizes = stageWaves(state.stage, state.depth, state.tier);
  const total = sizes.reduce((a, b) => a + b, 0);
  const starts = sizes.map((_, w) => sizes.slice(0, w).reduce((a, b) => a + b, 0));
  // The elite wave (the crowd, or a Giant in the boss's place) is coloured from its first slot to its last.
  const eliteW = starts.map((st) => currentWave({ ...state, killsInStage: st })).find((w) => w.trait);
  const eliteStart = eliteW ? eliteW.start : Infinity;
  const eliteEnd = eliteW ? eliteW.start + eliteW.size : Infinity;
  const eliteColor = eliteW ? ELITE_LOOK[eliteW.trait as EliteTrait].color : undefined;
  return (
    // A big crowd packs its dots tighter, and they shrink rather than run off a narrow screen.
    <View style={[styles.killRow, total > 10 && styles.killRowTight]}>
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
              i >= eliteStart && i < eliteEnd && !isLast && { borderColor: eliteColor },
              // A small gap between the waves.
              i > 0 && starts.includes(i) && styles.killDotWaveGap,
              total > 10 && !isLast && styles.killDotSmall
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
  killRow: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", maxWidth: "100%" },
  killRowTight: { gap: 4 },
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
  killDotBoss: { width: 22, height: 22, flexShrink: 0, borderRadius: 11, borderColor: "#ff5f7a", backgroundColor: "rgba(60,0,10,0.7)" },
  killDotBossCurrent: { borderColor: "#ffb3c0", backgroundColor: "rgba(255,95,122,0.55)" },
  killDotWaveGap: { marginLeft: 6 },
  killDotSmall: { width: 12, height: undefined, aspectRatio: 1, flexShrink: 1, minWidth: 6, borderRadius: 6 },
  enemyNameRow: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%" },
  badgeKickerRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  stageText: { color: c.muted, fontSize: 11, fontWeight: "700", ...shadow },
  sprite: { position: "absolute" },
  faceRight: { transform: [{ scaleX: -1 }] },
  burn: { top: "12%", backgroundColor: "rgba(255,120,40,0.75)", shadowColor: "#ff7a2a", shadowOpacity: 0.9, shadowRadius: 16 },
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
  groundShadow: { position: "absolute", bottom: "1%", alignSelf: "center", backgroundColor: "rgba(0,0,0,0.35)" },
  dust: { position: "absolute", bottom: "-2%", alignSelf: "center", backgroundColor: "rgba(214,196,160,0.55)" },
  biteSlash: { position: "absolute" },
  biteMark: { position: "absolute", top: 0, borderRadius: 99, backgroundColor: "#fff6e0", shadowColor: "#ffb36b", shadowOpacity: 0.9, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
  dashStreaks: { position: "absolute", left: 0, top: 0 },
  dashStreak: { position: "absolute", height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.7)" },
  damage: { position: "absolute", zIndex: 7, fontWeight: "900", fontSize: 20, ...shadow },
  hurtText: { fontSize: 17 },
  goldFloat: { position: "absolute", zIndex: 6, flexDirection: "row", alignItems: "center", gap: 5 },
  gold: { color: c.gold, fontWeight: "900", fontSize: 20, ...shadow },
  jewelPop: { position: "absolute", width: 80, alignItems: "center", zIndex: 6 },
  jewelPopText: { fontWeight: "900", fontSize: 13, ...shadow },
  flash: { ...StyleSheet.absoluteFill, backgroundColor: "#fff8ef", zIndex: 10 },
  aura: { position: "absolute", left: "50%", top: "58%", borderRadius: 999 },
  critText: { fontSize: 24 },
  critWrap: { alignItems: "center", justifyContent: "center", width: 90, height: 74, marginLeft: -20, marginBottom: -14 },
  critBurst: { position: "absolute", left: 8, top: 0 },
  critLabel: { color: "#fff6d6", fontSize: 10, fontWeight: "900", letterSpacing: 1.5, ...shadow },
  critNumber: { fontSize: 24, fontWeight: "900", ...shadow },
  zoneText: { color: "#d8c9a0" },
  zoneTitle: { color: "#ffd98a" },
  zoneBanner: { backgroundColor: "rgba(20,14,4,0.85)", borderColor: "#ffd25e" },
  eliteText: { fontSize: 10, fontWeight: "800", marginTop: 1, ...shadow },
  eliteRing: { position: "absolute", bottom: "2%", alignSelf: "center", borderWidth: 2, opacity: 0.9 },
  shield: { position: "absolute", alignSelf: "center", top: "5%", borderWidth: 2, borderColor: "rgba(111,211,255,0.9)", backgroundColor: "rgba(111,211,255,0.18)" },
  dragonHp: { position: "absolute", bottom: 24, left: 10, flexDirection: "row", alignItems: "center", gap: 4, zIndex: 5 },
  dragonHpTrack: { width: 84, height: 6, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.6)", overflow: "hidden" },
  dragonHpFill: { height: "100%" },
  charge: { position: "absolute", bottom: 40, left: 10, flexDirection: "row", alignItems: "center", gap: 4, zIndex: 5 },
  chargeTrack: { flexDirection: "row", gap: 2 },
  chargePip: { width: 10, height: 6, borderRadius: 2, backgroundColor: "rgba(0,0,0,0.6)" },
  chargePipOn: { backgroundColor: "#ff9a3c" },
  chargePipFull: { backgroundColor: "#ffd25e" },
  coin: { position: "absolute", zIndex: 7 },
  stageBeat: { position: "absolute", top: "46%", alignSelf: "center", zIndex: 8 },
  bossAura: { position: "absolute", alignSelf: "center", bottom: "2%", backgroundColor: "rgba(150,10,25,0.55)", shadowColor: "#ff1a2e", shadowOpacity: 0.9, shadowRadius: 18, shadowOffset: { width: 0, height: 0 } },
  bossWarn: { position: "absolute", top: "50%", alignSelf: "center", alignItems: "center", zIndex: 8 },
  bossWarnText: { color: "#ff4d5e", fontSize: 30, fontWeight: "900", letterSpacing: 3, textShadowColor: "rgba(0,0,0,0.85)", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8 },
  bossWarnName: { color: "#ffd9dd", fontSize: 14, fontWeight: "800", textShadowColor: "rgba(0,0,0,0.85)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  stageBeatText: { color: "#fff6de", fontSize: 26, fontWeight: "900", letterSpacing: 1, textShadowColor: "rgba(0,0,0,0.75)", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
  knock: { position: "absolute", top: "52%", alignSelf: "center", alignItems: "center", paddingVertical: 8, paddingHorizontal: 16, borderRadius: 14, backgroundColor: "rgba(40,8,16,0.82)", borderWidth: 1, borderColor: "#ff6b7d", zIndex: 9 },
  knockTitle: { color: "#ff8f9c", fontSize: 18, fontWeight: "900" },
  knockText: { color: c.text, fontSize: 12, fontWeight: "700" },
  farmingText: { color: "#7be0c0", fontWeight: "800" },
  tier: { position: "absolute", bottom: 6, left: 10, color: c.text, fontSize: 11, fontWeight: "800", opacity: 0.85, zIndex: 5, ...shadow },
  tierLevel: { color: "#d7c2ff", fontSize: 11, fontWeight: "900" },
});

// A head start: fetch the art while the app is still opening.
preloadGround();
