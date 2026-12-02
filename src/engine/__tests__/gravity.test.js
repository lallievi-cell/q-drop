import { describe, it, expect } from 'vitest';
import { applyGravityStep, mutateInNebula } from '../gravity';
import { createSeededRng } from '../prng';

function settleAll(blocks, dir, opts = {}) {
    let moved = true;
    const allEvents = [];
    let guard = 0;
    while (moved && guard < 20) {
        const res = applyGravityStep(blocks, dir, opts);
        moved = res.moved;
        allEvents.push(...res.events);
        guard += 1;
    }
    return { guard, events: allEvents };
}

describe('applyGravityStep', () => {
    it.each([['down', 4, 2], ['left', 2, 0], ['up', 0, 2], ['right', 2, 4]])(
        'runs a prism once on the final %s edge and dissolves the last wall layer', (dir, r, c) => {
            const cube = { id: 'glass', r, c, val: 4 };
            const options = { gridHazards: [{ type: 'prism', r, c }], rng: createSeededRng('edge') };
            const result = settleAll([cube], dir, options);
            expect(result.events.filter(event => event.key === 'refract')).toHaveLength(1);
            expect(cube.val).toBe(3);

            const wall = { id: 'rock', r, c, val: -1 };
            const acid = settleAll([wall], dir, { gridHazards: [{ type: 'corrosive', r, c }] });
            expect(wall.isDestroyed).toBe(true);
            expect(acid.events).toContainEqual({ c, r, key: 'erode', values: { before: 1, after: 0 } });
        });

    it('does not mutate the same launch twice or repeat a mutation recorded by an older save', () => {
        const cube = { id: 'glass', c: 2, r: 4, val: 4 };
        const rng = createSeededRng('nebula');
        expect(mutateInNebula(cube, true, rng)).toMatchObject({ key: 'paradox_boost', values: { before: 4, after: 5 } });
        const options = { gridHazards: [{ type: 'nebula', r: 4, c: 2 }], activeRelics: [{ id: 'controlled_paradox' }], rng };
        expect(settleAll([cube], 'down', options).events).toEqual([]);
        expect(cube.val).toBe(5);
        expect(mutateInNebula({ val: 5, mutatedByNebula: true }, true, rng)).toBeNull();
    });

    it('settles both falling walls and falling numeric blocks to bottom stack', () => {
        const blocks = [
            { id: 'b1', val: 2, r: 0, c: 2 },
            { id: 'w1', val: -1, r: 3, c: 2 },
        ];
        settleAll(blocks, 'down', { gridHazards: [], activeRelics: [], rng: createSeededRng('g1') });

        expect(blocks[1].r).toBe(4);
        expect(blocks[0].r).toBe(3);
        expect(blocks[0].c).toBe(2);
    });

    it('keeps frozen blocks pinned in place and blocks above them stacked', () => {
        const blocks = [
            { id: 'top', val: 1, r: 0, c: 1 },
            { id: 'ice', val: 3, r: 2, c: 1, isFrozen: true },
        ];
        settleAll(blocks, 'down', { gridHazards: [], activeRelics: [], rng: createSeededRng('g2') });

        expect(blocks[1].r).toBe(2);
        expect(blocks[0].r).toBe(1);
    });

    it('consumes block on blackhole unless controlled_paradox relic is active', () => {
        const blocksA = [{ id: 'b1', val: 4, r: 0, c: 2 }];
        const hazards = [{ id: 'bh', type: 'blackhole', r: 2, c: 2 }];
        const absorbed = settleAll(blocksA, 'down', { gridHazards: hazards, activeRelics: [], rng: createSeededRng('g3') });
        expect(blocksA[0].isDestroyed).toBe(true);
        expect(absorbed.events).toContainEqual({ c: 2, r: 2, key: 'absorb', values: { value: 4 } });

        const blocksB = [{ id: 'b1', val: 4, r: 0, c: 2 }];
        settleAll(blocksB, 'down', {
            gridHazards: hazards,
            activeRelics: [{ id: 'controlled_paradox', level: 1 }],
            rng: createSeededRng('g3'),
        });
        expect(blocksB[0].isDestroyed).toBeFalsy();
        expect(blocksB[0].r).toBe(4);
    });

    it('applies corrosive damage to numeric blocks and walls', () => {
        const blocks = [
            { id: 'n1', val: 2, r: 3, c: 1 },
            { id: 'n2', val: 1, r: 3, c: 3 },
            { id: 'w1', val: -2, r: 3, c: 2 },
        ];
        const hazards = [
            { id: 'c1', type: 'corrosive', r: 4, c: 1 },
            { id: 'c2', type: 'corrosive', r: 4, c: 3 },
            { id: 'c3', type: 'corrosive', r: 4, c: 2 },
        ];
        settleAll(blocks, 'down', { gridHazards: hazards, activeRelics: [], rng: createSeededRng('g4') });

        expect(blocks[0].val).toBe(1);
        expect(blocks[0].isDestroyed).toBeFalsy();
        expect(blocks[1].isDestroyed).toBe(true);
        expect(blocks[2].val).toBe(-1);
    });

    it('splits a level 3+ block landing on a prism into an adjacent fragment', () => {
        const blocks = [{ id: 'p1', val: 4, r: 3, c: 2 }];
        const hazards = [{ id: 'pr', type: 'prism', r: 4, c: 2 }];
        const res = settleAll(blocks, 'down', { gridHazards: hazards, activeRelics: [], rng: createSeededRng('g5') });

        expect(blocks.length).toBe(2);
        expect(blocks[0].val).toBe(3);
        expect(blocks[1].val).toBe(3);
        expect(res.events).toContainEqual({ c: 2, r: 4, key: 'refract', values: {
            to: { r: blocks[1].r, c: blocks[1].c }, before: 4, after: 3, fragment: 3,
        } });
    });

    it('mutates block landing on nebula deterministically or upgrades with controlled_paradox', () => {
        const blocksA = [
            { id: 'floorA', val: -1, r: 4, c: 0 },
            { id: 'm1', val: 5, r: 0, c: 0 },
        ];
        const blocksB = [
            { id: 'floorB', val: -1, r: 4, c: 0 },
            { id: 'm1', val: 5, r: 0, c: 0 },
        ];
        const hazards = [{ id: 'neb', type: 'nebula', r: 3, c: 0 }];

        settleAll(blocksA, 'down', { gridHazards: hazards, activeRelics: [], rng: createSeededRng('nebula-seed') });
        settleAll(blocksB, 'down', { gridHazards: hazards, activeRelics: [], rng: createSeededRng('nebula-seed') });

        expect(blocksA[1].r).toBe(3);
        expect(blocksA[1].val).toBe(blocksB[1].val);
        expect([1, 2]).toContain(blocksA[1].val);
        expect(blocksA[1].isMutated).toBe(true);

        const blocksP = [
            { id: 'floorP', val: -1, r: 4, c: 0 },
            { id: 'mP', val: 5, r: 0, c: 0 },
        ];
        const resP = settleAll(blocksP, 'down', {
            gridHazards: hazards,
            activeRelics: [{ id: 'controlled_paradox', level: 1 }],
            rng: createSeededRng('nebula-seed'),
        });
        expect(blocksP[1].val).toBe(6);
        expect(resP.events.some(t => t.key === 'paradox_boost')).toBe(true);
    });

    it('deflects falling blocks laterally when hitting a repulsor', () => {
        const blocks = [{ id: 'r1', val: 2, r: 0, c: 2 }];
        const hazards = [{ id: 'rep', type: 'repulsor', r: 2, c: 2 }];
        const result = settleAll(blocks, 'down', { gridHazards: hazards, activeRelics: [], rng: createSeededRng('g6') });
        expect(result.events).toContainEqual({ c: 2, r: 2, key: 'repulse', values: { dx: -1, dy: 0 } });

        expect(blocks[0].c).not.toBe(2);
        expect(blocks[0].r).toBe(4);
    });

    it('applies ballast swap at L1 and crushes level-1 block at L3', () => {
        const blocksL1 = [
            { id: 'heavy', val: 6, r: 3, c: 0 },
            { id: 'light', val: 2, r: 4, c: 0 },
        ];
        const resL1 = settleAll(blocksL1, 'down', {
            gridHazards: [],
            activeRelics: [{ id: 'ballast', level: 1 }],
            rng: createSeededRng('g7'),
        });
        expect(blocksL1[0].r).toBe(4);
        expect(blocksL1[1].r).toBe(3);
        expect(resL1.events.some(t => t.key === 'ballast')).toBe(true);

        const blocksL3 = [
            { id: 'heavy', val: 5, r: 3, c: 0 },
            { id: 'tiny', val: 1, r: 4, c: 0 },
        ];
        const resL3 = settleAll(blocksL3, 'down', {
            gridHazards: [],
            activeRelics: [{ id: 'ballast', level: 3 }],
            rng: createSeededRng('g7'),
        });
        expect(blocksL3[1].isDestroyed).toBe(true);
        expect(blocksL3[0].val).toBe(6);
        expect(blocksL3[0].r).toBe(4);
        expect(resL3.events.some(t => t.key === 'crush')).toBe(true);
    });
});
