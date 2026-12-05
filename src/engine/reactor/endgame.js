// Bounded post-victory conditions. Each immutable combination has an
// independent archive, not a mutable difficulty flag or shared reward pot.
import {CORE_CONFIGURATIONS} from '../coreConfigurations';
import {P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID,ascentFamily} from './campaignLayout.js';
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
export const COMPRESSION_OATH=Object.freeze({
    id:'compression-oath',campaignId:P14_ASCENT_COMPRESSION_CAMPAIGN_ID,it:'Voto della Compressione',en:'Oath of Compression',rank:1,
    detailIt:'Quattro slot base per tutta la spedizione. Interfaccia Modulare e slot rari invariati. Sfida indipendente.',
    detailEn:'Four base slots throughout the expedition. Modular Interface and rare slots unchanged. Standalone trial.',
    shortIt:'4 slot base · nessuna espansione',shortEn:'4 base slots · no expansion',sealIt:'Sigillo della Compressione',sealEn:'Compression seal'
});
export const ASCENT_OATH_TRIALS=Object.freeze([...OATH_TRIALS.map((o,i)=>Object.freeze({...o,campaignId:[P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID][i]})),COMPRESSION_OATH]);
export const oathBase=id=>ascentFamily(id)?P14_ASCENT_CAMPAIGN_ID:P14_FINALE_CAMPAIGN_ID;
export const oathTrialsFor=id=>ascentFamily(id)?ASCENT_OATH_TRIALS:OATH_TRIALS;
export const oathFor=id=>oathTrialsFor(id).find(o=>o.campaignId===id)??null;
export const oathConditions=id=>{const oath=oathFor(id)?.id;return oath==='dual-oath'?['void','scarcity']:oath==='void-oath'?['void']:oath==='scarcity-oath'?['scarcity']:oath==='compression-oath'?['compression']:[];};
export const oathCampaignFor=(voidOn,scarcityOn,base=P14_FINALE_CAMPAIGN_ID)=>{
    const trials=oathTrialsFor(base);
    return voidOn&&scarcityOn?trials[2].campaignId:voidOn?trials[0].campaignId:scarcityOn?trials[1].campaignId:oathBase(base);
};
// Compression is a separate trial, never silently combined with existing vows.
export function toggleOathCampaign(campaignId,condition){
    const conditions=oathConditions(campaignId),base=oathBase(campaignId);
    if(condition==='compression')return ascentFamily(base)?(conditions.includes('compression')?base:COMPRESSION_OATH.campaignId):base;
    if(!['void','scarcity'].includes(condition))return campaignId;
    return oathCampaignFor(conditions.includes('void')!==(condition==='void'),conditions.includes('scarcity')!==(condition==='scarcity'),base);
}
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

// A completion atlas is a projection of the validated archive only. No
// separate unlock journal, extra fragments, or inference from a harder oath.
export function projectConquests(progress,campaignId=P14_FINALE_CAMPAIGN_ID){
    const base=oathBase(campaignId),oaths=oathTrialsFor(base),endgame=projectEndgame(progress,base);
    const columns=[{id:'standard',campaignId:base},...oaths.map(o=>({id:o.id,campaignId:o.campaignId}))];
    const receipts=progress?.ok===true?progress.receipts:[],wins=receipts.filter(r=>r.version===2&&r.outcome==='victory'&&r.cleared===14);
    const rows=CORE_CONFIGURATIONS.map(c=>{
        const marks=columns.map(col=>({id:col.id,earned:(col.id==='standard'||endgame.unlocked)&&wins.some(r=>r.campaignId===col.campaignId&&r.configurationId===c.id)}));
        return {configurationId:c.id,coreId:c.coreId,artKey:c.artKey,marks,complete:marks.every(m=>m.earned)};
    });
    const families=CORE_CONFIGURATIONS.filter(c=>c.original).map(c=>{
        const members=rows.filter(r=>r.coreId===c.coreId);
        return {coreId:c.coreId,earned:members.reduce((n,r)=>n+r.marks.filter(m=>m.earned).length,0),total:members.length*columns.length,complete:members.every(r=>r.complete)};
    });
    return {available:endgame.available,unlocked:endgame.unlocked,columns,rows,families,earned:families.reduce((n,f)=>n+f.earned,0),total:rows.length*columns.length,completeConfigurations:rows.filter(r=>r.complete).length,completeFamilies:families.filter(f=>f.complete).length};
}

// Recap preview compares the archive without this receipt to the archive
// including it. Once claimed, it remains a durable historical delta on reload.
export function projectConquestRecap(progress,receipt,state){
    if(progress?.ok!==true||receipt?.version!==2||receipt.outcome!=='victory'||receipt.cleared!==14||!['pending','claimed'].includes(state))return null;
    const campaignId=receipt.campaignId,base=oathBase(campaignId);
    if(campaignId!==base&&!oathTrialsFor(base).some(o=>o.campaignId===campaignId))return null;
    const prior=progress.receipts.filter(r=>r.runId!==receipt.runId);
    if(state==='claimed'&&!progress.receipts.some(r=>r.runId===receipt.runId&&r.campaignId===campaignId&&r.configurationId===receipt.configurationId&&r.outcome==='victory'&&r.cleared===14))return null;
    const before=projectConquests({ok:true,receipts:prior},base),after=projectConquests({ok:true,receipts:[...prior,receipt]},base);
    const row=after.rows.find(r=>r.configurationId===receipt.configurationId),previous=before.rows.find(r=>r.configurationId===receipt.configurationId);
    if(!row||!previous||!after.unlocked)return null;
    const markId=after.columns.find(c=>c.campaignId===campaignId)?.id;
    const mark=row.marks.find(m=>m.id===markId);
    if(!mark?.earned)return null;
    const next=row.marks.find(m=>!m.earned);
    return {base,markId,claimed:state==='claimed',newMark:!previous.marks.find(m=>m.id===markId).earned,
        firstUnlock:!before.unlocked&&after.unlocked,earned:after.earned,total:after.total,
        configurationEarned:row.marks.filter(m=>m.earned).length,configurationTotal:row.marks.length,
        configurationComplete:row.complete,nextMark:next?.id??null};
}
