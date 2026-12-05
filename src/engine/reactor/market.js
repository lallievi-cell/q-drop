// Deterministic restricted shop, independent from board RNG. A purchase never
// mutates an already finalized extraction receipt. Spending is recorded in
// a run ledger and deducted from the wallet at the next encounter entry.
import {createSeededRng,shuffleArray} from '../prng';
import {count,pct,requireThat} from './rules.js';
import {admittedRelicIds} from './coverage.js';
import {canFitNormalPurchase} from './utilityRelics.js';
import {RARE_IDS} from './rareRelics.js';
import {reactorEconomy} from './coreLoadout.js';
export const SHOP_CATALOG=Object.freeze({
    multiplier:Object.freeze({cost:40,max:3}),
    recycler:Object.freeze({cost:50,max:3}),
    gravity_bounce:Object.freeze({cost:60,max:3}),
    combustion_engine:Object.freeze({cost:65,max:3}),
});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const PILOT_RARES=Object.freeze(['temporal_echo','entropic_shield']);
const rareOffer=(seed,relics)=>shuffleArray(PILOT_RARES.filter(id=>!relics.some(r=>r.id===id)),createSeededRng(JSON.stringify(['reactor-boss-draft-v1',seed,3])));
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
export function replayMarket(seed,initialRelics,actions,clears,configurationId){
    requireThat(validPilotRelics(initialRelics)&&Array.isArray(actions)&&actions.length<=24&&Array.isArray(clears)&&clears.length<=3,'Invalid market history');
    let relics=structuredClone(initialRelics),lastPhase=0,rareChoice=null;
    const spent=[0,0,0,0],sales=[0,0,0,0],rerolls=[0,0,0,0],bought=new Set(),paid=new Map();
    for(const a of actions){
        requireThat(a&&[1,2,3].includes(a.phase)&&a.phase>=lastPhase&&clears[a.phase-1]?.status==='shop','Invalid purchase phase');
        lastPhase=a.phase;
        const p=a.phase,wallet=clears[p-1].wallet;
        if(p===3){
            requireThat(a.kind==='claim-rare'&&Object.keys(a).length===3&&rareChoice===null&&rareOffer(seed,relics).includes(a.id),'Invalid rare claim');
            rareChoice=a.id;relics=[...relics,{id:a.id,level:1}];
            continue;
        }
        if(a.kind==='reroll'){
            requireThat(Object.keys(a).length===2&&rerolls[p]<2,'Invalid reroll');
            spent[p]+=10*2**rerolls[p];rerolls[p]++;
        }else if(a.kind==='sell'){
            requireThat(Object.keys(a).length===3&&Object.hasOwn(SHOP_CATALOG,a.id)&&relics.some(r=>r.id===a.id),'Unavailable resale');
            sales[p]+=resalePrice(a.id,paid.get(a.id)??0);
            paid.delete(a.id);relics=relics.filter(r=>r.id!==a.id);
        }else{
            requireThat(a.kind==='buy'&&Object.keys(a).length===3&&marketOffer(seed,p,rerolls[p]).includes(a.id),'Invalid purchase offer');
            const key=[p,rerolls[p],a.id].join(':');
            requireThat(!bought.has(key),'Offer already purchased');
            const old=relics.find(r=>r.id===a.id),next=(old?.level??0)+1;
            requireThat(next<=3&&canFitNormalPurchase(relics,a.id),'Relic capacity');
            const price=shopPrice(a.id,next,configurationId);
            spent[p]+=price;paid.set(a.id,price);bought.add(key);
            relics=old?relics.map(r=>r.id===a.id?{id:a.id,level:next}:r):[...relics,{id:a.id,level:1}];
        }
        requireThat(spent[p]<=wallet+sales[p],'Insufficient gold');
    }
    return {relics,spent,sales,paid,rerolls,bought,rareChoice};
}
export function readMarket(s){
    const phase=s.encounter.contract.phase;
    const clears=[...s.history,...(s.encounter.status==='shop'?[s.encounter]:[])];
    const state=replayMarket(s.seed,s.initialRelics,s.market,clears,s.configurationId);
    requireThat(same(state.relics,s.relics),'Relic ledger mismatch');
    if(s.encounter.status!=='shop'||phase>=3)return null;
    const rerolls=state.rerolls[phase],wallet=s.encounter.wallet-state.spent[phase]+state.sales[phase];
    return {wallet,spent:state.spent[phase],sales:state.sales[phase],saleOffers:s.relics.filter(r=>Object.hasOwn(SHOP_CATALOG,r.id)).map(r=>({id:r.id,level:r.level,paid:state.paid.get(r.id)??0,price:resalePrice(r.id,state.paid.get(r.id)??0)})),rerolls,rerollPrice:rerolls<2?10*2**rerolls:null,
        offers:marketOffer(s.seed,phase,rerolls).flatMap(id=>{
            const old=s.relics.find(r=>r.id===id),level=(old?.level??0)+1;
            if(level>3||state.bought.has([phase,rerolls,id].join(':')))return [];
            return [{id,level,price:shopPrice(id,level,s.configurationId),available:wallet>=shopPrice(id,level,s.configurationId)&&
                canFitNormalPurchase(s.relics,id)}];
        })};
}
export function planMarketAction(s,command){
    requireThat(s.encounter.status==='shop'&&s.encounter.contract.phase<3,'Shop closed');
    const phase=s.encounter.contract.phase;
    requireThat(['buy','sell','reroll'].includes(command.kind),'Invalid market action');
    const action=command.kind==='reroll'?{kind:'reroll',phase}:{kind:command.kind,phase,id:command.id};
    const market=[...s.market,action],state=replayMarket(s.seed,s.initialRelics,market,[...s.history,s.encounter],s.configurationId);
    return {market,relics:state.relics};
}

export function readRareDraft(s){
    if(s.encounter.contract.phase!==3||s.encounter.status!=='shop')return null;
    const state=replayMarket(s.seed,s.initialRelics,s.market,[...s.history,s.encounter],s.configurationId);
    requireThat(same(state.relics,s.relics),'Relic ledger mismatch');
    return {selected:state.rareChoice,offers:state.rareChoice?[]:rareOffer(s.seed,state.relics)};
}
export function planRareClaim(s,command){
    requireThat(s.encounter.contract.phase===3&&s.encounter.status==='shop'&&command.kind==='claim-rare','Rare draft unavailable');
    const market=[...s.market,{kind:'claim-rare',phase:3,id:command.id}];
    const state=replayMarket(s.seed,s.initialRelics,market,[...s.history,s.encounter],s.configurationId);
    return {market,relics:state.relics};
}
