// Shared legacy launch calculation, with an authoritative pre-action board.
// Twin is one paid action, one queue draw, two independent legal trajectories.
import {getLaunchPiece} from '../relics';
import {getPrecisionRules} from '../coreRules';
import {reactorCoreRules} from './coreLoadout.js';
import {buildGrid,getDropVector,traceDrop,absorbingHoles} from '../grid';
import {legalReactorLane} from './navigation.js';
export function launchPreview(s,joker=false){
    return getLaunchPiece(s.relics,s.board.twinDropCounter,s.board.nextPiece,joker?'dark_matter':null);
}
export function planSpecialLaunch(s,lane,joker=false){
    const b=s.board,phase=s.encounter.contract.phase,launch=launchPreview(s,joker);
    const legal=l=>legalReactorLane(b,s.seed,phase,l,s.relics);
    if(!legal(lane))return null;
    const grid=buildGrid(b.blocks),holes=absorbingHoles(b.fields,s.relics,launch.value);
    const repulsors=b.fields.filter(field=>field.type==='repulsor');
    const trace=l=>{
        const vector=getDropVector(b.angle,l),path=traceDrop(grid,vector,holes,repulsors);
        if(!path)return null;
        const stop=!path.absorbed&&grid[path.r+vector.dr]?.[path.c+vector.dc];
        return {lane:l,path,stopId:stop?.val<0?stop.id:null,from:{r:vector.startR+vector.dr,c:vector.startC+vector.dc}};
    };
    const primary=trace(lane);
    if(!primary)return null;
    const shots=[primary];
    if(launch.ready){
        // A deflection can carry the first cube into the twin's lane.
        if(!primary.path.absorbed)grid[primary.path.r][primary.path.c]={val:launch.value};
        for(const candidate of [lane+1,lane-1]){
            if(!legal(candidate))continue;
            const twin=trace(candidate);
            if(twin){shots.push(twin);break;}
        }
    }
    return {...launch,shots};
}
export function reactorPrecisionRules(s){
    return getPrecisionRules(reactorCoreRules(s.configurationId),s.relics.find(r=>r.id==='precision_chuck')?.level??0);
}
export function precisionCandidate(s,launchId,joker=false){
    const b=s.board,rules=reactorPrecisionRules(s);
    return !joker&&b.reserveRecalled&&rules.limit>0&&b.launchCount-b.navigation.lastPrecision>=rules.cooldown
        ?{id:launchId,limit:rules.limit}:null;
}
