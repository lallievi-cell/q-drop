import { GRID_SIZE } from '../utils/constants';
import { buildGrid } from './grid';

function getIterationOrder(dir) {
    const cells = [];
    if (dir === 'down') {
        for (let r = GRID_SIZE - 2; r >= 0; r--) for (let c = 0; c < GRID_SIZE; c++) cells.push({ r, c, dr: 1, dc: 0 });
    } else if (dir === 'up') {
        for (let r = 1; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) cells.push({ r, c, dr: -1, dc: 0 });
    } else if (dir === 'right') {
        for (let c = GRID_SIZE - 2; c >= 0; c--) for (let r = 0; r < GRID_SIZE; r++) cells.push({ r, c, dr: 0, dc: 1 });
    } else if (dir === 'left') {
        for (let c = 1; c < GRID_SIZE; c++) for (let r = 0; r < GRID_SIZE; r++) cells.push({ r, c, dr: 0, dc: -1 });
    }
    return cells;
}

/**
 * Applies one gravity settling pass on currentBlocks in place and returns { moved, events }.
 */
export function applyGravityStep(currentBlocks, dir, { gridHazards = [], activeRelics = [], rng = Math.random } = {}) {
    const grid = buildGrid(currentBlocks);
    let moved = false;
    const newFragments = [];
    const events = [];

    const hasParadox = activeRelics.some((r) => r.id === 'controlled_paradox');
    const ballastRelic = activeRelics.find((rel) => rel.id === 'ballast');
    const bLvl = ballastRelic ? (ballastRelic.level || 1) : 0;
    const bThreshold = bLvl >= 2 ? 5 : 6;

    const cells = getIterationOrder(dir);

    cells.forEach(({ r, c, dr, dc }) => {
        const movingBlock = grid[r][c];
        if (!movingBlock || movingBlock.isFrozen) return;

        let currR = r;
        let currC = c;
        let fellIntoBlackhole = false;

        while (true) {
            const nextR = currR + dr;
            const nextC = currC + dc;
            if (nextR < 0 || nextR >= GRID_SIZE || nextC < 0 || nextC >= GRID_SIZE) break;

            const target = grid[nextR][nextC];
            if (target) {
                if (bLvl > 0 && !target.isFrozen && target.val > 0 && target.val <= 2 && movingBlock.val >= bThreshold) {
                    if (bLvl === 3 && target.val === 1) {
                        target.isDestroyed = true;
                        movingBlock.val = Math.min(10, movingBlock.val + 1);
                        events.push({ c: target.c, r: target.r, key: 'crush' });
                        grid[nextR][nextC] = null;
                        currR = nextR;
                        currC = nextC;
                        moved = true;
                        continue;
                    }
                    target.r = currR;
                    target.c = currC;
                    grid[currR][currC] = target;
                    events.push({ c: target.c, r: target.r, key: 'ballast' });
                    currR = nextR;
                    currC = nextC;
                    grid[currR][currC] = null;
                    moved = true;
                    continue;
                }
                break;
            }

            const isBlackhole = gridHazards.some((h) => h.type === 'blackhole' && h.r === nextR && h.c === nextC);
            if (isBlackhole && (!hasParadox || movingBlock.val < 0)) {
                fellIntoBlackhole = true;
                currR = nextR;
                currC = nextC;
                break;
            }

            const isRepulsor = gridHazards.some((h) => h.type === 'repulsor' && h.r === nextR && h.c === nextC);
            if (isRepulsor) {
                const lateralDirs = dr !== 0 ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
                let deflected = false;
                for (const [ldr, ldc] of lateralDirs) {
                    const lr = nextR + ldr;
                    const lc = nextC + ldc;
                    if (lr >= 0 && lr < GRID_SIZE && lc >= 0 && lc < GRID_SIZE && !grid[lr][lc]) {
                        currR = lr;
                        currC = lc;
                        events.push({ c: nextC, r: nextR, key: 'repulse', values: { dx: ldc, dy: ldr } });
                        deflected = true;
                        break;
                    }
                }
                if (deflected) {
                    moved = true;
                    continue;
                }
                break;
            }

            currR = nextR;
            currC = nextC;
        }

        if (fellIntoBlackhole) {
            movingBlock.isDestroyed = true;
            movingBlock.isBlackholed = true;
            events.push({ c: currC, r: currR, key: 'absorb' });
            if (grid[r][c] === movingBlock) grid[r][c] = null;
            moved = true;
        } else if (currR !== r || currC !== c) {
            if (grid[r][c] === movingBlock) grid[r][c] = null;
            grid[currR][currC] = movingBlock;
            movingBlock.r = currR;
            movingBlock.c = currC;
            movingBlock.isFalling = true;
            moved = true;
        }

        const landed = grid[currR]?.[currC];
        if (!landed || landed.isDestroyed) return;

        if (landed.val > 0 && !landed.isMutated && gridHazards.some((h) => h.type === 'nebula' && h.r === currR && h.c === currC)) {
            if (hasParadox) {
                if (landed.val < 10) {
                    landed.val += 1;
                    events.push({ c: currC, r: currR, key: 'paradox_boost' });
                }
            } else {
                landed.val = rng() < 0.5 ? 1 : 2;
                events.push({ c: currC, r: currR, key: 'mutation' });
            }
            landed.isMutated = true;
            moved = true;
        }

        if (!landed.isCorroded && gridHazards.some((h) => h.type === 'corrosive' && h.r === currR && h.c === currC)) {
            if (landed.val > 0) {
                landed.val -= 1;
                events.push({ c: currC, r: currR, key: 'corrode' });
                if (landed.val <= 0) landed.isDestroyed = true;
            } else if (landed.val < 0) {
                landed.val += 1;
                events.push({ c: currC, r: currR, key: 'erode' });
            }
            landed.isCorroded = true;
            moved = true;
        }

        if (!landed.isDestroyed && landed.val >= 3 && !landed.isPrismed && gridHazards.some((h) => h.type === 'prism' && h.r === currR && h.c === currC)) {
            const neighbors = [[-1, 0], [1, 0], [0, -1], [0, 1]];
            let fragmentCell = null;
            for (const [fdr, fdc] of neighbors) {
                const fr = currR + fdr;
                const fc = currC + fdc;
                if (fr >= 0 && fr < GRID_SIZE && fc >= 0 && fc < GRID_SIZE && !grid[fr][fc]) {
                    fragmentCell = { r: fr, c: fc };
                    break;
                }
            }
            if (fragmentCell) {
                const splitVal = landed.val - 1;
                landed.val = splitVal;
                const fragment = {
                    id: `frag_${currR}_${currC}_${Math.floor(rng() * 1e9)}`,
                    val: splitVal,
                    r: fragmentCell.r,
                    c: fragmentCell.c,
                    isNew: true,
                };
                grid[fragmentCell.r][fragmentCell.c] = fragment;
                newFragments.push(fragment);
                events.push({ c: currC, r: currR, key: 'refract' });
                landed.isPrismed = true;
                moved = true;
            }
        }
    });

    if (newFragments.length > 0) {
        currentBlocks.push(...newFragments);
        moved = true;
    }

    return { moved, events };
}
