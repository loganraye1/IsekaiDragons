// Opt-in rewarded ads through Google AdMob: the player taps to watch, and only
// a finished video grants the bonus. Ads are non-personalized, so iOS needs no
// tracking prompt. Test ads until EXPO_PUBLIC_ADMOB_REWARDED_IOS is set; off in
// Expo Go (the module is native and is only loaded in our own build).
import { Platform } from "react-native";
import { track } from "./analytics";
import { inOwnBuild } from "./runtime";

type AdsModule = typeof import("react-native-google-mobile-ads");
let mod: AdsModule | null = null;
let ready = false;

const unitId = () => {
  const real = Platform.OS === "ios" ? process.env.EXPO_PUBLIC_ADMOB_REWARDED_IOS : process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID;
  return __DEV__ || !real ? mod!.TestIds.REWARDED : real;
};

// While an ad loads and plays, the game lets go of its screen (IdleScreen), so
// the ad's video has the memory it needs: with the whole fight still loaded,
// iOS shut the game down as the ad opened (TestFlight, 15 Dec 2026).
const showingListeners = new Set<(showing: boolean) => void>();
function setShowing(showing: boolean) {
  showingListeners.forEach((l) => l(showing));
}
/** Told true while an ad is loading or on screen. */
export function onAdShowing(listener: (showing: boolean) => void) {
  showingListeners.add(listener);
  return () => {
    showingListeners.delete(listener);
  };
}

export function adsAvailable() {
  return ready;
}

export async function initAds() {
  if (ready || !inOwnBuild) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require("react-native-google-mobile-ads") as AdsModule;
    await mod.default().initialize();
    ready = true;
  } catch {
    ready = false;
  }
}

export function showRewarded(): Promise<boolean> {
  if (!ready || !mod) return Promise.resolve(false);
  const m = mod;
  return new Promise((resolve) => {
    const ad = m.RewardedAd.createForAdRequest(unitId(), { requestNonPersonalizedAdsOnly: true });
    let earned = false;
    const subs: Array<() => void> = [];
    const done = (v: boolean) => {
      subs.forEach((u) => u());
      setShowing(false);
      track("rewarded_ad", { earned: v });
      resolve(v);
    };
    subs.push(ad.addAdEventListener(m.RewardedAdEventType.LOADED, () => ad.show().catch(() => done(false))));
    subs.push(ad.addAdEventListener(m.RewardedAdEventType.EARNED_REWARD, () => (earned = true)));
    subs.push(ad.addAdEventListener(m.AdEventType.CLOSED, () => done(earned)));
    subs.push(ad.addAdEventListener(m.AdEventType.ERROR, () => done(false)));
    setShowing(true);
    ad.load();
  });
}
