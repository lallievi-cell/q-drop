import { describe, expect, it } from 'vitest';
import { appendBoardBurst, getBoardImpacts, getBoardReadout } from '../boardFeedback';

const event = (key, c, r, values = {}) => ({ key, c, r, values });
const burst = (id, started, events) => ({ id, started, expires: started + 1500, events });
const first = event('fusion', 2, 4, { stepPoints: 375, combo: 1, count: 3, value: 1 });
const hot = event('hotzone', 2, 4, { factor: 5, gold: 10 });
const wall = event('fracture', 4, 4);

describe('board feedback', () => {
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
