# Core Mastery V1 — implementation contract

Status: first pure-engine slice; not a release. Six cores, three sequential levels, 18 one-time rewards.
I: clear phase 3. II: I plus lifetime threshold. III: II plus a same-run proof recorded on a phase-clear checkpoint at phase >= 6. Proof can precede II and remains earned. Rewards 5/10/15 fragments, total 180. No gameplay modifiers or new RNG calls.

| Core | Lifetime II | Same-run III (plus phase 6 clear) |
| --- | --- | --- |
| Standard | 110 resolved fusion groups | 30 groups and 3 gravity directions |
| Caliber | 45 actual precision groups | 12 precision groups |
| Cartographer | 100 captured beacons | 30 captures |
| Heavy | 30 destroyed walls | 8 destroyed walls |
| Chaotic | 12 productive rotations | 3 productive rotations |
| Greedy | 24 distinct paid (relic, acquired level) pairs per run, summed | 4 distinct paid relic IDs + 5 valid paid acquisitions |

Normal random runs only; tutorial, daily and manual seeds excluded. Losses and abandoned runs preserve committed checkpoints. No historical credit inferred. A checkpoint is absolute, with a receipt per run; replay is idempotent. Persist receipt and wallet together; do not delete the terminal checkpoint before successful profile write. Future levels IV/V and alternative configurations are intentionally not implemented.

Next integration gates: authoritative engine event hooks, versioned storage with crash reconciliation, backup/reset, shared-panel UI and end-run summary, six-core seeded regression, balance validation and Chromium layout/screenshots. Do not merge this slice alone as a completed feature.

Integration decision: old v1/unversioned boards remain resumable but their mastery is disabled until a fresh eligible run, because old snapshots cannot reliably distinguish manually entered seeds from randomly generated seeds. Import/reset explicitly invalidates active gameplay. Mastery records wall destruction independently of the pre-existing aggregate wall statistic. Rotation proof counts at most once per committed automatic/manual rotation, including its initial and post-hazard settle, but not later seismic or player gadget actions.

UI slice: same PanelHeader and tall panel, terminal wallet/filter row, original core artwork, 3 new coordinated vector rank emblems, rank/claim access inside core bay, bilingual milestone definitions and compact game-over summary. No new top-level navigation button. In-run toast and larger strategy/balance study remain pending. Browser checks compare the panel shell with Sync Terminal.

Follow-up validation: add in-run rank toast (queued around blocking overlays, 2.5 seconds, reduced-motion support), cumulative before/after in result, browser reward claim and reload regression, and three independent 100-seed six-core studies. The specialist forecast is deliberately approximate; beginner still has the harness gadget heuristics, so neither is a calibrated human skill model. The real engine still resolves all turns. Thresholds remain as specified until results are reviewed.

## First balance iteration (1,800 runs)

GitHub Actions study 47417238102: 100 matched seeds per core and policy, three policies. All three study jobs passed. Mean characteristic events among runs clearing phase 3, for intermediate/specialist: Standard 36/36, Caliber 13.53/13.74, Cartographer 30.64/34.21, Heavy 7.68/7.76, Chaotic 0.65/3.22, Greedy 6.18/6.18. Adjust cumulative thresholds to 110/45/100/30/12/24, giving approximately 3–4 meaningful specialist runs and 4–6 meaningful beginner runs on the conditional mean. Chaotic intentionally rewards a rotation-oriented strategy; intermediate immediate-match policy remains slow. These are estimates, not measured sequential unlock times. Keep all fragment rewards unchanged. Add candidate proof counts measured before phase-6 shop purchases to tune tier III on the next study. No change to gameplay balance.

## Tier III tuning

Study 47417695031 measured candidate thresholds at phase-6 clear before shop purchases. Specialist pass rates among phase-6 clears: Standard 30 groups 37/61, Caliber 12 precision 55/76, Cartographer 30 captures 42/53, Heavy 8 walls 44/63, Chaotic 3 productive rotations 54/97. Greedy 4 distinct was nearly automatic (67/68), while 5 distinct was not reached, so retain 4 distinct and require 5 paid acquisitions (normally one upgrade or a fifth new relic), to be validated. Wall removal now also counts actual destruction through gravity hazards and Quake transformation, without altering original global statistics or score. Finished checkpoint is written once; profile imports/resets restricted to main menu to prevent active-action races. Rank and currency rewards remain unchanged.

Screenshot checks explicitly wait for the real overlay and panel opacity to reach 1, rather than assuming DOM attachment or CSS animation completion means a Framer Motion transition has finished. Mastery screenshots use viewport capture.

## Final release checks

Generated transparent rank artwork replaces the three SVG display assets (96×96 WebP, ~6.2 KB total). Compact rank grid avoids narrow-screen overflow. Browser integration checks real standard Cartographer launch/beacon/resume and a controlled phase-3 near-clear snapshot followed by real fusion and reward claim/reload. This is not a full naturally played three-phase browser run; full-run engine simulations are separate. The older v1 application cannot read a v2 active run, and may discard new mastery fields when saving its profile. Export a profile backup before rollback; rollback during a v2 run is not safe for that active run. Re-import the new-version profile after returning to v2.
