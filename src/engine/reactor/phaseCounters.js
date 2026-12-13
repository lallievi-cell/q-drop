import {isTurnTrial} from './sectorMissions.js';
import {newNavigation} from './navigation.js';
import {rotationInterval} from './temporalRelics.js';
import {permanentFields} from './terrain.js';
import {reactorCoreRules} from './coreLoadout.js';
import {navigationModeFor} from './anomalyLoadout.js';

// Shared phase boundary registry: planner and journal cannot disagree.
// The real opening cascade may increase streak/maxBlock/runMultiplier;
// it never advances a paid-action clock or phase reward counter.
export const PHASE_ZERO_COUNTERS=Object.freeze([
    'surveyGold','diagonalGold','scavengerGold','bulldozerGold','thermalGold','resonanceGold',
    'mirrorClones','phoenixRespawns','stasisLaunches','apocalypseEvents','overdriveTurns',
    'superconductorTurns','twinDropCounter','launchCount','bounceGoldEvents','combustionWalls',
    'productiveRotations','pocketGoldEvents','coreWallGold','intervalIndex'
]);
export function phaseReset(relics,anomalyId,configurationId,contract){
    const interval=rotationInterval(relics,anomalyId,configurationId,0);
    return {...Object.fromEntries(PHASE_ZERO_COUNTERS.map(k=>[k,0])),
        navigation:newNavigation(reactorCoreRules(configurationId).precisionCooldown),navigationMode:navigationModeFor(configurationId,anomalyId),rotationHazard:null,
        superconductorUsed:false,metronomeUsed:false,reserveRecalled:false,nextPromoted:false,driftUsed:false,
        rotationRemaining:isTurnTrial(contract?.type,contract?.phase,contract?.campaignId)?Math.min(2,interval):interval,
        fields:permanentFields(relics.find(r=>r.id==='thermal_core')?.level??0,anomalyId)};
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function validPhaseBoundary(before,after,relics,anomalyId,events=[],configurationId,contract){
    const reset=phaseReset(relics,anomalyId,configurationId,contract);
    if(!Object.entries(reset).every(([key,value])=>same(after[key],value)))return false;
    const kept=['angle','nextPiece','reservedPiece','reservePromoted','nextRotationDelta','supernovaPhase'];
    if(!kept.every(key=>same(before[key],after[key]))||after.crusherWalls!==(relics.some(r=>r.id==='sbriciolatore')?before.crusherWalls:0))return false;
    const singularities=events.filter(e=>e.type==='singularity').length;
    return after.runMultiplier===Math.min(6,before.runMultiplier+singularities)&&after.maxBlock>=before.maxBlock;
}
