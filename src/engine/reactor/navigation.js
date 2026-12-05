// Canonical V1 lane planner; fixtures do not unlock a core or anomaly.
import {getLanePlan,initialNavigation,resolveSignalLanding} from '../navigation';
import {isEntryBlocked} from '../grid';
export const NAV_MODES=Object.freeze([null,'beacon','gatekeeper','parallax']);
export const newNavigation=()=>initialNavigation();
export function validNavigation(board){
    const n=board.navigation;
    if(!NAV_MODES.includes(board.navigationMode)||!n||Object.keys(n).length!==4||
        !['lastPrecision','lastBeacon','captures','lastBreach'].every(k=>Object.hasOwn(n,k)))return false;
    return Number.isSafeInteger(n.lastPrecision)&& (n.lastPrecision===-3||n.lastPrecision>=0&&n.lastPrecision<board.launchCount)&&n.lastBreach===-1&&Number.isSafeInteger(n.lastBeacon)&&n.lastBeacon>=-1&&n.lastBeacon<=Math.floor((board.launchCount-1)/3)&&
        Number.isSafeInteger(n.captures)&&n.captures>=0&&n.captures<=Math.ceil(board.launchCount/3)&&
        (n.captures===0)===(n.lastBeacon===-1)&&(n.captures===0||n.captures<=n.lastBeacon+1)&&
        (['beacon','parallax'].includes(board.navigationMode)||n.captures===0);
}
export function reactorLanePlan(board,seed,phase){
    return getLanePlan({blocks:board.blocks,boardAngle:board.angle,activeRelics:[],
        selectedCore:board.navigationMode==='beacon'?'core_cartographer':'core_standard',
        activeAnomaly:['gatekeeper','parallax'].includes(board.navigationMode)?{id:board.navigationMode}:null,
        gridHazards:board.fields,phase,moveCounter:board.launchCount,runSeed:seed,navigation:board.navigation});
}
export function legalReactorLane(board,seed,phase,lane){
    return Number.isInteger(lane)&&lane>=0&&lane<5&&!isEntryBlocked(board.blocks,board.angle,lane)&&reactorLanePlan(board,seed,phase).gate!==lane;
}
export function primarySignal(board,piece,lane,plan){
    if(!['beacon','parallax'].includes(board.navigationMode))return [];
    const result=resolveSignalLanding({piece,lane,plan,navigation:board.navigation,blocks:board.blocks,
        activeRelics:[],selectedCore:board.navigationMode==='beacon'?'core_cartographer':'core_standard',
        activeAnomaly:board.navigationMode==='parallax'?{id:'parallax'}:null,moveCounter:board.launchCount});
    board.navigation=result.navigation;
    const events=[];
    if(result.captured)events.push({type:'beacon',r:piece.r,c:piece.c,values:{count:board.navigation.captures,cycle:plan.cycle,lane},id:piece.id});
    if(result.frozen)events.push({type:'freeze',r:piece.r,c:piece.c,values:{value:piece.val,source:'parallax'},id:piece.id});
    // Tracker recharge and relic grants require actual admitted loadouts.
    return events;
}
