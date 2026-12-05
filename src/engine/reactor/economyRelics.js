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
// Keep strike rewards separate from removal by gadgets or terrain.
export const wallStrikeSource=source=>['fusion','breach_bit','magnet'].includes(source);
export function wallDestructionPolicy(source,{kind,overrun=false}={}){
    const action=kind==='launch'||kind==='gadget';
    const real=wallStrikeSource(source)||['combustion_engine','singularity','sniper','quake','unstable_core','laser','blackhole','corrosive'].includes(source);
    return {crusher:action&&real&&!overrun,catalyst:kind==='launch'&&wallStrikeSource(source),fragment:action&&wallStrikeSource(source)&&!overrun};
}
export function bulldozerReward(level,credited,destroyed,source,{opening=false}={}){
    // Only shared real wall strikes are admitted. Direct laser, singularity,
    // corrosion, combustion and administrative cleanup do not pay.
    if(!level||opening||!wallStrikeSource(source))return {gold:0,spawn:false};
    const amount=destroyed?15:level>=2?5:0;
    return {gold:Math.min(amount,Math.max(0,bulldozerCap(level)-credited)),spawn:destroyed&&level===3};
}


// Additive to Catalyst's base score layer, before streak/run/anomaly.
export function pressureBonus(level,occupied){
    if(!level)return 0;
    return Math.min([0,5,7.5,10][level],Math.max(0,occupied-(level===1?15:12))*[0,.5,.75,1][level]);
}


// Snapshot money and energy before the action. Never recompute from
// intra-action gold, refunds or a temporarily opened extraction portal.
export function capitalistBonus(level,wallet){
    return Math.min([0,2,4,6][level],Math.floor(wallet/40)*[0,.1,.2,.3][level]);
}
export function lastBreathFactor(level,energy,{launching=false,overrun=false}={}){
    if(!level||!launching||overrun||energy<1||energy>5)return 1;
    if(level===3&&energy===1)return 4;
    if(energy<=3&&level>=2)return level===3?3:2.5;
    return level===1?1.5:2;
}
export const resonanceCap=level=>[0,30,50,50][level];
// Qualification is a real wave, not an amplified combo counter. Gold is
// separately latched once per action; a later hotzone may qualify for F.
export function resonanceReward(level,wave,credited,{opening=false,overrun=false,paid=false,heated=false,fragmentPaid=false}={}){
    if(!level||opening||wave<3)return {gold:0,fragment:0};
    return {gold:paid?0:Math.min(level===1?10:25,Math.max(0,resonanceCap(level)-credited)),
        fragment:Number(level===3&&heated&&!overrun&&!fragmentPaid)};
}
