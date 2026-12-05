// Read-only observation of the committed board, never a prediction of RNG.
import {legalReactorLane} from './navigation.js';
export function boardPressure(s){
    const {board:b,encounter:e}=s,blocks=b.blocks;
    return {occupied:blocks.length,walls:blocks.filter(x=>x.val<0).length,
        reinforced:blocks.filter(x=>x.val< -1).length,
        highValue:blocks.filter(x=>x.val>=6).length,
        openLanes:[0,1,2,3,4].filter(l=>legalReactorLane(b,s.seed,e.contract.phase,l,s.relics)).length,
        energy:e.energy.current,score:e.score,launches:b.launchCount};
}
// Separate immediate entry pressure from congestion developed after entry.
export function classifyGridLoss(entry,terminal){
    if(!entry||!terminal)return 'unknown';
    if(terminal.launches===0)return 'opening';
    if(entry.occupied>=20||entry.openLanes<=1)return 'crowded-entry';
    return 'developed';
}
