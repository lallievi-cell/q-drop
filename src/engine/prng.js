/**
 * FNV-1a 32-bit string hash for converting readable seeds into uint32 PRNG seeds.
 */
export function hashSeed(seedStr) {
    let h = 2166136261 >>> 0;
    const str = String(seedStr || 'QDROP');
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

/**
 * Pure stateless step for Mulberry32 PRNG. Returns { value: [0,1), nextState: uint32 }.
 */
export function nextSeededState(state) {
    const nextState = (state + 0x6D2B79F5) | 0;
    let z = Math.imul(nextState ^ (nextState >>> 15), nextState | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    const value = ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    return { value, nextState: nextState >>> 0 };
}

/**
 * Creates a deterministic RNG function from a string or numeric seed.
 */
export function createSeededRng(seed) {
    let state = typeof seed === 'number' ? (seed >>> 0) : hashSeed(seed);
    const next = () => {
        const res = nextSeededState(state);
        state = res.nextState;
        return res.value;
    };
    next.getState = () => state;
    next.setState = (nextState) => { state = nextState >>> 0; };
    return next;
}

/**
 * Returns the canonical UTC daily challenge seed string (e.g. "DAILY-2026-11-29").
 */
export function getDailySeed(date = new Date()) {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `DAILY-${y}-${m}-${d}`;
}

/**
 * Generates a short human-readable run seed (e.g. "QD-A1B2C3").
 */
export function generateRandomSeed() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = 'QD-';
    for (let i = 0; i < 6; i++) {
        out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
}

/**
 * Unbiased Fisher-Yates shuffle returning a new array.
 */
export function shuffleArray(items, rng = Math.random) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
