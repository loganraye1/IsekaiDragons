// In-app purchases: web stand-in (the web build has no store). The real one is
// purchases.native.ts; both export the same functions.
export type StoreProduct = { id: string; title: string; price: string };
export type StoreTransaction = { productId: string; transactionId: string; date: number };
export type BuyResult = { ok: true; transaction: StoreTransaction } | { ok: false; cancelled: boolean; message?: string };

export function purchasesAvailable() {
  return false;
}
export async function initPurchases(_appUserId?: string) {}
/** Store prices for these product ids (only the ones the store knows). */
export async function listProducts(_ids: string[]): Promise<StoreProduct[]> {
  return [];
}
export async function buyProduct(_id: string): Promise<BuyResult> {
  return { ok: false, cancelled: false, message: "Purchases are in the app on the App Store." };
}
/** Every non-subscription purchase this store account has made (for Restore and catch-up). */
export async function purchaseHistory(_restore = false): Promise<StoreTransaction[]> {
  return [];
}
