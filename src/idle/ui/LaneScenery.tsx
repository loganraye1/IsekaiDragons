// The scenery round the lane, in layers that move like a real view as the
// dragon walks on (each layer scales about the vanishing point, the far end of
// the path: the nearer the layer, the faster it grows):
// - sky: the floor's far backdrop, barely moving. A floor without one uses its
//   horizon painting, which then pushes in gently toward its own landmark.
// - landmark: the zone's landmark straight ahead (a castle, a volcano). Small on
//   the horizon at the zone's first stage, towering by its Zone Guardian; on to
//   the next zone it slides past and fades while the next one shows in the distance.
// - flanks: hills and trees beside the path, passing outward on every stage walked.
// SceneryBack draws the sky and landmark (behind the ground), SceneryFlanks the
// flanks (over the ground's far end, behind the fight).
// Art: laneSceneryArt in src/constants/laneArt.ts. Everything runs on the native driver.

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { laneGroundArt, laneSceneryArt } from "../../constants/laneArt";
import { IDLE_CONFIG, type VaultFloor } from "../idleConfig";
import { zoneLength, zoneOf } from "../idleZones";

// How far away each layer is, in "zones walked" (the dragon walks 1 per zone):
// a layer z away grows to z / (z - 1) by the zone's end.
const SKY_Z = 14; // ~1.08x over a zone
const HORIZON_Z = 6; // a horizon painting standing in for the sky: ~1.2x
const LANDMARK_Z = 1.45; // ~3.2x: from a speck to towering
// Flanks pass by once a stage: z in stages walked, so they grow ~2.7x as they go.
const FLANK_Z = 1.6;
// Past the end of a zone, the old view keeps coming on (up to here) while it fades.
const PAST = 1.3;
const SAMPLES = [-0.6, -0.3, 0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1, 1.15, 1.3];

/** Where the dragon is in the zone: 0 at its first stage, 1 at its Zone Guardian. */
export function zoneProgress(stage: number, tier: number) {
  const every = zoneLength(tier);
  return ((Math.max(1, stage) - 1) % every) / (every - 1);
}

const grow = (z: number, t: number) => z / (z - t);

/**
 * A box (left, top, w, h) z away, scaled for travel `t` about the vanishing
 * point (vx, vy): its scale, and the shift that keeps the vanishing point still.
 */
function perspective(t: Animated.Value | Animated.AnimatedInterpolation<number>, z: number, box: { left: number; top: number; w: number; h: number }, vx: number, vy: number) {
  const cx = box.left + box.w / 2;
  const cy = box.top + box.h / 2;
  // (An interpolation can be interpolated again; the cast only picks one call signature.)
  const v = t as Animated.Value;
  const range = SAMPLES.filter((s) => s < z - 0.05);
  const s = range.map((u) => grow(z, u));
  return [
    { translateX: v.interpolate({ inputRange: range, outputRange: s.map((k) => (vx - cx) * (1 - k)), extrapolate: "clamp" }) },
    { translateY: v.interpolate({ inputRange: range, outputRange: s.map((k) => (vy - cy) * (1 - k)), extrapolate: "clamp" }) },
    { scale: v.interpolate({ inputRange: range, outputRange: s, extrapolate: "clamp" }) }
  ];
}

/** One zone's view: how far along it the dragon is (t) and how much it shows (o). */
type ZoneView = { zone: number; t: Animated.Value; o: Animated.Value; key: number };

type Props = { floor: VaultFloor; stage: number; tier: number; width: number; height: number; laneCx: number; horizonY: number };

/** The sky and the zone's landmark, behind the ground. `horizonY`: the far end of the path, from the top. */
export function SceneryBack({ floor, stage, tier, width, height, laneCx, horizonY }: Props) {
  const art = laneSceneryArt[floor];
  const sky = art?.sky ?? laneGroundArt[floor]?.horizon;
  const skyZ = art?.sky ? SKY_Z : HORIZON_Z;
  const zone = zoneOf(stage, tier);
  const p = zoneProgress(stage, tier);
  const nextKey = useRef(1);
  const [views, setViews] = useState<ZoneView[]>(() => [{ zone, t: new Animated.Value(p), o: new Animated.Value(1), key: 0 }]);

  useEffect(() => {
    const cur = views[views.length - 1];
    if (cur.zone === zone) {
      // On through the zone: closer to its landmark, in time with the walk to the next fight.
      Animated.timing(cur.t, { toValue: p, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start();
      return;
    }
    // A new zone: the old view comes on past the camera and fades; the new one shows in the distance.
    const fresh: ZoneView = { zone, t: new Animated.Value(p - 0.3), o: new Animated.Value(0), key: nextKey.current++ };
    Animated.parallel([
      Animated.timing(cur.t, { toValue: PAST, duration: 2200, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(cur.o, { toValue: 0, duration: 2200, easing: Easing.in(Easing.quad), useNativeDriver: true })
    ]).start(() => setViews((list) => list.filter((v) => v.key !== cur.key)));
    Animated.parallel([
      Animated.timing(fresh.t, { toValue: p, duration: 2400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(fresh.o, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true })
    ]).start();
    setViews((list) => [...list.slice(-1), fresh]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zone, p]);

  if (!sky) return null;
  const landmarks = art?.landmarks ?? [];
  // The landmark's picture: square, its base near the bottom, standing on the horizon.
  const L = height * 0.14;
  const lmBox = { left: laneCx - L / 2, top: horizonY - L * 0.92, w: L, h: L };
  // A real sky lines its own horizon up with the far end of the path, big enough to
  // cover the screen above and below it; the horizon painting stand-in just covers the screen.
  const skyBox = (() => {
    if (!art?.sky) return { left: 0, top: 0, w: width, h: height };
    const aspect = art.skyAspect ?? 16 / 9;
    const hf = art.skyHorizon ?? 0.75;
    const h = Math.max(width / aspect, horizonY / hf, (height - horizonY) / (1 - hf), (width / 2 + Math.abs(width / 2 - laneCx)) * 2 / aspect);
    return { left: laneCx - (h * aspect) / 2, top: horizonY - h * hf, w: h * aspect, h };
  })();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {views.map((v) => (
        <Animated.View key={v.key} style={[StyleSheet.absoluteFill, { opacity: v.o }]}>
          <Animated.Image
            source={sky}
            resizeMode="cover"
            style={{ position: "absolute", left: skyBox.left, top: skyBox.top, width: skyBox.w, height: skyBox.h, transform: perspective(v.t, skyZ, skyBox, laneCx, horizonY) }}
          />
          {landmarks.length > 0 && landmarks[v.zone % landmarks.length] ? (
            <Animated.Image
              source={landmarks[v.zone % landmarks.length] as ImageSourcePropType}
              resizeMode="contain"
              style={{ position: "absolute", left: lmBox.left, top: lmBox.top, width: L, height: L, transform: perspective(v.t, LANDMARK_Z, lmBox, laneCx, horizonY) }}
            />
          ) : null}
        </Animated.View>
      ))}
    </View>
  );
}

/**
 * Hills and trees beside the path, passing by once a stage. `advance` runs 0 -> 1
 * as the dragon walks on to the next fight (and rests at 1): one copy comes on
 * past the camera and fades while the next comes up from further off, and at
 * rest the new one stands exactly where the old one began, so it loops unseen.
 */
export function SceneryFlanks({ floor, width, height, laneCx, horizonY, advance }: Omit<Props, "stage" | "tier"> & { advance: Animated.Value }) {
  const flanks = laneSceneryArt[floor]?.flanks;
  if (!flanks) return null;
  const w = width * 1.3;
  const h = w / flanks.aspect;
  const box = { left: laneCx - w / 2, top: horizonY + height * 0.3 - h, w, h };
  const coming = advance.interpolate({ inputRange: [0, 1], outputRange: [-0.6, 0] });
  const style = { position: "absolute" as const, left: box.left, top: box.top, width: w, height: h };
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.Image
        source={flanks.image}
        resizeMode="stretch"
        style={[style, { opacity: advance.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.9, 0] }), transform: perspective(advance, FLANK_Z, box, laneCx, horizonY) }]}
      />
      <Animated.Image
        source={flanks.image}
        resizeMode="stretch"
        style={[style, { opacity: advance.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0.6, 1] }), transform: perspective(coming, FLANK_Z, box, laneCx, horizonY) }]}
      />
    </View>
  );
}

/** Every scenery picture, for preloading. */
export function sceneryArt(): ImageSourcePropType[] {
  return Object.values(laneSceneryArt).flatMap((a) => [a?.sky, a?.flanks?.image, ...(a?.landmarks ?? [])]).filter((x): x is ImageSourcePropType => !!x);
}
