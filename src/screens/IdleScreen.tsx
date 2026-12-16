// Idle-core entry screen (Stage 6 layout). Owns the one useIdleLoop; shows the
// egg phase until the egg hatches, then the game:
//   1. battle stage (~45% of the screen)
//   2-4. Dragon tab: stat strip + buy selector, currency row, upgrade list
//   5. bottom tab bar (Dragon, Companions, Gear, Relics, Stats, Settings)
// plus the overlays: "while you were away" and the relic choice after an Evolve.
// All game math lives in src/idle/; screens only read state and call actions.

import { StatusBar } from "expo-status-bar";
import { memo, useEffect, useRef, useState, type ComponentProps } from "react";
import { AppState, Pressable, SafeAreaView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Image as ExpoImage } from "expo-image";
import { onAdShowing } from "../services/ads";
import { uiTheme } from "../constants/theme";
import IdleBattleView from "../idle/IdleBattleView";
import KnockCard from "../idle/ui/KnockCard";

/**
 * The fight, kept mounted (path, enemies and dragon stay loaded) while a tab's
 * scene covers it: hidden, it stops re-rendering, and catches up when shown again.
 */
const KeptBattle = memo(
  (props: ComponentProps<typeof IdleBattleView> & { hidden: boolean }) => (
    <View pointerEvents={props.hidden ? "none" : "auto"} style={[StyleSheet.absoluteFill, props.hidden && { opacity: 0 }]}>
      <IdleBattleView state={props.state} lastKills={props.lastKills} width={props.width} height={props.height} />
    </View>
  ),
  (a, b) => a.hidden && b.hidden && a.width === b.width && a.height === b.height
);
import ForgeScene from "../idle/scenes/ForgeScene";
import DenScene from "../idle/scenes/DenScene";
import VaultScene from "../idle/scenes/VaultScene";
import HoardScene from "../idle/scenes/HoardScene";
import HallScene from "../idle/scenes/HallScene";
import AbilityBar from "../idle/ui/AbilityBar";
import { claimableBounties } from "../idle/idleBounties";
import { dailyReady, dayKey } from "../idle/idleDaily";
import { formatNumber } from "../idle/formatNumber";
import { currentFloor, offlineCapMs, offlineRate, temperamentDue } from "../idle/idleState";
import { coachStep } from "../idle/idleCoach";
import { dueHint } from "../idle/idleHints";
import HintBanner from "../idle/ui/HintBanner";
import { initFeedback } from "../idle/feedback";
import { useIdlePrefs } from "../idle/idlePrefs";
import { setTrack, type TrackId } from "../idle/music";
import { dungeonInfo } from "../idle/idleDungeon";
import { useIdleLoop, type IdleLoop } from "../idle/useIdleLoop";
import DragonTab, { type BuyMode } from "../idle/ui/DragonTab";
import IdleSettingsPanel from "../idle/ui/IdleSettingsPanel";
import RelicOffer from "../idle/ui/RelicOffer";
import RelicsTab, { type RelicsView } from "../idle/ui/RelicsTab";
import JewelIcon from "../idle/ui/JewelIcon";
import { IDLE_CONFIG } from "../idle/idleConfig";
import GearTab from "../idle/ui/GearTab";
import StatsTab, { type StatsView } from "../idle/ui/StatsTab";
import AchievementToast from "../idle/ui/AchievementToast";
import GameIcon from "../idle/ui/GameIcon";
import GoldIcon from "../idle/ui/GoldIcon";
import { useAdReward } from "../idle/ui/useShopActions";
import FeedbackPrompt from "../idle/ui/FeedbackPrompt";
import { dueFeedback, type FeedbackPrompt as FeedbackQuestion } from "../idle/idleFeedback";
import { flushFeedback } from "../idle/feedbackSend";
import { canDoubleOffline, doubleOfflineGold } from "../idle/idleShop";
import { milestones } from "../idle/idleMilestones";
import { setPlayerProps, track as trackEvent } from "../services/analytics";
import IdleTabBar, { type IdleTab } from "../idle/ui/IdleTabBar";
import IdleEggScreen from "./IdleEggScreen";
import ArenaScene from "../idle/scenes/ArenaScene";
import ArenaTab from "../idle/ui/ArenaTab";
import DungeonsTab from "../idle/ui/DungeonsTab";
import DungeonScene from "../idle/scenes/DungeonScene";
import ShopTab from "../idle/ui/ShopTab";
import EventScene from "../idle/scenes/EventScene";
import EventTab from "../idle/ui/EventTab";
import EventBanner from "../idle/ui/EventBanner";
import TemperamentPrompt from "../idle/ui/TemperamentPrompt";
import IntroFlow from "../idle/ui/IntroFlow";
import StoryScene from "../idle/ui/StoryScene";
import EvolveCeremony, { type EvolveForm } from "../idle/ui/EvolveCeremony";
import { SIGNATURE } from "../idle/idleElements";
import { dueChapter, type ChapterId } from "../idle/idleStory";
import { beatInfo, dueBeat } from "../idle/idleBeats";
import CloudConflict from "../idle/ui/CloudConflict";
import EnemyIntroHost from "../idle/ui/EnemyIntro";

// The battle stage's share of the screen height (the lane needs the room).
const BATTLE_SHARE = 0.5;

export default function IdleScreen() {
  const idle = useIdleLoop();
  const { prefs, update: updatePrefs, loaded: prefsLoaded } = useIdlePrefs();
  // The opening (title + comic): once per device before the egg; Settings can replay the comic.
  const [replayIntro, setReplayIntro] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  // A chapter read again from the Journal.
  // A chapter or story beat id.
  const [reading, setReading] = useState<string | null>(null);
  // An Evolve plays full screen (EvolveCeremony): spotted as the form going up
  // one step in the same life, its path one longer (a load or Rebirth isn't one).
  const [evolving, setEvolving] = useState<{ from: EvolveForm; to: EvolveForm } | null>(null);
  const lastForm = useRef<(EvolveForm & { depth: number }) | null>(null);
  useEffect(() => {
    if (!idle.ready) return;
    const s = idle.state;
    const now = { element: s.element, tier: s.tier, evolvePath: s.evolvePath ?? [], depth: s.depth };
    const was = lastForm.current;
    lastForm.current = now;
    if (was && s.phase === "fight" && now.depth === was.depth && now.tier === was.tier + 1 && now.evolvePath.length === (was.evolvePath?.length ?? 0) + 1) setEvolving({ from: was, to: now });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idle.ready, idle.state.tier, idle.state.depth]);
  useEffect(() => initFeedback(), []);
  // Analytics: progress events (evolves, Rebirths, chapters, guardians) from each change of
  // the game state, once the save has loaded; every event carries the form and depth.
  const lastState = useRef<typeof idle.state | null>(null);
  useEffect(() => {
    if (!idle.ready) return;
    const prev = lastState.current;
    lastState.current = idle.state;
    if (!prev) {
      setPlayerProps({ tier: idle.state.tier, depth: idle.state.depth });
      return;
    }
    if (prev === idle.state) return;
    for (const m of milestones(prev, idle.state)) trackEvent(m.event, m.props);
    if (prev.tier !== idle.state.tier || prev.depth !== idle.state.depth) setPlayerProps({ tier: idle.state.tier, depth: idle.state.depth });
  }, [idle.ready, idle.state]);
  const [tab, setTabState] = useState<IdleTab>("dragon");
  // Tabs a tip pointed at that haven't been visited since (dot on the tab bar).
  const [dots, setDots] = useState<IdleTab[]>([]);
  const setTab = (t: IdleTab) => {
    if (t !== tab) trackEvent("tab_opened", { tab: t });
    setTabState(t);
    setDots((d) => d.filter((x) => x !== t));
  };
  const [statsView, setStatsView] = useState<StatsView>("bounties");
  // Relics tab: the Vault (relics) or the Hoard (treasure pile); the scene up top follows it.
  const [relicsView, setRelicsView] = useState<RelicsView>("relics");
  // A bounty or daily gift ready to claim while elsewhere: dot the Stats tab and open it on Bounties.
  // The daily gift counts too, so a new day dots the tab.
  const claimable = idle.ready ? claimableBounties(idle.state) + (dailyReady(idle.state, dayKey(Date.now())) ? 1 : 0) : 0;
  useEffect(() => {
    if (claimable === 0 || tab === "stats") return;
    setDots((d) => (d.includes("stats") ? d : [...d, "stats"]));
    setStatsView("bounties");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claimable]);
  // New achievement while elsewhere: dot the Stats tab and open it on Achievements next time.
  useEffect(() => {
    if (!idle.lastAchievements || tab === "stats") return;
    setDots((d) => (d.includes("stats") ? d : [...d, "stats"]));
    setStatsView("achievements");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idle.lastAchievements?.id]);
  // One tip at a time, and never on top of the away report or a relic choice.
  // Also waits while the temperament prompt is up (after a Rebirth, or once for older saves).
  const choosingTemperament = temperamentDue(idle.state);
  // A story chapter plays when reached (after the away report and a relic pick); tips and the temperament prompt wait for it.
  const chapter = idle.ready && !evolving && !idle.offlineReport && !idle.state.relicOffer ? dueChapter(idle.state) : null;
  // A story beat (a short moment between chapters) plays the same way, when no chapter is waiting.
  const beat = idle.ready && !evolving && !idle.offlineReport && !idle.state.relicOffer && !choosingTemperament && !chapter ? dueBeat(idle.state) : null;
  const hint = idle.ready && !evolving && !idle.offlineReport && !idle.state.relicOffer && !choosingTemperament && !chapter && !beat ? dueHint(idle.state) : null;
  useEffect(() => {
    const t = hint?.tab;
    if (t && t !== tab) setDots((d) => (d.includes(t) ? d : [...d, t]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hint?.id]);
  const [mode, setMode] = useState<BuyMode>(1);
  // Kindle's guided first taps (first life only); a tip on screen goes first.
  const coach = idle.ready && !hint && !chapter && !beat && !idle.offlineReport && !idle.state.relicOffer ? coachStep(idle.state) : null;
  const { width, height } = useWindowDimensions();

  // Feedback questions: one at a time, only when nothing else is asking for attention.
  const [openedAt] = useState(() => Date.now());
  const [question, setQuestion] = useState<FeedbackQuestion | null>(null);
  useEffect(() => void flushFeedback(), []);
  const quiet = idle.ready && !evolving && prefsLoaded && prefs.feedbackPrompts && !hint && !chapter && !beat && !reading && !idle.offlineReport && !idle.state.relicOffer && !choosingTemperament && !idle.cloud.conflict;
  const dueQuestion = quiet && !question ? dueFeedback(idle.state, prefs.feedbackAsked, prefs.feedbackLastAt, openedAt, Date.now()) : null;
  useEffect(() => {
    if (!dueQuestion) return;
    setQuestion(dueQuestion);
    // Counted as asked as soon as it shows: skipping it never brings it back.
    updatePrefs({ feedbackAsked: [...prefs.feedbackAsked, dueQuestion.id], feedbackLastAt: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueQuestion?.id]);

  // Music: the title theme through the opening (title, comic, the egg until it
  // hatches), then the floor's loop; a dungeon run plays its own floor's.
  const dungeonRun = tab === "dungeons" ? idle.state.dungeon?.run : null;
  const track: TrackId | null = !idle.ready || !prefsLoaded
    ? null
    : replayIntro || idle.state.phase === "egg"
      ? "title"
      : dungeonRun
        ? dungeonInfo(dungeonRun.id)?.floor ?? currentFloor(idle.state.tier, idle.state.depth)
        : currentFloor(idle.state.tier, idle.state.depth);
  useEffect(() => setTrack(track), [track]);
  useEffect(() => () => setTrack(null), []);

  // In the background the whole screen is let go (the fight's art and animations
  // are hundreds of MB decoded) and the shared image cache emptied: iOS shuts
  // down a background app that holds that much, so coming back (or an ad) started
  // the game over from its loading screen (14 Dec 2026). It all loads again on return.
  // The same while a rewarded ad loads and plays (its video needs the room), and
  // on iOS's low-memory warning the shared image cache is emptied at once.
  const [backgrounded, setBackgrounded] = useState(false);
  const [adShowing, setAdShowing] = useState(false);
  const away = backgrounded || adShowing;
  useEffect(() => {
    const clear = () => void ExpoImage.clearMemoryCache().catch(() => undefined);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") {
        setBackgrounded(true);
        clear();
      } else if (s === "active") setBackgrounded(false);
    });
    const low = AppState.addEventListener("memoryWarning", clear);
    const ads = onAdShowing((showing) => {
      setAdShowing(showing);
      if (showing) clear();
    });
    return () => {
      sub.remove();
      low.remove();
      ads();
    };
  }, []);

  if (away) return <View style={styles.root} />;

  if (!idle.ready || !prefsLoaded) {
    return (
      <View style={[styles.root, styles.center]}>
        <Text style={styles.muted}>Loading…</Text>
      </View>
    );
  }

  if (replayIntro) return <IntroFlow comicOnly onDone={() => setReplayIntro(false)} />;

  if (idle.state.phase === "egg" && !idle.state.element && !prefs.introSeen) {
    return (
      <IntroFlow
        onDone={(signIn) => {
          updatePrefs({ introSeen: true });
          setSignInOpen(!!signIn);
        }}
      />
    );
  }

  if (idle.state.phase === "egg") {
    return (
      <View style={{ flex: 1 }}>
        <IdleEggScreen idle={idle} signInOpen={signInOpen} />
        <CloudConflict idle={idle} />
      </View>
    );
  }

  // Phones only: cap the stage on wide windows (web/tablet) so it stays portrait-shaped.
  const stageWidth = Math.min(width, 560);
  const stageHeight = Math.round(height * BATTLE_SHARE);
  // Each tab but Dragon and Settings has its own scene in the battle's place; its chip goes back to the fight.
  const toBattle = () => setTab("dragon");
  const sceneProps = { idle, width: stageWidth, height: stageHeight, onBattle: toBattle };
  const scene =
    tab === "gear" ? <ForgeScene {...sceneProps} /> : tab === "companions" ? <DenScene {...sceneProps} /> : tab === "relics" ? (relicsView === "hoard" ? <HoardScene {...sceneProps} /> : <VaultScene {...sceneProps} />) : tab === "stats" ? <HallScene {...sceneProps} /> : tab === "arena" ? <ArenaScene {...sceneProps} /> : tab === "dungeons" ? <DungeonScene {...sceneProps} /> : tab === "event" ? <EventScene {...sceneProps} /> : null;

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={[styles.column, { width: stageWidth }]}>
        <View style={{ width: stageWidth, height: stageHeight }}>
          {/* The fight keeps running under a tab's scene, still mounted (nothing to reload coming back); hidden, it doesn't redraw. */}
          <KeptBattle hidden={!!scene} state={idle.state} lastKills={idle.lastKills} width={stageWidth} height={stageHeight} />
          {scene ? <View style={StyleSheet.absoluteFill}>{scene}</View> : null}
        </View>
        {/* Ability buttons: a column down the right edge, under the next-floor badge (clear of the toast). Battle only. */}
        {scene ? null : <AbilityBar idle={idle} top={58} coach={coach?.target.kind === "ability" ? coach.target.id : null} />}
        <View style={styles.body}>
          {tab === "settings" ? (
            <IdleSettingsPanel
              state={idle.state}
              prefs={prefs}
              onPrefs={updatePrefs}
              onReset={idle.resetSave}
              onReplayTips={idle.replayHints}
              onReplayIntro={() => setReplayIntro(true)}
              onImport={idle.importSave}
              onLoadDevSave={idle.loadDevSave}
              cloud={idle.cloud}
              shopAction={idle.shopAction}
            />
          ) : tab === "gear" ? (
            <GearTab idle={idle} />
          ) : tab === "relics" ? (
            <RelicsTab idle={idle} view={relicsView} onView={setRelicsView} />
          ) : tab === "dungeons" ? (
            <DungeonsTab idle={idle} />
          ) : tab === "arena" ? (
            <ArenaTab idle={idle} />
          ) : tab === "shop" ? (
            <ShopTab idle={idle} />
          ) : tab === "event" ? (
            <EventTab idle={idle} />
          ) : tab === "stats" ? (
            <StatsTab state={idle.state} view={statsView} onView={setStatsView} onClaim={idle.claimBounty} onClaimDaily={idle.claimDaily} onRead={setReading} />
          ) : (
            <>
              {tab === "dragon" ? <EventBanner state={idle.state} onOpen={() => setTab("event")} /> : null}
              <DragonTab idle={idle} mode={mode} onMode={setMode} view={tab === "companions" ? "companions" : "upgrades"} coach={tab === "dragon" ? coach : null} />
            </>
          )}
        </View>
        <IdleTabBar tab={tab} onTab={setTab} state={idle.state} dots={dots} point={hint?.tab && hint.tab !== tab ? hint.tab : null} />
        {/* Toast sits under the stage line, clear of the HP bar and the companions; below a tip if one is up. */}
        <AchievementToast batch={idle.lastAchievements} top={hint ? stageHeight - 64 : scene ? 50 : Math.round(stageHeight * 0.3) + 18} />
        {hint ? (
          <HintBanner
            hint={hint}
            state={idle.state}
            onGo={() => {
              if (hint.tab) setTab(hint.tab);
              // Hoard tips open the Relics tab on its Hoard side.
              if (hint.id === "firstJewel" || hint.id === "firstHoard") setRelicsView("hoard");
              idle.dismissHint(hint.id);
            }}
            onClose={() => idle.dismissHint(hint.id)}
          />
        ) : null}
        {/* Why the dragon was knocked back, and the upgrade that wins the stage back. Over the fight only, after any tip. */}
        <KnockCard idle={idle} stageHeight={stageHeight} held={!!scene || !!hint || !!chapter || !!beat || !!reading || !!idle.offlineReport || !!idle.state.relicOffer || choosingTemperament || !!question} />
        {question && quiet ? <FeedbackPrompt prompt={question} state={idle.state} bottom={72} onDone={() => setQuestion(null)} /> : null}
        <OfflineReport idle={idle} />
        <RelicOffer idle={idle} />
        <TemperamentPrompt idle={idle} />
        <CloudConflict idle={idle} />
      </View>
      {/* A new enemy's intro: only over the fight, and never on top of another prompt. */}
      <EnemyIntroHost idle={idle} active={!evolving && !scene && !idle.offlineReport && !idle.state.relicOffer && !choosingTemperament && !chapter && !beat && !reading && !idle.cloud.conflict} />
      {reading ? (
        <StoryScene key={`read-${reading}`} idle={idle} {...(beatInfo(reading) ? { beat: reading } : { chapter: reading as ChapterId })} replay onClose={() => setReading(null)} />
      ) : chapter ? (
        <StoryScene key={chapter.id} idle={idle} chapter={chapter.id} />
      ) : beat ? (
        <StoryScene key={beat.id} idle={idle} beat={beat.id} />
      ) : null}
      {evolving ? <EvolveCeremony from={evolving.from} to={evolving.to} color={SIGNATURE[evolving.to.element ?? "fire"].color} onDone={() => setEvolving(null)} /> : null}
    </SafeAreaView>
  );
}

function formatDuration(ms: number) {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// Which report was doubled, kept outside the component: the screen is let go
// while the ad plays, so the report is drawn afresh when it ends.
let doubledReport: number | null = null;

function OfflineReport({ idle }: { idle: IdleLoop }) {
  const r = idle.offlineReport;
  const ad = useAdReward(idle);
  // The report being doubled (by its elapsed time, which is unique per report).
  const [doubled, setDoubled] = useState<number | null>(doubledReport);
  const [adNote, setAdNote] = useState<string | null>(null);
  if (!r || r.kills <= 0) return null;
  const isDoubled = doubled === r.elapsedMs;
  const canDouble = !isDoubled && ad.canWatch && !ad.busy && canDoubleOffline(idle.state, r.goldGained, dayKey(Date.now()));
  const double = async () => {
    setAdNote(null);
    const res = await ad.reward((s, d) => doubleOfflineGold(s, r.goldGained, d));
    if (res === "ok") {
      doubledReport = r.elapsedMs;
      setDoubled(r.elapsedMs);
    }
    else if (res === "unfinished") setAdNote("The ad didn't finish, so no bonus this time.");
  };
  return (
    <View style={styles.overlay}>
      <View style={styles.reportCard}>
        <Text style={styles.reportTitle}>While you were away</Text>
        <Text style={styles.muted}>
          {formatDuration(r.elapsedMs)}
          {r.capped ? ` (capped at ${offlineCapMs(idle.state) / 3_600_000}h)` : ""}
        </Text>
        <Text style={styles.muted}>Your dragon fights at {Math.round(offlineRate(idle.state) * 100)}% speed while you're away.</Text>
        <View style={styles.reportGoldRow}>
          <GameIcon name="defeated" size={20} />
          <Text style={styles.reportLine}>{formatNumber(r.kills)} enemies defeated</Text>
        </View>
        <View style={styles.reportGoldRow}>
          <GoldIcon size={26} />
          <Text style={styles.reportGold}>+{formatNumber(r.goldGained * (isDoubled ? 2 : 1))} gold</Text>
          {isDoubled ? <Text style={styles.reportDoubled}>×2</Text> : null}
        </View>
        {IDLE_CONFIG.jewels.order.some((id) => (r.jewels[id] ?? 0) > 0) ? (
          <View style={styles.reportGoldRow}>
            {IDLE_CONFIG.jewels.order
              .filter((id) => (r.jewels[id] ?? 0) > 0)
              .map((id) => (
                <View key={id} style={styles.reportJewel}>
                  <JewelIcon id={id} size={20} />
                  <Text style={styles.reportLine}>+{formatNumber(r.jewels[id] ?? 0)}</Text>
                </View>
              ))}
          </View>
        ) : null}
        {r.defeats > 0 ? (
          <View style={styles.reportGoldRow}>
            <GameIcon name="scales" size={20} />
            <Text style={styles.reportWarn}>
              Knocked back {r.defeats === 1 ? "once" : `${formatNumber(r.defeats)} times`}
              {r.farming ? ` · farming stage ${idle.state.stage}. Scales or damage will push it on.` : ""}
            </Text>
          </View>
        ) : null}
        {canDouble ? (
          <Pressable onPress={() => void double()} style={styles.reportDouble} accessibilityRole="button" accessibilityLabel={ad.adFree ? "Double the gold" : "Watch a short video to double the gold"}>
            <GoldIcon size={18} />
            <Text style={styles.reportDoubleText}>{ad.adFree ? "Double it" : "Watch a video: double it"}</Text>
          </Pressable>
        ) : null}
        {adNote ? <Text style={styles.muted}>{adNote}</Text> : null}
        <Pressable onPress={idle.dismissOfflineReport} style={styles.reportButton}>
          <Text style={styles.reportButtonText}>Collect</Text>
        </Pressable>
      </View>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ink, alignItems: "center" },
  center: { justifyContent: "center" },
  column: { flex: 1 },
  body: { flex: 1 },
  muted: { color: c.muted, fontSize: 13 },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(4,3,10,0.7)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    zIndex: 20
  },
  reportCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: c.panel,
    borderRadius: uiTheme.radius.md,
    borderWidth: 1,
    borderColor: c.borderStrong,
    padding: 20,
    gap: 8,
    alignItems: "center"
  },
  reportTitle: { color: c.text, fontSize: 20, fontWeight: "900" },
  reportLine: { color: c.text, fontSize: 15, fontWeight: "700" },
  reportWarn: { flexShrink: 1, color: "#ff9aa6", fontSize: 13, fontWeight: "700" },
  reportGoldRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  reportJewel: { flexDirection: "row", alignItems: "center", gap: 3 },
  reportGold: { color: c.gold, fontSize: 26, fontWeight: "900" },
  reportButton: { marginTop: 8, backgroundColor: c.gold, borderRadius: uiTheme.radius.sm, paddingVertical: 12, paddingHorizontal: 40 },
  reportButtonText: { color: c.goldDark, fontWeight: "900", fontSize: 16 },
  reportDouble: { marginTop: 8, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: uiTheme.radius.sm, paddingVertical: 10, paddingHorizontal: 20, borderWidth: 1.5, borderColor: c.gold },
  reportDoubleText: { color: c.gold, fontWeight: "900", fontSize: 14 },
  reportDoubled: { color: c.green, fontWeight: "900", fontSize: 16 }
});
