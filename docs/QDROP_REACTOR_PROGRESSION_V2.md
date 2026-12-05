# Q-DROP Reactor V2 — progression & campaign direction
Status: candidate design following owner direction 2026-12-05; not a release or calibrated result. Extends GDD §§2,4,6,7,10. Preserve V1 profile/unlocks and original artwork. No new public mode until gates.

## North star
A failed expedition has value: a new discovery, skill knowledge, measurable permanent development or a milestone. A later successful run should feel earned through both mastery and better preparation, not through unlimited score bonuses or forced farming. Hades II is a quality/pace reference, not a feature or asset template.

## Three progression layers
1. Profile: existing fragments and research constellations, owned relic unlocks, cores and mastery. Separate discovered/researched/equipped. A discovered item is visible, not automatically available; research admits it to a future pool, not inventory. Preserve previously acquired rights, no repurchase/reset; separate versioned V2 receipt/record. Reuse existing Meta-Shop and discovery/mastery shell, evaluate onboarding and navigation.
2. Preparation: immutable per-run research snapshot; candidate curated pool 8 T1, 6 T2, 4 T3, core kit affinity when researched. Starter pool includes nonunlockable normal catalog. All 47 ordinary / 11 rare catalog entries preserved. Candidate next-encounter phase eligibility using existing minPhase + tier offsets; rare boss affinity and four-slot cap separate. No reroll based on reloading or meta purchases mid-run. Research focus/pinning by constellation candidate after paired offer dilution study; no guaranteed overpowered item. Do not equate wider pool with a stronger build.
3. Run: earned gold, slots, upgrades, rare drafts, carry, optional challenges and meaningful route decisions. Loss removes temporary equipment but preserves legitimate profile receipts. V1 meta unlocks remain; permanent bonus experiments bounded and optional.

## Meta economy candidates (not enabled)
Baseline original fragments on extraction (P3 10, P>3 5 plus existing event cap); one-time discovery/mastery milestones not repeatable. Test failure credit: for non-manual-seed eligible completed losses after >=8 paid actions, candidate 1 fragment if no clear reward and no abandonment; compare no consolation and 1 fragment. Require actual play, finite per-run receipts; no instant restart reward. Early research costs must be studied vs actual time-to-unlock, not inherited unquestioned (V1 prices often 75–500). Candidate target: first meaningful permanent choice in 1–3 legitimate runs, another in 2–5 early runs, no guaranteed win. Compare no permanent boost vs capped preparation: up to +2 starting energy total or +1 carry cap (not both by default), alternate starting flexibility, no permanent score multiplier. Acquisition budget target remains 1–2 before P3, 3–5 before P6. Investigate obsolete meta upgrades and migration mappings; preserve purchase value or grant reversible conversion, never silently delete. Cost curves, consolation and slot caps are tuning parameters, not implemented gameplay.

## Campaign
Baseline 12 encounters: 4 x 3, boss at P3/6/9/12. Each sector needs distinct mechanics, silhouette, chassis, color palette, music and route decisions; avoid four reskins. Candidate variant 14 (3+3+4+4), boss at 3/6/10/14, or 16 (4+4+4+4), boss at 4/8/12/16. Compare elapsed time, actions, meaningful choices, dead time, build maturation, new player clear and exhaustion, not number of phases. Baseline target 20–40 min normal play, measure actual human session times; allow safe resume. No final increase until P12 works and data support it.
- Fracture: cyan crystal, navigation and gravity onboarding; early challenge readable, two ordinary encounters + boss.
- Forge: copper/amber, walls/thermal, destruction vs resource routes; alternate objective contracts.
- Probability Sea: violet interference, portal/exchange, uncertain trajectories and stabilization choices; real strategic difference, not random punishment.
- Entropy: red/black lens, decay/blackhole and late build stress; explicit climax, optional multi-stage final boss after P12 baseline. 
Sector mechanics telegraphed, mandatory hybrid conditions have announced score fallback; no forced grind. Difficulty curve should measure P1/3/6/9/12 conditional and cumulative success, real time-to-first-boss/clear, profile power strata and skill strata. Target first clear in reasonable learned play; candidate P12 advanced intermediate 15–35% from original GDD; no hidden adaptive difficulty. Preserve seed, independent RNG streams, exact reward receipt, profile high-water mark, separate leaderboard, no postportal farming.

## Implementation order / gate
M3.7a full catalog acquisition planner and browser repair; no actual new market grants until phase ownership reconciliation. M3.7b integrate immutable run research snapshot, frozen shop offer batches and purchase/upgrade/resale actual paid history; adapt relic ownership checks to encounter-time vs next-phase loadout (golden contract, thermal, gadgets, precision, rotation interval), all normal catalog. M3.7c full boss draft affinity, rare slots and correct rare classification (old pilot RARE_IDS omitted origin-bound pair, fixture levels must be audited before migration). M3.8 read-only V1 profile bridge and versioned meta receipt, unlock/mastery grants only after replay/fault tests; research UI. M4/M5 routes/full P12, sector differentiation and completion. M6 paired seed balance and holdout plus real tester runs for meta economy and length variants. M7 original art/audio comparison, actual devices; M8 public beta only explicitly authorized. 
Candidate planner tests do not mean full shop active. Browser regression correction pending CI. No public deploy.

### M3.8a implementation checkpoint
The curated start now reads committed V1 unlocks, mastery ranks and equipped configuration in a separate read-only bridge. The frozen research snapshot uses only actually unlocked ordinary relics, not discovered ones. Invalid or inaccessible legacy data blocks curated start without altering the source. Existing V1 fragments are displayed; existing upgrade values remain preserved but no conversion or V2 benefit is enabled yet. Next design and validate a separate idempotent terminal receipt store, then consider grants. Original V1 active run ownership and pending V1 reconciliation remain with the V1 provider. No new public mode.

### M3.8b1 candidate terminal archive
Curated random-seed starts now carry explicit progression eligibility; manual seed and restricted baseline are practice. An isolated per-run receipt records terminal fragments, acquisitions and records; zero-fragment losses after eight preportal paid launches receive candidate one-fragment consolation. Explicit claim only after rare draft completion or loss, no abandoned runs. Archive is separate from V1 and not spendable yet. No final meta economy decision before simulation and human calibration; quota/reload/conflict audit continues.

### M3.8b2 archive gate
Terminal receipt exact identity, archive scan consistency, conflict display and retry added. Prepared actual P3 rare-claim and browser loss/quota/reload paths under CI. Before introducing spending, use an exclusive cross-tab transaction authority (e.g. Web Locks plus versioned canonical purchase journal, fail closed when unavailable) and replay against earned receipts. No shared mutable balance; no spend of V1 currency; candidate cost tiers still require balance data.

### M3.8c1 candidate Observatory
Spendable V2 fragments now fund original research constellation nodes through a serialized journal; candidate price max(2,ceil(V1 cost/50)). A purchase changes only subsequent run eligibility, not initial equipment. Existing V1 unlocks remain free inherited rights. Advanced nodes clearly disclose that P4+ is not yet playable. UI uses original archive/relic artwork, not a generic shop. No permanent energy/score bonuses yet, no final cost or session-length calibration. Browser without Web Locks cannot purchase. No public deploy.

### M3.8c2 candidate preparation
One equipped starting protocol only: Battery I (+1 E on P1, 2 fragments), Battery II (+2 E total on P1, 5 fragments after I), or Orbital Supplies (+10 G initially, 3 fragments). None is valid. These are candidate parameters, not tuned outcomes. Carry-cap protocol postponed until later encounter caps provide meaningful advantage. No score bonus, no V1 upgrade conversion, no stacking. Ownership paid from same V2 journal; frozen run loadout.

### M3.8d1 mastery candidate
V2 rank I requires P3 clear; rank II uses the unchanged six original lifetime targets on new committed V2-only events. Rank III V2 remains P6-gated; inherited V1 rank III stays available. Advanced core candidate unlocks after one/two/three distinct core families finish P3. Terminal archive only; no abandon or postportal credit, no automatic fragment rank rewards yet. New unlock timings require full campaign balance. V1 ownership is never replaced.

### M3.8d2 mastery credit
Original +5/+10 rank I/II rewards derive from new-format V2 clear receipts and cumulative actual metric totals; one entitlement per core/rank, independently of receipt replay and research purchases. Older no-metrics phase records remain recognized but need a new verified clear for credit. No V1 balance copied; III proof and +15 deferred until P6. Rank credits are spendable in the same V2 journal; no additional mutable currency ledger. Calibration pending.

### M5b1 Master trial
Original rank III proof evaluated on a single P6-completed receipt with actual committed V2 gravity mask and distinct paid purchases. Lifetime rank II still required, +15 derived once. Existing V1 rank III inherited, older V2 receipts without proof do not grant III. Before expanding beyond P6 freeze proof at an actual qualifying phase clear. Candidate proof feasibility still needs natural P6 data.

### M5b2 frozen P6 proof
At actual P6 extraction store exact totals, gravity mask and distinct paid keys. Later actions affect lifetime only; a failed P6 proof cannot become completed at P9 from late totals. Legacy P6 terminal receipts remain valid. Three-sector mode reaches P9; proof and economy still need natural-run calibration.

### M5c1 reference campaign
Seeded-v5 reaches all 12 reference phases with distinct victory receipt, four independent rare drafts and frozen P6 mastery trial. Final seal is a trophy/discovery, not a P13 transition. Keep P12 existing anomaly as provisional finale per GDD; original multi-phase boss deferred. Natural run evidence required before 12/14/16 length decision.

### M6a explicit length candidates
Preferred14 is still the target candidate: P3/6/10/14 bosses, adds ordinary encounters P9 and P13; 16 inserts one before each boss, P4/8/12/16. Preserve P12 anchors (including terminal target) and insert a rounded geometric midpoint between previous ordinary and boss targets; budget and base gold interpolate by anchor, not physical index. Four rare drafts, 8/10/12 ordinary shop opportunities. P16 second-boss mastery checkpoint becomes P8. These plans are not active gameplay yet; migrate immutable per-run schedule consistently before paired comparisons. First natural P12 diagnostic 72 paired runs uses real runtime without prepared boards, records blocked separately and logs action/phase/clear/purchase counts; no human duration or calibrated win-rate conclusions from this small sample.
