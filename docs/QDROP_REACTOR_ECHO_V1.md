# Echo expedition — internal design contract, v1 candidate

Echo is an optional bounded continuation after a claimed standard Ascent E victory. It must not extend or rewrite the 14-phase campaign, its immutable receipt, mastery, conquest or fragment accounting. This milestone implements the isolated handoff only, not playable Echo encounters.

## Handoff
Require a valid committed random Ascent E P14 victory, final rare selection completed, exact matching archived receipt and current source run ID/revision/raw. Freeze the entire source draft under a distinct local-storage key. Same source capture is idempotent; another source cannot overwrite it. Validate source and receipt on read, even after normal draft is discarded. Preserve board, terrain, rotation, reserve, upcoming piece, RNG state, gadget ledger, owned relic levels, frozen research, preparation and wallet. Original score/fragments remain separate. Existing local-client trust boundary, not cryptographic anti-cheat.

## Candidate encounter plan
Three encounters; target = ceil(canonical Ascent E P14 target * 1.10/1.25/1.45). Themes: Forge echo, Probability echo, Entropy echo. Provisional parameters, not calibrated gameplay. Exact entry cleaning, energy allocation, gadget recharge, terrain rotation and final challenge contract remain to be implemented. No extra fragments, mastery, conquest seals or research rewards.

## Next implementation gates
1. Independent Echo runtime/action journal and immutable source binding; explicit resume/discard; quota and stale-write failures do not mutate source or normal archive.
2. Reuse real board resolver and legal movement, reserve, relic and terrain behavior, with explicit phase-boundary reset and validation. No fresh ordinary run disguised as continuation.
3. Three actual encounters with bounded deterministic replay; own score/record and terminal state; no extra currency.
4. Natural matched studies from authentically won campaigns; calibrated targets/energy and real Chromium handoff, play, reload, completion and return.
5. Expose continuation CTA only when playable and verified. Preserve previous save schemas and current live V1.

## M9.6b internal runtime
Each Echo encounter is a distinct immutable one-phase practice contract, 40/42/44 base energy (existing equipped battery +0/1/2), existing canonical cleanup and wall placement, re-keyed inherited blocks to prevent action-ID collisions, stage-specific signature pulse on rotation. No shop or rare draft; carry wallet/relics/board/RNG/reserve, reset per-encounter counters and gadget charges, keep consumed shield and Supernova. Stage journal stored under separate Echo key; completed stages and current draft bound to original handoff. Advance only after extraction, three encounters max, no normal receipt. No UI yet; target and energy provisional. Source remains unchanged. Browser and full three-stage traversals still needed.

## M9.6c — terminal archive and full boundary coverage
Each normal source run can earn one Echo terminal record (loss or victory). Store its full committed envelope under a distinct archive key, derive stage scores/targets/launch counts, total and best metrics from validated terminal state, recheck source receipt even after releasing active handoff. No additional fragments. Claim is idempotent and rejects active/stale/conflicting state. Release only after exact archive claim; interruption between active and handoff removal cannot restart an archived source. Full controlled three-stage fixture exercises real launches/extraction, advancement, stale runtime, exact restore and record persistence. Natural difficulty remains untested. Full envelopes consume local storage; quota errors fail closed, retention policy/UI still needed.

## M9.6e — matched Echo B calibration
Five natural source wins: A clear counts 1/0/0, first-stage mean ratio 47.1%, four energy losses across stages and one grid loss, all five opened with six walls. B keeps immutable A identities and uses new rules/contract IDs, P14 ×55/75/95%, 44/45/46 base energy (existing preparation boost up to 2, max48), new-wall caps 2/3/4 and only add walls up to 16 total occupied cells after canonical cleanup. Never remove inherited strong cubes or walls beyond existing cleanup. Same exact source forks for A/B, separate records, no replay of source within one storage, no new reward or UI. Selected five wins are calibration only, independent holdout needed before promotion.

## M9.6e.1 — independent holdout
Predeclare all 24 careers: three starting configurations, two original Ascent stage namespaces, four permanent progression strategies, sequence 1 (not calibration sequence 0), six runs each. All natural wins, and only natural wins, are compared A/B from identical storage forks. Count all 144 campaign attempts, including careers without wins. Shard with no or few wins is insufficient evidence, not success; report independent source count and pair integrity, no forced wins. The five-pair flag is only a minimum sample-size check, not a release or statistical significance criterion. Pool actual counts across shards for analysis, do not average unweighted means. No gameplay changes.
