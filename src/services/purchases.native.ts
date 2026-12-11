// In-app purchases through RevenueCat, which checks every receipt with Apple
// (and later Google) on its server before we grant anything. Off until
// EXPO_PUBLIC_REVENUECAT_IOS_KEY is set, and in Expo Go. Same exports as purchases.ts.
import { Platform } from "react-native";
import Purchases from "react-native-purchases";
import { inOwnBuild } from "./runtime";
import type { BuyResult, StoreProduct } from "./purchases";

export type { BuyResult, StoreProduct } from "./purchases";

const KEY = Platform.OS === "ios" ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
let ready = false;

export function purchasesAvailable() {
  return ready;
}

export async function initPurchases(appUserId?: string) {
  if (ready || !inOwnBuild || !KEY) return;
  // A Test Store key (test_...) is for development builds only: RevenueCat
  // refuses to run a release build with one, so the store just stays off there.
  if (KEY.startsWith("test_") && !__DEV__) return;
  try {
    Purchases.configure({ apiKey: KEY, appUserID: appUserId });
    ready = true;
  } catch {
    ready = false;
  }
}

export async function listProducts(): Promise<StoreProduct[]> {
  if (!ready) return [];
  const offerings = await Purchases.getOfferings();
  return (offerings.current?.availablePackages ?? []).map((p) => ({ id: p.product.identifier, title: p.product.title, price: p.product.priceString }));
}

export async function buyProduct(id: string): Promise<BuyResult> {
  if (!ready) return { ok: false, cancelled: false, message: "The store isn't available." };
  try {
    const offerings = await Purchases.getOfferings();
    const pkg = offerings.current?.availablePackages.find((p) => p.product.identifier === id);
    if (!pkg) return { ok: false, cancelled: false, message: "That item isn't on sale right now." };
    await Purchases.purchasePackage(pkg);
    return { ok: true, productId: id };
  } catch (e) {
    const err = e as { userCancelled?: boolean; message?: string };
    return { ok: false, cancelled: !!err.userCancelled, message: err.message };
  }
}

export async function restorePurchases(): Promise<string[]> {
  if (!ready) return [];
  const info = await Purchases.restorePurchases();
  return info.nonSubscriptionTransactions.map((t) => t.productIdentifier);
}
