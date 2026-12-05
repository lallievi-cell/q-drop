import { GRID_SIZE } from '../utils/constants';
import { buildGrid } from './grid';

const wrapIdx = (n) => ((n % GRID_SIZE) + GRID_SIZE) % GRID_SIZE;

function buildFusionGrid(blocks, activeRelics, gridHazards) {
    const canFuseIce = activeRelics.some(relic => relic.id === 'permafrost');
    const grid = buildGrid(blocks.filter(block => block.val >= 0 && (canFuseIce || !block.isFrozen)));
    for (const hazard of gridHazards) {
        if (hazard.type === 'stasis' && grid[hazard.r]) grid[hazard.r][hazard.c] = null;
    }
    return grid;
}

function pickDeepestCenter(group, dir, gridHazards) {
    let maxDepthVal = -Infinity;
    if (dir === 'down') maxDepthVal = Math.max(...group.map((g) => g.r));
    else if (dir === 'up') maxDepthVal = Math.max(...group.map((g) => -g.r));
    else if (dir === 'right') maxDepthVal = Math.max(...group.map((g) => g.c));
    else if (dir === 'left') maxDepthVal = Math.max(...group.map((g) => -g.c));

    const deepestBlocks = group.filter((g) => {
        if (dir === 'down') return g.r === maxDepthVal;
        if (dir === 'up') return -g.r === maxDepthVal;
        if (dir === 'right') return g.c === maxDepthVal;
        if (dir === 'left') return -g.c === maxDepthVal;
        return false;
    });

    let centerBlock = deepestBlocks[0];
    if (deepestBlocks.length > 1) {
        const avgR = group.reduce((sum, g) => sum + g.r, 0) / group.length;
        const avgC = group.reduce((sum, g) => sum + g.c, 0) / group.length;
        let minDist = Infinity;
        deepestBlocks.forEach((g) => {
            const dist = Math.pow(g.r - avgR, 2) + Math.pow(g.c - avgC, 2);
            if (dist < minDist) {
                minDist = dist;
                centerBlock = g;
            }
        });
    }

    const hotzoneInGroup = group.find((g) =>
        gridHazards.some((h) => h.type === 'hotzone' && h.r === g.r && h.c === g.c)
    );
    return hotzoneInGroup || centerBlock;
}

/**
 * Finds all valid match fusions (and assimilation/paradox/diagonal variants) on the board.
 */
export function findFusions(currentBlocks, dir, activeRelics = [], gridHazards = [], precision = null, { strictAssimilation = false, annotateParadox = true } = {}) {
    const grid = buildFusionGrid(currentBlocks, activeRelics, gridHazards);
    const globalVisited = new Set();
    const fusions = [];
    const allowDiag = activeRelics.some((rel) => rel.id === 'diagonal');
    const discountRelic = activeRelics.find((r) => r.id === 'discount');
    const discountLvl = discountRelic ? (discountRelic.level || 1) : 0;
    const cmRelic = activeRelics.find((r) => r.id === 'critical_mass');
    const cmLvl = cmRelic ? (cmRelic.level || 1) : 0;
    const mobiusRelic = activeRelics.find((r) => r.id === 'mobius_strip');
    const mobLvl = mobiusRelic ? (mobiusRelic.level || 1) : 0;
    const assimilationRelic = activeRelics.find((r) => r.id === 'assimilation');
    const assimilationLvl = assimilationRelic ? (assimilationRelic.level || 1) : 0;

    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    if (allowDiag) dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);

    currentBlocks.forEach((b) => {
        if (grid[b.r]?.[b.c] !== b || globalVisited.has(b.id)) return;

        const group = [];
        const queue = [b];
        const localVisited = new Set([b.id]);
        let groupTargetVal = b.val;
        let groupAlphaVal = b.val;
        let isParadoxGroup = false;
        let isAssimilationGroup = false;

        while (queue.length > 0) {
            const curr = queue.shift();
            group.push(curr);

            dirs.forEach(([dr, dc]) => {
                let nr = curr.r + dr;
                let nc = curr.c + dc;
                let wrapped = false;

                if (mobLvl >= 1 && dc !== 0 && (nc < 0 || nc >= GRID_SIZE)) {
                    nc = wrapIdx(nc);
                    wrapped = true;
                }
                if (mobLvl >= 2 && dr !== 0 && (nr < 0 || nr >= GRID_SIZE)) {
                    nr = wrapIdx(nr);
                    wrapped = true;
                }

                if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) return;
                const neighbor = grid[nr][nc];
                if (!neighbor || localVisited.has(neighbor.id) || globalVisited.has(neighbor.id)) return;

                let canFuse = false;
                if (neighbor.val === 0) {
                    canFuse = true;
                } else if (groupTargetVal === 0) {
                    groupTargetVal = neighbor.val;
                    groupAlphaVal = neighbor.val;
                    canFuse = true;
                } else if (neighbor.val === groupTargetVal) {
                    canFuse = true;
                }

                if (!canFuse && assimilationLvl > 0 && neighbor.val > 0 && neighbor.val < 10 && groupAlphaVal < 10) {
                    const currentMax = Math.max(groupAlphaVal, neighbor.val);
                    // Reactor counts already admitted queued members as well, so a
                    // pending branch cannot slip outside the permitted value gap.
                    const nonZeroInGroup = (strictAssimilation ? [...group, ...queue] : group).filter((g) => g.val > 0).map((g) => g.val);
                    const currentMin = Math.min(groupTargetVal === 0 ? neighbor.val : Math.min(...nonZeroInGroup), neighbor.val);

                    if (currentMax >= 6) {
                        const maxAllowedGap = assimilationLvl === 1 ? 1 : 2;
                        if (currentMax - currentMin <= maxAllowedGap) {
                            canFuse = true;
                            isAssimilationGroup = true;
                            groupAlphaVal = currentMax;
                            groupTargetVal = currentMax;
                        }
                    }
                }

                if (canFuse) {
                    localVisited.add(neighbor.id);
                    queue.push(neighbor);
                    if (wrapped) {
                        isParadoxGroup = true;
                        if (annotateParadox) neighbor.isParadoxPart = true;
                    }
                }
            });
        }

        let minRequired = discountLvl > 0 && groupTargetVal <= discountLvl ? 2 : 3;
        if (cmLvl > 0) minRequired += 1;

        const isPrecision = precision && group.length >= 2 && group.length === minRequired - 1
            && groupTargetVal > 0 && groupTargetVal <= precision.limit
            && group.some(piece => piece.id === precision.id) && group.every(piece => piece.val === groupTargetVal);
        if (group.length >= minRequired || isPrecision) {
            group.forEach((g) => globalVisited.add(g.id));
            const centerBlock = pickDeepestCenter(group, dir, gridHazards);

            let isDiagonalGroup = false;
            for (let i = 0; i < group.length; i++) {
                for (let j = i + 1; j < group.length; j++) {
                    if (Math.abs(group[i].r - group[j].r) === 1 && Math.abs(group[i].c - group[j].c) === 1) {
                        isDiagonalGroup = true;
                    }
                }
            }

            const resolvedVal = groupTargetVal === 0 ? 1 : groupAlphaVal;
            fusions.push({
                group,
                val: resolvedVal,
                center: centerBlock,
                isDiagonal: isDiagonalGroup,
                isParadox: isParadoxGroup,
                isAssimilation: isAssimilationGroup,
                ...(isPrecision && { isPrecision: true }),
            });
        }
    });

    return fusions;
}

/**
 * Finds sequential scale fusions (1-2-3, 1-2-3-4, 1-2-3-4-5) when Sequencer relic is active.
 */
export function findSequentialFusions(currentBlocks, activeRelics = [], gridHazards = [], { allCandidates = false } = {}) {
    const sequencerRelic = activeRelics.find((r) => r.id === 'sequencer');
    if (!sequencerRelic) return [];

    const cmRelic = activeRelics.find((r) => r.id === 'critical_mass');
    const cmLvl = cmRelic ? (cmRelic.level || 1) : 0;

    const grid = buildFusionGrid(currentBlocks, activeRelics, gridHazards);
    const seqLvl = sequencerRelic.level || 1;
    const maxValPool = seqLvl === 1 ? 3 : seqLvl === 2 ? 4 : 5;
    const minSeqLen = cmLvl > 0 ? 4 : 3;
    const maxLenAllowed = Math.max(minSeqLen, maxValPool);
    const allowDiag = activeRelics.some((rel) => rel.id === 'diagonal');
    const mobiusRelic = activeRelics.find((r) => r.id === 'mobius_strip');
    const mobLvl = mobiusRelic ? (mobiusRelic.level || 1) : 0;

    const foundSequences = [];
    const usedBlockIds = new Set();

    const directions = [{ dr: 0, dc: 1 }, { dr: 1, dc: 0 }];
    if (allowDiag) directions.push({ dr: 1, dc: 1 }, { dr: 1, dc: -1 });

    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            directions.forEach(({ dr, dc }) => {
                for (let len = maxLenAllowed; len >= minSeqLen; len--) {
                    let potentialGroup = [];
                    const values = [];
                    let isParadox = false;

                    for (let i = 0; i < len; i++) {
                        let nr = r + i * dr;
                        let nc = c + i * dc;
                        let wrapped = false;

                        if (mobLvl >= 1 && dc !== 0 && (nc < 0 || nc >= GRID_SIZE)) {
                            nc = wrapIdx(nc);
                            wrapped = true;
                        }
                        if (mobLvl >= 2 && dr !== 0 && (nr < 0 || nr >= GRID_SIZE)) {
                            nr = wrapIdx(nr);
                            wrapped = true;
                        }

                        if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) {
                            potentialGroup = null;
                            break;
                        }
                        const b = grid[nr][nc];
                        if (!b || b.val > maxValPool || (!allCandidates && usedBlockIds.has(b.id))) {
                            potentialGroup = null;
                            break;
                        }
                        potentialGroup.push(b);
                        values.push(b.val);
                        if (wrapped) isParadox = true;
                    }

                    if (!potentialGroup) continue;

                    const nonZeroVals = values.map((v, i) => ({ v, i })).filter((x) => x.v > 0);
                    if (nonZeroVals.length === 0) continue;

                    const checkValid = (vals, isAsc) => {
                        const anchor = nonZeroVals[0];
                        const startVal = isAsc ? anchor.v - anchor.i : anchor.v + anchor.i;
                        if (startVal <= 0) return null;

                        for (let i = 0; i < vals.length; i++) {
                            const expected = isAsc ? startVal + i : startVal - i;
                            if (expected <= 0 || expected > maxValPool) return null;
                            if (vals[i] !== 0 && vals[i] !== expected) return null;
                        }
                        return isAsc ? startVal + (vals.length - 1) : startVal;
                    };

                    const maxVal = checkValid(values, true) || checkValid(values, false);
                    if (maxVal) {
                        const isDiagonal = Math.abs(dr) === 1 && Math.abs(dc) === 1;
                        foundSequences.push({
                            group: potentialGroup,
                            val: maxVal,
                            center: potentialGroup[potentialGroup.length - 1],
                            isSequential: true,
                            length: len,
                            isParadox,
                            isDiagonal,
                        });
                        if (!allCandidates) {
                            potentialGroup.forEach((pb) => usedBlockIds.add(pb.id));
                            break;
                        }
                    }
                }
            });
        }
    }

    return foundSequences;
}
