// Gear tab: the Forge (spend Ore on a random piece; it levels up with Ore
// spent, raising the odds of better rarities), the piece just forged next to
// the one it would replace (Equip, Keep or Salvage), the three loadouts, the
// six slots (tap one to level the slot with Shards and swap in a piece from
// the bag), the bag and the totals. Rules in idleGear.

import { createContext, useContext, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG, type GearSlot, type GearStat, type IdleElement } from "../idleConfig";
import { SIGNATURE } from "../idleElements";
import {
  canForge,
  forgeCost,
  forgeLevelBonus,
  forgeRarity,
  rarityOdds,
  loadoutGearScore,
  pieceGearScore,
  totalGearScore,
  forgeLevel,
  forgeXpFor,
  gearStat,
  loadoutsUsing,
  maxGearLevel,
  pieceInUse,
  nextForgeRarity,
  rollAt,
  rollGrade,
  rollQuality,
  salvageValue,
  slotLevel,
  upgradeCost,
  type GearPiece
} from "../idleGear";
import type { IdleLoop } from "../useIdleLoop";
import GameIcon, { type IconName } from "./GameIcon";
import ForgeOddsLink from "./ForgeOdds";
import ForgeReveal from "./ForgeReveal";
import { useAdReward } from "./useShopActions";
import { buyItem, canBuyItem, leftToday } from "../idleShop";
import { dayKey } from "../idleDaily";
import { arenaInBuild } from "../idleUnlocks";

const c = uiTheme.colors;
const G = IDLE_CONFIG.gear;
const SLOTS = Object.keys(G.slots) as GearSlot[];

export const SLOT_ICON: Record<GearSlot, IconName> = {
  claws: "claws",
  fangs: "skull",
  scales: "scales",
  wings: "quickening",
  crown: "coin",
  heart: "heart"
};

export const STAT_LABEL: Record<GearStat, string> = {
  damage: "Damage",
  hp: "HP",
  gold: "Gold",
  speed: "Attack speed",
  critChance: "Crit chance",
  critDamage: "Crit damage",
  dodge: "Dodge",
  bossDamage: "Boss wave damage",
  lifesteal: "Lifesteal",
  doubleStrike: "Combo",
  breath: "Breath damage",
  tail: "Tail Swipe damage",
  element: "Signature power"
};

/** A stat's name; signature power is named for the dragon's effect ("Burn power"). */
export function statLabel(stat: GearStat, element: IdleElement | null) {
  return stat === "element" && element ? `${SIGNATURE[element].name} power` : STAT_LABEL[stat];
}

const ElementContext = createContext<IdleElement | null>(null);

const TIER_COLOR = { common: c.text, rare: "#6fb8ff", veryRare: "#ffb340" };

function statColor(stat: GearStat) {
  return TIER_COLOR[G.extras[stat].tier];
}

export function pctText(x: number) {
  const p = x * 100;
  return `+${p < 10 ? p.toFixed(1).replace(/\.0$/, "") : Math.round(p)}%`;
}

export function rarityName(r: number) {
  return G.rarities[r].name;
}

export function rarityColor(r: number) {
  return G.rarities[r].color;
}

export default function GearTab({ idle }: { idle: IdleLoop }) {
  const state = idle.state;
  const [open, setOpen] = useState<GearSlot | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const bulk = Math.floor(state.forge.ore / forgeCost());
  const runForgeAll = () => {
    const r = idle.forgeAll();
    if (!r) return;
    const kept = r.equipped.map((p) => `${rarityName(p.rarity)} ${G.slots[p.slot].name}`).join(", ");
    setSummary(`Forged ${r.forged}: best ${rarityName(r.best)}. ${kept ? `Equipped ${kept}.` : "Nothing beat your gear."} Salvaged ${r.salvaged} for ${formatNumber(r.shards)} Shards.`);
  };
  const f = state.forge;
  const level = forgeLevel(state);
  const atMax = level >= G.forge.maxLevel;
  const from = forgeXpFor(level);
  const to = forgeXpFor(level + 1);
  const rarity = forgeRarity(state);
  const next = nextForgeRarity(state);
  const odds = rarityOdds(state);
  const bestReach = odds.reduce((b, p, i) => (p > 0 ? i : b), rarity);
  const score = totalGearScore(state);
  const totals = (Object.keys(G.extras) as GearStat[]).map((s) => ({ stat: s, value: gearStat(state, s) })).filter((t) => t.value > 0);
  return (
    <ElementContext.Provider value={state.element}>
    <ScrollView contentContainerStyle={styles.content}>
      {/* Forge */}
      <View style={styles.card}>
        <View style={styles.row}>
          <GameIcon name="anvil" size={28} />
          <View style={styles.flex}>
            <Text style={styles.title}>Forge · Lv {level}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${atMax ? 100 : Math.min(100, ((f.xp - from) / (to - from)) * 100)}%` }]} />
            </View>
            <Text style={styles.small}>{atMax ? "Max level" : `${f.xp - from} / ${to - from} Ore to Lv ${level + 1}`}</Text>
          </View>
        </View>
        <View style={styles.ladder}>
          {G.rarities.map((r, i) => (
            <View key={r.name} style={[styles.rung, i <= bestReach && { borderColor: r.color }, i === rarity && { backgroundColor: `${r.color}26` }]}>
              <Text style={[styles.rungText, { color: i <= bestReach ? r.color : c.faint }]}>{i <= bestReach ? r.name : "?"}</Text>
              {odds[i] > 0 ? <Text style={[styles.rungPct, { color: r.color }]}>{Math.round(odds[i] * 100)}%</Text> : null}
            </View>
          ))}
        </View>
        <Text style={styles.small}>
          Forging mostly <Text style={{ color: rarityColor(rarity), fontWeight: "900" }}>{rarityName(rarity)}</Text>, sometimes up to <Text style={{ color: rarityColor(bestReach), fontWeight: "900" }}>{rarityName(bestReach)}</Text>
          {level > 1 ? ` · Forge Lv ${level}: +${(forgeLevelBonus(level) * 100).toFixed(1).replace(/.0$/, "")}% to every roll` : ""}.
          {next ? ` Chapter ${next.number}, ${next.chapter.title} (${next.chapter.goal.toLowerCase()}), makes ${rarityName(next.rarity)} the usual.` : " The Forge has reached its peak."}
        </Text>
        <View style={styles.scoreRow}>
          <Text style={styles.scoreLabel}>GEAR SCORE</Text>
          <Text style={styles.score}>{formatNumber(score)}</Text>
          <Text style={styles.small}>loadout {f.active + 1}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.wallet}>
            <Text style={styles.ore}>{formatNumber(Math.floor(f.ore))}</Text> Ore · <Text style={styles.shards}>{formatNumber(f.shards)}</Text> Shards
          </Text>
          <Pressable
            onPress={runForgeAll}
            disabled={!canForge(state)}
            style={({ pressed }) => [styles.button, !canForge(state) && styles.buttonOff, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={[styles.buttonText, !canForge(state) && styles.buttonTextOff]}>{bulk > 1 ? `Forge all · ${bulk}` : "Forge all"}</Text>
          </Pressable>
        </View>
        <Text style={styles.small}>Forge one above: your dragon breathes on the ore, and letting go at the perfect heat raises its stats up to +{Math.round(G.strikes.strikeBonus * 100)}%. Forge all makes every piece you can afford at a plain heat, keeps what beats your gear and salvages the rest.</Text>
        {summary ? <Text style={styles.summary}>{summary}</Text> : null}
        <Text style={styles.small}>Ore comes from stage bosses ({G.ore.boss}), elite waves ({G.ore.elite}), bounties ({G.ore.bounty}) and the daily gift, also while you're away.</Text>
        <FreeForgeRoll idle={idle} />
        <ForgeOddsLink state={state} />
      </View>

      {/* The piece just forged */}
      {f.offer ? (
        <OfferCard
          key={f.offer.id}
          forgeLv={level}
          offer={f.offer}
          current={state.gear[f.offer.slot] ?? null}
          level={slotLevel(state, f.offer.slot)}
          oldStays={(() => {
            const cur = state.gear[f.offer.slot];
            return !!cur && loadoutsUsing(f, cur.id).some((i) => i !== f.active);
          })()}
          bagFull={f.bag.length >= G.bagMax}
          onEquip={idle.equipGear}
          onKeep={idle.keepGear}
          onSalvage={idle.salvageGear}
        />
      ) : null}

      {/* Loadouts */}
      <View style={styles.card}>
        <Text style={styles.title}>Loadouts</Text>
        <View style={styles.loadRow}>
          {f.loadouts.map((_, i) => (
            <Pressable key={i} onPress={() => idle.useLoadout(i)} style={[styles.loadChip, f.active === i && styles.loadOn]} accessibilityRole="tab" accessibilityState={{ selected: f.active === i }} accessibilityLabel={`Use loadout ${i + 1}`}>
              <Text style={[styles.loadText, f.active === i && styles.loadTextOn]}>Loadout {i + 1}</Text>
              <Text style={[styles.loadScore, f.active === i && styles.loadTextOn]}>GS {formatNumber(loadoutGearScore(state, i))}</Text>
              <Text style={[styles.loadSub, f.active === i && styles.loadTextOn]}>
                {f.active === i ? "fighting" : "tap to use"}
                {arenaInBuild() && f.arenaLoadout === i ? " · Arena" : ""}
              </Text>
            </Pressable>
          ))}
        </View>
        {arenaInBuild() ? (
          <View style={styles.row}>
            <Text style={styles.small}>Arena dragon uses</Text>
            {f.loadouts.map((_, i) => (
              <Pressable key={i} onPress={() => idle.pickArenaLoadout(i)} style={[styles.mini, f.arenaLoadout === i && styles.miniOn]} accessibilityRole="button" accessibilityLabel={`Arena uses loadout ${i + 1}`}>
                <Text style={[styles.miniText, f.arenaLoadout === i && styles.miniTextOn]}>{i + 1}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <View style={styles.row}>
          <Text style={styles.small}>Copy loadout {f.active + 1} to</Text>
          {f.loadouts.map((_, i) =>
            i === f.active ? null : (
              <Pressable key={i} onPress={() => idle.copyToLoadout(i)} style={styles.mini} accessibilityRole="button" accessibilityLabel={`Copy to loadout ${i + 1}`}>
                <Text style={styles.miniText}>{i + 1}</Text>
              </Pressable>
            )
          )}
        </View>
        <Text style={styles.small}>
          {arenaInBuild()
            ? "Each loadout picks a piece per slot: say damage for pushing, gold for farming, crit and dodge for the Arena. Slot levels count in every loadout. Your Arena dragon defends with its loadout's pieces."
            : "Each loadout picks a piece per slot: say damage for pushing a new stage, gold for farming one. Slot levels count in every loadout."}
        </Text>
      </View>

      {/* Slots */}
      <View style={styles.grid}>
        {SLOTS.map((slot) => {
          const p = state.gear[slot];
          const lv = slotLevel(state, slot);
          return (
            <Pressable key={slot} onPress={() => setOpen(open === slot ? null : slot)} style={[styles.slot, p && { borderColor: rarityColor(p.rarity) }, open === slot && styles.slotOpen]} accessibilityRole="button">
              <GameIcon name={SLOT_ICON[slot]} size={24} />
              <Text style={styles.slotName}>{G.slots[slot].name}</Text>
              {p ? (
                <>
                  <Text style={[styles.slotRarity, { color: rarityColor(p.rarity) }]}>{rarityName(p.rarity)} · Lv {lv}</Text>
                  <Text style={styles.slotGs}>GS {formatNumber(pieceGearScore(p, lv))}</Text>
                  <Text style={styles.slotStat}>
                    {statLabel(p.main.stat, state.element)} {pctText(rollAt(p, p.main))}
                  </Text>
                </>
              ) : (
                <Text style={styles.faint}>Empty · Lv {lv}</Text>
              )}
            </Pressable>
          );
        })}
      </View>
      {open ? <SlotDetail idle={idle} slot={open} /> : null}

      {/* Bag */}
      <BagCard idle={idle} />

      {/* Totals */}
      <View style={styles.card}>
        <Text style={styles.title}>Gear bonuses</Text>
        {totals.length === 0 ? <Text style={styles.small}>Forge a piece to start.</Text> : null}
        {totals.map((t) => (
          <View key={t.stat} style={styles.statRow}>
            <Text style={[styles.statName, { color: statColor(t.stat) }]}>{statLabel(t.stat, state.element)}</Text>
            <Text style={styles.statValue}>
              {pctText(t.value)}
              {G.caps[t.stat] !== undefined && t.value >= G.caps[t.stat]! ? " (max)" : ""}
            </Text>
          </View>
        ))}
        <Text style={styles.small}>
          Stat colors: <Text style={{ color: TIER_COLOR.common }}>common</Text>, <Text style={{ color: TIER_COLOR.rare }}>rare</Text>, <Text style={{ color: TIER_COLOR.veryRare }}>very rare</Text>. Gear is kept through every Evolve and Rebirth.
        </Text>
      </View>
    </ScrollView>
    </ElementContext.Provider>
  );
}

function Rolls({ piece, compare }: { piece: GearPiece; compare?: GearPiece | null }) {
  const element = useContext(ElementContext);
  const value = (p: GearPiece | null | undefined, s: GearStat) => (p ? [p.main, ...p.extras].filter((r) => r.stat === s).reduce((a, r) => a + rollAt(p, r), 0) : 0);
  const rolls = [piece.main, ...piece.extras];
  // Stats the compared piece has that this one doesn't (shown as losses).
  const lost = compare ? [compare.main, ...compare.extras].filter((r) => !rolls.some((o) => o.stat === r.stat)) : [];
  return (
    <View style={styles.rolls}>
      {rolls.map((r, i) => {
        const v = rollAt(piece, r);
        const d = compare !== undefined ? v - value(compare, r.stat) : 0;
        return (
          <View key={r.stat} style={styles.statRow}>
            <Text style={[styles.statName, { color: statColor(r.stat) }, i === 0 && styles.mainStat]}>{statLabel(r.stat, element)}</Text>
            <Text style={styles.statValue}>
              {pctText(v)}
              {compare !== undefined && Math.abs(d) > 1e-9 ? <Text style={d > 0 ? styles.up : styles.down}> ({d > 0 ? "+" : "−"}{pctText(Math.abs(d)).slice(1)})</Text> : null}
            </Text>
          </View>
        );
      })}
      {lost.map((r) => (
        <View key={r.stat} style={styles.statRow}>
          <Text style={[styles.statName, styles.faint]}>{statLabel(r.stat, element)}</Text>
          <Text style={styles.down}>−{pctText(rollAt(compare!, r)).slice(1)}</Text>
        </View>
      ))}
    </View>
  );
}

function OfferCard({ offer, current, level, forgeLv, oldStays, bagFull, onEquip, onKeep, onSalvage }: { offer: GearPiece; current: GearPiece | null; level: number; forgeLv: number; oldStays: boolean; bagFull: boolean; onEquip: () => void; onKeep: () => void; onSalvage: () => void }) {
  // Show the new piece at the slot's level, the level it would have once equipped.
  const atLevel = { ...offer, level };
  const grade = rollGrade(rollQuality(offer, forgeLv));
  const better = !current || pieceGearScore(offer, level) > pieceGearScore(current, level);
  return (
    <View style={[styles.card, styles.offer, { borderColor: rarityColor(offer.rarity) }]}>
      <ForgeReveal icon={SLOT_ICON[offer.slot]} title={`New ${rarityName(offer.rarity)} ${G.slots[offer.slot].name}`} color={rarityColor(offer.rarity)} grade={grade.name} tier={grade.tier} better={better} />
      <Text style={styles.small}>
        {current ? `Compared with your ${rarityName(current.rarity)} ${G.slots[offer.slot].name} (slot Lv ${level})` : `Your slot is empty (slot Lv ${level})`}
      </Text>
      <GsLine score={pieceGearScore(offer, level)} compare={current ? pieceGearScore(current, level) : 0} />
      <Rolls piece={atLevel} compare={current} />
      <Text style={styles.small}>
        {current ? (oldStays ? "Equip: the old piece stays in the bag (another loadout uses it)." : `Equip: the old piece is salvaged (+${salvageValue(current)} Shards).`) : "Equip: also fills this slot in loadouts where it's empty."}
      </Text>
      <View style={styles.row}>
        <Pressable onPress={onSalvage} style={({ pressed }) => [styles.button, styles.buttonGhost, styles.flex, pressed && styles.pressed]} accessibilityRole="button">
          <Text style={styles.ghostText}>Salvage +{salvageValue(offer)}</Text>
        </Pressable>
        <Pressable onPress={onKeep} disabled={bagFull} style={({ pressed }) => [styles.button, styles.buttonGhost, styles.flex, bagFull && styles.buttonOff, pressed && styles.pressed]} accessibilityRole="button">
          <Text style={[styles.ghostText, bagFull && styles.buttonTextOff]}>{bagFull ? "Bag full" : "Keep"}</Text>
        </Pressable>
        <Pressable onPress={onEquip} style={({ pressed }) => [styles.button, styles.flex, pressed && styles.pressed]} accessibilityRole="button">
          <Text style={styles.buttonText}>Equip</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** A slot: its level (Shards), the piece in it, and the bag's other pieces for it. */
function SlotDetail({ idle, slot }: { idle: IdleLoop; slot: GearSlot }) {
  const state = idle.state;
  const f = state.forge;
  const lv = slotLevel(state, slot);
  const cost = upgradeCost(state, slot);
  const can = Number.isFinite(cost) && f.shards >= cost;
  const piece = state.gear[slot];
  const others = f.bag.filter((p) => p.slot === slot && p.id !== piece?.id).sort((a, b) => pieceGearScore(b, lv) - pieceGearScore(a, lv));
  return (
    <View style={[styles.card, piece && { borderColor: rarityColor(piece.rarity) }]}>
      <Text style={styles.title}>
        {G.slots[slot].name} slot · Lv {lv} / {maxGearLevel()}
      </Text>
      {piece ? (
        <>
          <Text style={[styles.small, { color: rarityColor(piece.rarity), fontWeight: "800" }]}>{rarityName(piece.rarity)} {G.slots[slot].name} · GS {formatNumber(pieceGearScore(piece, lv))}</Text>
          <Rolls piece={piece} />
        </>
      ) : (
        <Text style={styles.small}>Nothing in this slot in loadout {f.active + 1}.</Text>
      )}
      <Pressable onPress={() => idle.upgradeGear(slot)} disabled={!can} style={({ pressed }) => [styles.button, !can && styles.buttonOff, pressed && styles.pressed]} accessibilityRole="button">
        <Text style={[styles.buttonText, !can && styles.buttonTextOff]}>
          {Number.isFinite(cost) ? `Level up slot · ${cost} Shards (+${Math.round(G.levelGrowth * 100)}% of base)` : "Max level"}
        </Text>
      </Pressable>
      <Text style={styles.small}>The level stays with the slot: any piece you put here gets it, in every loadout.</Text>
      {others.length ? <Text style={styles.subTitle}>In your bag</Text> : null}
      {others.map((p) => {
        const used = loadoutsUsing(f, p.id);
        return (
          <View key={p.id} style={styles.bagRow}>
            <View style={styles.flex}>
              <Text style={[styles.bagName, { color: rarityColor(p.rarity) }]}>
                {rarityName(p.rarity)} {G.slots[slot].name}
                {used.length ? <Text style={styles.faint}> · loadout {used.map((i) => i + 1).join(", ")}</Text> : null}
              </Text>
              <GsLine score={pieceGearScore(p, lv)} compare={piece ? pieceGearScore(piece, lv) : 0} />
              <Rolls piece={{ ...p, level: lv }} compare={piece ?? null} />
            </View>
            <View style={{ gap: 6 }}>
              <Pressable onPress={() => idle.equipBagPiece(p.id)} style={styles.mini} accessibilityRole="button">
                <Text style={styles.miniText}>Equip</Text>
              </Pressable>
              {used.length === 0 ? (
                <Pressable onPress={() => idle.salvageBagPiece(p.id)} style={styles.mini} accessibilityRole="button" accessibilityLabel={`Salvage for ${salvageValue(p)} Shards`}>
                  <Text style={styles.miniText}>+{salvageValue(p)}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** A piece's Gear Score, with the change against the piece it would replace. */
function GsLine({ score, compare }: { score: number; compare: number }) {
  const d = score - compare;
  return (
    <Text style={styles.gsLine}>
      GS {formatNumber(score)}
      {d !== 0 ? <Text style={d > 0 ? styles.up : styles.down}> ({d > 0 ? "+" : "−"}{formatNumber(Math.abs(d))})</Text> : null}
    </Text>
  );
}

function BagCard({ idle }: { idle: IdleLoop }) {
  const f = idle.state.forge;
  const unused = f.bag.filter((p) => !pieceInUse(f, p.id));
  const shards = unused.reduce((a, p) => a + salvageValue(p), 0);
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={[styles.title, styles.flex]}>
          Bag · {f.bag.length} pieces ({unused.length} unused)
        </Text>
        {unused.length ? (
          <Pressable onPress={idle.salvageUnusedGear} style={styles.mini} accessibilityRole="button">
            <Text style={styles.miniText}>Salvage unused · +{shards}</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.small}>Kept pieces wait here (up to {G.bagMax} unused). Tap a slot above to swap one in.</Text>
    </View>
  );
}

/** One free Forge roll a day (Ore for one strike) for a rewarded ad, or free with Ad-free Rewards. */
function FreeForgeRoll({ idle }: { idle: IdleLoop }) {
  const ad = useAdReward(idle);
  const [note, setNote] = useState<string | null>(null);
  const day = dayKey(Date.now());
  if (!ad.canWatch || leftToday(idle.state, "freeForge", day) <= 0) return null;
  const can = !ad.busy && canBuyItem(idle.state, "freeForge", day);
  const run = async () => {
    setNote(null);
    const r = await ad.reward((s, d) => buyItem(s, "freeForge", d));
    if (r === "unfinished") setNote("The ad didn't finish, so no free roll this time.");
  };
  return (
    <View style={styles.row}>
      <Text style={[styles.small, { flex: 1 }]}>{note ?? (ad.adFree ? "Your free Forge roll for today is ready." : "Free Forge roll: watch a short video for one strike's Ore, once a day.")}</Text>
      <Pressable onPress={() => void run()} disabled={!can} style={({ pressed }) => [styles.button, !can && styles.buttonOff, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Free Forge roll">
        <Text style={[styles.buttonText, !can && styles.buttonTextOff]}>{ad.verb}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { color: c.text, fontSize: 12, fontWeight: "700", backgroundColor: "rgba(255,210,94,0.1)", borderRadius: 8, padding: 8 },
  content: { padding: 12, gap: 10, paddingBottom: 24 },
  card: { backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 8 },
  offer: { borderWidth: 2, backgroundColor: "rgba(255,255,255,0.12)" },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  flex: { flex: 1 },
  title: { color: c.gold, fontSize: 14, fontWeight: "800" },
  small: { color: c.muted, fontSize: 11 },
  faint: { color: c.faint, fontSize: 11 },
  track: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.12)", overflow: "hidden", marginVertical: 3 },
  fill: { height: "100%", backgroundColor: c.gold },
  ladder: { flexDirection: "row", gap: 4 },
  rung: { flex: 1, borderWidth: 1, borderColor: c.border, borderRadius: 6, paddingVertical: 4, alignItems: "center" },
  rungText: { fontSize: 9.5, fontWeight: "900" },
  rungPct: { fontSize: 9, fontWeight: "800", opacity: 0.85 },
  scoreRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  scoreLabel: { color: c.muted, fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  score: { color: c.gold, fontSize: 22, fontWeight: "900" },
  gsLine: { color: c.text, fontSize: 13, fontWeight: "900" },
  slotGs: { color: c.text, fontSize: 11, fontWeight: "900" },
  loadScore: { color: c.muted, fontSize: 12, fontWeight: "900" },
  wallet: { flex: 1, color: c.muted, fontSize: 13 },
  ore: { color: c.gold, fontWeight: "900", fontSize: 16 },
  shards: { color: c.info, fontWeight: "900", fontSize: 16 },
  button: { backgroundColor: c.gold, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14, alignItems: "center" },
  buttonOff: { backgroundColor: "transparent", borderWidth: 1, borderColor: c.border },
  buttonGhost: { backgroundColor: "transparent", borderWidth: 1, borderColor: c.borderStrong },
  pressed: { opacity: 0.8 },
  buttonText: { color: c.goldDark, fontSize: 13, fontWeight: "900" },
  buttonTextOff: { color: c.faint },
  ghostText: { color: c.gold, fontSize: 13, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slot: { width: "31.5%", minHeight: 96, alignItems: "center", gap: 2, padding: 8, borderRadius: 12, borderWidth: 1.5, borderColor: c.border, backgroundColor: c.panelRaised },
  slotOpen: { backgroundColor: "rgba(248,217,135,0.14)" },
  slotName: { color: c.text, fontSize: 12, fontWeight: "800" },
  slotRarity: { fontSize: 10, fontWeight: "800" },
  slotStat: { color: c.muted, fontSize: 10, textAlign: "center" },
  rolls: { gap: 3 },
  statRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statName: { fontSize: 13 },
  mainStat: { fontWeight: "900" },
  statValue: { color: c.text, fontSize: 13, fontWeight: "800" },
  up: { color: c.green, fontWeight: "800" },
  down: { color: c.danger, fontWeight: "800" },
  loadRow: { flexDirection: "row", gap: 8 },
  loadChip: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: c.border },
  loadOn: { backgroundColor: c.gold, borderColor: c.gold },
  loadText: { color: c.text, fontSize: 13, fontWeight: "900" },
  loadSub: { color: c.muted, fontSize: 10 },
  loadTextOn: { color: c.goldDark },
  mini: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: c.borderStrong, alignItems: "center" },
  miniOn: { backgroundColor: c.gold, borderColor: c.gold },
  miniText: { color: c.text, fontSize: 12, fontWeight: "800" },
  miniTextOn: { color: c.goldDark },
  subTitle: { color: c.text, fontSize: 13, fontWeight: "900", marginTop: 4 },
  bagRow: { flexDirection: "row", gap: 10, alignItems: "center", paddingTop: 8, borderTopWidth: 1, borderTopColor: c.border },
  bagName: { fontSize: 12, fontWeight: "900" }
});
