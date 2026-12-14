// Portraits of the story's people: busts in a round frame. A painted portrait
// (assets/story/portraits/<who>.png, a cut-out square bust) when there is one,
// otherwise a vector drawing. Kindle uses its own animated drawing.

import { Image, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import type { Mood, Speaker } from "../idleStory";
import Kindle from "./Kindle";

export const SPEAKER_COLOR: Record<Speaker, string> = {
  narrator: "#cdb6ff",
  kindle: "#b98cff",
  grizzle: "#8fd16a",
  maren: "#9fb6d6",
  seraphine: "#ffd86b",
  vesper: "#a35cff",
  herald: "#ff5a6e",
  echo: "#c9a8ff",
  nightmare: "#6c5a8f"
};

function Grizzle() {
  return (
    <G>
      {/* ears */}
      <Path d="M22 50 L2 34 L30 44 Z" fill="#6fae4c" />
      <Path d="M78 50 L98 34 L70 44 Z" fill="#6fae4c" />
      {/* hood/cloak */}
      <Path d="M18 100 C20 78 34 70 50 70 C66 70 80 78 82 100 Z" fill="#7a5233" />
      {/* head */}
      <Ellipse cx={50} cy={50} rx={26} ry={24} fill="#8fd16a" />
      {/* hat */}
      <Path d="M24 36 C30 18 70 18 76 36 Z" fill="#8a5a2b" />
      <Rect x={20} y={33} width={60} height={6} rx={3} fill="#6b431f" />
      {/* eyes */}
      <Ellipse cx={40} cy={50} rx={5} ry={4} fill="#ffe36b" />
      <Ellipse cx={60} cy={50} rx={5} ry={4} fill="#ffe36b" />
      <Circle cx={41} cy={50} r={2} fill="#1b1030" />
      <Circle cx={61} cy={50} r={2} fill="#1b1030" />
      {/* nose + grin */}
      <Path d="M50 52 L46 60 L54 60 Z" fill="#6fae4c" />
      <Path d="M38 64 Q50 72 62 64" stroke="#1b1030" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Path d="M44 66 L45 69 M56 66 L55 69" stroke="#fff" strokeWidth={2} />
      {/* coin */}
      <Circle cx={74} cy={86} r={7} fill="#ffd86b" stroke="#b58a2a" strokeWidth={1.5} />
    </G>
  );
}

function Maren() {
  return (
    <G>
      <Path d="M14 100 C16 80 30 72 50 72 C70 72 84 80 86 100 Z" fill="#7d8ea8" />
      <Path d="M40 74 L50 90 L60 74" fill="#e8d27a" />
      {/* helmet */}
      <Path d="M26 54 C26 26 74 26 74 54 L74 70 C66 76 34 76 26 70 Z" fill="#b9c6da" />
      <Rect x={30} y={50} width={40} height={6} rx={2} fill="#2a2440" />
      <Path d="M50 30 L50 72" stroke="#8e9bb3" strokeWidth={2} />
      {/* plume */}
      <Path d="M50 28 C58 10 76 8 82 14 C70 14 62 20 56 30 Z" fill="#d94f5c" />
      {/* sun crest */}
      <Circle cx={50} cy={64} r={4} fill="#ffd86b" />
    </G>
  );
}

function Seraphine() {
  return (
    <G>
      <Ellipse cx={50} cy={22} rx={20} ry={5} fill="none" stroke="#ffe9a8" strokeWidth={3} />
      <Path d="M14 100 C16 80 30 72 50 72 C70 72 84 80 86 100 Z" fill="#f3ead2" />
      <Path d="M34 76 L50 96 L66 76" fill="#ffd86b" />
      {/* hair */}
      <Path d="M24 60 C20 30 80 30 76 60 L78 80 L66 70 L34 70 L22 80 Z" fill="#f2d48a" />
      {/* face */}
      <Ellipse cx={50} cy={52} rx={18} ry={20} fill="#f5d9c2" />
      <Path d="M32 44 C38 30 62 30 68 44 C60 38 40 38 32 44 Z" fill="#f2d48a" />
      <Ellipse cx={43} cy={52} rx={2.5} ry={3} fill="#3a2a50" />
      <Ellipse cx={57} cy={52} rx={2.5} ry={3} fill="#3a2a50" />
      <Path d="M45 62 Q50 65 55 62" stroke="#a0606a" strokeWidth={2} fill="none" strokeLinecap="round" />
      {/* circlet */}
      <Path d="M33 40 Q50 34 67 40" stroke="#ffd86b" strokeWidth={2.5} fill="none" />
      <Circle cx={50} cy={36.5} r={3} fill="#fff6c8" />
    </G>
  );
}

function Vesper() {
  return (
    <G>
      <Path d="M10 100 C14 70 26 60 50 60 C74 60 86 70 90 100 Z" fill="#2a1a40" />
      {/* hood */}
      <Path d="M20 80 C14 40 30 14 50 14 C70 14 86 40 80 80 C72 70 28 70 20 80 Z" fill="#3a2458" />
      <Path d="M30 72 C28 46 36 30 50 30 C64 30 72 46 70 72 Z" fill="#0d0816" />
      {/* eyes */}
      <Ellipse cx={42} cy={52} rx={4} ry={2.5} fill="#d6a8ff" />
      <Ellipse cx={58} cy={52} rx={4} ry={2.5} fill="#d6a8ff" />
      {/* clasp */}
      <Circle cx={50} cy={82} r={5} fill="#a35cff" />
      <Path d="M50 77 L52 82 L50 87 L48 82 Z" fill="#1b1030" />
    </G>
  );
}

function Herald() {
  return (
    <G>
      <Path d="M8 100 C14 66 30 56 50 56 C70 56 86 66 92 100 Z" fill="#1a0f24" />
      {/* tall mask */}
      <Path d="M32 82 C26 50 34 16 50 8 C66 16 74 50 68 82 C60 88 40 88 32 82 Z" fill="#2b1e3a" stroke="#ff5a6e" strokeWidth={1.5} />
      {/* rift cracks */}
      <Path d="M40 20 L46 34 L42 44 M60 24 L55 38 L60 50 M44 66 L50 76 L56 68" stroke="#b05cff" strokeWidth={1.8} fill="none" />
      {/* single eye */}
      <Ellipse cx={50} cy={48} rx={9} ry={6} fill="#ff5a6e" />
      <Ellipse cx={50} cy={48} rx={3} ry={5} fill="#2b0710" />
    </G>
  );
}

function Wyrm({ color, eye, glow }: { color: string; eye: string; glow?: boolean }) {
  return (
    <G opacity={glow ? 0.9 : 1}>
      {/* horns */}
      <Path d="M36 30 C30 14 22 8 14 6 C24 14 28 24 30 36 Z" fill={color} />
      <Path d="M64 30 C70 14 78 8 86 6 C76 14 72 24 70 36 Z" fill={color} />
      {/* neck */}
      <Path d="M30 100 C32 80 38 70 50 68 C62 70 68 80 70 100 Z" fill={color} />
      {/* head */}
      <Path d="M28 40 C28 24 72 24 72 40 L70 62 C66 76 58 82 50 82 C42 82 34 76 30 62 Z" fill={color} />
      {/* brow ridges */}
      <Path d="M32 44 L46 48 M68 44 L54 48" stroke="rgba(0,0,0,0.35)" strokeWidth={3} strokeLinecap="round" />
      <Ellipse cx={40} cy={52} rx={5} ry={3.5} fill={eye} />
      <Ellipse cx={60} cy={52} rx={5} ry={3.5} fill={eye} />
      {/* nostrils */}
      <Circle cx={45} cy={72} r={1.6} fill="rgba(0,0,0,0.5)" />
      <Circle cx={55} cy={72} r={1.6} fill="rgba(0,0,0,0.5)" />
      {/* scales */}
      <Path d="M42 88 Q46 84 50 88 Q54 84 58 88" stroke="rgba(0,0,0,0.3)" strokeWidth={2} fill="none" />
    </G>
  );
}

/** Painted portraits, by speaker, with the face's spot in the picture (0..1) to centre in the frame. */
const PAINTED: Partial<Record<Speaker, { src: number; fx: number; fy: number }>> = {
  grizzle: { src: require("../../../assets/story/portraits/grizzle.webp"), fx: 0.5, fy: 0.5 },
  maren: { src: require("../../../assets/story/portraits/maren.webp"), fx: 0.47, fy: 0.42 },
  seraphine: { src: require("../../../assets/story/portraits/seraphine.webp"), fx: 0.55, fy: 0.36 },
  vesper: { src: require("../../../assets/story/portraits/vesper.webp"), fx: 0.5, fy: 0.33 },
  herald: { src: require("../../../assets/story/portraits/herald.webp"), fx: 0.5, fy: 0.32 },
  echo: { src: require("../../../assets/story/portraits/echo.webp"), fx: 0.6, fy: 0.45 },
  nightmare: { src: require("../../../assets/story/portraits/nightmare.webp"), fx: 0.6, fy: 0.42 }
};
const ZOOM = 1.35;
/** Offset that puts the focus point at the frame's centre without showing past the picture's edge. */
const place = (size: number, focus: number) => Math.min(0, Math.max(size - size * ZOOM, size / 2 - focus * size * ZOOM));

export default function StoryPortrait({ who, size = 64, mood = "happy", kindleColor, eyeColor }: { who: Speaker; size?: number; mood?: Mood; kindleColor?: string; eyeColor?: string }) {
  const color = who === "kindle" && kindleColor ? kindleColor : SPEAKER_COLOR[who];
  if (who === "narrator") return null;
  const painted = PAINTED[who];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color, backgroundColor: "rgba(10,6,20,0.9)", overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
      {who === "kindle" ? (
        <Kindle size={size * 1.02} mood={mood} color={color} />
      ) : painted ? (
        <>
          <View style={{ position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: 0.22 }} />
          <Image source={painted.src} style={{ position: "absolute", width: size * ZOOM, height: size * ZOOM, left: place(size, painted.fx), top: place(size, painted.fy) }} resizeMode="contain" />
        </>
      ) : (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`bg-${who}`} cx="50%" cy="40%" r="60%">
              <Stop offset="0" stopColor={color} stopOpacity={0.35} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={100} height={100} fill={`url(#bg-${who})`} />
          {who === "grizzle" ? <Grizzle /> : null}
          {who === "maren" ? <Maren /> : null}
          {who === "seraphine" ? <Seraphine /> : null}
          {who === "vesper" ? <Vesper /> : null}
          {who === "herald" ? <Herald /> : null}
          {who === "echo" ? <Wyrm color="#9a78e0" eye="#fff6ff" glow /> : null}
          {who === "nightmare" ? <Wyrm color="#2a2238" eye={eyeColor ?? "#ff5a6e"} /> : null}
        </Svg>
      )}
    </View>
  );
}
