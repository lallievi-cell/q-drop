import {count,requireThat} from './rules.js';

export const RARE_ACTIVES=Object.freeze(['unstable_core','supernova','wormhole','big_bang','time_stasis']);
const CORES=Object.freeze(['core_standard','core_caliber','core_cartographer','core_heavy','core_chaotic','core_greedy']);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
// Bonus charges are not base charges: courage and core identity stay unchanged.
const controlInitial=(coreId,tuner,level)=>({disruptor:Math.min(3,Number(coreId!=='core_caliber')+Math.min(2,tuner)+(coreId==='core_caliber'?0:level)),dark_matter:Number(coreId!=='core_cartographer')+(coreId==='core_caliber'?level:0)});
export function createGadgetLedger({coreId,phaseTunerLevel=0,condensatoreLevel=0,rareOwned=[],supernovaUsed=false,controlLevel=0}){
    requireThat(CORES.includes(coreId)&&count(controlLevel)&&controlLevel<=2&&count(phaseTunerLevel)&&phaseTunerLevel<=3&&count(condensatoreLevel)&&condensatoreLevel<=3&&
        Array.isArray(rareOwned)&&rareOwned.every(id=>RARE_ACTIVES.includes(id))&&new Set(rareOwned).size===rareOwned.length&&typeof supernovaUsed==='boolean','Invalid gadget loadout');
    const base={disruptor:Number(coreId!=='core_caliber'),dark_matter:Number(coreId!=='core_cartographer')};
    const initial=controlInitial(coreId,phaseTunerLevel,controlLevel);
    const ledger={coreId,phaseTunerLevel,condensatoreLevel,...(controlLevel?{controlLevel}:{}),rareOwned:[...rareOwned].sort(),supernovaUsed,
        base,initial,charges:{...initial},baseUsed:{disruptor:0,dark_matter:0},recharges:{tuner:0,condensatore:0,tracker:0},
        tunerProgress:0,rareUses:Object.fromEntries(RARE_ACTIVES.map(id=>[id,0])),unstableCooldown:0};
    requireThat(validGadgets(ledger),'Invalid initial gadget ledger');return ledger;
}
export function validGadgets(g){
    if(!g||!CORES.includes(g.coreId)||!count(g.phaseTunerLevel)||g.phaseTunerLevel>3||!count(g.condensatoreLevel)||g.condensatoreLevel>3||
        !Array.isArray(g.rareOwned)||new Set(g.rareOwned).size!==g.rareOwned.length||g.rareOwned.some(id=>!RARE_ACTIVES.includes(id))||
        typeof g.supernovaUsed!=='boolean'||!exact(g.base,['disruptor','dark_matter'])||!exact(g.initial,['disruptor','dark_matter'])||
        !exact(g.charges,['disruptor','dark_matter'])||!exact(g.baseUsed,['disruptor','dark_matter'])||
        !exact(g.recharges,['tuner','condensatore','tracker'])||!exact(g.rareUses,RARE_ACTIVES)||
        !count(g.tunerProgress)||g.tunerProgress>2||!count(g.unstableCooldown)||g.unstableCooldown>2)return false;
    const level=g.controlLevel??0;
    if(!count(level)||level>2||Object.hasOwn(g,'controlLevel')&&level===0)return false;
    const baseLaser=Number(g.coreId!=='core_caliber'),baseJoker=Number(g.coreId!=='core_cartographer'),initial=controlInitial(g.coreId,g.phaseTunerLevel,level);
    if(g.base.disruptor!==baseLaser||g.base.dark_matter!==baseJoker||g.initial.disruptor!==initial.disruptor||g.initial.dark_matter!==initial.dark_matter)return false;
    for(const id of ['disruptor','dark_matter']){
        if(!count(g.charges[id])||g.charges[id]>(id==='disruptor'?3:Math.max(1,initial.dark_matter))||!count(g.baseUsed[id])||g.baseUsed[id]>g.base[id])return false;
    }
    const jokerCap=[0,1,2,2][g.condensatoreLevel];
    if(!count(g.recharges.tuner)||g.recharges.tuner>(g.phaseTunerLevel===3?2:0)||
        !count(g.recharges.condensatore)||g.recharges.condensatore>jokerCap||!count(g.recharges.tracker)||g.recharges.tracker>(g.coreId==='core_cartographer'?2:0))return false;
    for(const id of RARE_ACTIVES){
        if(!count(g.rareUses[id])||g.rareUses[id]>(g.rareOwned.includes(id)?id==='unstable_core'?2:1:0))return false;
    }
    if(g.rareUses.supernova&&!g.supernovaUsed||g.rareUses.unstable_core===0&&g.unstableCooldown!==0)return false;
    return true;
}
const finish=g=>{requireThat(validGadgets(g),'Gadget invariant');return g;};
export function canActivate(g,id,kind){
    if(!validGadgets(g))return false;
    if(id==='dark_matter')return kind==='launch'&&g.charges.dark_matter>0;
    if(id==='disruptor')return kind==='gadget'&&g.charges.disruptor>0;
    if(!g.rareOwned.includes(id))return false;
    if(id==='wormhole')return ['gadget','launch'].includes(kind)&&g.rareUses.wormhole===0;
    if(kind!=='gadget')return false;
    if(id==='supernova')return !g.supernovaUsed;
    if(id==='unstable_core')return g.rareUses.unstable_core<2&&g.unstableCooldown===0;
    return g.rareUses[id]===0;
}
// Only after a validated target/accepted launch. Arming or cancellation must
// never call this function. A Joker shot counts as a launch, not another action.
export function consumeGadget(g,{id,kind}){
    requireThat(canActivate(g,id,kind),'Gadget unavailable');
    if(id==='disruptor'||id==='dark_matter'){
        return finish({...g,charges:{...g.charges,[id]:g.charges[id]-1},
            baseUsed:{...g.baseUsed,[id]:Math.min(g.base[id],g.baseUsed[id]+1)}});
    }
    return finish({...g,rareUses:{...g.rareUses,[id]:g.rareUses[id]+1},
        supernovaUsed:g.supernovaUsed||id==='supernova',unstableCooldown:id==='unstable_core'?2:g.unstableCooldown});
}
export function realRotation(g,delta){
    requireThat(validGadgets(g)&&Number.isSafeInteger(delta)&&delta%90===0,'Invalid gadget rotation');
    return finish({...g,unstableCooldown:delta%360===0?g.unstableCooldown:Math.max(0,g.unstableCooldown-1)});
}
// Candidate recharge rolls come from the deterministic action resolver.
// No extra RNG here; no recharge on free gadget or opening cascades.
// Tracker eligibility must come from the actual core configuration, not just
// the family (Geometer and Explorer do not have the innate Laser refill).
export function rechargeGadgets(g,{kind,bigFusions=0,jokerTriggered=false,trackerTriggered=false,trackerEligible=false}){
    requireThat(validGadgets(g)&&['launch','gadget','opening'].includes(kind)&&count(bigFusions)&&bigFusions<=3200&&
        typeof jokerTriggered==='boolean'&&typeof trackerTriggered==='boolean'&&typeof trackerEligible==='boolean','Invalid recharge evidence');
    if(kind!=='launch')return {ledger:g,credited:{tuner:0,condensatore:0,tracker:0}};
    let progress=g.tunerProgress,laser=g.charges.disruptor,joker=g.charges.dark_matter;
    const r={...g.recharges},credited={tuner:0,condensatore:0,tracker:0};
    if(g.phaseTunerLevel===3){
        const total=progress+bigFusions,attempts=Math.floor(total/3);
        progress=total%3;
        const n=Math.min(attempts,2-r.tuner,3-laser);
        laser+=n;r.tuner+=n;credited.tuner=n;
    }
    if(jokerTriggered&&joker===0&&r.condensatore<[0,1,2,2][g.condensatoreLevel]){
        joker=1;r.condensatore++;credited.condensatore=1;
    }
    if(trackerEligible&&trackerTriggered&&g.coreId==='core_cartographer'&&laser===0&&r.tracker<2){
        laser=1;r.tracker++;credited.tracker=1;
    }
    return {ledger:finish({...g,charges:{disruptor:laser,dark_matter:joker},tunerProgress:progress,recharges:r}),credited};
}
export function baseGadgetUse(g){
    requireThat(validGadgets(g),'Invalid gadget ledger');
    return {baseGadgets:g.base.disruptor+g.base.dark_matter,baseGadgetsConsumed:g.baseUsed.disruptor+g.baseUsed.dark_matter};
}
