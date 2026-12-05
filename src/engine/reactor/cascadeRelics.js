// Explicit V2 thresholds, no random draws for ineligible actions.
export function condensatoreRoll(level,size,rng){
    if(!level||size<4)return false;
    if(level===3&&size>=6)return true;
    return rng()<(level===1?.15:.30);
}
export const comboIncrement=level=>[1,2,3,3][level];
export function metronomeEnd(streak,productive,level,used){
    if(productive)return {streak:streak+1,used,shield:false};
    if(level===3&&streak>0&&!used)return {streak,used:true,shield:true};
    return {streak:streak>1?Math.floor(streak/2):0,used,shield:false};
}
// White-hole effect at actual wave five, once per paid action. A temporary
// optical emission, not a persistent terrain tile. Never seed a black hole.
export function cascadeEmission(blocks,fields,wave,level,rng){
    if(level!==3||wave!==5)return null;
    const free=[];
    for(let r=0;r<5;r++)for(let c=0;c<5;c++){
        if(!blocks.some(b=>!b.isDestroyed&&b.r===r&&b.c===c)&&!fields.some(f=>f.type==='blackhole'&&f.r===r&&f.c===c))free.push({r,c});
    }
    return free.length?free[Math.floor(rng()*free.length)]:null;
}
