import {describe,it,expect} from 'vitest';
import {chooseStudyRoute,routeUtility} from './atlasPolicy';
const context={previousScore:2000,previousShots:20,shotPolicy:'intermediate'};
const node=(type,target,moves,routeGold,available=true)=>({type,id:type,available,spec:{target,moves,routeGold}});
const nodes=[node('transit',3000,30,0),node('shelter',2700,30,-20),node('overload',3450,30,20),node('drift',3000,24,22),node('quarry',3000,30,30,false)];
describe('Route study policy',()=>{
    it('never selects unavailable quarry; random is uniform over feasible nodes',()=>{
        expect([0,.25,.5,.75,.999].map(x=>chooseStudyRoute(nodes,'random',context,()=>x).type)).toEqual(['transit','shelter','overload','drift','drift']);
        expect(chooseStudyRoute(nodes,'force:quarry',context,()=>0).type).toBe('transit');
    });
    it('computes utility from actual target, moves, reward and specialist quarry penalty',()=>{
        expect(routeUtility(nodes[0],context)).toBe(100);
        expect(routeUtility(nodes[1],context)).toBeCloseTo(106.111111);
        const quarry={...nodes[4],available:true};
        expect(routeUtility(quarry,{...context,shotPolicy:'specialist'})-routeUtility(quarry,context)).toBe(7);
        expect(chooseStudyRoute(nodes,'balanced',context,()=>0).type).toBe('shelter');
    });
    it('preserves ordinary boss and baseline selection',()=>{
        const boss=[{...node('boss',3000,10,0),slot:0,id:'boss0'},{...node('boss',3000,26,0),slot:1,id:'boss1'}];
        expect(chooseStudyRoute(boss,'transit',context,()=>0).id).toBe('boss0');
        expect(chooseStudyRoute(boss,'balanced',context,()=>0).id).toBe('boss1');
    });
});
