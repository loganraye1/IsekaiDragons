// The store and ad flows every screen shares (Shop tab, the "while you were
// away" report, the Forge, Settings): watch a rewarded ad for a bonus, and
// Restore Purchases. The rules themselves are pure, in idleShop.ts.

import { useCallback, useState } from "react";
import type { IdleState } from "../idleState";
import { catchUpPurchases, ownsProduct } from "../idleShop";
import type { IdleLoop } from "../useIdleLoop";
import { adsAvailable, showRewarded } from "../../services/ads";
import { purchaseHistory, purchasesAvailable } from "../../services/purchases";

type Make = (s: IdleState, day: string) => IdleState;

/** Rewarded-ad bonuses: Ad-free Rewards owners get them without the video. */
export function useAdReward(idle: Pick<IdleLoop, "state" | "shopAction">) {
  const [busy, setBusy] = useState(false);
  const adFree = ownsProduct(idle.state, "adfree_rewards");
  const canWatch = adFree || adsAvailable();
  const { shopAction, state } = idle;

  /** Plays the ad (unless ad-free), then applies the bonus. "unfinished": no bonus. */
  const reward = useCallback(async (make: Make): Promise<"ok" | "unfinished" | "none"> => {
    setBusy(true);
    const earned = ownsProduct(state, "adfree_rewards") || (await showRewarded());
    setBusy(false);
    if (!earned) return "unfinished";
    return shopAction(make, "collect") ? "ok" : "none";
  }, [shopAction, state]);

  return { busy, adFree, canWatch, reward, verb: adFree ? "Claim" : "Watch" };
}

/** Restore Purchases: brings back one-time products bought on this store account. */
export function useRestore(idle: Pick<IdleLoop, "shopAction">) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { shopAction } = idle;
  const restore = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    const txs = await purchaseHistory(true);
    setBusy(false);
    const changed = shopAction((s) => catchUpPurchases(s, txs, Date.now(), true), "collect");
    setMessage(changed ? "Purchases restored." : "Nothing to restore: everything you own is already here.");
  }, [shopAction]);
  return { busy, message, restore, available: purchasesAvailable() };
}
