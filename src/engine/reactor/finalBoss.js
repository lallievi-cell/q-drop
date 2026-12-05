// Final encounter only. Three damage barriers on a single energy/board
// ledger; no new shop, recharge, RNG clock or reward between stages.
// The selected original anomaly remains the boss's aspect throughout.
import {P14_FINALE_CAMPAIGN_ID} from './campaignLayout.js';
import {count,pct} from './rules.js';
const stages=Object.freeze([
    Object.freeze({id:'crucible',it:'Nucleo instabile',en:'Unstable core',percent:35,detailIt:'Calore e corrosione',detailEn:'Heat and corrosion'}),
    Object.freeze({id:'interference-chamber',it:'Frattura quantistica',en:'Quantum fracture',percent:70,detailIt:'Prisma e scambio',detailEn:'Prism and exchange'}),
    Object.freeze({id:'tidal-well',it:'Collasso gravitazionale',en:'Gravitational collapse',percent:100,detailIt:'Buchi nero e bianco',detailEn:'Black and white holes'})
]);
export const isFinalBoss=c=>c.campaignId===P14_FINALE_CAMPAIGN_ID&&c.phase===14&&c.type==='boss';
export function finalBossPreview(c){
    return isFinalBoss(c)?{it:'Nucleo dell’Entropia',en:'Entropy Core',stages:stages.map(s=>({...s,threshold:pct(c.target,s.percent,true)}))}:null;
}
export function finalStagePulse(e){
    return isFinalBoss(e.contract)?stages[Math.min(2,e.finalBreaks.length)]:null;
}
export function validFinalBossState(e){
    const c=e.contract;
    if(!isFinalBoss(c))return !Object.hasOwn(e,'finalBreaks');
    const p=e.finalBreaks;
    if(!Array.isArray(p)||p.length>3||p.length!==stages.filter(s=>e.score>=pct(c.target,s.percent,true)).length||
        e.energy.spent<p.length||!p.every((v,i)=>count(v)&&v>=2&&v<=e.revision&&(!i||v>p[i-1])))return false;
    return e.portal?p.length===3&&e.portal.openedAtAction==='p14:a'+p[2]:p.length<3;
}
// Opening and gadgets may deal damage up to a barrier, only a paid launch
// can break it. Discard excess damage on the first two barriers; the final
// strike retains ordinary overrun behavior. Stage changes only on commit.
export function settleFinalDamage(e,kind,score){
    if(!isFinalBoss(e.contract))return {score};
    const finalBreaks=[...e.finalBreaks];
    if(e.portal)return {score,finalBreaks};
    const threshold=pct(e.contract.target,stages[finalBreaks.length].percent,true);
    if(score>=threshold){
        if(kind!=='launch')return {score:threshold-1,finalBreaks};
        finalBreaks.push(e.revision+1);
        if(finalBreaks.length<3)score=threshold;
    }
    return {score,finalBreaks};
}
export function projectFinalBoss(e){
    const preview=finalBossPreview(e.contract);
    if(!preview)return null;
    const broken=e.finalBreaks.length,index=Math.min(2,broken),lower=index?preview.stages[index-1].threshold:0,upper=preview.stages[index].threshold;
    return {...preview,broken,index,stage:preview.stages[index],stageScore:Math.min(upper-lower,e.score-lower),stageTarget:upper-lower,complete:broken===3};
}

 // Presentation only; derived from the two durable encounter states and the
 // resolver's offered damage, after successful commit. Never replay on reload.
export function finalBossFeedback(before,after,kind,offeredScore){
    if(!isFinalBoss(before.contract)||!isFinalBoss(after.contract)||!['launch','gadget'].includes(kind))return null;
    const broken=after.finalBreaks.length,changed=broken===before.finalBreaks.length+1;
    const discarded=count(offeredScore)?Math.max(0,offeredScore-after.score):0;
    return changed||discarded?{broken,barrierBroken:changed,complete:broken===3,discarded}:null;
}
