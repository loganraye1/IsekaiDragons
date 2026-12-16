// Rewarded ads: web stand-in (no ads on the web build). The real one is
// ads.native.ts; both export the same functions.
export function adsAvailable() {
  return false;
}
export async function initAds() {}
/** Shows a rewarded video; resolves true only if the player watched to the reward. */
export async function showRewarded(): Promise<boolean> {
  return false;
}
/** Told true while an ad is loading or on screen (never on the web). */
export function onAdShowing(_listener: (showing: boolean) => void) {
  return () => undefined;
}
