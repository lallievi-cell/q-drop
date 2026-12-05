// M4 ordinary route candidates; atlas.js selects a deterministic subset
// for curated play while open fixtures retain the entire catalog.
import {pct} from './rules.js';
import {campaignPhase} from './campaignLayout.js';
import {sectorMission} from './sectorMissions.js';
export const ordinaryPilotRoutes=research=>research?['transit','shelter','overload','drift']:['transit','shelter','overload'];
export function ordinaryRouteMission(type,phase,campaignId){
    if(type==='overload')return {id:type,target:1,gold:15,it:'Fusione da almeno 4',en:'Fusion of at least 4'};
    if(type==='quarry')return {id:type,target:2,gold:30,it:'Muri marcati distrutti',en:'Marked walls destroyed'};
    if(type==='drift')return {id:type,target:2,gold:Math.min(35,pct(campaignPhase(phase,campaignId).baseGold,35)),it:'Rotazioni produttive',en:'Productive rotations'};
    return sectorMission(type,phase,campaignId);
}
export function ordinaryRouteProgress(s){
    const m=ordinaryRouteMission(s.encounter.contract.type,s.encounter.contract.phase,s.encounter.contract.campaignId);
    return m?{...m,progress:m.id==='overload'?Number(s.encounter.mission):m.id==='quarry'?s.encounter.markedWalls:m.id==='drift'?s.board.productiveRotations:s.encounter.bossProgress.length,complete:s.encounter.mission,locked:Boolean(s.encounter.portal)}:null;
}
export function routeMissionEvidence(s,command,events,board){
    if(s.encounter.portal||command.kind!=='launch')return false;
    if(s.encounter.contract.type==='overload')return events.some(e=>e.type==='fusion'&&e.size>=4);
    if(s.encounter.contract.type==='drift')return board.productiveRotations>=2;
    return false;
}
