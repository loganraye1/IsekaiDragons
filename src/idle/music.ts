// The title theme: one looping track for the opening (title, comic, choosing
// and tapping the egg), fading in when it starts and out as the egg hatches.
// IdleScreen says when it's wanted (setThemeWanted); Settings → Music turns it
// off (setMusicOn, kept in idlePrefs). Like the sound effects, it respects the
// phone's silent switch. A browser won't play sound before the first tap, so
// on the web it starts on the first tap instead.

import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { Platform } from "react-native";

const SOURCE = require("../../assets/music/title-theme.mp3");
const VOLUME = 0.5;
const FADE_IN_MS = 1800;
const FADE_OUT_MS = 1400;

let player: AudioPlayer | null = null;
let musicOn = true;
let wanted = false;
let fadeTimer: ReturnType<typeof setInterval> | null = null;
let waitingForTap = false;

function ensurePlayer() {
  if (player) return player;
  try {
    player = createAudioPlayer(SOURCE);
    player.loop = true;
    player.volume = 0;
  } catch {
    player = null; // no music, never an error
  }
  return player;
}

function fadeTo(target: number, ms: number, done?: () => void) {
  const p = player;
  if (!p) return;
  if (fadeTimer) clearInterval(fadeTimer);
  const start = p.volume ?? 0;
  const t0 = Date.now();
  fadeTimer = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / ms);
    try {
      p.volume = start + (target - start) * k;
    } catch {
      // ignore
    }
    if (k >= 1) {
      if (fadeTimer) clearInterval(fadeTimer);
      fadeTimer = null;
      done?.();
    }
  }, 50);
}

function start() {
  const p = ensurePlayer();
  if (!p) return;
  try {
    if (!p.playing) p.play();
  } catch {
    return;
  }
  fadeTo(VOLUME, FADE_IN_MS);
  // The web blocks sound until the player has tapped: try again on the first tap.
  if (Platform.OS === "web" && !waitingForTap && typeof document !== "undefined") {
    waitingForTap = true;
    const retry = () => {
      document.removeEventListener("pointerdown", retry);
      waitingForTap = false;
      if (wanted && musicOn && player && !player.playing) {
        try {
          player.play();
        } catch {
          // ignore
        }
      }
    };
    document.addEventListener("pointerdown", retry);
  }
}

function stop() {
  const p = player;
  if (!p) return;
  fadeTo(0, FADE_OUT_MS, () => {
    try {
      if (!wanted || !musicOn) p.pause();
    } catch {
      // ignore
    }
  });
}

function apply() {
  if (wanted && musicOn) start();
  else stop();
}

/** Is the opening on screen (so the theme should play)? */
export function setThemeWanted(on: boolean) {
  if (on === wanted) return;
  wanted = on;
  apply();
}

/** Settings → Music. */
export function setMusicOn(on: boolean) {
  if (on === musicOn) return;
  musicOn = on;
  apply();
}
