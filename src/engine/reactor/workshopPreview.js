// Read-only inspection of a canonical market offer. Market replay remains
// the only authority for a purchase; this never stages a journal action.
import {researchCanFit,researchNormalCount,researchNormalLimit} from './marketResearch.js';
import {canFitNormalPurchase,normalRelicCount,normalSlotLimit} from './utilityRelics.js';
export function workshopCapacity(relics,curated,campaignId,phase=1){
    return {used:curated?researchNormalCount(relics):normalRelicCount(relics),limit:curated?researchNormalLimit(relics,campaignId,phase):normalSlotLimit(relics)};
}
export function inspectWorkshopOffer(offer,relics,wallet,curated,campaignId,phase=1){
    if(!offer)return null;
    const old=relics.find(r=>r.id===offer.id),oldLevel=old?.level??0;
    const nextLevel=curated&&offer.id==='giroscopio'&&oldLevel===1?3:oldLevel+1;
    const fit=curated?researchCanFit(relics,offer.id,campaignId,phase):canFitNormalPurchase(relics,offer.id);
    const reason=offer.available?null:offer.level!==nextLevel?'level':wallet<offer.price?'gold':!fit?'capacity':'unavailable';
    const prospective=old?relics.map(r=>r.id===offer.id?{...r,level:offer.level}:r):[...relics,{id:offer.id,level:offer.level}];
    return {oldLevel,newLevel:offer.level,before:workshopCapacity(relics,curated,campaignId,phase),after:workshopCapacity(prospective,curated,campaignId,phase),walletAfter:offer.available?wallet-offer.price:null,reason};
}
