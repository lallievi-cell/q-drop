import { buildGrid, getDropVector, traceDrop, absorbingHoles } from '../../grid';
import { findFusions } from '../../fusions';
import { precisionLimit } from '../../navigation';
import { GRID_SIZE } from '../../../utils/constants';

// The policy sees the current launch and reserve only. It prefers an immediate match,
// then same-value neighbours, an active beacon and deeper lanes. It never reads future draws.
export function chooseShot(state, actions, joker = false) {
    const { blocks, boardAngle, activeRelics, gridHazards, selectedCore, navigation, moveCounter } = state;
    const grid = buildGrid(blocks);
    const dir = getDropVector(boardAngle, 0).dir;
    let best;
    for (const swap of joker || state.activeAnomaly?.id === 'entropic' ? [false] : [false, true]) {
        const val = joker ? 0 : swap ? state.reservedPiece : state.nextPiece;
        if (val == null) continue;
        const holes = absorbingHoles(gridHazards, activeRelics, val);
        for (let lane = 0; lane < GRID_SIZE; lane++) {
            if (actions.isButtonBlocked(lane)) continue;
            const hit = traceDrop(grid, getDropVector(boardAngle, lane), holes);
            if (!hit) continue;
            const trial = { id: 'probe', r: hit.r, c: hit.c, val };
            const beacon = !actions.lanePlan.claimed && lane === actions.lanePlan.beacon && !hit.absorbed;
            const precision = swap && moveCounter - navigation.lastPrecision >= 3
                ? { id: trial.id, limit: precisionLimit(selectedCore, activeRelics) } : null;
            const groups = hit.absorbed ? [] : findFusions([...blocks.map(b => ({ ...b })), trial], dir, activeRelics, gridHazards, precision);
            const match = groups.find(fusion => fusion.group.includes(trial));
            const neighbors = blocks.filter(b => !b.isDestroyed && b.val === val && Math.abs(b.r - hit.r) + Math.abs(b.c - hit.c) === 1);
            const value = (match ? 20 + match.val * 3 + match.group.length : 0) + neighbors.length * 3
                + hit.cellsTraveled * .6 + (beacon ? 3 : 0) - (hit.absorbed ? 5 : 0)
                - Math.abs(2 - lane) * .08 - (swap ? .05 : 0);
            if (!best || value > best.value) best = { swap, lane, value, match: Boolean(match) };
        }
    }
    return best;
}

