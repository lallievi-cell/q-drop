import { GRID_SIZE } from '../utils/constants';
import { buildGrid, getDropVector, traceDrop, absorbingHoles } from './grid';
import { hashSeed } from './prng';
import { getPrecisionRules, resolveCoreRules } from './coreRules';
import { explorerPromotion, impactOpportunity } from './coreEffects';

export const INITIAL_NAVIGATION = { lastPrecision: -3, lastBeacon: -1, captures: 0, lastBreach: -1 };

export function initialNavigation(cooldown=3) { return {...INITIAL_NAVIGATION,lastPrecision:-cooldown}; }

export function restoreNavigation(saved,cooldown=3) {
    return Object.fromEntries(Object.entries(initialNavigation(cooldown)).map(([key, initial]) => [
        key, Number.isSafeInteger(saved?.[key]) && saved[key] >= initial ? saved[key] : initial,
    ]));
}

function levelOf(relics, id) {
    const relic = relics.find(item => item.id === id);
    return relic ? relic.level || 1 : 0;
}

export function precisionRules(core,relics,configurationId) {
    const chuck = levelOf(relics,'precision_chuck');
    if(!configurationId) return {limit:core==='core_caliber'?3+chuck:chuck?1+chuck:0,cooldown:3};
    return getPrecisionRules(resolveCoreRules(core,configurationId),chuck);
}
export function precisionLimit(core,relics,configurationId) { return precisionRules(core,relics,configurationId).limit; }

// Lane numbers follow the player's launch rail at every board angle.
export function getLanePlan({ blocks, boardAngle, activeRelics, selectedCore, activeAnomaly, gridHazards = [],
    phase = 1, moveCounter = 0, runSeed = 'QDROP', navigation = INITIAL_NAVIGATION }) {
    const cycle = Math.floor(moveCounter / 3);
    const plan = { gate: null, beacon: null, cycle, remaining: 3 - moveCounter % 3, claimed: navigation.lastBeacon === cycle };
    const usesBeacon = selectedCore === 'core_cartographer' || activeAnomaly?.id === 'parallax'
        || activeRelics.some(r => ['survey_tracker', 'survey_coil', 'parallax_recall'].includes(r.id));
    if (!usesBeacon && activeAnomaly?.id !== 'gatekeeper') return plan;
    const grid = buildGrid(blocks);
    const holes = absorbingHoles(gridHazards, activeRelics, 1);
    const landings = Array.from({ length: GRID_SIZE }, (_, lane) => traceDrop(grid, getDropVector(boardAngle, lane), holes));
    const offset = (hashSeed(runSeed) % GRID_SIZE + phase) % GRID_SIZE;
    function nextLane(start, accepts) {
        for (let i = 0; i < GRID_SIZE; i++) {
            const lane = (start + i) % GRID_SIZE;
            if (accepts(lane)) return lane;
        }
        return null;
    }
    if (activeAnomaly?.id === 'gatekeeper' && landings.filter(Boolean).length > 1) {
        const safe = landings.filter(landing => landing && !landing.absorbed).length;
        plan.gate = nextLane(offset + 2 * Math.floor(moveCounter / 2),
            lane => landings[lane] && (safe !== 1 || landings[lane].absorbed));
    }
    if (usesBeacon) {
        plan.beacon = nextLane(offset + 2 * cycle, lane => lane !== plan.gate && landings[lane] && !landings[lane].absorbed);
    }
    return plan;
}

export function surveyValue(value, relics) {
    const coil = levelOf(relics, 'survey_coil');
    return value > 0 && coil && value <= coil + 1 ? value + 1 : value;
}

// Resolve one primary launch before normal fusions. A twin, tool or cascade never claims a second signal.
export function resolveSignalLanding({ piece, lane, plan, navigation, blocks, stop, activeRelics, selectedCore, activeAnomaly, moveCounter, coreRules, corePhaseState }) {
    const result = { navigation, gold: 0, refill: false, recall: null, wallHit: false, captured: false, promoted: false, frozen: false };
    if (!piece || piece.val <= 0 || piece.isDestroyed) return result;
    const validWall = Boolean(stop && stop.val < 0 && !stop.isDestroyed);
    const breachReady = validWall && navigation.lastBreach !== plan.cycle && Boolean(levelOf(activeRelics,'breach_bit'));
    if(coreRules?.impact && corePhaseState) {
        const impact=impactOpportunity(corePhaseState,coreRules,{cycle:plan.cycle,primary:true,validWall,breachReady});
        if(impact.hit) {
            result.wallHit=true;
            result.navigation={...navigation,lastBreach:plan.cycle};
            result.impactState=impact.state;
        }
    } else if (breachReady) {
        result.wallHit = true;
        result.navigation = { ...navigation, lastBreach: plan.cycle };
    }
    if (plan.beacon === null || plan.claimed) return result;
    if (lane === plan.beacon) {
        const captures = navigation.captures + 1;
        result.captured = true;
        result.navigation = { ...result.navigation, captures, lastBeacon: plan.cycle };
        const charged = surveyValue(piece.val, activeRelics);
        const promoted=coreRules?explorerPromotion(coreRules,charged,moveCounter,charged!==piece.val):charged;
        result.configurationPromoted=promoted!==charged;
        result.promoted = promoted !== piece.val;
        piece.val = promoted;
        const tracker = levelOf(activeRelics, 'survey_tracker');
        result.gold = tracker ? 1 + tracker * 2 : 0;
        result.refill = (coreRules?coreRules.beaconMode==='laser':selectedCore === 'core_cartographer') && captures % 2 === 0;
        if (levelOf(activeRelics, 'parallax_recall')) {
            result.recall = piece.val;
            for (const neighbor of blocks) {
                if (!neighbor.isDestroyed && Math.abs(neighbor.r - piece.r) + Math.abs(neighbor.c - piece.c) === 1) neighbor.isFrozen = false;
            }
        }
    } else if (activeAnomaly?.id === 'parallax' && plan.remaining === 1) {
        const frost = blocks.filter(b => b.isFrozen && !b.isDestroyed && Number.isInteger(b.parallaxFrost)).sort((a,b) => a.parallaxFrost - b.parallaxFrost);
        if (frost.length >= 2) frost[0].isFrozen = false;
        piece.isFrozen = true;
        piece.parallaxFrost = moveCounter;
        result.frozen = true;
    }
    return result;
}

export function encounterAlternative(catalog, phase, selected) {
    const featured = phase % 6 === 0 ? 'parallax' : 'gatekeeper';
    return catalog.find(item => item.id === (selected?.id === featured ? 'kinetic' : featured));
}
