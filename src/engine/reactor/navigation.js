// Canonical V1 lane planner; fixtures do not unlock a core or anomaly.
import {getLanePlan,initialNavigation,resolveSignalLanding,surveyValue} from '../navigation';
import {isEntryBlocked} from '../grid';
import {explorerPromotion} from '../coreEffects';
import {reactorCoreRules} from './coreLoadout.js';
export const NAV_MODES=Object.freeze([null,'beacon','gatekeeper','gatekeeper_beacon','parallax']);
export const newNavigation=(cooldown=3)=>initialNavigation(cooldown);
export function validNavigation(board){
    const n=board.navigation;
    if(!NAV_MODES.includes(board.navigationMode)||!n||Object.keys(n).length!==4||
        !['lastPrecision','lastBeacon','captures','lastBreach'].every(k=>Object.hasOwn(n,k)))return false;
    return Number.isSafeInteger(n.lastPrecision)&& ([-2,-3,-4].includes(n.lastPrecision)||n.lastPrecision>=0&&n.lastPrecision<board.launchCount)&&Number.isSafeInteger(n.lastBreach)&&n.lastBreach>=-1&&n.lastBreach<=Math.floor((board.launchCount-1)/3)&&Number.isSafeInteger(n.lastBeacon)&&n.lastBeacon>=-1&&n.lastBeacon<=Math.floor((board.launchCount-1)/3)&&
        Number.isSafeInteger(n.captures)&&n.captures>=0&&n.captures<=Math.ceil(board.launchCount/3)&&
        (n.captures===0)===(n.lastBeacon===-1)&&(n.captures===0||n.captures<=n.lastBeacon+1)&&
        Number.isSafeInteger(board.surveyGold)&&board.surveyGold>=0&&board.surveyGold<=28;
}
export function reactorLanePlan(board,seed,phase,relics=[]){
    return getLanePlan({blocks:board.blocks,boardAngle:board.angle,activeRelics:relics,
        selectedCore:['beacon','gatekeeper_beacon'].includes(board.navigationMode)?'core_cartographer':'core_standard',
        activeAnomaly:board.navigationMode==='gatekeeper_beacon'?{id:'gatekeeper'}:['gatekeeper','parallax'].includes(board.navigationMode)?{id:board.navigationMode}:null,
        gridHazards:board.fields,phase,moveCounter:board.launchCount,runSeed:seed,navigation:board.navigation});
}
export function legalReactorLane(board,seed,phase,lane,relics=[]){
    return Number.isInteger(lane)&&lane>=0&&lane<5&&!isEntryBlocked(board.blocks,board.angle,lane)&&reactorLanePlan(board,seed,phase,relics).gate!==lane;
}
export const trackerCap=relics=>[0,12,20,28][relics.find(r=>r.id==='survey_tracker')?.level??0];
export function primarySignal(board,piece,lane,plan,relics=[],stop=null,configurationId,allowReserve=true){
    const coreRules=reactorCoreRules(configurationId),originalValue=piece.val;
    const frozenBefore=new Set(board.blocks.filter(b=>b.isFrozen).map(b=>b.id));
    const result=resolveSignalLanding({piece,lane,plan,navigation:board.navigation,blocks:board.blocks,stop,
        activeRelics:relics,selectedCore:board.navigationMode==='beacon'?'core_cartographer':'core_standard',
        activeAnomaly:board.navigationMode==='parallax'?{id:'parallax'}:null,moveCounter:board.launchCount,coreRules,corePhaseState:coreRules.impact?{lastImpactCycle:board.navigation.lastBreach}:undefined});
    board.navigation=result.navigation;
    const events=[];
    const gold=Math.min(result.gold,Math.max(0,trackerCap(relics)-board.surveyGold));
    board.surveyGold+=gold;
    if(result.recall!==null&&allowReserve){board.reservedPiece=result.recall;board.reservePromoted=false;}
    if(result.captured){
        const sources=[gold&&'survey_tracker',surveyValue(originalValue,relics)!==originalValue&&'survey_coil',result.recall!==null&&'parallax_recall'].filter(Boolean);
        events.push({type:'beacon',r:piece.r,c:piece.c,values:{count:board.navigation.captures,cycle:plan.cycle,lane,relics:sources,gold,...(result.configurationPromoted?{core:coreRules.configurationId,promoted:true}: {})},id:piece.id});
        for(const b of board.blocks)if(frozenBefore.has(b.id)&&!b.isFrozen)events.push({type:'thaw',r:b.r,c:b.c,values:{relic:'parallax_recall'},id:b.id});
    }
    if(result.frozen){
        for(const b of board.blocks)if(frozenBefore.has(b.id)&&!b.isFrozen&&Number.isInteger(b.parallaxFrost))events.push({type:'thaw',r:b.r,c:b.c,values:{source:'parallax'},id:b.id});
        events.push({type:'freeze',r:piece.r,c:piece.c,values:{value:piece.val,source:'parallax'},id:piece.id});
    }
    for(const b of board.blocks)if(!b.isFrozen)delete b.parallaxFrost;
    return {events,gold,wallHit:result.wallHit,captured:result.captured,trackerTriggered:result.refill};
}
export function predictedSignalValue(s,shot,value,index){
    const plan=reactorLanePlan(s.board,s.seed,s.encounter.contract.phase,s.relics);
    if(index!==0||shot.path.absorbed||plan.claimed||plan.beacon!==shot.lane||
        s.board.fields.some(f=>f.type==='nebula'&&f.r===shot.path.r&&f.c===shot.path.c))return value;
    const charged=surveyValue(value,s.relics);
    return explorerPromotion(reactorCoreRules(s.configurationId),charged,s.board.launchCount,charged!==value);
}
