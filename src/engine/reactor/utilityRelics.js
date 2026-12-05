import {drawNextPiece} from '../turnRules';
import {RARE_IDS} from './rareRelics.js';
// V2 uses one draw per generated queue item. Exact unconditional rare
// probabilities; conditional ordinary distribution preserves V1's curve.
// Without Infuser, call the original draw unchanged.
export function reactorNextPiece(currentMax,relics,rng){
    const level=relics.find(r=>r.id==='quantum_infuser')?.level??0;
    if(!level)return drawNextPiece(currentMax,[],rng);
    const r=rng(),five=level===1?.08:.06,rare=level===1?.08:level===2?.10:.12;
    if(r<five)return 5;
    if(level>=2&&r<.10)return 6;
    if(level===3&&r<.12)return 7;
    return drawNextPiece(currentMax,[],()=>(r-rare)/(1-rare));
}
export function normalSlotLimit(relics,base=4){
    const lv=relics.find(r=>r.id==='modular_interface')?.level??0;
    return Math.min(10,base+[0,2,3,4][lv]);
}
// Fixture-only builds may exceed ordinary capacity to exercise interactions;
// normal purchases cannot increase an over-cap build. Rare rewards are
// outside the normal capacity.
export function normalRelicCount(relics){
    return relics.filter(r=>!RARE_IDS.includes(r.id)).length;
}
export function canFitNormalPurchase(relics,id){
    if(relics.some(r=>r.id===id))return true;
    const prospective=[...relics,{id,level:1}];
    return normalRelicCount(prospective)<=normalSlotLimit(prospective);
}
