// In-game feedback: short "how does this feel?" questions at key moments, each
// with a few one-tap answers and an optional note. Answers go to the feedback
// table (supabase/feedback.sql) through feedbackSend.ts. Pure: this file only
// says which question is due.
//
// Rules: each question is asked once per device; at most one every
// IDLE_FEEDBACK.gapMs; the player can turn them off in Settings.

import type { IdleState } from "./idleState";

export type FeedbackPrompt = {
  id: string;
  question: string;
  answers: string[];
  /** Due once this is true (checked only while fighting). */
  when: (s: IdleState) => boolean;
};

export const IDLE_FEEDBACK = {
  // Wall-clock minimum between two questions.
  gapMs: 4 * 60 * 1000,
  // The first question waits this long after the app opens, so it never greets a returning player.
  afterOpenMs: 45 * 1000
};

const fight = (s: IdleState) => s.stats.fightSeconds;
const runTime = (s: IdleState) => s.stats.fightSeconds - (s.stats.runStartSeconds ?? 0);

// List order = priority when several are due at once.
export const FEEDBACK_PROMPTS: FeedbackPrompt[] = [
  { id: "firstFight", question: "How does the fighting feel so far?", answers: ["Fun", "Okay", "Confusing", "Boring"], when: (s) => s.tier === 0 && fight(s) >= 180 },
  { id: "knockback", question: "Your dragon got knocked back. Was it clear why?", answers: ["Yes", "Sort of", "No"], when: (s) => s.stats.defeats >= 1 && !s.retreated }, // asked once it has pushed past (after the knock-back card has explained it)
  { id: "firstEvolve", question: "How did your first Evolve feel?", answers: ["Exciting", "Fine", "Took too long", "Came too soon"], when: (s) => s.stats.evolves >= 1 && runTime(s) >= 60 },
  { id: "firstForge", question: "How was forging your first piece?", answers: ["Fun", "Okay", "Confusing", "Didn't care"], when: (s) => (s.stats.gearForged ?? 0) >= 1 && !s.forge?.offer },
  { id: "whatNext", question: "Do you know what to do or buy next?", answers: ["Yes", "Mostly", "No idea"], when: (s) => s.tier >= 1 && fight(s) >= 30 * 60 },
  { id: "pace", question: "How's the pace of progress?", answers: ["Too slow", "Just right", "Too fast"], when: (s) => fight(s) >= 60 * 60 },
  { id: "shopFair", question: "Does the Shop feel fair?", answers: ["Yes", "Mostly", "Too pushy", "Haven't looked"], when: (s) => (s.shop?.earned ?? 0) >= 250 },
  { id: "comeBack", question: "What brought you back today?", answers: ["Gold waiting", "Daily gift", "Next Evolve", "Just curious"], when: (s) => (s.daily?.claimed ?? 0) >= 2 },
  { id: "week", question: "A week in: how do you like the game?", answers: ["Love it", "Like it", "It's okay", "Getting bored"], when: (s) => (s.daily?.claimed ?? 0) >= 7 }
];

/** The question to ask now, if any. `asked`: ids already asked on this device. */
export function dueFeedback(state: IdleState, asked: readonly string[], lastAskedAt: number, openedAt: number, now: number): FeedbackPrompt | null {
  if (state.phase !== "fight") return null;
  if (now - lastAskedAt < IDLE_FEEDBACK.gapMs || now - openedAt < IDLE_FEEDBACK.afterOpenMs) return null;
  return FEEDBACK_PROMPTS.find((p) => !asked.includes(p.id) && p.when(state)) ?? null;
}

/** Where the player was, sent with each answer (no personal data). */
export function feedbackContext(state: IdleState) {
  return {
    stage: state.stage,
    tier: state.tier,
    depth: state.depth,
    minutes: Math.round(state.stats.fightSeconds / 60),
    days: state.daily?.claimed ?? 0
  };
}
