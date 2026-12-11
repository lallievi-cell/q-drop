import { GRID_SIZE } from '../utils/constants';
import { buildGrid, repulsorExit } from './grid';

function getIterationOrder(dir) {
    const cells = [];
    if (dir === 'down') {
        for (let r = GRID_SIZE - 1; r >= 0; r--) for (let c = 0; c < GRID_SIZE; c++) cells.push({ r, c, dr: 1, dc: 0 });
    } else if (dir === 'up') {
        for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) cells.push({ r, c, dr: -1, dc: 0 });
    } else if (dir === 'right') {
        for (let c = GRID_SIZE - 1; c >= 0; c--) for (let r = 0; r < GRID_SIZE; r++) cells.push({ r, c, dr: 0, dc: 1 });
    } else if (dir === 'left') {
        for (let c = 0; c < GRID_SIZE; c++) for (let r = 0; r < GRID_SIZE; r++) cells.push({ r, c, dr: 0, dc: -1 });
    }
    return cells;
}

// A direct drop and the following settling pass are the same contact. Older
// saved cubes can carry either flag from the two previous mutation paths.
export function mutateInNebula(block, protectedByParadox, rng) {
    if (block.val <= 0 || block.isMutated || block.mutatedByNebula) return null;
    block.isMutated = true;
    const before = block.val;
    if (protectedByParadox && before >= 10) return null;
    block.val = protectedByParadox ? before + 1 : (rng() < .5 ? 1 : 2);
    return { c: block.c, r: block.r, key: protectedByParadox ? 'paradox_boost' : 'mutation',
        values: { before, after: block.val } };
}

/**
 * Applies one gravity settling pass on currentBlocks in place and returns { moved, events }.
 */
export function applyGravityStep(currentBlocks, dir, { gridHazards = [], activeRelics = [], rng = Math.random, recordMotion = null, inheritPrismGuard = false, repelEntryPads = false } = {}) {
    const grid = buildGrid(currentBlocks);
    let moved = false;
    const newFragments = [];
    const events = [];

    const hasParadox = activeRelics.some((r) => r.id === 'controlled_paradox');
    const holes = gridHazards.filter(h => h.type === 'blackhole');
    const absorbs = (block, r, c) => (!hasParadox || block.val < 0) && holes.some(h => h.r === r && h.c === c);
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
        const route = recordMotion ? [{r,c}] : null;

        // A repulsor on the launch edge can hold a cube there until one exit opens.
        const entry = r - dr < 0 || r - dr >= GRID_SIZE || c - dc < 0 || c - dc >= GRID_SIZE;
        if (repelEntryPads && entry && gridHazards.some(h => h.type === 'repulsor' && h.r === r && h.c === c)) {
            const exit = repulsorExit(grid, r, c, dr);
            if (!exit) return;
            currR = exit.r; currC = exit.c;
            if (route) route.push(exit);
            events.push({r,c,key:'repulse',values:{dx:exit.c-c,dy:exit.r-r}});
            moved = true;
            fellIntoBlackhole = absorbs(movingBlock, currR, currC);
        }

        while (!fellIntoBlackhole) {
            const nextR = currR + dr;
            const nextC = currC + dc;
            if (nextR < 0 || nextR >= GRID_SIZE || nextC < 0 || nextC >= GRID_SIZE) break;

            const target = grid[nextR][nextC];
            if (target) {
                if (bLvl > 0 && !target.isFrozen && target.val > 0 && target.val <= 2 && movingBlock.val >= bThreshold) {
                    if (bLvl === 3 && target.val === 1) {
                        target.isDestroyed = true;
                        movingBlock.val = Math.min(10, movingBlock.val + 1);
                        events.push({ c: target.c, r: target.r, key: 'crush', ...(recordMotion?{values:{relic:'ballast',value:movingBlock.val}}:{}) });
                        grid[nextR][nextC] = null;
                        currR = nextR;
                        currC = nextC;
                        moved = true;
                        continue;
                    }
                    if(recordMotion)recordMotion({id:target.id,points:[{r:target.r,c:target.c},{r:currR,c:currC}]});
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

            if (absorbs(movingBlock, nextR, nextC)) {
                fellIntoBlackhole = true;
                currR = nextR;
                currC = nextC;
                break;
            }

            const isRepulsor = gridHazards.some((h) => h.type === 'repulsor' && h.r === nextR && h.c === nextC);
            if (isRepulsor) {
                const exit = repulsorExit(grid, nextR, nextC, dr);
                if (exit) {
                    if (route) route.push({r:nextR, c:nextC}, exit);
                    currR = exit.r;
                    currC = exit.c;
                    events.push({c:nextC, r:nextR, key:'repulse', values:{dx:exit.c-nextC, dy:exit.r-nextR}});
                    moved = true;
                    if (absorbs(movingBlock, currR, currC)) {
                        fellIntoBlackhole = true;
                        break;
                    }
                    continue;
                }
                break;
            }

            currR = nextR;
            currC = nextC;
        }

        if(route&&(currR!==r||currC!==c||fellIntoBlackhole)){
            route.push({r:currR,c:currC});
            recordMotion({id:movingBlock.id,points:route});
        }
        if (fellIntoBlackhole) {
            movingBlock.isDestroyed = true;
            movingBlock.isBlackholed = true;
            events.push({ c: currC, r: currR, key: 'absorb', values: { value: movingBlock.val }, ...(recordMotion&&movingBlock.val<0?{wallId:movingBlock.id}:{}) });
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

        if (gridHazards.some(h => h.type === 'nebula' && h.r === currR && h.c === currC)) {
            const mutation = mutateInNebula(landed, hasParadox, rng);
            if (mutation) {
                events.push(mutation);
                moved = true;
            }
        }

        if (!landed.isCorroded && gridHazards.some((h) => h.type === 'corrosive' && h.r === currR && h.c === currC)) {
            if (landed.val > 0) {
                landed.val -= 1;
                events.push({ c: currC, r: currR, key: 'corrode', values: { before: landed.val + 1, after: landed.val } });
                if (landed.val <= 0) landed.isDestroyed = true;
            } else if (landed.val < 0) {
                landed.val += 1;
                events.push({ c: currC, r: currR, key: 'erode', values: { before: 1 - landed.val, after: Math.abs(landed.val) }, ...(recordMotion?{wallId:landed.id}:{}) });
                if (landed.val === 0) landed.isDestroyed = true;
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
                    // Reactor's split descendants share the existing contact guard.
                    // The Classic caller retains its original default behavior.
                    ...(inheritPrismGuard ? { isPrismed: true } : {}),
                };
                if(recordMotion)recordMotion({id:fragment.id,points:[{r:currR,c:currC},{...fragmentCell}]});
                events.push({ c: currC, r: currR, key: 'refract', values: {
                    to: fragmentCell, before: splitVal + 1, after: splitVal, fragment: fragment.val,
                } });
                // Resolve the birth contact before a later cell in this pass can move the fragment.
                if (absorbs(fragment, fragment.r, fragment.c)) {
                    events.push({ r: fragment.r, c: fragment.c, key: 'absorb', values: { value: splitVal } });
                } else {
                    grid[fragment.r][fragment.c] = fragment;
                    newFragments.push(fragment);
                }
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
