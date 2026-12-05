import {coreRefundLevel} from './coreLoadout.js';
import {REACTOR_RULES,add,clamp,count,integer,pct,requireThat} from './rules.js';
import {campaignBudget,campaignRoute,sustainedBatteryCampaign} from './campaignLayout.js';
import {voidCarryBlocked} from './endgame.js';

// Each source has one identity and one ceiling. Eligibility is supplied by the
// deterministic resolver; the ledger independently enforces amounts, priorities
// and actual paid caps. Rejected proposals never advance paid counters.
const source=(group,max,caps)=>Object.freeze({group,max,caps:Object.freeze(caps)});
export const REFUND_SOURCES=Object.freeze({
    temporal_echo:source('free',1,[4]),
    gravity_bounce:source('free',1,[2,3,4]),
    geometer:source('cost',1,[1]),
    pendulum:source('cost',1,[2]),
    slingshot:source('cost',1,[0,0,2]),
    recycler:source('fusion',1,[3,4,5]),
    combustion_engine:source('fusion',2,[3,4,5]),
    extreme_pressure:source('fusion',1,[0,0,3]),
    reserve_circuit:source('fusion',1,[1,2,3]),
});
const priority=Object.freeze(Object.keys(REFUND_SOURCES));
const idOk=s=>typeof s==='string'&&/^[A-Za-z0-9:_-]{1,120}$/.test(s);
export function carryLimit({accumulatorLevel=0,merchant=false}={}){
    requireThat(count(accumulatorLevel)&&accumulatorLevel<=3&&typeof merchant==='boolean','Invalid carry modifiers');
    return REACTOR_RULES.carryCap+accumulatorLevel-Number(merchant);
}
export function exitCarry(remaining,modifiers={}){
    return Math.min(carryLimit(modifiers),Math.floor(integer(remaining)/2));
}
export function campaignExitCarry(energy,contract){
    const normal=exitCarry(energy,contract.modifiers);
    return voidCarryBlocked(contract.campaignId,contract.phase)?0:normal;
}
export function entryEnergy({phase,type,anomalyId=null,carryIn=0,modifiers={},campaignId}){
    const rule=campaignRoute(phase,type,anomalyId,campaignId),base=campaignBudget(phase,anomalyId,campaignId);
    requireThat(count(carryIn)&&carryIn<=11,'Invalid incoming carry');
    const limit=carryLimit(modifiers);
    requireThat(phase!==1||carryIn===0,'Initial carry must be zero');
    const initialBoost=modifiers.initialBoost??0;
    requireThat(count(initialBoost)&&initialBoost<=2,'Invalid initial energy boost');
    const photonic=anomalyId==='photonic';
    // Growth A: the already-owned, single equipped battery additionally
    // supplies later encounters. No bonus without it, no first-sector change,
    // no altered rules in old saves. Photonic uses half the normal boost.
    const sustained=sustainedBatteryCampaign(campaignId)&&phase>=4?initialBoost*(photonic?1:2):0;
    const recharge=phase===1?base+initialBoost:base-Math.floor(base/6)+sustained;
    requireThat(!voidCarryBlocked(campaignId,phase-1)||carryIn===0,'Void oath carry prohibited');
    const carryUsed=phase===1?0:Math.min(carryIn,limit,Math.floor(base/(photonic?5:3)));
    const routeEnergy=phase===1||photonic?0:rule.energy;
    const maximum=Math.min(48,(phase===1?base+initialBoost:photonic?base+Math.floor(base/6):base+4)+sustained);
    const start=clamp(recharge+carryUsed+routeEnergy,pct(base,75,true),maximum);
    return Object.freeze({base,recharge,carryIn,carryUsed,routeEnergy,maximum,start});
}
export function createEnergy(start){
    requireThat(count(start)&&start>0&&start<=48,'Invalid encounter energy');
    return {start,current:start,budget:pct(start,REACTOR_RULES.refundPercent),used:0,
        spent:0,shieldGranted:0,refundBySource:{}};
}
export function validEnergy(e){
    if(!e||!count(e.start)||e.start<1||e.start>48||!count(e.current)||e.current>e.start||
        e.budget!==pct(e.start,REACTOR_RULES.refundPercent)||!count(e.used)||e.used>e.budget||
        !count(e.spent)||!count(e.shieldGranted)||e.shieldGranted>6||
        !e.refundBySource||typeof e.refundBySource!=='object'||Array.isArray(e.refundBySource))return false;
    let sum=0;
    for(const [id,n] of Object.entries(e.refundBySource)){
        if(!Object.hasOwn(REFUND_SOURCES,id)||!count(n)||n>Math.max(...REFUND_SOURCES[id].caps))return false;
        sum+=n;
    }
    return sum===e.used&&e.spent<=e.start+e.used+e.shieldGranted&&
        e.current===e.start-e.spent+e.used+e.shieldGranted;
}
// Save history must bind actual credits to the level owned during that encounter.
export function validOwnedRefunds(e,relics,configurationId){
    if(!validEnergy(e))return false;
    return Object.entries(e.refundBySource).every(([id,n])=>{
        const level=configurationId!==undefined&&['geometer','pendulum'].includes(id)?coreRefundLevel(configurationId,id):relics.find(r=>r.id===id)?.level??0;
        return level>0&&n<=REFUND_SOURCES[id].caps[level-1];
    });
}
export function settleEnergy(e,{actionId,kind,proposals=[]}){
    requireThat(validEnergy(e),'Invalid energy ledger');
    requireThat(idOk(actionId)&&['launch','gadget','opening'].includes(kind)&&Array.isArray(proposals)&&proposals.length<=512,'Invalid energy action');
    requireThat(kind!=='launch'||e.current>0,'No energy');
    const seen=new Set();
    const ordered=proposals.map((p,index)=>{
        const rule=Object.hasOwn(REFUND_SOURCES,p?.sourceId)?REFUND_SOURCES[p.sourceId]:null;
        requireThat(rule&&p.actionId===actionId&&idOk(p.eventId)&&typeof p.eligible==='boolean'&&count(p.amount)&&p.amount>0&&p.amount<=rule.max&&
            count(p.level)&&p.level>=1&&p.level<=rule.caps.length&&p.amount<=(p.sourceId==='combustion_engine'&&p.level<3?1:rule.max),'Invalid refund proposal');
        // One source may have multiple distinct fusion events; exact duplicates
        // are rejected. Only one payment per source and launch in V2.
        const key=p.sourceId+':'+p.eventId;
        requireThat(!seen.has(key),'Duplicate refund event');seen.add(key);
        return {...p,index,rule};
    }).sort((a,b)=>priority.indexOf(a.sourceId)-priority.indexOf(b.sourceId)|| (a.eventId<b.eventId?-1:a.eventId>b.eventId?1:0));
    const debit=Number(kind==='launch'),paid={...e.refundBySource},sourcePaid=new Set();
    let current=e.current-debit,used=e.used,acceptedTotal=0,costPaid=false;
    const records=[];
    for(const p of ordered){
        const {rule}=p;let reason='accepted',accepted=0;
        if(!debit)reason='no-launch';
        else if(!p.eligible)reason='ineligible';
        else if(sourcePaid.has(p.sourceId))reason='source-action-cap';
        else if(rule.group!=='fusion'&&costPaid)reason='cost-already-refunded';
        else {
            const sourceRemaining=Math.max(0,rule.caps[p.level-1]-(paid[p.sourceId]||0));
            accepted=Math.min(p.amount,sourceRemaining,REACTOR_RULES.refundPerAction-acceptedTotal,e.budget-used,e.start-current);
            if(!accepted)reason=sourceRemaining===0?'source-phase-cap':e.budget===used?'phase-cap':acceptedTotal===REACTOR_RULES.refundPerAction?'action-cap':'capacity';
            else {
                if(accepted<p.amount)reason='partial';
                current+=accepted;used+=accepted;acceptedTotal+=accepted;
                paid[p.sourceId]=(paid[p.sourceId]||0)+accepted;sourcePaid.add(p.sourceId);
                if(rule.group!=='fusion')costPaid=true;
            }
        }
        records.push({sourceId:p.sourceId,actionId,eventId:p.eventId,amount:p.amount,accepted,reason});
    }
    const next={...e,current,spent:add(e.spent,debit),used,refundBySource:paid};
    requireThat(validEnergy(next),'Energy invariant');
    return {energy:next,records};
}
// Emergency credit is separate from the ordinary ledger; caller owns a
// run-wide consumed flag and resolves the administrative purge exactly once.
export function shieldEnergy(e){
    requireThat(validEnergy(e)&&e.shieldGranted===0,'Invalid shield energy');
    const current=Math.max(e.current,Math.min(e.start,clamp(Math.floor(e.start/3),3,6)));
    const next={...e,current,shieldGranted:current-e.current};
    requireThat(validEnergy(next),'Shield invariant');return next;
}
