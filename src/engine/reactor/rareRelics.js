// Explicit single-level rare ownership and actual target eligibility.
export const RARE_IDS=Object.freeze(['unstable_core','temporal_echo','entropic_shield','supernova','wormhole','big_bang','time_stasis','controlled_paradox','ritual_sacrifice']);
export const admittedRareActives=relics=>relics.filter(r=>['unstable_core','supernova'].includes(r.id)).map(r=>r.id).sort();
export const hasControlledParadox=relics=>relics.some(r=>r.id==='controlled_paradox');
export function blastTargets(blocks,r,c){
    return blocks.filter(b=>!b.isDestroyed&&Math.abs(b.r-r)<=1&&Math.abs(b.c-c)<=1&&(b.val<0||b.val>=1&&b.val<=4))
        .sort((a,b)=>a.r-b.r||a.c-b.c||a.id.localeCompare(b.id));
}


export const supernovaTargets=blocks=>blocks.filter(b=>!b.isDestroyed&&b.val>=1&&b.val<10);
// Stable tie pool and one board RNG draw, only on actual material.
export function ritualTarget(blocks,rng){
    const alive=blocks.filter(b=>!b.isDestroyed&&b.val>0);
    if(!alive.length)return null;
    const min=Math.min(...alive.map(b=>b.val));
    const pool=alive.filter(b=>b.val===min).sort((a,b)=>a.r-b.r||a.c-b.c||a.id.localeCompare(b.id));
    return pool[Math.floor(rng()*pool.length)];
}
export function ritualNeighbors(blocks,target){
    return blocks.filter(b=>!b.isDestroyed&&b.val>=1&&b.val<=6&&Math.abs(b.r-target.r)+Math.abs(b.c-target.c)===1);
}
