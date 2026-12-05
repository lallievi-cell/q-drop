import {getDropVector,getGravityDir,isEntryBlocked} from '../grid';
import {applyGravityStep} from '../gravity';
import {requireThat} from './rules.js';

// Administrative recovery: no scoring, loot, relic triggers, random draws,
// hazard mutation or fusion. Preserve frozen pieces and existing hazard data.
// Shared physical gravity, with special effects deliberately disabled here.
// A later ordinary action may resolve any newly adjacent matching cubes.
const validBoard=blocks=>Array.isArray(blocks)&&blocks.length<=25&&blocks.every(b=>b&&typeof b.id==='string'&&b.id.length>0&&
    Number.isInteger(b.r)&&b.r>=0&&b.r<5&&Number.isInteger(b.c)&&b.c>=0&&b.c<5&&Number.isInteger(b.val)&&b.val>=-3&&b.val<=10&&!b.isDestroyed)&&
    new Set(blocks.map(b=>b.id)).size===blocks.length&&new Set(blocks.map(b=>b.r+':'+b.c)).size===blocks.length;
function settle(blocks,angle){
    const board=structuredClone(blocks);
    for(let i=0;i<25;i++){
        const step=applyGravityStep(board,getGravityDir(angle),{activeRelics:[],gridHazards:[],rng:()=>{throw Error('Administrative RNG');}});
        if(!step.moved)return board.map(b=>({...b,isFalling:false}));
    }
    throw Error('Administrative gravity did not settle');
}
export function planShieldPurge(blocks,angle,{gatedLane=null,forbiddenCells=[],protectedNumeric=false}={}){
    requireThat(validBoard(blocks)&&Number.isSafeInteger(angle)&&angle%90===0&&
        (gatedLane===null||Number.isInteger(gatedLane)&&gatedLane>=0&&gatedLane<5),'Invalid shield board');
    requireThat(Array.isArray(forbiddenCells)&&forbiddenCells.every(c=>Number.isInteger(c.r)&&c.r>=0&&c.r<5&&Number.isInteger(c.c)&&c.c>=0&&c.c<5),'Invalid forbidden cells');
    const landsInHole=board=>board.some(b=>(!protectedNumeric||b.val<0)&&forbiddenCells.some(c=>b.r===c.r&&b.c===c.c));
    requireThat(!landsInHole(blocks),'Occupied absorbing field');
    const lanes=[0,1,2,3,4].filter(i=>i!==gatedLane);
    const open=board=>lanes.filter(l=>!isEntryBlocked(board,angle,l));
    if(open(blocks).length)return {blocks:structuredClone(blocks),removedIds:[],hasLegalEntry:true};
    const entryCells=new Set(lanes.map(l=>{const v=getDropVector(angle,l);return (v.startR+v.dr)+':'+(v.startC+v.dc);}));
    const candidates=blocks.filter(b=>b.val>=1&&b.val<=3).sort((a,b)=>
        Number(entryCells.has(b.r+':'+b.c))-Number(entryCells.has(a.r+':'+a.c))||a.val-b.val||a.r-b.r||a.c-b.c);
    let fallback=null;
    // Prefer the smallest effective removal set; ties are stable and favor
    // entry blockers. Never delete more than three cubes, even if sealed.
    for(let n=1;n<=Math.min(3,candidates.length);n++){
        let found=null;
        const search=(start,ids)=>{
            if(ids.length===n){
                const removed=new Set(ids),remaining=blocks.filter(b=>!removed.has(b.id));
                const settled=settle(remaining,angle);
                // Administrative purge cannot trigger absorption or leave a
                // cube in a forbidden field. Defer physics to next paid action
                // when the no-effects settle would produce an illegal board.
                const next=landsInHole(settled)?structuredClone(remaining):settled;
                const result={blocks:next,removedIds:[...ids],hasLegalEntry:open(next).length>0};
                if(result.hasLegalEntry){found=result;return;}
                if(!fallback||result.removedIds.length>fallback.removedIds.length)fallback=result;
                return;
            }
            for(let i=start;i<=candidates.length-(n-ids.length)&&!found;i++)search(i+1,[...ids,candidates[i].id]);
        };
        search(0,[]);
        if(found)return found;
    }
    return fallback??{blocks:structuredClone(blocks),removedIds:[],hasLegalEntry:false};
}
