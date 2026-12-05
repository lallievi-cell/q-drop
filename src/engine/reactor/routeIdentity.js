// M4 route candidates. The comparison pilot keeps its original three P2
// routes; curated exploration adds Drift until the seeded graph is ready.
import {baseGold,pct} from './rules.js';
export const ordinaryPilotRoutes=research=>research?['transit','shelter','overload','drift']:['transit','shelter','overload'];
export function ordinaryRouteMission(type,phase){
    if(type==='overload')return {id:type,target:1,gold:15,it:'Fusione da almeno 4',en:'Fusion of at least 4'};
    if(type==='drift')return {id:type,target:2,gold:Math.min(35,pct(baseGold(phase),35)),it:'Rotazioni produttive',en:'Productive rotations'};
    return null;
}
export function ordinaryRouteProgress(s){
    const m=ordinaryRouteMission(s.encounter.contract.type,s.encounter.contract.phase);
    return m?{...m,progress:m.id==='overload'?Number(s.encounter.mission):s.board.productiveRotations,complete:s.encounter.mission,locked:Boolean(s.encounter.portal)}:null;
}
export function routeMissionEvidence(s,command,events,board){
    if(s.encounter.portal||command.kind!=='launch')return false;
    if(s.encounter.contract.type==='overload')return events.some(e=>e.type==='fusion'&&e.size>=4);
    if(s.encounter.contract.type==='drift')return board.productiveRotations>=2;
    return false;
}
