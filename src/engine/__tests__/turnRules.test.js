import { describe, expect, it, vi } from 'vitest';
import { createSeededRng } from '../prng';
import {
    drawNextPiece, drawWallValue, selectNonOverlappingFusions, fusionPriority,
    resolveStreak, advanceSuperconductor, calculateLaunchMoves,
} from '../turnRules';

describe('deterministic turn rules', () => {
    it('keeps spawn thresholds and RNG draw counts', () => {
        for (const [max, random, expected] of [[1, .699, 1], [1, .7, 2], [3, .5, 2], [3, .85, 3], [4, .4, 2], [4, .75, 3], [4, .95, 4]]) {
            const rng = vi.fn(() => random);
            expect(drawNextPiece(max, [], rng)).toBe(expected);
            expect(rng).toHaveBeenCalledTimes(1);
        }
        for (const [level, sub, expected] of [[1, .9, 5], [2, .6, 6], [3, .49, 5], [3, .5, 6], [3, .8, 7]]) {
            const rng = vi.fn().mockReturnValueOnce(.079).mockReturnValueOnce(sub);
            expect(drawNextPiece(4, [{ id: 'quantum_infuser', level }], rng)).toBe(expected);
            expect(rng).toHaveBeenCalledTimes(2);
        }
        const rng = vi.fn(() => .08);
        expect(drawNextPiece(4, [{ id: 'quantum_infuser', level: 3 }], rng)).toBe(1);
        expect(rng).toHaveBeenCalledTimes(1);
    });

    it('keeps wall thresholds and consumes no random draw before phase 5', () => {
        const rng = vi.fn(() => .1);
        expect(drawWallValue(4, rng)).toBe(-1);
        expect(rng).not.toHaveBeenCalled();
        for (const [phase, random, expected] of [[5, .399, -2], [5, .4, -1], [7, .299, -3], [7, .3, -2], [7, .7, -1]]) {
            expect(drawWallValue(phase, () => random)).toBe(expected);
        }
    });

    it('replays the same seeded draws including the final RNG state', () => {
        const replay = seed => {
            const rng = createSeededRng(seed);
            const pieces = Array.from({ length: 100 }, () => drawNextPiece(4, [{ id: 'quantum_infuser', level: 3 }], rng));
            return { pieces, state: rng.getState() };
        };
        expect(replay('same')).toEqual(replay('same'));
        expect(replay('same')).not.toEqual(replay('other'));
    });

    it('selects the highest priority non-overlapping groups without mutating candidates', () => {
        const make = (val, ids, extra = {}) => ({ val, group: ids.map(id => ({ id, isFrozen: true })), ...extra });
        const ordinary = make(3, ['a', 'b', 'c']);
        const sequence = make(3, ['c', 'd', 'e', 'f'], { isSequential: true, length: 4 });
        const separate = make(1, ['g', 'h', 'i']);
        const candidates = [ordinary, sequence, separate];
        expect(fusionPriority(sequence)).toBe(1350);
        const result = selectNonOverlappingFusions(candidates);
        expect(result.fusions).toEqual([sequence, separate]);
        expect([...result.targetedBlockIds]).toEqual(['c', 'd', 'e', 'f', 'g', 'h', 'i']);
        expect(candidates[0]).toBe(ordinary);
        expect(sequence.group[0].isFrozen).toBe(true);
        const tie = make(3, ['a', 'j', 'k']);
        expect(selectNonOverlappingFusions([ordinary, tie]).fusions).toEqual([ordinary]);
        expect(fusionPriority(make(3, ['a', 'b', 'c', 'd'], { isAssimilation: true }))).toBe(225);
    });

    it('consumes and recharges the Metronome shield, then decays streak normally', () => {
        const base = { streak: 9, activeRelics: [{ id: 'metronomo', level: 3 }], shieldActive: true, capTurns: 2 };
        const shielded = resolveStreak({ ...base, fusionOccurred: false });
        expect(shielded).toEqual({ streak: 9, shieldActive: false, capTurns: 2, event: 'streak_shield' });
        const decayed = resolveStreak({ ...base, ...shielded, fusionOccurred: false });
        expect(decayed).toEqual({ streak: 4, shieldActive: false, capTurns: 0, event: 'streak_decay' });
        expect(resolveStreak({ ...base, ...decayed, fusionOccurred: true }).shieldActive).toBe(true);
        expect(resolveStreak({ ...base, streak: 1, shieldActive: false, fusionOccurred: false }).streak).toBe(0);
    });

    it('charges Superconductor only at its cap and keeps a deferred reward ready', () => {
        const activeRelics = [{ id: 'superconduttore', level: 3 }];
        const run = (streak, capTurns) => advanceSuperconductor({ streak, activeRelics, capTurns });
        expect(run(27, 2).capTurns).toBe(0);
        expect(run(28, 1)).toEqual({ capTurns: 2, ready: false, charging: true });
        expect(run(28, 2)).toEqual({ capTurns: 3, ready: true, charging: false });
        expect(run(28, 3).ready).toBe(true);
        expect(advanceSuperconductor({ streak: 99, activeRelics: [], capTurns: 2 }).capTurns).toBe(2);
    });

    it('keeps free moves and rotation refunds bounded by the phase cap', () => {
        const run = (remaining, free, slingshotRefund) => calculateLaunchMoves({ remaining, baseMoves: 25, free, slingshotRefund });
        expect(run(1, false, 0)).toBe(0);
        expect(run(1, false, 1)).toBe(1);
        expect(run(26, false, 0)).toBe(24);
        expect(run(25, true, 1)).toBe(25);
    });
});
