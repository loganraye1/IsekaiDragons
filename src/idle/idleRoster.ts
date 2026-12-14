// Who fights where: the enemy roster of each Vault floor, which enemy stands
// in each stage slot, and the first-meeting intros. Pure (keys and words, no
// images): idleVisuals maps the keys onto art.

import { encounters } from "../content";
import { IDLE_CONFIG, type EliteTrait, type VaultFloor } from "./idleConfig";
import { isGuardianStage, zoneOf } from "./idleZones";
import type { IdleState } from "./idleState";

// Every monster key that has art (src/constants/assets.ts enemyImages).
export const MONSTER_KEYS = [
  "gleam-moth", "dawn-sentinel", "aurora-warden", "sunmane-lion",
  "tidecaller-serpent", "deepmaw-angler", "coral-golem",
  "crag-tortoise", "quartz-stag", "granite-brute",
  "cinder-hound", "ashwing-phoenix", "magma-colossus",
  "void-wretch", "gloom-hound", "wraith-knight", "shadow-demon-lord",
  "shade-wisp", "creeping-shade", "hollow-shade",
  "bouncy-slime", "briar-boar", "rift-chimera", "ruin-knight", "sky-manta", "willow-wisp",
  "shellsnap-crab", "bubble-jelly", "thornback-beetle", "mudhide-mole", "spore-puffer",
  "ember-imp", "basalt-salamander", "lava-toad",
  "meadowhorn-ram", "lantern-owl", "gilded-beetle-knight", "sunflare-gryphon", "halo-colossus", "seraph-warden",
  "shellback-king", "tideglass-queen", "coral-hydra", "storm-eel", "abyss-kraken", "drowned-titan",
  "mossback-troll", "thornmaw", "ironhide-rhino", "crystal-basilisk", "rootwyrm", "mountain-heart",
  "cinder-ogre", "ash-wyvern", "salamander-queen", "obsidian-minotaur", "flame-djinn", "ember-tyrant",
  "bone-gargoyle", "shadow-weaver", "wraith-lich", "nightmare-mare", "void-behemoth", "hollow-king"
] as const;
export type MonsterKey = (typeof MONSTER_KEYS)[number];
const isMonster = (id: string): id is MonsterKey => (MONSTER_KEYS as readonly string[]).includes(id);

// Enemies that shoot from range as they walk in (flyers and casters); the rest bite once they reach the dragon.
export const RANGED_ENEMIES: ReadonlySet<string> = new Set<MonsterKey>([
  "gleam-moth", "aurora-warden", "tidecaller-serpent", "ashwing-phoenix", "shade-wisp", "hollow-shade", "sky-manta", "willow-wisp",
  "bubble-jelly", "spore-puffer", "ember-imp"
]);

// Zone Guardians: one huge enemy closes each zone, its own for each of the floor's 6
// landmarks, growing more epic toward the 6th (the one beaten to Evolve).
export const FLOOR_GUARDIANS: Record<VaultFloor, MonsterKey[]> = {
  light: ["meadowhorn-ram", "lantern-owl", "gilded-beetle-knight", "sunflare-gryphon", "halo-colossus", "seraph-warden"],
  water: ["shellback-king", "tideglass-queen", "coral-hydra", "storm-eel", "abyss-kraken", "drowned-titan"],
  earth: ["mossback-troll", "thornmaw", "ironhide-rhino", "crystal-basilisk", "rootwyrm", "mountain-heart"],
  fire: ["cinder-ogre", "ash-wyvern", "salamander-queen", "obsidian-minotaur", "flame-djinn", "ember-tyrant"],
  dark: ["bone-gargoyle", "shadow-weaver", "wraith-lich", "nightmare-mare", "void-behemoth", "hollow-king"]
};

/** A guardian's title: "Guardian Lantern Owl", but "The Hollow King" stands alone. */
export const guardianTitle = (name: string) => (name.startsWith("The ") ? name : `Guardian ${name}`);

// Display names for art that has no encounter entry.
const EXTRA_NAMES: Partial<Record<MonsterKey, string>> = {
  "aurora-warden": "Aurora Warden",
  "bouncy-slime": "Bouncy Slime",
  "briar-boar": "Briar Boar",
  "rift-chimera": "Rift Chimera",
  "ruin-knight": "Ruin Knight",
  "sky-manta": "Sky Manta",
  "willow-wisp": "Willow Wisp",
  "shellsnap-crab": "Shellsnap Crab",
  "bubble-jelly": "Bubble Jelly",
  "thornback-beetle": "Thornback Beetle",
  "mudhide-mole": "Mudhide Mole",
  "spore-puffer": "Spore Puffer",
  "ember-imp": "Ember Imp",
  "basalt-salamander": "Basalt Salamander",
  "lava-toad": "Lava Toad",
  "meadowhorn-ram": "Meadowhorn Ram",
  "lantern-owl": "Lantern Owl",
  "gilded-beetle-knight": "Gilded Beetle Knight",
  "sunflare-gryphon": "Sunflare Gryphon",
  "halo-colossus": "Halo Colossus",
  "seraph-warden": "The Seraph Warden",
  "shellback-king": "Shellback King",
  "tideglass-queen": "Tideglass Queen",
  "coral-hydra": "Coral Hydra",
  "storm-eel": "Storm Eel",
  "abyss-kraken": "Abyss Kraken",
  "drowned-titan": "The Drowned Titan",
  "mossback-troll": "Mossback Troll",
  "thornmaw": "Thornmaw",
  "ironhide-rhino": "Ironhide Rhino",
  "crystal-basilisk": "Crystal Basilisk",
  "rootwyrm": "Rootwyrm",
  "mountain-heart": "The Mountain Heart",
  "cinder-ogre": "Cinder Ogre",
  "ash-wyvern": "Ash Wyvern",
  "salamander-queen": "Salamander Queen",
  "obsidian-minotaur": "Obsidian Minotaur",
  "flame-djinn": "Flame Djinn",
  "ember-tyrant": "The Ember Tyrant",
  "bone-gargoyle": "Bone Gargoyle",
  "shadow-weaver": "Shadow Weaver",
  "wraith-lich": "Wraith Lich",
  "nightmare-mare": "Nightmare Mare",
  "void-behemoth": "Void Behemoth",
  "hollow-king": "The Hollow King"
};

// The new art joins the regular mixes too (each zone shows a different slice).
const EXTRA_POOL: Record<VaultFloor, MonsterKey[]> = {
  light: ["willow-wisp", "bouncy-slime"],
  water: ["sky-manta", "bouncy-slime", "shellsnap-crab", "bubble-jelly"],
  earth: ["briar-boar", "thornback-beetle", "mudhide-mole", "spore-puffer"],
  fire: ["rift-chimera", "ember-imp", "basalt-salamander", "lava-toad"],
  dark: ["ruin-knight"]
};

// The enemy that closes each stage (its last kill) on a floor.
export const FLOOR_STAGE_END_ENEMY: Record<VaultFloor, MonsterKey> = {
  light: "aurora-warden",
  water: "coral-golem",
  earth: "granite-brute",
  fire: "magma-colossus",
  dark: "shadow-demon-lord"
};

// Regular enemy pool per floor, from the existing encounter definitions.
export const FLOOR_POOL: Record<VaultFloor, MonsterKey[]> = (() => {
  const pools = {} as Record<VaultFloor, MonsterKey[]>;
  for (const floor of IDLE_CONFIG.floors) {
    const ids = encounters
      .filter((e) => e.element === floor && isMonster(e.id) && e.id !== FLOOR_STAGE_END_ENEMY[floor])
      .map((e) => e.id as MonsterKey);
    pools[floor] = [...(ids.length > 0 ? ids : [FLOOR_STAGE_END_ENEMY[floor]]), ...EXTRA_POOL[floor].filter((k) => !ids.includes(k))];
  }
  return pools;
})();

// Floor 1 of every life (the Hatchling run) is the shallow end of the Vault:
// small, cute critters instead of the fierce painted monsters.
export const CUTE_NAMES: Record<VaultFloor, { critter: string; boss: string }> = {
  light: { critter: "Glow Slime", boss: "Big Glow Slime" },
  water: { critter: "Drip Slime", boss: "Big Drip Slime" },
  earth: { critter: "Moss Slime", boss: "Big Moss Slime" },
  fire: { critter: "Ember Slime", boss: "Big Ember Slime" },
  dark: { critter: "Gloom Slime", boss: "Big Gloom Slime" }
};
export const cuteKey = (floor: VaultFloor, boss: boolean) => `cute-${floor}-${boss ? "boss" : "critter"}`;
// Two more Hatchling critters per floor, beside the slime: they join from
// CUTE_MIX_STAGE, so a new player's first stages are slimes only (one intro).
export const CUTE_EXTRA: Record<VaultFloor, Array<{ key: string; name: string; line: string }>> = {
  light: [
    { key: "cute-light-glimmer-bunny", name: "Glimmer Bunny", line: "Its ears sparkle when it's about to pounce. Which is always." },
    { key: "cute-light-sunpuff-chick", name: "Sunpuff Chick", line: "Carries a tiny sun on its head and is very proud of it." }
  ],
  water: [
    { key: "cute-water-bubble-tadpole", name: "Bubble Tadpole", line: "Lives in a bubble. Fights from inside the bubble. Brave, in a bubble." },
    { key: "cute-water-puddle-crab", name: "Puddle Crab", line: "Small claws, big eyes, zero fear." }
  ],
  earth: [
    { key: "cute-earth-acorn-sprout", name: "Acorn Sprout", line: "Plans to be a mighty oak. Starting with you." },
    { key: "cute-earth-pebble-bug", name: "Pebble Bug", line: "Rolls into a ball when scared. Rolls at you when not." }
  ],
  fire: [
    { key: "cute-fire-ember-bat", name: "Ember Bat", line: "Flits about trailing sparks, squeaking warm little threats." },
    { key: "cute-fire-coal-mouse", name: "Coal Mouse", line: "Its tail is the only warm thing about its welcome." }
  ],
  dark: [
    { key: "cute-dark-shadow-kit", name: "Shadow Kit", line: "A kitten made of the dark under the bed. It wants to play." },
    { key: "cute-dark-gloom-cap", name: "Gloom Cap", line: "A sleepy mushroom from the deep. Glows when grumpy." }
  ]
};
export const CUTE_MIX_STAGE = 4;
/** A floor's Hatchling critters: the slime first, then the extras. */
export function cuteCritters(floor: VaultFloor): Array<{ key: string; name: string }> {
  return [{ key: cuteKey(floor, false), name: CUTE_NAMES[floor].critter }, ...CUTE_EXTRA[floor]];
}

// Deeper lives: the same kinds come back changed, following the story: touched
// by the Rift while the Heralds hunt you (depths 1-2), hollowed out from the
// Void Nest to the Nightmare Wyrm (3-7), and grown old and golden after the
// Wyrm's Choice (8 on). A name prefix and a colour wash over the art.
export type VariantId = "rift" | "hollow" | "elder";
// (alt: the prefix used when the name already has the word: no "Hollow Hollow Shade".)
export const VARIANTS: Record<VariantId, { prefix: string; alt: string; tint: string; wash: number; fromDepth: number }> = {
  rift: { prefix: "Rift-touched", alt: "Voidmarked", tint: "#9b5cff", wash: 0.3, fromDepth: 1 },
  hollow: { prefix: "Hollow", alt: "Emptied", tint: "#2a1640", wash: 0.42, fromDepth: 3 },
  elder: { prefix: "Elder", alt: "Ageless", tint: "#ffc54a", wash: 0.3, fromDepth: 8 }
};

/** The variant enemies take at this depth (null in the first life). */
export function variantAt(depth = 0): VariantId | null {
  if (depth >= VARIANTS.elder.fromDepth) return "elder";
  if (depth >= VARIANTS.hollow.fromDepth) return "hollow";
  if (depth >= VARIANTS.rift.fromDepth) return "rift";
  return null;
}

/** An enemy, without its art: what stands in one slot of a stage. */
export type RosterEnemy = { key: string; name: string; stageEnd: boolean; cute: boolean; guardian?: boolean; variant?: VariantId };

export function monsterName(key: string) {
  return encounters.find((e) => e.id === key)?.name ?? EXTRA_NAMES[key as MonsterKey] ?? key;
}

function monster(key: MonsterKey, stageEnd: boolean): RosterEnemy {
  return { key, name: monsterName(key), stageEnd, cute: false };
}

/** True on the floors that use the cute critters (Floor 1, the Hatchling run, of every life). */
export function cuteFloor(tier: number) {
  return tier === 0;
}

/** Every enemy of a floor, for the codex: Floor 1's critters and boss, or the monsters and stage-end boss. */
export function floorRosterKeys(floor: VaultFloor, cute: boolean): RosterEnemy[] {
  if (cute) {
    const n = CUTE_NAMES[floor];
    return [
      ...cuteCritters(floor).map((c) => ({ key: c.key, name: c.name, stageEnd: false, cute: true })),
      { key: cuteKey(floor, true), name: n.boss, stageEnd: true, cute: true }
    ];
  }
  return [...FLOOR_POOL[floor].map((k) => monster(k, false)), monster(FLOOR_STAGE_END_ENEMY[floor], true)];
}

/** The enemy for a given stage/kill slot, as it looks at this depth (later lives: a variant). Deterministic. */
export function rosterEnemyFor(floor: VaultFloor, stage: number, killsInStage: number, tier = 1, isStageEnd?: boolean, depth = 0): RosterEnemy {
  const e = baseEnemyFor(floor, stage, killsInStage, tier, isStageEnd);
  const v = e.cute ? null : variantAt(depth);
  if (!v) return e;
  // The title stays first: "Guardian Hollow Lantern Owl", "The Elder Hollow King".
  const lead = e.name.startsWith("Guardian ") ? "Guardian " : e.name.startsWith("The ") ? "The " : "";
  const plain = e.name.slice(lead.length);
  const word = VARIANTS[v].prefix.split("-")[0];
  const prefix = plain.toLowerCase().includes(word.toLowerCase()) ? VARIANTS[v].alt : VARIANTS[v].prefix;
  return { ...e, variant: v, name: `${lead}${prefix} ${plain}` };
}

function baseEnemyFor(floor: VaultFloor, stage: number, killsInStage: number, tier: number, isStageEnd?: boolean): RosterEnemy {
  // Stages can be longer than killsPerStage (Swarm elites): callers that know pass isStageEnd.
  const stageEnd = isStageEnd ?? killsInStage === IDLE_CONFIG.enemy.killsPerStage - 1;
  const zone = zoneOf(stage, tier);
  const guardian = stageEnd && isGuardianStage(stage, tier);
  if (cuteFloor(tier)) {
    if (!stageEnd && stage >= CUTE_MIX_STAGE) {
      const list = cuteCritters(floor);
      const c = list[(stage * 7 + killsInStage) % list.length];
      return { key: c.key, name: c.name, stageEnd, cute: true };
    }
    const n = CUTE_NAMES[floor];
    const name = stageEnd ? n.boss : n.critter;
    return { key: cuteKey(floor, stageEnd), name: guardian ? `Guardian ${name}` : name, stageEnd, cute: true, guardian };
  }
  if (guardian) {
    const list = FLOOR_GUARDIANS[floor];
    const g = monster(list[zone % list.length], true);
    return { ...g, name: guardianTitle(g.name), guardian: true };
  }
  if (stageEnd) return monster(FLOOR_STAGE_END_ENEMY[floor], true);
  // Each zone fights a slice of the floor's pool: three kinds, shifted by zone.
  const pool = FLOOR_POOL[floor];
  const kinds = Math.min(3, pool.length);
  const k = (stage * 7 + killsInStage) % kinds;
  return monster(pool[(zone + k) % pool.length], false);
}

// ---------- First meetings ----------
// The first time the dragon faces a kind of enemy, a short intro plays. Each
// id is met once: "granite-brute" (the enemy), "guardian:granite-brute" (it
// as a Zone Guardian), "elite:armored" (an elite trait).

export type IntroKind = "enemy" | "boss" | "guardian" | "elite";
export type IntroInfo = { id: string; kind: IntroKind; enemy: RosterEnemy; trait?: EliteTrait };

export const introId = {
  enemy: (key: string) => key,
  guardian: (key: string) => `guardian:${key}`,
  elite: (trait: EliteTrait) => `elite:${trait}`
};

/** What a met enemy's intro is (for the codex replay): enemy or boss by its role. */
export function introOf(enemy: RosterEnemy): IntroInfo {
  if (enemy.guardian) return { id: introId.guardian(enemy.key), kind: "guardian", enemy };
  return { id: introId.enemy(enemy.key), kind: enemy.stageEnd ? "boss" : "enemy", enemy };
}

/** Intros already played. */
export function enemiesMet(state: Pick<IdleState, "stats">): string[] {
  return state.stats.enemiesMet ?? [];
}

/**
 * The intro due for the wave now in front of the dragon, or null: a Zone
 * Guardian first, then an elite trait new to the player, then the front
 * enemy itself (a stage boss gets the bigger card).
 */
export function dueIntro(state: IdleState, front: RosterEnemy, trait: EliteTrait | null): IntroInfo | null {
  if (state.phase !== "fight") return null;
  const met = enemiesMet(state);
  if (front.guardian) {
    const id = introId.guardian(front.key);
    return met.includes(id) ? null : { id, kind: "guardian", enemy: front };
  }
  if (trait && !met.includes(introId.elite(trait))) return { id: introId.elite(trait), kind: "elite", enemy: front, trait };
  const id = introId.enemy(front.key);
  return met.includes(id) ? null : { id, kind: front.stageEnd ? "boss" : "enemy", enemy: front };
}

/** Mark an intro as played. */
export function meetEnemy(state: IdleState, id: string): IdleState {
  const met = enemiesMet(state);
  if (met.includes(id)) return state;
  return { ...state, stats: { ...state.stats, enemiesMet: [...met, id] } };
}

/**
 * A save from before intros: everything it has already fought counts as met
 * (every enemy of the floors it has seen, its beaten guardians and elite
 * traits), so only enemies new to it get an intro.
 */
export function seedEnemiesMet(stats: IdleState["stats"]): string[] {
  const met = new Set<string>();
  for (const f of stats.floorsSeen ?? []) {
    const cute = f.startsWith("cute-");
    const floor = (cute ? f.slice(5) : f) as VaultFloor;
    if (!IDLE_CONFIG.floors.includes(floor)) continue;
    for (const e of floorRosterKeys(floor, cute)) met.add(introId.enemy(e.key));
  }
  for (const z of stats.guardiansBeaten ?? []) {
    const [floor, zone] = z.split(":");
    const list = FLOOR_GUARDIANS[floor as VaultFloor];
    if (list) met.add(introId.guardian(list[Number(zone) % list.length]));
  }
  for (const t of stats.elitesSeen ?? []) met.add(introId.elite(t));
  return [...met];
}

// ---------- Intro words ----------

const LINES: Record<string, string> = {
  "gleam-moth": "Drawn to your fire like a moth to a lantern. Exactly like that.",
  "dawn-sentinel": "A stone guard that woke at first light and never slept again.",
  "aurora-warden": "Keeper of the Light floor. Its halo burns anything that kneels.",
  "sunmane-lion": "Its mane is a crown of noon. Its roar is the heat.",
  "tidecaller-serpent": "It sings, and the tide comes in. Then it bites.",
  "deepmaw-angler": "Follow the little light. Don't follow the little light.",
  "coral-golem": "A reef that learned to walk, and to hold a grudge.",
  "crag-tortoise": "Older than the Vault, slower than everything, hits like a landslide.",
  "quartz-stag": "Crystal antlers that ring like bells when it charges.",
  "granite-brute": "A boulder with fists and no patience.",
  "cinder-hound": "Runs in packs. Leaves footprints that keep burning.",
  "ashwing-phoenix": "Burn it down and it comes back angrier.",
  "magma-colossus": "A walking volcano. The floor melts where it stands.",
  "void-wretch": "Something the dark spat out. It's still hungry.",
  "gloom-hound": "You hear it before you see it. Then you don't see it.",
  "wraith-knight": "Swore to guard the Vault, and never stopped. Not even after dying.",
  "shadow-demon-lord": "Lord of the Dark floor. Every shadow down here kneels to it.",
  "shade-wisp": "A flicker at the edge of the lantern light.",
  "creeping-shade": "It only moves when you look away.",
  "hollow-shade": "The empty outline of someone who came down here before you.",
  "bouncy-slime": "Boing. Boing. Boing. It never, ever stops.",
  "briar-boar": "All thorns, all tusks, all charge.",
  "rift-chimera": "Three beasts stitched together by a tear in the world.",
  "ruin-knight": "The armor still remembers how to fight. Nobody's inside.",
  "sky-manta": "Glides over the water like a storm cloud with a tail.",
  "willow-wisp": "A friendly light that leads travelers somewhere unfriendly.",
  "shellsnap-crab": "One claw for show. The other one is for you.",
  "bubble-jelly": "Every bubble it spits has a little sting inside.",
  "thornback-beetle": "Carries a whole hillside on its back and never complains.",
  "mudhide-mole": "Comes up where you are standing. Every time.",
  "spore-puffer": "Do not breathe in. Do not breathe in. Do not breathe in.",
  "ember-imp": "Laughs every time it throws. It throws a lot.",
  "basalt-salamander": "Cooled on the outside. Very much not on the inside.",
  "lava-toad": "Its croak sounds like a kettle about to boil over.",
  "meadowhorn-ram": "Flowers in its horns. Murder in its eyes.",
  "lantern-owl": "Its lantern has never once lit a way out.",
  "gilded-beetle-knight": "Polishes its shell every morning. Polishes its lance twice.",
  "sunflare-gryphon": "Dives out of the sun, so you never see it coming.",
  "halo-colossus": "Its halo hums a hymn. The hymn is about you losing.",
  "seraph-warden": "The last light at the top of the floor. It has never let anything pass.",
  "shellback-king": "Rules the shallows from a castle it carries on its back.",
  "tideglass-queen": "Wears her crown on the outside and her treasure on the inside.",
  "coral-hydra": "Three heads, three opinions, one appetite.",
  "storm-eel": "The water goes quiet. Then it crackles.",
  "abyss-kraken": "Every tentacle has its own idea of where you should be.",
  "drowned-titan": "Sank with its city long ago, and has been waiting at the bottom ever since.",
  "mossback-troll": "Slept so long a forest grew on it. It woke up grumpy.",
  "thornmaw": "A flower with teeth. Do not stop to smell it.",
  "ironhide-rhino": "It does not turn. Things in its way turn into rubble.",
  "crystal-basilisk": "Do not look it in the eye. Seriously, do not.",
  "rootwyrm": "Half serpent, half forest, all underfoot.",
  "mountain-heart": "The mountain itself, standing up. Its heart still glows green.",
  "cinder-ogre": "Smokes when it thinks. It is always smoking.",
  "ash-wyvern": "Leaves a trail of embers across the sky, and a trail of ash below.",
  "salamander-queen": "Every salamander on this floor answers to her.",
  "obsidian-minotaur": "Lost in the lava maze for a thousand years. It likes it there.",
  "flame-djinn": "Grants wishes. Mostly wishes that you had stayed home.",
  "ember-tyrant": "A volcano that learned to walk, and to hate.",
  "bone-gargoyle": "Perches over the stairs and counts who comes down.",
  "shadow-weaver": "Spins webs from the dark between the lanterns.",
  "wraith-lich": "Died once. Did not care for it. Came back.",
  "nightmare-mare": "Gallops through dreams. Tonight it galloped out.",
  "void-behemoth": "A piece of the Rift, wearing a body.",
  "hollow-king": "King of nothing, crown of nothing, and still it rules the dark."
};

const CUTE_LINES: Record<VaultFloor, { critter: string; boss: string }> = {
  light: { critter: "A giggling blob of light. They come in bunches.", boss: "Ate all the other slimes' sunshine. Now it's huge." },
  water: { critter: "Plip. Plop. A puddle with opinions.", boss: "The biggest puddle in the shallows wants its pond back." },
  earth: { critter: "Soft, green and very sure it's a boulder.", boss: "A whole hillside of moss, and it's rolling your way." },
  fire: { critter: "Warm to the touch. Very warm. Ow.", boss: "A bonfire that learned to bounce." },
  dark: { critter: "Hides in your shadow. Squeaks when stepped on.", boss: "The shadows of a hundred slimes, all in one." }
};

/** One line about an enemy, for its intro. */
export function introLine(enemy: RosterEnemy): string {
  if (enemy.cute) {
    const floor = enemy.key.split("-")[1] as VaultFloor;
    const extra = CUTE_EXTRA[floor]?.find((c) => c.key === enemy.key);
    if (extra) return extra.line;
    const l = CUTE_LINES[floor];
    return l ? (enemy.stageEnd ? l.boss : l.critter) : "";
  }
  return LINES[enemy.key] ?? "";
}
