// How an enemy dies in the battle lane, by kind (drawn from plain views over
// its own picture; no extra art):
// - splat (slimes and the cute critters): squashes flat, droplets fly, a puddle spreads and dries up.
// - spiral (flyers): spins down to the ground and lands in a puff of dust.
// - topple (walkers): knocked back away from the dragon, tips over and sinks.
// - crumble (stage bosses, Giants, Zone Guardians): shudders, sinks into the
//   ground and bursts into chunks with a ring of dust (a boss with a flash too).
// - burn (anything but a heavy, felled by Breath): chars black and breaks up into rising embers.
// One 0..1 value on the native driver runs it all (no re-renders); positions are
// in the lane's coordinates (x from the left, feet: y up from the bottom).

import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Image, View, type ImageSourcePropType } from "react-native";

export type DeathStyle = "splat" | "spiral" | "topple" | "crumble" | "burn";

export type EnemyDeathInfo = {
  image: ImageSourcePropType;
  cx: number; // center x of the enemy
  feet: number; // its feet, up from the bottom
  box: number; // its picture's box before scaling
  s: number; // its scale where it fell
  style: DeathStyle;
  boss: boolean; // a stage boss / Giant / Guardian: a bigger send-off
  color: string; // the floor's color (puddles, chunks' tint)
  away: number; // -1 or 1: the side away from the dragon (topple, spiral)
};

const DURATION: Record<DeathStyle, number> = { splat: 750, spiral: 650, topple: 520, crumble: 1000, burn: 700 };

// A small fixed pseudo-random sequence (the same every time, nothing jumps between renders).
function rand(i: number, salt: number) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export default function EnemyDeath({ death, onDone }: { death: EnemyDeathInfo; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  const { style, box, s, cx, feet, boss, away } = death;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: DURATION[style] * (boss ? 1.25 : 1), easing: Easing.linear, useNativeDriver: true }).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const size = box * s; // on screen
  const left = cx - box / 2;
  const bottom = feet - (box - size) / 2; // the box's bottom, so that scaled by s round its center its feet land on `feet`

  // The body: its own moves per style. Scaling happens round the box's center,
  // so a squash is pushed back down to keep its feet on the ground.
  const body = useMemo(() => {
    const keepFeet = (k: Animated.AnimatedInterpolation<number>) => Animated.multiply(Animated.add(1, Animated.multiply(k, -1)), size / 2);
    switch (style) {
      case "splat": {
        const sy = t.interpolate({ inputRange: [0, 0.12, 0.28, 1], outputRange: [1, 1.18, 0.18, 0.12], extrapolate: "clamp" });
        const sx = t.interpolate({ inputRange: [0, 0.12, 0.28, 1], outputRange: [1, 0.88, 1.55, 1.6], extrapolate: "clamp" });
        return {
          opacity: t.interpolate({ inputRange: [0, 0.3, 0.55], outputRange: [1, 1, 0], extrapolate: "clamp" }),
          transform: [{ translateY: keepFeet(sy) }, { scaleX: Animated.multiply(sx, s) }, { scaleY: Animated.multiply(sy, s) }]
        };
      }
      case "spiral": {
        const drop = size * 0.35;
        return {
          opacity: t.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, away * size * 0.25, away * size * 0.1] }) },
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-drop * 0.2, drop], easing: Easing.in(Easing.quad) }) },
            { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${away * 600}deg`] }) },
            { scale: t.interpolate({ inputRange: [0, 1], outputRange: [s, s * 0.45] }) }
          ]
        };
      }
      case "topple":
        return {
          opacity: t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0.9, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, away * size * 0.3, away * size * 0.42], easing: Easing.out(Easing.quad) }) },
            { translateY: t.interpolate({ inputRange: [0, 0.2, 0.45, 1], outputRange: [0, -size * 0.12, 0, size * 0.18] }) },
            { rotate: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["0deg", `${away * 80}deg`, `${away * 92}deg`], easing: Easing.in(Easing.quad) }) },
            { scale: t.interpolate({ inputRange: [0, 1], outputRange: [s, s * 0.85] }) }
          ]
        };
      case "crumble": {
        const sy = t.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [1, 1, 0.35, 0.2], extrapolate: "clamp" });
        return {
          opacity: t.interpolate({ inputRange: [0, 0.5, 0.65], outputRange: [1, 1, 0], extrapolate: "clamp" }),
          transform: [
            // The shudder: quick side to side, settling.
            { translateX: t.interpolate({ inputRange: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3], outputRange: [0, -6, 6, -5, 5, -3, 0], extrapolate: "clamp" }) },
            { translateY: keepFeet(sy) },
            { scaleX: Animated.multiply(t.interpolate({ inputRange: [0, 0.3, 0.6], outputRange: [1, 1.04, 1.25], extrapolate: "clamp" }), s) },
            { scaleY: Animated.multiply(sy, s) }
          ]
        };
      }
      case "burn":
      default:
        return {
          opacity: t.interpolate({ inputRange: [0, 0.35, 0.6], outputRange: [1, 1, 0], extrapolate: "clamp" }),
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 0.6], outputRange: [0, size * 0.06], extrapolate: "clamp" }) },
            { scale: t.interpolate({ inputRange: [0, 0.15, 0.6], outputRange: [s, s * 1.06, s * 0.9], extrapolate: "clamp" }) }
          ]
        };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Charring (burn): the same picture in black, fading in over it.
  const char = style === "burn" ? t.interpolate({ inputRange: [0, 0.3], outputRange: [0, 0.85], extrapolate: "clamp" }) : null;
  // A boss's flash: white over it at the start.
  const flash = boss ? t.interpolate({ inputRange: [0, 0.06, 0.3], outputRange: [0, 0.9, 0], extrapolate: "clamp" }) : null;

  return (
    <>
      {/* Under it, on the ground: the puddle (splat) or the dust ring (crumble, spiral's landing). */}
      {style === "splat" ? <Puddle t={t} cx={cx} feet={feet} size={size} color={death.color} /> : null}
      {style === "crumble" || style === "spiral" ? <DustRing t={t} cx={cx + (style === "spiral" ? away * size * 0.1 : 0)} feet={feet - (style === "spiral" ? size * 0.35 : 0)} size={size * (style === "crumble" ? 1.4 : 0.7)} from={style === "crumble" ? 0.45 : 0.8} /> : null}
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left, bottom, width: box, height: box, zIndex: 2 }, body]}>
        <Image source={death.image} resizeMode="contain" style={{ width: "100%", height: "100%" }} />
        {char ? (
          <Animated.Image source={death.image} resizeMode="contain" style={{ position: "absolute", width: "100%", height: "100%", tintColor: "#1a0b04", opacity: char }} />
        ) : null}
        {flash ? <Animated.Image source={death.image} resizeMode="contain" style={{ position: "absolute", width: "100%", height: "100%", tintColor: "#ffffff", opacity: flash }} /> : null}
      </Animated.View>
      {/* Flying bits: droplets, chunks or embers. */}
      {style === "splat" ? <Bits t={t} n={6} cx={cx} y={feet + size * 0.2} size={size} color={death.color} kind="drop" /> : null}
      {style === "crumble" ? <Bits t={t} n={boss ? 12 : 9} cx={cx} y={feet + size * 0.25} size={size} color={death.color} kind="chunk" /> : null}
      {style === "burn" ? <Bits t={t} n={9} cx={cx} y={feet + size * 0.35} size={size} color="#ff9a3c" kind="ember" /> : null}
      {boss ? <BurstRing t={t} cx={cx} y={feet + size * 0.45} size={size} /> : null}
    </>
  );
}

/** A puddle where a slime splatted: spreads fast, then dries up. */
function Puddle({ t, cx, feet, size, color }: { t: Animated.Value; cx: number; feet: number; size: number; color: string }) {
  const w = size * 0.95;
  const h = size * 0.24;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: cx - w / 2,
        bottom: feet - h * 0.35,
        width: w,
        height: h,
        borderRadius: w / 2,
        backgroundColor: color,
        zIndex: 1,
        opacity: t.interpolate({ inputRange: [0.2, 0.3, 0.7, 1], outputRange: [0, 0.6, 0.45, 0], extrapolate: "clamp" }),
        transform: [{ scale: t.interpolate({ inputRange: [0.2, 0.35, 1], outputRange: [0.3, 1, 1.12], extrapolate: "clamp" }) }]
      }}
    />
  );
}

/** A ring of dust thrown out along the ground (starting at `from` of the way through). */
function DustRing({ t, cx, feet, size, from }: { t: Animated.Value; cx: number; feet: number; size: number; from: number }) {
  const w = size;
  const h = size * 0.28;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: cx - w / 2,
        bottom: feet - h / 2,
        width: w,
        height: h,
        borderRadius: w / 2,
        borderWidth: Math.max(3, size * 0.05),
        borderColor: "rgba(210,190,160,0.85)",
        backgroundColor: "rgba(210,190,160,0.25)",
        zIndex: 3,
        opacity: t.interpolate({ inputRange: [from, from + 0.05, 1], outputRange: [0, 0.9, 0], extrapolate: "clamp" }),
        transform: [{ scale: t.interpolate({ inputRange: [from, 1], outputRange: [0.3, 1.3], extrapolate: "clamp" }) }]
      }}
    />
  );
}

/** A bright ring bursting out of a fallen boss. */
function BurstRing({ t, cx, y, size }: { t: Animated.Value; cx: number; y: number; size: number }) {
  const d = size * 1.1;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: cx - d / 2,
        bottom: y - d / 2,
        width: d,
        height: d,
        borderRadius: d / 2,
        borderWidth: Math.max(4, size * 0.06),
        borderColor: "rgba(255,240,200,0.95)",
        zIndex: 4,
        opacity: t.interpolate({ inputRange: [0, 0.05, 0.45], outputRange: [0, 1, 0], extrapolate: "clamp" }),
        transform: [{ scale: t.interpolate({ inputRange: [0, 0.45], outputRange: [0.2, 1.6], extrapolate: "clamp" }) }]
      }}
    />
  );
}

/** Bits flying out: droplets and chunks arc up and fall back down; embers drift up and wink out. */
function Bits({ t, n, cx, y, size, color, kind }: { t: Animated.Value; n: number; cx: number; y: number; size: number; color: string; kind: "drop" | "chunk" | "ember" }) {
  const salt = kind === "drop" ? 1 : kind === "chunk" ? 2 : 3;
  // When they set off, and how they fly.
  const start = kind === "drop" ? 0.22 : kind === "chunk" ? 0.5 : 0.25;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const a = rand(i, salt);
        const b = rand(i, salt + 7);
        const r = kind === "chunk" ? size * (0.07 + b * 0.07) : kind === "drop" ? size * (0.05 + b * 0.04) : size * (0.03 + b * 0.03);
        const dirX = (a * 2 - 1) * (kind === "ember" ? 0.35 : 1);
        const reachX = dirX * size * (kind === "ember" ? 0.5 : 0.7);
        const up = kind === "ember" ? size * (0.6 + b * 0.6) : size * (0.25 + b * 0.35);
        const p = t.interpolate({ inputRange: [start, 1], outputRange: [0, 1], extrapolate: "clamp" });
        // Arcs: up then back down a bit below where they started; embers just rise, slowing.
        const ty =
          kind === "ember"
            ? p.interpolate({ inputRange: [0, 1], outputRange: [0, -up], easing: Easing.out(Easing.quad) })
            : p.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, -up, size * 0.12] });
        const tint = kind === "chunk" ? (i % 3 === 0 ? color : i % 3 === 1 ? "#7a6a5a" : "#4a3f36") : kind === "ember" ? (i % 2 ? "#ffd27a" : color) : color;
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: cx - r,
              bottom: y - r,
              width: r * 2,
              height: r * 2,
              borderRadius: kind === "chunk" ? r * 0.35 : r,
              backgroundColor: tint,
              zIndex: 4,
              opacity: t.interpolate({ inputRange: [start, start + 0.02, 0.8, 1], outputRange: [0, 1, 1, 0], extrapolate: "clamp" }),
              transform: [
                { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, reachX] }) },
                { translateY: ty },
                { rotate: kind === "chunk" ? p.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${(a - 0.5) * 720}deg`] }) : "0deg" },
                { scale: kind === "ember" ? p.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }) : 1 }
              ]
            }}
          />
        );
      })}
    </>
  );
}
