import { describe, expect, it } from 'vitest';
import { appendBoardBurst, getBoardImpacts, getBoardReadout, getBoardTransfers, getRelicActivations } from '../boardFeedback';

const event = (key, c, r, values = {}) => ({ key, c, r, values });
const burst = (id, started, events) => ({ id, started, expires: started + 1500, events });
const first = event('fusion', 2, 4, { stepPoints: 375, combo: 1, count: 3, value: 1 });
const hot = event('hotzone', 2, 4, { factor: 5, gold: 10 });
const wall = event('fracture', 4, 4);

describe('board feedback', () => {
    it('keeps both thermal sources and each actual travel path even when a fusion wins the impact', () => {
        const center = { c: 2, r: 4 };
        const edge = { c: 1, r: 4 };
        const clone = { c: 1, r: 1 };
        const step = burst(1, 0, [first, event('hotzone', 2, 4, { cells: [center, edge] }),
            event('duplicate', 1, 1, { from: center }), event('refract', 1, 1, { to: edge }),
            event('repulse', 1, 1, { dx: -1, dy: 0 }), event('attract', 1, 4, { from: center })]);
        const paths = getBoardTransfers([step]).map(({ type, from, to }) => [type, from, to]);
        expect(paths).toEqual([
            ['thermal', center, center], ['thermal', edge, center], ['mirror', center, clone],
            ['prism', clone, edge], ['repulsor', clone, { c: 0, r: 1 }], ['magnet', center, edge],
        ]);
        expect(getBoardImpacts([step]).find(hit => hit.event.c === 2).type).toBe('fusion');
    });

    it('credits the actual owners of a shared reward or swap and refreshes the same relic once per step', () => {
        const natural = burst(1, 0, [event('exchange', 0, 0), event('gold', 1, 4, { count: 15 })]);
        expect(getBoardReadout([natural]).relics).toEqual([]);
        const step = burst(2, 400, [first, event('gold', 4, 4, { count: 5, relic: 'bulldozer' }),
            event('shatter', 4, 4, { relics: ['multiplier', 'sbriciolatore'] }), event('rebirth', 1, 4), event('rebirth', 3, 4)]);
        const next = burst(3, 700, [event('exchange', 2, 4, { relic: 'wormhole' }), event('rebirth', 2, 2)]);
        expect([...getRelicActivations([natural, step, next])]).toEqual([
            ['bulldozer', 2], ['multiplier', 2], ['sbriciolatore', 2], ['phoenix', 3], ['wormhole', 3],
        ]);
        expect(getBoardReadout([step]).relics.filter(id => id === 'phoenix')).toHaveLength(1);
        expect(getBoardReadout([step, next]).relics).toEqual(['wormhole', 'phoenix']);
    });

    it('anchors one itemized score to a thermal fusion with wall damage', () => {
        const step = burst(1, 0, [hot, wall, first]);
        expect(getBoardReadout([step])).toMatchObject({
            id: 1, origin: first, effect: 'fusion', points: 375, combo: 1, cubes: 3,
            details: [{ key: 'hotzone', values: hot.values }, { key: 'fracture' }],
        });
        expect(getBoardImpacts([step]).map(hit => [hit.type, hit.event.c, hit.event.r]))
            .toEqual([['fracture', 4, 4], ['fusion', 2, 4]]);
    });

    it('shows the settled step total once for simultaneous fusions and aggregates their hot-zone rewards', () => {
        const other = event('fusion', 4, 2, { stepPoints: 915, combo: 2, count: 4, value: 2 });
        const step = burst(2, 400, [hot, { ...first, values: { ...first.values, stepPoints: 915, combo: 2 } }, other,
            event('hotzone', 4, 2, { factor: 9, gold: 20 })]);
        expect(getBoardReadout([step])).toMatchObject({
            points: 915, fusionCount: 2, combo: 2, cubes: 7,
            details: [{ key: 'thermal_gold', values: { gold: 30 } }],
        });
    });

    it('updates the cascade counter on a subsequent step and attaches its closing streak once', () => {
        const prev = burst(1, 0, [first]);
        const next = burst(2, 500, [event('fusion', 2, 4, { ...first.values, combo: 2, stepPoints: 1875 })]);
        const closing = burst(3, 900, [event('streak', 2, 0, { count: 2 })]);
        const active = appendBoardBurst([prev, next], closing);
        expect(getBoardReadout(active)).toMatchObject({ id: 2, points: 1875, combo: 2, details: [{ key: 'streak' }] });
        expect(getBoardReadout(active.filter(item => item.expires > 2150))).toBeNull();
        expect(getBoardReadout(appendBoardBurst([prev], { ...closing, started: 2200 }))).toMatchObject({ title: { key: 'streak' } });
    });

    it('lets a new gadget action replace the previous score and keeps its two portal coordinates', () => {
        const exchange = event('exchange', 0, 4, { toC: 4, toR: 0 });
        const steps = [burst(1, 0, [first]), burst(2, 800, [exchange])];
        expect(getBoardReadout(steps)).toMatchObject({ id: 2, title: { key: 'exchange' }, fusionCount: 0 });
        expect(getBoardImpacts(steps)).toContainEqual({ id: '2-0', burstId: 2, type: 'portal', event: exchange });
    });

    it('replaces an old contact at the same cell and keeps the highest-priority hit within the step', () => {
        const steps = [burst(1, 0, [wall]), burst(2, 450, [event('laser', 4, 4), wall])];
        expect(getBoardImpacts(steps).map(hit => hit.type)).toEqual(['laser']);
        expect(getBoardReadout(steps)).toMatchObject({ effect: 'laser', details: [{ key: 'fracture' }] });
    });

    it('consolidates repeated resource awards and preserves all secondary descriptions for speech', () => {
        const steps = [burst(1, 0, [first, event('gold', 1, 1, { count: 5 }), event('gold', 2, 1, { count: 10 }), hot, wall])];
        expect(getBoardReadout(steps).details).toEqual([
            { key: 'hotzone', values: hot.values }, { key: 'fracture', values: {} }, { key: 'gold', values: { count: 15 } },
        ]);
    });

    it('drops expired and excess bursts between turns', () => {
        let active = [];
        for (let id = 1; id <= 11; id++) active = appendBoardBurst(active, burst(id, id * 10, [wall]));
        expect(active.map(item => item.id)).toEqual([4, 5, 6, 7, 8, 9, 10, 11]);
        expect(appendBoardBurst(active, burst(12, 2000, [first])).map(item => item.id)).toEqual([12]);
    });
});
