import { buildGrid, getDropVector, traceDrop, absorbingHoles, getGravityDir } from '../../grid';
import { findFusions } from '../../fusions';
import { applyGravityStep } from '../../gravity';
import { selectNonOverlappingFusions } from '../../turnRules';
import { precisionRules } from '../../navigation';
import { GRID_SIZE } from '../../../utils/constants';

// The policy sees the current launch and reserve only. It prefers an immediate match,
// then same-value neighbours, an active beacon and deeper lanes. It never reads future draws.
// Approximate visible-board forecast, not an engine replay. No future RNG draws.
function rotationPotential(board, state, groups) {
    const settled = board.map(b => ({ ...b }));
    for (const f of selectNonOverlappingFusions(groups).fusions) {
        for (const piece of f.group) {
            const b = settled.find(item => item.id === piece.id);
            if (!b) continue;
            if (piece.id === f.center.id) b.val = Math.min(10, f.val + 1);
            else b.isDestroyed = true;
        }
    }
    const angles = state.runLoadout?.configurationId==='core_chaotic:inversion'?[180]:[90,-90,180];
    return angles.filter(delta => {
        const trial = settled.filter(b => !b.isDestroyed).map(b => ({ ...b, isFrozen:false }));
        const dir = getGravityDir(state.boardAngle + delta);
        for (let i=0;i<5;i++) {
            if (!applyGravityStep(trial, dir, { gridHazards:state.gridHazards, activeRelics:state.activeRelics, rng:()=>.5 }).moved) break;
        }
        return findFusions(trial,dir,state.activeRelics,state.gridHazards).length > 0;
    }).length / angles.length;
}

export function chooseShot(state, actions, joker = false, policy = 'intermediate', random = () => .5) {
    const { blocks, boardAngle, activeRelics, gridHazards, selectedCore, navigation, moveCounter } = state;
    const precisionRule=precisionRules(selectedCore,activeRelics,state.runLoadout?.configurationId);
    const grid = buildGrid(blocks);
    const dir = getDropVector(boardAngle, 0).dir;
    let best;
    const choices = [];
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
            const precision = swap && moveCounter - navigation.lastPrecision >= precisionRule.cooldown
                ? { id: trial.id, limit: precisionRule.limit } : null;
            const groups = hit.absorbed ? [] : findFusions([...blocks.map(b => ({ ...b })), trial], dir, activeRelics, gridHazards, precision);
            const match = groups.find(fusion => fusion.group.includes(trial));
            const neighbors = blocks.filter(b => !b.isDestroyed && b.val === val && Math.abs(b.r - hit.r) + Math.abs(b.c - hit.c) === 1);
            let value = (match ? 20 + match.val * 3 + match.group.length : 0) + neighbors.length * 3
                + hit.cellsTraveled * .6 + (beacon ? 3 : 0) - (hit.absorbed ? 5 : 0)
                - Math.abs(2 - lane) * .08 - (swap ? .05 : 0);
            if (policy === 'specialist' && !hit.absorbed) {
                const config=state.runLoadout?.configurationId;
                if(config==='core_standard:synthesis'&&match?.group.length>=4)value+=12*(match.group.length-3);
                if(config==='core_standard:resonance')value+=rotationPotential([...blocks,trial],state,groups)*8;
                if(config==='core_cartographer:explorer'&&beacon&&moveCounter%3===0&&val>=1&&val<=2)value+=8;
                if(config==='core_heavy:titan'&&blocks.some(b=>!b.isDestroyed&&b.val<0&&Math.abs(b.r-hit.r)+Math.abs(b.c-hit.c)===1))value+=10;
                if (selectedCore === 'core_caliber' && match?.isPrecision) value += 18;
                if (selectedCore === 'core_cartographer' && beacon) value += 12;
                if (selectedCore === 'core_heavy' && match) value += 8 * blocks.filter(b => b.val < 0 && !b.isDestroyed && match.group.some(p => Math.abs(p.r-b.r)+Math.abs(p.c-b.c)===1)).length;
                if (selectedCore === 'core_chaotic') {
                    const potential = rotationPotential([...blocks, trial], state, groups);
                    value += potential * (state.movesToGravityShift <= 1 ? 65 : 12);
                }
            }
            const choice = { swap, lane, value, match: Boolean(match) };
            choices.push(choice);
            if (!best || value > best.value) best = choice;
        }
    }
    return policy === 'beginner' && choices.length ? choices[Math.floor(random()*choices.length)] : best;
}

