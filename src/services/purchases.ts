// In-app purchases: web stand-in (the web build has no store). The real one is
// purchases.native.ts; both export the same functions.
export type StoreProduct = { id: string; title: string; price: string };
export type BuyResult = { ok: true; productId: string } | { ok: false; cancelled: boolean; message?: string };

export function purchasesAvailable() {
  return false;
}
export async function initPurchases(_appUserId?: string) {}
export async function listProducts(): Promise<StoreProduct[]> {
  return [];
}
export async function buyProduct(_id: string): Promise<BuyResult> {
  return { ok: false, cancelled: false, message: "Purchases need the app." };
}
/** Product ids the player owns for good (non-consumables), after asking the store. */
export async function restorePurchases(): Promise<string[]> {
  return [];
}
