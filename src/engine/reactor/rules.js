// Reactor V2 candidate rules. Never used to interpret Classic or Expedition V1.
export const REACTOR_RULES=Object.freeze({
    game:'reactor2',save:5,atlas:2,core:2,relic:2,economy:2,
    finalPhase:12,carryCap:8,refundPercent:35,refundPerAction:2,
    extraLaunches:4,extraGadgets:2,extraGoldCap:20,extraBonus:15,cascadeLimit:128,
});
export const VERSIONS=Object.freeze({game:REACTOR_RULES.game,atlas:2,core:2,relic:2,economy:2});
export const TARGETS=Object.freeze([0,1000,2000,3000,4000,7500,14000,26000,55000,100000,175000,330000,578000]);
export const ANOMALIES=Object.freeze(['parallax','gatekeeper','kinetic','entropic','petrifying','photonic','event_horizon','seismic','mutant']);
export const ROUTES=Object.freeze(Object.fromEntries([
    ['transit',100,0,100,0],['shelter',95,3,65,0],['overload',112,0,100,0],
    ['drift',100,0,100,0],['quarry',100,0,100,2],['boss',100,0,100,0],
].map(([type,targetPercent,energy,baseGoldPercent,extraWalls])=>[type,Object.freeze({type,targetPercent,energy,baseGoldPercent,extraWalls})])));
export const count=n=>Number.isSafeInteger(n)&&n>=0;
export function requireThat(ok,message){if(!ok)throw new RangeError(message);}
export function integer(n){requireThat(count(n),'Unsafe nonnegative integer');return n;}
export function add(a,b){return integer(integer(a)+integer(b));}
export function pct(n,p,ceil=false){
    integer(n);integer(p);
    const v=(BigInt(n)*BigInt(p)+(ceil?99n:0n))/100n;
    requireThat(v<=BigInt(Number.MAX_SAFE_INTEGER),'Unsafe percent');
    return Number(v);
}
export const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export function phaseNumber(p){requireThat(count(p)&&p>=1&&p<=REACTOR_RULES.finalPhase,'Invalid Reactor phase');return p;}
export function validateRoute(p,type,anomalyId=null){
    phaseNumber(p);requireThat(Object.hasOwn(ROUTES,type),'Unknown Reactor route');
    requireThat(p%3===0?type==='boss'&&ANOMALIES.includes(anomalyId):type!=='boss'&&anomalyId===null,'Invalid anomaly binding');
    requireThat(p!==1||type==='transit','First encounter must be transit');
    requireThat(type!=='quarry'||p===4,'Quarry available only at P4');
    return ROUTES[type];
}
export function canonicalBudget(p,anomalyId=null){
    phaseNumber(p);
    if(anomalyId==='photonic'){requireThat(p%3===0,'Invalid photonic phase');return p===3?10:p===6?15:20;}
    return p===1?25:20+2*p;
}
export function baseGold(p){phaseNumber(p);return p===1?45:25+5*p;}
