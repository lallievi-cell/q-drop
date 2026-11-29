import fs from 'node:fs';
import { describe, it, expect } from 'vitest';
import { RELICS_DB, ANOMALIES_DB, RARE_RELICS_DB, GADGETS_DB, CORES_DB, CONSTELLATIONS_DB } from '../../utils/constants';
import { createSeededRng } from '../prng';
import {
    buildCuratedRelicPool,
    getShopEligibleRelics,
    generateShopOfferList,
    pickPhaseAnomaly,
    buildRareDraftChoices,
    getOverdriveActivationMoves,
    hasRelicSynergy,
    getSlingshotDisplayCoords,
    getSupernovaTargets,
} from '../relics';

describe('relics domain logic', () => {
    it('curates deterministic 8/6/4 pools respecting locked unlockables', () => {
        const poolA = buildCuratedRelicPool(RELICS_DB, [], createSeededRng('pool-1'));
        const poolB = buildCuratedRelicPool(RELICS_DB, [], createSeededRng('pool-1'));
        expect(poolA).toEqual(poolB);

        const unlockableIds = new Set(RELICS_DB.filter((r) => r.isUnlockable).map((r) => r.id));
        expect(poolA.some((id) => unlockableIds.has(id))).toBe(false);
    });

    it('filters shop offers by phase staggering, greedy discount, and max level 3', () => {
        const runPool = ['multiplier', 'discount', 'phoenix'];
        const offersP1 = generateShopOfferList(
            {
                relicsDb: RELICS_DB,
                runRelicPool: runPool,
                activeRelics: [],
                unlockedRelics: [],
                phase: 1,
                selectedCore: 'core_greedy',
            },
            3,
            createSeededRng('shop-1')
        );
        // Only T1 minPhase 1 items appear at phase 1; phoenix is minPhase >= 5
        expect(offersP1.every((r) => r.tier === 1)).toBe(true);
        const multOffer = offersP1.find((r) => r.id === 'multiplier');
        expect(multOffer?.cost).toBe(Math.ceil(40 * 0.7));

        const maxed = getShopEligibleRelics({
            relicsDb: RELICS_DB,
            runRelicPool: runPool,
            activeRelics: [{ id: 'multiplier', level: 3 }],
            unlockedRelics: [],
            phase: 10,
            selectedCore: 'core_standard',
        });
        expect(maxed.some((r) => r.id === 'multiplier')).toBe(false);
    });

    it('detects direct combo pairs and shared tag synergies', () => {
        expect(hasRelicSynergy({ id: 'diagonal', tags: ['geometry'] }, [{ id: 'mobius_strip', level: 1 }])).toBe(true);
        expect(hasRelicSynergy({ id: 'multiplier', tags: ['scoring'], isUpgrade: true }, [{ id: 'multiplier', level: 1 }])).toBe(false);
    });

    it('picks phase anomaly and up to 2 unowned rare relic draft choices deterministically', () => {
        const a1 = pickPhaseAnomaly(ANOMALIES_DB, createSeededRng('anom-seed'));
        const a2 = pickPhaseAnomaly(ANOMALIES_DB, createSeededRng('anom-seed'));
        expect(a1?.id).toBe(a2?.id);

        const draft = buildRareDraftChoices(RARE_RELICS_DB, [{ id: RARE_RELICS_DB[0].id }], createSeededRng('draft-seed'));
        expect(draft.choices).toHaveLength(2);
        expect(draft.choices.every((c) => c.id !== RARE_RELICS_DB[0].id)).toBe(true);
    });

    it('computes Overdrive turns and regression guards for Slingshot & Supernova', () => {
        expect(getOverdriveActivationMoves([])).toBe(0);
        expect(getOverdriveActivationMoves([{ id: 'overdrive', level: 1 }])).toBe(3);
        expect(getOverdriveActivationMoves([{ id: 'overdrive', level: 2 }])).toBe(5);

        expect(getSlingshotDisplayCoords({ center: { r: 1, c: 3 } })).toEqual({ r: 1, c: 3 });
        expect(getSlingshotDisplayCoords({ group: [{ r: 4, c: 0 }] })).toEqual({ r: 4, c: 0 });
        expect(getSlingshotDisplayCoords(null)).toEqual({ r: 2, c: 2 });

        const blocks = [
            { id: '1', val: 1, isDestroyed: false, isRelicSpawned: false },
            { id: '2', val: 1, isDestroyed: false, isRelicSpawned: true },
            { id: '3', val: 2, isDestroyed: false, isRelicSpawned: false },
        ];
        expect(getSupernovaTargets(blocks, 2, [{ id: 'supernova' }])).toHaveLength(0);
        const hit = getSupernovaTargets(blocks, 3, [{ id: 'supernova' }]);
        expect(hit.map((b) => b.id)).toEqual(['1']);
    });

    it('provides dedicated custom SVG/WebP artwork for every relic, rare, gadget, core, anomaly, and constellation', () => {
        const relicSvgSrc = fs.readFileSync('src/components/ui/RelicSvgArtwork.jsx', 'utf8');
        const entitySvgSrc = fs.readFileSync('src/components/ui/EntitySvgArtwork.jsx', 'utf8');
        const webpSrc = fs.readFileSync('src/utils/artworkRegistry.js', 'utf8');

        for (const r of RELICS_DB) {
            expect(relicSvgSrc).toContain(`case '${r.id}':`);
        }
        for (const entry of [...RARE_RELICS_DB, ...GADGETS_DB, ...CORES_DB, ...ANOMALIES_DB, ...CONSTELLATIONS_DB]) {
            const hasSpecial = entitySvgSrc.includes(`case '${entry.id}':`);
            const hasWebp = webpSrc.includes(`${entry.id}:`);
            expect(hasSpecial || hasWebp).toBe(true);
        }
    });
});
