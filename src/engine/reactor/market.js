// Deterministic curated and restricted shops, independent from board RNG. A purchase never
// mutates an already finalized extraction receipt. Spending is recorded in
// a run ledger and deducted from the wallet at the next encounter entry.
import {createSeededRng,shuffleArray} from '../prng';
import {count,pct,requireThat} from './rules.js';
import {admittedRelicIds} from './coverage.js';
import {canFitNormalPurchase} from './utilityRelics.js';
import {RARE_IDS} from './rareRelics.js';
import {reactorEconomy} from './coreLoadout.js';
import {atlasLimit,atlasCampaignId} from './atlas.js';
import {campaignForId,campaignPhase,REFERENCE_CAMPAIGN_ID,campaignRoute,complementaryMarketCampaign} from './campaignLayout.js';
import {MARKET_NORMAL_IDS,MARKET_RARE_IDS,researchOffer,researchBasePrice,researchCanFit,researchNormalCount,researchNormalLimit,validResearchSnapshot,researchRareDraft,buildPartners} from './marketResearch.js';
export const SHOP_CATALOG=Object.freeze({
    multiplier:Object.freeze({cost:40,max:3}),
    recycler:Object.freeze({cost:50,max:3}),
    gravity_bounce:Object.freeze({cost:60,max:3}),
    combustion_engine:Object.freeze({cost:65,max:3}),
});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const PILOT_RARES=Object.freeze(['temporal_echo','entropic_shield']);
const rareOffer=(seed,relics)=>shuffleArray(PILOT_RARES.filter(id=>!relics.some(r=>r.id===id)),createSeededRng(JSON.stringify(['reactor-boss-draft-v1',seed,3])));
// Keep the legacy fixture catalog unchanged; curated runs enforce all
// eleven single-rank rares, including the two origin-bound rewards.
export function validPilotRelics(relics){
    const allowed=admittedRelicIds;
    return Array.isArray(relics)&&relics.length<=allowed.length&&new Set(relics.map(r=>r?.id)).size===relics.length&&
        relics.every(r=>r&&Object.keys(r).length===2&&allowed.includes(r.id)&&count(r.level)&&r.level>=1&&r.level<=3&&
            (!RARE_IDS.includes(r.id)||r.level===1)&&(r.id!=='giroscopio'||r.level!==2));
}
export function shopPrice(id,level,configurationId){
    requireThat(Object.hasOwn(SHOP_CATALOG,id)&&[1,2,3].includes(level),'Unavailable shop relic');
    const gross=pct(SHOP_CATALOG[id].cost,[0,100,150,220][level],true),economy=reactorEconomy(configurationId);
    return pct(gross,level===1?economy.newPercent:economy.upgradePercent,true);
}
// Restricted catalog resale: at most half the last actual payment and
// never more than half the undiscounted base value. Free fixtures pay zero.
export function resalePrice(id,paid){
    requireThat(Object.hasOwn(SHOP_CATALOG,id)&&count(paid),'Invalid resale provenance');
    return Math.min(Math.floor(SHOP_CATALOG[id].cost/2),Math.floor(paid/2));
}
export function marketOffer(seed,phase,rerolls){
    requireThat([1,2].includes(phase)&&count(rerolls)&&rerolls<=2,'Invalid shop offer');
    const rng=createSeededRng(JSON.stringify(['reactor-market-v1',seed,phase,rerolls]));
    return shuffleArray(Object.keys(SHOP_CATALOG),rng).slice(0,3);
}
// Recompute all purchases from the starting build and frozen extracted
// wallets. Never trust a client-supplied price, level, slot or offer.
export function replayMarket(seed,initialRelics,actions,clears,configurationId,research=null,campaignId){
    const layout=campaignForId(campaignId),expanded=layout.length!==12;
    if(campaignId===REFERENCE_CAMPAIGN_ID)campaignId=undefined;
    requireThat(!expanded||research!==null,'Expanded market requires curated research');
    requireThat(research===null||validResearchSnapshot(research,seed,configurationId),'Invalid run research');
    const normal=id=>research?MARKET_NORMAL_IDS.includes(id):Object.hasOwn(SHOP_CATALOG,id);
    const fit=(relics,id,phase)=>research?researchCanFit(relics,id,campaignId,phase):canFitNormalPurchase(relics,id);
    const batches=new Map();
    const batch=(phase,rerolls,relics,wallet)=>{
        const key=phase+':'+rerolls;
        if(!batches.has(key))batches.set(key,researchOffer({seed,configurationId,research,nextPhase:phase+1,rerolls,relics,wallet,campaignId}));
        return batches.get(key);
    };
    requireThat(validPilotRelics(initialRelics)&&Array.isArray(actions)&&actions.length<=(research?8*layout.length:24)&&Array.isArray(clears)&&clears.length<=(research?layout.length:4),'Invalid market history');
    // Explicit expanded histories cannot be replayed as legacy (or mixed modes).
    requireThat(clears.every((e,i)=>e?.contract?.campaignId===campaignId&&(!expanded||e.contract.phase===i+1&&e.status===(i+1===layout.length?'victory':'shop')&&count(e.wallet)&&Boolean(campaignRoute(i+1,e.contract.type,e.contract.anomalyId,campaignId)))),'Campaign market history mismatch');
    requireThat(!research||initialRelics.every(r=>!MARKET_RARE_IDS.includes(r.id)||r.level===1),'Invalid curated rare level');
    let relics=structuredClone(initialRelics),lastPhase=0,rareChoice=null,acquisitions=new Set();
    const rareChoices={};
    const bossOffers=phase=>research?researchRareDraft({seed,phase,anomalyId:clears[phase-1].contract.anomalyId,relics,campaignId}):rareOffer(seed,relics);
    const slots=Math.max(4,clears.length+1),spent=Array(slots).fill(0),sales=Array(slots).fill(0),rerolls=Array(slots).fill(0),bought=new Set(),paid=new Map();
    for(const a of actions){
        requireThat(a&&(research?Number.isInteger(a.phase)&&a.phase>=1&&a.phase<=layout.length:[1,2,3].includes(a.phase))&&a.phase>=lastPhase&&['shop','victory'].includes(clears[a.phase-1]?.status),'Invalid purchase phase');
        lastPhase=a.phase;
        const p=a.phase,wallet=clears[p-1].wallet;
        if(campaignPhase(p,campaignId).boss){
            requireThat(a.kind==='claim-rare'&&Object.keys(a).length===3&&!rareChoices[p]&&bossOffers(p).includes(a.id),'Invalid rare claim');
            rareChoices[p]=a.id;if(p===layout.bossPhases[0])rareChoice=a.id;relics=[...relics,{id:a.id,level:1}];
            continue;
        }
        requireThat(p<layout.length&&clears[p-1].status==='shop','Ordinary market closed');
        if(research)batch(p,rerolls[p],relics,wallet-spent[p]+sales[p]);
        if(a.kind==='reroll'){
            requireThat(Object.keys(a).length===2&&rerolls[p]<2,'Invalid reroll');
            spent[p]+=10*2**rerolls[p];rerolls[p]++;
        }else if(a.kind==='sell'){
            requireThat(Object.keys(a).length===3&&normal(a.id)&&relics.some(r=>r.id===a.id),'Unavailable resale');
            const remaining=relics.filter(r=>r.id!==a.id);
            requireThat(!research||a.id!=='modular_interface'||researchNormalCount(remaining)<=researchNormalLimit(remaining,campaignId,p+1),'Cannot remove occupied capacity');
            sales[p]+=research?Math.min(Math.floor(researchBasePrice(a.id)/2),Math.floor((paid.get(a.id)??0)/2)):resalePrice(a.id,paid.get(a.id)??0);
            paid.delete(a.id);relics=relics.filter(r=>r.id!==a.id);
        }else{
            const offer=research?batch(p,rerolls[p],relics,wallet-spent[p]+sales[p]).find(o=>o.id===a.id):null;
            requireThat(a.kind==='buy'&&Object.keys(a).length===3&&(research?Boolean(offer):marketOffer(seed,p,rerolls[p]).includes(a.id)),'Invalid purchase offer');
            const key=[p,rerolls[p],a.id].join(':');
            requireThat(!bought.has(key),'Offer already purchased');
            const old=relics.find(r=>r.id===a.id),next=research&&a.id==='giroscopio'&&old?.level===1?3:(old?.level??0)+1;
            requireThat(next<=3&&fit(relics,a.id,p+1)&&(!research||offer.level===next),'Relic capacity or stale offer');
            const price=research?offer.price:shopPrice(a.id,next,configurationId);
            spent[p]+=price;paid.set(a.id,price);bought.add(key);if(price>0)acquisitions.add(a.id+':'+next);
            relics=old?relics.map(r=>r.id===a.id?{id:a.id,level:next}:r):[...relics,{id:a.id,level:1}];
        }
        requireThat(spent[p]<=wallet+sales[p],'Insufficient gold');
    }
    return {relics,spent,sales,paid,rerolls,bought,rareChoice,rareChoices,batches,acquisitions:[...acquisitions]};
}
function marketCampaign(s){
    const id=s.encounter.contract.campaignId;
    requireThat(id===atlasCampaignId(s.atlasMode),'Market campaign mismatch');
    return id;
}
export function readMarket(s){
    const campaignId=marketCampaign(s);
    const phase=s.encounter.contract.phase;
    const clears=[...s.history,...(['shop','victory'].includes(s.encounter.status)?[s.encounter]:[])];
    const state=replayMarket(s.seed,s.initialRelics,s.market,clears,s.configurationId,s.research,campaignId);
    requireThat(same(state.relics,s.relics),'Relic ledger mismatch');
    if(s.encounter.status!=='shop'||campaignPhase(phase,campaignId).boss||phase>=atlasLimit(s.atlasMode))return null;
    const rerolls=state.rerolls[phase],wallet=s.encounter.wallet-state.spent[phase]+state.sales[phase];
    if(s.research){
        const batch=state.batches.get(phase+':'+rerolls)??researchOffer({seed:s.seed,configurationId:s.configurationId,research:s.research,nextPhase:phase+1,rerolls,relics:s.relics,wallet,campaignId});
        const offers=batch.filter(o=>!state.bought.has([phase,rerolls,o.id].join(':'))).map(o=>{
            const old=s.relics.find(r=>r.id===o.id)?.level??0,next=o.id==='giroscopio'&&old===1?3:old+1;
            return {...o,...(complementaryMarketCampaign(campaignId)?{partners:o.level===1?buildPartners(o.id,s.relics):[]}:{}),available:next===o.level&&wallet>=o.price&&researchCanFit(s.relics,o.id,campaignId,phase+1)};
        });
        const saleOffers=s.relics.filter(r=>MARKET_NORMAL_IDS.includes(r.id)).map(r=>({id:r.id,level:r.level,paid:state.paid.get(r.id)??0,price:Math.min(Math.floor(researchBasePrice(r.id)/2),Math.floor((state.paid.get(r.id)??0)/2)),available:r.id!=='modular_interface'||researchNormalCount(s.relics.filter(x=>x.id!==r.id))<=researchNormalLimit(s.relics.filter(x=>x.id!==r.id),campaignId,phase+1)}));
        return {wallet,spent:state.spent[phase],sales:state.sales[phase],saleOffers,rerolls,rerollPrice:rerolls<2?10*2**rerolls:null,offers};
    }
    return {wallet,spent:state.spent[phase],sales:state.sales[phase],saleOffers:s.relics.filter(r=>Object.hasOwn(SHOP_CATALOG,r.id)).map(r=>({id:r.id,level:r.level,paid:state.paid.get(r.id)??0,price:resalePrice(r.id,state.paid.get(r.id)??0)})),rerolls,rerollPrice:rerolls<2?10*2**rerolls:null,
        offers:marketOffer(s.seed,phase,rerolls).flatMap(id=>{
            const old=s.relics.find(r=>r.id===id),level=(old?.level??0)+1;
            if(level>3||state.bought.has([phase,rerolls,id].join(':')))return [];
            return [{id,level,price:shopPrice(id,level,s.configurationId),available:wallet>=shopPrice(id,level,s.configurationId)&&
                canFitNormalPurchase(s.relics,id)}];
        })};
}
export function planMarketAction(s,command){
    const campaignId=marketCampaign(s);
    requireThat(s.encounter.status==='shop'&&!campaignPhase(s.encounter.contract.phase,campaignId).boss&&s.encounter.contract.phase<atlasLimit(s.atlasMode),'Shop closed');
    const phase=s.encounter.contract.phase;
    requireThat(['buy','sell','reroll'].includes(command.kind),'Invalid market action');
    const action=command.kind==='reroll'?{kind:'reroll',phase}:{kind:command.kind,phase,id:command.id};
    const market=[...s.market,action],state=replayMarket(s.seed,s.initialRelics,market,[...s.history,s.encounter],s.configurationId,s.research,campaignId);
    return {market,relics:state.relics};
}

export function readRareDraft(s){
    const campaignId=marketCampaign(s),phase=s.encounter.contract.phase;
    if(!campaignPhase(phase,campaignId).boss||!['shop','victory'].includes(s.encounter.status))return null;
    const state=replayMarket(s.seed,s.initialRelics,s.market,[...s.history,s.encounter],s.configurationId,s.research,campaignId);
    requireThat(same(state.relics,s.relics),'Relic ledger mismatch');
    const selected=state.rareChoices[phase]??null;
    return {selected,offers:selected?[]:s.research?researchRareDraft({seed:s.seed,phase,anomalyId:s.encounter.contract.anomalyId,relics:state.relics,campaignId}):rareOffer(s.seed,state.relics)};
}
export function planRareClaim(s,command){
    const campaignId=marketCampaign(s);
    requireThat(campaignPhase(s.encounter.contract.phase,campaignId).boss&&['shop','victory'].includes(s.encounter.status)&&command.kind==='claim-rare','Rare draft unavailable');
    const market=[...s.market,{kind:'claim-rare',phase:s.encounter.contract.phase,id:command.id}];
    const state=replayMarket(s.seed,s.initialRelics,market,[...s.history,s.encounter],s.configurationId,s.research,campaignId);
    return {market,relics:state.relics};
}
