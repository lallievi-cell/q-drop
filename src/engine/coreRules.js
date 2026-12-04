import { getConfiguration, getBaseConfiguration } from './coreConfigurations';

const overrides = Object.freeze({
    synthesis: { scoreMode: 'synthesis' },
    resonance: { scoreMode: 'resonance' },
    frequency: { precisionBase: 2, precisionCooldown: 2 },
    compression: { precisionBase: 4, precisionCooldown: 4 },
    geometer: { beaconMode: 'refund', beaconRefundEvery:3, beaconRefundCap:1 },
    explorer: { beaconMode: 'promote' },
    recycler: { starterBulldozer: false, initialWalls: [[4,2]], wallGold:12, wallGoldCap:36 },
    titan: { starterBulldozer: false, initialWalls: [[4,1],[4,3]], extraWalls:0, impact:true },
    inversion: { rotationDelta:180, scoreMode:'inversion' },
    pendulum: { rotationInterval:2, alternatingInterval:true, comboMode:'pendulum', rotationRefund:true, rotationRefundCap:2 },
    investor: { newPricePercent:80, upgradePricePercent:80, interestPercent:15, interestCap:35, resaleCap:true },
    transmuter: { newPricePercent:100, upgradePricePercent:60, resaleCap:true },
});
export function resolveCoreRules(coreId, configurationId = getBaseConfiguration(coreId)?.id) {
    const config = getConfiguration(configurationId);
    if (!config || config.coreId !== coreId) throw new RangeError('Invalid core configuration');
    const caliber = coreId === 'core_caliber', chaotic = coreId === 'core_chaotic', greedy = coreId === 'core_greedy';
    return Object.freeze({
        coreId, configurationId:config.id, original:config.original,
        scoreMode:'ordinary', precisionBase:caliber?3:0, precisionCooldown:3,
        initialReserve:caliber?2:null, initialLaser:!caliber, initialJoker:coreId!=='core_cartographer',
        beaconMode:coreId==='core_cartographer'?'laser':'none',
        starterBulldozer:coreId==='core_heavy', initialWalls:Object.freeze([]), extraWalls:0, impact:false,
        wallGold:0, wallGoldCap:0, beaconRefundEvery:2, beaconRefundCap:2, rotationRefundCap:2, rotationInterval:chaotic?3:5, alternatingInterval:false, rotationDelta:null,
        comboMode:chaotic?'always':'none', rotationRefund:false,
        newPricePercent:greedy?70:100, upgradePricePercent:greedy?70:100, interestPercent:0, interestCap:0, resaleCap:false,
        ...overrides[config.name],
    });
}
export function getPrecisionRules(rules, chuckLevel = 0) {
    const level = Number.isInteger(chuckLevel) ? Math.max(0,Math.min(3,chuckLevel)) : 0;
    return { limit:rules.coreId==='core_caliber'?rules.precisionBase+level:level?1+level:0, cooldown:rules.precisionCooldown };
}
// P0 is the existing, fully multiplied score contribution, not base block points.
export function fusionPercent(rules, fusion, wave = 1, rotation = false) {
    if (rules.scoreMode==='synthesis') {
        const group = fusion?.group || [];
        if (fusion?.isSequential || fusion?.isAssimilation || fusion?.isPrecision || !group.length
            || !group.every(block => block.val>0 && block.val===group[0].val)) return 100;
        return group.length>=6?140:group.length===5?130:group.length===4?120:95;
    }
    if (rules.scoreMode==='resonance') return wave>=3?150:wave===2?130:95;
    if (rules.scoreMode==='inversion') return rotation?100:95;
    return 100;
}
export function applyConfigurationScore(points, rules, fusion, wave, rotation) {
    const percent = fusionPercent(rules,fusion,wave,rotation);
    return percent===100?points:Math.floor(points*percent/100);
}
export function rotationInterval(rules, relics=[], anomaly=null, intervalIndex=0) {
    const timeWarp = relics.find(r=>r.id==='time_warp');
    if(anomaly?.id==='kinetic') return {moves:timeWarp?.level===3?5:2, overridden:true, short:false};
    if(timeWarp) return {moves:timeWarp.level>=2?8:6, overridden:true, short:false};
    const moves = rules.alternatingInterval && intervalIndex%2===1?5:rules.rotationInterval;
    return {moves,overridden:false,short:rules.alternatingInterval&&moves===2};
}
export function comboOffset(rules, rotation=false) {
    return rules.comboMode==='pendulum'?(rotation?2:1):rules.comboMode==='always'?1:0;
}
export function grossConfigurationPrice(baseCost,acquiredLevel,original=true){
    if(acquiredLevel===2)return original?Math.ceil(baseCost*1.5):Math.ceil(baseCost*3/2);
    if(acquiredLevel===3)return original?Math.ceil(baseCost*2.2):Math.ceil(baseCost*11/5);
    return baseCost;
}
export function configurationPrice(baseCost, acquiredLevel, rules) {
    // Preserve legacy multiplication order and rounding for original cores.
    if(rules.original) return rules.coreId==='core_greedy'?Math.ceil(baseCost*.7):baseCost;
    return Math.ceil(baseCost*(acquiredLevel===1?rules.newPricePercent:rules.upgradePricePercent)/100);
}
export function phaseInterest(gold, rules) {
    return Math.min(rules.interestCap,Math.floor(Math.max(0,gold)*rules.interestPercent/100));
}
export function cappedResale(legacyPrice, paidPrice, rules) {
    return rules.resaleCap?Math.min(legacyPrice,Math.floor(Math.max(0,paidPrice||0)/2)):legacyPrice;
}
