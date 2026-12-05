// M3.7 candidate full-catalog acquisition planner. No profile writes or
// gameplay RNG. Used by the explicit curated market path in the journal.
import {RELICS_DB,RARE_RELICS_DB} from '../../utils/constants';
import {buildCuratedRelicPool,buildRareDraftChoices} from '../relics';
import {createSeededRng,shuffleArray} from '../prng';
import {reactorCoreRules,reactorEconomy} from './coreLoadout.js';
import {count,pct,requireThat} from './rules.js';
import {campaignPhase,complementaryMarketCampaign,campaignBaseSlots} from './campaignLayout.js';
import {admittedRelicIds} from './coverage.js';
const ordinary=new Map(RELICS_DB.map(r=>[r.id,r]));
const rare=new Map(RARE_RELICS_DB.map(r=>[r.id,r]));
export const RESEARCH_VERSION='reactor-research-candidate-1';
export const MARKET_NORMAL_IDS=Object.freeze([...ordinary.keys()]);
export const MARKET_RARE_IDS=Object.freeze([...rare.keys()]);
export const researchTier=id=>ordinary.get(id)?.tier??1;
export const researchBasePrice=id=>ordinary.get(id)?.cost??0;
const canonical=ids=>[...new Set(ids)].sort();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const researchNormalCount=relics=>relics.filter(r=>ordinary.has(r.id)).length;
export const researchNormalLimit=(relics,campaignId,phase=1)=>Math.min(10,campaignBaseSlots(campaignId,phase)+[0,2,3,4][relics.find(r=>r.id==='modular_interface')?.level??0]);
export const researchCanFit=(relics,id,campaignId,phase=1)=>relics.some(r=>r.id===id)||researchNormalCount([...relics,{id,level:1}])<=researchNormalLimit([...relics,{id,level:1}],campaignId,phase);
export function buildResearchSnapshot({seed,configurationId,unlockedRelics=[]}){
    requireThat(typeof seed==='string'&&seed.length>0&&Array.isArray(unlockedRelics)&&unlockedRelics.every(id=>typeof id==='string'),'Invalid research input');
    const core=reactorCoreRules(configurationId),unlocks=canonical(unlockedRelics.filter(id=>ordinary.get(id)?.isUnlockable));
    const pool=buildCuratedRelicPool(RELICS_DB.filter(r=>admittedRelicIds.includes(r.id)),unlocks,
        createSeededRng(JSON.stringify([RESEARCH_VERSION,'pool',seed,configurationId])),core.coreId);
    return {version:RESEARCH_VERSION,unlockedRelics:unlocks,pool};
}
export function validResearchSnapshot(snapshot,seed,configurationId){
    try{return same(snapshot,buildResearchSnapshot({seed,configurationId,unlockedRelics:snapshot.unlockedRelics}));}catch{return false;}
}
export function researchPrice(id,level,configurationId){
    const relic=ordinary.get(id);requireThat(relic&&[1,2,3].includes(level)&&!(id==='giroscopio'&&level===2),'Invalid research price');
    const gross=pct(relic.cost,[0,100,150,220][level],true),economy=reactorEconomy(configurationId);
    return pct(gross,level===1?economy.newPercent:economy.upgradePercent,true);
}
// Deliberate complementary effects, not generic tag overlap or a new score bonus.
// A pair is symmetric; the existing relic mechanics remain authoritative.
export const BUILD_PAIRS=Object.freeze([
    ['metronomo','superconduttore'],['cascade_amp','resonance'],['diagonal','magnet'],['diagonal','mobius_strip'],
    ['bulldozer','sbriciolatore'],['bulldozer','multiplier'],['sbriciolatore','multiplier'],['thermal_core','resonance'],
    ['combustion_engine','bulldozer']
].map(pair=>Object.freeze(pair)));
export function buildPartners(id,relics){
    const owned=new Set(relics.map(r=>r.id));
    return BUILD_PAIRS.flatMap(([a,b])=>a===id&&owned.has(b)?[b]:b===id&&owned.has(a)?[a]:[]).sort();
}
export function researchOffer({seed,configurationId,research,nextPhase,rerolls=0,relics=[],wallet=0,campaignId}){
    const row=campaignPhase(nextPhase,campaignId);
    requireThat(validResearchSnapshot(research,seed,configurationId)&&nextPhase>=2&&count(rerolls)&&rerolls<=2&&count(wallet),'Invalid research offer');
    // Eligibility and random draws are matched by reference anchor, not by
    // physical encounter number. Inserted encounters use their own stream.
    const eligibilityPhase=Math.floor(row.anchor);
    const candidates=research.pool.flatMap(id=>{
        const item=ordinary.get(id),owned=relics.find(r=>r.id===id),old=owned?.level??0;
        // Giroscopio L2 is deliberately not admitted in V2; direct L1→L3
        // is a candidate priced at the actual L3 cost and gated at L3 phase.
        const level=id==='giroscopio'&&old===1?3:old+1;
        if(level>3)return [];
        const offset=item.tier===1?[0,0,2,5][level]:(level-1)*3;
        if(eligibilityPhase<(item.minPhase??1)+offset)return [];
        const price=researchPrice(id,level,configurationId);
        return [{id,level,price,available:wallet>=price&&researchCanFit(relics,id,campaignId,nextPhase)}];
    });
    const shuffled=shuffleArray(candidates,createSeededRng(JSON.stringify([RESEARCH_VERSION,'offer',seed,row.anchor,rerolls]))),offers=shuffled.slice(0,3);
    if(!complementaryMarketCampaign(campaignId)||!relics.length||offers.length<3)return offers;
    // At most one replacement, using the same random order. Do not select
    // locked/out-of-pool/phase-ineligible items or promise a discount.
    // Affordability does not affect the draw; selling cannot reroll stock.
    const complement=o=>o.level===1&&researchCanFit(relics,o.id,campaignId,nextPhase)&&buildPartners(o.id,relics).length>0;
    const upgrade=o=>o.level>1&&researchCanFit(relics,o.id,campaignId,nextPhase);
    const focus=shuffled.some(complement)?complement:upgrade;
    if(!offers.some(focus)){
        const candidate=shuffled.slice(3).find(focus);
        if(candidate)offers[2]=candidate;
    }
    return offers;
}
// Separate rare slot economy, all eleven actual rare catalog IDs. Reuses
// V1 boss affinity/origin restrictions; no repeats and at most four rares.
export function researchRareDraft({seed,phase,anomalyId,relics=[],campaignId}){
    const row=campaignPhase(phase,campaignId);
    requireThat(typeof seed==='string'&&row.boss,'Invalid rare research draft');
    if(relics.filter(r=>rare.has(r.id)).length>=4)return [];
    return (buildRareDraftChoices(RARE_RELICS_DB.filter(r=>admittedRelicIds.includes(r.id)),relics,
        createSeededRng(JSON.stringify([RESEARCH_VERSION,'rare',seed,row.anchor,anomalyId])),anomalyId)?.choices??[]).map(r=>r.id);
}
