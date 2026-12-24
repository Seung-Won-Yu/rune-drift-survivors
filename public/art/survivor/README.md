# Ash & Amber prototype art

## Active files

The game loads nine battle images: `forest-ground-v1`, `forest-props-v1`, `mushroom-v1`, `hound-motion-v1`, `giant-motion-v1`, `ash-sovereign-motion-v1` and the three `hero-*-motion-v1` sheets (all WebP). A run leaves as soon as the ground, props, mushroom, hound, giant and the chosen companion have arrived; the other two companions and the sovereign follow one at a time. The outpost adds `forest-outpost-v1`, one `portrait-*-v1` and the small `companion-*-v1` figures.

- `companion-ash-v1.webp`, `companion-ember-v1.webp`, `companion-grove-v1.webp`: one standing pose each, cut from the existing `hero-*.png` atlases for the companion list, codex and rewards.
- `mushroom-v1.webp`: the mushroom row of the existing `enemies.png`, re-encoded.
- `forest-props-v1.webp`: a stone ring, pillar, rocks, a lantern and flowers cut from the repository's own `forest-camp-v1.webp` painting. No new image was generated.

The six PNG atlases named below (`hero-ash`, `hero-ember`, `hero-grove`, `player`, `enemies`, `ash-sovereign`) were the sources for those cuts. Nothing loads them any more, so they were removed from the tree on 2026-12-24, together with about 8.5 MB of every deployment. To cut from them again, restore one from history: `git checkout 5a2aed9 -- public/art/survivor/hero-ash.png`.

Two earlier lobby paintings, `forest-camp-v1.webp` and `forest-sanctuary-v2.webp`, were removed the same way on 2026-12-24 (about 540 KB). Restore one with `git checkout e1c9b21 -- public/art/survivor/forest-camp-v1.webp`. Their prompts stay, because the props and the ground come from the same work.

## Sources and history

The character sheets are generated four-pose production assets for the current chapter, not a full frame-by-frame animation pack. The environment and interface art are documented below.

- `hero-ash.png`, `hero-ember.png`, `hero-grove.png`: dedicated 1254 × 1254 RGBA companion atlases, 4 × 3. Four walk poses, four attack/cast poses, two hurt poses and two defeat poses. [Prompts and extraction provenance](./HERO-PROMPTS.md).
- `player.png` (style lab reference only, no longer loaded by the game): 1254 × 1254 RGBA, 4 × 4 atlas. The cartoon walk/attack animations occupy rows 3 and 4. The first two rows retain the pixel comparison. Original prompt and generation notes: [style lab prompt](../../../docs/design/survivor-restart/style-lab/PROMPT.md).
- `enemies.png`: 1448 × 1086 RGBA, 4 × 3 atlas. Four walking poses per row: mushroom imp, forest hound, forest brute. Generated with OpenAI image generation on 2026-09-08, referencing the player atlas for visual style. Original alpha PNG copied without raster editing.
- `ash-sovereign.png`: 1774 × 887 RGBA, 4 × 2 boss atlas. Separate walk and cast poses with a branched crown, ivory mask and burgundy mantle. [Generation and alpha-extraction prompts](./ASH-SOVEREIGN-PROMPT.md).
- The active ground uses the painted WebP below. Shadows, gems, warning shapes, weapon effects and HUD icons are drawn in Canvas/CSS/SVG in the repository.

Enemy generation prompt:

> Create one production-ready cartoon enemy animation atlas for a 2D top-down fantasy survivor game. PNG with REAL transparent alpha background, no painted checkerboard, no scenery, no text, no borders. Exact evenly spaced grid of 4 columns by 3 rows, 12 separate sprites total, each entire creature occupies at most 70% of its cell width and height with generous transparent padding. Row 1: four walk keyframes of a small mischievous forest imp: squat plum-purple mushroom head, pale masklike face, two tiny pointed ears, little dark root feet, amber eyes. Row 2: four walk keyframes of a lean charcoal forest hound with long pointed ears, rust-orange mane, four legs, cream muzzle, low forward body, distinct animal silhouette. Row 3: four walk keyframes of a stout moss-armored forest brute: broad green shoulders, tan bark face, two branch horns, stone club in one hand, heavy short legs, no shield. All face right and slightly toward viewer, same 3/4 elevated GAME sprite perspective, no isometric tiles. Each row one identical creature with changing leg pose and body turn, no changes to identity/equipment between frames. Style: match the clean bold dark outlines, two-tone cel shading and expressive compact fantasy proportions of the cartoon character in the BOTTOM HALF of the supplied reference. Reference only for art style, do not reproduce the human. Cute but dangerous forest creatures, readable at 40 screen pixels. No pixel art, no realistic rendering, no glow, no shadow under feet. Anchor every creature's feet at 85% of its own cell height, body centered at 50% cell width. Four poses: stride right legs forward, down passing, stride opposite, up passing. Keep all appendages INSIDE cell.

Animation limitations: four poses per action, horizontal mirroring rather than full directional animations, some frame-to-frame proportion and foot-anchor variation. `render.js` uses measured crop boundaries for the player's attack row to avoid neighboring-frame bleed. The game now loads the dedicated companion sheets. Their measured row crops and proportional drawing preserve feet and body proportions. Minor cloak/sword-tip cropping remains near a few attack boundaries.

The October 6 readability pass keeps these original PNG bytes. At runtime, each companion crop is cached at 3× world resolution. Its last solid alpha row anchors the foot to the world position, and a cached dark/cream edge separates it from crowds. Travel-synced gait and enemy anticipation are Canvas transforms of the existing poses, not additional authored animation frames. Reduced motion disables those transforms. [Implementation and visual checks](../../../docs/design/survivor-restart/21-COMBAT-READABILITY-MOTION.md).


The October 7 presentation pass added `forest-camp-v1.webp` (since removed): a generated 1536 × 1024 forest camp illustration, encoded at WebP quality 90 without changing the composition or resolution (203,986 bytes). It appeared only in departure preparation, with text and the existing companion sprite layered separately. [Exact prompt and provenance](./CAMP-PROMPT.md).

The illustrated sanctuary pass added `forest-sanctuary-v2.webp` (335,312 bytes, since removed), the active painted combat ground `forest-ground-v1.webp` (239,638 bytes), a chapter crest, and four distinct non-weapon growth illustrations. The older lobby images are kept in the repository history. [Prompts, source IDs and encoding](./SANCTUARY-PROMPT.md).

The active outpost lobby now uses `forest-outpost-v1.webp`: a 1672 × 941 night illustration, encoded at WebP quality 87 without changing composition or dimensions (289,656 bytes). The real HTML interface and selected companion remain separate layers. [Complete built-in generation prompt and provenance](./OUTPOST-PROMPT.md). Korean interface type is self-hosted with its [font license and rebuild instructions](../../fonts/README.md).

`src/survivor/collection-art.js` contains original repository SVG drawings for 19 collectible specializations/evolutions/relics/keepsakes, the three starting weapons and the empty departure option. Unrecorded entries use a monochrome version of the same shape; browsing never grants discoveries. The four-phase attacks, character-specific casting and idle breathing reuse the existing sprite frames, and the evolution celebration is bounded Canvas drawing. These improvements do not add directional artwork or remove the atlas limitations above.

The companion presentation pass adds three 1024 × 1536 transparent lobby illustrations: `portrait-ash-v1.webp`, `portrait-ember-v1.webp`, and `portrait-grove-v1.webp`. They retain the companion identities and use restrained painted shading consistent with the sanctuary. Combined size is 618,602 bytes; WebP encoding preserves source alpha exactly. Only the selected lobby image loads. Combat remains on the existing atlases. [Exact prompts and provenance](./PORTRAIT-PROMPTS.md).
