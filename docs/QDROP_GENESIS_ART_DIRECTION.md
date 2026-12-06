# GENESIS — Art direction lock 0.1
Owner approved implementation and explicitly rejects inconsistent generic AI artwork. This document is the visual contract for future contributors. G1 introduces a hand-authored vector composition (source controlled and editable); no generated portraits or stock moodboard imagery enter the build. Approval of the general story direction does not constitute visual signoff of each asset.

## Signature
Lume is an inhabited **orbital listening station**, not a cyberpunk command dashboard. A monumental broken circular observation window faces a fractured celestial body. The fracture is a recognisable thin cyan fault, not a random purple nebula. Three warm amber signal lamps are the recurring rescue motif. An asymmetrical foreground console provides human scale. Art relies on value grouping, silhouette, negative space and a single point of interest, not noise or tiny greebles.
- Materials: dark blued steel, matte ceramic, worn bronze edge trim. Use narrow highlights on structural edges, not glowing outlines around everything.
- Palette: vacuum #080f19, steel #1b2b38, ceramic #41515a, amber #e8bb7e (human systems and primary actions), cyan #9edbd7 (stabilised matter), violet #a39ac6 (anomalies). Warm light and cold space should remain distinct. Text ivory #f0e5d1. Existing sector/relic palette stays recognizable.
- Composition: focal aperture upper centre, deep space beyond, dark foreground with the three lamp motif. No text, letters, glyph soup, fake interface readouts, photoreal people or extraneous symbols baked into art. Typography is real accessible UI.
- Station screen: cinematic illustration above one dominant action; secondary destinations differentiated by existing artwork, not inconsistent emoji/icons. Readable UI with 44px minimum touch targets. Motion only where meaningful, no looping decorative distraction by default.
- Asset delivery: source SVG with controlled gradients, paths and reusable components; no rasterized screenshots. Preserve original gameplay artwork, audio and GameBrand. New portraits require a shared model sheet per character (silhouette, proportions, palette swatches, clothing details, three expressions), consistent lighting and framing; don't independently prompt five unrelated portraits. Validate at native phone sizes, on dark and light surroundings, and against existing game art. Keep source and attribution/licensing manifest. No use of third-party game assets.
- Acceptance: can identify station and rescue motif at 320px width; no ambiguous text baked in; no texture artifacts or arbitrary decorative objects; contrast and crop remain purposeful across viewports; actual rendered review required. The initial vector key art is a deliberate authored candidate, not final approved character art. Later refinements must preserve its silhouette/palette unless an explicit art-direction revision is agreed.

## Asset registry
| File | Role | Origin |
|---|---|---|
| src/assets/art/genesis/lume-station.svg | Home hero; portrait viewport uses same composition | Original hand-authored SVG for Q-DROP, editable paths; no external assets |
Existing research emblem, entity/relic imagery and brand are reused from the repository. New character portraits and audio deferred to G4–G6; no generated assets introduced in G1.

## Prologue sequence — composition pass 0.2
| Asset | Shot | Visual function |
|---|---|---|
| lume-station.svg | Wide observation aperture | Establish human scale and fractured world |
| lume-signal.svg | Close-up of physical listening console | Three amber lamps and a single cyan signal, same station material palette |
| lume-launch.svg | Symmetric departure cradle | Ceramic reactor housing enclosing a stabilized cube; fractured light beyond |
All three authored SVGs are original and editable. No external image, generated face, or gameplay screenshot. Static by design; later parallax must respect reduced motion. The waveform is illustrative art, not a real audio measurement. Native phone crop and all four dialogue lines must be reviewed in Chromium before approval.

## Character design contract — before portrait production
- Ione: station operations lead, mature adult, practical dark cropped hair, a single bronze ear-mounted receiver, matte slate flight jacket with three amber stitched marks. Controlled, tired warmth rather than glamorous hero pose; light from left amber, rim light cold cyan. Voice: short, direct, never pretends certainty.
- Vela: engineer, broad workwear silhouette, rolled sleeves and ceramic tool brace, muted ochre accents; dry wit and pragmatic optimism. No weapon, no ornamental armor.
- Nadir: cartographer, long angular coat with graphite seams, cyan map lens, asymmetric collar, restrained violet accents; speaks in concrete spatial images, distrusts perfect maps.
- Sera: memory fragment, ordinary research uniform, recognizable human face, fractured cyan reflection rather than translucent fantasy ghost. Preserve features in alternate expressions; reveal identity only after actual act-3 evidence.
- Portraits share a 3:4 upper-body crop, eye line at 32% height, torso turned slightly toward dialogue, plain station backdrop, strong readable silhouette at 100–180 px, no text baked in. Make a reviewed expression/model sheet first, then export consistent portraits. Do not mix illustrative styles or treat these design notes as finished assets.


## Raster character and station pass — 0.3 (candidate, not final portrait production)
Generated original concept illustrations are now used as a source of five clean, UI-free raster crops. No text, menu buttons, generated currency, sector count or gameplay claims are taken from the mockups. Lume composition (730×417 WebP) is shared by the station home and narrative. Ione (240×240) and Vela/Nadir/Sera (116×116 each) are speaker portraits; the last three are thumbnail-grade candidates, not full character art. The unidentified signal and core intentionally do not show human portraits. These are generated raster crops, not authored SVGs and not a complete dedicated portrait set. Replace with higher-resolution individually authored/generated assets after model-sheet approval. Existing SVG station, launch and signal assets remain as editable art alternatives; no gameplay artwork or rules changed. Browser captures, offline load and smallest-phone layout are release gates.

| Asset | Bytes | SHA-256 |
|---|---:|---|
| ione-portrait.webp | 14968 | 242d9b184a74df7a551c0285a1d27a1a166a62ae88fc783e85d3d5c644e4deb1 |
| vela-portrait.webp | 4618 | fbaf7549164a1956ffdd8d53be4b25bef7b198d29e117585b93698a302d3bd86 |
| nadir-portrait.webp | 4532 | 5b3a9262870ec77ab883d4a4c176a4bbd79bb314bb7be983e08a112c0fe9f14b |
| sera-portrait.webp | 4362 | cfcf3eb00de3d734040cb521cd2dedf2b30d4c24d6fee029708e785444079d26 |
| lume-cinematic.webp | 69928 | 210f9fc2ed716436140c4ad6beda2304e70d934b65b51b46a2f2761f58e7e924 |


## Cinematic dialogue and audio pass — 0.4
Actual G5 screenshot review (artifact 16002706814) showed usable 320px controls but tiny speaker thumbnails and overly empty sector SVGs. Recompose existing high-quality raster assets in the transmission scenes: original orbital-workshop and machinery art, physical console raster, symbolic raster singularity and entropic object over the existing abstract sector plates. The latter are provisional atmospheric composites, not dedicated new environments or evidence of an encountered boss. Keep the original launch artwork until a standalone raster launch painting is available. Speaker portrait sits inside the image frame (72–104px) without baked text or new gameplay. Add an optional 44px audio toggle linked to existing session sound preference, six original short synthesized motifs, explicit click-only playback, stop on leaving/hiding. No music/voice acting claim. Maintain reduced-motion and full localized text. Review actual captures again after exact-head CI.


## Dedicated Forge environment — 0.5
Original generated standalone Forge painting, 1672×941 source, optimized 1279×720 WebP (213306 bytes, SHA-256 7acb8fa007a99439d741395c0545195dd1e2fddfd310229f392c83ad6f35392c). No baked UI, labels, buttons, resource values or character portrait. Replaces the Forge story plate and the shared Forge landscape in ReactorPreview (route atlas, sector transition and recap). Existing SVG remains as original editable geometry/board background; do not change physics or arena contrast. One additional attempted generation returned a full mockup and was rejected. Dedicated Probability Sea, Entropy, launch and full-resolution character plates remain to be produced. Review browser captures before production merge.


## Probability Sea and Vela portrait — 0.6
Dedicated generated standalone Probability Sea panorama, 1672×941 source, optimized 1279×720 WebP. Replaces the abstract story plate and the shared landscape for Atlas, sector transition and recap; remove the redundant singularity foreground. Vela portrait upgraded from 116×116 to 384×384 with a clean close-up crop from a generated concept, no UI. This is a higher-detail candidate crop, not a fully approved character model sheet. An attempted Entropy generation instead returned an unrelated UI mockup; reject it as environment art. Keep the Entropy provisional plate until a dedicated panorama is available. Preserve existing gameplay and SVG board geometry.
- probability-cinematic.webp: 285426 bytes; SHA-256 86080cac313616d0be2720efcf234cbb19de52c2444d6a0a23d2de6816d3ebfb
- vela-portrait.webp: 54658 bytes; SHA-256 295cb145d3f3ecfba5a647abf6dcf5ee1e439527e0160d35d51a7243272f33e1


Ione portrait detail pass: replace 240×240 crop with visually inspected 384×384 close-up, no UI text in crop. 55710 bytes, SHA-256 beb0a769fcc9aec58f0d259eb3907ec7458fd95b2783fd62961547e24c20ab7b. Still a concept-derived candidate, not an approved multi-expression character model. No story or gameplay changes. Repeated Entropy generation returned a hub mockup; reject as a landscape.


## Entropy environment — 0.7
Dedicated standalone generated Quarantine citadel panorama, 1672×941 source, optimized 1279×720 WebP (239172 bytes, SHA-256 ad7379ce72f71d1cce5b797b924ccf9b104fe2498c2b42690cf5b556225788db). Three concentric architectural rings, monumental graphite infrastructure and warm-white fracture beyond. No baked UI or character. Replace Entropy narrative plate and shared route, transition, recap and ECHO environment landscape, remove the redundant floating entropic icon. Preserve SVGs used for board surfaces, rules and final-boss depiction. Actual browser screenshot review required. All four sectors now have raster landscape sources; launch and remaining character plates are separate outstanding assets.


## Nadir and Sera portrait detail — 0.8
Two visually reviewed clean crops from a generated composite concept, approximately 250×250 native pixels (previously 116×116). No text, borders, fake interface or progress percentages retained. Preserve existing speaker IDs and spoiler gates. Higher-detail candidate portraits only; not full-resolution individual expression/model sheets.
- nadir-portrait.webp: 23436 bytes; SHA-256 371959978b973d0933357c14ff2c05ce369c14a004c608f62f0cc5ea6ca7a76f
- sera-portrait.webp: 20196 bytes; SHA-256 592751d9badbb64cc8288008e22ceadb1571720e21121708447fddbccc152ea9


## Genesis score — first original instrumental pass
Seven original eight-bar instrumental loops: Lume 64 BPM, Fracture 76, Forge 96, Probability 84, Entropy 60, anomaly 112, finale 92. Authored chord progressions, bass, pad and sparse melody, selected from current committed encounter only; no random gameplay influence. Procedural mono synthesis at 22.05 kHz, soft envelopes and bounded output, 650 ms crossfade, lazy two-buffer cache, independent opt-in Music toggle (session only, default off). Existing SFX and Classic soundtrack unchanged. Stop immediately on mute/background, dispose on unmount. Tests cover loop boundaries, bounded levels, distinct themes, transport and actual Chromium audio start/stop on user gesture. Not orchestral recording, voice acting or professionally mastered soundtrack; human listening review outstanding.


## Fracture environment — 0.9
Visual review of artifact 16006300122 confirmed all seven narrative backgrounds decoded, but the original geometric Fracture landscape was conspicuously lower detail than the other three sectors. Replace it with a dedicated standalone generated panorama: fractured orbital transit ring, cyan rift, broken industrial structures and distant planet, no UI. Optimized 1280×720 WebP (248202 bytes; SHA-256 cee834f1a936526496d6d57599085e32eed043adcf6164f5ddfc164ece15d7b1). Shared story/Atlas/transition/recap landscape only; arena/board mechanics unchanged. Extend real-browser resolution and asset-path checks to all four sector paintings. Review exact new screenshots before publication.
