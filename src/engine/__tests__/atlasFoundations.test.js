import { describe, expect, it } from 'vitest';
import { canonicalNode, generateSectorGraph, availableNodes, bindBossOffer, validateGraph } from '../atlasGraph';
import { themeForPhase } from '../atlasCatalog';
import { canonicalTarget, computePhaseSpec, expeditionReward } from '../routeRules';
import { calculateNextTargetScore, calculatePhaseReward } from '../scoring';

describe('Quantum Atlas deterministic foundations',()=>{
    it('matches sector and arena theme boundaries',()=>{
        expect([1,3,4,6,7,9,10,12,13].map(themeForPhase)).toEqual(['fracture','fracture','forge','forge','probability','probability','entropy','entropy','fracture']);
    });
    it('keeps phase 1 unique, P4 quarry guaranteed, boss choices explicit',()=>{
        const a=generateSectorGraph('QD-TEST',1), b=generateSectorGraph('QD-TEST',2);
        expect(a.rows.map(r=>r.length)).toEqual([1,3,2]);
        expect(b.rows[0].map(n=>n.type)).toEqual(['quarry','transit',expect.stringMatching(/shelter|overload|drift/)]);
        expect(bindBossOffer(a.rows[2],['kinetic','gatekeeper'],['kinetic','gatekeeper']).map(n=>n.anomalyId)).toEqual(['kinetic','gatekeeper']);
        expect(()=>bindBossOffer(a.rows[2],['kinetic','kinetic'],['kinetic'])).toThrow();
        expect(()=>bindBossOffer(a.rows[2],['fake','kinetic'],['kinetic'])).toThrow();
    });
    it('rejects tampering and unsupported versions',()=>{
        const g=generateSectorGraph('QD-TEST',3);
        expect(validateGraph('QD-TEST',g)).toBe(true);
        expect(validateGraph('QD-TEST',{...g,edges:[]})).toBe(false);
        expect(()=>generateSectorGraph('QD-TEST',1,2)).toThrow();
        expect(()=>generateSectorGraph('QD-TEST',0)).toThrow();
        expect(()=>generateSectorGraph('',1)).toThrow();
        expect(canonicalNode('QD-TEST',7,'made-up')).toBeNull();
    });
    it('only offers reachable next nodes, gates quarry and permits return to center',()=>{
        const boss=generateSectorGraph('QD-TEST',1).rows[2][0];
        const denied=availableNodes({seed:'QD-TEST',phase:3,currentId:boss.id});
        expect(denied[0]).toMatchObject({type:'quarry',available:false,reason:'quarry-space'});
        const granted=availableNodes({seed:'QD-TEST',phase:3,currentId:boss.id,quarryFeasible:true});
        expect(granted.every(n=>n.available)).toBe(true);
        const next=availableNodes({seed:'QD-TEST',phase:4,currentId:granted[0].id});
        expect(next.map(n=>n.available)).toEqual([true,true,false]);
        expect(()=>availableNodes({seed:'QD-TEST',phase:4,currentId:boss.id})).toThrow();
    });
    it('100,000 deterministic sector samples have unique nodes, canonical center and paths to bosses',()=>{
        let failures=0;
        const pairs=new Set();
        for(let i=0;i<100000;i++){
            const seed='QD-PROP-'+i,sector=i%97+1;
            const graph=generateSectorGraph(seed,sector);
            const nodes=graph.rows.flat(),ids=new Set(nodes.map(n=>n.id));
            if(ids.size!==nodes.length||!validateGraph(seed,graph)) failures++;
            for(const row of graph.rows.slice(0,2)){
                const center=row.find(n=>n.lane===0);
                if(!center||center.type!=='transit'||new Set(row.map(n=>n.type)).size!==row.length) failures++;
                if(row.length===3&&row[0].p!==4) pairs.add(row[0].type+'|'+row[2].type);
                for(const node of row) if(!graph.edges.some(([a])=>a===node.id)) failures++;
            }
            if(graph.edges.some(([a,b])=>!ids.has(a)||!ids.has(b))) failures++;
            if(graph.rows[2].some(n=>!graph.edges.some(([,b])=>b===n.id))) failures++;
        }
        expect(failures).toBe(0);
        expect(pairs.size).toBe(6);
    },60000);
});
describe('candidate route arithmetic',()=>{
    it('matches canonical legacy curve through representative deep phases',()=>{
        let prior=0;
        for(let p=1;p<=61;p++){
            prior=calculateNextTargetScore(p,prior);
            expect(canonicalTarget(p)).toBe(prior);
        }
        expect(canonicalTarget(11)).toBe(330000);
        expect(canonicalTarget(12)).toBe(578000);
        expect(canonicalTarget(13)).toBe(974800);
        expect(()=>canonicalTarget(100000)).toThrow(/Unsafe/);
    });
    it.each([
        ['transit',4000,28,0,0],['shelter',3600,28,-22,0],
        ['overload',4600,28,18,0],['drift',4000,23,20,0],['quarry',4000,28,30,2],
    ])('phase four %s exact integer math',(type,target,moves,routeGold,extraWalls)=>{
        expect(computePhaseSpec({p:4,type})).toMatchObject({target,moves,routeGold,extraWalls});
    });
    it('canonical progression ignores prior route target, boss rules unchanged',()=>{
        expect(computePhaseSpec({p:10,type:'overload'}).target).toBe(201250);
        expect(computePhaseSpec({p:11,type:'transit'}).target).toBe(330000);
        for(const [p,moves] of [[3,10],[6,15],[9,20],[12,20]]) expect(computePhaseSpec({p,type:'boss',anomalyId:'photonic'})).toMatchObject({moves,routeGold:0});
        expect(computePhaseSpec({p:1,type:'transit'}).moves).toBe(25);
    });
    it('rejects invalid phase routes, caps rewards and adds quarry once',()=>{
        for(const args of [{p:1,type:'drift'},{p:5,type:'quarry'},{p:3,type:'shelter'},{p:4,type:'boss',anomalyId:'kinetic'},{p:3,type:'boss'},{p:3,type:'boss',anomalyId:'fake'},{p:4,type:'transit',anomalyId:'kinetic'},{p:4,type:'toString'}]) expect(()=>computePhaseSpec(args)).toThrow();
        expect(computePhaseSpec({p:20,type:'overload'}).routeGold).toBe(45);
        expect(computePhaseSpec({p:20,type:'shelter'}).routeGold).toBe(-30);
        const legacy={phase:4,currentScore:4000,currentTargetScore:4000,movesLeft:5,selectedCore:'core_greedy',activeRelics:[],gadgetsCount:2};
        const ordinaryGold=calculatePhaseReward({...legacy,quarryRoute:false}).totalEarned;
        const spec=computePhaseSpec({p:4,type:'quarry'});
        expect(expeditionReward({ordinaryGold,interest:12,spec}).totalGold).toBe(calculatePhaseReward({...legacy,quarryRoute:true}).totalEarned+12);
        expect(()=>expeditionReward({ordinaryGold,spec:{...spec,routeGold:60}})).toThrow();
    });
});
