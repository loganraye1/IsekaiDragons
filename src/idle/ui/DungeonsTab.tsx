// The Dungeons tab: the landmark dungeons opened so far, keys, and the run in
// progress (rooms, doors, skill picks, the reward). Fights replay in the scene
// above (DungeonScene). The rules are in idleDungeon.ts.

import { useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { setReplay, useReplay } from "../arenaReplay";
import { dungeonFoe, landmarkArt, ROOM_LOOK } from "../dungeonVisuals";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG, type VaultFloor } from "../idleConfig";
import {
  adKey,
  allDungeons,
  buyKey,
  chooseDoor,
  currentRoom,
  dungeonNow,
  dungeonsCleared,
  dungeonUnlocked,
  endRun,
  enterRoom,
  pickSkill,
  runReward,
  SKILLS,
  startRun,
  type DungeonInfo,
  type DungeonRun,
  type RoomOutcome
} from "../idleDungeon";
import { SIGNATURE } from "../idleElements";
import { relicIsDungeon } from "../idleState";
import { dragonstones } from "../idleShopState";
import type { IdleLoop } from "../useIdleLoop";
import GameIcon from "./GameIcon";
import { useAdReward } from "./useShopActions";

const c = uiTheme.colors;
const FLOOR_NAME: Record<VaultFloor, string> = { light: "Light", water: "Water", earth: "Earth", fire: "Fire", dark: "Dark" };

export default function DungeonsTab({ idle }: { idle: IdleLoop }) {
  const d = dungeonNow(idle.state, Date.now());
  const replay = useReplay();
  const fightKey = useRef(0);
  const fighting = !!replay && !replay.done && replay.key === fightKey.current;
  // Leaving the tab ends any fight being shown.
  useEffect(() => () => setReplay(null), []);
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      {d.run ? <RunPanel idle={idle} run={d.run} fighting={fighting} fightKey={fightKey} /> : <DungeonList idle={idle} />}
    </ScrollView>
  );
}

// ---------- Choosing a dungeon ----------

function DungeonList({ idle }: { idle: IdleLoop }) {
  const state = idle.state;
  const d = dungeonNow(state, Date.now());
  const k = IDLE_CONFIG.dungeon.keys;
  const ad = useAdReward(idle);
  const cleared = dungeonsCleared(state);
  const byFloor = IDLE_CONFIG.floors.map((floor) => ({ floor, list: allDungeons().filter((x) => x.floor === floor) }));
  return (
    <>
      <View style={styles.card}>
        <View style={styles.row}>
          <GameIcon name="key" size={30} />
          <View style={{ flex: 1 }}>
            <Text style={styles.big}>
              {d.keys} / {k.max} keys
            </Text>
            <Text style={styles.muted}>{k.daily} free every day. A run costs one.</Text>
          </View>
        </View>
        <View style={styles.row}>
          <Pressable
            style={[styles.small, (d.adKeys >= k.adPerDay || d.keys >= k.max || !ad.canWatch || ad.busy) && styles.dim]}
            disabled={d.adKeys >= k.adPerDay || d.keys >= k.max || !ad.canWatch || ad.busy}
            onPress={() => void ad.reward((s) => adKey(s, Date.now()) ?? s)}
            accessibilityRole="button"
          >
            <Text style={styles.smallText}>
              {ad.verb}: +1 key ({k.adPerDay - d.adKeys} left today)
            </Text>
          </Pressable>
          <Pressable
            style={[styles.small, (d.keys >= k.max || dragonstones(state) < k.stoneCost) && styles.dim]}
            disabled={d.keys >= k.max || dragonstones(state) < k.stoneCost}
            onPress={() => idle.dungeonAction((s) => buyKey(s, Date.now()), "buy")}
            accessibilityRole="button"
          >
            <Text style={styles.smallText}>Buy a key · {k.stoneCost} Dragonstones</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>Landmark blessing</Text>
        <Text style={styles.text}>
          +{Math.round(cleared * IDLE_CONFIG.dungeon.blessingDamage * 100)}% damage and +{Math.round(cleared * IDLE_CONFIG.dungeon.blessingGold * 100)}% gold, forever ({cleared} of {allDungeons().length} dungeons cleared). Each new clear adds more.
        </Text>
      </View>
      {byFloor.map(({ floor, list }) => {
        const open = list.filter((x) => dungeonUnlocked(state, x.id));
        if (open.length === 0)
          return (
            <Text key={floor} style={styles.faint}>
              {FLOOR_NAME[floor]} floor: beat its landmarks' Zone Guardians to open their dungeons.
            </Text>
          );
        return (
          <View key={floor} style={{ gap: 8 }}>
            <Text style={[styles.section, { color: SIGNATURE[floor].color }]}>{FLOOR_NAME[floor]} floor</Text>
            {list.map((x) => (
              <DungeonRow key={x.id} idle={idle} info={x} keys={d.keys} />
            ))}
          </View>
        );
      })}
    </>
  );
}

function DungeonRow({ idle, info, keys }: { idle: IdleLoop; info: DungeonInfo; keys: number }) {
  const state = idle.state;
  const open = dungeonUnlocked(state, info.id);
  const times = state.dungeon?.cleared[info.id] ?? 0;
  const art = landmarkArt(info.floor, info.zone);
  const relicZone = (IDLE_CONFIG.dungeon.relicZones as readonly number[]).indexOf(info.zone);
  const relic = relicZone >= 0 ? IDLE_CONFIG.relics.order.filter((id) => relicIsDungeon(id) && IDLE_CONFIG.relics.list[id].floor === info.floor)[relicZone] : null;
  const enter = () => {
    if (idle.dungeonAction((s) => startRun(s, info.id, Date.now()), "evolve")) setReplay(null);
  };
  return (
    <View style={[styles.card, styles.row, !open && styles.dim]}>
      <View style={styles.thumb}>{art ? <Image source={art} resizeMode="contain" style={styles.thumbImg} /> : <GameIcon name="dungeon" size={34} />}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.name}>{info.name}</Text>
        <Text style={styles.muted}>
          {!open
            ? "Beat this landmark's Zone Guardian to open it"
            : times > 0
              ? `Cleared ${times}×`
              : `First clear: +${IDLE_CONFIG.dungeon.firstClearStones} Dragonstones and a blessing${relic ? `, the ${IDLE_CONFIG.relics.list[relic].name}` : ""}`}
        </Text>
      </View>
      {open ? (
        <Pressable style={[styles.go, keys < 1 && styles.dim]} disabled={keys < 1} onPress={enter} accessibilityRole="button" accessibilityLabel={`Enter ${info.name}`}>
          <Text style={styles.goText}>Enter</Text>
          <Text style={styles.goSub}>1 key</Text>
        </Pressable>
      ) : (
        <GameIcon name="lock" size={22} />
      )}
    </View>
  );
}

// ---------- In a run ----------

function RunPanel({ idle, run, fighting, fightKey }: { idle: IdleLoop; run: DungeonRun; fighting: boolean; fightKey: { current: number } }) {
  const state = idle.state;
  const [leaving, setLeaving] = useState(false);
  const room = currentRoom(run);
  const reward = runReward(state);
  // While a fight replays, show the HP it started with, not how it ended.
  const replay = useReplay();
  const hp = fighting && replay?.startHp ? replay.startHp[0] / replay.me.hp : run.hp;

  const enter = () => {
    let out: RoomOutcome | null = null;
    const kind = Array.isArray(room) ? null : room;
    const ok = idle.dungeonAction((s) => {
      out = enterRoom(s);
      return out.state;
    }, kind === "treasure" ? "collect" : kind === "rest" || kind === "shrine" ? "relic" : null);
    const o = out as RoomOutcome | null;
    if (!ok || !o || !o.battle || !o.dragon || !o.monster || !kind) return;
    const foeLook = dungeonFoe(run, kind);
    const after = o.state.dungeon?.run;
    const outcome =
      o.battle.winner === 0
        ? kind === "boss"
          ? "Dungeon cleared!"
          : "Pick a skill below"
        : after && !after.result
          ? "Phoenix Ember! You rise again"
          : "The run ends here";
    fightKey.current = Date.now();
    setReplay({
      key: fightKey.current,
      me: o.dragon,
      foe: { ...o.monster, name: foeLook?.name ?? o.monster.name, form: ROOM_LOOK[kind].name },
      meSide: 0,
      result: o.battle,
      outcome,
      done: false,
      startHp: [run.hp * o.dragon.hp, o.monster.hp],
      foeImage: foeLook?.image
    });
  };

  return (
    <>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={[styles.big, { flex: 1 }]}>Room {run.room + 1} / {run.rooms.length}</Text>
          <Text style={styles.muted}>
            {formatNumber(Math.round(run.loot.ore))} Ore · {formatNumber(Math.round(run.loot.shards))} Shards
          </Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.max(0, Math.min(1, hp)) * 100}%`, backgroundColor: hp > 0.5 ? "#6fe39a" : hp > 0.25 ? "#ffd25e" : "#ff6b7d" }]} />
        </View>
        <Text style={styles.muted}>HP {Math.round(hp * 100)}%</Text>
        {Object.keys(run.skills).length ? (
          <View style={styles.chips}>
            {(Object.entries(run.skills) as [keyof typeof SKILLS, number][]).map(([id, lv]) => (
              <Text key={id} style={styles.chip}>
                {SKILLS[id].name}
                {lv > 1 ? ` ${lv}` : ""}
              </Text>
            ))}
          </View>
        ) : null}
      </View>

      {fighting ? (
        <View style={styles.card}>
          <Text style={styles.text}>Fighting… (tap Skip above to see the end)</Text>
        </View>
      ) : run.result ? (
        <View style={[styles.card, styles.claim]}>
          <Text style={[styles.big, { color: run.result === "won" ? "#7dffa8" : "#ff8f9c" }]}>{run.result === "won" ? "Dungeon cleared!" : "Your dragon fell"}</Text>
          {reward ? <RewardLines reward={reward} /> : null}
          <Pressable style={styles.claimBtn} onPress={() => idle.dungeonAction((s) => endRun(s), "collect") && setReplay(null)} accessibilityRole="button">
            <Text style={styles.claimText}>Collect</Text>
          </Pressable>
        </View>
      ) : run.offer ? (
        <>
          <Text style={styles.section}>Pick a skill (this run only)</Text>
          {run.offer.map((id) => (
            <Pressable key={id} style={styles.choice} onPress={() => idle.dungeonAction((s) => pickSkill(s, id), "relic")} accessibilityRole="button">
              <Text style={styles.name}>
                {SKILLS[id].name}
                {run.skills[id] ? ` → ${run.skills[id]! + 1}` : ""}
              </Text>
              <Text style={styles.muted}>{SKILLS[id].text}</Text>
            </Pressable>
          ))}
        </>
      ) : Array.isArray(room) ? (
        <>
          <Text style={styles.section}>Two doors. Which way?</Text>
          <View style={styles.row}>
            {room.map((kind, i) => (
              <Pressable key={i} style={[styles.choice, { flex: 1, alignItems: "center" }]} onPress={() => idle.dungeonAction((s) => chooseDoor(s, i as 0 | 1), "equip")} accessibilityRole="button">
                <GameIcon name={ROOM_LOOK[kind].icon} size={30} />
                <Text style={styles.name}>{ROOM_LOOK[kind].name}</Text>
                <Text style={[styles.muted, { textAlign: "center" }]}>{ROOM_LOOK[kind].text}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <View style={[styles.card, styles.row]}>
          <GameIcon name={ROOM_LOOK[room].icon} size={34} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{ROOM_LOOK[room].name}</Text>
            <Text style={styles.muted}>{ROOM_LOOK[room].text}</Text>
          </View>
          <Pressable style={styles.go} onPress={enter} accessibilityRole="button">
            <Text style={styles.goText}>{room === "fight" || room === "elite" || room === "boss" ? "Fight!" : room === "treasure" ? "Open" : room === "rest" ? "Rest" : "Pray"}</Text>
          </Pressable>
        </View>
      )}

      {!run.result && !fighting ? (
        <Pressable
          style={[styles.small, { alignSelf: "center" }, leaving && styles.warn]}
          onPress={() => {
            if (!leaving) return setLeaving(true);
            idle.dungeonAction((s) => endRun(s), "collect");
            setReplay(null);
          }}
          accessibilityRole="button"
        >
          <Text style={styles.smallText}>{leaving ? "Tap again to leave (you keep the loot so far)" : "Leave the dungeon"}</Text>
        </Pressable>
      ) : null}
    </>
  );
}

function RewardLines({ reward }: { reward: NonNullable<ReturnType<typeof runReward>> }) {
  const lines = [
    reward.gold > 0 ? `${formatNumber(reward.gold)} gold` : null,
    reward.ore > 0 ? `${formatNumber(reward.ore)} Ore` : null,
    reward.shards > 0 ? `${formatNumber(reward.shards)} Shards` : null,
    reward.essence > 0 ? `${reward.essence} spirit essence` : null,
    reward.jewels > 0 ? `${reward.jewels} ${reward.jewel}` : null,
    reward.stones > 0 ? `${reward.stones} Dragonstones (first clear)` : null,
    reward.relic ? `Relic: ${IDLE_CONFIG.relics.list[reward.relic].name}` : null,
    reward.firstClear ? `Landmark blessing: +${Math.round(IDLE_CONFIG.dungeon.blessingDamage * 100)}% damage and gold` : null
  ].filter(Boolean);
  return (
    <View style={{ gap: 2 }}>
      {lines.length ? lines.map((l) => <Text key={l} style={styles.text}>• {l}</Text>) : <Text style={styles.muted}>Nothing picked up.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 12, gap: 10, paddingBottom: 30 },
  card: { padding: 12, borderRadius: 14, backgroundColor: c.panel, borderWidth: 1, borderColor: c.border, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  big: { color: c.text, fontSize: 18, fontWeight: "900" },
  name: { color: c.text, fontSize: 15, fontWeight: "900" },
  text: { color: c.text, fontSize: 13 },
  muted: { color: "rgba(255,255,255,0.65)", fontSize: 12 },
  faint: { color: "rgba(255,255,255,0.45)", fontSize: 12, paddingHorizontal: 2 },
  label: { color: "rgba(255,255,255,0.6)", fontSize: 12, fontWeight: "800" },
  section: { color: c.text, fontSize: 15, fontWeight: "900", marginTop: 4 },
  small: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: c.border, flexShrink: 1 },
  smallText: { color: c.text, fontSize: 12, fontWeight: "800" },
  dim: { opacity: 0.45 },
  warn: { borderColor: "#ff8f9c" },
  thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: "rgba(0,0,0,0.3)", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  thumbImg: { width: 56, height: 56 },
  go: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: "#d9473f", alignItems: "center", minWidth: 74 },
  goText: { color: "#fff", fontSize: 15, fontWeight: "900" },
  goSub: { color: "rgba(255,255,255,0.85)", fontSize: 10, fontWeight: "800" },
  track: { height: 10, borderRadius: 5, backgroundColor: "rgba(0,0,0,0.4)", overflow: "hidden" },
  fill: { height: 10, borderRadius: 5 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { color: "#ffd25e", fontSize: 11, fontWeight: "800", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: "rgba(255,210,94,0.12)" },
  choice: { padding: 12, borderRadius: 14, backgroundColor: c.panel, borderWidth: 1, borderColor: c.gold, gap: 4 },
  claim: { borderColor: c.gold, backgroundColor: "rgba(255,210,94,0.08)" },
  claimBtn: { alignSelf: "flex-start", paddingHorizontal: 18, paddingVertical: 8, borderRadius: 10, backgroundColor: c.gold },
  claimText: { color: "#1a1030", fontWeight: "900" }
});
