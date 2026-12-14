// A story chapter, played over the game: the chapter's own art, full and
// slowly drifting, behind a dialogue box, one line per tap (Kindle and the story's people speak; the
// narrator has no portrait). "Two Offers" ends with the destiny choice the
// first time. Playing or skipping files the chapter in the Journal.
// A story beat (idleBeats) plays the same way, headed by its landmark's name,
// over the floor's sky with the landmark in front.

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { sceneImages } from "../../constants/assets";
import { uiTheme } from "../../constants/theme";
import { elementTheme } from "../../content";
import { IDLE_CONFIG, type DestinyId } from "../idleConfig";
import { CHAPTERS, SPEAKER_NAME, canChooseDestiny, chapterLines, chooseDestiny, contextOf, destinyReply, markChapterSeen, storyOf, type ChapterId, type Line } from "../idleStory";
import { beatInfo, markBeatSeen } from "../idleBeats";
import { dungeonBackdrop, landmarkArt } from "../dungeonVisuals";
import { zoneName } from "../idleZones";

// Each chapter's art (the chapter paintings, the opening comic, the title art).
const CHAPTER_ART: Record<ChapterId, ImageSourcePropType> = {
  shell: sceneImages.vaultStone,
  gate: sceneImages.chapter2Light,
  drake: sceneImages.chapter3Water,
  remember: sceneImages.chapter5Earth,
  rises: sceneImages.chapter7Fire,
  offers: sceneImages.chapter9Dark,
  memory: sceneImages.lightMeadow,
  heralds: dungeonBackdrop("water"),
  voidnest: require("../../../assets/story/chapters/voidnest.webp"),
  nightmare: dungeonBackdrop("dark"),
  choice: require("../../../assets/story/chapters/choice.webp"),
  epilogue: require("../../../assets/story/chapters/epilogue.webp")
};
// A cut-out painting shown over a chapter's backdrop.
const CHAPTER_SUBJECT: Partial<Record<ChapterId, ImageSourcePropType>> = {
  memory: require("../../../assets/story/chapters/memory.webp"),
  heralds: require("../../../assets/story/chapters/heralds.webp"),
  nightmare: require("../../../assets/story/chapters/nightmare.webp"),
  // Wide: both roads in full (the island cut out), over the painting zoomed in.
  choice: require("../../../assets/story/chapters/choice-island.webp")
};

// A beat's own art: a full painting (bg; null = plain dark), or a cut-out
// (subject) over the floor's sky. "<beat>:<destiny>" picks by the road chosen.
// Beats without one show their landmark over the floor's sky.
// focusX: where across a 3:2 bg to centre the tall screen's crop (default the middle).
type BeatArt = { bg?: ImageSourcePropType | null; subject?: ImageSourcePropType; focusX?: number };
const STALL = require("../../../assets/story/beats/grizzle-stall.webp");
const CAMP = require("../../../assets/story/beats/dawn-camp.webp");
const VESPER = require("../../../assets/story/beats/vesper.webp");
const HERALD = require("../../../assets/story/beats/herald-watching.webp");
const OLD_LIFE = require("../../../assets/story/beats/old-life.webp");
const FALLS = require("../../../assets/story/beats/guardian-falls.webp");
const RIFT = require("../../../assets/story/beats/rift-crack.webp");
const ECHO = require("../../../assets/story/beats/nights-end.webp");
const BUS_STOP = require("../../../assets/story/beats/bus-stop.webp");
const TOO_QUIET = require("../../../assets/story/beats/too-quiet.webp");
const BEAT_ART: Record<string, BeatArt> = {
  "tide-grizzle": { subject: STALL },
  "earth-grizzle": { subject: STALL },
  "fire-forge": { subject: STALL },
  "dark-grizzle": { subject: STALL },
  "earth-maren": { bg: CAMP },
  "fire-maren": { bg: CAMP },
  "dark-ally:hero": { bg: CAMP },
  "fire-voice": { bg: VESPER },
  "dark-ally:demon": { bg: VESPER },
  "fire-formation": { bg: HERALD },
  "dark-bow": { bg: HERALD },
  "tide-freed": { bg: FALLS },
  "dark-crack": { bg: RIFT },
  // Off-centre in a wide painting: the crop centres on focusX (the Heartstone, the echo's head).
  "earth-heart": { bg: require("../../../assets/story/beats/heartstone.webp"), focusX: 0.33 },
  "dark-glimpse": { bg: ECHO, focusX: 0.4 },
  // Square, the hound small at the bottom: shown whole (soft edges) over itself zoomed.
  "fire-hound": { bg: require("../../../assets/story/beats/going-home.webp"), subject: require("../../../assets/story/beats/going-home-frame.webp") },
  // Later lives
  "life2-grizzle": { subject: STALL },
  "d2-cart": { subject: STALL },
  "d6-blade": { subject: STALL },
  "life2-records": { bg: CAMP },
  "d4-ally:hero": { bg: CAMP },
  "d4-ally:demon": { bg: VESPER },
  "d8-after:hero": { bg: CAMP },
  "d8-after:demon": { bg: VESPER },
  "life2-flash": { bg: BUS_STOP },
  "d10-name": { bg: BUS_STOP },
  "life2-count": { bg: HERALD },
  "d7-quiet": { bg: TOO_QUIET, focusX: 0.25 },
  "d2-pull": { bg: TOO_QUIET, focusX: 0.6 },
  "d5-whisper": { bg: ECHO, focusX: 0.4 },
  "d11-near": { bg: ECHO, focusX: 0.4 },
  "d3-hollow": { bg: require("../../../assets/story/beats/hollow-shapes.webp"), focusX: 0.4 },
  "d9-wyrm-freed": { bg: null, subject: require("../../../assets/story/beats/flying-home.webp") },
  "earth-flash": { bg: null, subject: OLD_LIFE },
  "fire-flash": { bg: null, subject: OLD_LIFE }
};
import type { IdleLoop } from "../useIdleLoop";
import StoryPortrait, { SPEAKER_COLOR } from "./StoryPortrait";

export default function StoryScene({ idle, chapter, beat, replay = false, onClose }: { idle: IdleLoop; chapter?: ChapterId; beat?: string; replay?: boolean; onClose?: () => void }) {
  const { state } = idle;
  const b = beat ? beatInfo(beat) : null;
  const index = b ? -1 : CHAPTERS.findIndex((c) => c.id === chapter);
  const info = index >= 0 ? CHAPTERS[index] : null;
  // The script is fixed when the scene opens (a destiny chosen mid-scene doesn't rewrite it).
  const [lines] = useState(() => (b ? b.lines(contextOf(state)) : chapter ? chapterLines(chapter, contextOf(state)) : []));
  const [destiny] = useState(() => storyOf(state).destiny);
  const beatArt = b ? (BEAT_ART[`${b.id}:${destiny}`] ?? BEAT_ART[b.id] ?? null) : null;
  const backdrop = b ? (beatArt && "bg" in beatArt ? beatArt.bg ?? null : dungeonBackdrop(b.floor)) : CHAPTER_ART[chapter ?? "shell"];
  // A cut-out over the backdrop: the beat's own, else its landmark (smaller, on the horizon); a chapter's painting.
  const subject = b ? (beatArt ? beatArt.subject ?? null : landmarkArt(b.floor, b.zone)) : chapter ? CHAPTER_SUBJECT[chapter] ?? null : null;
  const big = !b || !!beatArt;
  const [i, setI] = useState(0);
  const [reply, setReply] = useState<Line | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const { width, height } = useWindowDimensions();
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 16000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: 16000, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [drift]);
  const offerChoice = !b && chapter === "offers" && !replay && storyOf(state).destiny === null && canChooseDestiny(state);
  const choosing = offerChoice && i >= lines.length && !reply;
  const line: Line | null = reply ?? (i < lines.length ? lines[i] : null);

  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [i, reply, fade]);

  const finish = () => {
    if (!replay) idle.updateArena((s) => (b ? markBeatSeen(s, b.id) : chapter ? markChapterSeen(s, chapter) : s));
    onClose?.();
  };
  const next = () => {
    if (reply) return finish();
    if (i < lines.length - 1) return setI(i + 1);
    if (offerChoice) return setI(lines.length);
    finish();
  };
  const choose = (id: DestinyId) => {
    idle.updateArena((s) => chooseDestiny(s, id, Date.now()));
    setReply(destinyReply(id));
  };
  // Skip: the destiny still has to be chosen, so skipping "Two Offers" jumps to the choice.
  const skip = () => (offerChoice && !reply ? setI(lines.length) : finish());

  const kindleColor = state.element ? elementTheme[state.element].primary : undefined;
  const eye = state.element ? elementTheme[state.element].primary : undefined;
  const color = line ? (line.who === "kindle" && kindleColor ? kindleColor : SPEAKER_COLOR[line.who]) : "#cdb6ff";
  const D = IDLE_CONFIG.story.destinies;

  return (
    <View style={styles.overlay}>
      {backdrop ? (
        <Animated.Image
          source={backdrop}
          resizeMode="cover"
          style={
            beatArt?.focusX !== undefined && height * 1.5 > width
              ? { position: "absolute", top: 0, height, width: height * 1.5, left: Math.min(0, Math.max(width - height * 1.5, width / 2 - beatArt.focusX * height * 1.5)), transform: [{ scale: drift.interpolate({ inputRange: [0, 1], outputRange: [1.05, 1.15] }) }] }
              : { position: "absolute", left: 0, top: 0, width, height, transform: [{ scale: drift.interpolate({ inputRange: [0, 1], outputRange: [1.05, 1.15] }) }] }
          }
        />
      ) : null}
      {subject ? (
        <Animated.Image
          source={subject}
          resizeMode="contain"
          style={
            big
              ? { position: "absolute", left: width * 0.03, top: height * 0.15, width: width * 0.94, height: height * 0.56, transform: [{ scale: drift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }
              : { position: "absolute", left: width * 0.1, top: height * 0.3, width: width * 0.8, height: height * 0.42, transform: [{ translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) }] }
          }
        />
      ) : null}
      {/* Dark only where the words are: the title up top, the dialogue below. */}
      <LinearGradient colors={["rgba(7,5,13,0.75)", "rgba(7,5,13,0)", "rgba(7,5,13,0)", "rgba(7,5,13,0.85)"]} locations={[0, 0.22, 0.55, 0.9]} style={StyleSheet.absoluteFill} />
      <View style={styles.top}>
        <View>
          <Text style={styles.kicker}>{b ? zoneName(b.floor, b.zone).toUpperCase() : `CHAPTER ${index + 1}`}</Text>
          <Text style={styles.title}>{b ? b.title : info?.title}</Text>
        </View>
        {!choosing ? (
          <Pressable onPress={skip} hitSlop={12} accessibilityRole="button">
            <Text style={styles.skip}>{replay ? "Close" : "Skip"}</Text>
          </Pressable>
        ) : null}
      </View>

      {choosing ? (
        <View style={styles.choice}>
          <Text style={styles.choiceTitle}>Choose your destiny</Text>
          <Text style={styles.choiceSub}>A title, an aura and a bonus, and the story follows your road. You can switch at the start of each new life.</Text>
          {(Object.keys(D) as DestinyId[]).map((id) => {
            const d = D[id];
            const bonus = Object.entries(d.bonuses)
              .map(([k, v]) => `+${Math.round((v as number) * 100)}% ${BONUS_NAME[k] ?? k}`)
              .join(" · ");
            return (
              <Pressable key={id} onPress={() => choose(id)} style={[styles.destiny, { borderColor: d.color }]} accessibilityRole="button" accessibilityLabel={`Choose ${d.name}`}>
                <StoryPortrait who={id === "hero" ? "seraphine" : "vesper"} size={52} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.destinyName, { color: d.color }]}>{d.name}</Text>
                  <Text style={styles.destinyText}>{d.blurb}</Text>
                  <Text style={[styles.destinyBonus, { color: d.color }]}>{bonus}</Text>
                  <Text style={styles.destinyFaint}>Title "{d.title}" · {d.name} aura</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : line ? (
        <Pressable style={styles.bottom} onPress={next} accessibilityRole="button" accessibilityLabel="Next line">
          <Animated.View style={[styles.box, { borderColor: color, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
            {line.who !== "narrator" ? (
              <View style={styles.portrait}>
                <StoryPortrait who={line.who} size={64} mood={line.mood} kindleColor={kindleColor} eyeColor={eye} />
              </View>
            ) : null}
            <View style={{ flex: 1, gap: 4 }}>
              {line.who !== "narrator" ? <Text style={[styles.name, { color }]}>{SPEAKER_NAME[line.who]}</Text> : null}
              <Text style={line.who === "narrator" ? styles.narration : styles.text}>{line.text}</Text>
            </View>
          </Animated.View>
          <View style={styles.progress}>
            <Text style={styles.tap}>{reply || (i >= lines.length - 1 && !offerChoice) ? (replay ? "Tap to close" : "Tap to finish: saved in your Journal (Stats)") : "Tap to continue"}</Text>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const BONUS_NAME: Record<string, string> = { hp: "HP", dodge: "dodge", gold: "gold", damage: "damage", critChance: "crit chance" };

const c = uiTheme.colors;
const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 40, backgroundColor: "#07050d" },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", padding: 16, paddingTop: 22 },
  kicker: { color: "#cdb6ff", fontSize: 11, fontWeight: "900", letterSpacing: 2 },
  title: { color: "#fff", fontSize: 24, fontWeight: "900", textShadowColor: "#000", textShadowRadius: 8 },
  skip: { color: c.text, fontSize: 14, fontWeight: "800", backgroundColor: "rgba(0,0,0,0.45)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, overflow: "hidden" },
  bottom: { flex: 1, justifyContent: "flex-end", padding: 12, paddingBottom: 24 },
  box: { flexDirection: "row", gap: 12, alignItems: "flex-start", backgroundColor: "rgba(14,10,26,0.94)", borderWidth: 1.5, borderRadius: 16, padding: 14, minHeight: 120 },
  portrait: { marginTop: 2 },
  name: { fontSize: 12, fontWeight: "900", letterSpacing: 1, textTransform: "uppercase" },
  text: { color: c.text, fontSize: 15.5, lineHeight: 22 },
  narration: { color: "#ece6ff", fontSize: 15.5, lineHeight: 23, fontStyle: "italic" },
  progress: { alignItems: "center", marginTop: 10 },
  tap: { color: "rgba(255,255,255,0.6)", fontSize: 12, fontWeight: "700" },
  choice: { flex: 1, justifyContent: "flex-end", padding: 12, paddingBottom: 24, gap: 10 },
  choiceTitle: { color: c.gold, fontSize: 22, fontWeight: "900", textShadowColor: "#000", textShadowRadius: 8 },
  choiceSub: { color: c.text, fontSize: 13, textShadowColor: "#000", textShadowRadius: 6 },
  destiny: { flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: "rgba(14,10,26,0.95)", borderWidth: 1.5, borderRadius: 16, padding: 12 },
  destinyName: { fontSize: 18, fontWeight: "900" },
  destinyText: { color: c.text, fontSize: 13 },
  destinyBonus: { fontSize: 12.5, fontWeight: "800" },
  destinyFaint: { color: c.faint, fontSize: 11 }
});
