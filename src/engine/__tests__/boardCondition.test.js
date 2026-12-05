import {describe,it,expect} from 'vitest';
import {describeBoardCondition} from '../boardCondition';
describe('Inherited board instrument',()=>{
    it('reports real occupied cells and physical entrances at every rotation',()=>{
        const blocks=[{r:0,c:0,val:1},{r:2,c:1,val:-2},{r:4,c:4,val:2},{r:0,c:1,val:9,isDestroyed:true}];
        const copy=structuredClone(blocks);
        for(const angle of [0,90,180,270,-90,450]){
            const c=describeBoardCondition(blocks,angle);
            expect(c.occupied).toBe(3);expect(c.walls).toBe(1);expect(c.total).toBe(25);expect(c.openEntries).toBe(4);
            expect(c.cells.slice(0,5).map(x=>x==='empty')).toEqual(c.entries);
        }
        expect(blocks).toEqual(copy);
    });
    it('does not imply a full board is guaranteed to remain sealed after cleanup',()=>{
        const b=Array.from({length:25},(_,i)=>({r:Math.floor(i/5),c:i%5,val:1}));
        expect(describeBoardCondition(b,0)).toMatchObject({occupied:25,openEntries:0});
        expect(describeBoardCondition([],0)).toMatchObject({occupied:0,openEntries:5});
    });
});
