import { describe, it, expect } from 'vitest';
import {
    hashSeed,
    createSeededRng,
    getDailySeed,
    generateRandomSeed,
    shuffleArray,
} from '../prng';

describe('prng', () => {
    it('hashes seeds deterministically into uint32', () => {
        expect(hashSeed('QDROP-42')).toBe(hashSeed('QDROP-42'));
        expect(hashSeed('QDROP-42')).not.toBe(hashSeed('QDROP-43'));
        expect(hashSeed('anything')).toBeGreaterThanOrEqual(0);
    });

    it('produces identical sequences for identical seeds and values in [0, 1)', () => {
        const rngA = createSeededRng('DAILY-2026-11-29');
        const rngB = createSeededRng('DAILY-2026-11-29');
        const rngC = createSeededRng('OTHER-SEED');

        const seqA = Array.from({ length: 12 }, () => rngA());
        const seqB = Array.from({ length: 12 }, () => rngB());
        const seqC = Array.from({ length: 12 }, () => rngC());

        expect(seqA).toEqual(seqB);
        expect(seqA).not.toEqual(seqC);
        for (const val of seqA) {
            expect(val).toBeGreaterThanOrEqual(0);
            expect(val).toBeLessThan(1);
        }
    });

    it('formats daily and random seeds consistently', () => {
        const d1 = getDailySeed(new Date(2026, 10, 29));
        const d2 = getDailySeed(new Date(2026, 10, 29));
        const d3 = getDailySeed(new Date(2026, 10, 30));
        expect(d1).toBe(d2);
        expect(d1).not.toBe(d3);
        expect(d1).toMatch(/^DAILY-\d{4}-\d{2}-\d{2}$/);

        const r = generateRandomSeed();
        expect(r).toMatch(/^QD-[A-Z0-9]+$/);
    });

    it('shuffles without mutating input and deterministically when seeded', () => {
        const original = [1, 2, 3, 4, 5, 6, 7, 8];
        const copy = [...original];

        const outA = shuffleArray(original, createSeededRng('shuffle-seed'));
        const outB = shuffleArray(original, createSeededRng('shuffle-seed'));

        expect(original).toEqual(copy);
        expect(outA).toEqual(outB);
        expect([...outA].sort((a, b) => a - b)).toEqual(original);
    });
});
