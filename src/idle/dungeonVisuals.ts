// Art for the landmark dungeons: the backdrop (the floor's sky), each dungeon's
// landmark, and who the dragon meets in a room (the floor's own enemies, its
// stage bosses for elites, the zone's guardian for the boss).

import type { ImageSourcePropType } from "react-native";
import { sceneImages } from "../constants/assets";
import { laneGroundArt, laneSceneryArt } from "../constants/laneArt";
import { IDLE_CONFIG, type VaultFloor } from "./idleConfig";
import { dungeonInfo, type DungeonRun, type RoomKind } from "./idleDungeon";
import type { IconName } from "./ui/GameIcon";
import { enemyFor, type IdleEnemyLook } from "./idleVisuals";
import { zoneStages } from "./idleZones";

export function dungeonBackdrop(floor: VaultFloor): ImageSourcePropType {
  return laneSceneryArt[floor]?.sky ?? laneGroundArt[floor]?.horizon ?? sceneImages.boss;
}

export function landmarkArt(floor: VaultFloor, zone: number): ImageSourcePropType | null {
  const list = laneSceneryArt[floor]?.landmarks;
  return list && list.length ? list[zone % list.length] ?? null : null;
}

/** The monster in a fight room: the floor's grown-up enemies (never the Floor 1 critters). */
export function dungeonFoe(run: DungeonRun, kind: RoomKind): IdleEnemyLook | null {
  const info = dungeonInfo(run.id);
  if (!info) return null;
  const tier = Math.max(1, IDLE_CONFIG.floors.indexOf(info.floor));
  const { first, guardian } = zoneStages(info.zone, tier);
  if (kind === "boss") return enemyFor(info.floor, guardian, 99, tier, true);
  const stage = Math.min(guardian - 1, first + run.room);
  if (kind === "elite") return enemyFor(info.floor, stage, 99, tier, true);
  return enemyFor(info.floor, stage, (run.seed + run.room * 3) % 10, tier, false);
}

export const ROOM_LOOK: Record<RoomKind, { name: string; icon: IconName; text: string }> = {
  fight: { name: "Monster", icon: "claws", text: "A fight. Win it to pick a skill." },
  elite: { name: "Elite", icon: "skull", text: "A tougher fight, more loot, then a skill." },
  treasure: { name: "Treasure", icon: "coin", text: "Ore, Shards and gold. No fight." },
  shrine: { name: "Shrine", icon: "evolve", text: "Pick a skill, no fight." },
  rest: { name: "Campfire", icon: "heart", text: `Rest and heal ${Math.round(IDLE_CONFIG.dungeon.rest * 100)}% HP.` },
  boss: { name: "Guardian", icon: "skull", text: "The landmark's guardian. Beat it to clear the dungeon." }
};
