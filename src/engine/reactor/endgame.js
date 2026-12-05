// First bounded post-victory oath. Archive-derived rights and records;
// no separate unlock key, reward multiplier, fake receipt or mutable flag.
import {P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID} from './campaignLayout.js';
export const VOID_OATH=Object.freeze({
    id:'void-oath',campaignId:P14_VOID_CAMPAIGN_ID,it:'Voto del Vuoto',en:'Oath of the Void',
    detailIt:'Dopo il primo boss non trasferisci più energia tra le fasi. Batterie e reliquie restano attive.',
    detailEn:'After the first boss, no energy carries between encounters. Batteries and relics remain active.'
});
export const oathFor=id=>id===P14_VOID_CAMPAIGN_ID?VOID_OATH:null;
export const voidCarryBlocked=(campaignId,phase)=>Boolean(oathFor(campaignId)&&phase>=3);
export function projectEndgame(progress){
    const available=progress?.ok===true,receipts=available?progress.receipts:[];
    const unlocked=receipts.some(r=>r.version===2&&r.campaignId===P14_FINALE_CAMPAIGN_ID&&r.outcome==='victory'&&r.cleared===14);
    const trials=receipts.filter(r=>r.version===2&&r.campaignId===P14_VOID_CAMPAIGN_ID);
    const wins=trials.filter(r=>r.outcome==='victory');
    return {available,unlocked,attempts:trials.length,victories:wins.length,bestPhase:Math.max(0,...trials.map(r=>r.cleared)),bestScore:Math.max(0,...trials.map(r=>r.score)),clearedConfigurations:[...new Set(wins.map(r=>r.configurationId))].sort(),seal:unlocked&&wins.length>0};
}
