# Art needed: the battle lane, enemy intros and the Hoard

**Midjourney prompts for every image below are in
[`MIDJOURNEY_PROMPTS.md`](MIDJOURNEY_PROMPTS.md)**, with tips for keeping the set
consistent and for getting transparent backgrounds.

The battle is now a lane: the dragon sits at the bottom of the stage and the
enemies march down toward it, the stage boss at the back. Enemy intros play
the first time each enemy appears. Everything works today with the current
art (side-view sprites); this is the list of images that would make it look
right. Send any subset: each file is used as soon as it's wired in, and
anything missing keeps the current art.

**Wiring:** put the file at the path given and add one line for it to
`src/constants/laneArt.ts` (enemy sprites and intro portraits) or
`src/constants/hoardArt.ts` (the Hoard), or send the files and I'll wire them in.

**Cutting out and sizing:** `node scripts/art-fit.js <in.png> <out.png> --size 768`
removes a plain white background (`--bg black` for a black one, `--bg none` if
it's already transparent; the default, `auto`, detects any plain color) and fits the figure to the rules below. `--shadow 0.6` also clears a drop shadow low in the picture (`--shadow-chroma 70` for a tinted one), and `--holes 3000` clears background trapped between a wing and a leg, and `--islands 0.02` drops loose bits (bubbles, fish, debris). For outlined art with faint streaks or haze in the background, `--soft 60 --hard 100` clears it (the dark outline stops the flood). Done so far:
`granite-brute.png`, `quartz-stag.png`, `cute-earth-critter.png`, `cute-earth-boss.png`, `cute-light-critter.png`, `cute-fire-critter.png`, `cute-light-boss.png`, `cute-fire-boss.png`, `cute-water-critter.png`, `cute-dark-critter.png`, `aurora-warden.png`, `coral-golem.png`, `magma-colossus.png`, `shadow-demon-lord.png`, `cute-water-boss.png`, `cute-dark-boss.png`, `bouncy-slime.png`, `sky-manta.png`, `tidecaller-serpent.png`, `deepmaw-angler.png` (lane), and every floor's horizon (`assets/backgrounds/scroll/<floor>-horizon.jpg`, cropped to 3:2 and 1050 px wide) and `fire-hatchling.png`, `water-hatchling.png`, `earth-hatchling.png`, `light-hatchling.png`, `dark-hatchling.png`, `fire-drake.png`, `water-drake.png`, `fire-drake-guardian/raider/mystic.png`, `dark-drake-guardian/raider/mystic.png`, `water-young-<physical|elemental>-<guardian|raider|mystic>.png` (all six), `earth-drake-guardian/raider/mystic.png`, `light-drake-guardian/raider/mystic.png` (the dragon from behind, in `laneDragonArt`).

## General rules (all images)

- PNG with a **transparent background**, square canvas.
- The figure **centered**, filling about **85% of the canvas height**.
- **Feet (or lowest point) touching the bottom**, with about 4% margin below.
  The game lines up every sprite by its feet.
- No shadow under the figure: the game draws one.
- Painted style to match the current enemy and dragon art.
- Sizes below are the minimum; 2x is welcome.

## 1. Lane enemy sprites (highest priority)

**Pose:** walking **toward the camera, seen from a little above** (a 3/4
top-down view), facing the dragon below. Mid-stride, weight forward, a little
menacing. They're drawn from about 40 px (far up the lane) to about 160 px
(right in front of the dragon) tall on a phone, so the silhouette must read
when small: bold shapes, clear contrast.

**Folder:** `assets/enemies/lane/`

| # | File name (`<key>.png`) | Enemy | Floor(s) | Role | Big? |
|---|---|---|---|---|---|
| 1 | `gleam-moth.png` | Gleam Moth | Light | Regular | 512 px |
| 2 | `dawn-sentinel.png` | Dawn Sentinel | Light | Zone Guardian (Light) | 768 px |
| 3 | `sunmane-lion.png` | Sunmane Lion | Light | Zone Guardian (Light) | 768 px |
| 4 | `ruin-knight.png` | Ruin Knight | Light, Dark | Zone Guardian (Earth, Dark) | 768 px |
| 5 | `willow-wisp.png` | Willow Wisp | Light | Zone Guardian (Light) | 768 px |
| 6 | `bouncy-slime.png` | Bouncy Slime | Light, Water | Regular | 512 px |
| 7 | `aurora-warden.png` | Aurora Crown Warden | Light | Stage boss (Light) | 768 px |
| 8 | `tidecaller-serpent.png` | Tidecaller Serpent | Water | Zone Guardian (Water) | 768 px |
| 9 | `deepmaw-angler.png` | Deepmaw Angler | Water | Zone Guardian (Water) | 768 px |
| 10 | `sky-manta.png` | Sky Manta | Water | Zone Guardian (Water) | 768 px |
| 11 | `coral-golem.png` | Coral Golem | Water | Stage boss (Water) | 768 px |
| 12 | `crag-tortoise.png` | Crag Tortoise | Earth | Regular | 512 px |
| 13 | `quartz-stag.png` | Quartz Stag | Earth | Regular | 512 px |
| 14 | `briar-boar.png` | Briar Boar | Earth | Zone Guardian (Earth) | 768 px |
| 15 | `granite-brute.png` | Granite Brute | Earth | Stage boss (Earth); Zone Guardian (Earth) | 768 px |
| 16 | `cinder-hound.png` | Cinder Hound | Fire | Regular | 512 px |
| 17 | `ashwing-phoenix.png` | Ashwing Phoenix | Fire | Zone Guardian (Fire) | 768 px |
| 18 | `rift-chimera.png` | Rift Chimera | Fire | Zone Guardian (Fire, Dark) | 768 px |
| 19 | `magma-colossus.png` | Magma Colossus | Fire | Stage boss (Fire); Zone Guardian (Fire) | 768 px |
| 20 | `void-wretch.png` | Void Wretch | Dark | Regular | 512 px |
| 21 | `gloom-hound.png` | Gloom Hound | Dark | Regular | 512 px |
| 22 | `wraith-knight.png` | Wraith Knight | Dark | Regular | 512 px |
| 23 | `shade-wisp.png` | Shade Wisp | Dark | Regular | 512 px |
| 24 | `creeping-shade.png` | Creeping Shade | Dark | Regular | 512 px |
| 25 | `hollow-shade.png` | Hollow Shade | Dark | Regular | 512 px |
| 26 | `shadow-demon-lord.png` | Shadow of the First Demon Lord | Dark | Stage boss (Dark); Zone Guardian (Dark) | 768 px |

Optional, per enemy, if you want more life in the march:
`<key>-walk2.png` (the other step of the walk cycle; the game alternates the two)
and `<key>-hit.png` (recoiling from a hit).

### Floor 1 critters (the Hatchling's cute slimes)

Same pose rules, rounder and friendlier. **Folder:** `assets/enemies/lane/`

| File name | Enemy | Size |
|---|---|---|
| `cute-light-critter.png` | Glow Slime | 384 px |
| `cute-light-boss.png` | Big Glow Slime | 512 px |
| `cute-water-critter.png` | Drip Slime | 384 px |
| `cute-water-boss.png` | Big Drip Slime | 512 px |
| `cute-earth-critter.png` | Moss Slime | 384 px |
| `cute-earth-boss.png` | Big Moss Slime | 512 px |
| `cute-fire-critter.png` | Ember Slime | 384 px |
| `cute-fire-boss.png` | Big Ember Slime | 512 px |
| `cute-dark-critter.png` | Gloom Slime | 384 px |
| `cute-dark-boss.png` | Big Gloom Slime | 512 px |

## 2. Intro portraits (second priority)

The splash that names a new enemy. **Pose:** dramatic, filling the frame:
the enemy lunging, roaring, or rearing up, from the front or 3/4 front. May be
cropped at the waist for big ones. **1024 x 1024 px**, transparent
background. **Folder:** `assets/enemies/intro/`, same file names as the lane
sprites.

Start with the bosses and Zone Guardians (they get the big card):
`dawn-sentinel.png` (Dawn Sentinel), `sunmane-lion.png` (Sunmane Lion), `ruin-knight.png` (Ruin Knight), `willow-wisp.png` (Willow Wisp), `aurora-warden.png` (Aurora Crown Warden), `tidecaller-serpent.png` (Tidecaller Serpent), `deepmaw-angler.png` (Deepmaw Angler), `sky-manta.png` (Sky Manta), `coral-golem.png` (Coral Golem), `briar-boar.png` (Briar Boar), `granite-brute.png` (Granite Brute), `ashwing-phoenix.png` (Ashwing Phoenix), `rift-chimera.png` (Rift Chimera), `magma-colossus.png` (Magma Colossus), `shadow-demon-lord.png` (Shadow of the First Demon Lord).

Without a portrait, the intro uses the lane sprite (or today's sprite).

## 3. The dragon, seen from behind (third priority)

The dragon sits at the bottom of the lane **facing up it**, away from the
camera. Today it's the side-view art. Needed: a **back / rear 3/4 view**,
head turned slightly so the face shows in profile, wings half spread.

**Folder:** `assets/dragons/lane/`, **768 x 768 px**:
one per element (fire, water, earth, light, dark) per growth stage
(hatchling, drake, young): 15 files named `<element>-<stage>.png`, e.g.
`fire-drake.png`. The evolution forms keep using their color glow on top. A form can have its own: `<element>-<stage>-<guardian|raider|mystic>.png` (e.g. `fire-drake-raider.png`); a form without one uses the stage's shared file. Young forms can go one step further: `<element>-young-<physical|elemental>-<form>.png`.

Optional attack poses, same naming plus a suffix: `-claw` (swiping up the
lane), `-tail` (mid tail-sweep), `-breath` (head thrown forward, mouth open).

## 4. Lane backgrounds (fourth priority)

A path or corridor running **from the top of the picture down to the
bottom**, seen from above at a 3/4 angle, so the march reads as coming at
you. Keep the bottom third and the center column fairly plain (the dragon and
the enemies stand there); detail toward the edges. **1080 x 1200 px**, no
transparency. **Folder:** `assets/backgrounds/lane/`

Four per floor (the zones cycle through them): `<floor>-1.png` to
`<floor>-4.png` for light, water, earth, fire and dark: 20 files. Today's zone art for each
floor is listed in `ZONE_BACKGROUNDS` in `src/idle/idleVisuals.ts`, if you
want to keep the same places.

## 4b. Scrolling path (with the lane backgrounds)

For the dragon walking on between stages: per floor, a flat top-down **ground strip**
that repeats seamlessly top to bottom (1024 x 2048, `assets/backgrounds/scroll/<floor>-ground.png`)
and a **horizon cap** for the far end of the path (1080 x 600, `<floor>-horizon.png`).
Prompts: `docs/MIDJOURNEY_PROMPTS.md` section 4b. Until they exist, the still lane
background zooms toward the camera instead.

## 5. Effects (nice to have)

- **Breath pointing up** the lane, one per element: `assets/effects/breath-up/<element>.png`,
  256 x 1024 px, transparent, the flame starting at the bottom edge.
  (Today the side breath is turned on its side.)
- **Claw slash**: three bright slash marks, 256 x 256 px.
- **Tail sweep**: a wide arc, 512 x 256 px.
- **Enemy defeated**: a puff / burst, 4 to 6 frames, 256 x 256 px each.

## 6. Sounds (nice to have)

- `assets/sfx/introSting.wav`: a short sting (under 1 s) for a new enemy.
- `assets/sfx/bossRoar.wav`: a roar (about 1.5 s) for a boss, Zone Guardian
  or elite intro. Today they borrow the relic and Inferno sounds.

## 7. The Hoard (Relics → Hoard)

The treasure pile scene. Today it's drawn in code: a gold mound, coins and
gems. Painted art replaces each piece as it arrives. **Folder:**
`assets/hoard/`, wired in `src/constants/hoardArt.ts`.

- **Cave background:** `hoard-cave.png`, 1080 x 1200 px, no transparency. The
  inside of the dragon's treasure cave, with an open floor at the bottom center
  for the pile, and darker edges.
- **Gold pile, one per size:** `pile-0.png` to `pile-7.png`, 1024 x 640 px,
  transparent, the base of the pile sitting on the bottom edge. The sizes go
  with the pile's names in the game: A Few Coins, Coin Scatter, Glittering Heap,
  Treasure Mound, Golden Hill, Gilded Dune, Mountain of Gold, Sea of Gold. The
  dragon sits on top, so each pile wants a flat-ish peak in the middle.
- **Jewel icons:** `jewel-ruby.png`, `jewel-topaz.png`, `jewel-emerald.png`,
  `jewel-sapphire.png`, `jewel-amethyst.png`, `jewel-diamond.png`: 256 x 256 px,
  transparent, one faceted gem each. They're shown small (14 to 30 px) on the
  pile and in the lists, so a bold shape and a bright highlight matter most.

## 8. Sprite sheets: frame-by-frame animation (optional, any time)

Any lane enemy or the dragon from behind can get real frame animation. Without
one it keeps its still image, moved by the game's hops and sways, so add them
one creature at a time. Best first: the Floor 1 slimes (the Hatchling sees them
most) and the dragon.

**What a set is:** a few pictures of the same creature in the same spot, same
camera, same size, same lighting, plain white (or black) background, only the
pose changing. The game cuts them out, lines them up and packs them
(`scripts/pack-sheet.js`), so don't crop or move them yourself.

| Who | Animation | Frames | What the frames show |
| --- | --- | --- | --- |
| Enemy | `walk` (coming down the path, toward the camera) | 4 | step left, passing, step right, passing (slimes: squash, stretch up, airborne, land) |
| Enemy | `attack` (hopping at the dragon, plays over and over) | 3 to 4 | wind-up (crouch back), lunge (stretched forward), bite/hit, recover |
| Dragon (from behind) | `idle` (loops) | 4 | breathing: chest and wings rise, hold, fall, hold |
| Dragon | `claw` (plays once per Claw) | 4 | arm raised, swipe across, follow-through, back to idle |
| Dragon | `tail` (once per Tail Swipe) | 4 | tail cocked to one side, sweeping, past the other side, back |
| Dragon | `breath` (once per Breath; the flames are drawn by the game) | 4 | head back, chest swells, head thrust forward mouth open, back |

**Size:** frames at least 768 px square from Midjourney (the packer shrinks
them: 384 px frames for enemies, 512 px for the dragon). **Names:** put them in
the Art Inbox as `<key>-<animation>-<n>.png`, e.g. `cute-light-critter-walk-1.png`
… `-walk-4.png`, or `fire-hatchling-claw-1.png`. One picture with the frames in a
row or grid works too (say how many across and down).

Plugging in (I do this): `node scripts/pack-sheet.js assets/enemies/sheets/<key>.png <frames...> --size 384`
(dragons: `assets/dragons/sheets/<element>-<stage>.png`, `--size 512`), then one line in
`src/constants/spriteSheets.ts` naming each animation's frames and speed.
