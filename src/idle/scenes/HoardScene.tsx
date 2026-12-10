// Hoard scene (Relics tab, Hoard view): the dragon's treasure pile. The gold
// mound grows with the gold earned this life (by orders of magnitude), and the
// jewels found so far are scattered over it, a few of each kind, twinkling.
// The dragon sits on top. Tap a jewel for what it does. Painted art from
// constants/hoardArt takes over from the drawn pile when it exists.

import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import DragonImage from "../../components/DragonImage";
import { sceneImages } from "../../constants/assets";
import { hoardBackground, pileArt } from "../../constants/hoardArt";
import { cue } from "../feedback";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG, type JewelId } from "../idleConfig";
import { jewelCount, pileFill, pileTier, totalJewels } from "../idleTreasure";
import { dragonElement, dragonLook, tierArt } from "../idleVisuals";
import type { IdleLoop } from "../useIdleLoop";
import JewelIcon from "../ui/JewelIcon";
import { jewelEffectText } from "../ui/TreasureList";
import { Bubble, SceneFrame, useBob } from "./SceneParts";

/** A repeatable 0..1 sequence (mulberry32), so the pile looks the same each visit. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAX_GEMS = 36;

/** How many of each kind to draw: in proportion to the counts, at least one of any kind owned. */
export function gemsToDraw(counts: Partial<Record<JewelId, number>>, max = MAX_GEMS): JewelId[] {
  const order = IDLE_CONFIG.jewels.order;
  const total = order.reduce((n, id) => n + (counts[id] ?? 0), 0);
  if (total <= 0) return [];
  const shown = Math.min(max, total);
  const out: JewelId[] = [];
  for (const id of order) {
    const n = counts[id] ?? 0;
    if (n > 0) for (let i = 0; i < Math.max(1, Math.round((n / total) * shown)); i += 1) out.push(id);
  }
  // Mix the kinds so one color doesn't clump on one side.
  const r = seeded(7);
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, max);
}

export default function HoardScene({ idle, width, height, onBattle }: { idle: IdleLoop; width: number; height: number; onBattle: () => void }) {
  const state = idle.state;
  const t = state.treasure;
  const gold = t?.gold ?? 0;
  const tier = pileTier(gold);
  const fill = pileFill(gold);
  const tierName = IDLE_CONFIG.jewels.pileTiers[tier].name;
  const jewels = totalJewels(t);
  const [said, setSaid] = useState<{ key: number; text: string; x: number; y: number } | null>(null);

  // The mound: centered, its base a little above the bottom, growing wider and taller with the gold.
  const base = height * 0.94;
  const moundW = width * (0.38 + 0.58 * fill);
  const moundH = height * (0.07 + 0.43 * fill);
  const cx = width / 2;
  const surfaceY = (u: number) => base - moundH * Math.pow(Math.max(0, 1 - u * u), 0.75);

  const counts = t?.jewels ?? {};
  const countsKey = IDLE_CONFIG.jewels.order.map((id) => jewelCount(t, id)).join(",");
  const gems = useMemo(() => {
    const kinds = gemsToDraw(counts);
    const r = seeded(11);
    return kinds.map((id, i) => {
      const u = (r() * 2 - 1) * 0.85;
      const sink = r() * 0.55;
      const top = surfaceY(u);
      const y = top + (base - top) * sink;
      return { id, i, x: cx + u * (moundW / 2), y, size: Math.max(14, Math.min(30, height * 0.06)) * (0.85 + r() * 0.35), tilt: (r() - 0.5) * 40 };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countsKey, moundW, moundH, width, height]);

  const coins = useMemo(() => {
    const r = seeded(3);
    const n = Math.round(8 + 46 * fill);
    return Array.from({ length: n }, () => {
      const u = (r() * 2 - 1) * 1.05;
      const top = surfaceY(Math.min(1, Math.abs(u)) * Math.sign(u));
      const y = top + (base - top) * r() * 0.8;
      return { x: cx + u * (moundW / 2), y, rx: 5 + r() * 4, flip: r() };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fill, moundW, moundH, width, height]);

  const look = dragonLook(state);
  const dragonSize = Math.min(height * 0.36, width * 0.42);
  const peak = surfaceY(0);
  const art = pileArt[tier];

  const tell = (text: string, x: number, y: number) => {
    cue("equip");
    setSaid({ key: Date.now(), text, x: Math.max(6, Math.min(width - 196, x - 95)), y: height - y + 12 });
  };

  return (
    <SceneFrame width={width} height={height} background={hoardBackground ?? sceneImages.cave} shade={0.55} title="The Hoard" subtitle={`${tierName} · ${formatNumber(jewels)} jewel${jewels === 1 ? "" : "s"}`} state={state} onBattle={onBattle}>
      {/* Warm glow off the gold. */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="hoardGlow" cx="50%" cy="92%" r="60%">
            <Stop offset="0" stopColor="#ffc93c" stopOpacity={0.25 + 0.35 * fill} />
            <Stop offset="1" stopColor="#ffc93c" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="goldMound" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#fff1a8" />
            <Stop offset="0.35" stopColor="#ffcc3d" />
            <Stop offset="1" stopColor="#a8650f" />
          </LinearGradient>
          <LinearGradient id="coinFace" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#fff4b5" />
            <Stop offset="1" stopColor="#d18d1a" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill="url(#hoardGlow)" />
        {art ? null : (
          <>
            <Ellipse cx={cx} cy={base + 2} rx={moundW / 2 + 14} ry={8} fill="#000" opacity={0.45} />
            <Path d={moundPath(cx, base, moundW, moundH)} fill="url(#goldMound)" stroke="#6b3d07" strokeWidth={2} />
            {coins.map((k, i) => (
              <Ellipse key={i} cx={k.x} cy={k.y} rx={k.rx} ry={k.rx * (0.35 + k.flip * 0.4)} fill="url(#coinFace)" stroke="#8a520c" strokeWidth={1} />
            ))}
          </>
        )}
      </Svg>
      {art ? <Image source={art} resizeMode="contain" style={{ position: "absolute", left: cx - moundW * 0.6, top: base - moundH * 1.2, width: moundW * 1.2, height: moundH * 1.25 }} /> : null}
      <Pressable
        onPress={() => tell(`${tierName}\n${formatNumber(gold)} gold this life`, cx, peak - dragonSize * 0.8)}
        accessibilityRole="button"
        accessibilityLabel={`${tierName}: ${formatNumber(gold)} gold`}
        style={{ position: "absolute", left: cx - dragonSize / 2, top: peak - dragonSize * 0.8, width: dragonSize, height: dragonSize }}
      >
        <Perched size={dragonSize}>
          <DragonImage element={dragonElement(state.element)} stage={tierArt(state.tier).stage} dragonClass={look.dragonClass} path={look.path} size={dragonSize} />
        </Perched>
      </Pressable>
      {gems.map((g) => (
        <Gem key={`${g.i}-${g.id}`} {...g} onPress={() => tell(`${IDLE_CONFIG.jewels.list[g.id].name} ×${formatNumber(jewelCount(t, g.id))}\n${jewelEffectText(g.id, jewelCount(t, g.id))}`, g.x, g.y - g.size)} />
      ))}
      {jewels === 0 ? <Text style={[styles.note, { top: height * 0.3 }]}>Stage bosses and elite waves drop jewels. They pile up here.</Text> : null}
      {said ? <Bubble key={said.key} text={said.text} left={said.x} bottom={said.y} width={190} /> : null}
    </SceneFrame>
  );
}

/** A soft hill from the base line up to the peak. */
function moundPath(cx: number, base: number, w: number, h: number) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  return `M${l} ${base} C${l + w * 0.18} ${base - h * 0.55}, ${cx - w * 0.22} ${base - h}, ${cx} ${base - h} C${cx + w * 0.22} ${base - h}, ${r - w * 0.18} ${base - h * 0.55}, ${r} ${base} Z`;
}

function Perched({ size, children }: { size: number; children: ReactNode }) {
  const bob = useBob(3600);
  return <Animated.View style={{ transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.025] }) }] }}>{children}</Animated.View>;
}

const Gem = memo(function Gem({ id, i, x, y, size, tilt, onPress }: { id: JewelId; i: number; x: number; y: number; size: number; tilt: number; onPress: () => void }) {
  const glint = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // Each gem catches the light now and then, out of step with the rest.
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1200 + ((i * 977) % 4200)),
        Animated.timing(glint, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(glint, { toValue: 0, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [glint, i]);
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={IDLE_CONFIG.jewels.list[id].name} style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size }}>
      <View style={{ transform: [{ rotate: `${tilt}deg` }] }}>
        <JewelIcon id={id} size={size} />
      </View>
      <Animated.View pointerEvents="none" style={[styles.glint, { left: size * 0.15, top: -size * 0.1, opacity: glint, transform: [{ scale: glint }] }]}>
        <Text style={[styles.glintText, { fontSize: size * 0.6 }]}>✦</Text>
      </Animated.View>
    </Pressable>
  );
});

const shadow = { textShadowColor: "rgba(0,0,0,0.9)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 };
const styles = StyleSheet.create({
  note: { position: "absolute", left: 24, right: 24, textAlign: "center", color: "#ffeab0", fontSize: 13, fontWeight: "800", ...shadow },
  glint: { position: "absolute" },
  glintText: { color: "#ffffff", fontWeight: "900", textShadowColor: "rgba(255,255,255,0.9)", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 6 }
});
