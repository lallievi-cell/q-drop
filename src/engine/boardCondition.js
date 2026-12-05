import { GRID_SIZE } from '../utils/constants';
import { buildGrid, getDropVector, mapVisualToBoardCoords } from './grid';

// Public information only: inspect the present board, never the RNG or
// future prepared board. The visual orientation follows the real launch rail.
export function describeBoardCondition(blocks,angle){
    if(!Array.isArray(blocks)||!Number.isSafeInteger(angle)||angle%90!==0)throw new RangeError('Invalid board condition');
    const grid=buildGrid(blocks);
    const cells=Array.from({length:GRID_SIZE*GRID_SIZE},(_,i)=>{
        const {r,c}=mapVisualToBoardCoords(i%GRID_SIZE,Math.floor(i/GRID_SIZE),angle);
        const b=grid[r][c];
        return b?(b.val<0?'wall':'piece'):'empty';
    });
    const entries=Array.from({length:GRID_SIZE},(_,lane)=>{
        const {startR,startC,dr,dc}=getDropVector(angle,lane);
        return grid[startR+dr][startC+dc]===null;
    });
    const occupied=cells.filter(c=>c!=='empty').length;
    const walls=cells.filter(c=>c==='wall').length;
    return Object.freeze({cells:Object.freeze(cells),entries:Object.freeze(entries),occupied,walls,
        total:GRID_SIZE*GRID_SIZE,openEntries:entries.filter(Boolean).length,totalEntries:GRID_SIZE});
}
