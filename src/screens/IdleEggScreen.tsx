// Egg phase of the idle core, shown once at the start of a game:
// 1. pick one of five eggs (look only),
// 2. charge it: essence trickles in on its own and each tap adds a burst,
//    spend essence on egg boosts that last the whole game,
// 3. hatch once the meter is full -> existing hatch animation -> the fight starts.
// Reuses the existing egg art, crack stages, hatch animations, names and colors.

import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { eggCrackStageImages, eggHatchAnimations, eggImages } from "../constants/assets";
import { uiTheme } from "../constants/theme";
import { dragonForms, elementTheme } from "../content";
import { IDLE_CONFIG, type EggBoostId, type IdleElement } from "../idle/idleConfig";
import { canHatch, eggBoostCost, hatchProgress } from "../idle/idleState";
import { formatNumber } from "../idle/formatNumber";
import type { IdleLoop } from "../idle/useIdleLoop";
import { cue } from "../idle/feedback";
import { SafeExpoImage } from "../ui/SafeMedia";
import SignInPrompt from "../idle/ui/SignInPrompt";

const eggForm = (element: IdleElement) => dragonForms.find((f) => f.stage === "egg" && f.element === element);

const BOOST_TEXT: Record<EggBoostId, (level: number) => string> = {
  warmth: (l) => `+${Math.round(l * IDLE_CONFIG.egg.boosts.warmth.effectPerLevel * 100)}% damage`,
  gilding: (l) => `+${Math.round(l * IDLE_CONFIG.egg.boosts.gilding.effectPerLevel * 100)}% gold per kill`
};

function offlineRateLabel() {
  const r: number = IDLE_CONFIG.offline.rateMultiplier;
  return r >= 1 ? "full speed" : r === 0.5 ? "half speed" : `${Math.round(r * 100)}% speed`;
}

export default function IdleEggScreen({ idle }: { idle: IdleLoop }) {
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>ISEKAI DRAGONS</Text>
        <SignInPrompt idle={idle} />
        {idle.state.element ? <Incubate idle={idle} element={idle.state.element} /> : <PickEgg onPick={idle.pickEgg} />}
        <DevReset onReset={idle.resetSave} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------- 1. Pick ----------

function PickEgg({ onPick }: { onPick: (element: IdleElement) => void }) {
  const [selected, setSelected] = useState<IdleElement | null>(null);
  return (
    <>
      <Text style={styles.title}>Choose your egg</Text>
      <Text style={styles.muted}>Deep in the Warden's Vault, five eggs wait. Only one will hatch for you.</Text>
      <View style={styles.eggGrid}>
        {IDLE_CONFIG.egg.elements.map((element) => {
          const form = eggForm(element);
          const theme = elementTheme[element];
          const active = selected === element;
          return (
            <Pressable
              key={element}
              onPress={() => setSelected(element)}
              style={[styles.eggCard, active && { borderColor: theme.primary, backgroundColor: `${theme.primary}22` }]}
            >
              <Image source={eggImages[element]} style={styles.eggThumb} resizeMode="contain" />
              <Text style={[styles.eggName, active && { color: theme.primary }]}>{form?.name ?? element}</Text>
              <Text style={styles.eggDesc} numberOfLines={3}>
                {form?.description ?? ""}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        disabled={!selected}
        onPress={() => selected && onPick(selected)}
        style={[styles.button, !selected && styles.buttonDisabled, selected && { backgroundColor: elementTheme[selected].primary }]}
      >
        <Text style={styles.buttonText}>{selected ? `Take the ${eggForm(selected)?.name ?? selected}` : "Tap an egg"}</Text>
      </Pressable>
    </>
  );
}

// ---------- 2. Charge + boosts, 3. Hatch ----------

type Float = { id: number; x: number };

function Incubate({ idle, element }: { idle: IdleLoop; element: IdleElement }) {
  const { state } = idle;
  const theme = elementTheme[element];
  const form = eggForm(element);
  const progress = hatchProgress(state);
  const ready = canHatch(state);
  const crackStage = Math.min(3, Math.floor(progress * 4));

  const wobble = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const [floats, setFloats] = useState<Float[]>([]);
  const floatId = useRef(0);
  const [hatching, setHatching] = useState(false);

  // Gentle pulse once the egg is ready to hatch.
  useEffect(() => {
    if (!ready) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [ready, glow]);

  function onTap() {
    // Sound and haptic come from the tapEgg action (idle/feedback.ts).
    idle.tapEgg();
    wobble.setValue(0);
    Animated.timing(wobble, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    floatId.current += 1;
    const f = { id: floatId.current, x: (Math.random() - 0.5) * 90 };
    setFloats((list) => [...list.slice(-6), f]);
  }

  const rotate = wobble.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ["0deg", "-7deg", "6deg", "-3deg", "0deg"] });
  const squash = wobble.interpolate({ inputRange: [0, 0.2, 1], outputRange: [1, 0.94, 1] });
  const glowScale = glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const glowOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.35] });

  if (hatching) {
    return <HatchAnimation element={element} onDone={idle.hatch} />;
  }

  return (
    <>
      <Text style={[styles.title, { color: theme.primary }]}>{form?.name ?? element}</Text>
      <Text style={styles.muted}>{form?.aura ?? ""}</Text>

      {idle.offlineReport && idle.offlineReport.essenceGained > 0 ? (
        <Pressable style={styles.banner} onPress={idle.dismissOfflineReport}>
          <Text style={styles.line}>While you were away the egg gathered +{formatNumber(idle.offlineReport.essenceGained)} essence.</Text>
          <Text style={styles.muted}>Tap to dismiss</Text>
        </Pressable>
      ) : null}

      {/* The egg: tap to add essence */}
      <Pressable onPress={onTap} style={styles.eggStage}>
        {ready ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.eggGlow, { backgroundColor: theme.primary, opacity: glowOpacity, transform: [{ scale: glowScale }] }]}
          />
        ) : null}
        <Animated.Image
          source={eggCrackStageImages[element][crackStage]}
          resizeMode="contain"
          style={[styles.eggBig, { transform: [{ rotate }, { scale: squash }] }]}
        />
        {floats.map((f) => (
          <TapFloat key={f.id} x={f.x} color={theme.primary} onDone={() => setFloats((list) => list.filter((g) => g.id !== f.id))} />
        ))}
        <Text style={styles.tapHint}>Tap the egg (+{IDLE_CONFIG.egg.essencePerTap})</Text>
      </Pressable>

      {/* Hatch meter */}
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.line}>Hatch</Text>
          <Text style={styles.muted}>
            {formatNumber(Math.min(state.essenceEarned, IDLE_CONFIG.egg.hatchEssence))} / {formatNumber(IDLE_CONFIG.egg.hatchEssence)}
          </Text>
        </View>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: `${progress * 100}%`, backgroundColor: theme.primary }]} />
        </View>
        <Text style={styles.muted}>
          Essence {formatNumber(Math.floor(state.essence))} · +{IDLE_CONFIG.egg.essencePerSecond}/s on its own ({offlineRateLabel()} while away)
        </Text>
      </View>

      {/* Egg boosts */}
      <Text style={styles.section}>Strengthen the egg</Text>
      <Text style={styles.muted}>Boosts carry into your dragon for the whole game. Spending doesn't slow the hatch meter.</Text>
      {IDLE_CONFIG.egg.boostOrder.map((id) => {
        const b = IDLE_CONFIG.egg.boosts[id];
        const level = state.eggBoosts[id];
        const cost = eggBoostCost(id, level);
        const canBuy = cost !== null && state.essence >= cost;
        return (
          <View key={id} style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.line}>
                {b.name} · {level}/{b.maxLevel}
              </Text>
              <Text style={styles.muted}>{BOOST_TEXT[id](level)}</Text>
            </View>
            <Pressable disabled={!canBuy} onPress={() => idle.buyEggBoost(id)} style={[styles.button, !canBuy && styles.buttonDisabled]}>
              <Text style={styles.buttonText}>{cost === null ? "Maxed" : `+${Math.round(b.effectPerLevel * 100)}% — ${formatNumber(cost)} essence`}</Text>
            </Pressable>
          </View>
        );
      })}

      {/* Hatch */}
      <Pressable
        disabled={!ready}
        onPress={() => {
          cue("hatch");
          setHatching(true);
        }}
        style={[styles.button, styles.hatchButton, { backgroundColor: theme.primary }, !ready && styles.buttonDisabled]}
      >
        <Text style={styles.buttonText}>{ready ? "Hatch!" : `Hatching at ${Math.floor(progress * 100)}%`}</Text>
      </Pressable>
      {ready ? <Text style={[styles.muted, styles.center]}>Leftover essence fades when the egg hatches.</Text> : null}
    </>
  );
}

function TapFloat({ x, color, onDone }: { x: number; color: string; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [0, -70] });
  const opacity = t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.Text pointerEvents="none" style={[styles.tapFloat, { color, opacity, transform: [{ translateX: x }, { translateY: y }] }]}>
      +{IDLE_CONFIG.egg.essencePerTap}
    </Animated.Text>
  );
}

function HatchAnimation({ element, onDone }: { element: IdleElement; onDone: () => void }) {
  const anim = eggHatchAnimations[element];
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };
  useEffect(() => {
    const t = setTimeout(finish, anim?.durationMs ?? 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Pressable onPress={finish} style={styles.hatchStage}>
      {anim ? (
        <SafeExpoImage source={anim.source} contentFit="contain" style={styles.hatchAnim} fallback={<Image source={eggImages[element]} style={styles.hatchAnim} resizeMode="contain" />} />
      ) : (
        <Image source={eggImages[element]} style={styles.hatchAnim} resizeMode="contain" />
      )}
      <Text style={styles.muted}>Tap to skip</Text>
    </Pressable>
  );
}

function DevReset({ onReset }: { onReset: () => void }) {
  const [confirm, setConfirm] = useState(false);
  if (!__DEV__) return null;
  return (
    <Pressable
      onPress={() => {
        if (confirm) {
          onReset();
          setConfirm(false);
        } else setConfirm(true);
      }}
      style={styles.resetButton}
    >
      <Text style={styles.muted}>{confirm ? "Tap again to wipe the idle save" : "Dev: reset idle save"}</Text>
    </Pressable>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ink },
  content: { padding: 16, paddingBottom: 40, gap: 10 },
  kicker: { color: c.faint, fontSize: 11, letterSpacing: 2, marginTop: 8 },
  title: { color: c.text, fontSize: 26, fontWeight: "800" },
  section: { color: c.text, fontSize: 17, fontWeight: "800", marginTop: 6 },
  line: { color: c.text, fontSize: 15, fontWeight: "600" },
  muted: { color: c.muted, fontSize: 13 },
  center: { textAlign: "center" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 },
  card: { backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 6 },
  banner: { backgroundColor: "rgba(143,255,210,0.12)", borderColor: c.green, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 4 },
  eggGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "space-between" },
  eggCard: {
    width: "48%",
    alignItems: "center",
    gap: 4,
    padding: 10,
    borderRadius: uiTheme.radius.md,
    borderWidth: 2,
    borderColor: c.border,
    backgroundColor: c.panelRaised
  },
  eggThumb: { width: 96, height: 110 },
  eggName: { color: c.text, fontWeight: "800", fontSize: 15 },
  eggDesc: { color: c.muted, fontSize: 12, textAlign: "center" },
  eggStage: { height: 300, alignItems: "center", justifyContent: "center" },
  eggGlow: { position: "absolute", width: 200, height: 200, borderRadius: 100 },
  eggBig: { width: 210, height: 250 },
  tapHint: { position: "absolute", bottom: 0, color: c.faint, fontSize: 12 },
  tapFloat: { position: "absolute", top: 40, fontSize: 22, fontWeight: "900", textShadowColor: "#000", textShadowRadius: 4 },
  barTrack: { height: 14, borderRadius: 7, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  barFill: { height: "100%" },
  button: { backgroundColor: c.gold, borderRadius: uiTheme.radius.sm, paddingVertical: 10, alignItems: "center" },
  buttonDisabled: { opacity: 0.35 },
  buttonText: { color: c.goldDark, fontWeight: "800" },
  hatchButton: { paddingVertical: 16, marginTop: 6 },
  hatchStage: { height: 520, alignItems: "center", justifyContent: "center", gap: 10 },
  hatchAnim: { width: "100%", height: 460 },
  resetButton: { alignItems: "center", paddingVertical: 12 }
});
