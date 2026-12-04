import { describe, expect, it } from 'vitest';
import { getPhotonicRules, getRotationInterval } from '../anomalies';
import { buildRareDraftChoices, getLaunchPiece, getShopEligibleRelics } from '../relics';
import { createSeededRng } from '../prng';
import { ANOMALIES_DB, RELICS_DB, RARE_RELICS_DB, calculateCurrentMultipliers, getRelicDescriptions } from '../../utils/constants';
import itDictionary from '../../i18n/it.json';
import enDictionary from '../../i18n/en.json';

describe('boss phases', () => {
    it.each([[3, 10, 3], [6, 15, 5], [9, 20, 8], [12, 20, 8]])('uses the same settings for the Photonic HUD and phase %i', (phase, moves, multiplier) => {
        const anomaly = { id: 'photonic' };
        expect(getPhotonicRules(phase)).toEqual({ moves, multiplier });
        const { multipliers, total } = calculateCurrentMultipliers([], anomaly, 0, 1, moves, 0, 0, 0, phase);
        expect(multipliers.find(item => item.id === 'photonic').val).toBe(multiplier);
        expect(total).toBe(multiplier);
    });
    it('honours Kinetic immunity on the first rotation as well as subsequent rotations', () => {
        const kinetic = { id: 'kinetic' };
        for (const level of [1, 2, 3]) {
            const relics = [{ id: 'time_warp', level }];
            expect(getRotationInterval(relics, kinetic, 'core_chaotic')).toBe(level === 3 ? 5 : 2);
            expect(getRotationInterval(relics, null, 'core_chaotic')).toBe(level === 1 ? 6 : 8);
        }
        expect(getRotationInterval([], kinetic, 'core_standard')).toBe(2);
        expect(getRotationInterval([], null, 'core_chaotic')).toBe(3);
    });
    it('offers every boss reward when it is the last one missing, and stops once all are owned', () => {
        for (const relic of RARE_RELICS_DB) {
            expect(buildRareDraftChoices(RARE_RELICS_DB, RARE_RELICS_DB.filter(other => other.id !== relic.id), createSeededRng('last'), relic.originBoss)).toEqual({ choices: [relic], ...(relic.originBoss && { bossRelicId: relic.id }) });
        }
        expect(buildRareDraftChoices(RARE_RELICS_DB, RARE_RELICS_DB)).toBeNull();
    });

    it.each([
        ['gatekeeper', ['breach_bit']], ['parallax', ['parallax_recall']],
        ['kinetic', ['time_stasis']], ['entropic', ['entropic_shield']],
        ['petrifying', ['unstable_core']], ['photonic', ['temporal_echo']],
        ['event_horizon', ['controlled_paradox']], ['seismic', ['wormhole', 'big_bang']],
        ['mutant', ['supernova', 'ritual_sacrifice']],
    ])('offers an unowned affinity first for %s and keeps the second slot open', (boss, affinity) => {
        const draw = (owned = [], id = boss) => buildRareDraftChoices(RARE_RELICS_DB, owned, createSeededRng('boss-reward'), id);
        const draft = draw();
        expect(draft).toEqual(draw());
        expect(affinity).toContain(draft.bossRelicId);
        expect(draft.choices[0].id).toBe(draft.bossRelicId);
        expect(draft.choices[1].id).not.toBe(draft.bossRelicId);
        const owned = RARE_RELICS_DB.filter(relic => affinity.includes(relic.id));
        expect(draw(owned)).toEqual(draw(owned, 'unknown'));
        expect(draw(owned).choices).toHaveLength(2);
        expect(draw(owned).choices.every(relic => !affinity.includes(relic.id))).toBe(true);
        const onlyAffinityLeft = RARE_RELICS_DB.filter(relic => relic.id !== draft.bossRelicId);
        expect(draw(onlyAffinityLeft)).toEqual({ choices: [draft.choices[0]], bossRelicId: draft.bossRelicId });
        expect(draw(RARE_RELICS_DB)).toBeNull();
    });
});

describe('relic catalogue', () => {
    it('keeps the aimed cube, launch preview and actual Twin Drop value in sync', () => {
        for (const [level, threshold] of [[1, 5], [2, 3], [3, 3]]) {
            const relics = [{ id: 'twin_drop', level }];
            expect(getLaunchPiece(relics, threshold - 2, 4)).toMatchObject({ value: 4, ready: false });
            expect(getLaunchPiece(relics, threshold - 1, 4)).toMatchObject({ value: level === 3 ? 5 : 4, ready: true });
            expect(getLaunchPiece(relics, threshold - 1, 4, 'dark_matter')).toMatchObject({ value: 0, boosted: false });
            expect(getLaunchPiece(relics, threshold - 1, 4, 'wormhole')).toMatchObject({ value: 4, ready: false });
            expect(getLaunchPiece(relics, threshold - 1, 10)).toMatchObject({ value: 10, boosted: false });
        }
    });
    it('prices and unlocks all three levels of every standard relic at the advertised phases', () => {
        for (const relic of RELICS_DB) {
            const offsets = relic.tier === 1 ? [0, 2, 5] : [0, 3, 6];
            const params = { relicsDb: [relic], runRelicPool: [relic.id], unlockedRelics: [relic.id] };
            for (const [index, offset] of offsets.entries()) {
                const phase = relic.minPhase + offset;
                const activeRelics = index ? [{ id: relic.id, level: index }] : [];
                expect(getShopEligibleRelics({ ...params, activeRelics, phase: phase - 1 })).toHaveLength(0);
                const [offer] = getShopEligibleRelics({ ...params, activeRelics, phase });
                expect(offer).toMatchObject({ id: relic.id, nextLevel: index + 1, cost: Math.ceil(relic.cost * [1, 1.5, 2.2][index]) });
                expect(getRelicDescriptions({ id: relic.id, level: index + 1 })).toHaveLength(index + 1);
            }
            expect(getShopEligibleRelics({ ...params, activeRelics: [{ id: relic.id, level: 3 }], phase: 99 })).toHaveLength(0);
        }
    });
    it('localises every level, boss, reward and activation interval in both languages', () => {
        for (const dictionary of [itDictionary, enDictionary]) {
            for (const relic of RELICS_DB) {
                for (const key of ['name', 'desc', 'descL2', 'descL3']) expect(dictionary[`relic.${relic.id}.${key}`]).toBeTruthy();
            }
            for (const relic of RARE_RELICS_DB) {
                for (const key of ['name', 'desc']) expect(dictionary[`relic.${relic.id}.${key}`]).toBeTruthy();
                if (relic.type === 'active') expect(dictionary['relic_use.' + relic.cooldown]).toBeTruthy();
            }
            for (const anomaly of ANOMALIES_DB) {
                for (const key of ['name', 'short', 'desc']) expect(dictionary[`anomaly.${anomaly.id}.${key}`]).toBeTruthy();
            }
        }
    });
});
