import {describe,it,expect} from 'vitest';
import {planShieldPurge} from '../shieldPurge.js';
import {isEntryBlocked} from '../../grid';
const full=(value=-1)=>Array.from({length:25},(_,i)=>({id:'b'+i,r:Math.floor(i/5),c:i%5,val:value}));
describe('Administrative shield recovery',()=>{
    it('opens a real lane with the smallest deterministic removal and does not mutate input',()=>{
        const b=full(4);b[0].val=1;b[4].val=2;b[8].val=3;
        const snapshot=structuredClone(b);
        const plan=planShieldPurge(b,0);
        expect(plan.removedIds).toEqual(['b0']);expect(plan.hasLegalEntry).toBe(true);
        expect(isEntryBlocked(plan.blocks,0,0)).toBe(false);expect(b).toEqual(snapshot);
        expect(planShieldPurge(b,0)).toEqual(plan);
        expect(plan.blocks.every(x=>x.val===b.find(y=>y.id===x.id).val)).toBe(true);
    });
    it('does not claim a gated lane as a recovery and honors orientation',()=>{
        const b=full(4);b[0].val=1;b[4].val=2;
        expect(planShieldPurge(b,0,{gatedLane:0}).removedIds).toEqual(['b4']);
        expect(planShieldPurge(b,180).hasLegalEntry).toBe(true);
    });
    it('fails safely on wall-only boards and never removes more than three low pieces',()=>{
        expect(planShieldPurge(full(),0)).toMatchObject({removedIds:[],hasLegalEntry:false});
        const b=full(4);for(let i=0;i<5;i++){b[i].isFrozen=true;b[i+5].val=1;}
        const r=planShieldPurge(b,0);expect(r.removedIds.length).toBe(3);expect(r.hasLegalEntry).toBe(false);
        expect(r.blocks.filter(x=>x.isFrozen)).toHaveLength(5);
    });
    it('does nothing to an already open board and rejects duplicate cells',()=>{
        const b=[{id:'one',r:4,c:0,val:1}];
        expect(planShieldPurge(b,0)).toMatchObject({blocks:b,removedIds:[],hasLegalEntry:true});
        expect(()=>planShieldPurge([...b,{...b[0],id:'two'}],0)).toThrow();
    });
});
