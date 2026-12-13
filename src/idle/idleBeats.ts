// Story beats: short moments between the chapters, so the long stretches of a
// form (days as a Young Dragon, weeks as a Dragon or Ancient) keep telling the
// story. Each plays once, the first time a landmark's Zone Guardian falls, and
// only between the two chapters it sits between (so a beat is never out of
// order, and later lives don't replay the first life's beats). They carry the
// threads the chapters pay off: Grizzle, the Dawn Order (Seraphine), a warm
// voice in the dark (Vesper), the Herald, creatures freed from the Rift, and
// flashes of the life before the egg. Canon: docs/story/story-spine.md.

import type { VaultFloor } from "./idleConfig";
import { CHAPTERS, type ChapterId } from "./idleChapters";
import type { IdleState } from "./idleState";
import type { Line, Mood, ScriptContext, Speaker, StoryState } from "./idleStory";

const N = (text: string): Line => ({ who: "narrator", text });
const K = (text: string, mood: Mood = "happy"): Line => ({ who: "kindle", text, mood });
const S = (who: Speaker, text: string): Line => ({ who, text });

export type Beat = {
  id: string;
  title: string;
  /** Plays after this chapter has been seen and before `before` has. */
  after: ChapterId;
  before: ChapterId;
  /** The landmark whose Zone Guardian sets it off (its first defeat). */
  floor: VaultFloor;
  zone: number;
  lines: (ctx: ScriptContext) => Line[];
};

// In story order.
export const BEATS: Beat[] = [
  // ---- The Drake, on the Tide floor ----
  {
    id: "tide-grizzle", title: "Following the Ore", after: "drake", before: "remember", floor: "water", zone: 1,
    lines: () => [
      N("A familiar cart squeaks along the shore, piled high with crates."),
      S("grizzle", "Scaly! Thought that was you. Hard to miss now, aren't you?"),
      S("grizzle", "Word travels. There's a knight up the coast asking after 'the dragon from the Vault'. Sun on her shield. Very serious."),
      K("The Dawn Order. They're watching us.", "thinking")
    ]
  },
  {
    id: "tide-freed", title: "What the Rift Took", after: "drake", before: "remember", floor: "water", zone: 3,
    lines: () => [
      N("As the guardian falls, a violet haze lifts off it like smoke. Underneath is just a sea creature, blinking, lost."),
      N("It looks at you for a long moment. Then it swims away."),
      K("It wasn't evil. Something got inside it and filled it up with dark.", "thinking"),
      K("Every one we beat, we free. Remember that when they bite.", "calm")
    ]
  },
  {
    id: "tide-eye", title: "Something in the Trench", after: "drake", before: "remember", floor: "water", zone: 5,
    lines: () => [
      N("Far down in the trench, below the light, something glows: a single crimson slit, like an eye."),
      N("It watches you. Then it's gone."),
      K("That's what I felt when you became a Drake. The eye opening.", "surprised"),
      K("Let's get bigger. Quickly.", "thinking")
    ]
  },

  // ---- The Young Dragon, under the earth ----
  {
    id: "earth-flash", title: "Rain on a Window", after: "remember", before: "rises", floor: "earth", zone: 1,
    lines: () => [
      N("Between one step and the next, the cave is gone."),
      N("A small room. A glowing screen. Rain on a window. A cup of coffee, going cold."),
      N("Then stone again, and claws, and Kindle's light."),
      K("You went somewhere just now. Somewhere far.", "thinking"),
      K("Wherever it was... you're here now. With me. Okay?", "calm")
    ]
  },
  {
    id: "earth-maren", title: "The Dawn Order", after: "remember", before: "rises", floor: "earth", zone: 2,
    lines: ({ temperament }) => [
      N("A knight is waiting at the cave mouth, helm under her arm."),
      temperament === "guardian"
        ? S("maren", "I said we'd meet again. The Order sent me to watch you. I'd rather just say it to your face.")
        : S("maren", "Ser Maren, of the Dawn Order. You've seen our sun before, I think. A camp. A letter. We've been watching you."),
      S("maren", "The golems march in step now. Something gives them orders. We call it the Herald."),
      K("The Herald... Grizzle said they were coordinated.", "thinking")
    ]
  },
  {
    id: "earth-voice", title: "A Voice in the Roots", after: "remember", before: "rises", floor: "earth", zone: 3,
    lines: () => [
      N("Between the roots, in the dark, someone laughs softly. Warm, and amused."),
      N("\"Such a strong young dragon. Soon they'll all be telling you what to be.\""),
      N("\"When they do, remember: someone has already walked the other road.\""),
      K("Who was that? I couldn't see anyone.", "surprised"),
      K("I didn't like how nice she sounded.", "thinking")
    ]
  },
  {
    id: "earth-grizzle", title: "Bad for Business", after: "remember", before: "rises", floor: "earth", zone: 4,
    lines: () => [
      S("grizzle", "Trade's dead down here, scaly. Minions everywhere, marching in rows like an army."),
      S("grizzle", "And here's the thing that keeps me up at night: they've started asking about a dragon."),
      S("grizzle", "Asking! Minions! Since when do minions ask?"),
      K("They're not just after the world anymore. They're looking for you.", "thinking")
    ]
  },
  {
    id: "earth-heart", title: "Where She Slept", after: "remember", before: "rises", floor: "earth", zone: 5,
    lines: () => [
      N("The Heartstone glows deep in the rock, warm as something alive."),
      K("I know this place. She slept here once, the Elder Wyrm. I remember the warmth.", "calm"),
      K("She made me and put me in your egg, to keep watch. I think she knew something was coming.", "thinking"),
      K("I think she knew it would be you.", "calm")
    ]
  },

  // ---- The Dragon, in the fire ----
  {
    id: "fire-formation", title: "Friends", after: "rises", before: "offers", floor: "fire", zone: 0,
    lines: () => [
      N("The Herald kept its promise. The next waves come in formation, under crimson banners."),
      K("I said it would bring friends. I hate being right sometimes.", "thinking"),
      K("Good thing you're a Dragon now. Let's show them what that means.", "excited")
    ]
  },
  {
    id: "fire-hound", title: "Going Home", after: "rises", before: "offers", floor: "fire", zone: 1,
    lines: () => [
      N("A Cinder Hound falls, and the violet in its eyes goes out. It sneezes, shakes off the ash, and trots home."),
      K("Did you see? It remembered where home was.", "happy"),
      K("Every one we free is one the Rift doesn't get to keep.", "calm")
    ]
  },
  {
    id: "fire-maren", title: "A Message from Seraphine", after: "rises", before: "offers", floor: "fire", zone: 2,
    lines: () => [
      S("maren", "Dragon. Seraphine, who leads our Order, has heard what you've done."),
      S("maren", "She'll come to you herself when you're ready. I told her you hold the line. That counts for a lot with her."),
      K("Ready for what, though? Nobody ever says ready for what.", "thinking")
    ]
  },
  {
    id: "fire-forge", title: "The Old Forge", after: "rises", before: "offers", floor: "fire", zone: 3,
    lines: () => [
      N("In the ruins of the Ashen Forge, anvils the size of houses sit cold."),
      S("grizzle", "The old smiths worked here. Legend says a dragon's breath lit the first Mythic forge."),
      S("grizzle", "Make me one Mythic blade, scaly, and I'll retire somewhere with no minions. Or stairs."),
      K("He's joking. I think. Grizzle, are you joking?", "wink")
    ]
  },
  {
    id: "fire-flash", title: "Burnt Toast", after: "rises", before: "offers", floor: "fire", zone: 4,
    lines: () => [
      N("Phoenix fire washes over you, and for a heartbeat you smell something else."),
      N("A kitchen. Burnt toast. Someone laughing, and saying a name. Your old name."),
      K("You remember a life before the egg, don't you? Bits of it.", "calm"),
      K("She told me that might happen. She said those bits are the part of you that's too big for any shell.", "thinking")
    ]
  },
  {
    id: "fire-voice", title: "The Same Warm Voice", after: "rises", before: "offers", floor: "fire", zone: 5,
    lines: () => [
      N("On the rim of the Caldera Throne, the warm voice from the roots finds you again."),
      N("\"Look how you've grown. Soon the Order will come with promises. So will I.\""),
      N("\"The difference is, I'll tell you the truth: power is the only shield that lasts.\""),
      K("Her again. And you're so close to Ancient now. I can feel it.", "thinking")
    ]
  },

  // ---- The Ancient, in the dark ----
  {
    id: "dark-ally", title: "Your Road", after: "offers", before: "memory", floor: "dark", zone: 0,
    lines: ({ destiny }) =>
      destiny === "demon"
        ? [
            N("At the edge of the Gloom Marsh, the shadows part before you."),
            S("vesper", "Look at them, stepping aside. Shadow knows its master when it sees one."),
            K("They're scared of you. I'm not! Just so you know.", "wink")
          ]
        : [
            N("At the edge of the Gloom Marsh, a line of white banners is waiting."),
            S("seraphine", "The Order marches with you, Ancient. Tell us where, and we'll hold it."),
            K("We have an army! Well. A polite one.", "excited")
          ]
  },
  {
    id: "dark-shades", title: "The Lost", after: "offers", before: "memory", floor: "dark", zone: 1,
    lines: () => [
      N("The shades of these woods were people once: adventurers who went too deep and never came back."),
      N("As the last one fades, it lifts a hand, like a wave goodbye."),
      K("Rest now. You did your best.", "calm")
    ]
  },
  {
    id: "dark-bow", title: "Waiting", after: "offers", before: "memory", floor: "dark", zone: 2,
    lines: () => [
      N("Three Rift Heralds stand at the end of the hall. They don't attack."),
      N("They bow, very slightly, and step aside."),
      S("herald", "..."),
      K("They're not scared of you. They're waiting for something. That's worse.", "thinking")
    ]
  },
  {
    id: "dark-crack", title: "Too Big for the Shell", after: "offers", before: "memory", floor: "dark", zone: 3,
    lines: () => [
      N("Here the Rift is close enough to hear: a thin cracking sound, like an egg about to hatch."),
      K("She used to say the soul grows too big for its shell. Then it cracks, and starts again, smaller.", "calm"),
      K("You're getting too big for this one. I can tell.", "thinking")
    ]
  },
  {
    id: "dark-grizzle", title: "Where There's Ore", after: "offers", before: "memory", floor: "dark", zone: 4,
    lines: () => [
      S("grizzle", "Don't look so surprised. Where there's Ore, there's Grizzle."),
      S("grizzle", "Heard a rumour you dragons start over sometimes. Small again, but you remember."),
      S("grizzle", "Do me a favour, scaly. When you do, don't forget your old pal."),
      K("We won't. Will we? We won't.", "happy")
    ]
  },
  {
    id: "dark-glimpse", title: "Night's End", after: "offers", before: "memory", floor: "dark", zone: 5,
    lines: () => [
      N("At Night's End, for a moment, a vast shape of violet light coils in the dark, watching you."),
      N("Then it's gone."),
      K("Did you see her? No. It couldn't be.", "surprised"),
      K("...It's time, isn't it. Time to start again.", "calm")
    ]
  }
];

export type BeatId = string;

const chapterIndex = (id: ChapterId) => CHAPTERS.findIndex((c) => c.id === id);

/** Beats whose guardian has fallen and whose place in the story is now (not yet seen). */
function candidates(state: Pick<IdleState, "stats" | "story">): Beat[] {
  const seen = state.story?.seen ?? [];
  const played = state.story?.beats ?? [];
  const beaten = state.stats.guardiansBeaten ?? [];
  return BEATS.filter((b) => !played.includes(b.id) && seen.includes(b.after) && !seen.includes(b.before) && beaten.includes(`${b.floor}:${b.zone}`));
}

/**
 * The beat to play now (in the fight only), if any. A save from before beats
 * (no `beats` list yet) plays only the latest one it has reached, so nobody
 * gets a pile of them at once.
 */
export function dueBeat(state: IdleState): Beat | null {
  if (state.phase !== "fight") return null;
  const list = candidates(state);
  if (!list.length) return null;
  return state.story?.beats ? list[0] : list[list.length - 1];
}

/** A beat has played (or been skipped). A save from before beats also files the ones it passed. */
export function markBeatSeen(state: IdleState, id: BeatId): IdleState {
  const story: StoryState = state.story ?? { seen: [], destiny: null };
  if (!BEATS.some((b) => b.id === id) || story.beats?.includes(id)) return state;
  const earlier = story.beats ? [] : candidates(state).map((b) => b.id);
  return { ...state, story: { ...story, beats: [...new Set([...(story.beats ?? []), ...earlier, id])] } };
}

export function beatInfo(id: BeatId) {
  return BEATS.find((b) => b.id === id) ?? null;
}

/** The chapter a beat belongs to (the one it follows), for the Journal. */
export function beatChapter(id: BeatId): number {
  const b = beatInfo(id);
  return b ? chapterIndex(b.after) : -1;
}
