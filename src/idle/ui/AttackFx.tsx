// The dragon's attack effects in the battle lane, drawn from plain views (no
// art needed) and coloured by the dragon's element:
// - Claw: three claw streaks raking across the front enemy, and a burst of sparks.
// - Tail Swipe: a crescent sweeping round the dragon through the ring of enemies, with a trail.
// - Breath: a cone of flame (a stream of puffs, hot core to coloured edge)
//   roaring up the lane from the dragon's mouth, and a blast where it hits.
// Each is driven by the attack's own 0..1 value (native driver), so it costs
// no re-renders. Positions are in the lane's coordinates: x from the left,
// y up from the bottom.

import { useMemo } from "react";
import { Animated, View } from "react-native";
import type { IdleElement } from "../idleConfig";

export type FxPalette = { core: string; mid: string; edge: string };

export const FX_PALETTE: Record<IdleElement, FxPalette> = {
  fire: { core: "#fff3b0", mid: "#ffb347", edge: "#ff5a2a" },
  water: { core: "#e8fbff", mid: "#7fd8ff", edge: "#2a7fff" },
  earth: { core: "#f4ffd0", mid: "#c6dc6e", edge: "#7c9a2c" },
  light: { core: "#ffffff", mid: "#ffe28a", edge: "#ffb84a" },
  dark: { core: "#f0e0ff", mid: "#b884ff", edge: "#6a2ad0" }
};

export function fxPalette(element: IdleElement | null | undefined): FxPalette {
  return FX_PALETTE[element ?? "fire"] ?? FX_PALETTE.fire;
}

// A small fixed pseudo-random sequence, so every Breath looks alike (and nothing jumps between renders).
function rand(i: number, salt: number) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** An inputRange piece [a, b] clamped inside (0, 1) and strictly increasing. */
function span(a: number, b: number) {
  const lo = Math.min(0.97, Math.max(0.001, a));
  return [lo, Math.max(lo + 0.01, Math.min(0.999, b))];
}

// ---------- Breath ----------

const PUFFS = 34;

/**
 * Flame roaring up the lane: puffs leave the mouth over the first half of the
 * Breath, each flying up and widening into a cone, growing and cooling from
 * the hot core colour to the element's edge colour; a blast flares where the
 * stream meets the crowd. `from` is the mouth; `length` how far up it reaches.
 */
export function BreathFx({ progress, from, length, width, palette }: { progress: Animated.Value; from: { x: number; y: number }; length: number; width: number; palette: FxPalette }) {
  const puffs = useMemo(
    () =>
      Array.from({ length: PUFFS }, (_, i) => {
        const t0 = 0.02 + (i / PUFFS) * 0.5;
        const life = 0.34 + rand(i, 1) * 0.14;
        const side = (rand(i, 2) - 0.5) * width;
        const reach = length * (0.75 + rand(i, 3) * 0.3);
        const size = width * (0.32 + rand(i, 4) * 0.28);
        // Hotter in the middle of the stream, the element's colour at its edges.
        const middle = Math.abs(rand(i, 2) - 0.5) < 0.18;
        const color = middle ? palette.mid : i % 2 ? palette.edge : palette.mid;
        return { t0, life, side, reach, size, color };
      }),
    [length, width, palette]
  );
  const blast = width * 1.5;
  const [b0, b1] = span(0.22, 0.95);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, zIndex: 4 }}>
      {/* The blast where the stream hits the crowd */}
      <Animated.View
        style={{
          position: "absolute",
          left: from.x - blast / 2,
          bottom: from.y + length - blast * 0.4,
          width: blast,
          height: blast * 0.6,
          borderRadius: blast,
          backgroundColor: palette.mid,
          opacity: progress.interpolate({ inputRange: [0, b0, (b0 + b1) / 2, b1, 1], outputRange: [0, 0.55, 0.4, 0, 0], extrapolate: "clamp" }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, b0, b1, 1], outputRange: [0.3, 0.6, 1.25, 1.25], extrapolate: "clamp" }) }]
        }}
      />
      {puffs.map((p, i) => {
        const [a, b] = span(p.t0, p.t0 + p.life);
        const fadeIn = a + (b - a) * 0.12;
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              left: from.x - p.size / 2,
              bottom: from.y - p.size / 2,
              width: p.size,
              height: p.size,
              borderRadius: p.size,
              alignItems: "center",
              justifyContent: "center",
              opacity: progress.interpolate({ inputRange: [0, a, fadeIn, b, 1], outputRange: [0, 0, 0.95, 0, 0], extrapolate: "clamp" }),
              transform: [
                { translateX: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [0, 0, p.side, p.side], extrapolate: "clamp" }) },
                { translateY: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [0, 0, -p.reach, -p.reach], extrapolate: "clamp" }) },
                { scale: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [0.35, 0.35, 1.7, 1.7], extrapolate: "clamp" }) }
              ]
            }}
          >
            {/* A soft puff: a faint rim, the colour, and a hot centre */}
            <View style={{ position: "absolute", width: p.size, height: p.size, borderRadius: p.size, backgroundColor: p.color, opacity: 0.35 }} />
            <View style={{ position: "absolute", width: p.size * 0.72, height: p.size * 0.72, borderRadius: p.size, backgroundColor: p.color, opacity: 0.75 }} />
            <View style={{ position: "absolute", width: p.size * 0.38, height: p.size * 0.38, borderRadius: p.size, backgroundColor: palette.core, opacity: 0.9 }} />
          </Animated.View>
        );
      })}
    </View>
  );
}

// ---------- Claw ----------

/**
 * Three claw streaks raking diagonally across the target (each drawn on in a
 * flash, a beat apart) and a burst of sparks at the middle. `at` is the
 * target's middle; the dragon's lunge lands about a third of the way in.
 */
export function ClawFx({ progress, at, size, palette }: { progress: Animated.Value; at: { x: number; y: number }; size: number; palette: FxPalette }) {
  const len = size * 1.15;
  const gapPx = size * 0.2;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: at.x, bottom: at.y, width: 0, height: 0, zIndex: 5 }}>
      {[-1, 0, 1].map((k) => {
        const [a, b] = span(0.24 + (k + 1) * 0.04, 0.72 + (k + 1) * 0.04);
        const drawn = a + (b - a) * 0.25;
        return (
          <Animated.View
            key={k}
            style={{
              position: "absolute",
              left: -len / 2,
              top: -3,
              width: len,
              height: 6,
              borderRadius: 3,
              backgroundColor: palette.core,
              borderWidth: 1.5,
              borderColor: palette.edge,
              opacity: progress.interpolate({ inputRange: [0, a, drawn, b, 1], outputRange: [0, 0, 1, 0, 0], extrapolate: "clamp" }),
              transform: [
                { rotate: "-38deg" },
                { translateY: k * gapPx },
                { translateX: progress.interpolate({ inputRange: [0, a, drawn, 1], outputRange: [-len / 2, -len / 2, 0, 0], extrapolate: "clamp" }) },
                { scaleX: progress.interpolate({ inputRange: [0, a, drawn, 1], outputRange: [0.01, 0.01, 1, 1], extrapolate: "clamp" }) }
              ]
            }}
          />
        );
      })}
      {Array.from({ length: 7 }, (_, i) => {
        const ang = (i / 7) * 360 + 20;
        const [a, b] = span(0.3, 0.68);
        return (
          <Animated.View
            key={`s${i}`}
            style={{
              position: "absolute",
              left: -size * 0.09,
              top: -1.5,
              width: size * 0.18,
              height: 3,
              borderRadius: 2,
              backgroundColor: i % 2 ? palette.mid : palette.core,
              opacity: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [0, 1, 0, 0], extrapolate: "clamp" }),
              transform: [{ rotate: `${ang}deg` }, { translateX: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [size * 0.1, size * 0.1, size * 0.55, size * 0.55], extrapolate: "clamp" }) }]
            }}
          />
        );
      })}
    </View>
  );
}

// ---------- Tail Swipe ----------

/**
 * A crescent sweeping round the dragon from one side to the other through the
 * ring of enemies (an arc of a circle, squashed into the ring's ellipse), with
 * two fainter copies trailing behind it. `center` is the middle of the ring.
 */
export function TailFx({ progress, center, rx, ry, palette }: { progress: Animated.Value; center: { x: number; y: number }; rx: number; ry: number; palette: FxPalette }) {
  const d = rx * 2;
  const trail = [
    { lag: 0, opacity: 0.95, color: palette.core, w: 7 },
    { lag: 0.08, opacity: 0.55, color: palette.mid, w: 10 },
    { lag: 0.16, opacity: 0.3, color: palette.edge, w: 13 }
  ];
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: center.x - rx, bottom: center.y - rx, width: d, height: d, zIndex: 4, transform: [{ scaleY: ry / rx }] }}>
      {trail.map((t, i) => {
        const [a, b] = span(0.05 + t.lag, 0.8 + t.lag);
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: d,
              height: d,
              borderRadius: d,
              borderTopWidth: t.w,
              borderRightWidth: t.w * 0.4,
              borderLeftWidth: 0,
              borderBottomWidth: 0,
              borderColor: t.color,
              opacity: progress.interpolate({ inputRange: [0, a, a + (b - a) * 0.2, b, 1], outputRange: [0, 0, t.opacity, 0, 0], extrapolate: "clamp" }),
              // From the left round the far side (up the path) to the right, in front of the dragon.
              transform: [{ rotate: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: ["-150deg", "-150deg", "60deg", "60deg"], extrapolate: "clamp" }) }]
            }}
          />
        );
      })}
    </View>
  );
}
