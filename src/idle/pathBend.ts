// The path winds: a gentle S-curve laid along the ground strip, so the path
// swings left and right into the distance instead of running dead straight.
// It is pinned at the camera (the dragon always stands on the path) and seen in
// the same perspective as the ground, so it shrinks with distance and the far
// end stays near the middle. It scrolls with the ground as the dragon walks on.
// The ground draws it slice by slice (bandBend); enemies on the path use bendAt
// for where they stand, so they walk the curve too.

import type { Animated } from "react-native";

/** How far the path swings, in strip widths, and how long one full swing is, in ground tiles. */
export const PATH_BEND = { amp: 0.32, periodTiles: 3 };

export type BendGeom = { perspective: number; tilt: number; stripW: number; tileH: number };

const curve = (u: number, g: BendGeom) => Math.sin((2 * Math.PI * u) / (PATH_BEND.periodTiles * g.tileH));

/** Distance along the flat strip of screen height Y (from the bottom), or null past the far end. */
function along(Y: number, g: BendGeom) {
  const a = (g.tilt * Math.PI) / 180;
  const den = Math.cos(a) * g.perspective - Y * Math.sin(a);
  return den > 0 ? (Y * g.perspective) / den : null;
}

/** The sideways shift (px) of the path at strip distance `ya` with the ground scrolled `scroll` px. */
function shiftAt(ya: number, scroll: number, g: BendGeom) {
  const sin = Math.sin((g.tilt * Math.PI) / 180);
  const kx = g.perspective / (g.perspective + ya * sin);
  return PATH_BEND.amp * g.stripW * kx * (curve(ya + scroll, g) - curve(scroll, g));
}

/** Where the path is (px sideways from the lane's middle) at screen height Y (from the bottom), at rest. */
export function bendAt(Y: number, g: BendGeom, scroll: number) {
  // Past the far end of the ground (the crest and beyond), it's where the far end is.
  const a = (g.tilt * Math.PI) / 180;
  const far = (0.98 * Math.cos(a) * g.perspective) / Math.sin(a);
  return shiftAt(along(Math.min(far, Math.max(0, Y)), g) ?? 0, scroll, g);
}

/**
 * One slice of the ground at strip distance `ya`: its sideways shift as the
 * ground scrolls (`scroll` runs 0..loop px and wraps; loop is a whole number of swings).
 */
export function bandBend(scroll: Animated.Value, ya: number, loop: number, g: BendGeom) {
  const n = 48;
  const input = Array.from({ length: n + 1 }, (_, i) => (loop * i) / n);
  return scroll.interpolate({ inputRange: input, outputRange: input.map((s) => shiftAt(ya, s, g)), extrapolate: "clamp" });
}
