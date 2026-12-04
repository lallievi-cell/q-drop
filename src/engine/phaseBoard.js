import { GRID_SIZE } from '../utils/constants';
import { buildGrid } from './grid';

export const QUARRY = { phase: 4, extraWalls: 2, bonusGold: 30 };

export function getPhaseWallCount(phase, core, anomaly, coreRules) {
    if (anomaly?.id === 'petrifying' || (phase < 3 && core !== 'core_heavy')) return 0;
    return Math.max(1, Math.floor(phase / 2))+(coreRules?.extraWalls||0);
}

// Use the same cleanup and gravity for a seeded preview and for the real transition.
export function preparePhaseBoard(previousBlocks, dir, rng, applyGravity) {
    const blocks = previousBlocks.filter(block => {
        if (block.val === 1 && rng() > 0.3) return false;
        if (block.val === 2 && rng() > 0.6) return false;
        return !block.isDestroyed && block.val !== -1;
    }).map(block => ({ ...block }));
    let moving = true;
    while (moving) moving = applyGravity(blocks, dir);

    const grid = buildGrid(blocks);
    const wallCells = [];
    let hasOpenEntry = false;
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            if (grid[r][c]) continue;
            const entry = (dir === 'down' && r === 0) || (dir === 'up' && r === GRID_SIZE - 1)
                || (dir === 'right' && c === 0) || (dir === 'left' && c === GRID_SIZE - 1);
            if (entry) hasOpenEntry = true;
            else wallCells.push({ r, c });
        }
    }
    return { blocks, wallCells, hasOpenEntry };
}
