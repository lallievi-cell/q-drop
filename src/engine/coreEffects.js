// Pure configuration effects. The caller must commit them with the accepted action.
const count = n => Number.isSafeInteger(n)&&n>=0?n:0;
export const emptyCorePhaseState = () => ({
    beaconRefunds:0, wallGold:0, destroyedWallIds:[], lastImpactCycle:-1,
    intervalIndex:0, rotationRefunds:0,interestRewarded:false,interestAmount:0,scoreBonus:0,scorePenalty:0,boostedGroups:0,penalizedGroups:0,configEvents:0,
});
export function normalizeCorePhaseState(saved) {
    return {
        beaconRefunds:Math.min(2,count(saved?.beaconRefunds)), wallGold:Math.min(36,count(saved?.wallGold)),
        destroyedWallIds:Array.isArray(saved?.destroyedWallIds)?[...new Set(saved.destroyedWallIds.filter(id=>typeof id==='string'&&id.length>0&&id.length<=200))]:[],
        lastImpactCycle:Number.isSafeInteger(saved?.lastImpactCycle)&&saved.lastImpactCycle>=-1?saved.lastImpactCycle:-1,
        intervalIndex:count(saved?.intervalIndex), rotationRefunds:Math.min(2,count(saved?.rotationRefunds)),
        interestRewarded:saved?.interestRewarded===true,interestAmount:Math.min(35,count(saved?.interestAmount)),
        scoreBonus:count(saved?.scoreBonus),scorePenalty:count(saved?.scorePenalty),boostedGroups:count(saved?.boostedGroups),penalizedGroups:count(saved?.penalizedGroups),configEvents:count(saved?.configEvents),
    };
}
export function explorerPromotion(rules, value, moveCounter, alreadyPromoted) {
    return rules.beaconMode==='promote' && moveCounter%3===0 && !alreadyPromoted && value>=1 && value<=2 ? value+1:value;
}
// Only call for a genuine capture; apply after legacy move consumption/refunds.
export function beaconRefund(state,rules,{captured,captures,spentMoves,movesAfter,baseMoves}) {
    const eligible=rules.beaconMode==='refund'&&captured&&captures>0&&captures%rules.beaconRefundEvery===0&&state.beaconRefunds<rules.beaconRefundCap
        && spentMoves>0&&movesAfter<baseMoves;
    return eligible?{state:{...state,beaconRefunds:state.beaconRefunds+1},refund:1}:{state,refund:0};
}
export function wallRemovalReward(state,rules,{id,removed,fromAction}) {
    if(!rules.wallGold||!removed||!fromAction||typeof id!=='string'||!id||state.destroyedWallIds.includes(id)) return {state,gold:0};
    const gold=Math.max(0,Math.min(rules.wallGold,rules.wallGoldCap-state.wallGold));
    return {state:{...state,wallGold:state.wallGold+gold,destroyedWallIds:[...state.destroyedWallIds,id]},gold};
}
export function impactOpportunity(state,rules,{cycle,primary,validWall,breachReady=false}) {
    const ready=primary&&validWall&&Number.isSafeInteger(cycle)&&cycle>=0;
    const titan=Boolean(ready&&rules.impact&&state.lastImpactCycle!==cycle);
    const breach=Boolean(ready&&breachReady);
    return {hit:titan||breach,consumeBreach:breach||titan,state:titan||breach&&rules.impact?{...state,lastImpactCycle:cycle}:state};
}
// The interval descriptor is captured BEFORE rotation, not inferred after the reset.
export function rotationCompletion(state,rules,{delta,productive,interval,spentMoves,movesAfter,baseMoves,automatic=true}) {
    if(!Number.isFinite(delta)) return {state,refund:0};
    const alternate=rules.alternatingInterval&&automatic&&!interval.overridden;
    const refund=Number(Boolean(delta%360!==0&&alternate&&rules.rotationRefund&&interval.short&&productive&&spentMoves>0&&movesAfter<baseMoves&&state.rotationRefunds<rules.rotationRefundCap));
    return {state:{...state,intervalIndex:state.intervalIndex+(alternate?1:0),rotationRefunds:state.rotationRefunds+refund},refund};
}
export function initialConfigurationWalls(rules) {
    return rules.initialWalls.map(([r,c],i)=>({id:'configuration-wall-'+i,r,c,val:-1,isNew:false}));
}

export function trackConfigurationEvent(state,delta=0){
    return {...state,configEvents:count(state.configEvents)+1,scoreBonus:count(state.scoreBonus)+Math.max(0,delta),scorePenalty:count(state.scorePenalty)+Math.max(0,-delta),boostedGroups:count(state.boostedGroups)+Number(delta>0),penalizedGroups:count(state.penalizedGroups)+Number(delta<0)};
}
