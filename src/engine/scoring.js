import { QUARRY } from './phaseBoard';

const PHASE_TARGETS = {
    1: 1000,
    2: 2000,
    3: 3000,
    4: 4000,
    5: 7500,
    6: 14000,
    7: 26000,
    8: 55000,
    9: 100000,
    10: 175000,
};

/**
 * Returns the Jackpot Curve base points per block for a fusion of level val.
 */
export function getBlockBaseValuePoints(val) {
    if (val <= 3) return val * 25;
    if (val === 4) return 150;
    if (val === 5) return 400;
    if (val === 6) return 800;
    if (val === 7) return 1500;
    if (val === 8) return 3000;
    if (val === 9) return 6000;
    return 15000;
}

/**
 * Computes the target score required for the next phase.
 */
export function calculateNextTargetScore(nextPhaseNum, previousTargetScore) {
    if (PHASE_TARGETS[nextPhaseNum] !== undefined) {
        return PHASE_TARGETS[nextPhaseNum];
    }
    return Math.floor(previousTargetScore * 1.6 + 50000);
}

/**
 * Computes gold and quantum fragments earned when completing a phase.
 */
export function calculatePhaseReward({
    phase,
    currentScore,
    currentTargetScore,
    movesLeft,
    selectedCore,
    activeRelics,
    gadgetsCount,
    quarryRoute = false,
}) {
    const baseGold = phase === 1 ? 45 : 25 + phase * 5;
    const movesMultiplier = Math.min(2, Math.max(1, Math.ceil(phase / 2)));
    const movesBonus = selectedCore === 'core_greedy' ? 0 : Math.floor(movesLeft * movesMultiplier);

    const goldenContractRelic = activeRelics?.find((r) => r.id === 'golden_contract');
    const goldenContractLvl = goldenContractRelic ? (goldenContractRelic.level || 1) : 0;
    let goldenContractBonus = 0;
    let fragmentsEarned = 0;

    if (goldenContractLvl === 1) goldenContractBonus = 20;
    else if (goldenContractLvl === 2) goldenContractBonus = 40;
    else if (goldenContractLvl === 3) {
        goldenContractBonus = 75;
        fragmentsEarned += 1;
    }

    const courageBonus = gadgetsCount === 0 && phase >= 3 ? 15 : 0;
    const excessPoints = Math.max(0, currentScore - currentTargetScore);
    const rolloverBonus = Math.min(1000, Math.floor(excessPoints / 1000) * 5);

    if (phase === 3) fragmentsEarned += 10;
    else if (phase > 3) fragmentsEarned += 5;

    return {
        totalEarned: baseGold + movesBonus + goldenContractBonus + courageBonus + rolloverBonus
            + (phase === QUARRY.phase && quarryRoute ? QUARRY.bonusGold : 0),
        fragmentsEarned,
    };
}

/**
 * Derives the starting base gadget array for a phase from currently active relics.
 */
export function getInitialPhaseGadgets(activeRelics, core) {
    const ptRelic = activeRelics?.find((r) => r.id === 'phase_tuner');
    const ptLvl = ptRelic?.level || 0;
    const gadgets = [];
    if (core !== 'core_caliber') gadgets.push('disruptor');
    if (core !== 'core_cartographer') gadgets.push('dark_matter');
    if (ptLvl >= 1) gadgets.push('disruptor');
    if (ptLvl >= 2) gadgets.push('disruptor');
    return gadgets;
}
