// GDD V2 bounded gold budgets. Count offered rewards before the separate
// portal cap, so a denied payout cannot reset a per-phase budget.
export const scavengerCap=level=>[0,20,35,45][level];
export const bulldozerCap=level=>[0,45,60,75][level];
export function scavengerRoll(level,credited,rng,{opening=false,overrun=false}={}){
    if(!level||opening)return {gold:0,fragment:0};
    const success=rng()<(level===1?.2:.4);
    if(!success)return {gold:0,fragment:0};
    // Preserve rolls even if the gold/fragment budget is exhausted.
    const fragment=level===3&&rng()<.1?1:0;
    return {gold:Math.min(level===3?15:5,Math.max(0,scavengerCap(level)-credited)),fragment:overrun?0:fragment};
}
export function bulldozerReward(level,credited,destroyed,source,{opening=false}={}){
    // Only shared real wall strikes are admitted. Direct laser, singularity,
    // corrosion, combustion and administrative cleanup do not pay.
    if(!level||opening||!['fusion','breach_bit'].includes(source))return {gold:0,spawn:false};
    const amount=destroyed?15:level>=2?5:0;
    return {gold:Math.min(amount,Math.max(0,bulldozerCap(level)-credited)),spawn:destroyed&&level===3};
}


// Additive to Catalyst's base score layer, before streak/run/anomaly.
export function pressureBonus(level,occupied){
    if(!level)return 0;
    return Math.min([0,5,7.5,10][level],Math.max(0,occupied-(level===1?15:12))*[0,.5,.75,1][level]);
}
