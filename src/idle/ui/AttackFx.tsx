// The dragon's attack effects in the battle lane, drawn from plain views (no
// art needed) and coloured by the dragon's element:
// - Claw: three claw streaks raking across the front enemy, and a burst of sparks.
// - Tail Swipe: a crescent sweeping round the dragon through the ring of enemies, with a trail.
// - Breath: a long, narrow cone of flame (a stream of puffs, hot core to coloured edge)
//   aimed at the front enemy, and a blast at its far end.
// Each is driven by the attack's own 0..1 value (native driver), so it costs
// no re-renders. Positions are in the lane's coordinates: x from the left,
// y up from the bottom.

import { useMemo } from "react";
import { Animated, View } from "react-native";
import Svg, { Path } from "react-native-svg";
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
 * A long, narrow cone of flame: puffs leave the mouth over the first half of
 * the Breath, each flying out along the cone (aimed `angle` degrees from
 * straight up the lane, + to the right, `spread` degrees either side),
 * growing as the cone widens and cooling from the hot core colour to the
 * element's edge colour; a blast flares at the far end. `from` is the
 * mouth; `length` how far the flame reaches.
 */
export function BreathFx({ progress, from, length, angle, spread, palette }: { progress: Animated.Value; from: { x: number; y: number }; length: number; angle: number; spread: number; palette: FxPalette }) {
  const puffs = useMemo(
    () =>
      Array.from({ length: PUFFS }, (_, i) => {
        const t0 = 0.02 + (i / PUFFS) * 0.5;
        const life = 0.34 + rand(i, 1) * 0.14;
        const off = (rand(i, 2) - 0.5) * 2 * 0.85;
        const th = ((angle + off * spread) * Math.PI) / 180;
        const reach = length * (0.7 + rand(i, 3) * 0.32);
        const size = 22 + rand(i, 4) * 16;
        // As wide as the cone is where it ends up (a little under, so they overlap into one stream).
        const grow = Math.min(5, Math.max(1.4, (2 * reach * Math.tan((spread * Math.PI) / 180) * 0.5) / size));
        // Hotter in the middle of the stream, the element's colour at its edges.
        const color = Math.abs(off) < 0.35 ? palette.mid : i % 2 ? palette.edge : palette.mid;
        return { t0, life, dx: Math.sin(th) * reach, dy: -Math.cos(th) * reach, size, grow, color };
      }),
    [length, angle, spread, palette]
  );
  const th = (angle * Math.PI) / 180;
  const blast = Math.min(220, Math.max(70, length * Math.tan((spread * Math.PI) / 180) * 1.6));
  const end = { x: from.x + Math.sin(th) * length, y: from.y + Math.cos(th) * length };
  const [b0, b1] = span(0.22, 0.95);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, zIndex: 4 }}>
      {/* The blast at the far end of the flame */}
      <Animated.View
        style={{
          position: "absolute",
          left: end.x - blast / 2,
          bottom: end.y - blast * 0.3,
          width: blast,
          height: blast * 0.6,
          borderRadius: blast,
          backgroundColor: palette.mid,
          opacity: progress.interpolate({ inputRange: [0, b0, (b0 + b1) / 2, b1, 1], outputRange: [0, 0.5, 0.35, 0, 0], extrapolate: "clamp" }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, b0, b1, 1], outputRange: [0.3, 0.6, 1.2, 1.2], extrapolate: "clamp" }) }]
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
                { translateX: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [0, 0, p.dx, p.dx], extrapolate: "clamp" }) },
                { translateY: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [0, 0, p.dy, p.dy], extrapolate: "clamp" }) },
                { scale: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [0.5, 0.5, p.grow, p.grow], extrapolate: "clamp" }) }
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

/** A crit's colours: gold whatever the element, so a big hit reads at a glance. */
export const CRIT_PALETTE: FxPalette = { core: "#fffbe0", mid: "#ffe14d", edge: "#ff9d00" };

/**
 * Three curved claw marks raking diagonally across the target (each tapered
 * at both ends, with a glow in the element's colour, drawn on a beat apart),
 * a ring punching out from the middle and a burst of sparks. A crit is
 * bigger, gold, with a second ring and more sparks. `at` is the target's
 * middle; the dragon's lunge lands about a quarter of the way in.
 */
export function ClawFx({ progress, at, size, palette, crit = false }: { progress: Animated.Value; at: { x: number; y: number }; size: number; palette: FxPalette; crit?: boolean }) {
  const p = crit ? CRIT_PALETTE : palette;
  const k = crit ? 1.35 : 1;
  const len = size * 1.25 * k;
  const thick = size * 0.32 * k;
  const gapPx = size * 0.22 * k;
  const sparks = crit ? 14 : 9;
  const ring = (delay: number, grow: number, color: string, width: number) => {
    const [a, b] = span(0.22 + delay, 0.62 + delay);
    const r = size * 0.5 * k;
    return (
      <Animated.View
        style={{
          position: "absolute",
          left: -r,
          top: -r,
          width: r * 2,
          height: r * 2,
          borderRadius: r,
          borderWidth: width,
          borderColor: color,
          opacity: progress.interpolate({ inputRange: [0, a, a + (b - a) * 0.15, b, 1], outputRange: [0, 0, 0.95, 0, 0], extrapolate: "clamp" }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [0.2, 0.2, grow, grow], extrapolate: "clamp" }) }]
        }}
      />
    );
  };
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: at.x, bottom: at.y, width: 0, height: 0, zIndex: 5 }}>
      {ring(0.02, 1.25, p.mid, Math.max(2, size * 0.035))}
      {crit ? ring(0.08, 1.7, p.core, Math.max(2, size * 0.025)) : null}
      {[-1, 0, 1].map((n) => {
        const [a, b] = span(0.16 + (n + 1) * 0.05, 0.7 + (n + 1) * 0.05);
        const drawn = a + (b - a) * 0.22;
        return (
          <Animated.View
            key={n}
            style={{
              position: "absolute",
              left: -len / 2,
              top: -thick / 2,
              width: len,
              height: thick,
              opacity: progress.interpolate({ inputRange: [0, a, drawn, b, 1], outputRange: [0, 0, 1, 0, 0], extrapolate: "clamp" }),
              transform: [
                { rotate: "-38deg" },
                { translateY: n * gapPx },
                { translateX: progress.interpolate({ inputRange: [0, a, drawn, 1], outputRange: [-len / 2, -len / 2, 0, 0], extrapolate: "clamp" }) },
                { scaleX: progress.interpolate({ inputRange: [0, a, drawn, 1], outputRange: [0.01, 0.01, 1, 1], extrapolate: "clamp" }) }
              ]
            }}
          >
            <Svg width={len} height={thick} viewBox="0 0 100 20" preserveAspectRatio="none">
              <Path d={CLAW_MARK} fill={p.edge} stroke={p.edge} strokeWidth={3.2} strokeLinejoin="round" opacity={0.55} />
              <Path d={CLAW_MARK} fill={p.mid} stroke={p.mid} strokeWidth={1.2} strokeLinejoin="round" />
              <Path d={CLAW_CORE} fill={p.core} />
            </Svg>
          </Animated.View>
        );
      })}
      {Array.from({ length: sparks }, (_, i) => {
        const ang = (i / sparks) * 360 + 15 + rand(i, 7) * 20;
        const far = size * (0.5 + rand(i, 3) * 0.35) * k;
        const [a, b] = span(0.24 + rand(i, 5) * 0.06, 0.7 + rand(i, 9) * 0.1);
        const w = size * (0.12 + rand(i, 11) * 0.1) * k;
        return (
          <Animated.View
            key={`s${i}`}
            style={{
              position: "absolute",
              left: -w / 2,
              top: -2,
              width: w,
              height: 4,
              borderRadius: 2,
              backgroundColor: i % 3 === 0 ? p.core : i % 3 === 1 ? p.mid : p.edge,
              opacity: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [0, 1, 0, 0], extrapolate: "clamp" }),
              transform: [
                { rotate: `${ang}deg` },
                { translateX: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [size * 0.1, size * 0.1, far, far], extrapolate: "clamp" }) },
                { scaleX: progress.interpolate({ inputRange: [0, a, b, 1], outputRange: [1, 1, 0.3, 0.3], extrapolate: "clamp" }) }
              ]
            }}
          />
        );
      })}
    </View>
  );
}

// A claw mark in a 100x20 box: a crescent, thick in the middle and sharp at both ends.
const CLAW_MARK = "M2 15 Q50 -5 98 15 Q50 5 2 15 Z";
// Its hot inner line.
const CLAW_CORE = "M14 13.4 Q50 -0.6 86 13.4 Q50 4.6 14 13.4 Z";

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
