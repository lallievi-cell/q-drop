import { calculateStreakMultiplier } from '../utils/constants';
import { getBlockBaseValuePoints } from './scoring';

// Explicit RNG dependency: simulations and live turns consume the same draws.
export function drawNextPiece(currentMax, activeRelics, rng) {
    const r = rng();
    const infuser = activeRelics.find(relic => relic.id === 'quantum_infuser');
    if (infuser && r < 0.08) {
        const level = infuser.level || 1;
        const subR = rng(); // Preserve the second draw even at level one.
        if (level === 1) return 5;
        if (level === 2) return subR < 0.6 ? 5 : 6;
        if (level === 3) return subR < 0.5 ? 5 : subR < 0.8 ? 6 : 7;
    }
    if (currentMax >= 4) return r < 0.40 ? 1 : r < 0.75 ? 2 : r < 0.95 ? 3 : 4;
    if (currentMax >= 3) return r < 0.50 ? 1 : r < 0.85 ? 2 : 3;
    return r < 0.70 ? 1 : 2;
}

export function drawWallValue(phase, rng) {
    if (phase < 5) return -1;
    if (phase < 7) return rng() < 0.4 ? -2 : -1;
    const r = rng();
    return r < 0.3 ? -3 : r < 0.7 ? -2 : -1;
}

// This is the priority used to resolve overlapping candidates, not the awarded score.
export function fusionPriority(fusion) {
    let score = getBlockBaseValuePoints(fusion.val) * fusion.group.length;
    if (fusion.isSequential) {
        score *= 1.5;
        if (fusion.length === 4) score *= 3;
        if (fusion.length === 5) score *= 10;
    } else {
        const size = fusion.group.length;
        score *= size >= 6 ? 3 : size === 5 ? 2 : size === 4 ? 1.5 : 1;
    }
    return fusion.isAssimilation ? score * 0.5 : score;
}

export function selectNonOverlappingFusions(candidates, priority = fusionPriority) {
    const targetedBlockIds = new Set();
    const fusions = [];
    // Stable sort preserves existing candidate order on ties; do not mutate inputs.
    for (const fusion of [...candidates].sort((a, b) => priority(b) - priority(a))) {
        if (fusion.group.some(block => targetedBlockIds.has(block.id))) continue;
        fusions.push(fusion);
        fusion.group.forEach(block => targetedBlockIds.add(block.id));
    }
    return { fusions, targetedBlockIds };
}

export function resolveStreak({ streak, fusionOccurred, activeRelics, shieldActive, capTurns }) {
    if (fusionOccurred) return { streak, shieldActive: true, capTurns, event: 'streak' };
    const metronome = activeRelics.find(relic => relic.id === 'metronomo');
    if (metronome?.level === 3 && shieldActive && streak >= 1) {
        return { streak, shieldActive: false, capTurns, event: 'streak_shield' };
    }
    if (streak > 1) return { streak: Math.floor(streak / 2), shieldActive, capTurns: 0, event: 'streak_decay' };
    return { streak: 0, shieldActive, capTurns: 0, event: null };
}

export function advanceSuperconductor({ streak, activeRelics, capTurns }) {
    if (!activeRelics.some(relic => relic.id === 'superconduttore' && relic.level === 3)) {
        return { capTurns, ready: false, charging: false };
    }
    if (calculateStreakMultiplier(streak, activeRelics) < 8) {
        return { capTurns: 0, ready: false, charging: false };
    }
    const next = capTurns + 1;
    return { capTurns: next, ready: next >= 3, charging: next < 3 };
}

export function calculateLaunchMoves({ remaining, baseMoves, free, slingshotRefund }) {
    return Math.min(baseMoves, Math.min(remaining, baseMoves) - (free ? 0 : 1) + slingshotRefund);
}
