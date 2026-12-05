import { ROUTE_CATALOG, assertPhase, depthForPhase } from './atlasCatalog';
import { getPhotonicRules } from './anomalies';
import { ANOMALIES_DB } from '../utils/constants';
import { calculateNextTargetScore } from './scoring';

const TARGETS=Object.freeze([0,1000,2000,3000,4000,7500,14000,26000,55000,100000,175000]);
function safe(value) {
    if(typeof value==='bigint') {
        if(value<0n||value>BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Unsafe phase arithmetic');
        return Number(value);
    }
    if(!Number.isSafeInteger(value)||value<0) throw new RangeError('Unsafe phase arithmetic');
    return value;
}
const floorPercent=(value,pct)=>safe(BigInt(safe(value))*BigInt(pct)/100n);
const ceilPercent=(value,pct)=>safe((BigInt(safe(value))*BigInt(pct)+99n)/100n);

export function canonicalTarget(p) {
    assertPhase(p);
    if(p<=10) return TARGETS[p];
    // Fail quickly for extreme phase numbers: safe() throws as soon as the curve overflows.
    let target=TARGETS[10];
    for(let i=11;i<=p;i++) target=safe(calculateNextTargetScore(i,target));
    return target;
}
export function basePhaseGold(p) {
    assertPhase(p);
    return p===1?45:safe(25n+5n*BigInt(p));
}
export function canonicalMoves(p,anomalyId=null) {
    assertPhase(p);
    if(p===1) return 25;
    if(anomalyId==='photonic') return getPhotonicRules(p).moves;
    return safe(20n+2n*BigInt(p));
}
export function computePhaseSpec({p,type,anomalyId=null}) {
    assertPhase(p);
    const rule=typeof type==='string'&&Object.hasOwn(ROUTE_CATALOG,type)?ROUTE_CATALOG[type]:null;
    if(!rule) throw new RangeError('Unknown route');
    const boss=depthForPhase(p)===3;
    if(boss!==(type==='boss')||boss!==(typeof anomalyId==='string'&&anomalyId.length>0)||(!boss&&anomalyId!==null)) throw new RangeError('Invalid boss route');
    if(boss&&!ANOMALIES_DB.some(a=>a.id===anomalyId)) throw new RangeError('Unknown anomaly');
    if((p===1&&type!=='transit')||(type==='quarry'&&p!==4)) throw new RangeError('Invalid phase route');
    const canonical=canonicalTarget(p), moves=canonicalMoves(p,anomalyId), gold=basePhaseGold(p);
    const routeGold=rule.fixedGold||(Math.sign(rule.goldPercent)*Math.min(rule.goldCap,floorPercent(gold,Math.abs(rule.goldPercent)))||0);
    return Object.freeze({p,type,anomalyId,canonicalTarget:canonical,target:ceilPercent(canonical,rule.targetPercent),
        canonicalMoves:moves,moves:ceilPercent(moves,rule.movesPercent),routeGold,extraWalls:rule.extraWalls});
}
// Caller must pass ordinary reward computed with legacy quarryRoute=false and
// interest calculated from committed pre-reward gold. Does not grant anything.
export function expeditionReward({ordinaryGold,interest=0,spec}) {
    const expected=computePhaseSpec({p:spec?.p,type:spec?.type,anomalyId:spec?.anomalyId});
    if(spec.routeGold!==expected.routeGold) throw new RangeError('Invalid route reward');
    const total=BigInt(safe(ordinaryGold))+BigInt(safe(interest))+BigInt(expected.routeGold);
    return Object.freeze({ordinaryGold,interest,routeGold:expected.routeGold,totalGold:safe(total)});
}
