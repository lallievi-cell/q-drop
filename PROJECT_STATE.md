# Q-DROP — Project state and handover
Last updated: 2026-12-05 (Europe/Rome). Owner: Luca. This is the living entry point for development continuity across conversations. Update it after every milestone and before switching chats. The code at the referenced commit, approved contracts and actual CI evidence take precedence over summaries. Do not treat proposals as shipped features.

## Current release
- Main gameplay milestone: Core Specializations V1, playable solo-player **beta**, merged via [PR #22](https://github.com/lallievi-cell/q-drop/pull/22) at `137167a5c16a41b9056337bc8640eab9a37ea4e2`. Validated candidate `7af1fc5865cb279e69876d77bc2ab3965a4b192b`.
- [Production](https://lallievi-cell.github.io/q-drop/) — deployment [47447901958](https://github.com/lallievi-cell/q-drop/actions/runs/47447901958) succeeded; documentation commit deployment [47448061193](https://github.com/lallievi-cell/q-drop/actions/runs/47448061193) also succeeded. Actual device build SHA is not independently verified.
- [Final validation](https://github.com/lallievi-cell/q-drop/actions/runs/47444368814) succeeded; [holdout report](https://github.com/lallievi-cell/q-drop/actions/runs/47444368814/artifacts/15896989925). CI artifacts expire; key results retained below.
- Backup branch: `backup/pre-core-specializations-2026-12-04`, prior main `7da3090c95c9b9e5c24b567390e155bad2e29bd4`. Export profile before rollback; old app cannot resume V3 active runs. Avoid rollback during an active run. Human playtest and balance sign-off remain outstanding; release as beta is an explicit decision, not a claim of full parity.

## Product vision and guardrails
Mobile-first 5x5 gravity puzzle roguelite, deep strategic choices, rewarding meta-progression, diverse builds and run routes, strong cohesive quantum/sci-fi art direction. Hades II is a benchmark for polish, meaningful choices and replayability, not a design to copy. Preserve distinctive gameplay, IT/EN localization, accessibility/reduced motion and existing player progress. Current stack: React/Vite, Framer Motion, localStorage, GitHub Pages/PWA, Vitest and Playwright Chromium via Actions. Before implementation confirm actual repository tree and contracts.

## Roadmap and status
Roadmap reconstructed from prior planning conversation; scope/order after current milestone is provisional until the next detailed implementation plan is approved.
| Phase | Status | Notes |
| --- | --- | --- |
| 1 Engine foundations | Integrated | PR #15; persistence, async input guards, shared scoring/turn rules, deterministic headless harness. Continued extraction and production React scheduling tests outstanding. |
| Side work: Discovery Archive and home | Integrated | PRs #16–19 and #21; 12 milestones, dedicated art, shared panel shell, responsive home, six core artworks, build SHA. |
| 2 Core Mastery V1 | Integrated | PR #20, 6 cores x 3 ranks, 180 total fragments, versioned checkpoints. |
| 3 End-of-run recap | Basic version integrated | PR #20 includes mastery recap; verify full original phase-3 scope before marking complete. |
| 4 Core Specializations V1 | Merged beta | PR #22; Pages deployment succeeded, device verification and human playtest outstanding, residual diagnostics below. |
| 5 Sectors and alternate routes | Approved / PWA upgrade and 3,240-run smoke validated | [Quantum Expedition / Quantum Atlas V1](docs/QUANTUM_EXPEDITION_V1.md): route graph, candidate mathematics, art bible, architecture, persistence V4, QDR2, study and release gates; isolated development branch; no live gameplay changes. |
| 6 Bosses and expeditions | Planned | Scope to design. |
| 7 Quantum circuits | Planned | Scope to design. |
| 8 Resonances | Planned | Scope to design. |
| 9 Experimental chamber | Planned | Scope to design. |
| 10 Instability/endgame | Planned | Scope to design. |
| 11 Overall balance and polish | Planned | Include human testing and endgame tuning. |

## Authoritative gameplay documents
- [CORE_MASTERY.md](docs/CORE_MASTERY.md): contract and tuning history; status text reflects older development slices, not current main.
- [CORE_SPECIALIZATIONS_APPROVED.md](docs/CORE_SPECIALIZATIONS_APPROVED.md): approved plan plus tuning/validation amendments. Later amendments supersede earlier values.
- [CORE_SPECIALIZATIONS_V1.md](docs/CORE_SPECIALIZATIONS_V1.md): detailed earlier draft, superseded wherever approved contract/code differs.
- [coreConfigurations.js](src/engine/coreConfigurations.js), [coreRules.js](src/engine/coreRules.js), [coreEffects.js](src/engine/coreEffects.js): actual registry and current formulas. [storage.js](src/utils/storage.js), [configurationProgress.js](src/engine/configurationProgress.js), [runShare.js](src/engine/runShare.js), [useGameEngine.js](src/hooks/useGameEngine.js): actual integration and persistence. Inspect these before changing any numbers.

### Mastery V1
Rank I: clear phase 3. Rank II: rank I plus lifetime threshold. Rank III: rank II plus same-run proof recorded at clear of phase >=6. Rewards 5/10/15 fragments, one-time, total 180. Random eligible runs only; tutorial, daily, manual and ambiguous legacy runs excluded. Proof may precede rank II. Idempotent absolute checkpoints; keep terminal receipt until profile write succeeds.
| Core | Lifetime II | Same-run III |
| --- | --- | --- |
| Standard | 110 resolved groups | 30 groups + 3 gravity directions |
| Caliber | 45 precision groups | 12 precision groups |
| Cartographer | 100 captures | 30 captures |
| Heavy | 30 actual walls destroyed | 8 walls |
| Chaotic | 12 productive rotations | 3 productive rotations |
| Greedy | 24 distinct paid relic/level acquisitions per run summed | 4 distinct paid relic IDs + 5 valid paid acquisitions |

### Specialization V1 frozen candidate coefficients
Original configuration unlocked with its core; first alternative mastery II, second III, no charge. Immutable run loadout distinct from menu preference; tutorial/daily use original; manual seed has no mastery eligibility. QDR1 sharing requires matching rules version, unlocks, seed and decisions. Active save V3, rules version 1. Do not silently normalize an invalid active run to another loadout.
| Core | Original ID | B (rank II) | C (rank III) |
| --- | --- | --- | --- |
| Standard | equilibrium | synthesis: ordinary homogeneous groups 2–3 x0.95, 4 x1.20, 5 x1.30, 6+ x1.40; sequential/assimilation/precision and joker excluded | resonance: wave 1 x0.95, wave 2 x1.30, wave 3+ x1.50 |
| Caliber | mandrel | frequency: precision base limit 2, cooldown 2 | compression: limit 4, cooldown 4 |
| Cartographer | tracker | geometer: refund actually consumed move every 3 captures, max 1/phase | explorer: first launch of beacon cycle promotes eligible 1/2 by one, no stack with Survey Coil |
| Heavy | demolisher | recycler: no starting Bulldozer, fixed wall (4,2), +12 gold/wall actually destroyed, cap 36/phase | titan: no starting Bulldozer, walls (4,1),(4,3), no extra subsequent walls, impact every 3 launches shared with breach bit |
| Chaotic | vortex | inversion: natural 180-degree rotation, outside rotation x0.95 | pendulum: alternating 2/5 natural intervals, combo +1 normal/+2 rotation, max 2 productive short refunds/phase; no overrides/zero-angle refunds |
| Greedy | merchant | investor: 20% purchase/upgrade discount, floor(15% pre-phase-reward gold) interest capped 35 | transmuter: full new purchase cost, 40% upgrade discount |
Caliber adds Chuck level 0–3 to the base limit. Original behavior/rounding preserved (except explicit global bug fixes). Score modifier applied once to already resolved group score: floor(P0 * integer percent / 100); flat separate bonuses not re-multiplied. Alternative resale capped at half actually paid acquisition price; free relic no resale payout. Refer to code and approved contract for effect exclusions, timing, transaction guards and corner cases. UI: Home -> Mastery -> Configurations, same panel shell, no additional home row; 12 coordinated transparent WebP alternative assets.

## Evidence and residual risks
Final CI 47444368814: lint/build pass; 22 test files, 164 tests pass and 1 skipped (not 165 passed); seven Chromium viewports (320x568, 360x640, 390x700, 390x844, 430x932, 844x390, 1280x800). All 12 alternatives naturally reach phase-one shop via automated UI play, with mid-phase reload; six controlled real-UI effect tests; shared code and offline reload coverage. Representative screenshots visually reviewed; not a human expedition. 36 frozen baseline traces, both pilot profiles, 540 phase-12 stress runs passed. Earlier stress detected live-cell overlap; corrected actual occupancy checks for Mirror, Magnet, Cascade Amp and Phoenix. Earlier tuning corrected sealed-lane/zero-move Entropic Shield terminal handling. Test logs contain localStorage-not-defined warnings in Node and aborted audio requests in Chromium; no reported failing test from these, investigate separately if user-visible.
Three tuning rounds 32,400 runs; first holdout 10,800; repeated final holdout 10,800 (54,000 total study runs including repeated holdout, excluding pilots/stress). 108 cells (18 configs x 3 policies x 2 profiles), 100 matched seeds per cell. Final zero incomplete, zero early-accessibility flags. Flagged cells 67 -> 55 -> 44 -> 43; overlapping flags: 23 uncertainty, 22 mastery-proof, 14 score-efficiency, 5 clear-rate. Diagnostics are not equivalent to confirmed defects or statistical significance. Paired bootstrap 95% intervals; bots not calibrated to human skill.
| Config | Policy/profile | Phase | Delta percentage points | Paired CI95 pp |
| --- | --- | --- | ---: | --- |
| Compression | specialist/starter | 9 | -13 | [-23,-3] |
| Explorer | intermediate/starter | 9 | -14 | [-23,-5] |
| Transmuter | beginner/starter | 6 | -12 | [-20,-4] |
| Recycler | intermediate/advanced | 6 | +14 | [3,25] |
| Recycler | specialist/advanced | 6 | +17 | [6,28] |
Diagnostic thresholds: phase 1 delta < -10pp; abs phase6 >10pp or phase9 >12pp; phase6 CI beyond +/-15pp; score/shot ratio outside [0.8,1.25]; conditional mastery proof difference >15pp. No incomplete runs accepted. Residual diagnostics accepted for solo-player beta only, not final balance. Prioritize human feedback especially Recycler advanced and Transmuter beginner; do not blindly tune to bot-only metrics.

## Next actions (in order)
1. Confirm production Pages deployment success and visible build revision. If PWA still serves previous version, check update/reload safely from menu; do not clear saved data.
2. Human playtest: check Mastery II/III unlock, selecting and starting alternatives, resume, score/refund/economy feedback, UI on actual mobile, relative enjoyment and strength. Report exact seed/loadout, phase, build and reproduction steps. Record evidence or defects here. If critical defect, isolate and fix in separate PR. Balance diagnostics remain open for iteration.
3. Phase 5 approved 5 December; [plan](docs/QUANTUM_EXPEDITION_V1.md), [draft PR #23](https://github.com/lallievi-cell/q-drop/pull/23), branch qdrop/quantum-expedition, backup backup/pre-quantum-expedition-2026-12-05. Pure route/board math, V4 journal, 18-loadout smoke traces, opt-in React provider and recovery validated. Atlas and four themed arenas; 24 offline-rendered WebP assets (1,096,874 bytes), 560/110/80ms cinematic policy and original synthesized cues. CI 47459436127 both jobs green, 112 bilingual controlled viewport combinations, keyboard focus/turbo/reduced motion, warm DOM mount p95 3.6ms/20 samples (CI desktop Chromium, not mobile frame or paint benchmark). PWA native waiting-worker monitor; no forced activation/reload/claim; localized indicator/settings; only after all old clients close. CI 47460333856 and 47460706856 expedition-pwa green: real two-version builds, old offline lazy Atlas, update preserves board/RNG/gold/score, two-client stale protection, new offline resume. Paired route smoke CI 47460706856: all six core shards and analyzer green, 3240 runs (18 loadouts × 3 shot policies × 2 profiles × 3 route policies × 10 matched seeds), cap P9, zero incomplete. Transit/random/balanced P6 52.7/48.8/50.4%, P9 18.8/16.5/15.6%; gold/clear 35.91/36.20/37.36. 187/324 flagged cells: 148 economy, 96 clear-rate, 70 proof (overlap). Balanced entropy .840; no aggregate ordinary route selection >75%, quarry observed clear 96.5% among 228 selections (confounded). Do not tune from 10-seed screening alone. Full tuning/holdout, matched-snapshot probes, stress, route-mode records/receipt retention, real device/human/audio/visual review and full performance tests remain release gates. No merge/deployment. Latest smoke code 73c43dd; title marker removed after run. Main unchanged. Keep Phase 4 human beta feedback visible.

4. Use deterministic paired-seed simulation, multiple policies/profiles, independent holdout, exact baseline traces and deep stress as applicable. Report limitations and quantitative outcomes; never equate a green workflow with final balance.
5. Run lint, unit/integration tests, build, responsive Chromium, reload/rollback checks, inspect real screenshots and seek human playtest. Document skips and warnings. Review latest exact head before merge, verify deployment afterwards. Beta and final release are distinct decisions.
6. Update this document with PR/commit/CI URLs, exact final values or canonical references, migration notes, residual risks, and the next step. Keep historical details in versioned docs; do not rewrite history. New chat can resume by reading this document and relevant code instead of needing the previous transcript.

## Reactor V2 — M1 first implementation slice (2026-12-05)
Owner approved implementation ("Inizia, fallo bene bene"). PR #25, branch qdrop/reactor-v2-foundations from published 36c249c, NOT stacked on unmerged V1 polish PR #24. GDD [QDROP_REACTOR_V2_GDD.md](docs/QDROP_REACTOR_V2_GDD.md) copied from design branch, approval recorded; candidate numbers not calibrated. Production V1 and existing saves unchanged.
- Implemented independent src/engine/reactor/rules.js, energyLedger.js, portal.js, contract.js, encounter.js, checkpoint.js. Separate versions, bounded ledger, per-source actual-credit caps and deterministic priorities, carry and recharge, portal threshold lock, explicit extraction and autoextract, preportal emergency shield credit, candidate reward breakdown, terminal P12. No production imports.
- Domain tests foundations/checkpoint/invariants: 100,000 synthetic transitions (50k energy, 50k encounter; NOT full gameplay runs). First implementation code ba599cf CI 47499261162 lint/unit passed; PWA success, remaining browser checks not yet confirmed at time of record. Added strict stable portal invariants, pure no-purchase encounter handoff and 12-phase terminal tests at c94c443. CI 47499435211 queued at time of record. All statuses must be refreshed before declaring pass.
- Legacy regression harness exports 648 semantic trace hashes (324 each Classic and Expedition transit) on both frozen 36c249c and candidate, 18×3×2×3 per mode, 6 shards, P6 or legitimate terminal, actual hook adapter. This is separate from Reactor domain properties. No production gameplay source modified. Test results not yet verified.
- M1 journal deliberately uses isolated pilot schema reactor-encounter-m1 and caller-supplied test key; stages canonical command before pure resolution, stale/reload/quota checks. NOT the production V5 format; lacks real board/hazard/relic/gadget/counter state, complete action receipt reconciliation, durable run-wide revision, full command target validation and actual RNG resolver. No storage keys or player profiles modified. Domain accepts trusted resolver evidence; UI cannot submit score or refund evidence.
- Decisions clarifying approved candidate: autoextract on either extra limit (4 launches OR 2 gadgets), even if other budget remains; shield administrative purge settles as separate staged event; per-source caps count actual paid units, free/cost refunds mutually exclusive; event proposals sorted deterministically. No-purchase handoff only, not a shop/Atlas implementation.
- Next: M1 actual deterministic action resolver extraction with exact frozen trace gate; map every direct moves/gold write into a typed effect event, preserve V1 adapters; gadget charge ledger and real marked-wall/mission IDs; V5 run envelope with complete board/RNG/loadout/version/portal/receipt validation and idempotent wallet/stat/mastery reconciliation; deterministic shield purge, manual rotation mid-action replay, cascade cycle detection/rollback (current waves limit validates evidence only). Explicitly do NOT declare M1 finished or V2 playable until these work. M2 vertical slice follows. M3 audit/implement all 58 relics and 18 configs; current REFUND_SOURCES registry only enforces candidate payment ceilings, does not implement triggers.
