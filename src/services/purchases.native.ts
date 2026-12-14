// In-app purchases through RevenueCat, which checks every receipt with Apple
// (and later Google) on its server before we grant anything. Off until
// EXPO_PUBLIC_REVENUECAT_IOS_KEY is set, and in Expo Go. Same exports as purchases.ts.
import { Platform } from "react-native";
import Purchases, { LOG_LEVEL, PRODUCT_CATEGORY, type PurchasesStoreProduct, type PurchasesStoreTransaction } from "react-native-purchases";
import { track } from "./analytics";
import { inOwnBuild } from "./runtime";
import type { BuyResult, StoreProduct, StoreTransaction } from "./purchases";

export type { BuyResult, StoreProduct, StoreTransaction } from "./purchases";

const KEY = Platform.OS === "ios" ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
let ready = false;
const cache = new Map<string, PurchasesStoreProduct>();

export function purchasesAvailable() {
  return ready;
}

export async function initPurchases(appUserId?: string) {
  if (ready || !inOwnBuild || !KEY) return;
  // A Test Store key (test_...) is for development builds only: RevenueCat
  // refuses to run a release build with one, so the store just stays off there.
  if (KEY.startsWith("test_") && !__DEV__) return;
  try {
    Purchases.setLogLevel(LOG_LEVEL.WARN);
    Purchases.configure({ apiKey: KEY, appUserID: appUserId });
    ready = true;
  } catch {
    ready = false;
  }
}

const toTx = (t: PurchasesStoreTransaction): StoreTransaction => ({ productId: t.productIdentifier, transactionId: t.transactionIdentifier, date: Date.parse(t.purchaseDate) || 0 });

export async function listProducts(ids: string[]): Promise<StoreProduct[]> {
  if (!ready) return [];
  try {
    const products = await Purchases.getProducts(ids, PRODUCT_CATEGORY.NON_SUBSCRIPTION);
    for (const p of products) cache.set(p.identifier, p);
    return products.map((p) => ({ id: p.identifier, title: p.title, price: p.priceString }));
  } catch {
    return [];
  }
}

export async function buyProduct(id: string): Promise<BuyResult> {
  if (!ready) return { ok: false, cancelled: false, message: "The store isn't available." };
  try {
    const product = cache.get(id) ?? (await Purchases.getProducts([id], PRODUCT_CATEGORY.NON_SUBSCRIPTION))[0];
    if (!product) return { ok: false, cancelled: false, message: "That item isn't on sale right now." };
    track("purchase_started", { product: id });
    const r = await Purchases.purchaseStoreProduct(product);
    const t = r.transaction;
    track("purchase", { product: id, price: product.price, currency: product.currencyCode });
    // The store's transaction id guards against granting twice; fall back to a unique stand-in.
    return { ok: true, transaction: t ? toTx(t) : { productId: r.productIdentifier, transactionId: `local-${Date.now()}`, date: Date.now() } };
  } catch (e) {
    const err = e as { userCancelled?: boolean; message?: string };
    track(err.userCancelled ? "purchase_cancelled" : "purchase_failed", { product: id });
    return { ok: false, cancelled: !!err.userCancelled, message: err.message };
  }
}

export async function purchaseHistory(restore = false): Promise<StoreTransaction[]> {
  if (!ready) return [];
  try {
    const info = restore ? await Purchases.restorePurchases() : await Purchases.getCustomerInfo();
    return info.nonSubscriptionTransactions.map(toTx);
  } catch {
    return [];
  }
}
