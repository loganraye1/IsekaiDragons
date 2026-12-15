// Plays an animation from a sprite sheet (src/constants/spriteSheets.ts): a
// window the size of one frame over the whole sheet, the sheet stepped along
// frame by frame. The stepping runs on the native driver (a stepped
// interpolation of one 0..count value), so it costs no re-renders.
//
// The sheet is drawn with expo-image, not React Native's Image: RN's iOS image
// cache only keeps decoded images up to 2 MB, so every layer of every animated
// enemy decoded its own full copy of a 9-16 MB sheet (a phone in a crowd fight
// showed about 2 GB of RAM). expo-image keeps one decoded copy per sheet,
// shared by every view showing it, scaled down to the size it's drawn at.
//
// A looping animation plays over and over. A one-shot (loop false) plays once
// each time `play` changes, then falls back to `after` (looping).

import { useEffect, useMemo, useRef } from "react";
import { Image as ExpoImage, type ImageProps as ExpoImageProps } from "expo-image";
import { Animated, Easing, View } from "react-native";
import type { SheetAnim, SpriteSheetSpec } from "../../constants/spriteSheets";

type Props = {
  sheet: SpriteSheetSpec;
  anim: SheetAnim;
  size: number; // frame width = height, px
  loop?: boolean; // default true
  play?: number; // one-shots: change to play it again
  after?: SheetAnim; // one-shots: what loops once it's done
  wash?: { color: string; opacity: number }; // a colour wash over the frames (a later life's variant)
  flash?: { color: string; opacity: Animated.AnimatedInterpolation<number> | Animated.Value }; // a hit flash: the frames in one colour
};

/** translateX / translateY for each frame of a run, stepped (holding each frame for its share of the run). */
function steps(sheet: SpriteSheetSpec, a: SheetAnim, size: number) {
  const input: number[] = [];
  const xs: number[] = [];
  const ys: number[] = [];
  const n = Math.max(1, a.count);
  for (let k = 0; k < n; k += 1) {
    const f = a.from + k;
    const x = -(f % sheet.cols) * size;
    const y = -Math.floor(f / sheet.cols) * size;
    input.push(k, k + 0.999);
    xs.push(x, x);
    ys.push(y, y);
  }
  // The very end holds the last frame.
  input.push(n);
  xs.push(xs[xs.length - 1]);
  ys.push(ys[ys.length - 1]);
  return { input, xs, ys, n };
}

// A loop runs one long clock and wraps it (frame = clock mod frames) instead of
// Animated.loop, which on the web stopped after its first lap and left every
// enemy frozen on its last frame. LAPS laps is days of play.
const LAPS = 100000;
type Clock = Animated.Value; // (a modulo node, typed as a value: only .interpolate is used)

export default function SpriteSheet({ sheet, anim, size, loop = true, play = 0, after, wash, flash }: Props) {
  const t = useRef(new Animated.Value(0)).current;
  const showing = useRef<"main" | "after">("main");
  const main = useMemo(() => steps(sheet, anim, size), [sheet, anim, size]);
  const rest = useMemo(() => (after ? steps(sheet, after, size) : null), [sheet, after, size]);
  const restT = useRef(new Animated.Value(0)).current;
  const mainOpacity = useRef(new Animated.Value(1)).current;
  const mainClock: Clock = useMemo(() => (loop ? (Animated.modulo(t, main.n) as unknown as Clock) : t), [loop, t, main.n]);
  const restClock: Clock = useMemo(() => (rest ? (Animated.modulo(restT, rest.n) as unknown as Clock) : restT), [rest, restT]);

  useEffect(() => {
    const ms = (a: SheetAnim) => (Math.max(1, a.count) / Math.max(1, a.fps)) * 1000;
    let running: Animated.CompositeAnimation | null = null;
    let restLoop: Animated.CompositeAnimation | null = null;
    const startRest = () => {
      if (!after || !rest) return;
      showing.current = "after";
      mainOpacity.setValue(0);
      restT.setValue(0);
      restLoop = Animated.timing(restT, { toValue: rest.n * LAPS, duration: ms(after) * LAPS, easing: Easing.linear, useNativeDriver: true });
      restLoop.start();
    };
    t.setValue(0);
    mainOpacity.setValue(1);
    showing.current = "main";
    if (loop) {
      running = Animated.timing(t, { toValue: main.n * LAPS, duration: ms(anim) * LAPS, easing: Easing.linear, useNativeDriver: true });
      running.start();
    } else {
      running = Animated.timing(t, { toValue: main.n, duration: ms(anim), easing: Easing.linear, useNativeDriver: true });
      running.start(({ finished }) => {
        if (finished) startRest();
      });
    }
    return () => {
      running?.stop();
      restLoop?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [main, rest, loop, play]);

  // Every animated node is made once (per sheet, size and anim), never on a
  // render: the fight re-renders many times a second, and a fresh native-driver
  // node each time (translate interpolations, the flash and wash multiplies)
  // while they animate crashed the iPhone app as a new game's dragon appeared
  // (14 Dec 2026). The flash/wash opacity must itself be a stable node.
  const flashOpacity = flash?.opacity;
  const washOpacity = wash?.opacity;
  const nodes = useMemo(() => {
    const tr = (v: Clock, s: ReturnType<typeof steps>) => [
      { translateX: v.interpolate({ inputRange: s.input, outputRange: s.xs, extrapolate: "clamp" }) },
      { translateY: v.interpolate({ inputRange: s.input, outputRange: s.ys, extrapolate: "clamp" }) }
    ];
    return {
      main: tr(mainClock, main),
      rest: rest ? tr(restClock, rest) : null,
      restOpacity: mainOpacity.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
      flash: flashOpacity !== undefined ? Animated.multiply(mainOpacity, flashOpacity) : null,
      wash: washOpacity !== undefined ? Animated.multiply(mainOpacity, washOpacity) : null
    };
  }, [mainClock, main, restClock, rest, mainOpacity, flashOpacity, washOpacity]);

  const sheetW = sheet.cols * size;
  const sheetH = sheet.rows * size;
  type Transform = typeof nodes.main;
  const layer = (transform: Transform, opacity?: Animated.AnimatedInterpolation<number> | Animated.Value | Animated.AnimatedMultiplication | number, tint?: string) => (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: sheetW,
        height: sheetH,
        opacity: opacity ?? 1,
        transform
      }}
    >
      <ExpoImage
        source={sheet.image as ExpoImageProps["source"]}
        style={{ width: sheetW, height: sheetH }}
        contentFit="fill"
        tintColor={tint ?? null}
        cachePolicy="memory-disk"
        transition={0}
      />
    </Animated.View>
  );
  return (
    <View style={{ width: size, height: size, overflow: "hidden" }}>
      {nodes.rest ? layer(nodes.rest, nodes.restOpacity) : null}
      {layer(nodes.main, mainOpacity)}
      {flash && nodes.flash ? layer(nodes.main, nodes.flash, flash.color) : null}
      {wash && nodes.wash ? layer(nodes.main, nodes.wash, wash.color) : null}
    </View>
  );
}
