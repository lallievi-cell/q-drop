import {TARGETS,validateRoute,baseGold,pct,requireThat,count,add,REACTOR_RULES} from './rules.js';
import {entryEnergy,exitCarry} from './energyLedger.js';
export function createContract({phase,type,anomalyId=null,carryIn=0,modifiers={}}){
    const rule=validateRoute(phase,type,anomalyId),energy=entryEnergy({phase,type,anomalyId,carryIn,modifiers});
    return Object.freeze({phase,type,anomalyId,target:pct(TARGETS[phase],rule.targetPercent,true),energy,
        baseGold:pct(baseGold(phase),rule.baseGoldPercent),extraWalls:rule.extraWalls,
        modifiers:Object.freeze({accumulatorLevel:modifiers.accumulatorLevel??0,merchant:modifiers.merchant??false,...(modifiers.initialBoost?{initialBoost:modifiers.initialBoost}:{})})});
}
export function extractionReward(contract,{energy,portal,mission=false,markedWalls=0,contractLevel=0,investor=false,wallet=0,
    baseGadgets=0,baseGadgetsConsumed=0,overrunLevel=0}){
    requireThat(count(energy)&&energy<=contract.energy.start&&typeof mission==='boolean'&&count(markedWalls)&&markedWalls<=2&&
        count(contractLevel)&&contractLevel<=3&&count(overrunLevel)&&overrunLevel<=3&&typeof investor==='boolean'&&count(wallet)&&
        count(baseGadgets)&&count(baseGadgetsConsumed)&&baseGadgetsConsumed<=baseGadgets&&typeof portal?.bonusEarned==='boolean','Invalid extraction evidence');
    const q=baseGold(contract.phase),type=contract.type;
    const route=type==='overload'?Math.min(45,pct(q,45))+(mission?15:0):
        type==='drift'&&mission?Math.min(35,pct(q,35)):type==='quarry'?15*markedWalls:type==='boss'&&mission?10:0;
    const relic=[0,12,25,45][contractLevel];
    const courage=contract.phase>=3&&baseGadgets>0&&baseGadgetsConsumed===baseGadgets?10:0;
    const interest=investor?Math.min(25,pct(wallet,10)):0;
    const overrun=portal.bonusEarned?REACTOR_RULES.extraBonus+5*overrunLevel:0;
    const gold=[contract.baseGold,route,relic,courage,interest,overrun].reduce(add,0);
    const fragments=(contract.phase===3?10:contract.phase>3?5:0)+Number(contractLevel===3);
    return {base:contract.baseGold,route,relic,courage,interest,overrun,gold,fragments,carry:exitCarry(energy,contract.modifiers)};
}
