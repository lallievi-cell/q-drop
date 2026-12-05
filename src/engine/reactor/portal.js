import {REACTOR_RULES,add,count,integer,pct,requireThat} from './rules.js';
import {validEnergy} from './energyLedger.js';

export function openPortal({target,score,energy,actionId}){
    requireThat(count(target)&&target>0&&count(score)&&score>=target&&validEnergy(energy)&&typeof actionId==='string'&&actionId.length>0,'Invalid portal opening');
    const threshold=pct(target,140,true);
    const extraTarget=score>=threshold?Math.max(threshold,add(score,pct(target,15,true))):threshold;
    return {openedAtAction:actionId,scoreAtOpen:score,energyAtOpen:energy.current,extraTarget,
        launchesUsed:0,gadgetsUsed:0,extraGold:0,bonusEarned:false};
}
export function validPortal(p,target,score){
    if(!p||!count(target)||target===0||!count(score)||!count(p.scoreAtOpen)||p.scoreAtOpen<target||p.scoreAtOpen>score||
        !count(p.energyAtOpen)||p.energyAtOpen>48||typeof p.openedAtAction!=='string'||!p.openedAtAction||
        !count(p.launchesUsed)||p.launchesUsed>REACTOR_RULES.extraLaunches||
        !count(p.gadgetsUsed)||p.gadgetsUsed>REACTOR_RULES.extraGadgets||
        !count(p.extraGold)||p.extraGold>REACTOR_RULES.extraGoldCap||typeof p.bonusEarned!=='boolean')return false;
    try{
        const t=pct(target,140,true),expected=p.scoreAtOpen>=t?add(p.scoreAtOpen,pct(target,15,true)):t;
        return p.extraTarget===expected&&p.bonusEarned===(p.launchesUsed+p.gadgetsUsed>0&&score>=expected);
    }catch{return false;}
}
export function portalActionAllowed(p,kind){
    return kind==='launch'?p.launchesUsed<REACTOR_RULES.extraLaunches:
        kind==='gadget'?p.gadgetsUsed<REACTOR_RULES.extraGadgets:false;
}
export function advancePortal(p,{target,previousScore,score,kind,eventGold=0}){
    requireThat(validPortal(p,target,previousScore)&&count(score)&&score>=previousScore&&portalActionAllowed(p,kind),'Invalid overrun action');
    integer(eventGold);
    const creditedGold=Math.min(eventGold,REACTOR_RULES.extraGoldCap-p.extraGold);
    const next={...p,launchesUsed:p.launchesUsed+Number(kind==='launch'),gadgetsUsed:p.gadgetsUsed+Number(kind==='gadget'),
        extraGold:p.extraGold+creditedGold,bonusEarned:p.bonusEarned||score>=p.extraTarget};
    requireThat(validPortal(next,target,score),'Portal invariant');return {portal:next,creditedGold};
}
// Win has priority over exhaustion and blockage. On opening, neither a shop
// reward nor a clear receipt exists yet; extraction is a separate transaction.
export function shouldAutoExtract(p,energy,hasLegalEntry){
    requireThat(validEnergy(energy)&&typeof hasLegalEntry==='boolean','Invalid extraction condition');
    return energy.current===0||!hasLegalEntry||p.launchesUsed>=REACTOR_RULES.extraLaunches||p.gadgetsUsed>=REACTOR_RULES.extraGadgets;
}
