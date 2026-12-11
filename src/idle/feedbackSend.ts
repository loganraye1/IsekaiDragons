// Sends feedback answers to the feedback table (supabase/feedback.sql). An
// answer that can't be sent (offline, server not set up yet) waits in a small
// queue on the device and goes with the next one, or at the next launch.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import appJson from "../../app.json";
import { rest, serverConfigured } from "./supabaseClient";

const QUEUE_KEY = "isekai-dragons/feedback-queue";
const MAX_QUEUE = 30;

export type FeedbackEntry = { prompt: string; answer: string; note: string; context: Record<string, unknown> };

async function readQueue(): Promise<FeedbackEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    const list = raw ? (JSON.parse(raw) as FeedbackEntry[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function writeQueue(list: FeedbackEntry[]) {
  try {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(list.slice(-MAX_QUEUE)));
  } catch {
    // storage full or unavailable: drop it
  }
}

let flushing: Promise<void> | null = null;

/** Send everything waiting. Safe to call any time; one flush runs at once. */
export function flushFeedback(): Promise<void> {
  if (!serverConfigured()) return Promise.resolve();
  flushing ??= (async () => {
    const list = await readQueue();
    if (list.length === 0) return;
    try {
      await rest("feedback", { method: "POST", body: list, prefer: "return=minimal" });
      await writeQueue([]);
    } catch {
      // keep them for next time
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/** Queue an answer and try to send it now. */
export async function sendFeedback(entry: FeedbackEntry) {
  const clean: FeedbackEntry = {
    prompt: entry.prompt.slice(0, 40),
    answer: entry.answer.slice(0, 40),
    note: entry.note.trim().slice(0, 500),
    context: { ...entry.context, version: appJson.expo.version, platform: Platform.OS }
  };
  await writeQueue([...(await readQueue()), clean]);
  await flushFeedback();
}
