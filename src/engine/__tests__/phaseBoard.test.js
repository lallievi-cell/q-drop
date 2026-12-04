import { describe, expect, it } from 'vitest';
import { applyGravityStep } from '../gravity';
import { getPhaseWallCount, preparePhaseBoard, QUARRY } from '../phaseBoard';
import { createSeededRng, shuffleArray } from '../prng';
import { calculatePhaseReward } from '../scoring';

const settle = (blocks, dir) => applyGravityStep(blocks, dir).moved;

describe('phase transitions', () => {
    it.each([
        ['down', 'r', 0], ['up', 'r', 4], ['right', 'c', 0], ['left', 'c', 4],
    ])('reserves the launch edge under %s gravity', (dir, axis, entry) => {
        const { wallCells, hasOpenEntry } = preparePhaseBoard([], dir, createSeededRng('quarry'), settle);
        expect(hasOpenEntry).toBe(true);
        expect(wallCells).toHaveLength(20);
        expect(wallCells.every(cell => cell[axis] !== entry)).toBe(true);
    });

    it('can preview cleanup and wall placement without moving old pieces or consuming the run seed', () => {
        const run = createSeededRng('quarry-preview');
        const initial = run.getState();
        const board = [1, 2, 4, -1].map((val, c) => Object.freeze({ id: String(c), val, r: 0, c }));
        const preview = preparePhaseBoard(board, 'down', createSeededRng(initial), settle);
        expect(run.getState()).toBe(initial);
        const actual = preparePhaseBoard(board, 'down', run, settle);
        expect(actual).toEqual(preview);
        expect(actual.blocks.some(b => b.val === -1)).toBe(false);
        expect(actual.blocks.every(b => b.r === 4)).toBe(true);
        expect(board.every(b => b.r === 0)).toBe(true);
        const cells = shuffleArray(actual.wallCells, run);
        const regular = getPhaseWallCount(QUARRY.phase);
        expect(cells.slice(0, regular + QUARRY.extraWalls)).toHaveLength(4);
        expect(cells.slice(0, regular)).toHaveLength(2);
    });

    it('distinguishes space for walls from an open launch edge on a frozen board', () => {
        const board = Array.from({ length: 5 }, (_, c) => ({ id: String(c), val: 4, r: 0, c, isFrozen: true }));
        const { hasOpenEntry, wallCells } = preparePhaseBoard(board, 'down', createSeededRng('frozen'), settle);
        expect(hasOpenEntry).toBe(false);
        expect(wallCells).toHaveLength(20);
    });

    it('preserves ordinary, heavy-core and Petrifying wall counts', () => {
        expect(getPhaseWallCount(2)).toBe(0);
        expect(getPhaseWallCount(2, 'core_heavy')).toBe(1);
        expect(getPhaseWallCount(6)).toBe(3);
        expect(getPhaseWallCount(6, 'core_heavy', { id: 'petrifying' })).toBe(0);
    });

    it('adds a flat 30 gold only in the quarry, independently of other phase rewards', () => {
        const victory = { currentScore: 8000, currentTargetScore: 4000, movesLeft: 8,
            activeRelics: [{ id: 'golden_contract', level: 3 }], gadgetsCount: 0 };
        for (const phase of [3, 4, 5]) {
            const regular = calculatePhaseReward({ ...victory, phase });
            expect(calculatePhaseReward({ ...victory, phase, quarryRoute: true })).toEqual({
                ...regular, totalEarned: regular.totalEarned + (phase === 4 ? 30 : 0),
            });
        }
    });
});
