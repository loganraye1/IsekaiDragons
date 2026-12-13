// Cloud saves: the latest save of each player in Supabase (supabase/cloud-saves.sql).
//
// Every upload raises the row's revision by one, and a device only overwrites
// the revision it last saw. So if another device saved in between, the upload
// is refused and the player is asked which save to keep, unless only one side
// changed, in which case the newer one is simply used.
//
// "Changed on this device" means the device save has been played (its
// lastSeenAt moved) since it was last uploaded or downloaded.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { currentFormName } from "./idleForms";
import type { IdleState } from "./idleState";
import { parseSave } from "./idleStorage";
import { rest, serverConfigured, signedIn } from "./supabaseClient";

const META_KEY = "isekai-dragons/cloud-meta";

export type CloudSummary = {
  form: string;
  element: string | null;
  tier: number;
  depth: number;
  stage: number;
  bestStage: number;
  goldEarned: number;
  lastSeenAt: number;
};

export type CloudRow = { revision: number; state: IdleState; summary: CloudSummary; device: string; updatedAt: string };

type Meta = { userId: string; revision: number; syncedSeenAt: number; lastBackupAt: number };

export function cloudAvailable() {
  return serverConfigured();
}

export function summarize(s: IdleState): CloudSummary {
  return {
    form: s.element ? currentFormName(s) : "Egg",
    element: s.element,
    tier: s.tier,
    depth: s.depth ?? 0,
    stage: s.stage,
    bestStage: s.stats.bestStage ?? s.stage,
    goldEarned: s.stats.goldEarned ?? 0,
    lastSeenAt: s.lastSeenAt
  };
}

async function readMeta(): Promise<Meta | null> {
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    return raw ? (JSON.parse(raw) as Meta) : null;
  } catch {
    return null;
  }
}

async function writeMeta(m: Meta) {
  try {
    await AsyncStorage.setItem(META_KEY, JSON.stringify(m));
  } catch {
    // worst case: one extra "which save?" question later
  }
}

/** When this device last backed up (ms), if ever. */
/** Forget what this device knows about its cloud save (after the account is deleted). */
export async function forgetCloud() {
  try {
    await AsyncStorage.removeItem(META_KEY);
  } catch {
    // nothing kept
  }
}

export async function lastBackupAt() {
  return (await readMeta())?.lastBackupAt ?? 0;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("The server took too long")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

type Row = { revision: number; save: unknown; summary: CloudSummary; device: string; updated_at: string };

/** This account's cloud save, or null if it has none. */
export async function fetchCloud(): Promise<CloudRow | null> {
  const s = await signedIn();
  const rows = await rest<Row[]>(`cloud_saves?select=revision,save,summary,device,updated_at&user_id=eq.${s.userId}`);
  const r = rows[0];
  if (!r) return null;
  const state = parseSave(r.save);
  if (!state) return null;
  return { revision: r.revision, state, summary: summarize(state), device: r.device ?? "", updatedAt: r.updated_at };
}

function device() {
  return Platform.OS === "web" ? "Web browser" : Platform.OS === "ios" ? "iPhone" : Platform.OS === "android" ? "Android" : Platform.OS;
}

function dirty(meta: Meta | null, userId: string, local: IdleState) {
  return !meta || meta.userId !== userId || local.lastSeenAt > meta.syncedSeenAt + 1000;
}

export type Startup = { use: "local" } | { use: "cloud"; cloud: CloudRow } | { use: "ask"; cloud: CloudRow };

/**
 * At launch, before offline progress: which save to play. Falls back to the
 * device save when the server can't be reached in time.
 */
export async function startupChoice(local: IdleState | null, timeoutMs = 5000): Promise<Startup> {
  if (!serverConfigured()) return { use: "local" };
  try {
    const [s, meta] = await withTimeout(Promise.all([signedIn(), readMeta()]), timeoutMs);
    const cloud = await withTimeout(fetchCloud(), timeoutMs);
    if (!cloud) return { use: "local" };
    const cloudNewer = !meta || meta.userId !== s.userId || cloud.revision !== meta.revision;
    if (!cloudNewer) return { use: "local" };
    if (!local) return { use: "cloud", cloud };
    // A device that has the meta for this account and hasn't been played since
    // its last sync just takes the newer cloud save; otherwise both changed.
    if (meta && meta.userId === s.userId && !dirty(meta, s.userId, local)) return { use: "cloud", cloud };
    return { use: "ask", cloud };
  } catch {
    return { use: "local" };
  }
}

/** Remember that this device now holds the cloud save (after choosing it). */
export async function adoptCloud(cloud: CloudRow) {
  const s = await signedIn();
  await writeMeta({ userId: s.userId, revision: cloud.revision, syncedSeenAt: cloud.state.lastSeenAt, lastBackupAt: Date.now() });
}

export type BackupResult = { ok: true; at: number } | { ok: false; conflict: CloudRow } | { ok: false; error: string };

let inFlight: Promise<BackupResult> | null = null;

/**
 * Upload this save if it changed since the last sync. Refused (conflict) when
 * another device saved in between. `force`: overwrite whatever is there (the
 * player chose this device's save).
 */
export function backup(state: IdleState, force = false): Promise<BackupResult> {
  if (inFlight) return inFlight;
  inFlight = doBackup(state, force).finally(() => (inFlight = null));
  return inFlight;
}

async function doBackup(state: IdleState, force: boolean): Promise<BackupResult> {
  if (!serverConfigured()) return { ok: false, error: "Not connected to a server" };
  try {
    const s = await signedIn();
    let meta = await readMeta();
    if (meta && meta.userId === s.userId && !force && !dirty(meta, s.userId, state)) return { ok: true, at: meta.lastBackupAt };
    const body = { save: state, summary: summarize(state), device: device(), updated_at: new Date().toISOString() };

    // First upload for this account on this device: see what's there.
    if (!meta || meta.userId !== s.userId) {
      const cloud = await fetchCloud();
      if (cloud && !force) return { ok: false, conflict: cloud };
      if (!cloud) {
        await rest("cloud_saves", { method: "POST", prefer: "return=minimal", body: { user_id: s.userId, revision: 1, ...body } });
        meta = { userId: s.userId, revision: 1, syncedSeenAt: state.lastSeenAt, lastBackupAt: Date.now() };
        await writeMeta(meta);
        return { ok: true, at: meta.lastBackupAt };
      }
      meta = { userId: s.userId, revision: cloud.revision, syncedSeenAt: 0, lastBackupAt: 0 };
    }

    // Overwrite only the revision this device last saw (or anything, when forced).
    const base = force ? (await fetchCloud())?.revision ?? meta.revision : meta.revision;
    const rows = await rest<Array<{ revision: number }>>(`cloud_saves?user_id=eq.${s.userId}&revision=eq.${base}`, {
      method: "PATCH",
      prefer: "return=representation",
      body: { ...body, revision: base + 1 }
    });
    if (!rows || rows.length === 0) {
      const cloud = await fetchCloud();
      if (!cloud) {
        // The row vanished (deleted in the dashboard): start it again.
        await rest("cloud_saves", { method: "POST", prefer: "return=minimal", body: { user_id: s.userId, revision: 1, ...body } });
        await writeMeta({ userId: s.userId, revision: 1, syncedSeenAt: state.lastSeenAt, lastBackupAt: Date.now() });
        return { ok: true, at: Date.now() };
      }
      return { ok: false, conflict: cloud };
    }
    const at = Date.now();
    await writeMeta({ userId: s.userId, revision: base + 1, syncedSeenAt: state.lastSeenAt, lastBackupAt: at });
    return { ok: true, at };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Backup failed" };
  }
}
