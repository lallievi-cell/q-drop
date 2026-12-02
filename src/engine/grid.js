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

/** Trace the initial launch, before fusions and the next gravity change. */
export function traceDrop(grid, { startR, startC, dr, dc }, holes = []) {
    let r = startR;
    let c = startC;
    let cellsTraveled = 0;
    while (grid[r + dr]?.[c + dc] === null) {
        r += dr;
        c += dc;
        cellsTraveled++;
        if (holes.some(hole => hole.r === r && hole.c === c)) {
            return { r, c, cellsTraveled, absorbed: true };
        }
    }
    return cellsTraveled ? { r, c, cellsTraveled } : null;
}

export function predictLandingCell(blocks, angle, visualCol, holes = []) {
    if (!Number.isInteger(visualCol) || visualCol < 0 || visualCol >= GRID_SIZE) return null;
    return traceDrop(buildGrid(blocks), getDropVector(angle, visualCol), holes);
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
