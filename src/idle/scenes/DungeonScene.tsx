// The Dungeons scene: the Arena's fight stage, dressed as the landmark's
// dungeon. Fights replay here (the Dungeons tab starts them); between fights
// the dragon faces what's in the room: a monster, or the landmark itself.

import { sceneImages } from "../../constants/assets";
import { currentRoom, dungeonInfo, dungeonNow, runDragon, runMonster } from "../idleDungeon";
import { dungeonBackdrop, dungeonFoe, landmarkArt, ROOM_LOOK } from "../dungeonVisuals";
import { snapshotOf } from "../idlePvp";
import type { IdleLoop } from "../useIdleLoop";
import ArenaScene, { type FightSceneLook } from "./ArenaScene";

export default function DungeonScene({ idle, width, height, onBattle }: { idle: IdleLoop; width: number; height: number; onBattle: () => void }) {
  const state = idle.state;
  const d = dungeonNow(state, Date.now());
  const run = d.run;
  const info = run ? dungeonInfo(run.id) : null;
  let look: FightSceneLook;
  if (!run || !info) {
    look = { title: "Landmark Dungeons", subtitle: `${d.keys} key${d.keys === 1 ? "" : "s"}`, background: sceneImages.boss, shade: 0.45, hint: "Pick a dungeon below" };
  } else {
    const room = currentRoom(run);
    const kind = Array.isArray(room) ? null : room;
    const fight = kind === "fight" || kind === "elite" || kind === "boss";
    const foeLook = kind && fight ? dungeonFoe(run, kind) : null;
    const foe = kind && fight ? runMonster(state, run, kind) : snapshotOf(state);
    const art = landmarkArt(info.floor, info.zone);
    look = {
      title: info.name,
      subtitle: run.result ? (run.result === "won" ? "Cleared!" : "Defeated") : `Room ${run.room + 1} / ${run.rooms.length}`,
      background: dungeonBackdrop(info.floor),
      shade: 0.3,
      me: runDragon(state, run),
      foe: foe && foeLook ? { ...foe, name: foeLook.name, form: ROOM_LOOK[kind!].name } : foe,
      foeImage: foeLook?.image ?? art ?? undefined,
      hint: run.result ? "" : run.offer ? "Pick a skill below" : kind ? ROOM_LOOK[kind].text : "Pick a door below"
    };
  }
  return <ArenaScene idle={idle} width={width} height={height} onBattle={onBattle} look={look} />;
}
