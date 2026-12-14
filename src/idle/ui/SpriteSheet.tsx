// Plays an animation from a sprite sheet (src/constants/spriteSheets.ts): a
// window the size of one frame over the whole sheet, the sheet stepped along
// frame by frame. The stepping runs on the native driver (a stepped
// interpolation of one 0..count value), so it costs no re-renders.
//
// A looping animation plays over and over. A one-shot (loop false) plays once
// each time `play` changes, then falls back to `after` (looping).

import { useEffect, useMemo, useRef } from "react";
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

export default function SpriteSheet({ sheet, anim, size, loop = true, play = 0, after, wash }: Props) {
  const t = useRef(new Animated.Value(0)).current;
  const showing = useRef<"main" | "after">("main");
  const main = useMemo(() => steps(sheet, anim, size), [sheet, anim, size]);
  const rest = useMemo(() => (after ? steps(sheet, after, size) : null), [sheet, after, size]);
  const restT = useRef(new Animated.Value(0)).current;
  const mainOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const ms = (a: SheetAnim) => (Math.max(1, a.count) / Math.max(1, a.fps)) * 1000;
    let running: Animated.CompositeAnimation | null = null;
    let restLoop: Animated.CompositeAnimation | null = null;
    const startRest = () => {
      if (!after || !rest) return;
      showing.current = "after";
      mainOpacity.setValue(0);
      restT.setValue(0);
      restLoop = Animated.loop(Animated.timing(restT, { toValue: rest.n, duration: ms(after), easing: Easing.linear, useNativeDriver: true }));
      restLoop.start();
    };
    t.setValue(0);
    mainOpacity.setValue(1);
    showing.current = "main";
    if (loop) {
      running = Animated.loop(Animated.timing(t, { toValue: main.n, duration: ms(anim), easing: Easing.linear, useNativeDriver: true }));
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

  const sheetW = sheet.cols * size;
  const sheetH = sheet.rows * size;
  const layer = (v: Animated.Value, s: ReturnType<typeof steps>, opacity?: Animated.AnimatedInterpolation<number> | Animated.Value | number, tint?: string) => (
    <Animated.Image
      source={sheet.image}
      resizeMode="stretch"
      style={{
        ...(tint ? { tintColor: tint } : null),
        position: "absolute",
        left: 0,
        top: 0,
        width: sheetW,
        height: sheetH,
        opacity: opacity ?? 1,
        transform: [
          { translateX: v.interpolate({ inputRange: s.input, outputRange: s.xs, extrapolate: "clamp" }) },
          { translateY: v.interpolate({ inputRange: s.input, outputRange: s.ys, extrapolate: "clamp" }) }
        ]
      }}
    />
  );
  return (
    <View style={{ width: size, height: size, overflow: "hidden" }}>
      {rest ? layer(restT, rest, mainOpacity.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })) : null}
      {layer(t, main, mainOpacity)}
      {wash ? layer(t, main, Animated.multiply(mainOpacity, wash.opacity) as unknown as Animated.Value, wash.color) : null}
    </View>
  );
}
