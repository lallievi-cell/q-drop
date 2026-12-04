# Core Mastery V1 — implementation contract

Status: first pure-engine slice; not a release. Six cores, three sequential levels, 18 one-time rewards.
I: clear phase 3. II: I plus lifetime threshold. III: II plus a same-run proof recorded on a phase-clear checkpoint at phase >= 6. Proof can precede II and remains earned. Rewards 5/10/15 fragments, total 180. No gameplay modifiers or new RNG calls.

| Core | Lifetime II | Same-run III (plus phase 6 clear) |
| --- | --- | --- |
| Standard | 45 resolved fusion groups | 15 groups and 3 gravity directions |
| Caliber | 30 actual precision groups | 4 precision groups |
| Cartographer | 24 captured beacons | 8 captures |
| Heavy | 30 destroyed walls | 8 destroyed walls |
| Chaotic | 20 productive rotations | 5 productive rotations |
| Greedy | 12 distinct paid (relic, acquired level) pairs per run, summed | 4 distinct paid relic IDs |

Normal random runs only; tutorial, daily and manual seeds excluded. Losses and abandoned runs preserve committed checkpoints. No historical credit inferred. A checkpoint is absolute, with a receipt per run; replay is idempotent. Persist receipt and wallet together; do not delete the terminal checkpoint before successful profile write. Future levels IV/V and alternative configurations are intentionally not implemented.

Next integration gates: authoritative engine event hooks, versioned storage with crash reconciliation, backup/reset, shared-panel UI and end-run summary, six-core seeded regression, balance validation and Chromium layout/screenshots. Do not merge this slice alone as a completed feature.

Integration decision: old v1/unversioned boards remain resumable but their mastery is disabled until a fresh eligible run, because old snapshots cannot reliably distinguish manually entered seeds from randomly generated seeds. Import/reset explicitly invalidates active gameplay. Mastery records wall destruction independently of the pre-existing aggregate wall statistic. Rotation proof counts at most once per committed automatic/manual rotation, including its initial and post-hazard settle, but not later seismic or player gadget actions.

UI slice: same PanelHeader and tall panel, terminal wallet/filter row, original core artwork, 3 new coordinated vector rank emblems, rank/claim access inside core bay, bilingual milestone definitions and compact game-over summary. No new top-level navigation button. In-run toast and larger strategy/balance study remain pending. Browser checks compare the panel shell with Sync Terminal.

Follow-up validation: add in-run rank toast (queued around blocking overlays, 2.5 seconds, reduced-motion support), cumulative before/after in result, browser reward claim and reload regression, and three independent 100-seed six-core studies. The specialist forecast is deliberately approximate; beginner still has the harness gadget heuristics, so neither is a calibrated human skill model. The real engine still resolves all turns. Thresholds remain as specified until results are reviewed.
