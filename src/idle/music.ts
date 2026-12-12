// Music: the title theme through the opening (title, comic, choosing and
// tapping the egg), then each Vault floor's own loop while you fight there.
// IdleScreen says which track is wanted (setTrack); a change crossfades.
// Settings → Music turns it all off (setMusicOn, kept in idlePrefs). Only the
// playing track is loaded. Like the sound effects it respects the phone's
// silent switch, and it pauses while the app is in the background. A browser
// won't play sound before the first tap, so on the web it starts on one.

import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { AppState, Platform } from "react-native";
import type { VaultFloor } from "./idleConfig";

export type TrackId = "title" | VaultFloor;

const SOURCES: Record<TrackId, number> = {
  title: require("../../assets/music/title-theme.mp3"),
  light: require("../../assets/music/light.mp3"),
  water: require("../../assets/music/water.mp3"),
  earth: require("../../assets/music/earth.mp3"),
  fire: require("../../assets/music/fire.mp3"),
  dark: require("../../assets/music/dark.mp3")
};
// The floor loops sit under the fight's sound effects; the title plays up front.
const VOLUME: Record<TrackId, number> = { title: 0.5, light: 0.32, water: 0.32, earth: 0.32, fire: 0.3, dark: 0.34 };
const FADE_IN_MS = 1800;
const FADE_OUT_MS = 1400;

type Playing = { id: TrackId; player: AudioPlayer; timer: ReturnType<typeof setInterval> | null };

let musicOn = true;
let wanted: TrackId | null = null;
let foreground = true;
let current: Playing | null = null;
const fading: Playing[] = [];
let waitingForTap = false;

function safe(fn: () => void) {
  try {
    fn();
  } catch {
    // Music never raises an error into the game.
  }
}

function fade(p: Playing, target: number, ms: number, done?: () => void) {
  if (p.timer) clearInterval(p.timer);
  const start = p.player.volume ?? 0;
  const t0 = Date.now();
  p.timer = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / ms);
    safe(() => (p.player.volume = start + (target - start) * k));
    if (k >= 1) {
      if (p.timer) clearInterval(p.timer);
      p.timer = null;
      done?.();
    }
  }, 50);
}

/** Fade the playing track out and let it go. */
function release() {
  const p = current;
  if (!p) return;
  current = null;
  fading.push(p);
  fade(p, 0, FADE_OUT_MS, () => {
    safe(() => p.player.pause());
    safe(() => p.player.remove());
    fading.splice(fading.indexOf(p), 1);
  });
}

function start(id: TrackId) {
  let player: AudioPlayer;
  try {
    player = createAudioPlayer(SOURCES[id]);
    player.loop = true;
    player.volume = 0;
    player.play();
  } catch {
    return;
  }
  current = { id, player, timer: null };
  fade(current, VOLUME[id], FADE_IN_MS);
  retryOnTap();
}

// The web blocks sound until the player has tapped: try again on the first tap.
function retryOnTap() {
  if (Platform.OS !== "web" || waitingForTap || typeof document === "undefined") return;
  waitingForTap = true;
  const retry = () => {
    document.removeEventListener("pointerdown", retry);
    waitingForTap = false;
    const p = current;
    if (p && !p.player.playing) safe(() => p.player.play());
  };
  document.addEventListener("pointerdown", retry);
}

function apply() {
  const target = musicOn && foreground ? wanted : null;
  if (current?.id === target) return;
  release();
  if (target) start(target);
}

/** The track the screen wants now (null: none). */
export function setTrack(id: TrackId | null) {
  if (id === wanted) return;
  wanted = id;
  apply();
}

/** Settings → Music. */
export function setMusicOn(on: boolean) {
  if (on === musicOn) return;
  musicOn = on;
  apply();
}

AppState.addEventListener("change", (s) => {
  const fg = s === "active";
  if (fg === foreground) return;
  foreground = fg;
  apply();
});
