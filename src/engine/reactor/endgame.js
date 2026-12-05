// Bounded post-victory conditions. Each immutable combination has an
// independent archive, not a mutable difficulty flag or shared reward pot.
import {P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,ascentFamily} from './campaignLayout.js';
export const VOID_OATH=Object.freeze({
    id:'void-oath',campaignId:P14_VOID_CAMPAIGN_ID,it:'Voto del Vuoto',en:'Oath of the Void',rank:1,
    detailIt:'Dopo il primo boss non trasferisci più energia tra le fasi. Batterie e reliquie restano attive.',
    detailEn:'After the first boss, no energy carries between encounters. Batteries and relics remain active.',
    shortIt:'Nessun trasferimento dopo P3',shortEn:'No carry after P3',sealIt:'Sigillo del Vuoto',sealEn:'Void seal'
});
export const SCARCITY_OATH=Object.freeze({
    id:'scarcity-oath',campaignId:P14_SCARCITY_CAMPAIGN_ID,it:'Voto della Scarsità',en:'Oath of Scarcity',rank:1,
    detailIt:'Dalla fase 4, oro base di estrazione al 75% (arrotondato per difetto). Premi extra invariati.',
    detailEn:'From phase 4, base extraction gold at 75% (rounded down). Extra rewards unchanged.',
    shortIt:'Oro base −25% da P4',shortEn:'Base gold −25% from P4',sealIt:'Sigillo della Scarsità',sealEn:'Scarcity seal'
});
export const DUAL_OATH=Object.freeze({
    id:'dual-oath',campaignId:P14_DUAL_CAMPAIGN_ID,it:'Doppio Voto',en:'Dual Oath',rank:2,
    detailIt:'Vuoto e Scarsità attivi insieme.',detailEn:'Void and Scarcity active together.',
    shortIt:'Nessun trasferimento · oro base −25%',shortEn:'No carry · base gold −25%',sealIt:'Sigillo del Doppio Voto',sealEn:'Dual oath seal'
});
export const OATH_TRIALS=Object.freeze([VOID_OATH,SCARCITY_OATH,DUAL_OATH]);
export const ASCENT_OATH_TRIALS=Object.freeze(OATH_TRIALS.map((o,i)=>Object.freeze({...o,campaignId:[P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID][i]})));
export const oathBase=id=>ascentFamily(id)?P14_ASCENT_CAMPAIGN_ID:P14_FINALE_CAMPAIGN_ID;
export const oathTrialsFor=id=>ascentFamily(id)?ASCENT_OATH_TRIALS:OATH_TRIALS;
export const oathFor=id=>oathTrialsFor(id).find(o=>o.campaignId===id)??null;
export const oathConditions=id=>{const oath=oathFor(id)?.id;return oath==='dual-oath'?['void','scarcity']:oath==='void-oath'?['void']:oath==='scarcity-oath'?['scarcity']:[];};
export const oathCampaignFor=(voidOn,scarcityOn,base=P14_FINALE_CAMPAIGN_ID)=>{
    const trials=oathTrialsFor(base);
    return voidOn&&scarcityOn?trials[2].campaignId:voidOn?trials[0].campaignId:scarcityOn?trials[1].campaignId:oathBase(base);
};
export const voidCarryBlocked=(campaignId,phase)=>oathConditions(campaignId).includes('void')&&phase>=3;
export const scarcityGoldPercent=(campaignId,phase)=>oathConditions(campaignId).includes('scarcity')&&phase>=4?75:100;
export function projectEndgame(progress,campaignId=P14_FINALE_CAMPAIGN_ID){
    const base=oathBase(campaignId),oaths=oathTrialsFor(campaignId);
    const available=progress?.ok===true,receipts=available?progress.receipts:[];
    const unlocked=receipts.some(r=>r.version===2&&r.campaignId===base&&r.outcome==='victory'&&r.cleared===14);
    const records=Object.fromEntries(oaths.map(o=>{
        const trials=receipts.filter(r=>r.version===2&&r.campaignId===o.campaignId);
        const wins=trials.filter(r=>r.outcome==='victory');
        return [o.id,{attempts:trials.length,victories:wins.length,bestPhase:Math.max(0,...trials.map(r=>r.cleared)),bestScore:Math.max(0,...trials.map(r=>r.score)),clearedConfigurations:[...new Set(wins.map(r=>r.configurationId))].sort(),seal:unlocked&&wins.length>0}];
    }));
    return {available,unlocked,...records[VOID_OATH.id],records,highestRank:unlocked?Math.max(0,...oaths.filter(o=>records[o.id].seal).map(o=>o.rank)):0};
}
