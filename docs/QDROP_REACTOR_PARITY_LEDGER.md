# Q-DROP 2.0 — Mandatory original-feature parity ledger
**5 December 2026 — audit and release gate, not a completion certificate.**
Baseline: live Classic and Expedition V1, including original artwork and the 18 core configurations. Reactor is a separate rule version and must retain the meaningful gameplay identity, not necessarily every obsolete energy/reward formula. All intentional rule changes must match the approved GDD and be visible in descriptions. A feature is NOT complete merely because its artwork, database entry, observer, isolated ledger, or fixture exists.

## Release criteria
- Every original catalog entry and each applicable level/configuration has a real deterministic resolver, validated persistent state, legal UI access (including unlock/ownership), correct descriptions, and tests for interacting effects, edge cases, recovery, caps and replay.
- No unsupported/inert offer, silently dropped feature, unannounced replacement or grant to main profile. V1 saves and behavior remain untouched. Existing visual components/materials are minimum quality baseline; compare actual V1/V2 screenshots in both languages and sizes, inspect motion and audio on real devices, not merely CSS or static renders.
- A restricted prototype may explicitly omit features; it is not the final product. No full beta release while catalog parity, profile receipts, gameplay completeness, regression, browser and visual gates are open. Check actual machine-readable coverage.js and tests. Do not mark anything verified without evidence.

## Catalog snapshot
States: missing = not admitted in Reactor; fixture = isolated/seeded resolver only (no ordinary acquisition), incomplete audit; restricted = ordinary shop or active restricted resolver, not full parity; reward-only = draft after P3, effect cannot be used in normal current slice. No item is certified full parity. All 58 rows refer to candidate GDD rules, not a claim of implementation.

| ID / original name | Coverage now | Intended V2 behavior | Required interaction / validation |
|---|---|---|---|
| survey_coil · Bobina | missing | M: promozione faro fino a 2/3/4, no doppia promozione Explorer | real capture, no phantom |
| survey_tracker · Tracciante | missing | R: 3/5/7 oro per capture, una ogni 3 lanci, cap 12/20/28 fase | dedup capture, non entra in refund |
| counterweight · Contrappeso | fixture | M: copia riserva da fusione immediata, cap3/4/5 | reserve lock Entropica |
| precision_chuck · Mandrino | missing | M/R: limiti attuali 2/3/4, Calibro 4/5/6; cooldown>=3 salvo Frequency esplicita, verifica max | no doppia coppia |
| multiplier · Catalizzatore | restricted | R: +.5/1/1.5x additivo; L3 muro +500 solo distruzione reale, cap 2 eventi/lancio | composizione score |
| golden_contract · Contratto Aureo | missing | H/R: +12/25/45 clear; L3 +1 F pre/at extraction, una volta | no premio apertura/overrun duplicato |
| bulldozer · Schiacciasassi | missing | R: +15 oro muro, L2 +5 per strato non letale, L3 spawn [1–2]; cap oro 45/60/75 fase; purge esclusa | ID muro, Heavy synergy |
| discount · Micro-Gravità | missing | M: coppie fino a 1/2/3, precedenza Massa Critica/precisione definita | overlapping fusion |
| scavenger · Cercatore | missing | H/R: 20/40/40% su fusione reale, +5/+5/+15, cap 20/35/45 oro, L3 max1 F fase condiviso; niente F overrun | seeded RNG, no opening farm |
| twin_drop · Doppio Lancio | missing | M: 5/3/3 lanci, L3 +1 pezzo, cella valida, un solo costo energia | no duplicazione cella |
| recycler · Riciclatore | restricted | H/R: 25/50/100% per fusione bordo, max1 proposta/lancio e 3/4/5 crediti per fase, L3 pulizia hazard adiacenti | budget condiviso, no free gadget refund |
| permafrost · Gelo Perenne | missing | M: frozen fusion, L2 ×2, L3 refreeze max una per azione | no catena infinita |
| condensatore · Condensatore | missing | H/R: gruppo4+ 15/30/30%, L3 6+ garantito, max 1/2/2 ricariche per fase; Joker capacity1 | cap e no free gadget farm |
| metronomo · Metronomo | missing | R: streak .4/.6/.6x incremento per lancio produttivo, L3 uno shield streak per fase; non cresce da azioni vuote | streak vs overrun |
| dimensional_pocket · Tasca Dimensionale | fixture | R: 30/60/100% crescita per lancio accettato, cap6/8/10; L3 +15 oro max2/phase su fusione immediata | reserve lock, no per-frame growth |
| thermal_core · Cuore Termico | missing | R: hotzone centro, L2 +20, L3 angoli; cap oro hotzone da questa reliquia 30/50/70 fase | coordinate ruotate, dedup |
| gravity_bounce · Rimbalzo | restricted | H/R: 30/60/100% se 4+ celle, rimborso costo gruppo free, max2/3/4 crediti fase; L3 +10 oro max2 eventi fase | overlap Echo, launch debit |
| architect · Architetto | missing | R: angoli ×3; L2 bordi ×1.5; L3 bordi ×2 e +2 promozione cap10; un center, score cap policy | corners not both border/angle |
| critical_mass · Massa Critica | missing | R: 4 pezzi, ×2/3/3, L3 +2 livello; nessuna fusione impossibile per fallback del contratto | conflict Micro/Precision |
| combustion_engine · Motore | restricted | H/R: L1 gruppo>=3 livello1 +1; L2 anche 2 +1; L3 +2 e 1 muro casuale max1/azione, 3/4/5 crediti fase, effetti muro max2/fase | multi-group/refund loop |
| quake · Terremoto | missing | M/R: rotazione rimuove 1 [1]/tutti [1] riga bassa/L3 converte 1 muro in [1]; no bonus manutenzione, azione reale | 180°, 0° no trigger |
| last_breath · Ultimo Respiro | missing | H/D: E pre-lancio <=5 ×1.5/2/2, L2 <=3 ×2.5, L3 <=3 ×3, E=1 ×4; usa E pre-azione, non live in cascata, solo lanci e preportal | no ×30 / no volontaria overrun abuse |
| ballast · Zavorra | missing | M: heavy 6+/5+/5+, L3 schiaccia [1] +1 cap10 | gravity termination |
| time_warp · Dilatazione | missing | M: 6/8/8 lanci, Kinetic L3=5, precedenza anomaly e core rules esplicita | interval deterministic |
| capitalist · Capitalismo | missing | H/R: +.1/.2/.3x per 40 oro pre-action, cap +2/+4/+6x (non +10/20/35); snapshot gold | hoarding vs shopping |
| giroscopio · Giroscopio | fixture | M: preview, ±90°, direzione, non stack Deriva, nessuna rotazione extra | action resume in manual |
| slingshot · Fionda | fixture | H/R: rotazione ×3/5/5, L3 1 refund su mega-merge da rotazione max2/phase, solo costo consumato | manual/automatic same action |
| sniper · Cecchino | missing | M/R: 4+ celle, promozione 1–4, 3×3 L2, L3 ×3 promosso e sigilla hazard non permanente; max una onda per launch | no recursive promotion |
| magnet · Calamita | missing | M: raggio2/3/3, L3 mini detonazione una per gruppo originario; disallow clone recursion | overlapping groups/cycle |
| mirror · Riflesso | missing | H/R: gruppo4+ crea 1/2/2 clone, L3 +1, max1 trigger/lancio e max2/3/3 clone fase; clone non attiva se stesso nello stesso action | hard cell capacity |
| phase_tuner · Sintonizzatore | missing | H/R: laser base +1/+2/+2, L3 ogni3 fusioni val>=4 max2 ricariche fase, cap3 contemporanee; cooldown counter per fase, no ricarica da gadget gratuito | Cartografo cap, real level |
| cascade_amp · Ampli Cascata | missing | R: +2/+3/+3 incremento combo, L3 white hole a wave5 max1/azione; scoring cap | wave cap |
| modular_interface · Interfaccia | missing | R: +2/+3/+4 slot incluso sé, cap totale normal slots 10 candidato; selling disabilitato se over cap o scelta rimozione esplicita | no slot exploit |
| resonance · Risonanza | missing | R: +10/+25/+25 per cascata qualificata reale, max1/azione, cap 30/50/50 fase; L3 F cap condiviso1/phase | missione distinta da reliquia |
| quantum_infuser · Infusore | missing | M: draw 8%[5], L2 6%[5]+4%[6], L3 +2%[7]; stream RNG stabile | distribution, no extra RNG |
| sequencer · Sequenziatore | missing | H/R: gruppi consecutivi 3/4/5, ×1.5/3/5 candidato (L3 oggi ×10), valid overlap priority | score ceiling |
| sbriciolatore · Sbriciolatore | missing | H/D: incremento solo muri distrutti da azioni preportal, +.1/.2/.3x con cap +3/6/9x, L3 +500 muro max2/azione; no purchase retroactive farm se non esplicitato, contatore separato da walls stat | Cava/Heavy snowball |
| mobius_strip · Möbius | missing | M: wrap X/XY/XY, L3 ×3 e danno muro, dedup celle in torus | no self overlap |
| assimilation · Assimilazione | missing | M: 6+ con livello -1/-2, L3 schiacciamento 8+, non crea muro rewards per pezzi | priority + termination |
| extreme_pressure · Pressione Estrema | missing | H/D: per cella occupata oltre 15/12/12 +.5/.75/1x, cap +5/+7.5/+10x; L3 >=23 occupate e fusioni reali max1 refund/lancio, max3/fase, E budget; snapshot densità pre-group | no always-full strategy |
| diagonal · Asse Diagonale | missing | R: fusioni diagonali, L2 ×2 score/oro solo oro base del gruppo (cap 20 extra/fase), L3 raggio magnetico, non ricorsivo | diagonal/wrap priority |
| phoenix · Fenice | missing | H/R: 30/60/100% respawn, L3 8+ intatti, max1 trigger/blocco originale/azione, cap2/3/4 respawn fase; purge non attiva | no recursive resurrection |
| overdrive · Overdrive | missing | H/D: ×2 per 3/5 lanci post-rotazione; L3 ×3 per5, **rimuovere refill energia implicito** (o test alternativo +1 una volta per finestra entro ledger). Non sommare due finestre, refresh duration max5 | double debit/multiplier |
| eclipse · Eclissi | missing | M/R: ogni10/7/7 lanci, L3 promuove a3 invece di distruzione; non riduce blocco>3, cap1 trigger/azione | free shot counts |
| apocalypse · Apocalisse | missing | R: combo6+ una sola devastazione/azione, L1 rimuove1–2, L2 compenso punti (cap1 wave), L3 hazard non permanente/frozen; cap2/fase | no permanent boss bypass |
| entanglement · Entanglement | missing | M/R: scambio portali +1, L2 uguali fusione ×2, L3 2 coppie, max1 trigger/hazard/action | no portal ping-pong |
| superconduttore · Superconduttore | missing | R: streak cap5/8/8; L3 dopo 3 lanci produttivi al cap spawn10, max1/fase, slot libero e non overwrite | overrun no farm |
| parallax_recall | missing | M: capture reale copia riserva e scongela vicini, no Entropica bypass | frozen actual |
| breach_bit | missing | M: primo contatto reale ogni3 lanci, un layer, condivide ciclo Titan | no double hit |
| unstable_core | missing | R: detonatore area3×3 elimina 1–4/danno strato, max2 per fase e cooldown 2 rotazioni reali, nessun refund energia da azione gratuita | wall IDs, no zero-angle recharge |
| temporal_echo | reward-only | H/R: ogni quarto lancio refund costo, max4 crediti/fase e budget condiviso; free shot group non duplica Bounce | action count vs E |
| entropic_shield | reward-only | H/D: regola §3.3, una volta a run, non si attiva postportal; carry solo energia effettivamente rimasta | exhaustion+sealed/reload |
| supernova | missing | M: +1 tutti numerati cap10, una volta/run, non genera refund da gadget | receipt per run |
| wormhole | missing | R: scambio 2 blocchi, una fase, nessuna energia per swap; se abilita drop usa costo lancio e charge, no doppio percorso | inspect both actual actions |
| big_bang | missing | M/R: shuffle posizioni occupate una fase, seeded, no refund da gadget, portale open support | reload exact |
| time_stasis | missing | R: ferma rotazione 5 lanci, una fase, non ferma altri timer; non ripristina energia | free shots count |
| controlled_paradox | missing | M: nebula +1, blackhole inghiotte muri, central hazard permanente resta | no infinite promotion |
| ritual_sacrifice | missing | R: una volta per rotazione effettiva sacrifica minimo, adiacenti1–6 +1; non ricorsivo, purge non trigger | cap10, no fake rotation |

## Other original content and systems
| Area | Reactor status | Outstanding gate |
|---|---|---|
| 6 cores / 18 configurations | Standard Equilibrium only | 5 cores / 17 configurations, unlocks, mastery and individual tuning; same core portraits and specialization selection |
| 9 anomalies | Kinetic, Photonic restricted | Parallax, Gatekeeper, Entropic, Petrifying, Event Horizon, Seismic, Mutant; hazard interactions and preview; Entropic reserve lock and hidden next piece |
| 2 base gadgets | Laser and Joker restricted | original core-specific capacity, extra charges/recharge and rare active effects |
| Reserve/next | real free hold/swap and journal; recall/promotion state; Counterweight/Pocket fixtures | browser verification, all reserve relics (Mandrino, Richiamo, etc.), Caliber, Entropic lock, Joker and every cross-effect; distinguish piece reserve from energy carry |
| Gravity/rotation | pure launch, rotation, wall, fusion, manual Gyro fixture | Gyro L2 control, L1 preview UI, all interval modifiers, hazards, direct board input, correct old effect precedence |
| Board identity | original cubes, sockets/chassis, Fracture environment | original animation choreography, trajectories, impact/score readability, all four environments and genuine sector progression |
| Atlas | immediate three P2 routes and two P3 bosses | full deterministic graph, Drift, Quarry, route feasibility, actual P4–P12, distinct scenes, jump presentation |
| Shop | 4 normal relics, upgrades, reroll, separate Atlas | original tiers/unlocks, stock filtering, discounts, slot rules, selling, real shop/profile ledger; verify pricing and rarity |
| Rare rewards | two P3 reward choices, local-only | complete rare catalog, boss-specific eligibility, before shop at nonterminal boss, playable use in following phases |
| Score / streak / singularity | restricted shared primitives and candidate scoring | audit every original effect, correct caps, combos, score preview, stats, event dedup |
| Persistent meta | intentionally isolated | full V5, idempotent wallet/stat/mastery receipts, discovery archive, profile upgrades, core unlock/config gating, no duplicated fragments |
| Game flow | P1–P3 recap only | P4–P12/endgame, real victory and defeat UI, replay/share QDR3, daily/tutorial compatibility, explicit abandon/retry |
| Presentation/navigation | partial original-style UI | full home/selector/settings/pause/recap/Hall of Fame/Discovery/Mastery/Meta Shop continuity, accessible dialogs, focus, keyboard and touch/drag gestures |
| Audio and VFX | partial committed-only CSS feedback | original sound/music, volume/mute/reduced motion/turbo, pause/visibility, committed replay policy, complete original fusion/rotation animation |
| Platform | explicit test flag, local isolated storage | production exclusion check, save migration/recovery, actual browser/real phone/PWA performance, dependency/security audit, rollback and explicit beta authorization |

## Implementation order
1. Freeze parity inventory and restore base reserve/launch/input/rotation/UI fidelity. Validate browser without reducing strict responsive acceptance. 
2. Group original relics by shared mechanics: reserve/precision/draw and basic economy → score/streak/walls → geometry/neighbor effects → hazards and beacon → active rare/gadget charges. Implement vertical clusters with real cross-effect tests, not catalog stubs. Preserve existing V1 engine and golden traces.
3. All 6 cores/18 configs, 9 anomalies and full Atlas/rare/shop economy. Real P1–P6, then P12. Extend deterministic save and receipt reconciliation before any profile grants.
4. Match original art fidelity, improve dedicated Reactor portal/energy and environments, audio/animation, accessibility and performance. Simulate full build/route space and actual human playtests; only then decide release. 

## M2.1 — Original board modifiers and audiovisual inventory (2026-12-05)
Do not lose any original special piece, field, board modifier or optical effect. All original art remains in V1. This list distinguishes actual gameplay from asset reuse. The runtime has no general hazard state yet; do NOT draw decorative fields that imply active mechanics. `FIELD_COVERAGE` must match the canonical V1 `fieldTitleKeys`; explicit portal endpoints and special pieces are separately tracked.

| Original field / piece | Reactor status | Required migration |
|---|---|---|
| Hotzone / thermal cell | missing | original ×5 fusion behavior, thermal core permanent center/corners, overlap, actual transfer effect |
| Nebula | missing | mutation once per contact/eligible piece, controlled paradox protection, persistent flags/RNG |
| Black hole | missing | direct/settled absorption, paradox exception, wall handling, true legal entry, Event Horizon |
| White hole | missing | actual original emission timing, eligible cells, seeded generation and no duplicated emitted piece |
| Portal A/B | missing | linked endpoints, teleport/contact guards, blocked exit, transit animation, separate from Reactor extraction portal |
| Corrosive | missing | one erosion per eligible piece, wall layers, removal and score/fragment policy |
| Stasis | missing | fusion exclusion and original braking/contact behavior, clear lifetime semantics |
| Prism | missing | seeded fragment generation, legal adjacent cell, one-contact split guard, original prism transfer |
| Repulsor | missing | deflection order, obstruction, bounded physical settle and original repulse impact |
| Ice / frozen pieces | fixture | frozen movement/fusion restriction and thaw on actual rotation already present; real sources, Permafrost and original ice visual not fully integrated |
| Joker | restricted | original zero-value material + actual joker launch, full gadget/recharge interactions outstanding |
| Stone / armour / obsidian walls | restricted / fixture / fixture | actual damage and destruction already present, full tier spawning, Petrifying, Breach, thermal/corrosive interactions outstanding |
| Singularity | restricted | real max-block fusion, localized removal, bounded multiplier, original lens reused; all original effects/scoring interactions outstanding |
| Beacon / gate shutter | missing | shared navigation plan, genuine lane effects/entry legality, Parallax/Gatekeeper/Cartographer, original floor pad/shutter |
| Twin / precision | missing | actual twin trajectory and precision pair, recall/cooldown and original effects |
| Other relic / anomaly effects | partial | complete 58-relic / 9-anomaly parity ledger, original effects tied to actual triggers only |

First M2.1 slice: use original `BoardImpacts`, shared original `SingularityLens`, launch trace/aim/target, ambient particle component on active boss when effects enabled. Explicit adapter maps actual fusion/wall/laser events at real frame angle; no scoring, RNG or save changes. Original V1 wrapper still consumes legacy context. Original optical effects for unimplemented mechanics remain in source but are not claimed active in Reactor. Need full actual animation/video comparison, original jump choreography, music/settings, comprehensive visual QA and performance. Next mechanical cluster: persistent terrain/contact state and deterministic field generation; define legality, phase cleanup, no duplicate contact, typed events, cap/budget/reward interactions, tests per field and combination before normal availability. No new terrain spawned in this commit.


### M2.1a — First persistent terrain slice (candidate)
- Hotzone and stasis now have fixture-only board-state resolution and original HazardVisual/BlockVisual rendering. Strict board-space coordinates, single field per cell, no unknown/permanent field accepted. Draft schema 7; prior experimental schema rejected without deletion. Phase entry removes all transient fields; shield/hold preserve fields.
- Hotzone uses legacy center selection and factor 1+4n (n heated group cells), +10 gold per heated cell, no energy grant. Stasis uses legacy fusion grid exclusion, not Time Stasis or a permanent frozen cube. Original physical gravity remains unchanged for these two field types.
- Separate deterministic P2/P3 hotzone planner uses legacy 60% chance, one/two free cells with adjacency priority; NOT wired to normal play, no ordinary fields spawned. Thermal Core, overlapping permanent fields, contact effects, malus generation, score/economy cap audit, browser field-specific screenshot tests remain open. Other seven missing field types stay rejected.
- Candidate tests cover exact thermal points, gold, center, stasis/Joker exclusion, validation, journal recovery and seeded generation. CI not yet verified at commit time.


### M2.1b — Persistent contacts and original optical transfers (candidate)
Nebula, corrosive and blackhole now admitted as fixtures. Reuse original applyGravityStep/mutateInNebula, traceDrop/absorbingHoles. Persistent isMutated/isCorroded true-only guards for cube lifetime, carried through phase cleanup and shield; no false flag accepted. Direct absorption stops at first hole, settled crossing absorbs walls too, no new reward source. Draft schema 8; schema 7 raw retained but not migrated. Original BoardImpacts receives actual mutation/acid/pull effects and projected hotzone source cells, original HazardVisual during rotation choreography; aim respects blackhole landing. Bounded supplemental synthesized cues use original mixer, not original sound phrases. No ordinary generation or new relic admission. Fixture tests added for deterministic recovery, one-contact guards, wall erosion/absorption, projection. CI and actual visual review pending; remaining prism, repulsor, portals, whitehole, full ice, permanent thermal/paradox/boss interactions. No full audiovisual parity claim.


### M2.1c — Remaining field fixtures and correction to original portal semantics
- Canonical V1 portal hazard is an instantaneous seeded exchange of two numbered cubes after rotation, not persistent A/B teleport tiles. Legacy portal_a/b are visual aliases only. Keep both aliases in inventory as missing/not active; don't invent a permanent portal gameplay mechanic. Entanglement promotion and score/pair upgrades remain future relic work.
- Prism and repulsor reuse shared gravity; persistent isPrismed, original adjacent split, actual deflection on settling (direct trace follows original behavior, does not yet predict repulsor deflection). White hole uses original ordered adjacent-cell emission, 60% [1]/40% [2], deterministic action IDs, once before field expiry. Old transient fields expire on nonzero rotation; no automatic regeneration yet. Instant portal/ice fixtures consume one explicit rotationHazard on actual rotation. No ordinary generation or new relic availability.
- Original BoardImpacts receives actual refract, repulse, emission, exchange and freeze events, transformed coordinates and transfer endpoints. Existing original floor artwork reused. Draft schema 9; previous experimental bytes preserved but fail closed. Candidate tests for actual effects, replay, geometry and field cleanup. No claim of CI or visual parity until validated.
- Open: field-specific browser/animation comparisons; exact V1 rotation ordering (especially Slingshot), original sounds, shield purge interaction with absorbing holes, contact frame granularity and mixed-field stress; generation & actual normal runs, permanent thermal/Event Horizon, controlled paradox, Entanglement, Permafrost; phase-specific ice counts only fixture P1–3. No new public mode.


### M2.1d — Ordinary positive terrain and full legacy schedule planner (candidate)
- Normal P2/P3 rotations now plan hotzones after no-effects physical settle, with original 60% chance and one/two cells, adjacency preference, empty distinct cells. P1 remains field-free. No initial/phase-entry lottery, no reroll on reserve, gadget or reload. Stable independent seed from run seed, phase and paid launch count; this intentionally changes V2 seed semantics (draft schema 10) without consuming the ordinary board RNG.
- Full phase 4–12 malus/thermal probability ladder implemented as pure planner and scripted/property tests only: P4–5 40% ice/corrosive/stasis; P6–9 60%, weighted ice and added nebula/blackhole/portal; P10+ 80%, all maluses. Positive 60/80/95% and 1/2/3/4 fields at P2/P3/P6/P9. Not reachable until P4+ route expansion. Permanent fields and anomaly/relic overrides still absent.
- Existing transient expiry and instant fixture behavior retained. New terrain presentation frames show post-generation fields with original artwork. Shield purge never leaves illegal blackhole occupancy; if no-effects settle would place a cube in a hole, defer settling (no extra removal, reward, or RNG). Added dedicated original field art browser fixture screenshot and decoded-image assertions; this is not a natural late-phase playthrough nor human visual approval.
- Candidate tests and browser run not yet confirmed. Preserve strict existing natural expedition browser acceptance; do not lower score targets to pass a single seed. Remaining interaction stress, exact original audio, V1 rotation/relic ordering, phase expansion and actual visual comparisons.


### M2.1e — Mixed-field stress and original contact choreography (candidate)
- Optional presentation trace observer in shared gravity: no change to default legacy physics, RNG, events or return shape. Reactor captures each actual settling pass (12-frame/850ms cap retained) and path waypoints, including deflection/absorption and prism origin. Original BoardImpacts remains the optical source. Portal exchange fades out/in instead of sliding through cubes; white-hole emission starts at the source. Animation cannot write durable state. Complex paths use Web Animations with linear CSS fallback.
- Original V1 nebula, blackhole, portal and ice pitch contours recovered; gain and duration remain bounded in the cancellable preview mixer, not exact original envelopes/music.
- New 336-case mixed-field replay matrix: every unordered pair of eight floor types × four orientations × three seeds (one forced rotation), uniqueness, legal holes, one debit, identical bytes and motion bound. Additional combined prism/hole and actual route tests. Dedicated Chromium nebula contact fixture observes real optical DOM, checks committed mutation and captures final screenshot, not a human visual review.
- No new phase or relic admission; draft schema unchanged. Existing nine-job successes cannot substitute for general verify. No public release.


### M2.2a — Canonical navigation fixtures (candidate)
Shared V1 lane plan and primary signal resolver used by durable launch admission, shield legality, actual board actions and preview. Gatekeeper gate cannot block the sole available or sole non-absorbing lane; beacon captures once per three paid launches; Joker, absorbed launch, reserve and tools cannot claim; Parallax freezes a missed final shot using persistent frost metadata. Original beacon pad and gate shutter CSS reused, original beacon/frost optical events projected. Fixture modes reset at phase entry; no normal core/anomaly/relic availability or Tracker recharge yet. Schema 11 experimental, previous preview drafts rejected without deletion. Added four-orientation/gate/hole/capture/reload/Joker/Parallax tests and browser fixture. Twin Drop, precision, full core/config/relic rewards and anomaly contracts remain open. No main deploy.


### M2.2b — Twin Drop and recalled precision pair (candidate)
V1 getLaunchPiece/precisionRules/findFusions are reused. Fixture-only owned Twin Drop and Precision Chuck at levels 1–3, not sold in the normal shop. Twin thresholds 5/3/3, L3 +1 unless Joker/max; adjacent right then left, legal gate-aware, ready attempt consumed even if no adjacent lane; one primary paid action, one next draw, independent hole paths, primary-only beacon and precision. Motion uses both actual lanes and original twin transfer optics; HUD tag and aim show real promoted value and both destinations. Precision is an equal positive recalled pair at limit 2/3/4, first launch wave only, three-launch cooldown on actual precision fusion, no Joker/frozen/stasis; original precision impact. Per-phase counters reset at entry for restricted V2 pilot, draft schema 12, no new ordinary catalog/core. Full Caliber/configuration and pocket twin synergy review still open. Candidate tests unconfirmed, no deploy.


### M2.2c — Navigation relics and true wall contact (candidate)
Owned Survey Coil, Survey Tracker, Parallax Recall and Breach Bit admitted as fixtures only, using shared V1 lane and signal resolver; no fake Cartographer charge. Tracker 3/5/7 gold cap 12/20/28 per phase, budget counts offered gold before the separate overrun cap. Recall copies actual promoted value and thaws adjacent cubes. Primary-only direct wall stop uses original gravity-vector geometry, one layer per three-launch cycle, no Joker or secondary twin hit; shared layer destruction with fusion, actual fragment subject to encounter cap, Catalyst +500 max two eligible wall destructions/action. Original beacon and breach optical events with relic provenance, primary aim promotion and localized relic names. Draft schema 13. Added tests for four orientations, reward caps, reserve/thaw, destruction and forged counters. Full Heavy/Titan/Bulldozer, complete relic interactions and full original sound parity remain open. No shop expansion or main deploy.


### M3.1a — Fusion rules: Micro-Gravity, Critical Mass, Permafrost (candidate)
Three more fixture-owned relics. Shared V1 candidate detection owns minimum group and precision precedence: discount reduces threshold, critical adds one, recalled precision may reduce by one but never below two; only actual precision consumes cooldown. Critical factors 2/3/3, L3 +2 promotion capped 10; ordinary group-size factor remains multiplicative. Permafrost permits real frozen members except Stasis, thaws consumed/surviving members, doubles only icy groups L2+, and L3 refreezes at most one eligible non-targeted survivor per action across waves/rotation (no opening refreeze). No extra RNG when no candidate. Original fusion/ice artwork and double_frost event, contributing relic provenance and localized descriptions. No new persisted fields, schema 13 unchanged. Exact score, conflict, stasis, refreeze/replay tests added; new CI unconfirmed. Critical Mass fallback and normal acquisition gated pending full contract/route and balance work. Next Diagonal/Möbius geometry, Assimilation/Sequencer, then scoring and economic audits. No public deploy.


### M3.1b — Diagonal and Möbius (candidate)
Two further fixture-owned relics. Canonical V1 detection for diagonal and board-space X/XY wrap; existing priority, frozen/stasis and minimum rules preserved. Diagonal L2+ ×2 only flagged diagonal groups, doubles only currently supported group-base thermal gold, cap 20 offered extra/phase independent of wallet and overrun; no doubling contact or pocket reward. L3 Magnet radius synergy deferred until Magnet is admitted (explicit UI text). Möbius L3 genuine paradox ×3, global one layer/wall/group, union with wrapped adjacent targets so no duplicate damage; wrapped singularity area deduplicated. This is a deliberate V2 choice over legacy double global+adjacent hit. Original paradox/paradox_triple/gold_double optics and provenance; no new assets substituted. Schema 14 separate preview, old draft retained fail closed. Exact score, axes, wall union, caps and mixed fusion tests added; pending CI. No ordinary shop release; no full visual approval.


### M3.1c — Assimilation and Sequencer (candidate)
Two further fixture-owned relics. V1 candidate finder gains opt-in strict queued-member assimilation gap and all-sequence enumeration; default V1 unchanged. Mixed group max 6–9, level gap 1/2/2, score factor .5 replacing ordinary size factor. L3 single pre-fusion paid-drop crush pass, real 8+ predator against adjacent 1/2 in current gravity direction, no reward or recursive digest. Sequencer consecutive 3–5 by level, Joker, orientation and existing core/minimum/stasis/ice/wrap semantics; V2 length factors 1.5/3/5 replace V1 cumulative factors in both scoring and stable overlap priority. Shared selector accepts optional priority; V1 default unchanged. Original assimilation/straight impact and source provenance, localized descriptions. No persisted fields or normal shop change. Exact score, strict gap, direction, crush, overlap tests; new CI unconfirmed. M3.1d broad synergy/property matrix and contract fallbacks still open.


### M3.1d — Fusion family consolidation (candidate)
V2 opt-in nonmutating Möbius detection (legacy annotation default retained). One shared scoreFusion for both group-local priority and applied score, including heat, critical/frost/diagonal/paradox and common wave factors; stable greedy overlap selection is not a global maximum packing optimizer. Fix impurity fragment eligibility: large mixed Assimilation groups no longer generate ordinary large-match fragments, matching V1 distinction. Added 1,536 pure candidate cases (all 128 subsets × 4 orientations × 3 level/board seeds) plus 252 actual journal action cases (21 pairs × 4 orientations × 3 boards), deterministic byte replay, no duplicate consumption, safe score, bounded wave/motion and actual event metrics. Additional exact priority, immutable input, multiplier, mixed fragment regressions and real Chromium Sequencer fixture with original fusion optic, 337 score, screenshot, no replay after reload. Synthetic coverage is not balance proof, nor screenshot human approval. No schema or shop change. Candidate CI pending; keep contract fallback and Magnet synergy open. Next M3.2a economy/energy family after verification.


### M3.2a — Golden Contract, Scavenger, Bulldozer (candidate)
Three fixture-owned economic relics. Golden Contract actual owned level binds extraction receipt (12/25/45 gold, L3 +1 extraction fragment, separate from event fragment budget); prior clears validated against immutable fixture starting level, revise when normal market admits it. Scavenger original conditional 20/40/40%, 5/5/15 gold, per-phase offered caps 20/35/45; L3 conditional 10% fragment through shared cap, no opening/overrun fragment. No opening rolls; roll maintained after cap. Bulldozer shared real strike +15 destruction, L2+ +5 nonlethal, caps 45/60/75; L3 deterministic 1/2 replacement with stable action ID, even at gold cap. Eligible fusion/breach only, excludes purge/maintenance/opening and direct laser/singularity/combustion; broader Heavy and environmental interactions pending. Gold feedback and original upgrade effect; localized relic names. Schema 15 adds phase gold counters, reset at entry. Six targeted tests; CI unconfirmed. No shop expansion or public deploy.


### M3.2b1 — Thermal Core and Extreme Pressure (candidate)
Thermal Core permanent center L1/2, center plus four corners L3, derived from actual fixture ownership, initialized before play and regenerated at phase entry; retained through real rotation, random terrain excludes these cells. Normal hotzone geometry and factor unchanged, permanent center pays 20 L2+, other cells 10, relic gold cap 30/50/70 offered per phase, opening gives no relic gold; diagonal doubles only credited group gold under its own cap. Original thermal artwork/feedback and provenance. Extreme Pressure additive base layer +.5/.75/1 per occupied cell above 15/12/12, max +5/7.5/10, common density snapshot pre-wave before any group consumes cubes. L3 at >=23 cells real paid-launch fusion proposes once/action through existing shared refund ledger, max3/phase. Schema16 adds thermal gold counter and validates required owned cells. Five test groups; new CI unconfirmed. No shop expansion, no public deploy. Condensatore/Metronomo/Cascade Amp deferred to next substep; Event Horizon permanent overlap not yet admitted.


### M3.2b2 — Capacitor, Metronome, Cascade Amplifier (candidate)
Three fixture-owned relics. Condensatore 15/30/30% for actual 4+ groups, L3 6+ guaranteed; only paid launch, at most one recharge per action, capacity1 and cap1/2/2 per phase. Eligibility anticipates actual Joker debit; commit consumes first then uses existing rechargeGadgets, ownership and charge-use consistency validated. No roll when full/capped. Metronome .4/.6/.6 streak increment via original multiplier, one streak count per productive paid launch (not per wave), no free gadget/opening growth, L3 once-per-phase shield latched; legacy nonowned streak behavior unchanged. Cascade Amp increments 2/3/3 per real wave, shared scoring priority uses same factor, L3 real wave5 emits one value3 at a free nonblackhole cell, no opening/gadget emission. Uses original fusion/emission/Joker ready/streak shield feedback, localizations. Schema17 adds shield-used flag; recharge ledger already existed. Six test groups added, including committed Joker consume/refill and actual combo score; fifth wave spawn helper tested but full long-cascade browser fixture still open. No shop/public release. Resonance next.


### M3.2c1 — Capitalism, Last Breath, Architect, Resonance (candidate)
Four fixture-owned relics. Capitalism additive .1/.2/.3 per 40 wallet, cap +2/4/6, pre-action snapshot not live cascade income. Last Breath multiplicative pre-launch energy threshold 5/3/1 per GDD, excludes gadget/opening/overrun. Architect uses actual canonical group center, corner ×3, edge L2 ×1.5/L3 ×2, corner L3 +2 extra promotion (total +3), original corner-only semantics rather than stacking with Critical Mass; max10. This resolves terse GDD promotion wording in favor of V1. Resonance qualifies from real wave3 (not numerical amplified combo), +10/25/25 once/action cap30/50/50 offered per phase, L3 heated group may propose one shared fragment once/action, no opening/overrun fragment. A later heated group can qualify separately from gold. Existing shared overrun and event caps apply. Original corner/edge/resonance feedback, source provenance and localized descriptions. Schema18 for resonance counter. Six targeted tests incl actual three-wave fixture and snapshot invariance; new CI unconfirmed. Superconductor remains separate next substep. No ordinary shop or public release.


### M3.2c2 — Superconductor, Wall Crusher, Overdrive (candidate)
Three fixture-owned scoring relics. Sbriciolatore tracks at most 30 actual removeWall destructions across run, only actions before portal, no opening/administrative destruction. Supported laser, fusion, breach, combustion and singularity removals count; direct environmental removal integration remains open. Additive .1/.2/.3 per wall, caps +3/6/9, snapshot per wave, L3 +500 max2/action separately from Catalyst. Overdrive actual nonzero rotation refreshes 3/5/5 subsequent paid launches, ×2/2/3 fixed pre-action factor, no stacking/refill, no gadget benefit/debit, phase reset. Superconductor original streak cap5/8/8 and V2 productive launch growth (one/action for owned relic), L3 3 consecutive productive launches at cap, no overrun/gadget/opening charge, one safe free-cell 10 per phase, full board defers, spawned cascades share action bounds. Original overcharge/overdrive/shatter feedback and localization; schema19 adds bounded counters. Seven targeted test groups, new CI unconfirmed. No shop/public release; next physical family and remaining nonphysical relics.


### M3.3a — Magnet and Mirror (candidate)
Two further fixture-owned physical relics. Magnet axial one-cell attraction radius2/3/3, Diagonal L3 genuine diagonal +2 radius, L3 union of adjacent wall targets per originating group, one layer each. Transfers resolve after simultaneous groups, stable board order, do not move already selected/current-action clones/frozen/blocked/hole targets. This intentionally protects group geometry rather than copying the legacy interleaved mutation; each pulled cube at most once/wave. Detonation enters shared strike logic, crusher counts real destruction; Bulldozer/Catalyst magnet rewards still excluded pending full destruction-source audit. Mirror 4+ group, 1/2/2 copies, original base value+1 (L3 +2), cap10, max one successful trigger/paid launch and 2/3/3 clones/phase, no opening/gadget cloning, no clone-origin Mirror/Magnet recursion within action. Safe free cells and stable IDs, actual clone can fuse. Original duplicate/attract/impact optics and projected endpoints, motion sprite originates at true source. Schema20. Seven targeted test groups, new CI unconfirmed. No shop/public release. Remaining physical relics and sound/visual comparison open.


M3.3a repair: corrected invalid Magnet II fixture geometry (CI 47521492631); introduced transitive same-action clone lineage to exclude descendants from physical triggers. New tests require actual movement and preserved lineage; CI pending. No schema change.


### M3.3b1 — Ballast and Sniper (candidate)
Two further fixture-owned relics. Ballast delegates paid/real cascade settling to original shared gravity with admitted ownership; heavy threshold6/5/5, swaps unfrozen 1–2, L3 crush1 +1 cap10, no direct rewards; records displaced cube route and updates actual max. Administrative entry still uses no relics; opening cascades use real shared gravity. Sniper primary non-Joker long shot (4+ cells) must survive as canonical fusion center; one promotion wave per launch, resolved after committed groups to avoid stale geometry. L1 cardinal, L2/3 3×3 with owned Möbius axes, promotions 1–4 and original weak wall points 80/150 (no wall fragment). L3 transient hazard sealing, permanent thermal cells protected; direct long-hole shot seals and consumes shot without old implicit refund. L3 promoted provenance durable, ×3 group score once then consumed on fusion, no recursive promotion. Actual original ballast/crush/upgrade/triple/sealed/neutralize optics; copied field frame snapshots for mutation safety. Schema21 adds optional owned isSniperPromoted flag. Six test groups, CI not certified. Terremoto next; no public deploy.


### M3.3b2 — Quake and Entanglement (candidate)
Two further fixture-owned physical relics. Quake after actual nonzero paid rotation and initial settling/fusion, target gravity-facing edge: L1 one seeded value1, L2 all value1, +50 each (legacy), L3 one seeded wall converts to1, counts real Crusher destruction but no fragment/direct Bulldozer reward. No opening/admin/ordinary/zero-rotation trigger; resulting cascades are resolved as rotation. Entanglement actual instant portal only, positive candidates, disjoint pairs1/1/2, +1 each capped10. L2+ original equal pair qualifies for ×2 on genuine same-action fusion containing both IDs, not forced or phantom points; pair factor does not stack; no durable charge and no repeated portal exchange. Explicit GDD interpretation instead of V1 flat oldV*20 score. Original exchange/resonance/quake/transform projections. No schema change. Six test groups including real committed portal fusion, actual rotation, replay and all orientations; zero-degree manual test still pending. CI unconfirmed. No shop/public release.


### M3.3c1 — Time Warp and Eclipse (candidate)
Two further fixture-owned temporal relics. One shared rotationInterval drives initial board, actual reset, next-phase entry, durable bounds and HUD dial; normal5/6/8/8, kinetic2 except Time Warp III5. Core-specific precedence remains open until other nuclei admitted. Eclipse uses sum of historical paid launches plus current board launchCount, every10/7/7 across the run, fixture ownership immutable, no extra counter or RNG on no eligible target; hold/gadget do not tick. L1/2 seeded minimum positive removal +500 legacy points, L3 only value1/2 promotion to3 (no downgrade), one trigger per paid launch after rotation before final streak, actual cascades resolve. No separate V1 eclipse/anomaly score multiplier (not specified by V2 GDD). Original eclipse/mutation optics. Schema21 unchanged (new fixture IDs, existing fields); six targeted test groups added, new CI unconfirmed. Natural cross-phase timing and manual 0-degree quake test still open. Phoenix next. No public deploy.


### M3.3c2 — Phoenix and Apocalypse (candidate)
Phoenix original fusion casualty revival probabilities 30/60/100%, value1 at L1, random1/2 at L2/3, L3 original 8+ retained. Phase cap2/3/4, one attempted original ID per action, no opening/administrative/area-destruction revival; same IDs restored only after simultaneous groups resolve, safe empty nonhole cells, subsequent genuine cascades allowed. Apocalypse follows V2 combo6+ (amplified numeric combo qualifies), once per paid action with actual affected material, cap2/phase, removes 1–2 for legacy +50 each; L2/3 +2500 once, no legacy +50 gold (GDD compensation points only). L3 thaws and removes transient fields, retains permanent thermal cells, no direct wall/fragment rewards. Trigger after wave and physical relic transfers, before next settling. No extra effect on empty target set. Original rebirth/apocalypse/apocalypse_bonus/points optics. Schema22 adds owned phase counters, reset on entry. Seven test groups including real two-wave amplified combo and seeded replay; new CI unconfirmed. No public deploy.
