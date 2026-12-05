// Shared legacy launch calculation, with an authoritative pre-action board.
// Twin is one paid action, one queue draw, two independent legal trajectories.
import {getLaunchPiece} from '../relics';
import {precisionRules} from '../navigation';
import {buildGrid,getDropVector,traceDrop,absorbingHoles} from '../grid';
import {legalReactorLane} from './navigation.js';
export function launchPreview(s,joker=false){
    return getLaunchPiece(s.relics,s.board.twinDropCounter,s.board.nextPiece,joker?'dark_matter':null);
}
export function planSpecialLaunch(s,lane,joker=false){
    const b=s.board,phase=s.encounter.contract.phase,launch=launchPreview(s,joker);
    const legal=l=>legalReactorLane(b,s.seed,phase,l,s.relics);
    if(!legal(lane))return null;
    const adjacent=launch.ready?[lane+1,lane-1].find(legal):undefined;
    const grid=buildGrid(b.blocks),holes=absorbingHoles(b.fields,s.relics,launch.value);
    const shots=[lane,...(adjacent===undefined?[]:[adjacent])].map(l=>{
        const vector=getDropVector(b.angle,l),path=traceDrop(grid,vector,holes);
        const stop=path&&!path.absorbed?grid[path.r+vector.dr]?.[path.c+vector.dc]:null;
        return {lane:l,path,stopId:stop?.val<0?stop.id:null,from:{r:vector.startR+vector.dr,c:vector.startC+vector.dc}};
    });
    return {...launch,shots};
}
export function precisionCandidate(s,launchId,joker=false){
    const b=s.board,rules=precisionRules('core_standard',s.relics);
    return !joker&&b.reserveRecalled&&rules.limit>0&&b.launchCount-b.navigation.lastPrecision>=rules.cooldown
        ?{id:launchId,limit:rules.limit}:null;
}
