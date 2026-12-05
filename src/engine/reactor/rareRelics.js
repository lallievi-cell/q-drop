// Explicit single-level rare ownership and actual target eligibility.
export const RARE_IDS=Object.freeze(['unstable_core','temporal_echo','entropic_shield','supernova','wormhole','big_bang','time_stasis','controlled_paradox','ritual_sacrifice']);
export const admittedRareActives=relics=>relics.filter(r=>r.id==='unstable_core').map(r=>r.id);
export const hasControlledParadox=relics=>relics.some(r=>r.id==='controlled_paradox');
export function blastTargets(blocks,r,c){
    return blocks.filter(b=>!b.isDestroyed&&Math.abs(b.r-r)<=1&&Math.abs(b.c-c)<=1&&(b.val<0||b.val>=1&&b.val<=4))
        .sort((a,b)=>a.r-b.r||a.c-b.c||a.id.localeCompare(b.id));
}
