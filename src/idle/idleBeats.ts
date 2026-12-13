// Story beats: short moments between the chapters, so the long stretches of a
// form (days as a Young Dragon, weeks as a Dragon or Ancient) keep telling the
// story. In the first life each plays once, the first time a landmark's Zone
// Guardian falls; in later lives (landmarks come round again) on reaching a
// form at a depth (`reach`). Either way only between the two chapters it sits between (so a beat is never out of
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
  /** The landmark whose Zone Guardian sets it off (its first defeat); with `reach`, just where it's set (its name and art). */
  floor: VaultFloor;
  zone: number;
  /** Later lives: plays on reaching this form (tier) at this depth, or on going deeper. */
  reach?: { depth: number; tier: number };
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
  },

  // ---- The second life (depth 1) ----
  {
    id: "life2-grizzle", title: "Same Eyes", after: "memory", before: "heralds", floor: "earth", zone: 0, reach: { depth: 1, tier: 1 },
    lines: () => [
      S("grizzle", "Scaly? Is that you? You're smaller. A lot smaller."),
      S("grizzle", "Same look in the eyes, though. Told you not to forget your old pal, and you didn't."),
      S("grizzle", "First Ore's on the house. Don't tell anyone. Bad for business."),
      K("He remembered us! Well. We remembered him. Same thing!", "excited")
    ]
  },
  {
    id: "life2-records", title: "Twice", after: "memory", before: "heralds", floor: "fire", zone: 0, reach: { depth: 1, tier: 2 },
    lines: () => [
      S("maren", "The Order keeps records. One of them says a dragon came out of the Vault and grew into a legend."),
      S("maren", "Another, newer, says the same thing again. Same dragon. I'd stake my sword on it."),
      K("We're in the history books! Both of them!", "excited")
    ]
  },
  {
    id: "life2-flash", title: "Late for Something", after: "memory", before: "heralds", floor: "dark", zone: 0, reach: { depth: 1, tier: 3 },
    lines: () => [
      N("Another flash: a bus stop in the rain. A phone buzzing. You were late for something. You always were."),
      N("You're not late now."),
      K("They come back faster this time, don't they? The memories.", "calm"),
      K("That's the part the shell couldn't hold. It's getting bigger.", "thinking")
    ]
  },
  {
    id: "life2-count", title: "Counting", after: "memory", before: "heralds", floor: "light", zone: 0, reach: { depth: 1, tier: 4 },
    lines: () => [
      N("The Rift Heralds don't bow anymore. They stand on far hills and watch you, and their minions move in lines."),
      K("They're not waiting now. They're counting. How strong you are, how fast you come back.", "thinking"),
      K("I think they're building something. A net.", "surprised")
    ]
  },

  // ---- Depth 2 ----
  {
    id: "d2-cart", title: "Directions", after: "heralds", before: "voidnest", floor: "dark", zone: 0, reach: { depth: 2, tier: 2 },
    lines: () => [
      S("grizzle", "Cart's in one piece this week. Small victories."),
      S("grizzle", "Overheard two Heralds, if Heralds talk. All the lines lead one way: down, under the dark floor. A place they call the Nest."),
      K("The Void Nest. That's where the Rift is thickest.", "thinking")
    ]
  },
  {
    id: "d2-pull", title: "The Pull", after: "heralds", before: "voidnest", floor: "water", zone: 0, reach: { depth: 2, tier: 4 },
    lines: () => [
      N("Deep in the tide caves you feel it: a pull, very faint, from somewhere below every floor at once."),
      K("She's down there. Not her, exactly. But something of her.", "calm"),
      K("Next life, we go deeper. Okay?", "thinking")
    ]
  },

  // ---- Depths 3 and 4 ----
  {
    id: "d3-hollow", title: "Hollow Shapes", after: "voidnest", before: "nightmare", floor: "light", zone: 0, reach: { depth: 3, tier: 2 },
    lines: () => [
      N("On the horizon, shapes move against the sky: long necks, wide wings, all wrong. Holes where their eyes should be."),
      K("Those were dragons once. Like you.", "thinking"),
      K("The Rift took them, and kept the shape.", "calm")
    ]
  },
  {
    id: "d4-ally", title: "A Warning", after: "voidnest", before: "nightmare", floor: "light", zone: 0, reach: { depth: 4, tier: 1 },
    lines: ({ destiny }) =>
      destiny === "demon"
        ? [
            S("vesper", "Something in the Nest wears your shape. Don't pity it. Pity is a door, and it will walk through."),
            S("vesper", "Beat it, and take what it was keeping."),
            K("She's not wrong. I just wish she'd say it nicer.", "thinking")
          ]
        : [
            S("seraphine", "Our scouts saw something in the Nest that wears your shape. It was a dragon, once."),
            S("seraphine", "When you face it, remember: it's not you. It's what the Rift wanted you to be."),
            K("We'll remember. Won't we?", "calm")
          ]
  },
  {
    id: "d4-promise", title: "Still Here", after: "voidnest", before: "nightmare", floor: "fire", zone: 0, reach: { depth: 4, tier: 4 },
    lines: () => [
      K("Can I say something? If you ever started to look like them, the hollow ones...", "thinking"),
      K("I'd still be here. Right here. Being very annoying until you came back.", "calm"),
      K("Okay! That's all. Back to work!", "happy")
    ]
  },

  // ---- Depths 5 to 7 ----
  {
    id: "d5-whisper", title: "Her Voice", after: "nightmare", before: "choice", floor: "fire", zone: 0, reach: { depth: 5, tier: 3 },
    lines: ({ destiny }) => [
      N("In the heat over the lava, you hear her again: the Elder Wyrm's echo, very faint."),
      S("echo", destiny === "demon" ? "The seam is yours to hold. Hold it." : destiny === "hero" ? "The thread is every life you've lived. Keep living them." : "Every life you live is a stitch."),
      K("She's talking to you. She never talks to me. ...It's fine.", "wink")
    ]
  },
  {
    id: "d6-blade", title: "Retirement Plans", after: "nightmare", before: "choice", floor: "fire", zone: 0, reach: { depth: 6, tier: 2 },
    lines: () => [
      S("grizzle", "Still no Mythic blade, scaly. I'm starting to think you don't want me to retire."),
      S("grizzle", "Truth is, I'd miss this. The running. The minions. You."),
      K("Grizzle! That's the nicest thing you've ever said!", "excited"),
      S("grizzle", "Don't get used to it.")
    ]
  },
  {
    id: "d7-quiet", title: "Too Quiet", after: "nightmare", before: "choice", floor: "water", zone: 0, reach: { depth: 7, tier: 4 },
    lines: () => [
      N("For a whole day, no Herald comes. No lines of minions. The sea is flat and still."),
      K("I don't like this. When the Rift goes quiet, it's getting ready.", "thinking"),
      K("Whatever it's getting ready for, it's for you.", "calm")
    ]
  },

  // ---- Depths 8 to 11 ----
  {
    id: "d8-after", title: "After", after: "choice", before: "epilogue", floor: "light", zone: 0, reach: { depth: 8, tier: 2 },
    lines: ({ destiny }) =>
      destiny === "demon"
        ? [
            S("vesper", "The Heralds report to you now. The minions march where you point. The world holds its breath."),
            S("vesper", "Three lives I walked this road. You did it in fewer. I'm almost jealous."),
            K("Almost?", "wink")
          ]
        : [
            S("maren", "The meadows are safe. Kids play by the Vault door now. They tell stories about you."),
            S("maren", "Most of them get the details wrong. You're much bigger in the stories."),
            K("I'm in the stories too, right? ...Right?", "surprised")
          ]
  },
  {
    id: "d9-wyrm-freed", title: "Flying Home", after: "choice", before: "epilogue", floor: "earth", zone: 0, reach: { depth: 9, tier: 3 },
    lines: () => [
      N("A hollow wyrm falls, and the dark drains out of it like water."),
      N("Underneath is a young dragon, thin and blinking. It looks at you for a long moment, then spreads its wings and flies home."),
      K("Did you see that? It came back. They can come back.", "excited")
    ]
  },
  {
    id: "d10-name", title: "Your Name", after: "choice", before: "epilogue", floor: "dark", zone: 0, reach: { depth: 10, tier: 4 },
    lines: () => [
      N("You remember your old name clearly now. The rain, the bus stop, the cold coffee. All of it."),
      N("It doesn't hurt anymore. It's just yours."),
      K("You don't have to choose between them, you know. Who you were and who you are. You can keep both.", "calm")
    ]
  },
  {
    id: "d11-near", title: "Close", after: "choice", before: "epilogue", floor: "light", zone: 0, reach: { depth: 11, tier: 4 },
    lines: () => [
      N("In the meadow light, something warm stands just out of sight, the way someone waits by a door."),
      K("She's close. I can feel her waiting. For you, I think.", "calm"),
      K("One more life. Then we'll see.", "thinking")
    ]
  }
];

export type BeatId = string;

const chapterIndex = (id: ChapterId) => CHAPTERS.findIndex((c) => c.id === id);

/** Beats whose guardian has fallen and whose place in the story is now (not yet seen). */
function candidates(state: Pick<IdleState, "stats" | "story" | "tier" | "depth">): Beat[] {
  const seen = state.story?.seen ?? [];
  const played = state.story?.beats ?? [];
  const beaten = state.stats.guardiansBeaten ?? [];
  const set = (b: Beat) => (b.reach ? state.depth > b.reach.depth || (state.depth === b.reach.depth && state.tier >= b.reach.tier) : beaten.includes(`${b.floor}:${b.zone}`));
  return BEATS.filter((b) => !played.includes(b.id) && seen.includes(b.after) && !seen.includes(b.before) && set(b));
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
