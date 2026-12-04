import { describe, expect, it } from 'vitest';
import { CONSTELLATIONS_DB, CORE_RESEARCH, RARE_RELICS_DB, RELICS_DB } from '../../utils/constants';
import { parseProfileBackup } from '../../utils/storage';
import { createSeededRng } from '../prng';
import { buildCuratedRelicPool, getShopEligibleRelics } from '../relics';
import { getResearchProject, purchaseResearch, restoreRunResearch } from '../research';

const wallet = (funds, unlocked = []) => ({ quantumFragments: funds, unlockedRelics: unlocked, discoveredRelics: [] });
const buildPool = (unlocked, core, seed) => buildCuratedRelicPool(RELICS_DB, unlocked, createSeededRng(seed), core);

describe('permanent relic research', () => {
    it('assigns every unlockable standard relic to exactly one path and preserves the five original chains', () => {
        const ids = CONSTELLATIONS_DB.flatMap(tree => [...tree.nodes, ...(CORE_RESEARCH[tree.specialization] || [])]);
        expect(new Set(ids).size).toBe(29);
        expect(ids.toSorted()).toEqual(RELICS_DB.filter(r => r.isUnlockable).map(r => r.id).toSorted());
        for (const tree of CONSTELLATIONS_DB) {
            expect(tree.nodes).toHaveLength(5);
            tree.nodes.forEach((id, index) => {
                expect(getResearchProject(id)).toMatchObject({ tree, core: null, requires: tree.nodes[index - 1] || null });
            });
        }
        expect(RELICS_DB.filter(r => !r.isUnlockable)).toHaveLength(18);
        for (const rare of RARE_RELICS_DB) expect(getResearchProject(rare.id)).toBeUndefined();
    });

    it.each([
        ['space', 'core_caliber', 'precision_chuck', 'counterweight'],
        ['gravity', 'core_cartographer', 'survey_tracker', 'survey_coil'],
    ])('buys the independent %s research path in order and charges exactly once', (tree, core, first, second) => {
        const initial = wallet(260);
        expect(getResearchProject(first)).toMatchObject({ tree: { id: tree }, core, requires: null });
        expect(getResearchProject(second)).toMatchObject({ tree: { id: tree }, core, requires: first });
        expect(purchaseResearch(initial, second)).toBe(initial);
        const poor = wallet(79);
        expect(purchaseResearch(poor, first)).toBe(poor);
        const bought = purchaseResearch(initial, first);
        expect(bought).toEqual({ quantumFragments: 180, unlockedRelics: [first], discoveredRelics: [first] });
        expect(purchaseResearch(bought, first)).toBe(bought);
        const both = purchaseResearch(bought, second);
        expect(both).toMatchObject({ quantumFragments: 0, unlockedRelics: [first, second], discoveredRelics: [first, second] });
        expect(purchaseResearch(both, second)).toBe(both);
        expect(purchaseResearch(initial, 'breach_bit')).toBe(initial);
    });

    it('keeps new runs at 8/6/4 and only reserves researched projects for the equipped core', () => {
        const specialists = Object.values(CORE_RESEARCH).flat();
        for (const [core, [first, second]] of Object.entries(CORE_RESEARCH)) {
            for (let seed = 0; seed < 40; seed++) {
                const starter = buildPool([], core, seed);
                expect([1, 2, 3].map(tier => RELICS_DB.filter(r => r.tier === tier && starter.includes(r.id)).length)).toEqual([8, 6, 4]);
                expect(starter.filter(id => specialists.includes(id))).toEqual([]);
                expect(buildPool([first], core, seed).filter(id => specialists.includes(id))).toEqual([first]);
                expect(buildPool([first, second], core, seed)).toEqual(expect.arrayContaining([first, second]));
            }
            const pool = buildPool([first, second], core, 42);
            const offers = phase => getShopEligibleRelics({ relicsDb: RELICS_DB, runRelicPool: pool, unlockedRelics: [first, second], phase }).map(r => r.id);
            expect(offers(1)).toContain(first);
            expect(offers(3)).not.toContain(second);
            expect(offers(4)).toContain(second);
            const ordinaryPools = Array.from({ length: 20 }, (_, seed) => buildPool([first, second], 'core_standard', seed));
            expect(ordinaryPools.flat()).toEqual(expect.arrayContaining([first, second]));
        }
    });

    it('honours the old run catalog and existing purchases without converting discoveries into permanent projects', () => {
        const old = {
            runRelicPool: ['discount', 'precision_chuck'], shopOffer: [{ id: 'survey_tracker' }],
            activeRelics: [{ id: 'counterweight', level: 1 }],
        };
        const legacy = restoreRunResearch(old);
        expect(legacy.toSorted()).toEqual(['counterweight', 'precision_chuck', 'survey_tracker']);
        const pool = [...new Set([...old.runRelicPool, ...legacy])];
        const params = { relicsDb: RELICS_DB, runRelicPool: pool, activeRelics: old.activeRelics, phase: 7 };
        const offers = getShopEligibleRelics({ ...params, unlockedRelics: legacy });
        expect(offers.find(r => r.id === 'counterweight')).toMatchObject({ isUpgrade: true, nextLevel: 2 });
        expect(offers.some(r => r.id === 'discount')).toBe(false);
        expect(restoreRunResearch({ ...old, legacyResearch: legacy })).toEqual(legacy);
        expect(restoreRunResearch({ ...old, legacyResearch: [] })).toEqual([]);
        expect(getShopEligibleRelics({ ...params, unlockedRelics: [] })).toEqual([]);
        const profile = parseProfileBackup(JSON.stringify({ meta: { discoveredRelics: ['counterweight'], unlockedRelics: ['recycler'] }, stats: {} })).meta;
        expect(profile.unlockedRelics).toEqual(['recycler']);
        expect(profile.discoveredRelics).toEqual(['counterweight', 'recycler']);
        expect(buildPool(profile.unlockedRelics, 'core_caliber', 42)).not.toContain('counterweight');
    });
});
