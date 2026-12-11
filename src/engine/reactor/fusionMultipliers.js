import {calculateStreakMultiplier} from '../../utils/constants';
import {pressureBonus, capitalistBonus, lastBreathFactor} from './economyRelics.js';
import {wallBonus, overdriveFactor} from './cascadeRelics.js';
import {campaignPhase} from './campaignLayout.js';

// Wallet, energy and Overdrive are locked at action entry. Occupancy, streak and
// the run bonus are sampled again on each wave, after gravity has settled.
export function fusionMultipliers(snapshot, board = snapshot.board, launching = true) {
    const {relics, encounter} = snapshot;
    const level = id => relics.find(relic => relic.id === id)?.level ?? 0;
    const occupied = board.blocks.filter(block => !block.isDestroyed).length;
    const catalyst = .5 * level('multiplier');
    const pressure = pressureBonus(level('extreme_pressure'), occupied);
    const capital = capitalistBonus(level('capitalist'), encounter.wallet);
    const walls = wallBonus(level('sbriciolatore'), board.crusherWalls);
    const base = 1 + catalyst + pressure + capital + walls;
    const streak = calculateStreakMultiplier(board.streak, relics);
    const run = board.runMultiplier;
    const breath = lastBreathFactor(level('last_breath'), encounter.energy.current, {launching, overrun:Boolean(encounter.portal)});
    const drive = overdriveFactor(level('overdrive'), snapshot.board.overdriveTurns, launching);
    const chamber = encounter.contract.anomalyId === 'photonic'
        ? campaignPhase(encounter.contract.phase, encounter.contract.campaignId).photonicMultiplier : 1;
    return {occupied, catalyst, pressure, capital, walls, base, streak, run, breath, drive, chamber,
        total:streak * run * base * breath * drive * chamber};
}
