# Q-DROP — Project state and handover
Last updated: 2026-12-05 (Europe/Rome). Owner: Luca. This is the living entry point for development continuity across conversations. Update it after every milestone and before switching chats. The code at the referenced commit, approved contracts and actual CI evidence take precedence over summaries. Do not treat proposals as shipped features.

## Current release
- Main gameplay milestone: Quantum Expedition V1, owner-approved playable solo-player **beta**, merged via [PR #23](https://github.com/lallievi-cell/q-drop/pull/23) at `36c249cddb1dfbd94335f0e99bbed74e55f8075d`. Candidate `16e867d622d5cff71eff24433d2da7ff6426c9d3`, [validation 47461577163](https://github.com/lallievi-cell/q-drop/actions/runs/47461577163) all three jobs successful.
- [Production](https://lallievi-cell.github.io/q-drop/) — [deployment 47461993418](https://github.com/lallievi-cell/q-drop/actions/runs/47461993418) build and deploy successful. EXP · BETA marker; new random/manual seed runs are Expedition, daily/tutorial/explicit QDR1 and older active saves stay Classic. Actual owner-device build not independently verified.
- Backups: `backup/pre-quantum-expedition-2026-12-05` before Phase 5, `backup/pre-expedition-polish-2026-12-05` at published `36c249c`. Do not roll back an Expedition V4 save without preserving raw active checkpoint/profile; old app cannot resume it. Waiting worker activates only after old game windows close. No automatic clearing.
- Core Specializations beta history: PR #22 merge `137167a5c`, final validation 47444368814, holdout artifact 15896989925, pre-specializations backup `backup/pre-core-specializations-2026-12-04`. Human sign-off remains outstanding.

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
| 5 Sectors and alternate routes | Published beta / extended tuning under review | [Quantum Expedition / Quantum Atlas V1](docs/QUANTUM_EXPEDITION_V1.md): route graph, candidate mathematics, art bible, architecture, persistence V4, QDR2, study and release gates; isolated development branch; no live gameplay changes. |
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
3. Phase 5 Expedition live beta since PR #23; [plan](docs/QUANTUM_EXPEDITION_V1.md). Latest full V1 tuning study on PR #24 branch qdrop/expedition-polish, frozen code 41ca42b and CI 47493297959 success, report artifact 15921592897: 32,400 runs, 100 matched tuning seeds per each of 324 cells, P9 cap, 0 incomplete. P3 transit/random/balanced 73.0/73.3/74.8%, P6 50.0/47.8/46.5%, P9 15.3/13.0/11.7%; gold/clear 38.41/37.93/37.24, balanced entropy .827. 70 flagged cells: 48 economy, 20 proof, 14 clear-rate (overlap); Mandrel intermediate advanced balanced P6 -22 pp [-32,-12] paired CI, Vortex intermediate starter balanced P9 -17 pp [-26,-8]. No aggregate ordinary route selection dominance >75%. These are screening diagnostics (many comparisons, no multiplicity correction), not evidence of causal individual-route effects. Next matched shop replay probes (same full JSON-valued context, engine/shot/route RNG, counters and route before intervention) in 12 shards; first exact-prefix unit test green on 1d6a58f CI 47493712022. New engraved sector seals, accurate point-per-available-move/base-contract percentage comparison, route-tinted inspector and honest gold labels implemented, broader UI/PWA verification pending. No new gameplay values yet: freeze V1 for existing saves/QDR2 codes; if rules tuned, introduce explicit version and preserve old graph/spec/replay. Need matched feasible sample, candidate study and independent holdout; stress, route-mode records/receipt retention, real device and human review remain open.

4. Use deterministic paired-seed simulation, multiple policies/profiles, independent holdout, exact baseline traces and deep stress as applicable. Report limitations and quantitative outcomes; never equate a green workflow with final balance.
5. Run lint, unit/integration tests, build, responsive Chromium, reload/rollback checks, inspect real screenshots and seek human playtest. Document skips and warnings. Review latest exact head before merge, verify deployment afterwards. Beta and final release are distinct decisions.
6. Update this document with PR/commit/CI URLs, exact final values or canonical references, migration notes, residual risks, and the next step. Keep historical details in versioned docs; do not rewrite history. New chat can resume by reading this document and relevant code instead of needing the previous transcript.

## Q-DROP 2.0 — proposed design pivot (5 December 2026)
Owner requested a detailed GDD before implementation after raising the reset-energy/route-choice issue. See [QDROP_REACTOR_V2_GDD.md](docs/QDROP_REACTOR_V2_GDD.md) on branch qdrop/reactor-v2-design. Draft candidate rules, no production changes; wait for approval of core vision and candidate baseline, then M1 pure reducer and energy ledger. All 47 normal + 11 rare catalog IDs audited once; 18 configurations, 9 anomalies and two base gadgets included. Current live Expedition V1 unchanged. PR #24 retains art/telemetry experiments, not a balance sign-off. 5,932 matched pairs verified 47493884362: shelter +2.76pp, overload -2.72pp, drift -8.10pp, quarry -1.05pp; previous gold estimates incomplete because phase clear and bounce gold were missing from totalGoldEarned. Corrected telemetry/board condition/Drift90 test-only candidate unmerged at 4552288; do not base V2 economy decisions on old estimates. Later roadmap phases contingent on vertical slice validation. No QDR2/V4 semantic mutation. All candidate values and art/performance/human gates in GDD.
