// Shop tab: Dragonstones. Top: the balance and any double-gold time. Then the
// offers bought with real money (starter pack after the first Evolve, Golden
// Hoard, Ad-free Rewards), Dragonstone packs, what Dragonstones buy (time,
// crates, auras), a free double-gold boost for a rewarded ad, and Restore
// Purchases. Prices come from the store; on the web and in Expo Go the store
// isn't there, so the real-money rows say so and only Dragonstones work.

import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG } from "../idleConfig";
import { dayKey } from "../idleDaily";
import { setAura } from "../idleEvents";
import { formatNumber } from "../formatNumber";
import {
  abilitiesCooling,
  buyAura,
  buyItem,
  canBuyAura,
  canBuyItem,
  catchUpPurchases,
  dragonstones,
  goldBoostLeft,
  grantProduct,
  leftToday,
  ownsAura,
  ownsProduct,
  shopAuras,
  shopOf,
  timeWarpGold,
  type ProductId,
  type ShopItemId
} from "../idleShop";
import { pastFirstEvolve } from "../idleUnlocks";
import type { IdleLoop } from "../useIdleLoop";
import { adsAvailable, showRewarded } from "../../services/ads";
import { buyProduct, listProducts, purchaseHistory, purchasesAvailable } from "../../services/purchases";
import GameIcon, { type IconName } from "./GameIcon";
import GoldIcon from "./GoldIcon";

const SHOP = IDLE_CONFIG.shop;
const PRODUCT_IDS = Object.keys(SHOP.products) as ProductId[];
const PACKS = ["stones_80", "stones_500", "stones_1100", "stones_2400", "stones_6500"] as const;

function timeLeft(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.ceil((seconds % 3600) / 60);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function ShopTab({ idle }: { idle: IdleLoop }) {
  const { state, shopAction } = idle;
  const day = dayKey(Date.now());
  const [prices, setPrices] = useState<Partial<Record<ProductId, string>>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const store = purchasesAvailable();

  // Store prices, and anything bought but not yet granted (the app closed mid-purchase).
  useEffect(() => {
    if (!store) return;
    let live = true;
    void listProducts(PRODUCT_IDS).then((list) => live && setPrices(Object.fromEntries(list.map((p) => [p.id, p.price]))));
    void purchaseHistory().then((txs) => live && txs.length > 0 && shopAction((s) => catchUpPurchases(s, txs, Date.now()), "collect"));
    return () => {
      live = false;
    };
  }, [store, shopAction]);

  const buyReal = useCallback(async (id: ProductId) => {
    setBusy(id);
    setNote(null);
    const r = await buyProduct(id);
    setBusy(null);
    if (r.ok) shopAction((s) => grantProduct(s, r.transaction.productId, r.transaction.transactionId), "collect");
    else if (!r.cancelled) setNote(r.message ?? "The purchase didn't go through. You weren't charged.");
  }, [shopAction]);

  const restore = useCallback(async () => {
    setBusy("restore");
    setNote(null);
    const txs = await purchaseHistory(true);
    setBusy(null);
    const changed = shopAction((s) => catchUpPurchases(s, txs, Date.now(), true), "collect");
    setNote(changed ? "Purchases restored." : "Nothing to restore: everything you own is already here.");
  }, [shopAction]);

  const watchAd = useCallback(async () => {
    setBusy("adBoost");
    setNote(null);
    // Ad-free Rewards: the bonus without the video.
    const earned = ownsProduct(state, "adfree_rewards") || (await showRewarded());
    setBusy(null);
    if (earned) shopAction((s, d) => buyItem(s, "adBoost", d), "collect");
    else setNote("The ad didn't finish, so no bonus this time.");
  }, [shopAction, state]);

  const boost = goldBoostLeft(state);
  const showStarter = pastFirstEvolve(state) && !ownsProduct(state, "starter_pack");
  const adFree = ownsProduct(state, "adfree_rewards");
  const adsLeft = leftToday(state, "adBoost", day);
  const canAd = state.phase === "fight" && adsLeft > 0 && (adFree || adsAvailable());

  const realButton = (id: ProductId) => {
    const price = prices[id];
    const disabled = !store || !price || busy !== null;
    return (
      <Pressable
        onPress={() => void buyReal(id)}
        disabled={disabled}
        style={[styles.buy, disabled && styles.dim]}
        accessibilityRole="button"
        accessibilityLabel={`Buy ${SHOP.products[id].name}${price ? ` for ${price}` : ""}`}
      >
        {busy === id ? <ActivityIndicator size="small" color={c.goldDark} /> : <Text style={styles.buyText}>{price ?? "—"}</Text>}
      </Pressable>
    );
  };

  const stoneButton = (label: string, cost: number, can: boolean, onPress: () => void, a11y: string) => (
    <Pressable onPress={onPress} disabled={!can} style={[styles.buy, !can && styles.dim]} accessibilityRole="button" accessibilityLabel={a11y}>
      <View style={styles.inline}>
        {cost > 0 ? <GameIcon name="dragonstone" size={14} /> : null}
        <Text style={styles.buyText}>{label}</Text>
      </View>
    </Pressable>
  );

  const item = (id: ShopItemId, icon: IconName | "gold", title: string, detail: string) => {
    const it = SHOP.items[id];
    const left = leftToday(state, id, day);
    const can = canBuyItem(state, id, day);
    return (
      <View key={id} style={styles.row}>
        <View style={styles.iconBox}>{icon === "gold" ? <GoldIcon size={24} /> : <GameIcon name={icon} size={26} />}</View>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle}>{title}</Text>
          <Text style={styles.rowDetail}>
            {detail}
            {it.limit ? ` · ${left} left today` : ""}
          </Text>
        </View>
        {stoneButton(`${it.cost}`, it.cost, can, () => shopAction((s, d) => buyItem(s, id, d)), `Buy ${it.name} for ${it.cost} Dragonstones`)}
      </View>
    );
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.balance}>
        <GameIcon name="dragonstone" size={34} />
        <View style={styles.rowBody}>
          <Text style={styles.balanceValue}>{formatNumber(dragonstones(state))}</Text>
          <Text style={styles.rowDetail}>Dragonstones · {formatNumber(shopOf(state).earned)} earned in play</Text>
        </View>
        {ownsProduct(state, "golden_hoard") ? (
          <View style={styles.badge}>
            <GoldIcon size={14} />
            <Text style={styles.badgeText}>Golden Hoard ×2</Text>
          </View>
        ) : null}
      </View>
      {boost > 0 ? (
        <View style={styles.boost}>
          <GoldIcon size={16} />
          <Text style={styles.boostText}>Double gold · {timeLeft(boost)} left</Text>
        </View>
      ) : null}
      {note ? <Text style={styles.note}>{note}</Text> : null}

      <Text style={styles.section}>Free bonus</Text>
      <View style={styles.row}>
        <View style={styles.iconBox}>
          <GoldIcon size={24} />
        </View>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle}>Double gold for {SHOP.adGoldBoostSeconds / 60} minutes</Text>
          <Text style={styles.rowDetail}>
            {adFree ? "Ad-free Rewards: no video needed" : "Watch a short video"} · {adsLeft} left today
          </Text>
        </View>
        <Pressable onPress={() => void watchAd()} disabled={!canAd || busy !== null} style={[styles.buy, (!canAd || busy !== null) && styles.dim]} accessibilityRole="button" accessibilityLabel="Get double gold">
          {busy === "adBoost" ? <ActivityIndicator size="small" color={c.goldDark} /> : <Text style={styles.buyText}>{adFree ? "Claim" : "Watch"}</Text>}
        </Pressable>
      </View>

      <Text style={styles.section}>Offers</Text>
      {!store ? <Text style={styles.rowDetail}>Purchases work in the app from the App Store. Dragonstones you've earned can be spent here anywhere.</Text> : null}
      {showStarter ? (
        <View style={[styles.row, styles.featured]}>
          <View style={styles.iconBox}>
            <GameIcon name="dragonstone" size={30} />
          </View>
          <View style={styles.rowBody}>
            <Text style={styles.rowTitle}>Starter pack · one time only</Text>
            <Text style={styles.rowDetail}>
              {SHOP.products.starter_pack.stones} Dragonstones, 3 days of double gold and the {SHOP.auras.emberCrown.name}, sold nowhere else
            </Text>
          </View>
          {realButton("starter_pack")}
        </View>
      ) : null}
      {!ownsProduct(state, "golden_hoard") ? (
        <View style={styles.row}>
          <View style={styles.iconBox}>
            <GoldIcon size={26} />
          </View>
          <View style={styles.rowBody}>
            <Text style={styles.rowTitle}>Golden Hoard</Text>
            <Text style={styles.rowDetail}>Double gold forever, through every Evolve and Rebirth</Text>
          </View>
          {realButton("golden_hoard")}
        </View>
      ) : null}
      {!adFree ? (
        <View style={styles.row}>
          <View style={styles.iconBox}>
            <GameIcon name="hourglass" size={26} />
          </View>
          <View style={styles.rowBody}>
            <Text style={styles.rowTitle}>Ad-free Rewards</Text>
            <Text style={styles.rowDetail}>Every ad bonus without watching the video</Text>
          </View>
          {realButton("adfree_rewards")}
        </View>
      ) : null}

      <Text style={styles.section}>Dragonstones</Text>
      {PACKS.map((id) => (
        <View key={id} style={styles.row}>
          <View style={styles.iconBox}>
            <GameIcon name="dragonstone" size={26} />
          </View>
          <View style={styles.rowBody}>
            <Text style={styles.rowTitle}>{formatNumber(SHOP.products[id].stones)} Dragonstones</Text>
            <Text style={styles.rowDetail}>{SHOP.products[id].name}</Text>
          </View>
          {realButton(id)}
        </View>
      ))}

      <Text style={styles.section}>Spend Dragonstones</Text>
      {item("timeWarp", "hourglass", "Time warp", `${formatNumber(timeWarpGold(state))} gold now (2 hours of fighting)`)}
      {item("recharge", "quickening", "Recharge abilities", abilitiesCooling(state) > 0 ? `Ready ${abilitiesCooling(state)} cooling ${abilitiesCooling(state) === 1 ? "ability" : "abilities"} now` : "Nothing is cooling down")}
      {item("ore", "anvil", `Ore crate · ${SHOP.items.ore.amount} Ore`, "Every forged piece is your Forge's current rarity")}
      {item("shards", "anvil", `Shard bundle · ${SHOP.items.shards.amount} Shards`, "Levels your gear slots")}
      {item("essence", "essence", `Spirit essence · ${SHOP.items.essence.amount}`, "Levels your spirits")}

      <Text style={styles.section}>Auras</Text>
      {[...(ownsAura(state, "emberCrown") ? (["emberCrown"] as const) : []), ...shopAuras()].map((id) => {
        const a = SHOP.auras[id];
        const owned = ownsAura(state, id);
        const worn = state.cosmetics?.aura === id;
        return (
          <View key={id} style={styles.row}>
            <View style={[styles.swatch, { backgroundColor: a.color }]} />
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>{a.name}</Text>
              <Text style={styles.rowDetail}>{worn ? "Worn now" : owned ? "Owned" : "A glow around your dragon · looks only"}</Text>
            </View>
            {owned ? (
              <Pressable onPress={() => shopAction((s) => setAura(s, worn ? "" : id), "collect")} style={styles.wear} accessibilityRole="button" accessibilityLabel={worn ? `Take off ${a.name}` : `Wear ${a.name}`}>
                <Text style={styles.owned}>{worn ? "Take off" : "Wear"}</Text>
              </Pressable>
            ) : (
              stoneButton(`${a.cost}`, a.cost, canBuyAura(state, id), () => shopAction((s) => buyAura(s, id)), `Buy ${a.name} for ${a.cost} Dragonstones`)
            )}
          </View>
        );
      })}

      <Pressable onPress={() => void restore()} disabled={!store || busy !== null} style={[styles.restore, (!store || busy !== null) && styles.dim]} accessibilityRole="button">
        <Text style={styles.restoreText}>{busy === "restore" ? "Restoring…" : "Restore Purchases"}</Text>
      </Pressable>
      <Text style={styles.fine}>Dragonstones earned in play: daily gift, bounties, achievements, Evolve and Rebirth.</Text>
    </ScrollView>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 12, gap: 8, paddingBottom: 28 },
  balance: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: uiTheme.radius.sm, backgroundColor: c.panelRaised, borderWidth: 1, borderColor: c.borderStrong },
  balanceValue: { color: c.gold, fontSize: 24, fontWeight: "900" },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: "rgba(248,217,135,0.16)" },
  badgeText: { color: c.gold, fontSize: 11, fontWeight: "900" },
  boost: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: "rgba(143,255,210,0.14)" },
  boostText: { color: c.green, fontSize: 12, fontWeight: "900" },
  note: { color: c.info, fontSize: 13, fontWeight: "700" },
  section: { color: c.text, fontSize: 15, fontWeight: "900", marginTop: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, backgroundColor: c.panel, borderWidth: 1, borderColor: c.border },
  featured: { borderColor: "#ff7a2f", backgroundColor: "rgba(255,122,47,0.12)" },
  iconBox: { width: 32, alignItems: "center" },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { color: c.text, fontSize: 14, fontWeight: "800" },
  rowDetail: { color: c.muted, fontSize: 12 },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 },
  buy: { minWidth: 72, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: c.gold, alignItems: "center" },
  buyText: { color: c.goldDark, fontSize: 13, fontWeight: "900" },
  dim: { opacity: 0.4 },
  owned: { color: c.green, fontSize: 12, fontWeight: "900", textAlign: "center" },
  wear: { minWidth: 72, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: c.green, alignItems: "center" },
  swatch: { width: 26, height: 26, borderRadius: 13, marginHorizontal: 3, borderWidth: 2, borderColor: "rgba(255,255,255,0.5)" },
  restore: { marginTop: 14, alignSelf: "center", paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border },
  restoreText: { color: c.muted, fontSize: 13, fontWeight: "800" },
  fine: { color: c.faint, fontSize: 11, textAlign: "center" }
});
