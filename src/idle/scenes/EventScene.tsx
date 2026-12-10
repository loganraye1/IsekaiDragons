// The seasonal event's scene: the Arena's fight scene in the event's colors,
// with the next stage's enemy waiting on the right.

import { sceneImages } from "../../constants/assets";
import { currentEvent, stageEnemy, type ThemeId } from "../idleEvents";
import type { IdleLoop } from "../useIdleLoop";
import { eventFighter } from "../ui/EventTab";
import ArenaScene from "./ArenaScene";

const BACKGROUND: Record<ThemeId, keyof typeof sceneImages> = {
  frostfall: "chapter4Water",
  ember: "camp",
  bloom: "chapter5Earth",
  starfall: "chapter2Light"
};

export default function EventScene({ idle, width, height, onBattle }: { idle: IdleLoop; width: number; height: number; onBattle: () => void }) {
  const cur = currentEvent(Date.now());
  const ev = idle.state.event && idle.state.event.id === cur.id ? idle.state.event : null;
  const foe = ev ? stageEnemy(ev, cur.theme, ev.stage) : null;
  return (
    <ArenaScene
      idle={idle}
      width={width}
      height={height}
      onBattle={onBattle}
      look={{
        title: cur.theme.name,
        subtitle: ev ? `Stage ${ev.stage} · best ${ev.best}` : "Seasonal event",
        background: sceneImages[BACKGROUND[cur.theme.id]],
        shade: 0.45,
        me: eventFighter(idle.state),
        foe,
        hint: foe ? `Next: ${foe.name}` : undefined
      }}
    />
  );
}
