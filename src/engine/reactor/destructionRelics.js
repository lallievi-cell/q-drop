// Revival is restricted to original numeric fusion casualties. The
// caller owns the per-action attempted-ID set and durable phase budget.
export const phoenixCap=level=>[0,2,3,4][level];
export function phoenixValue(level,value,rng){
    if(!level||value<=0)return null;
    if(level<3&&rng()>=[0,.3,.6][level])return null;
    if(level===3&&value>=8)return value;
    return level>=2&&rng()<.5?2:1;
}
export function apocalypseDue(level,combo,used,credited,launching){
    return level>0&&launching&&combo>=6&&!used&&credited<2;
}
// Apply only after the selected groups resolve, with no second wave
// of compensation from the devastation itself. Permanent cells survive.
export function apocalypseTargets(blocks,fields,level,permanent){
    return {remove:blocks.filter(b=>!b.isDestroyed&&(b.val===1||b.val===2)),
        thaw:level===3?blocks.filter(b=>!b.isDestroyed&&b.isFrozen):[],
        seal:level===3?fields.filter(f=>!permanent.some(p=>p.r===f.r&&p.c===f.c&&p.type===f.type)):[]};
}


// A piece that entered the action on the board, or via a genuine launch,
// can revive once. Synthetic material created during the action cannot
// bootstrap its own revival budget, including a surviving mirror descendant.
export function phoenixEligible(block,originals,attempted,cloneLineage){
    return block.val>0&&originals.has(block.id)&&!attempted.has(block.id)&&!cloneLineage.has(block.id);
}
