# Story art: Midjourney prompts

Three sets: **character portraits** (7), **chapter paintings** (6) and **story beat vignettes** (8).
Drop finished images in the Art Inbox with the **save as** name; Claude crops, sizes and wires them in.

## Before you start

- **Lock the style.** Add `--sref <URL>` of an image you already love from the game (for example
  a chapter painting such as `assets/adventure/chapter-2-light.jpg`, uploaded to Midjourney) to every
  prompt, so the new art matches what's there.
- **Keep a character the same everywhere.** Make each portrait first. When that character appears
  in a painting or vignette, add `--oref <portrait URL> --ow 100`.
- **Portraits** need a plain background (Claude cuts it out). Pale or glowing characters use
  charcoal black, the rest white, as marked.
- **Don't** put the dragon in the chapter paintings unless it says so: the player's dragon can be
  any of five elements and many forms, so the art shows the world, not the dragon.

---

## 1. Character portraits (square, bust, looking at the viewer)

Shown in a round frame beside their lines, so keep the head and shoulders centred with some
space around them.

### Grizzle, the goblin trader: `portrait-grizzle.png`
The first friendly face: a shrewd, cheerful goblin who sells Ore and asks no questions.

```
portrait of a cheerful shrewd goblin trader with green skin, long pointed ears, a sly toothy grin and bright amber eyes, wearing a patched brown hooded travelling cloak and a battered wide-brimmed hat stuck with feathers and trinkets, flipping a gold coin, a bulging satchel strap across his chest, head and shoulders bust, facing the viewer, warm friendly expression, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, scenery
```

### Ser Maren, knight of the Dawn Order: `portrait-maren.png`
A wary, honest knight who meets you on the Tide floor and asks whose side you're on.

```
portrait of a stern but fair female knight in polished silver-blue plate armour, an open-faced helm with a white plume and a golden sun crest on the brow, short dark hair, a scar across one cheek, steady questioning gaze, a dark blue cape with a sun emblem clasp, head and shoulders bust, facing the viewer, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, scenery
```

### Seraphine of the Dawn Order: `portrait-seraphine.png`
The Hero path's voice: a luminous, kind leader who asks you to seal the Rift.

```
portrait of a serene radiant paladin priestess, long flowing golden hair, a delicate gold circlet with a sunburst gem, warm gentle eyes, white and gold robes over light filigree armour, soft golden light glowing behind her head like a halo, head and shoulders bust, facing the viewer, hopeful expression, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, scenery
```

### Vesper, who has walked three lives: `portrait-vesper.png`
The Demon Lord path's voice: elegant, calm and tempting, never cartoon-evil.

```
portrait of an elegant mysterious sorceress with pale skin, long straight silver-violet hair, glowing violet eyes, small curved obsidian horns, a high-collared black and deep purple gown with silver embroidery, faint violet shadow wisps curling around her shoulders, a knowing half smile, head and shoulders bust, facing the viewer, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, scenery
```

### The Rift Herald: `portrait-herald.png`
The Rift's immune response, not a person: silent, faceless, watching. Its only line is "...".

```
portrait of an eerie faceless herald made of void, a tall hooded silhouette of black smoke and cracked obsidian plates, a smooth blank mask with a single glowing crimson rift-shaped slit where a face should be, crimson cracks of light running through its body, tattered banner-like streamers floating behind it, head and shoulders bust, facing the viewer, silent and unsettling but not gory, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, scenery
```

### The Elder Wyrm's echo: `portrait-echo.png`
The ancient dragon who made your egg, appearing as a memory the Void kept. She. Gentle and vast.

```
portrait of an ancient wise female dragon made of soft translucent lavender light, a spectral echo rather than flesh, long elegant head with swept-back crystalline horns, calm knowing pale eyes, drifting motes of starlight and faint shell-like patterns on her scales, head and neck bust, facing the viewer, gentle sad expression, ethereal glow, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, scenery
```

### The Nightmare Wyrm: `portrait-nightmare.png`
What your dragon would become if it fell into the Rift. Tragic, not just scary: "You could have been me."

```
portrait of a corrupted dragon consumed by the void, dark grey-violet scales cracked with glowing violet fissures, one eye still a warm natural colour and the other a hollow violet glow, broken horns trailing black smoke, a sorrowful hungry expression, head and neck bust, facing the viewer, menacing but tragic, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, scenery, blood
```

Optional: **Kindle's moods** are already drawn and animated in the game, so no art is needed.

---

## 2. Chapter paintings (3:2 landscape, 1344 × 896 or larger)

These six chapters reuse floor scenery today. Same size and feel as `assets/adventure/chapter-*.jpg`.
Leave the bottom third fairly calm: the chapter's lines are shown over it.

### Chapter 7, The Memory Cycle: `chapter-memory.jpg`
The first Rebirth: the dragon remembers the life before and begins again.

```
a vast quiet hall of light inside an enormous opalescent eggshell, glowing fragments of memories floating in the air like stained glass shards showing faint scenes of a past life, a city street, a desk, a window at night, a single small dragon egg resting on a pedestal of light in the centre, soft golden dawn rays, wide establishing shot, dreamy and hopeful, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border, people
```

### Chapter 8, The Herald's Net: `chapter-heralds.jpg`
Rift Heralds start hunting you on the Tide floor.

```
a moonlit sunken coral reef at the edge of a dark ocean trench, tall faceless hooded heralds of black smoke with glowing crimson slits standing in a wide ring on the coral, crimson threads of light stretched between them like a vast net over the water, bioluminescent fish fleeing, ominous and tense, wide establishing shot, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```

### Chapter 9, The Void Nest: `chapter-voidnest.jpg`
The Rift as a place: the ground is compressed void, nothing is quite solid.

```
an impossible landscape inside a dimensional rift, floating islands of black glassy void stone with violet glowing cracks, a huge swirling violet and crimson rift tear in the sky, nests of dark crystal spires, small shadow creatures watching from ledges, gravity-defying waterfalls of dark mist falling upward, awe-inspiring and alien, wide establishing shot, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```

### Chapter 10, The Nightmare Wyrm: `chapter-nightmare.jpg`
The fight against what you could become. Bittersweet, not gory.

```
a colossal corrupted dragon rising from a sea of violet void mist, dark grey-violet scales cracked with glowing violet fissures, broken horns trailing black smoke, wings torn like tattered banners, one eye still warm and natural, looming over a shattered obsidian arena, dramatic low angle, menacing but tragic, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border, blood, gore
```
(Add `--oref <Nightmare portrait URL> --ow 100` so it's the same wyrm.)

### Chapter 11, The Wyrm's Choice: `chapter-choice.jpg`
Hero or Demon Lord: two roads from the same place.

```
a cliff edge at the heart of a great rift, the world split down the middle, on the left side a radiant golden sunrise over green meadows and white banners of a holy order, on the right side a deep violet twilight over a dark obsidian throne and kneeling shadow creatures, a single path that forks toward each, a lone glowing dragon egg-shaped stone at the fork, symbolic and epic, wide establishing shot, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```

### Chapter 12, The Shell She Made: `chapter-epilogue.jpg`
The Elder Wyrm's echo fades into your next egg. Quiet and warm, the end of the story.

```
a spectral ancient female dragon made of soft lavender light curled protectively around a small glowing dragon egg, she slowly dissolves into motes of starlight that drift into the egg, inside a peaceful stone vault lit by gentle golden light, calm tender ending, wide shot, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```
(Add `--oref <echo portrait URL> --ow 100`.)

---

## 3. Story beat vignettes (3:2, 1344 × 896)

Small moments between the chapters (`src/idle/idleBeats.ts`). They show behind a few lines, so
they can be simpler than the chapter paintings. Until a beat has its own picture it shows its
landmark over the floor's sky. Which picture goes with which beat:

- Grizzle's stall: Following the Ore, Bad for Business, The Old Forge, Where There's Ore
- Dawn Order camp: The Dawn Order, A Message from Seraphine, Your Road (Hero)
- Vesper's shadow: A Voice in the Roots, The Same Warm Voice, Your Road (Demon Lord)
- Herald watching: Something in the Trench, Friends, Waiting
- A slime freed: What the Rift Took, Going Home, The Lost
- The Rift's crack: Too Big for the Shell
- A flash of the old life: Rain on a Window, Burnt Toast
- A guardian falls: Where She Slept, Night's End (or the chapter 12 painting)

| Save as | Moment | Prompt |
|---|---|---|
| `beat-grizzle-stall.jpg` | Grizzle turns up again with news | see below |
| `beat-dawn-camp.jpg` | The Dawn Order's camp, watching you from afar | see below |
| `beat-vesper-shadow.jpg` | Vesper's first whisper, before you meet her | see below |
| `beat-herald-watching.jpg` | A Rift Herald watches from a distant ridge | see below |
| `beat-slime-freed.jpg` | A corrupted creature turns back into a slime | see below |
| `beat-rift-crack.jpg` | The Rift's crack, seen from each new floor | see below |
| `beat-shell-memory.jpg` | A flash of the old life | see below |
| `beat-guardian-falls.jpg` | A floor's guardian falls; the floor breathes again | see below |

**Grizzle's stall**
```
a cosy goblin trader's travelling stall in a forest clearing at dusk, a wooden cart piled with crates of glowing ore, hanging lanterns, maps pinned to a board, a green-skinned goblin in a wide-brimmed hat leaning on the counter waving, warm inviting light, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```

**Dawn Order camp**
```
a knights' camp on a sunlit hilltop, white tents with golden sun banners, armoured knights in silver-blue plate around a campfire, one pointing toward the distance with a spyglass, morning light, hopeful mood, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```

**Vesper's shadow**
```
a quiet moonlit ruin, a tall elegant feminine silhouette with small curved horns standing in an archway, mostly in shadow, only violet glowing eyes and silver hair catching the light, violet wisps curling at her feet, mysterious and inviting, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```

**Herald watching**
```
a distant tall faceless hooded figure of black smoke with a glowing crimson slit for a face, standing alone on a far ridge against a stormy sky, watching, tattered streamers drifting in the wind, a wide valley below, ominous stillness, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```

**A slime freed**
```
a small dark shadowy slime creature with violet cracks, the darkness peeling away like smoke to reveal a cheerful bright green slime underneath, blinking in surprise, in a sunny meadow, flowers around it, gentle and heartwarming, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```

**The Rift's crack**
```
a thin glowing violet crack splitting the sky above a fantasy landscape, faint dark mist seeping out of it, small shadow creatures drifting down from it like ash, the land below still beautiful but darkening at the edges, foreboding, wide shot, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```
(One per floor if you like: add `sunlit meadow`, `coral reef`, `stone caves`, `volcanic wastes` or `shadowy land` after "landscape".)

**A flash of the old life**
```
a faded dreamlike memory seen through cracked eggshell, a modern bedroom at night lit by a computer screen, rain on the window, a cup of coffee, everything washed in soft sepia and gold, cracks of light around the edges, nostalgic and bittersweet, stylized painterly fantasy mobile game art, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border, people
```

**A guardian falls**
```
a huge stone guardian kneeling and crumbling into glowing light motes in a sunlit valley, the dark violet mist around it lifting away, birds taking flight, colour returning to the grass, peaceful and triumphant, wide shot, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges --ar 3:2 --style raw --v 7 --no text, watermark, signature, frame, border
```

---

## Order to make them

1. The 7 portraits (biggest visible upgrade; every scene uses them).
2. Chapter 10 and 12 paintings (they use the portraits as `--oref`).
3. The other 4 chapter paintings.
4. The beat vignettes, as the beats go in.
