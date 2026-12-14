# Midjourney prompts for the new art

One prompt for every image in `docs/ART_NEEDED.md`, ready to paste after `/imagine`.
File names, sizes and where each file goes are in that list; this file is only
about making the pictures.

## Before you start: how to get a matching set

1. **Make one image you love first.** Start with **Granite Brute** (section 1). Re-roll until
   it looks like your game, then copy that image's URL.
2. **Lock the style to it.** Add `--sref <that URL>` to the end of every other prompt. Every
   enemy, slime, jewel and background then shares one painted style. (A `--sref` style
   code you like works too.)
3. **Keep a creature the same between its two pictures.** Make the lane sprite first. For its
   intro portrait, add `--oref <URL of the lane sprite> --ow 100` (Omni Reference) so the
   portrait is the same monster, not a new one.
4. **Your dragon stays your dragon.** For section 3, upload your current dragon PNG
   (`assets/dragons/...`) and pass it as `--oref <URL> --ow 150`. The prompt only changes
   the camera angle.
5. **Transparent backgrounds.** Midjourney can't make them, so every sprite prompt asks
   for a plain white (or, for pale and glowing subjects, charcoal-black) background. Remove
   it afterwards: Midjourney's editor (Erase background), Photoshop's Remove Background,
   or remove.bg. Then follow the general rules in `ART_NEEDED.md`: put it on a
   square transparent canvas, about 85% tall, with the feet near the bottom.
6. **Size.** Use Upscale (Subtle) once, then scale down to the size in the list.
7. **Two-step walk (optional).** On a lane sprite you like, use Vary (Region) on the legs
   and ask for "the other leg forward" to get `<key>-walk2.png`.

`--v 7` is the newest Midjourney model as I write this; use a newer one if it exists. `--style raw` keeps
Midjourney from adding its own look. Remove `--no ...` if a prompt keeps leaving
out something you want.

## 1. Lane enemy sprites

All square (`--ar 1:1`). Pose: seen from a little above, walking toward the camera.

### Gleam Moth: `gleam-moth.png` (Light, Regular, 512 px)

```
a giant luminous moth with pale gold glowing wings dusted with light, fuzzy cream body, lantern-like feathery antennae, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Dawn Sentinel: `dawn-sentinel.png` (Light, Zone Guardian, 768 px)

```
an ancient white-stone guardian statue come to life, golden sunrise runes glowing in its cracks, stone spear and round sun shield, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Sunmane Lion: `sunmane-lion.png` (Light, Zone Guardian, 768 px)

```
a majestic golden lion whose mane is a blazing crown of sun rays, radiant amber eyes, heat shimmer around it, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Ruin Knight: `ruin-knight.png` (Light, Dark, Zone Guardian, 768 px)

```
an empty suit of ancient battered dark steel plate armor moving on its own, nobody inside, violet ghost light glowing through the visor slit and the gaps at the joints, torn purple cloth hanging from the belt, a chipped greatsword held low in one hand, full body, huge and imposing, seen from above at a three-quarter top-down angle, advancing straight toward the camera, weight forward, a boss monster, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Willow Wisp: `willow-wisp.png` (Light, Zone Guardian, 768 px)

```
a will-o'-the-wisp, a floating orb of soft pale-green light with trailing wispy tendrils and a sly little smiling face, hovering, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Bouncy Slime: `bouncy-slime.png` (Light, Water, Regular, 512 px)

```
a glossy translucent jelly slime blob mid-bounce, squashed, cheeky grin, bubbles inside, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Aurora Crown Warden: `aurora-warden.png` (Light, Stage boss, 768 px)

```
a towering armored celestial warden with a burning golden halo crown, flowing aurora-colored cape of green and violet light, radiant staff, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Tidecaller Serpent: `tidecaller-serpent.png` (Water, Zone Guardian, 768 px)

```
a long sea serpent with iridescent teal and sapphire scales and a tall fin crest, mouth open singing, a ring of swirling water around it, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Deepmaw Angler: `deepmaw-angler.png` (Water, Zone Guardian, 768 px)

```
a monstrous deep-sea anglerfish walking on stubby fin legs, enormous fanged maw, a glowing lure dangling on a stalk in front of its face, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Sky Manta: `sky-manta.png` (Water, Zone Guardian, 768 px)

```
a huge manta ray gliding through the air, wings like dark blue storm clouds crackling with lightning, long whip tail, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Coral Golem: `coral-golem.png` (Water, Stage boss, 768 px)

```
a hulking golem made of living coral reef, pink and orange coral limbs, barnacles, hanging seaweed, tiny fish darting around it, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Crag Tortoise: `crag-tortoise.png` (Earth, Regular, 512 px)

```
an enormous ancient tortoise with a mountain-like rocky shell covered in moss and tiny trees, thick pillar legs, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Quartz Stag: `quartz-stag.png` (Earth, Regular, 512 px)

```
a proud stag with huge faintly glowing crystal quartz antlers, stone-grey coat studded with crystal shards, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Briar Boar: `briar-boar.png` (Earth, Zone Guardian, 768 px)

```
a ferocious wild boar wrapped in thorny briar vines, huge curved tusks, charging, dirt flying, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Granite Brute: `granite-brute.png` (Earth, Stage boss, Zone Guardian, 768 px)

```
a hulking boulder-bodied rock giant with enormous granite fists, tiny glowing amber eyes, cracked mossy stone skin, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Cinder Hound: `cinder-hound.png` (Fire, Regular, 512 px)

```
a lean hellhound of charred black stone with glowing lava cracks, flaming paws leaving burning footprints, ember mane, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Ashwing Phoenix: `ashwing-phoenix.png` (Fire, Zone Guardian, 768 px)

```
a fierce phoenix of ash and fire with wings spread wide, glowing orange-red plumage, embers raining from its feathers, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Rift Chimera: `rift-chimera.png` (Fire, Zone Guardian, 768 px)

```
a chimera of a lion, a goat and a serpent stitched together by glowing purple rift tears, mismatched snarling heads, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Magma Colossus: `magma-colossus.png` (Fire, Stage boss, Zone Guardian, 768 px)

```
a gigantic walking volcano colossus, body of black basalt with rivers of glowing magma, smoke plume rising from its shoulders, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Void Wretch: `void-wretch.png` (Dark, Regular, 512 px)

```
a gaunt hunched void creature with too many thin limbs, inky black skin with a purple starry void glimmering inside it, wide hungry mouth, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Gloom Hound: `gloom-hound.png` (Dark, Regular, 512 px)

```
a spectral wolf-hound made of dark smoke, glowing violet eyes, its edges dissolving into mist, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Wraith Knight: `wraith-knight.png` (Dark, Regular, 512 px)

```
an undead spectral knight in rusted dark armor and a tattered cloak, ghostly blue-violet flame inside the helmet, broken sword, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Shade Wisp: `shade-wisp.png` (Dark, Regular, 512 px)

```
a small flickering dark wisp, a dark-violet flame with a pale glowing core and a wispy tail, floating, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Creeping Shade: `creeping-shade.png` (Dark, Regular, 512 px)

```
a low crawling shadow creature with long thin arms dragging on the ground and white pinpoint eyes, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Hollow Shade: `hollow-shade.png` (Dark, Regular, 512 px)

```
the hollow silhouette of a lost adventurer with a backpack, outlined in faint violet light, empty and dark inside, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Shadow of the First Demon Lord: `shadow-demon-lord.png` (Dark, Stage boss, Zone Guardian, 768 px)

```
a colossal demon lord made of living shadow, great curved horns, a crown of black flame, burning violet eyes, tattered dark wings, full body, seen from above at a three-quarter top-down angle, walking straight toward the camera, mid-stride, weight forward, menacing, centered, feet near the bottom edge of the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Floor 1 slimes (the Hatchling's cute enemies)

Rounder and friendlier. Same pose. The boss is the same slime, bigger and crowned.

**Glow Slime: `cute-light-critter.png` (384 px)**

```
an adorable chubby chibi a pale-yellow glowing slime with sparkles around it, round body, tiny smile, bouncing toward the camera, seen from a little above, full body, centered, bottom of the slime near the bottom edge, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**Big Glow Slime: `cute-light-boss.png` (512 px)**

```
a huge adorable chubby chibi king slime, a pale-yellow glowing slime with sparkles around it, wearing a tiny wobbly crown, smug face, bouncing toward the camera, seen from a little above, full body, centered, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**Drip Slime: `cute-water-critter.png` (384 px)**

```
an adorable chubby chibi a clear blue water-drop shaped slime with a little splash, round body, tiny smile, bouncing toward the camera, seen from a little above, full body, centered, bottom of the slime near the bottom edge, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**Big Drip Slime: `cute-water-boss.png` (512 px)**

```
a huge adorable chubby chibi king slime, a clear blue water-drop shaped slime with a little splash, wearing a tiny wobbly crown, smug face, bouncing toward the camera, seen from a little above, full body, centered, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**Moss Slime: `cute-earth-critter.png` (384 px)**

```
an adorable chubby chibi a soft green fuzzy moss slime with a tiny sprout on top, round body, tiny smile, bouncing toward the camera, seen from a little above, full body, centered, bottom of the slime near the bottom edge, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**Big Moss Slime: `cute-earth-boss.png` (512 px)**

```
a huge adorable chubby chibi king slime, a soft green fuzzy moss slime with a tiny sprout on top, wearing a tiny wobbly crown, smug face, bouncing toward the camera, seen from a little above, full body, centered, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**Ember Slime: `cute-fire-critter.png` (384 px)**

```
an adorable chubby chibi a warm orange slime with a small flame flickering on top, round body, tiny smile, bouncing toward the camera, seen from a little above, full body, centered, bottom of the slime near the bottom edge, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**Big Ember Slime: `cute-fire-boss.png` (512 px)**

```
a huge adorable chubby chibi king slime, a warm orange slime with a small flame flickering on top, wearing a tiny wobbly crown, smug face, bouncing toward the camera, seen from a little above, full body, centered, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**Gloom Slime: `cute-dark-critter.png` (384 px)**

```
an adorable chubby chibi a purple-black slime with big shiny eyes, round body, tiny smile, bouncing toward the camera, seen from a little above, full body, centered, bottom of the slime near the bottom edge, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**Big Gloom Slime: `cute-dark-boss.png` (512 px)**

```
a huge adorable chubby chibi king slime, a purple-black slime with big shiny eyes, wearing a tiny wobbly crown, smug face, bouncing toward the camera, seen from a little above, full body, centered, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

## 2. Intro portraits

1024 x 1024. Make the lane sprite first, then add `--oref <its URL> --ow 100` to each of these.
Bosses and Zone Guardians first: they get the big card.

### Dawn Sentinel: `intro/dawn-sentinel.png` (big card)

```
an ancient white-stone guardian statue come to life, golden sunrise runes glowing in its cracks, stone spear and round sun shield, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Sunmane Lion: `intro/sunmane-lion.png` (big card)

```
a majestic golden lion whose mane is a blazing crown of sun rays, radiant amber eyes, heat shimmer around it, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Ruin Knight: `intro/ruin-knight.png` (big card)

```
an empty suit of ancient battered plate armor moving on its own, nobody inside, pale ghost light glowing through the visor and joints, chipped greatsword, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Willow Wisp: `intro/willow-wisp.png` (big card)

```
a will-o'-the-wisp, a floating orb of soft pale-green light with trailing wispy tendrils and a sly little smiling face, hovering, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Aurora Crown Warden: `intro/aurora-warden.png` (big card)

```
a towering armored celestial warden with a burning golden halo crown, flowing aurora-colored cape of green and violet light, radiant staff, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Tidecaller Serpent: `intro/tidecaller-serpent.png` (big card)

```
a long sea serpent with iridescent teal and sapphire scales and a tall fin crest, mouth open singing, a ring of swirling water around it, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Deepmaw Angler: `intro/deepmaw-angler.png` (big card)

```
a monstrous deep-sea anglerfish walking on stubby fin legs, enormous fanged maw, a glowing lure dangling on a stalk in front of its face, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Sky Manta: `intro/sky-manta.png` (big card)

```
a huge manta ray gliding through the air, wings like dark blue storm clouds crackling with lightning, long whip tail, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Coral Golem: `intro/coral-golem.png` (big card)

```
a hulking golem made of living coral reef, pink and orange coral limbs, barnacles, hanging seaweed, tiny fish darting around it, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Briar Boar: `intro/briar-boar.png` (big card)

```
a ferocious wild boar wrapped in thorny briar vines, huge curved tusks, charging, dirt flying, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Granite Brute: `intro/granite-brute.png` (big card)

```
a hulking boulder-bodied rock giant with enormous granite fists, tiny glowing amber eyes, cracked mossy stone skin, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Ashwing Phoenix: `intro/ashwing-phoenix.png` (big card)

```
a fierce phoenix of ash and fire with wings spread wide, glowing orange-red plumage, embers raining from its feathers, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Rift Chimera: `intro/rift-chimera.png` (big card)

```
a chimera of a lion, a goat and a serpent stitched together by glowing purple rift tears, mismatched snarling heads, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Magma Colossus: `intro/magma-colossus.png` (big card)

```
a gigantic walking volcano colossus, body of black basalt with rivers of glowing magma, smoke plume rising from its shoulders, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Shadow of the First Demon Lord: `intro/shadow-demon-lord.png` (big card)

```
a colossal demon lord made of living shadow, great curved horns, a crown of black flame, burning violet eyes, tattered dark wings, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Gleam Moth: `intro/gleam-moth.png`

```
a giant luminous moth with pale gold glowing wings dusted with light, fuzzy cream body, lantern-like feathery antennae, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Bouncy Slime: `intro/bouncy-slime.png`

```
a glossy translucent jelly slime blob mid-bounce, squashed, cheeky grin, bubbles inside, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Crag Tortoise: `intro/crag-tortoise.png`

```
an enormous ancient tortoise with a mountain-like rocky shell covered in moss and tiny trees, thick pillar legs, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Quartz Stag: `intro/quartz-stag.png`

```
a proud stag with huge faintly glowing crystal quartz antlers, stone-grey coat studded with crystal shards, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Cinder Hound: `intro/cinder-hound.png`

```
a lean hellhound of charred black stone with glowing lava cracks, flaming paws leaving burning footprints, ember mane, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Void Wretch: `intro/void-wretch.png`

```
a gaunt hunched void creature with too many thin limbs, inky black skin with a purple starry void glimmering inside it, wide hungry mouth, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Gloom Hound: `intro/gloom-hound.png`

```
a spectral wolf-hound made of dark smoke, glowing violet eyes, its edges dissolving into mist, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Wraith Knight: `intro/wraith-knight.png`

```
an undead spectral knight in rusted dark armor and a tattered cloak, ghostly blue-violet flame inside the helmet, broken sword, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Shade Wisp: `intro/shade-wisp.png`

```
a small flickering dark wisp, a dark-violet flame with a pale glowing core and a wispy tail, floating, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Creeping Shade: `intro/creeping-shade.png`

```
a low crawling shadow creature with long thin arms dragging on the ground and white pinpoint eyes, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

### Hollow Shade: `intro/hollow-shade.png`

```
the hollow silhouette of a lost adventurer with a backpack, outlined in faint violet light, empty and dark inside, dramatic close-up action portrait, lunging toward the viewer, roaring, three-quarter front view, dynamic pose, strong rim lighting, filling the frame, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

## 3. The dragon, seen from behind

Files go in `assets/dragons/lane/`, 768 px or larger. Most specific first, the game looks for:

1. `<element>-young-<elemental|physical>-<guardian|raider|mystic>.png`: one Young form's own (Young, Dragon and Ancient all use it)
2. `<element>-<stage>-<guardian|raider|mystic>.png`: one drake form's own
3. `<element>-<stage>.png`: the stage's shared one

Done: every hatchling, every drake form (water's three share one), and all six water Young forms.

### The method that works: edit the front art

Prompting "from behind" from scratch keeps giving the front. Editing the front art doesn't:

1. Open the dragon's front art (the file in the table below) in Midjourney's editor.
2. Edit prompt: `from behind --ar 1:1`. If a wing goes missing: `this but with both wings`.
3. Dark or black dragons: add `on a plain white background` (black on black can't be cut out).

Fallback: drag a back-view image in as the Image Prompt, the front art as Omni Reference at
strength about 40, and use `--iw 2 --v 7`.

### Young forms still to do (24)

A step-by-step checklist with the exact file to open, prompt and save name for each: `docs/YOUNG_BACK_VIEWS.md`.

Front art is `assets/dragons/<element>/young/<elemental|physical>-<form>.png`; save the edit
as `<element>-young-<elemental|physical>-<form>.png`.

| Element | Form | Elemental | Physical |
|---|---|---|---|
| Fire | raider (Flame) | Inferno | Volcanic |
| Fire | mystic (Smoke) | Ashen | Cinderfang |
| Fire | guardian (Magma) | Lava | Obsidian |
| Earth | guardian (Stone) | Ironhide | Mountain |
| Earth | raider (Thorn) | Briar | Venomroot |
| Earth | mystic (Crystal) | Gem | Prism |
| Light | mystic (Radiant) | Guardian | Solar |
| Light | raider (Stormlight) | Star | Tempest |
| Light | guardian (Sacred) | Judgment | Seraph |
| Dark | raider (Shadow) | Night | Voidstep |
| Dark | guardian (Blood) | Bloodfang | Vampiric |
| Dark | mystic (Curse) | Hex | Reaper |

Short on time? One shared `<element>-young.png` per element covers every form that has no file of its own.

Optional: water's drake forms each get their own like the others
(`water-drake-guardian.png`, `water-drake-raider.png`, `water-drake-mystic.png`, from
`assets/dragons/water/drake/<form>.png`).

Optional attack poses (same file name plus a suffix): edit with one of these:

- `-claw`: `from behind, rearing up and slashing forward with one claw`
- `-tail`: `from behind, mid tail-sweep, tail swinging wide across the bottom`
- `-breath`: `from behind, head thrown forward, breathing <element> breath away from the camera`

## 4. Lane backgrounds

1080 x 1200 (`--ar 9:10`), no transparency, `assets/backgrounds/lane/<floor>-<n>.png`. The path runs
from the top of the picture to the bottom. These keep the bottom third and the middle plain, because the dragon and
the enemies stand there.

**`light-1.png`**

```
top-down three-quarter view of a wide path through a sunlit flower meadow, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`light-2.png`**

```
top-down three-quarter view of a wide path through crumbling dawn-lit marble ruins, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`light-3.png`**

```
top-down three-quarter view of a wide path through a glimmering forest of pale glowing trees, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`light-4.png`**

```
top-down three-quarter view of a wide path through a radiant golden shrine courtyard, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`water-1.png`**

```
top-down three-quarter view of a wide path through shallow tide pools on a rocky shore, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`water-2.png`**

```
top-down three-quarter view of a wide path through a vibrant coral reef seabed, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`water-3.png`**

```
top-down three-quarter view of a wide path through sunken stone halls flooded with blue light, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`water-4.png`**

```
top-down three-quarter view of a wide path through a twisting labyrinth of giant kelp, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`earth-1.png`**

```
top-down three-quarter view of a wide path through a mossy forest hollow, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`earth-2.png`**

```
top-down three-quarter view of a wide path through a narrow granite mountain pass, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`earth-3.png`**

```
top-down three-quarter view of a wide path through a cave full of glowing crystals, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`earth-4.png`**

```
top-down three-quarter view of a wide path through warrens of giant tree roots underground, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`fire-1.png`**

```
top-down three-quarter view of a wide path through smouldering ember fields with glowing cracks, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`fire-2.png`**

```
top-down three-quarter view of a wide path through black cinder wastes under red skies, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`fire-3.png`**

```
top-down three-quarter view of a wide path through a cavern of magma rivers, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`fire-4.png`**

```
top-down three-quarter view of a wide path through an ancient ashen dwarven forge, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`dark-1.png`**

```
top-down three-quarter view of a wide path through a misty gloom marsh with dead trees, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`dark-2.png`**

```
top-down three-quarter view of a wide path through shadowy woods with violet fog, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`dark-3.png`**

```
top-down three-quarter view of a wide path through haunted ruined castle halls, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

**`dark-4.png`**

```
top-down three-quarter view of a wide path through a cracked void rift full of floating rocks and stars, the path running straight from the top of the image to the bottom toward the viewer, strong depth and perspective, open plain ground in the bottom third and down the middle, rich detail only along the edges, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game battle background, no characters --ar 9:10 --style raw --v 7 --no text, characters, creatures, people, frame
```

## 4b. Scrolling path (the dragon walking on between stages)

Two images per floor let the ground really scroll under the dragon when it walks on to
the next stage (today the still background zooms instead). The game tilts the ground
strip into perspective itself, so draw it **flat, straight from above**.

- **Ground strip**, 1024 x 2048 (`--ar 1:2 --tile`), `assets/backgrounds/scroll/<floor>-ground.png`.
  It must repeat top to bottom without a seam: `--tile` does that. The path runs straight
  down the middle, the same width all the way. Check the seam by stacking two copies.
- **Horizon**, `--ar 16:9`, then **Upscale (Subtle)** so it stays sharp: `assets/backgrounds/scroll/<floor>-horizon.png`.
  The game paints it behind the whole fight, so it is the scenery beside the path as well as
  the far end where enemies come over the crest. "Wide landscape view at ground level" works;
  "seen from behind and above" gives floating dioramas.

Use the same `--sref` as the rest of the set. No characters or creatures in either.

### Light: `light-ground.png` and `light-horizon.png`

```
seamless tileable texture, view straight down from directly above, a pale sun-bleached flagstone path running vertically from the top edge to the bottom edge through the middle of the image, the same width all the way, lush flower meadow grass with daisies, little white stones and patches of clover along both sides, open plain ground down the middle third, detail only along the left and right edges, flat even lighting, no perspective, no horizon, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game background texture --ar 1:2 --tile --style raw --v 7 --no text, characters, creatures, people, frame, sky, horizon, cast shadows
```

```
wide landscape view at ground level looking down a pale sun-bleached flagstone path that runs from the bottom center straight away into the distance and over a gentle hill crest in the middle of the image, lush flower meadow grass with daisies, little white stones and patches of clover on both sides reaching to the left and right edges, golden morning sky with soft clouds, distant white marble ruins and a glowing shrine on far hills, strong depth and perspective, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game battle background --ar 16:9 --style raw --v 7 --no text, characters, creatures, people, frame
```

### Water: `water-ground.png` and `water-horizon.png`

```
seamless tileable texture, view straight down from directly above, a path of wet packed sand with scattered shells and pebbles running vertically from the top edge to the bottom edge through the middle of the image, the same width all the way, shallow turquoise tide pools, starfish, sea-glass rocks and tufts of seagrass along both sides, open plain ground down the middle third, detail only along the left and right edges, flat even lighting, no perspective, no horizon, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game background texture --ar 1:2 --tile --style raw --v 7 --no text, characters, creatures, people, frame, sky, horizon, cast shadows
```

```
the far end of a path of wet packed sand with scattered shells and pebbles climbing over a low hill crest into the distance, seen from behind and above, the path entering from the bottom center and narrowing to the crest in the middle of the image, shallow turquoise tide pools, starfish, sea-glass rocks and tufts of seagrass on both sides, sparkling ocean horizon, sea stacks, a distant coral-pink lighthouse ruin, bright sky in the top half, the bottom edge plain path ground, strong depth and perspective, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game battle background --ar 9:5 --style raw --v 7 --no text, characters, creatures, people, frame
```

### Earth: `earth-ground.png` and `earth-horizon.png`

```
seamless tileable texture, view straight down from directly above, a packed brown dirt path with small stones running vertically from the top edge to the bottom edge through the middle of the image, the same width all the way, thick moss, ferns, twisting tree roots and mushrooms along both sides, open plain ground down the middle third, detail only along the left and right edges, flat even lighting, no perspective, no horizon, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game background texture --ar 1:2 --tile --style raw --v 7 --no text, characters, creatures, people, frame, sky, horizon, cast shadows
```

```
the far end of a packed brown dirt path with small stones climbing over a low hill crest into the distance, seen from behind and above, the path entering from the bottom center and narrowing to the crest in the middle of the image, thick moss, ferns, twisting tree roots and mushrooms on both sides, deep green forest canopy with light shafts, distant granite cliffs and a mountain pass in the top half, the bottom edge plain path ground, strong depth and perspective, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game battle background --ar 9:5 --style raw --v 7 --no text, characters, creatures, people, frame
```

### Fire: `fire-ground.png` and `fire-horizon.png`

```
seamless tileable texture, view straight down from directly above, a cracked black basalt path with thin glowing orange lava seams running vertically from the top edge to the bottom edge through the middle of the image, the same width all the way, smouldering ember fields, ash drifts, small lava pools and charred rocks along both sides, open plain ground down the middle third, detail only along the left and right edges, flat even lighting, no perspective, no horizon, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game background texture --ar 1:2 --tile --style raw --v 7 --no text, characters, creatures, people, frame, sky, horizon, cast shadows
```

```
the far end of a cracked black basalt path with thin glowing orange lava seams climbing over a low hill crest into the distance, seen from behind and above, the path entering from the bottom center and narrowing to the crest in the middle of the image, smouldering ember fields, ash drifts, small lava pools and charred rocks on both sides, red smoky sky, a distant erupting volcano and rivers of magma glowing on the horizon in the top half, the bottom edge plain path ground, strong depth and perspective, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game battle background --ar 9:5 --style raw --v 7 --no text, characters, creatures, people, frame
```

### Dark: `dark-ground.png` and `dark-horizon.png`

```
seamless tileable texture, view straight down from directly above, an old broken cobblestone path running vertically from the top edge to the bottom edge through the middle of the image, the same width all the way, murky violet bog water, dead twisted roots, pale glowing mushrooms and drifting purple fog along both sides, open plain ground down the middle third, detail only along the left and right edges, flat even lighting, no perspective, no horizon, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game background texture --ar 1:2 --tile --style raw --v 7 --no text, characters, creatures, people, frame, sky, horizon, cast shadows
```

```
the far end of an old broken cobblestone path climbing over a low hill crest into the distance, seen from behind and above, the path entering from the bottom center and narrowing to the crest in the middle of the image, murky violet bog water, dead twisted roots, pale glowing mushrooms and drifting purple fog on both sides, night sky with a huge pale moon, distant ruined castle towers and dead trees in silhouette in the top half, the bottom edge plain path ground, strong depth and perspective, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game battle background --ar 9:5 --style raw --v 7 --no text, characters, creatures, people, frame
```

## 4d. Scenery layers: walking toward each zone's landmark

The fight's background is built from layers that move like a real view (`src/idle/ui/LaneScenery.tsx`).
Each zone has a landmark straight ahead: small on the horizon at the zone's first stage, towering
by its Zone Guardian. On to the next zone, it slides past and the next one shows in the
distance. Hills and trees beside the path pass by on every stage. All optional: until a floor
has them, its horizon painting slowly pushes in instead. Files go in `assets/backgrounds/scenery/`:

- `<floor>-sky.jpg`: the far backdrop, 16:9, then Upscale (Subtle). **Nothing in the middle**
  (the landmark stands there). Low horizon line.
- `<floor>-landmark-<1-6>.png`: one per zone, in zone order. Square cut-out on white, the
  whole landmark in frame with its base near the bottom.
- `<floor>-flanks.png`: trees and rocks on both sides with an empty middle for the path.
  Cut-out on white, 2:1.

Do one floor's set first (sky, flanks, landmark 1) so we can tune the look, then the rest.

Done: the whole water set (sky, flanks, all six landmarks); the whole light set; the whole earth set; the whole fire set. Pale landmarks (a white waterfall, a white spire) cut out cleanly only "on a plain solid charcoal-black background". A missing landmark (null) shows the sky alone. The flanks image is cut at the gap between its two clumps and the halves moved apart, so the middle stays clear for the path.

**Sky** (swap in the floor's line below):
```
wide landscape view at ground level, <SKY>, wide open empty plain in the middle with nothing standing in it, low horizon line in the lower third of the image, strong depth and atmospheric perspective, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, game battle background --ar 16:9 --style raw --v 7 --no text, characters, creatures, people, frame, buildings, towers, path
```
- light: `golden morning sky with soft clouds, rolling green meadow hills fading into the far distance`
- water: `bright sky over a sparkling calm ocean, sea stacks and misty islands far away on both sides`
- earth: `hazy sky over deep green forested valleys, granite mountains far away on both sides`
- fire: `smoky red-orange sky, black volcanic plains with glowing lava cracks, distant ash-grey peaks on both sides`
- dark: `deep violet night sky with a huge pale moon, black marshland and dead forests fading into mist on both sides`

**Flanks** (swap in the floor's line):
```
<FLANKS> standing on the far left and far right edges of the image, a wide empty gap in the middle third, seen at ground level, framing a path, full height of each clump in frame, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 2:1 --style raw --v 7 --no text, characters, creatures, people, frame, sky, path, ground in the middle
```
- light: `two clumps of flowering trees, white standing stones and tall grass`
- water: `two clusters of sea-worn rocks with seagrass, shells and small palm trees`
- earth: `two clumps of huge mossy trees with twisting roots, ferns and boulders`
- fire: `two clusters of jagged black basalt rocks with glowing lava cracks and charred dead trees`
- dark: `two clumps of crooked dead trees with hanging moss, broken gravestones and violet mist` (on white is fine: they're dark)

**Landmarks** (one prompt, swap in the landmark):
```
<LANDMARK>, a single landmark seen from the ground straight ahead, the whole structure in frame, centered, standing on a small patch of ground at the bottom, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, characters, creatures, people, frame, sky, scenery
```

| Floor | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Light | Sunlit Meadow: `a colossal ancient oak tree covered in golden blossoms` | Dawn Ruins: `a ruined white marble archway with broken columns, lit by sunrise` | Glimmer Wood: `a towering tree made of glowing crystal leaves` | Radiant Shrine: `a golden domed shrine on a stepped stone platform, beams of light` | Prism Falls: `a tall waterfall pouring over cliffs, rainbow prisms in the spray` | Halo Spire: `a tall slender white spire with a glowing ring of light floating around its tip` |
| Water | Tide Pools: `a ruined coral-pink lighthouse on a rocky islet` | Coral Reach: `a giant arch of bright coral rising out of shallow water` | Sunken Halls: `a half-sunken temple colonnade with green copper domes` | Kelp Labyrinth: `a towering stone gate wrapped in giant kelp` | Pearl Grotto: `a huge open clam shell holding a glowing pearl, in a sea cave mouth` | Abyssal Trench: `the colossal skeleton of a sea serpent arching out of dark water` |
| Earth | Mossy Hollow: `a gigantic hollow tree stump with a glowing doorway` | Granite Pass: `two towering granite cliffs forming a narrow mountain pass` | Crystal Caves: `a cave mouth in a rock hill bristling with huge purple crystals` | Root Warrens: `an enormous dome of tangled giant roots` | Quarry of Giants: `a giant half-carved stone statue of a kneeling warrior in a quarry` | Heartstone Deep: `a tall standing monolith with a glowing red heart-shaped stone at its center` |
| Fire | Ember Fields: `a smoking volcano with glowing lava streams` | Cinder Wastes: `a charred broken stone watchtower, embers drifting` | Magma Rivers: `a black basalt bridge over a falls of glowing lava` | Ashen Forge: `a colossal dwarven forge chimney belching fire and smoke` | Phoenix Roost: `a tall rock pinnacle crowned with a blazing nest` | Caldera Throne: `a giant throne carved into the rim of a volcanic crater, lava glowing behind it` |
| Dark | Gloom Marsh: `a huge crooked dead tree hung with glowing lanterns` | Shade Woods: `a gate of twisted black thorns between dark trees` | Wraith Halls: `a ruined gothic cathedral with broken spires and ghostly windows` | Void Rift: `floating broken rocks around a glowing purple rift in the air` | Umbral Keep: `a spiky black castle keep with violet lit windows` | Night's End: `a colossal black citadel under a huge pale moon` |

## 5. Effects

Ask for a black background: effects are used as glows, so black removes cleanly (or is added as "screen" blend).

**Breath pointing up (`assets/effects/breath-up/<element>.png`, `--ar 1:4`):**

```
a stream of <element> dragon breath shooting straight upward from the bottom edge, widening as it rises, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, glowing VFX, isolated on a pure black background --ar 1:4 --style raw --v 7 --no text, dragon, character, frame
```

Element words that work: fire (orange-red flame), water (rushing blue water jet), earth (stream of rocks and green dust), light (golden-white beam), dark (violet-black smoke).

**Claw slash (256 px):**

```
three bright parallel claw slash marks, glowing white-gold streaks, motion energy, game VFX, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a pure black background --ar 1:1 --style raw --v 7 --no text, hand, character
```

**Tail sweep (`--ar 2:1`):**

```
a wide sweeping arc of motion energy, curved swoosh trail, game VFX, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a pure black background --ar 2:1 --style raw --v 7 --no text, character
```

**Enemy defeated puff (one frame; make 4 to 6 with Vary (Subtle) for the sequence):**

```
a cartoon puff of smoke and sparkles bursting outward, defeat effect, game VFX, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a pure black background --ar 1:1 --style raw --v 7 --no text, character
```

## 6. Sounds

Midjourney only makes pictures. For `introSting.wav` and `bossRoar.wav`, a sound library
(Freesound, Zapsplat) or an AI sound tool works: search "short fantasy sting" and "monster
roar".

## 7. The Hoard

See section 7 of `ART_NEEDED.md` for files and sizes.

**Hoard cave background (`assets/hoard/hoard-cave.png`, `--ar 9:10`):**

```
the inside of a vast dragon's treasure cave, warm golden light, ancient stone pillars and arches, dark edges, a wide empty flat stone floor in the bottom half and the center where the treasure pile will go, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, game background, no characters --ar 9:10 --style raw --v 7 --no text, treasure, gold, coins, characters, creatures
```

**Gold pile, one per size (`assets/hoard/pile-<n>.png`, `--ar 8:5`):** swap in each size from the table. Use
`--sref` from your first pile so they match, and keep the base of the pile at the bottom edge.

```
<size>, a heap of shining gold coins, goblets and small treasures, a few gemstones mixed in, front view, base of the pile sitting flat on the bottom edge, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, isolated on a plain solid white background --ar 8:5 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

| File | Size words |
|---|---|
| `pile-0.png` | a few scattered gold coins on the floor |
| `pile-1.png` | a small scatter of gold coins in a low little heap |
| `pile-2.png` | a glittering knee-high heap of gold coins |
| `pile-3.png` | a mound of gold coins as tall as a person |
| `pile-4.png` | a golden hill of coins with a crown and chalices poking out |
| `pile-5.png` | a huge rolling dune of gold coins and treasures |
| `pile-6.png` | a towering mountain of gold coins, crowns, swords and chests |
| `pile-7.png` | an endless sea of gold coins and treasure stretching the whole width |

**Jewel icons (`assets/hoard/jewel-<name>.png`, 256 px):**

**`jewel-ruby.png`**

```
a deep red cushion-cut ruby, a single faceted gemstone, game item icon, bright sparkle highlight, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, centered, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**`jewel-topaz.png`**

```
a golden-yellow cushion-cut topaz, a single faceted gemstone, game item icon, bright sparkle highlight, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, centered, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**`jewel-emerald.png`**

```
a vivid green emerald-cut emerald, a single faceted gemstone, game item icon, bright sparkle highlight, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, centered, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**`jewel-sapphire.png`**

```
a deep blue oval sapphire, a single faceted gemstone, game item icon, bright sparkle highlight, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, centered, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**`jewel-amethyst.png`**

```
a rich purple amethyst, a single faceted gemstone, game item icon, bright sparkle highlight, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, centered, isolated on a plain solid white background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```

**`jewel-diamond.png`**

```
a brilliant round-cut sparkling diamond, a single faceted gemstone, game item icon, bright sparkle highlight, stylized painterly fantasy mobile game art, bold readable silhouette, rich saturated colors, soft cel shading, crisp clean edges, centered, isolated on a plain solid charcoal-black background --ar 1:1 --style raw --v 7 --no text, watermark, signature, frame, border, cast shadow, ground, scenery
```


### 4c. Landmarks beside the path (per floor)

Rocks, trees and the like that stand beside the path and pass by as the dragon
flies to the next fight. One object per image, whole, on plain white (it gets
cut out), seen from slightly above and in front, like the path. Make 3 to 5 per
floor; put them in the Art Inbox.

Light:
```
single large mossy grey boulder with daisies and grass tufts at its base, seen from slightly above and in front, isolated object on a plain pure white background, whole object in frame with space around it, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading --ar 1:1 --style raw --v 7 --no ground, shadow on background, text, characters, frame
```
```
single small leafy oak tree with a round sunlit crown, seen from slightly above and in front, isolated object on a plain pure white background, whole tree in frame with space around it, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading --ar 2:3 --style raw --v 7 --no ground, shadow on background, text, characters, frame
```
```
single broken ancient white stone pillar overgrown with ivy and flowers, seen from slightly above and in front, isolated object on a plain pure white background, whole object in frame with space around it, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading --ar 2:3 --style raw --v 7 --no ground, shadow on background, text, characters, frame
```

Other floors, same wording with the object swapped: Water (coral-crusted rock,
driftwood arch, tall seashell spire), Earth (huge mushroom, moss-covered stump,
crystal cluster), Fire (cracked basalt spire with lava seams, charred dead tree,
smouldering obsidian rock), Dark (twisted dead tree, cracked gravestone, glowing
violet crystal).

## 8. Sprite sheet frames (frame animation)

What's needed and how they're used is in `ART_NEEDED.md` section 8. The hard
part is keeping the creature **identical** from frame to frame. Midjourney
redraws everything each time, so use one of these, best first:

1. **Vary (Region) on one picture (most consistent).** Start from the creature's
   lane sprite (or the dragon-from-behind picture). For each frame, open it in the
   editor, paint over only the parts that move (legs, the slime's body outline,
   an arm, the tail) and prompt the pose, e.g. `left leg stepping forward`,
   `body squashed flat, about to jump`, `right arm raised high, claws spread`.
   Everything you don't paint stays exactly the same, so the frames line up.
2. **Omni Reference for each pose.** Prompt the pose with the sprite as
   `--oref <URL> --ow 250` and the same `--sref`, e.g.
   `full body game sprite of [creature], [pose], walking toward the camera, plain white background, centered, soft painted style --oref <URL> --ow 250 --sref <URL> --v 7 --style raw`.
   Re-roll until the face, colours and markings match; reject any that drift.
3. **A whole strip at once (quick, hit and miss).** `sprite sheet of [creature],
   4 frames in a row, walk cycle toward the camera, same character in every
   frame, evenly spaced, plain white background, game animation frames --ar 4:1
   --oref <URL> --ow 200 --sref <URL> --v 7 --style raw`. Keep it only if all four
   frames are the same creature at the same size; I split it with `--grid 4x1`.

Poses to ask for, per frame:

- **Enemy walk (4):** `stepping forward with its left foot`, `feet together, mid-stride`,
  `stepping forward with its right foot`, `feet together, mid-stride` (frames 2 and 4 can be
  the same picture). **Slimes:** `squashed wide and flat`, `stretched tall, springing up`,
  `in the air, round`, `landing, slightly squashed`.
- **Enemy attack (3 to 4):** `crouched back, winding up to pounce`, `lunging forward, stretched
  out`, `biting / striking, mouth open`, `recovering, back on its feet`.
- **Dragon from behind, idle (4):** `seen from behind, chest and wings slightly raised, breathing in`,
  `... wings at their highest`, `... breathing out, wings lowering`, `... wings at rest`.
- **Dragon claw (4):** `seen from behind, right arm raised high, claws spread`, `... swiping
  down and across`, `... arm across its body, follow-through`, `... settling back`.
- **Dragon tail (4):** `seen from behind, tail swung far to the left`, `... tail sweeping
  behind`, `... tail swung far to the right`, `... tail coming back`.
- **Dragon breath (4):** `seen from behind, head pulled back, chest swelling`, `... chest
  full, head rising`, `... head thrust forward, mouth wide open (no fire)`, `... head lowering`.
  The game draws the flames, so ask for **no fire** in these.

## 8b. Dragon walk (the dragon from behind, walking in place)

The dragon in the fight is seen from behind. A short looping clip of it
**walking in place** (like on a treadmill) turns into a sprite sheet that plays
all the time (`node scripts/animate-enemy.js --dragon`); the game's lunges, claw
swipes and hit flash stay on top. A form without a clip keeps its still picture.

**Start picture:** the dragon's back-view picture on a plain background (for
the hatchlings these are ready in `Art Inbox/Dragon walk/<key> start.png`: dark
grey, the Dark hatchling on white). Upload it as the starting frame.

**Settings:** Animate → Manual, **Low motion**, **Loop** on. Start the prompt
with the dragon's key so the download's name carries it. Of the four, keep the
one that walks evenly and never turns; the others can go.

Prompt (swap the key and "baby dragon" for drakes, "young dragon" for Young forms). The first, softer prompt ("seen from behind, walks forward in place") let three of five hatchlings turn sideways and show their face; this one keeps the camera behind:

```
fire-hatchling: seen only from directly behind, the baby dragon walks away from the camera in place, a steady walking cycle, its legs stepping one after another, body bobbing gently with each step, tail swaying behind it, the camera stays directly behind it the whole time, we only ever see its back and the back of its head, it never turns its head or body, never shows its face or its side, does not sit down, does not move forward, the plain background stays plain and empty, no ground, no shadow --motion low --loop
```

The clip follows the picture: a back view whose head is turned to show the face (the water hatchling) or that sits side-on (the dark hatchling) turns sideways in every clip, whatever the prompt. Remake such a picture first (section 3 method, edit prompt `seen from directly behind, walking away from the camera on all four legs, mid-step, the back of its head toward us, face and eyes not visible, both wings folded on its back, tail trailing behind it, plain solid dark grey background --ar 1:1`; white background for dark dragons), swap it in as the lane picture, and animate that.

Keys: `fire-hatchling`, `water-hatchling`, `earth-hatchling`, `light-hatchling`,
`dark-hatchling`; then the drake forms (`fire-drake-guardian`, `-raider`,
`-mystic`, per element) and Young forms (`water-young-elemental-guardian` ...),
as named in `src/constants/laneArt.ts`.

Build: drop the .mp4s in a folder, then
`node scripts/animate-enemy.js --dragon --inbox "<folder>"`. A dark dragon on
the dark-grey background needs a tight cut (`--soft 6 --hard 18`, or its dark
scales go see-through); a blue or icy one needs `--keep-cool` (the shadow pass
eats bluish edges).

## 9. Title key art (the opening screen)

One portrait painting behind the logo on the title screen (`ui/IntroFlow.tsx`,
`TITLE_ART`; until it lands, comic panel 2 stands in). The logo sits in the
upper middle and the buttons in the lower third, so keep the upper middle
open and the bottom dark. It is drawn full screen and drifts slowly, so leave
some margin on every side.

```
epic fantasy mobile game title illustration, a single glowing dragon egg resting on an ancient stone pedestal deep inside a vast dark vault cavern, a huge shadowy elder dragon coiled in the darkness high above watching over it, soft violet and warm gold light spilling from fine cracks in the egg, floating embers and dust motes, tall stone arches with faintly glowing runes, wide open dark space in the upper middle of the image, darker foreground at the bottom, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, cinematic lighting --ar 9:16 --style raw --v 7 --no text, letters, logo, watermark, people, frame
```

Variant (the five eggs instead of one):

```
epic fantasy mobile game title illustration, five dragon eggs on ancient stone pedestals in a half circle deep inside a vast dark vault cavern, one egg of fire, one of water, one of moss and stone, one of pale gold light, one of shadow and violet crystal, each glowing softly in its own color, a huge shadowy elder dragon coiled in the darkness high above watching over them, floating embers and dust motes, wide open dark space in the upper middle of the image, darker foreground at the bottom, stylized painterly fantasy mobile game art, rich saturated colors, soft cel shading, cinematic lighting --ar 9:16 --style raw --v 7 --no text, letters, logo, watermark, people, frame
```

Upload it as is (no cutting needed); it becomes `assets/title/title-art.jpg`
(about 1200 px wide, JPEG).
