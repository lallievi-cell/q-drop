import { describe, expect, it } from 'vitest';
import {
    getGravityDir,
    buildGrid,
    isEntryBlocked,
    predictLandingCell,
    absorbingHoles,
    mapVisualToBoardCoords,
    mapBoardToVisualCoords,
} from '../grid';
import {
    getBlockBaseValuePoints,
    calculateNextTargetScore,
    calculatePhaseReward,
    getInitialPhaseGadgets,
} from '../scoring';
import { findFusions, findSequentialFusions } from '../fusions';
import { calculateCurrentMultipliers } from '../../utils/constants';

const makeBlock = (id, r, c, val, extra = {}) => ({
    id: String(id),
    r,
    c,
    val,
    isDestroyed: false,
    ...extra,
});

describe('grid helpers', () => {
    it('maps angles to gravity directions across negative and multi-turn rotations', () => {
        expect(getGravityDir(0)).toBe('down');
        expect(getGravityDir(90)).toBe('right');
        expect(getGravityDir(180)).toBe('up');
        expect(getGravityDir(270)).toBe('left');
        expect(getGravityDir(-90)).toBe('left');
        expect(getGravityDir(450)).toBe('right');
    });

    it('inverts visual-to-board coordinates accurately for every rotation', () => {
        for (const angle of [0, 90, 180, 270]) {
            const internal = mapVisualToBoardCoords(1, 3, angle);
            const roundTrip = mapBoardToVisualCoords(internal.r, internal.c, angle);
            expect(roundTrip).toEqual({ r: 3, c: 1 });
        }
    });

    it('predicts landing cell and respects occupied stacks', () => {
        const blocks = [makeBlock(1, 4, 2, 1), makeBlock(2, 3, 2, 2)];
        expect(predictLandingCell(blocks, 0, 2)).toEqual({ r: 2, c: 2, cellsTraveled: 3 });
        expect(isEntryBlocked(blocks, 0, 2)).toBe(false);

        const fullCol = [0, 1, 2, 3, 4].map((r) => makeBlock(r + 10, r, 0, 1));
        expect(predictLandingCell(fullCol, 0, 0)).toBeNull();
        expect(isEntryBlocked(fullCol, 0, 0)).toBe(true);
    });

    it('stops at the first exposed black hole in each direction and respects Controlled Paradox', () => {
        const hazards = [{ r: 2, c: 2, type: 'blackhole' }, { r: 0, c: 1, type: 'hotzone' }];
        const paradox = [{ id: 'controlled_paradox' }];
        const holes = absorbingHoles(hazards, [], 2);
        for (const angle of [0, 90, 180, 270]) {
            expect(predictLandingCell([], angle, 2, holes)).toEqual({ r: 2, c: 2, cellsTraveled: 3, absorbed: true });
        }
        expect(predictLandingCell([], 0, 2, absorbingHoles(hazards, paradox, 0))).toEqual({ r: 4, c: 2, cellsTraveled: 5 });
        expect(absorbingHoles(hazards, paradox, -1)).toEqual(holes);
        expect(predictLandingCell([makeBlock('wall', 2, 2, -3)], 0, 2, holes)).toEqual({ r: 1, c: 2, cellsTraveled: 2 });
        expect(predictLandingCell([makeBlock('wall', 0, 2, -1)], 0, 2, holes)).toBeNull();
    });

    it('ignores destroyed blocks in buildGrid', () => {
        const blocks = [makeBlock(1, 2, 2, 3, { isDestroyed: true })];
        const grid = buildGrid(blocks);
        expect(grid[2][2]).toBeNull();
    });
});

describe('scoring and phase progression', () => {
    it('computes jackpot curve base points and escalating targets', () => {
        expect(getBlockBaseValuePoints(2)).toBe(50);
        expect(getBlockBaseValuePoints(4)).toBe(150);
        expect(getBlockBaseValuePoints(10)).toBe(15000);
        expect(calculateNextTargetScore(5, 4000)).toBe(7500);
        expect(calculateNextTargetScore(7, 14000)).toBe(26000);
        expect(calculateNextTargetScore(11, 175000)).toBe(330000);
    });

    it('computes phase reward including rollover cap, greedy core, and golden contract L3', () => {
        const reward = calculatePhaseReward({
            phase: 3,
            currentScore: 300000,
            currentTargetScore: 3000,
            movesLeft: 10,
            selectedCore: 'core_standard',
            activeRelics: [{ id: 'golden_contract', level: 3 }],
            gadgetsCount: 0,
        });
        // base 40 + moves 20 + contract 75 + courage 15 + rollover capped at 1000
        expect(reward.totalEarned).toBe(1150);
        // phase 3 grants 10 + Golden Contract L3 grants 1
        expect(reward.fragmentsEarned).toBe(11);

        const greedyReward = calculatePhaseReward({
            phase: 1,
            currentScore: 1000,
            currentTargetScore: 1000,
            movesLeft: 20,
            selectedCore: 'core_greedy',
            activeRelics: [],
            gadgetsCount: 2,
        });
        expect(greedyReward.totalEarned).toBe(45);
    });

    it('derives phase_tuner gadget charges purely from active relics', () => {
        expect(getInitialPhaseGadgets([])).toEqual(['disruptor', 'dark_matter']);
        expect(getInitialPhaseGadgets([{ id: 'phase_tuner', level: 1 }])).toEqual([
            'disruptor',
            'dark_matter',
            'disruptor',
        ]);
        expect(getInitialPhaseGadgets([{ id: 'phase_tuner', level: 2 }])).toEqual([
            'disruptor',
            'dark_matter',
            'disruptor',
            'disruptor',
        ]);
    });

    it('layers additive and multiplicative multipliers accurately', () => {
        const res = calculateCurrentMultipliers(
            [{ id: 'multiplier', level: 2 }, { id: 'critical_mass', level: 1 }],
            null,
            2,
            2,
            10
        );
        expect(res.baseMult).toBe(2.0);
        // streak 1 + 0.5 = 1.5, singularity 2, critical_mass 2 -> 6x multiplicative * 2.0 base = 12.0
        expect(res.total).toBeCloseTo(12.0);
    });
});

describe('fusion detection', () => {
    it('detects standard 3-match and picks deepest block toward gravity', () => {
        const blocks = [
            makeBlock(1, 2, 1, 2),
            makeBlock(2, 3, 1, 2),
            makeBlock(3, 4, 1, 2),
        ];
        const fusions = findFusions(blocks, 'down', [], []);
        expect(fusions).toHaveLength(1);
        expect(fusions[0].val).toBe(2);
        expect(fusions[0].center.id).toBe('3');
    });

    it('requires 4 blocks under Critical Mass and only 2 under Micro-Gravity', () => {
        const threeBlocks = [makeBlock(1, 4, 0, 1), makeBlock(2, 4, 1, 1), makeBlock(3, 4, 2, 1)];
        expect(findFusions(threeBlocks, 'down', [{ id: 'critical_mass', level: 1 }], [])).toHaveLength(0);

        const twoOnes = [makeBlock(1, 4, 0, 1), makeBlock(2, 4, 1, 1)];
        expect(findFusions(twoOnes, 'down', [{ id: 'discount', level: 1 }], [])).toHaveLength(1);
    });

    it('supports Möbius Strip + Diagonal synergy for toroidal diagonal wrap-around', () => {
        const blocks = [
            makeBlock(1, 4, 0, 4),
            makeBlock(2, 3, 4, 4),
            makeBlock(3, 2, 3, 4),
        ];
        const noSynergy = findFusions(blocks, 'down', [{ id: 'mobius_strip', level: 1 }], []);
        expect(noSynergy).toHaveLength(0);

        const withSynergy = findFusions(
            blocks,
            'down',
            [{ id: 'mobius_strip', level: 1 }, { id: 'diagonal', level: 1 }],
            []
        );
        expect(withSynergy).toHaveLength(1);
        expect(withSynergy[0].isParadox).toBe(true);
        expect(withSynergy[0].isDiagonal).toBe(true);
    });

    it('ignores frozen blocks unless Permafrost is active and respects Stasis hazards', () => {
        const blocks = [
            makeBlock(1, 4, 0, 3),
            makeBlock(2, 4, 1, 3, { isFrozen: true }),
            makeBlock(3, 4, 2, 3),
        ];
        expect(findFusions(blocks, 'down', [], [])).toHaveLength(0);
        const permafrost = [{ id: 'permafrost' }];
        expect(findFusions(blocks, 'down', permafrost)[0].group).toHaveLength(3);
        const allFrozen = blocks.map(block => ({ ...block, isFrozen: true }));
        expect(findFusions(allFrozen, 'down', permafrost)).toHaveLength(1);
        expect(findFusions(blocks, 'down', permafrost, [{ type: 'stasis', r: 4, c: 1 }])).toHaveLength(0);
    });

    it('uses the same ice and stasis rules for sequences across a Möbius edge', () => {
        const relics = [{ id: 'sequencer' }, { id: 'mobius_strip' }];
        const blocks = [makeBlock(1, 4, 4, 1), makeBlock(2, 4, 0, 2, { isFrozen: true }), makeBlock(3, 4, 1, 3)];
        expect(findSequentialFusions(blocks, relics)).toHaveLength(0);
        const withPermafrost = [...relics, { id: 'permafrost' }];
        expect(findSequentialFusions(blocks, withPermafrost)).toHaveLength(1);
        expect(findSequentialFusions(blocks, withPermafrost, [{ type: 'stasis', r: 4, c: 4 }])).toHaveLength(0);
    });

    it('detects sequential scales with Sequencer relic and Joker wildcard', () => {
        const blocks = [
            makeBlock(1, 4, 0, 1),
            makeBlock(2, 4, 1, 0), // Joker acts as [2]
            makeBlock(3, 4, 2, 3),
        ];
        const seqs = findSequentialFusions(blocks, [{ id: 'sequencer', level: 1 }]);
        expect(seqs).toHaveLength(1);
        expect(seqs[0].isSequential).toBe(true);
        expect(seqs[0].val).toBe(3);
    });
});
