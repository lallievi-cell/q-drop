// Core Mastery V1. This module never consumes gameplay RNG or mutates a board.
export const MASTERY_RULES = Object.freeze({
    core_standard: { metric: 'fusions', target: 110, proof: 30 },
    core_caliber: { metric: 'precisionFusions', target: 45, proof: 12 },
    core_cartographer: { metric: 'beaconCaptures', target: 100, proof: 30 },
    core_heavy: { metric: 'wallsDestroyed', target: 30, proof: 8 },
    core_chaotic: { metric: 'productiveRotations', target: 12, proof: 3 },
    core_greedy: { metric: 'validPurchases', target: 24, proof: 4, proofAcquisitions: 5 },
});
export const MASTERY_REWARDS = Object.freeze([5, 10, 15]);
export const MASTERY_METRICS = Object.freeze(['fusions', 'precisionFusions', 'beaconCaptures', 'wallsDestroyed', 'productiveRotations', 'validPurchases']);
const directions = { down: 1, right: 2, up: 4, left: 8 };
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
const add = (a, b) => Math.min(Number.MAX_SAFE_INTEGER, count(a) + count(b));
const validCore = id => Object.hasOwn(MASTERY_RULES, id);
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id);
const keys = value => Array.isArray(value) ? [...new Set(value.filter(x => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,80}:[123]$/.test(x)))] : [];
const counters = data => Object.fromEntries(MASTERY_METRICS.map(key => [key, count(data?.[key])]));
export const emptyMastery = () => ({ version: 1, cores: {}, receipts: {} });
export function normalizeMastery(saved) {
    const result = emptyMastery();
    if (saved?.version !== 1) return result;
    for (const id of Object.keys(MASTERY_RULES)) {
        const c = saved.cores?.[id];
        if (!c) continue;
        result.cores[id] = {
            runsStarted: count(c.runsStarted), runsCompleted: count(c.runsCompleted),
            bestPhase: count(c.bestPhase), bestScore: count(c.bestScore),
            lifetime: counters(c.lifetime), tier3: c.tier3 === true,
            claimedRewards: Array.isArray(c.claimedRewards) ? [...new Set(c.claimedRewards.filter(x => [1,2,3].includes(x)))] : [],
        };
    }
    for (const [id, r] of Object.entries(saved.receipts || {})) {
        if (!validId(id) || !validCore(r?.coreId)) continue;
        result.receipts[id] = { coreId: r.coreId, totals: counters(r.totals), completed: r.completed === true };
    }
    return result;
}
export function normalizeMasteryRun(data) {
    if (!data || !validId(data.runId) || !validCore(data.coreId)) return null;
    const purchases = keys(data.purchases);
    return {
        runId: data.runId, coreId: data.coreId, eligible: data.eligible === true,
        startLevel: Math.min(3, count(data.startLevel)),
        totals: { ...counters(data.totals), validPurchases: purchases.length },
        purchases, gravityMask: count(data.gravityMask) & 15,
        highestClearedPhase: count(data.highestClearedPhase), bestScore: count(data.bestScore),
        tier3: data.tier3 === true, completed: data.completed === true,
    };
}
export function createMasteryRun(coreId, runId, eligible, startLevel = 0) {
    return normalizeMasteryRun({ coreId, runId, eligible, startLevel });
}
export function gravityCount(mask) {
    return [1,2,4,8].filter(bit => (mask & bit) !== 0).length;
}
export function masteryLevel(profile, coreId) {
    const c = profile?.cores?.[coreId], rule = MASTERY_RULES[coreId];
    if (!c || !rule || c.bestPhase < 3) return 0;
    if (count(c.lifetime?.[rule.metric]) < rule.target) return 1;
    return c.tier3 ? 3 : 2;
}
export function masteryProof(run) {
    const rule = MASTERY_RULES[run.coreId];
    if (!rule || run.highestClearedPhase < 6) return false;
    if (run.coreId === 'core_greedy') return new Set(run.purchases.map(key => key.split(':')[0])).size >= rule.proof && run.totals.validPurchases >= rule.proofAcquisitions;
    return run.totals[rule.metric] >= rule.proof && (run.coreId !== 'core_standard' || gravityCount(run.gravityMask) >= 3);
}
// Proof is checked at a phase-clear checkpoint only, including that phase's final action.
export function recordMasteryEvent(run, event) {
    if (!run?.eligible || run.completed || !event) return run;
    const next = { ...run, totals: { ...run.totals } };
    switch (event.type) {
        case 'fusion':
            next.totals.fusions = add(next.totals.fusions, event.groups);
            next.totals.precisionFusions = add(next.totals.precisionFusions, Math.min(count(event.groups), count(event.precision)));
            if (count(event.groups)) next.gravityMask |= directions[event.direction] || 0;
            break;
        case 'beacon': next.totals.beaconCaptures = add(next.totals.beaconCaptures, 1); break;
        case 'wall': next.totals.wallsDestroyed = add(next.totals.wallsDestroyed, count(event.count)); break;
        case 'rotation':
            if (Number.isFinite(event.delta) && event.delta % 360 !== 0 && event.productive === true)
                next.totals.productiveRotations = add(next.totals.productiveRotations, 1);
            break;
        case 'purchase': {
            if (!validId(event.id) || ![1,2,3].includes(event.level) || !(event.cost > 0)) return run;
            const key = event.id + ':' + event.level;
            if (run.purchases.includes(key)) return run;
            next.purchases = [...run.purchases, key];
            next.totals.validPurchases = next.purchases.length;
            break;
        }
        case 'phase':
            next.highestClearedPhase = Math.max(run.highestClearedPhase, count(event.phase));
            next.tier3 = run.tier3 || masteryProof(next);
            break;
        case 'finish': next.completed = true; break;
        default: return run;
    }
    next.bestScore = Math.max(run.bestScore, count(event.score));
    return next;
}
// Absolute checkpoint + receipt. Replaying a checkpoint is idempotent.
export function reconcileMastery(profile, snapshot) {
    const run = normalizeMasteryRun(snapshot);
    if (!run?.eligible) return profile;
    const previous = profile.receipts[run.runId];
    if (previous && (previous.coreId !== run.coreId || previous.completed)) return profile;
    const c = profile.cores[run.coreId] || { runsStarted: 0, runsCompleted: 0, bestPhase: 0, bestScore: 0, lifetime: counters(), tier3: false, claimedRewards: [] };
    const totals = Object.fromEntries(MASTERY_METRICS.map(key => [key, Math.max(count(previous?.totals?.[key]), run.totals[key])]));
    const lifetime = Object.fromEntries(MASTERY_METRICS.map(key => [key, add(c.lifetime[key], totals[key] - count(previous?.totals?.[key]))]));
    const updated = { ...c, lifetime, bestPhase: Math.max(c.bestPhase, run.highestClearedPhase),
        bestScore: Math.max(c.bestScore, run.bestScore), tier3: c.tier3 || run.tier3,
        runsStarted: add(c.runsStarted, previous ? 0 : 1), runsCompleted: add(c.runsCompleted, run.completed ? 1 : 0) };
    if (previous && !run.completed && JSON.stringify(c) === JSON.stringify(updated) && MASTERY_METRICS.every(key => previous.totals[key] === totals[key])) return profile;
    return { ...profile, cores: { ...profile.cores, [run.coreId]: updated },
        receipts: { ...profile.receipts, [run.runId]: { coreId: run.coreId, totals, completed: run.completed } } };
}
export function claimMasteryReward(wallet, coreId, tier) {
    const profile = wallet.coreMastery;
    if (!MASTERY_REWARDS[tier - 1] || !Number.isInteger(tier) || masteryLevel(profile, coreId) < tier) return wallet;
    const c = profile.cores[coreId];
    if (c.claimedRewards.includes(tier)) return wallet;
    return { ...wallet, quantumFragments: add(wallet.quantumFragments, MASTERY_REWARDS[tier - 1]),
        coreMastery: { ...profile, cores: { ...profile.cores, [coreId]: { ...c, claimedRewards: [...c.claimedRewards, tier] } } } };
}
