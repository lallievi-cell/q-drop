import { GRID_SIZE } from '../utils/constants';

/**
 * Maps a board rotation angle in degrees to its active gravity direction.
 */
export function getGravityDir(angle) {
    const normalized = ((angle % 360) + 360) % 360;
    if (normalized === 0) return 'down';
    if (normalized === 90) return 'right';
    if (normalized === 180) return 'up';
    if (normalized === 270) return 'left';
    return 'down';
}

/**
 * Builds a GRID_SIZE x GRID_SIZE lookup matrix from non-destroyed blocks.
 */
export function buildGrid(blocks) {
    const grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
    blocks.forEach((b) => {
        if (!b.isDestroyed && b.r >= 0 && b.r < GRID_SIZE && b.c >= 0 && b.c < GRID_SIZE) {
            grid[b.r][b.c] = b;
        }
    });
    return grid;
}

/**
 * Computes starting coordinates (just outside the board) and step vector for a drop in visualCol.
 */
export function getDropVector(angle, visualCol) {
    const dir = getGravityDir(angle);
    if (dir === 'down') return { dir, startR: -1, startC: visualCol, dr: 1, dc: 0 };
    if (dir === 'right') return { dir, startR: GRID_SIZE - 1 - visualCol, startC: -1, dr: 0, dc: 1 };
    if (dir === 'up') return { dir, startR: GRID_SIZE, startC: GRID_SIZE - 1 - visualCol, dr: -1, dc: 0 };
    return { dir, startR: visualCol, startC: GRID_SIZE, dr: 0, dc: -1 };
}

/**
 * Checks whether the entry cell for a visual drop column is currently occupied.
 */
export function isEntryBlocked(blocks, angle, visualCol) {
    const grid = buildGrid(blocks);
    const { startR, startC, dr, dc } = getDropVector(angle, visualCol);
    const entryR = startR + dr;
    const entryC = startC + dc;
    if (entryR < 0 || entryR >= GRID_SIZE || entryC < 0 || entryC >= GRID_SIZE) return true;
    return grid[entryR][entryC] !== null;
}

export function absorbingHoles(hazards, relics, value) {
    if (value >= 0 && relics.some(relic => relic.id === 'controlled_paradox')) return [];
    return hazards.filter(hazard => hazard.type === 'blackhole');
}

// Repulsors prefer the same lateral exit during launches and gravity settling.
export function repulsorExit(grid, r, c, dr) {
    for (const sign of [-1, 1]) {
        const row = r + (dr ? 0 : sign), col = c + (dr ? sign : 0);
        if (grid[row]?.[col] === null) return {r:row, c:col};
    }
    return null;
}

/** Trace the initial launch, before fusions and the next gravity change. */
export function traceDrop(grid, { startR, startC, dr, dc }, holes = [], repulsors = []) {
    let r = startR, c = startC, cellsTraveled = 0, absorbed = false;
    const deflections = [];
    while (grid[r + dr]?.[c + dc] === null) {
        const row = r + dr, col = c + dc;
        if (repulsors.some(pad => pad.r === row && pad.c === col)) {
            const exit = repulsorExit(grid, row, col, dr);
            if (!exit) {
                // A free entrance still accepts a cube, including a staged launch
                // from an older save. With both exits blocked it rests on the entry pad.
                if (!cellsTraveled) { r = row; c = col; cellsTraveled = 1; }
                break;
            }
            deflections.push({r:row, c:col, to:exit});
            r = exit.r; c = exit.c;
        } else { r = row; c = col; }
        cellsTraveled++;
        if (holes.some(hole => hole.r === r && hole.c === c)) { absorbed = true; break; }
    }
    return cellsTraveled ? {r, c, cellsTraveled, ...(absorbed && {absorbed:true}),
        ...(deflections.length && {deflections})} : null;
}

export function predictLandingCell(blocks, angle, visualCol, holes = [], repulsors = []) {
    if (!Number.isInteger(visualCol) || visualCol < 0 || visualCol >= GRID_SIZE) return null;
    return traceDrop(buildGrid(blocks), getDropVector(angle, visualCol), holes, repulsors);
}

/**
 * Maps visual overlay grid coordinates (col, row) to internal board coordinates accounting for board rotation.
 */
export function mapVisualToBoardCoords(visualC, visualR, boardAngle) {
    const normAngle = ((boardAngle % 360) + 360) % 360;
    if (normAngle === 90) return { r: GRID_SIZE - 1 - visualC, c: visualR };
    if (normAngle === 180) return { r: GRID_SIZE - 1 - visualR, c: GRID_SIZE - 1 - visualC };
    if (normAngle === 270) return { r: visualC, c: GRID_SIZE - 1 - visualR };
    return { r: visualR, c: visualC };
}

/**
 * Maps internal board coordinates (r, c) back to visual grid coordinates for display overlays.
 */
export function mapBoardToVisualCoords(r, c, boardAngle) {
    const normAngle = ((boardAngle % 360) + 360) % 360;
    if (normAngle === 90) return { r: c, c: GRID_SIZE - 1 - r };
    if (normAngle === 180) return { r: GRID_SIZE - 1 - r, c: GRID_SIZE - 1 - c };
    if (normAngle === 270) return { r: GRID_SIZE - 1 - c, c: r };
    return { r, c };
}
