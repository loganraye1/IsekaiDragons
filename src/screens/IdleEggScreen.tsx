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
import { IDLE_CONFIG, type IdleElement, type TemperamentId } from "../idle/idleConfig";
import { SIGNATURE } from "../idle/idleElements";
import { currentFormName } from "../idle/idleForms";
import { eggBoostCost, eggSpent } from "../idle/idleState";
import { formatNumber } from "../idle/formatNumber";
import type { IdleLoop } from "../idle/useIdleLoop";
import { cue } from "../idle/feedback";
import { SafeExpoImage } from "../ui/SafeMedia";
import SignInPrompt from "../idle/ui/SignInPrompt";

const eggForm = (element: IdleElement) => dragonForms.find((f) => f.stage === "egg" && f.element === element);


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

// What each egg grows into and how it plays (the numbers come from the config).
const PLAYSTYLE: Record<IdleElement, string> = {
  fire: "Plays as: burst damage. Leans on Breath and Tail Swipe to push stages fast.",
  water: "Plays as: control. Takes less damage, so it climbs steadily and safely, even while you're away.",
  earth: "Plays as: a brawler. Breaks through Armored elites that stall other dragons.",
  light: "Plays as: crits and healing. Outlasts enemies in long, hard fights.",
  dark: "Plays as: boss slayer. Strongest against each stage's boss, elite or guardian wave."
};

function EggDetail({ element }: { element: IdleElement }) {
  const theme = elementTheme[element];
  const sig = SIGNATURE[element];
  const beats = IDLE_CONFIG.spirits.beats[element];
  const weakTo = (Object.keys(IDLE_CONFIG.spirits.beats) as IdleElement[]).find((e) => IDLE_CONFIG.spirits.beats[e] === element);
  const forms = [0, 1, 2].map((tier) => currentFormName({ element, tier, evolvePath: tier > 0 ? [0] : [] }));
  return (
    <View style={[styles.card, { borderColor: theme.primary }]}>
      <Text style={[styles.line, { color: theme.primary }]}>
        {sig.name}: its signature effect
      </Text>
      <Text style={styles.muted}>{sig.short}</Text>
      <Text style={styles.muted}>{PLAYSTYLE[element]}</Text>
      <View style={styles.factRow}>
        <Text style={styles.fact}>
          Strong vs <Text style={{ color: elementTheme[beats].primary, fontWeight: "900" }}>{ELEMENT_NAME[beats]}</Text>
        </Text>
        {weakTo ? (
          <Text style={styles.fact}>
            Weak to <Text style={{ color: elementTheme[weakTo].primary, fontWeight: "900" }}>{ELEMENT_NAME[weakTo]}</Text>
          </Text>
        ) : null}
      </View>
      <Text style={styles.faint}>Grows into: {forms.join(" → ")} → more forms you choose as it evolves.</Text>
    </View>
  );
}

const ELEMENT_NAME: Record<IdleElement, string> = { fire: "Fire", water: "Water", earth: "Earth", light: "Light", dark: "Dark" };

function PickEgg({ onPick }: { onPick: (element: IdleElement) => void }) {
  const [selected, setSelected] = useState<IdleElement | null>(null);
  return (
    <>
      <Text style={styles.title}>Choose your egg</Text>
      <Text style={styles.muted}>Deep in the Warden's Vault, five eggs wait. Only one will hatch for you. Its element sets your dragon's signature effect for the whole game.</Text>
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
              accessibilityRole="button"
              accessibilityLabel={`${form?.name ?? element}: ${SIGNATURE[element].name}`}
            >
              <Image source={eggImages[element]} style={styles.eggThumb} resizeMode="contain" />
              <Text style={[styles.eggName, active && { color: theme.primary }]}>{form?.name ?? element}</Text>
              <Text style={[styles.eggSig, { color: SIGNATURE[element].color }]}>{SIGNATURE[element].name}</Text>
              <Text style={styles.eggDesc} numberOfLines={3}>
                {form?.description ?? ""}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {selected ? <EggDetail element={selected} /> : <Text style={[styles.muted, styles.center]}>Tap an egg to learn about it.</Text>}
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

// ---------- 2. Shape the egg (stats + temperament), 3. Hatch ----------

function pct(x: number) {
  return `${Math.round(x * 1000) / 10}%`;
}

function Incubate({ idle, element }: { idle: IdleLoop; element: IdleElement }) {
  const { state } = idle;
  const theme = elementTheme[element];
  const form = eggForm(element);
  const cfg = IDLE_CONFIG.egg;
  const spent = eggSpent(state.eggBoosts);
  const wobble = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const [hatching, setHatching] = useState(false);
  const [confirmSwap, setConfirmSwap] = useState(false);
  const ready = !!state.temperament;
  const crackStage = Math.min(3, Math.floor((spent / cfg.budget) * 4));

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
    idle.tapEgg();
    wobble.setValue(0);
    Animated.timing(wobble, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }

  const rotate = wobble.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ["0deg", "-7deg", "6deg", "-3deg", "0deg"] });
  const squash = wobble.interpolate({ inputRange: [0, 0.2, 1], outputRange: [1, 0.94, 1] });
  const glowScale = glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const glowOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.35] });

  if (hatching) return <HatchAnimation element={element} onDone={idle.hatch} />;

  return (
    <>
      <Text style={[styles.title, { color: theme.primary }]}>{form?.name ?? element}</Text>
      <Text style={styles.muted}>{form?.aura ?? ""} Shape it before it hatches: what you choose here lasts the whole game.</Text>

      <Pressable onPress={onTap} style={styles.eggStageSmall}>
        {ready ? <Animated.View pointerEvents="none" style={[styles.eggGlow, { backgroundColor: theme.primary, opacity: glowOpacity, transform: [{ scale: glowScale }] }]} /> : null}
        <Animated.Image source={eggCrackStageImages[element][crackStage]} resizeMode="contain" style={[styles.eggMid, { transform: [{ rotate }, { scale: squash }] }]} />
      </Pressable>

      {/* Essence budget */}
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.line}>Egg essence</Text>
          <Text style={[styles.line, { color: theme.primary }]}>
            {formatNumber(Math.floor(state.essence))} / {formatNumber(cfg.budget)}
          </Text>
        </View>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: `${(state.essence / cfg.budget) * 100}%`, backgroundColor: theme.primary }]} />
        </View>
        <Text style={styles.muted}>Not enough to max everything: pick a focus. You can undo freely until it hatches; unspent essence fades.</Text>
      </View>

      {/* Stats */}
      <Text style={styles.section}>Egg stats</Text>
      {cfg.boostOrder.map((id) => {
        const b = cfg.boosts[id];
        const level = state.eggBoosts[id];
        const cost = eggBoostCost(id, level);
        const canBuy = cost !== null && state.essence >= cost;
        return (
          <View key={id} style={styles.statCard}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.line}>
                {b.name} <Text style={styles.muted}>· +{pct(b.effectPerLevel)} {b.blurb} per level</Text>
              </Text>
              <View style={styles.pips}>
                {cfg.levelCosts.map((_, i) => (
                  <View key={i} style={[styles.pip, i < level && { backgroundColor: theme.primary, borderColor: theme.primary }]} />
                ))}
                <Text style={styles.muted}>{level > 0 ? ` +${pct(level * b.effectPerLevel)} ${b.blurb}` : " not taken"}</Text>
              </View>
            </View>
            <Pressable disabled={!canBuy} onPress={() => idle.buyEggBoost(id)} style={[styles.smallButton, !canBuy && styles.buttonDisabled, canBuy && { backgroundColor: theme.primary }]} accessibilityRole="button" accessibilityLabel={`Raise ${b.name}`}>
              <Text style={styles.buttonText}>{cost === null ? "Max" : `${cost}`}</Text>
            </Pressable>
          </View>
        );
      })}
      {spent > 0 ? (
        <Pressable onPress={idle.resetEggBoosts} style={styles.linkButton} accessibilityRole="button">
          <Text style={styles.link}>Undo all ({spent} essence back)</Text>
        </Pressable>
      ) : null}

      {/* Temperament */}
      <Text style={styles.section}>Temperament</Text>
      <Text style={styles.muted}>Your dragon's role. It stays through every Evolve; you can choose again after each Rebirth.</Text>
      <TemperamentChoices value={state.temperament} color={theme.primary} onPick={idle.setTemperament} />

      {/* Hatch */}
      <Pressable
        disabled={!ready}
        onPress={() => {
          cue("hatch");
          setHatching(true);
        }}
        style={[styles.button, styles.hatchButton, { backgroundColor: theme.primary }, !ready && styles.buttonDisabled]}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>{ready ? "Hatch!" : "Choose a temperament to hatch"}</Text>
      </Pressable>
      {ready && state.essence >= cfg.levelCosts[0] ? <Text style={[styles.muted, styles.center]}>You still have {Math.floor(state.essence)} essence to spend: it fades when the egg hatches.</Text> : null}
      <Pressable
        onPress={() => {
          if (confirmSwap) idle.unpickEgg();
          else setConfirmSwap(true);
        }}
        style={styles.linkButton}
        accessibilityRole="button"
      >
        <Text style={styles.link}>{confirmSwap ? "Tap again to put this egg back" : "Choose a different egg"}</Text>
      </Pressable>
    </>
  );
}

/** The five temperaments (also used after a Rebirth). */
export function TemperamentChoices({ value, color, onPick }: { value: TemperamentId | null; color: string; onPick: (id: TemperamentId) => void }) {
  return (
    <View style={styles.tempGrid}>
      {IDLE_CONFIG.egg.temperamentOrder.map((id) => {
        const t = IDLE_CONFIG.egg.temperaments[id];
        const on = value === id;
        return (
          <Pressable key={id} onPress={() => onPick(id)} style={[styles.tempCard, on && { borderColor: color, backgroundColor: `${color}22` }]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
            <Text style={[styles.tempName, on && { color }]}>{t.name}</Text>
            <Text style={styles.tempRole}>{t.role}</Text>
            <Text style={styles.tempText}>{t.blurb}</Text>
            <Text style={[styles.tempBonus, { color }]}>{temperamentText(id)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const BONUS_NAME: Record<string, string> = { damage: "damage", hp: "HP", gold: "gold", speed: "attack speed", critChance: "crit chance", dodge: "dodge", doubleStrike: "combo", element: "signature power" };

export function temperamentText(id: TemperamentId) {
  const t = IDLE_CONFIG.egg.temperaments[id] as { bonuses: Record<string, number>; ore?: number };
  const parts = Object.entries(t.bonuses).map(([k, v]) => `+${pct(v)} ${BONUS_NAME[k] ?? k}`);
  if (t.ore) parts.push(`+${pct(t.ore)} Ore`);
  return parts.join(" · ");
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
  resetButton: { alignItems: "center", paddingVertical: 12 },
  faint: { color: c.faint, fontSize: 11 },
  eggSig: { fontSize: 11, fontWeight: "900" },
  factRow: { flexDirection: "row", gap: 14, flexWrap: "wrap" },
  fact: { color: c.text, fontSize: 12 },
  eggStageSmall: { height: 170, alignItems: "center", justifyContent: "center" },
  eggMid: { width: 150, height: 150 },
  statCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, backgroundColor: c.panelRaised, borderWidth: 1, borderColor: c.border },
  pips: { flexDirection: "row", alignItems: "center", gap: 5 },
  pip: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: c.borderStrong },
  smallButton: { minWidth: 62, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 10, backgroundColor: c.gold, alignItems: "center" },
  linkButton: { alignItems: "center", paddingVertical: 8 },
  link: { color: c.muted, fontSize: 13, fontWeight: "700", textDecorationLine: "underline" },
  tempGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tempCard: { width: "48.5%", padding: 10, borderRadius: 12, borderWidth: 1.5, borderColor: c.border, backgroundColor: c.panelRaised, gap: 2 },
  tempName: { color: c.text, fontSize: 15, fontWeight: "900" },
  tempRole: { color: c.faint, fontSize: 10, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  tempText: { color: c.muted, fontSize: 11 },
  tempBonus: { fontSize: 11, fontWeight: "800", marginTop: 2 }
});
