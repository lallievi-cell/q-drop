import {shuffleArray} from '../prng';
// Explicit single-level rare ownership and actual target eligibility.
export const RARE_IDS=Object.freeze(['unstable_core','temporal_echo','entropic_shield','supernova','wormhole','big_bang','time_stasis','controlled_paradox','ritual_sacrifice']);
export const admittedRareActives=relics=>relics.filter(r=>['unstable_core','supernova','wormhole','big_bang','time_stasis'].includes(r.id)).map(r=>r.id).sort();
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


const hole=(fields,p)=>fields.some(f=>f.type==='blackhole'&&f.r===p.r&&f.c===p.c);
export function wormholePair(blocks,fields,first,second){
    const a=blocks.find(b=>!b.isDestroyed&&b.id===first),b=blocks.find(b=>!b.isDestroyed&&b.id===second);
    if(!a||!b||a===b||a.val<0&&hole(fields,b)||b.val<0&&hole(fields,a))return null;
    return [a,b];
}
export function swapWormhole(blocks,fields,first,second){
    const pair=wormholePair(blocks,fields,first,second);if(!pair)return null;
    const [a,b]=pair,from={r:a.r,c:a.c},to={r:b.r,c:b.c};
    Object.assign(a,to);Object.assign(b,from);
    return {type:'exchange',...from,ids:[a.id,b.id],values:{toR:to.r,toC:to.c,relic:'wormhole'}};
}
// Occupied cells only, stable canonical order, no new pieces. Repair a
// shuffled wall assigned to a protected hole by exchanging destinations
// with the first nonwall assigned to a safe cell. Such a partner exists
// because the input board itself obeyed this invariant.
export function shuffleOccupied(blocks,fields,rng){
    const alive=blocks.filter(b=>!b.isDestroyed).sort((a,b)=>a.r-b.r||a.c-b.c||a.id.localeCompare(b.id));
    if(alive.length<2)return [];
    const positions=shuffleArray(alive.map(b=>({r:b.r,c:b.c})),rng);
    for(let i=0;i<alive.length;i++){
        if(alive[i].val>=0||!hole(fields,positions[i]))continue;
        const j=alive.findIndex((b,k)=>b.val>=0&&!hole(fields,positions[k]));
        if(j<0)throw Error('No safe shuffle permutation');
        [positions[i],positions[j]]=[positions[j],positions[i]];
    }
    const moved=[];
    alive.forEach((b,i)=>{if(b.r!==positions[i].r||b.c!==positions[i].c)moved.push(b.id);Object.assign(b,positions[i]);});
    return moved;
}
