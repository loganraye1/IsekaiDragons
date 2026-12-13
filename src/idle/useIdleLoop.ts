// Drives the idle fight in real time. Every frame it measures wall-clock time
// since the last frame and feeds it to the pure advance() — so a dropped frame,
// a slow device, or a suspended tab never changes the result. When the app is
// backgrounded the loop stops; on return offlineEarnings() covers the gap.

import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { jewelGain, type JewelDrop } from "./idleTreasure";
import { IDLE_CONFIG, type AbilityId, type EggBoostId, type HoardId, type IdleElement, type RelicId, type TemperamentId, type UpgradeId } from "./idleConfig";
import {
  buyHoard,
  advance,
  buyEggBoost,
  resetEggBoosts,
  setTemperament,
  unpickEgg,
  buyUpgrade,
  buyCompanion,
  companionMaxAffordable,
  chooseEgg,
  chooseRelic,
  costDiscount,
  createIdleState,
  equipRelic,
  evolve,
  rebirth,
  hatch,
  attacksPerSecond,
  triggerAbility,
  maxAffordable,
  upgradeScale,
  offlineEarnings,
  tapEgg,
  unequipRelic,
  type IdleState
} from "./idleState";
import { clearIdleState, loadIdleState, saveIdleState } from "./idleStorage";
import { adoptCloud, backup, cloudAvailable, fetchCloud, forgetCloud, lastBackupAt, startupChoice, type CloudRow } from "./cloudSave";
import { addEmail, currentAccount, deleteAccount, onAccountChange, signInWithEmail } from "./supabaseClient";
import { buildDevSave, type DevSaveId } from "./devSaves";
import { cue } from "./feedback";
import { dismissHint as markHintSeen, type HintId } from "./idleHints";
import { meetEnemy } from "./idleRoster";
import { claimAchievements } from "./idleAchievements";
import { claimBounty, refreshBounties } from "./idleBounties";
import { claimDaily, dayKey } from "./idleDaily";
import {
  copyLoadout,
  equipFromBag,
  equipOffer,
  forgeAll,
  forgeGear,
  keepOffer,
  salvageAllUnused,
  salvageOffer,
  salvagePiece,
  setActiveLoadout,
  setArenaLoadout,
  upgradeGear,
  type ForgeAllResult
} from "./idleGear";
import type { GearSlot } from "./idleConfig";
import { learnTalent, respecTalents } from "./idleState";
import type { TalentId } from "./idleTalents";
import type { AttackKind } from "./idleCombat";

export type OfflineReport = { elapsedMs: number; kills: number; goldGained: number; essenceGained: number; capped: boolean; defeats: number; farming: boolean; jewels: JewelDrop };
// What the last fight step did, for the battle view: attacks landed (the last
// one's kind picks the animation), kills and the gold they paid.
export type KillBatch = { id: number; kills: number; gold: number; attacks: number; lastAttack: AttackKind | null; defeats: number };
export type AchievementBatch = { id: number; ids: string[] };

export function useIdleLoop() {
  const [state, setState] = useState<IdleState>(() => createIdleState());
  const [ready, setReady] = useState(false);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(null);
  // Cloud save: a save in the cloud that differs from this device's (the player picks one),
  // when this device last backed up, the last problem, and the account's email.
  const [cloudConflict, setCloudConflict] = useState<{ cloud: CloudRow; reason: "startup" | "backup" | "signIn" } | null>(null);
  const [cloudStatus, setCloudStatus] = useState<{ lastBackupAt: number; error: string | null; email: string | null; busy: boolean }>({ lastBackupAt: 0, error: null, email: null, busy: false });
  const [lastKills, setLastKills] = useState<KillBatch | null>(null);
  const [lastAchievements, setLastAchievements] = useState<AchievementBatch | null>(null);
  const achievementBatchRef = useRef(0);

  const stateRef = useRef(state);
  const pendingSecondsRef = useRef(0);
  const lastTickRef = useRef(0);
  // An enemy intro is playing: the fight stands still (that time isn't counted).
  const holdRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const batchIdRef = useRef(0);
  // Never write a save before the existing one has been loaded (would wipe it).
  const loadedRef = useRef(false);

  const persistNow = useCallback(() => {
    if (!loadedRef.current) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const toSave = { ...stateRef.current, lastSeenAt: Date.now() };
    stateRef.current = toSave;
    void saveIdleState(toSave);
  }, []);

  const commit = useCallback((incoming: IdleState) => {
    // Every committed state refills due bounty slots and is checked for newly
    // met achievements (cheap: ~40 checks).
    const { state: next, earned } = claimAchievements(refreshBounties(incoming));
    if (earned.length > 0 && loadedRef.current) {
      achievementBatchRef.current += 1;
      setLastAchievements({ id: achievementBatchRef.current, ids: earned });
      cue("achievement");
    }
    stateRef.current = next;
    setState(next);
    if (!saveTimerRef.current) {
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        persistNow();
      }, IDLE_CONFIG.saveThrottleMs);
    }
  }, [persistNow]);

  const applyOffline = useCallback((from: IdleState) => {
    const result = offlineEarnings(from, Date.now());
    commit(result.state);
    if (result.elapsedMs >= IDLE_CONFIG.offline.minReportMs && (result.kills > 0 || result.essenceGained > 0)) {
      setOfflineReport({
        elapsedMs: result.elapsedMs,
        kills: result.kills,
        goldGained: result.goldGained,
        essenceGained: result.essenceGained,
        capped: result.capped,
        defeats: result.defeats ?? 0,
        farming: result.state.retreated,
        jewels: jewelGain(from.treasure, result.state.treasure)
      });
    }
  }, [commit]);

  // ---- Frame loop ----
  const tick = useCallback(() => {
    const now = Date.now();
    const dt = Math.max(0, (now - lastTickRef.current) / 1000);
    lastTickRef.current = now;
    if (holdRef.current) {
      frameRef.current = requestAnimationFrame(tick);
      return;
    }
    pendingSecondsRef.current += dt;

    const current = stateRef.current;
    // Attacks fast enough to blur: hold time until a whole visual beat has passed,
    // then pay the batch. Same math either way.
    const beat = IDLE_CONFIG.minVisualAttackSeconds;
    const fast = current.phase === "fight" && 1 / attacksPerSecond(current) < beat;
    if (!fast || pendingSecondsRef.current >= beat) {
      const result = advance(current, pendingSecondsRef.current);
      pendingSecondsRef.current = 0;
      const next = result.state;
      const changed =
        result.kills > 0 ||
        result.attacks > 0 ||
        (result.defeats ?? 0) > 0 ||
        next.stage !== current.stage ||
        // Egg phase: essence grows every frame; re-render once per whole point.
        Math.floor(next.essenceEarned) !== Math.floor(current.essenceEarned);
      // attackTimer moves every frame; only re-render when a hit or kill actually happened.
      stateRef.current = next;
      if (changed) commit(next);
      if (result.kills > 0 || result.attacks > 0 || (result.defeats ?? 0) > 0) {
        batchIdRef.current += 1;
        setLastKills({ id: batchIdRef.current, kills: result.kills, gold: result.goldGained, attacks: result.attacks, lastAttack: result.lastAttack, defeats: result.defeats ?? 0 });
        if ((result.defeats ?? 0) > 0) cue("defeat");
      }
    }
    frameRef.current = requestAnimationFrame(tick);
  }, [commit]);

  const startLoop = useCallback(() => {
    if (frameRef.current !== null) return;
    lastTickRef.current = Date.now();
    pendingSecondsRef.current = 0;
    frameRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const stopLoop = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
  }, []);

  // ---- Launch: load (the device save, or a newer cloud save), apply offline, start ----
  useEffect(() => {
    let cancelled = false;
    loadIdleState().then(async (deviceSave) => {
      let saved = deviceSave;
      if (cloudAvailable()) {
        const choice = await startupChoice(deviceSave, 3500);
        if (choice.use === "cloud") {
          saved = choice.cloud.state;
          await adoptCloud(choice.cloud).catch(() => undefined);
        } else if (choice.use === "ask") {
          setCloudConflict({ cloud: choice.cloud, reason: "startup" });
        }
        const at = await lastBackupAt();
        setCloudStatus((c) => ({ ...c, lastBackupAt: at, email: currentAccount()?.email ?? null }));
      }
      if (cancelled) return;
      loadedRef.current = true;
      if (saved) applyOffline(saved);
      else commit(createIdleState());
      setReady(true);
      if (AppState.currentState === "active" || AppState.currentState == null) startLoop();
    });
    return () => {
      cancelled = true;
      stopLoop();
      persistNow();
    };
  }, [applyOffline, commit, persistNow, startLoop, stopLoop]);

  // ---- Background / foreground ----
  useEffect(() => {
    let previous: AppStateStatus = (AppState.currentState ?? "active") as AppStateStatus;
    const sub = AppState.addEventListener("change", (nextStatus) => {
      const wasActive = previous === "active";
      previous = nextStatus;
      if (!ready) return;
      if (wasActive && nextStatus !== "active") {
        // Settle time up to now, then stop and save with lastSeenAt = now (and back it up).
        const settled = advance(stateRef.current, pendingSecondsRef.current + (Date.now() - lastTickRef.current) / 1000).state;
        stateRef.current = settled;
        stopLoop();
        persistNow();
        setState(stateRef.current);
        void cloudBackupRef.current();
      } else if (!wasActive && nextStatus === "active") {
        applyOffline(stateRef.current);
        startLoop();
      }
    });
    return () => sub.remove();
  }, [ready, applyOffline, persistNow, startLoop, stopLoop]);

  // ---- Cloud save ----
  const cloudBackup = useCallback(async (force = false) => {
    if (!cloudAvailable() || !loadedRef.current) return;
    persistNow();
    setCloudStatus((c) => ({ ...c, busy: true }));
    const r = await backup(stateRef.current, force);
    if (r.ok) setCloudStatus((c) => ({ ...c, busy: false, lastBackupAt: r.at, error: null, email: currentAccount()?.email ?? c.email }));
    else if ("conflict" in r) {
      setCloudStatus((c) => ({ ...c, busy: false }));
      setCloudConflict((cur) => cur ?? { cloud: r.conflict, reason: "backup" });
    } else setCloudStatus((c) => ({ ...c, busy: false, error: r.error }));
  }, [persistNow]);
  const cloudBackupRef = useRef(cloudBackup);
  cloudBackupRef.current = cloudBackup;

  // Back up every couple of minutes while playing (skipped when nothing changed or a choice is pending).
  useEffect(() => {
    if (!ready || !cloudAvailable()) return;
    const t = setInterval(() => {
      if (!cloudConflict) void cloudBackupRef.current();
    }, IDLE_CONFIG.cloudBackupMs);
    return () => clearInterval(t);
  }, [ready, cloudConflict]);

  useEffect(() => onAccountChange(() => setCloudStatus((c) => ({ ...c, email: currentAccount()?.email ?? null }))), []);

  /** The player picked which save to keep. */
  const resolveCloudConflict = useCallback(async (keep: "cloud" | "device") => {
    const c = cloudConflict;
    if (!c) return;
    setCloudConflict(null);
    if (keep === "cloud") {
      await adoptCloud(c.cloud).catch(() => undefined);
      pendingSecondsRef.current = 0;
      applyOffline(c.cloud.state);
      persistNow();
      cue("collect");
    } else {
      await cloudBackup(true);
    }
  }, [cloudConflict, applyOffline, persistNow, cloudBackup]);

  /** Add an email and password to this device's account (keeps the same save). */
  const cloudAddEmail = useCallback(async (email: string, password: string) => {
    setCloudStatus((c) => ({ ...c, busy: true, error: null }));
    try {
      await addEmail(email, password);
      setCloudStatus((c) => ({ ...c, busy: false, email: currentAccount()?.email ?? null }));
      await cloudBackup();
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Couldn't add the email";
      setCloudStatus((c) => ({ ...c, busy: false, error: msg }));
      return msg;
    }
  }, [cloudBackup]);

  /** Sign in to an existing account here; if it has a save, the player picks which to keep. */
  const cloudSignIn = useCallback(async (email: string, password: string) => {
    setCloudStatus((c) => ({ ...c, busy: true, error: null }));
    try {
      await signInWithEmail(email, password);
      const cloud = await fetchCloud();
      setCloudStatus((c) => ({ ...c, busy: false, email: currentAccount()?.email ?? null }));
      const local = stateRef.current;
      // A brand-new game here (still choosing or warming an egg): just load the account's dragon.
      const fresh = local.phase === "egg" && (local.depth ?? 0) === 0 && (local.stats.evolves ?? 0) === 0;
      if (cloud && fresh) {
        await adoptCloud(cloud).catch(() => undefined);
        pendingSecondsRef.current = 0;
        applyOffline(cloud.state);
        persistNow();
        cue("collect");
      } else if (cloud) setCloudConflict({ cloud, reason: "signIn" });
      else await cloudBackup(true);
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Couldn't sign in";
      setCloudStatus((c) => ({ ...c, busy: false, error: msg }));
      return msg;
    }
  }, [cloudBackup, applyOffline, persistNow]);

  // ---- Actions ----
  /** Buy `count` levels, or as many as affordable for "max". */
  const buy = useCallback((id: UpgradeId, count: number | "max" = 1) => {
    const current = stateRef.current;
    const n = count === "max" ? maxAffordable(id, current.upgrades[id], current.gold, costDiscount(current), upgradeScale(current, id)) : count;
    const next = buyUpgrade(current, id, n);
    if (next === current) return;
    commit(next);
    cue("buy");
  }, [commit]);

  const buyCompanionLevels = useCallback((element: IdleElement, count: number | "max" = 1) => {
    const current = stateRef.current;
    const n = count === "max" ? companionMaxAffordable(current, element) : count;
    const next = buyCompanion(current, element, n);
    if (next === current) return;
    commit(next);
    cue("buy");
  }, [commit]);

  /** Apply an Arena change (fights, trophies, glory, shop, name). False if it changed nothing. */
  const updateArena = useCallback((fn: (s: IdleState) => IdleState | null) => {
    const current = stateRef.current;
    const next = fn(current);
    if (!next || next === current) return false;
    commit(next);
    persistNow();
    return true;
  }, [commit, persistNow]);

  const activateAbility = useCallback((id: AbilityId) => {
    // Settle time held for the visual batch first, so the ability starts now.
    const current = advance(stateRef.current, pendingSecondsRef.current).state;
    pendingSecondsRef.current = 0;
    const next = triggerAbility(current, id);
    if (next === current) return;
    commit(next);
    persistNow();
    cue(id);
  }, [commit, persistNow]);

  const buyHoardLevel = useCallback((id: HoardId) => {
    const current = stateRef.current;
    const next = buyHoard(current, id);
    if (next === current) return;
    commit(next);
    persistNow();
    cue("buy");
  }, [commit, persistNow]);

  const claimBountyAt = useCallback((index: number) => {
    const current = stateRef.current;
    const next = claimBounty(current, index);
    if (next === current) return;
    commit(next);
    persistNow();
    cue("collect");
  }, [commit, persistNow]);

  const claimDailyGift = useCallback(() => {
    const current = stateRef.current;
    const next = claimDaily(current, dayKey(Date.now()));
    if (next === current) return;
    commit(next);
    persistNow();
    cue("collect");
  }, [commit, persistNow]);

  // The Dragonstones shop: any pure shop rule (idleShop), applied and saved at once.
  // Purchases are saved straight away so a closed app never loses one.
  const shopAction = useCallback((make: (s: IdleState, day: string) => IdleState, sound: Parameters<typeof cue>[0] = "buy") => {
    const current = stateRef.current;
    const next = make(current, dayKey(Date.now()));
    if (next === current) return false;
    commit(next);
    persistNow();
    cue(sound);
    return true;
  }, [commit, persistNow]);

  // Landmark dungeons (idleDungeon): any pure dungeon rule, applied and saved at once (a run is never lost to a closed app).
  const dungeonAction = useCallback((make: (s: IdleState) => IdleState | null, sound: Parameters<typeof cue>[0] | null = "buy") => {
    const current = stateRef.current;
    const next = make(current);
    if (!next || next === current) return false;
    commit(next);
    persistNow();
    if (sound) cue(sound);
    return true;
  }, [commit, persistNow]);

  // Gear: forge, then equip or salvage the piece; level gear with Shards.
  const gearAction = useCallback((make: (s: IdleState) => IdleState, sound: Parameters<typeof cue>[0]) => {
    const current = stateRef.current;
    const next = make(current);
    if (next === current) return;
    commit(next);
    persistNow();
    cue(sound);
  }, [commit, persistNow]);
  // quality: the Forge minigame's strike quality (0..1); the scene plays its own sounds.
  const forge = useCallback((quality = 0) => {
    const current = stateRef.current;
    const next = forgeGear(current, Math.random, quality);
    if (next === current) return;
    commit(next);
    persistNow();
  }, [commit, persistNow]);
  const forgeEverything = useCallback((): ForgeAllResult | null => {
    const { state: next, result } = forgeAll(stateRef.current);
    if (result.forged === 0) return null;
    commit(next);
    persistNow();
    cue("forgeReveal");
    return result;
  }, [commit, persistNow]);
  const equipGear = useCallback(() => gearAction(equipOffer, "buy"), [gearAction]);
  const salvageGear = useCallback(() => gearAction(salvageOffer, "buy"), [gearAction]);
  const upgradeGearAt = useCallback((slot: GearSlot) => gearAction((s) => upgradeGear(s, slot), "buy"), [gearAction]);
  const keepGear = useCallback(() => gearAction(keepOffer, "buy"), [gearAction]);
  const equipBagPiece = useCallback((id: number) => gearAction((s) => equipFromBag(s, id), "buy"), [gearAction]);
  const salvageBagPiece = useCallback((id: number) => gearAction((s) => salvagePiece(s, id), "buy"), [gearAction]);
  const salvageUnusedGear = useCallback(() => gearAction(salvageAllUnused, "buy"), [gearAction]);
  const useLoadout = useCallback((i: number) => gearAction((s) => setActiveLoadout(s, i), "buy"), [gearAction]);
  const pickArenaLoadout = useCallback((i: number) => gearAction((s) => setArenaLoadout(s, i), "buy"), [gearAction]);
  const copyToLoadout = useCallback((i: number) => gearAction((s) => copyLoadout(s, i), "buy"), [gearAction]);

  const pickEgg = useCallback((element: IdleElement) => {
    commit(chooseEgg(stateRef.current, element));
    persistNow();
    cue("eggPick");
  }, [commit, persistNow]);

  const tap = useCallback(() => {
    const current = stateRef.current;
    const next = tapEgg(current);
    if (next === current) return;
    commit(next);
    cue("eggTap");
  }, [commit]);

  const buyBoost = useCallback((id: EggBoostId) => {
    const current = stateRef.current;
    const next = buyEggBoost(current, id);
    if (next === current) return;
    commit(next);
    cue("eggBoost");
  }, [commit]);
  const resetBoosts = useCallback(() => gearAction(resetEggBoosts, "eggBoost"), [gearAction]);
  const putEggBack = useCallback(() => gearAction(unpickEgg, "eggBoost"), [gearAction]);
  const pickTemperament = useCallback((id: TemperamentId) => gearAction((s) => setTemperament(s, id), "buy"), [gearAction]);

  const doHatch = useCallback(() => {
    pendingSecondsRef.current = 0;
    commit(hatch(stateRef.current));
    persistNow();
  }, [commit, persistNow]);

  const learnTalentPoint = useCallback((id: TalentId) => gearAction((s) => learnTalent(s, id), "buy"), [gearAction]);
  const respec = useCallback(() => gearAction(respecTalents, "buy"), [gearAction]);
  const doEvolve = useCallback((choice?: number) => {
    pendingSecondsRef.current = 0;
    const current = stateRef.current;
    const next = evolve(current, Math.random, choice);
    if (next === current) return;
    commit(next);
    persistNow();
    cue("evolve");
  }, [commit, persistNow]);

  const doRebirth = useCallback(() => {
    pendingSecondsRef.current = 0;
    const current = stateRef.current;
    const next = rebirth(current);
    if (next === current) return;
    commit(next);
    persistNow();
    cue("rebirth");
  }, [commit, persistNow]);

  const pickRelic = useCallback((id: RelicId) => {
    const current = stateRef.current;
    const next = chooseRelic(current, id);
    if (next === current) return;
    commit(next);
    persistNow();
    cue("relic");
  }, [commit, persistNow]);

  const toggleRelic = useCallback((id: RelicId) => {
    const current = stateRef.current;
    const next = current.equippedRelics.includes(id) ? unequipRelic(current, id) : equipRelic(current, id);
    if (next === current) return;
    commit(next);
    cue("equip");
  }, [commit]);

  /** Dev builds only (Settings): replace the save with a test save. */
  const loadDevSave = useCallback((id: DevSaveId) => {
    pendingSecondsRef.current = 0;
    commit(buildDevSave(id, stateRef.current));
    persistNow();
  }, [commit, persistNow]);

  // Enemy intros: hold the fight while one plays, then mark it met.
  const holdFight = useCallback((on: boolean) => {
    holdRef.current = on;
  }, []);
  const meetEnemyIntro = useCallback((id: string) => {
    const current = stateRef.current;
    const next = meetEnemy(current, id);
    if (next !== current) commit(next);
  }, [commit]);

  const dismissHint = useCallback((id: HintId) => {
    const current = stateRef.current;
    const next = markHintSeen(current, id);
    if (next !== current) commit(next);
  }, [commit]);

  // Settings: forget which tips were shown, so each replays the next time it's due.
  const replayHints = useCallback(() => {
    commit({ ...stateRef.current, seenHints: [] });
  }, [commit]);

  // Replace progress with an imported save (already checked by decodeSave).
  // Time since the code was made counts as time away, like reopening the app.
  const importSave = useCallback((imported: IdleState) => {
    pendingSecondsRef.current = 0;
    applyOffline(imported);
    persistNow();
    cue("collect");
  }, [applyOffline, persistNow]);

  const resetSave = useCallback(() => {
    void clearIdleState();
    pendingSecondsRef.current = 0;
    commit(createIdleState());
    persistNow();
  }, [commit, persistNow]);

  /**
   * Delete the account and its cloud save on the server, then start a new game
   * here as a new guest. Returns an error message, or null when done.
   */
  const cloudDeleteAccount = useCallback(async () => {
    setCloudStatus((c) => ({ ...c, busy: true, error: null }));
    try {
      await deleteAccount();
      await forgetCloud();
      setCloudConflict(null);
      resetSave();
      setCloudStatus({ lastBackupAt: 0, error: null, email: null, busy: false });
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Couldn't delete the account";
      setCloudStatus((c) => ({ ...c, busy: false, error: msg }));
      return msg;
    }
  }, [resetSave]);

  return {
    state,
    ready,
    offlineReport,
    cloud: {
      available: cloudAvailable(),
      status: cloudStatus,
      conflict: cloudConflict,
      backupNow: () => cloudBackup(),
      resolve: resolveCloudConflict,
      addEmail: cloudAddEmail,
      signIn: cloudSignIn,
      deleteAccount: cloudDeleteAccount
    },
    dismissOfflineReport: () => {
      setOfflineReport(null);
      cue("collect");
    },
    lastKills,
    lastAchievements,
    buy,
    buyCompanion: buyCompanionLevels,
    triggerAbility: activateAbility,
    updateArena,
    claimBounty: claimBountyAt,
    claimDaily: claimDailyGift,
    shopAction,
    forgeGear: forge,
    forgeAll: forgeEverything,
    equipGear,
    salvageGear,
    upgradeGear: upgradeGearAt,
    keepGear,
    equipBagPiece,
    salvageBagPiece,
    salvageUnusedGear,
    useLoadout,
    pickArenaLoadout,
    copyToLoadout,
    buyHoard: buyHoardLevel,
    pickEgg,
    tapEgg: tap,
    buyEggBoost: buyBoost,
    resetEggBoosts: resetBoosts,
    unpickEgg: putEggBack,
    setTemperament: pickTemperament,
    hatch: doHatch,
    evolve: doEvolve,
    learnTalent: learnTalentPoint,
    respecTalents: respec,
    rebirth: doRebirth,
    pickRelic,
    toggleRelic,
    dungeonAction,
    loadDevSave,
    dismissHint,
    replayHints,
    holdFight,
    meetEnemy: meetEnemyIntro,
    importSave,
    resetSave
  };
}

export type IdleLoop = ReturnType<typeof useIdleLoop>;
