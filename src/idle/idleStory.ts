// Story chapters: short dialogue scenes that play once at big milestones
// (hatching, the first Zone Guardian, each evolution, Ancient, Rebirths and
// depth), told by Kindle and the people of the Vault. Pure rules and the
// script; the scene player is ui/StoryScene, the Journal ui/JournalList.
// Canon: docs/story/story-spine.md.
//
// The destiny (Hero or Demon Lord) is chosen at the end of "Two Offers", the
// first time the dragon is Ancient. It gives a bonus, a title and an aura,
// shapes the later chapters, and can be switched at the start of each life.

import { IDLE_CONFIG, MAX_TIER, type DestinyId, type IdleElement, type RelicStat, type TemperamentId, type VaultFloor } from "./idleConfig";
import { grantTitle } from "./idlePvp";
import type { IdleState } from "./idleState";

export type ChapterId = "shell" | "gate" | "drake" | "remember" | "rises" | "offers" | "memory" | "heralds" | "voidnest" | "nightmare" | "choice" | "epilogue";
export type StoryState = { seen: ChapterId[]; destiny: DestinyId | null };
export type Speaker = "narrator" | "kindle" | "grizzle" | "maren" | "seraphine" | "vesper" | "herald" | "echo" | "nightmare";
export type Mood = "happy" | "excited" | "surprised" | "thinking" | "wink" | "calm";
export type Line = { who: Speaker; text: string; mood?: Mood };

export const SPEAKER_NAME: Record<Speaker, string> = {
  narrator: "",
  kindle: "Kindle",
  grizzle: "Grizzle",
  maren: "Ser Maren",
  seraphine: "Seraphine",
  vesper: "Vesper",
  herald: "Rift Herald",
  echo: "The Elder Wyrm's echo",
  nightmare: "Nightmare Wyrm"
};

const D = () => IDLE_CONFIG.story.destinies;
const everAncient = (s: IdleState) => s.tier >= MAX_TIER || s.depth > 0;

// List order = story order; `when` is "this has happened at some point".
export const CHAPTERS: Array<{ id: ChapterId; title: string; floor: VaultFloor; goal: string; when: (s: IdleState) => boolean }> = [
  { id: "shell", title: "The Cracked Shell", floor: "light", goal: "Hatch your egg", when: (s) => s.phase === "fight" },
  { id: "gate", title: "The Warden's Gate", floor: "light", goal: "Beat a Zone Guardian", when: (s) => (s.stats.guardiansBeaten?.length ?? 0) > 0 },
  { id: "drake", title: "The Drake Wakes", floor: "water", goal: "Evolve into a Drake", when: (s) => s.tier >= 1 || s.depth > 0 },
  { id: "remember", title: "Things That Remember", floor: "earth", goal: "Become a Young Dragon", when: (s) => s.tier >= 2 || s.depth > 0 },
  { id: "rises", title: "The Dragon Rises", floor: "fire", goal: "Become a Dragon", when: (s) => s.tier >= 3 || s.depth > 0 },
  { id: "offers", title: "Two Offers", floor: "dark", goal: "Become Ancient", when: everAncient },
  { id: "memory", title: "The Memory Cycle", floor: "light", goal: "Rebirth for the first time", when: (s) => s.depth > 0 || s.stats.rebirths > 0 },
  { id: "heralds", title: "The Herald's Net", floor: "water", goal: "Reach depth 2", when: (s) => s.depth >= 2 },
  { id: "voidnest", title: "The Void Nest", floor: "dark", goal: "Reach depth 3", when: (s) => s.depth >= 3 },
  { id: "nightmare", title: "The Nightmare Wyrm", floor: "dark", goal: "Reach depth 5", when: (s) => s.depth >= 5 },
  { id: "choice", title: "The Wyrm's Choice", floor: "dark", goal: "Reach depth 8", when: (s) => s.depth >= 8 },
  { id: "epilogue", title: "The Shell She Made", floor: "light", goal: "Reach depth 12", when: (s) => s.depth >= 12 }
];

export function storyOf(state: Pick<IdleState, "story">): StoryState {
  return state.story ?? { seen: [], destiny: null };
}

export function chapterUnlocked(state: IdleState, id: ChapterId) {
  return storyOf(state).seen.includes(id);
}

/** The chapter to play now: the first reached and not yet seen (in the fight only). */
export function dueChapter(state: IdleState) {
  if (state.phase !== "fight") return null;
  const seen = storyOf(state).seen;
  return CHAPTERS.find((c) => !seen.includes(c.id) && c.when(state)) ?? null;
}

/** A chapter has been played (or skipped): it stays in the Journal. */
export function markChapterSeen(state: IdleState, id: ChapterId): IdleState {
  const story = storyOf(state);
  if (story.seen.includes(id) || !CHAPTERS.some((c) => c.id === id)) return state;
  return { ...state, story: { ...story, seen: [...story.seen, id] } };
}

// ---------- Destiny ----------

/** Can the destiny be chosen now? The first time at Ancient, then at the start of each new life. */
export function canChooseDestiny(state: IdleState) {
  if (state.phase !== "fight" || !everAncient(state)) return false;
  return storyOf(state).destiny === null || !state.temperament;
}

export function chooseDestiny(state: IdleState, id: DestinyId, now: number): IdleState {
  if (!(id in D()) || !canChooseDestiny(state)) return state;
  const story = storyOf(state);
  if (story.destiny === id) return state;
  const cos = state.cosmetics ?? { auras: [], aura: "" };
  const wearing = cos.aura && !(cos.aura in D()) ? cos.aura : id; // keep an event aura on; swap a destiny aura
  const next: IdleState = {
    ...state,
    story: { ...story, destiny: id },
    cosmetics: { auras: [...new Set([...cos.auras, id])], aura: wearing }
  };
  return grantTitle(next, D()[id].title, now);
}

export function destinyBonus(state: Pick<IdleState, "story">, stat: RelicStat) {
  const d = state.story?.destiny;
  return d ? ((D()[d].bonuses as Partial<Record<RelicStat, number>>)[stat] ?? 0) : 0;
}

// ---------- Saves ----------

export function cleanStory(raw: unknown): StoryState | undefined {
  const o = raw as Partial<StoryState> | null;
  if (!o || typeof o !== "object") return undefined;
  const ids = CHAPTERS.map((c) => c.id);
  const seen = Array.isArray(o.seen) ? [...new Set(o.seen.filter((x): x is ChapterId => typeof x === "string" && ids.includes(x as ChapterId)))] : [];
  const destiny = typeof o.destiny === "string" && o.destiny in D() ? (o.destiny as DestinyId) : null;
  return { seen, destiny };
}

/**
 * A save from before chapters existed: the chapters it has passed go straight
 * to the Journal, except "Two Offers" when it has no destiny yet (that one
 * plays, so the choice gets made).
 */
export function upgradeStory(state: IdleState): IdleState {
  if (state.story) return state;
  const seen = CHAPTERS.filter((c) => c.when(state) && !(c.id === "offers")).map((c) => c.id);
  return { ...state, story: { seen, destiny: null } };
}

// ---------- The script ----------

const FIRST: Record<IdleElement, string> = { fire: "fire", water: "tide", earth: "stone", light: "light", dark: "shadow" };

export type ScriptContext = { element: IdleElement; temperament: TemperamentId | null; destiny: DestinyId | null };

export function contextOf(state: IdleState): ScriptContext {
  return { element: state.element ?? "fire", temperament: state.temperament, destiny: storyOf(state).destiny };
}

const N = (text: string): Line => ({ who: "narrator", text });
const K = (text: string, mood: Mood = "happy"): Line => ({ who: "kindle", text, mood });
const S = (who: Speaker, text: string): Line => ({ who, text });

export function chapterLines(id: ChapterId, ctx: ScriptContext): Line[] {
  const { element, temperament, destiny } = ctx;
  switch (id) {
    case "shell":
      return [
        N("The egg didn't hatch. It woke up."),
        N("Light. Grass. Wind. And claws, your claws, digging into soft earth at the mouth of the Vault."),
        K("You're out! You're really out! Look at you, all scales and wobbly legs!", "excited"),
        K("Hm. Those slimes are bunched up by the Vault door like they were waiting for something.", "thinking"),
        K("...For you, I think.", "surprised"),
        K("Don't worry. You're a dragon now, and dragons don't run from slimes. Go on, show them!", "happy")
      ];
    case "gate":
      return [
        N("Past the Zone Guardian's fallen bulk, a camp sits by the old Warden's Gate: a cart, a fire, and a goblin counting coins."),
        S("grizzle", "Well, well. A hatchling, out of the Vault? Haven't seen one of those in... ever."),
        K("He can't see me. Only you can. Act natural!", "wink"),
        S("grizzle", "Name's Grizzle. Trader. I don't ask where things come from, and you don't ask where I got my Ore."),
        S("grizzle", "Word of advice, scaly: the deeper floors don't want you. Something down there keeps sending the beasties up. Coordinated-like."),
        K("Coordinated? Shadow Minions aren't supposed to plan...", "thinking"),
        S("grizzle", "Gear's the answer to everything. Forge it, wear it, come back richer. Off you go!")
      ];
    case "drake": {
      const branch: Line[] =
        temperament === "guardian"
          ? [
              N("At the water's edge, a knight lowers her blade instead of raising it."),
              S("maren", "You held the line against those crabs when you could have flown off. Whose side are you on, dragon?"),
              K("She's asking you! Nod! Nod heroically!", "excited"),
              S("maren", "Then we'll meet again. The Dawn Order will want to hear about you.")
            ]
          : temperament === "striker" || temperament === "tempest"
            ? [
                N("Further along the shore you find a knight's camp, scorched and empty. Claw marks on the stones. Not yours."),
                K("Someone was here before us, fighting the same things we are. And they lost.", "thinking")
              ]
            : [
                N("On a flat rock by the tide pools, someone has left a letter sealed with a sun. It's written in code."),
                K("A knight's seal. It says: 'To the dragon who came out of the Vault.' Someone already knows about you.", "thinking")
              ];
      return [
        N(`You've grown. Your ${FIRST[element]} answers when you call it now, and the creatures of the Tide floor watch you pass.`),
        K("A Drake! You're a Drake! I knew you'd be the impressive sort.", "excited"),
        ...branch,
        K("Something else noticed you too. I can feel it, far down. Like an eye opening.", "calm")
      ];
    }
    case "remember":
      return [
        N("Stone Golems march through the Granite Pass in step, like soldiers. They stop. They turn. They look at you."),
        K("They're not attacking. Why aren't they attacking?", "surprised"),
        N("The largest one kneels, just for a moment, then lumbers away."),
        K("There are things in these hills that remember the Elder Wyrm. Not friendly. But not mindless either.", "thinking"),
        K("She made me, you know. A spark to keep watch. I think they can smell her on you.", "calm"),
        K("That's a good thing! Probably. Mostly. Let's keep going.", "happy")
      ];
    case "rises":
      return [
        N("Heat shimmers over the Ember Fields. You're a true Dragon now, and the world has started to answer."),
        N("On a ridge of black glass stands a figure in a mask with a single burning eye: a Rift Herald."),
        S("herald", "..."),
        N("The Rift Herald didn't fight. It looked at the dragon for a long moment, then retreated. That's never happened before."),
        K("That was a Herald! They command the Shadow Minions! And it backed off?", "surprised"),
        K("It was measuring you. Next time, it'll bring friends.", "thinking")
      ];
    case "offers":
      return [
        N("You are Ancient now. Your shadow covers whole hillsides. Two messengers arrive on the same night."),
        S("seraphine", "Dragon. I am Seraphine of the Dawn Order. We've followed your light since the Tide floor."),
        S("seraphine", "The Rift is a wound, and the Elder Wyrm meant for it to be sealed. Stand with us. Be the realm's shield."),
        N("As she leaves, a Shadow Minion creeps out of the dark. It doesn't attack. It holds out a scroll."),
        S("vesper", "Greetings from one who has walked three lives down the other road. Call me Vesper."),
        S("vesper", "Sealing the Rift is a sacrifice. Why close a door you could command? Take its power, and rule what it touches."),
        K("They both want you. I'm not going to tell you which way to go. That's yours to choose.", "thinking"),
        K("And whichever you pick, you can choose again at the start of each new life. Dragons grow.", "calm")
      ];
    case "memory":
      return [
        N("Small again. A Hatchling in the meadow light. But you remember."),
        K("The Elder Wyrm called it the Memory Cycle: 'The soul grows too large for one shell. It cracks the egg of the present and wakes smaller, carrying only what the shell could not contain.'", "calm"),
        K("Your starscale, your relics, your egg's gifts: that's what the shell couldn't hold. It all came with you.", "happy"),
        K("And this time we start deeper in the Vault. Ready?", "excited")
      ];
    case "heralds":
      return [
        N("The Rift Heralds have stopped wandering. Their minions move in nets now, closing in wherever you go."),
        S("grizzle", "Told you, didn't I? Coordinated. They've turned my cart over twice this week."),
        S("grizzle", "Whatever you are, scaly, you've got them scared. Scared things do dumb things. Be ready."),
        K("He's right. They're not hunting the world anymore. They're hunting you.", "thinking")
      ];
    case "voidnest":
      return [
        N("Deep enough, and the Vault stops pretending. The floor here isn't stone. It's the Rift itself, pressed into the shape of ground."),
        K("Don't look down. Actually, don't look anywhere. Okay, look, but carefully.", "surprised"),
        N("The Void Nest isn't the end of the world. It's the door to the argument about what the world becomes."),
        K("She went in here. The Elder Wyrm. I felt her go. I was very small then. Smaller.", "calm")
      ];
    case "nightmare":
      return [
        N(`Something waits in the Void Nest that wears your shape: a ${element} dragon, hollowed out, its eyes like holes.`),
        S("nightmare", "You could have been me. You still could."),
        K("That's what happens to dragons the Rift swallows. Don't listen to it!", "surprised"),
        N("The fight is long, and ugly, and you win it."),
        N("Where the Nightmare Wyrm fell, a shape of violet light rises: the Elder Wyrm's echo, a memory the Void was keeping."),
        S(
          "echo",
          destiny === "hero"
            ? "You found the seam. Good. Now find the thread."
            : destiny === "demon"
              ? "You found the seam. Good. Don't close it. Command it."
              : "You found the seam. I didn't know which way you'd fall."
        ),
        K("Mother? ...I mean. Elder Wyrm. Ma'am.", "surprised")
      ];
    case "choice": {
      const ending: Line[] =
        destiny === "demon"
          ? [
              N("You step into the Rift, and the Heralds kneel."),
              N("The Rift didn't close. It focused."),
              S("vesper", "Shadow stops at your borders now. The world is safer, and it is afraid. As it should be."),
              K("Everyone's so... polite now. It's a little scary. I still like you, though!", "thinking")
            ]
          : [
              N("You weave every life you've lived, every memory the shell couldn't hold, into one thread of light, and stitch the seam."),
              N("The Rift didn't close like a door. It closed like an eye deciding to sleep."),
              S("seraphine", "The Meadow is quiet. The slimes are just slimes again. Thank you, Hero."),
              K("We did it! For now, anyway. Rifts are stubborn.", "excited")
            ];
      return [
        N("Every Rift Herald has left its post. All of them wait in the Void Nest. For you."),
        ...ending,
        K("It's not over. The Rift will stir again. But now it knows your name.", "calm")
      ];
    }
    case "epilogue":
      return [
        N("The Elder Wyrm's echo appears once more, not as a memory now, but as something close to presence."),
        N("She doesn't say anything. She watches you for a long moment."),
        N("Then she dissolves into your next life: absorbed, finally, into the shell she made."),
        K("She's in you now. All of her. I think that's what she wanted from the very start.", "calm"),
        K("...Does that make me your little spark now? I'm keeping the job either way.", "happy")
      ];
  }
}

/** Kindle's word after the destiny is chosen. */
export function destinyReply(id: DestinyId): Line {
  return id === "hero" ? K("The Hero's road. Seraphine will be so glad. Let's go shield a realm!", "excited") : K("The Demon Lord's road. Vesper will be... very pleased. Let's go rule something!", "wink");
}
