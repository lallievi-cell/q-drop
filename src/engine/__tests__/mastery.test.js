import { describe, it, expect } from 'vitest';
import { MASTERY_RULES, MASTERY_REWARDS, emptyMastery, createMasteryRun, recordMasteryEvent, reconcileMastery, masteryLevel, claimMasteryReward, normalizeMastery, normalizeMasteryRun } from '../mastery';
const event = (run, type, fields = {}) => recordMasteryEvent(run, { type, ...fields });
const phase = (run, p) => event(run, 'phase', { phase: p });
describe('core mastery V1', () => {
    it('sets eighteen milestones and 180 total fragments', () => {
        expect(Object.keys(MASTERY_RULES)).toHaveLength(6);
        expect(Object.keys(MASTERY_RULES).length * MASTERY_REWARDS.reduce((a,b) => a+b, 0)).toBe(180);
    });
    it('requires phase 3 and a same-run proof, even with accumulated metrics', () => {
        let run = createMasteryRun('core_standard', 'a', true);
        run = event(run, 'fusion', { groups: MASTERY_RULES.core_standard.target, direction: 'down' });
        let profile = reconcileMastery(emptyMastery(), run);
        expect(masteryLevel(profile, run.coreId)).toBe(0);
        run = phase(run, 6);
        profile = reconcileMastery(profile, run);
        expect(masteryLevel(profile, run.coreId)).toBe(2);
        run = event(run, 'fusion', { groups: 1, direction: 'up' });
        run = event(run, 'fusion', { groups: 1, direction: 'left' });
        expect(run.tier3).toBe(false);
        profile = reconcileMastery(profile, phase(run, 7));
        expect(masteryLevel(profile, run.coreId)).toBe(3);
    });
    it('preserves an early proof until cumulative mastery is met', () => {
        let run = createMasteryRun('core_caliber', 'a', true);
        const proof = MASTERY_RULES.core_caliber.proof;
        run = phase(event(run, 'fusion', { groups: proof, precision: proof }), 6);
        let profile = reconcileMastery(emptyMastery(), run);
        expect(masteryLevel(profile, run.coreId)).toBe(1);
        let later = createMasteryRun(run.coreId, 'b', true);
        later = event(later, 'fusion', { groups: MASTERY_RULES.core_caliber.target - proof, precision: MASTERY_RULES.core_caliber.target - proof });
        profile = reconcileMastery(profile, later);
        expect(masteryLevel(profile, run.coreId)).toBe(3);
    });
    it('ignores repeated checkpoints, older counters and finished run replays', () => {
        let run = createMasteryRun('core_caliber', 'a', true);
        const first = event(run, 'fusion', { groups: 3, precision: 2 });
        const second = event(first, 'fusion', { groups: 2, precision: 1 });
        let profile = reconcileMastery(emptyMastery(), first);
        for (const snapshot of [second, first, second, event(second, 'finish'), event(second, 'finish')]) profile = reconcileMastery(profile, snapshot);
        expect(profile.cores.core_caliber).toMatchObject({ runsStarted: 1, runsCompleted: 1, lifetime: { fusions: 5, precisionFusions: 3 } });
    });
    it('does not count ineligible runs or attribute one receipt to another core', () => {
        const run = event(createMasteryRun('core_standard','a',false),'fusion',{groups:4});
        const profile = emptyMastery();
        expect(reconcileMastery(profile,run)).toBe(profile);
        const eligible = createMasteryRun('core_standard','b',true);
        const recorded = reconcileMastery(profile,eligible);
        expect(reconcileMastery(recorded,{...eligible,coreId:'core_greedy'})).toBe(recorded);
    });
    it('deduplicates paid relic levels within a run, not between runs', () => {
        let run = createMasteryRun('core_greedy','a',true);
        for (const [id,level,cost] of [['a',1,20],['a',1,20],['a',2,40],['b',1,0],['b',1,10],['c',1,10],['d',1,10]]) run = event(run,'purchase',{id,level,cost});
        expect(run.totals.validPurchases).toBe(5);
        expect(phase(run,6).tier3).toBe(true);
        let withoutUpgrade = createMasteryRun('core_greedy','no-upgrade',true);
        for (const id of ['a','b','c','d']) withoutUpgrade = event(withoutUpgrade,'purchase',{id,level:1,cost:10});
        expect(phase(withoutUpgrade,6).tier3).toBe(false);
        const profile = reconcileMastery(emptyMastery(),run);
        const other = event(createMasteryRun('core_greedy','b',true),'purchase',{id:'a',level:1,cost:20});
        expect(reconcileMastery(profile,other).cores.core_greedy.lifetime.validPurchases).toBe(6);
    });
    it('counts only productive real rotations and actual wall events', () => {
        let run = createMasteryRun('core_chaotic','a',true);
        for (const [delta,productive] of [[0,true],[360,true],[90,false],[-90,true],[180,true]]) run=event(run,'rotation',{delta,productive});
        run=event(run,'wall',{count:3});
        expect(run.totals).toMatchObject({ productiveRotations:2, wallsDestroyed:3 });
    });
    it('claims rewards once without changing other wallet fields', () => {
        const run=phase(createMasteryRun('core_standard','a',true),3);
        const wallet={ quantumFragments:297, unlockedRelics:['x'], coreMastery:reconcileMastery(emptyMastery(),run) };
        expect(claimMasteryReward(wallet,run.coreId,2)).toBe(wallet);
        const next=claimMasteryReward(wallet,run.coreId,1);
        expect(next.quantumFragments).toBe(302);
        expect(next.unlockedRelics).toEqual(['x']);
        expect(claimMasteryReward(next,run.coreId,1)).toBe(next);
    });
    it('normalizes malformed and legacy data', () => {
        expect(normalizeMastery()).toEqual(emptyMastery());
        expect(normalizeMasteryRun({runId:'a',coreId:'unknown'})).toBeNull();
        expect(normalizeMasteryRun({runId:'a',coreId:'core_standard',totals:{fusions:-1},gravityMask:99}).totals.fusions).toBe(0);
    });
});
