import {pct,requireThat,count,add,REACTOR_RULES} from './rules.js';
import {campaignForId,campaignPhase,campaignRoute,REFERENCE_CAMPAIGN_ID} from './campaignLayout.js';
import {entryEnergy,campaignExitCarry} from './energyLedger.js';
import {sectorMission} from './sectorMissions.js';
import {scarcityGoldPercent} from './endgame.js';
export function createContract({phase,type,anomalyId=null,carryIn=0,modifiers={},campaignId}){
    const row=campaignPhase(phase,campaignId),rule=campaignRoute(phase,type,anomalyId,campaignId),energy=entryEnergy({phase,type,anomalyId,carryIn,modifiers,campaignId});
    return Object.freeze({phase,type,anomalyId,target:pct(row.target,rule.targetPercent,true),energy,
        baseGold:pct(pct(row.baseGold,rule.baseGoldPercent),scarcityGoldPercent(campaignId,phase)),extraWalls:rule.extraWalls,
        modifiers:Object.freeze({accumulatorLevel:modifiers.accumulatorLevel??0,merchant:modifiers.merchant??false,...(modifiers.initialBoost?{initialBoost:modifiers.initialBoost}:{})}),
        ...(campaignId!==undefined&&campaignId!==REFERENCE_CAMPAIGN_ID?{campaignId}:{})});
}
export function extractionReward(contract,{energy,portal,mission=false,markedWalls=0,contractLevel=0,investor=false,wallet=0,
    baseGadgets=0,baseGadgetsConsumed=0,overrunLevel=0}){
    requireThat(count(energy)&&energy<=contract.energy.start&&typeof mission==='boolean'&&count(markedWalls)&&markedWalls<=2&&
        count(contractLevel)&&contractLevel<=3&&count(overrunLevel)&&overrunLevel<=3&&typeof investor==='boolean'&&count(wallet)&&
        count(baseGadgets)&&count(baseGadgetsConsumed)&&baseGadgetsConsumed<=baseGadgets&&typeof portal?.bonusEarned==='boolean','Invalid extraction evidence');
    const q=campaignPhase(contract.phase,contract.campaignId).baseGold,type=contract.type;
    const firstBoss=campaignForId(contract.campaignId).bossPhases[0];
    const route=type==='overload'?Math.min(45,pct(q,45))+(mission?15:0):
        type==='drift'&&mission?Math.min(35,pct(q,35)):type==='quarry'?15*markedWalls:type==='boss'&&mission?10:mission?(sectorMission(type,contract.phase,contract.campaignId)?.gold??0):0;
    const relic=[0,12,25,45][contractLevel];
    const courage=contract.phase>=firstBoss&&baseGadgets>0&&baseGadgetsConsumed===baseGadgets?10:0;
    const interest=investor?Math.min(25,pct(wallet,10)):0;
    const overrun=portal.bonusEarned?REACTOR_RULES.extraBonus+5*overrunLevel:0;
    const gold=[contract.baseGold,route,relic,courage,interest,overrun].reduce(add,0);
    const fragments=(contract.phase===firstBoss?10:contract.phase>firstBoss?5:0)+Number(contractLevel===3);
    return {base:contract.baseGold,route,relic,courage,interest,overrun,gold,fragments,carry:campaignExitCarry(energy,contract)};
}
