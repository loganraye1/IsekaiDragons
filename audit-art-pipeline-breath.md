# AUDIT — Art Pipeline + Breath Animation Approach — Isekai Dragons

**Goal:** before creating breath/projectile art, understand the existing art pipeline and battle animation system so we pick the right animation APPROACH (frame sequence vs single hero image moved by code) and the right asset specs (dimensions, format, transparency, naming). The art must match the existing pipeline or it's wasted.

**This is an AUDIT — no edits. Report findings + a recommendation.** Per-element Midjourney prompts come AFTER, tuned to whatever this audit determines.

---

## Report on the following

### 1. Existing dragon art pipeline
- `src/constants/dragonArt.ts`: how the require-map / `getDragonArt()` resolver works, the folder structure (`assets/dragons/{element}/{stage}/`), and naming conventions.
- `DragonImage` component: how images are loaded/displayed, what dimensions/aspect ratios are used, how transparency is handled, any sizing/scaling props.
- Typical asset specs: image dimensions (px), format (PNG?), transparency, file size norms — whatever an existing dragon asset looks like.
- The PowerShell import script bridging the source art folder → repo structure (naming, path conventions) — so new breath assets follow the same import flow.

### 2. The battle breath mechanic + existing animation hooks
- In `BattleScreen.tsx`: how the rage breath currently surfaces — the `dragonBreathPulse` / `enemyBreathPulse` Animated.Values, the proc-glow overlays, where a breath "fires" visually right now (just a pulse/flash, no art).
- What animation primitives exist: Animated.Value transforms (translate/scale/opacity), timing/sequence. Confirm React Native Animated is the toolkit (no Lottie/particle lib unless one's present — report what's available).
- Where in the combatant JSX a breath visual would mount (the dragon side / enemy side, over the sprite, the layering/zIndex).

### 3. How a breath visual could play — report the realistic options
Given the engine, assess each approach for feasibility + effort:
- **(a) Single hero image, animated by code:** one PNG per element (a breath/projectile shape), moved/scaled/faded across the screen via the existing Animated transforms (like the lunge/pulse already does). Simplest to make (5 images) and wire (reuse existing Animated pattern).
- **(b) Frame sequence:** 3–4 PNGs per element swapped rapidly for a flipbook effect. More art (15–20 images), needs a frame-cycling timer in the component.
- **(c) Sprite sheet:** one image with frames, offset-cropped. Most efficient at runtime but needs sprite-sheet tooling RN may not have natively — report if viable.
- Report which is most compatible with the current pipeline and animation code, and the effort tradeoff. **Recommend one.**

### 4. Per-element visual context (for the prompts later)
- Confirm the 5 elements and their established palettes/identity from the existing art (fire, water, earth, dark, light) — colors, any locked aesthetic rules (the dev has prompt-engineering learnings: contained silhouette, clean transparent edges for background removal, body-material language). Report what's established so breath prompts match the dragon art's look.
- Note the element→status mapping for thematic consistency: fire→burn, water→freeze, earth→poison, dark→curse, light→blessing — the breath visual should read as its element/status.

## Output
A clear report: the art pipeline specs (dimensions/format/folders/naming), the battle animation hooks available, a RECOMMENDED animation approach (a/b/c) with effort rationale, and the per-element palette/aesthetic context. The dev will confirm the approach, then we write Midjourney prompts + exact asset specs (size, count, naming, transparency) matched to it.

## Note
Recommend the approach that's simplest to both CREATE (fewest images, clear prompts) and WIRE (reuses existing Animated patterns) for a strong first result — we can always upgrade to richer frame sequences later. Single hero image (a) is likely the sweet spot, but base the recommendation on what the audit actually finds.
