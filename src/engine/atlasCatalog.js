// Quantum Expedition V1. Pure versioned data; not enabled in the live engine.
export const ATLAS_VERSION = 1;
export const SECTOR_DEPTH = 3;
export const MAX_PHASE = Number.MAX_SAFE_INTEGER - 3;
export const LATERAL_TYPES = Object.freeze(['shelter', 'overload', 'drift']);
export const ROUTE_CATALOG = Object.freeze(Object.fromEntries([
    ['transit', 100, 100, 0, 0],
    ['shelter', 90, 100, -50, 30],
    ['overload', 115, 100, 40, 45],
    ['drift', 100, 80, 45, 45],
    ['quarry', 100, 100, 0, 0],
    ['boss', 100, 100, 0, 0],
].map(([id,targetPercent,movesPercent,goldPercent,goldCap]) => [id, Object.freeze({
    id, targetPercent, movesPercent, goldPercent, goldCap,
    extraWalls: id === 'quarry' ? 2 : 0,
    fixedGold: id === 'quarry' ? 30 : 0,
    artKey: 'atlas_' + id,
    nameKey: 'atlas.route.' + id + '.name',
})])));
export const SECTOR_THEMES = Object.freeze(['fracture','forge','probability','entropy']);
export function assertPhase(p) {
    if (!Number.isSafeInteger(p) || p < 1 || p > MAX_PHASE) throw new RangeError('Invalid atlas phase');
    return p;
}
export function sectorForPhase(p) { return Math.floor((assertPhase(p)-1)/SECTOR_DEPTH)+1; }
export function depthForPhase(p) { return (assertPhase(p)-1)%SECTOR_DEPTH+1; }
export function themeForSector(sector) {
    if (!Number.isSafeInteger(sector) || sector < 1) throw new RangeError('Invalid sector');
    return SECTOR_THEMES[(sector-1)%SECTOR_THEMES.length];
}
export function themeForPhase(p) { return themeForSector(sectorForPhase(p)); }
