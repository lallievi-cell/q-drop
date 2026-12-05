import {describe,it,expect} from 'vitest';
import {permanentThermal,thermalReward,thermalFusion,planTerrain,validTerrain} from '../terrain.js';
import {pressureBonus} from '../economyRelics.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft} from '../saveDraft.js';
import {createSeededRng} from '../../prng';
const fresh=relics=>createInitialReactorDraft({runId:'thermal-pressure',seed:'thermal-pressure',relics});
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const prepare=(db,s,lane)=>{const r=initializeDraft(db,s);expect(r.ok).toBe(true);const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:{kind:'launch',lane,rotation:null}});expect(p.ok).toBe(true);return p;};
const resolve=(s,lane)=>{const p=prepare(storage(),s,lane);return resolveReactorBoard(p.snapshot,p.snapshot.pending.command);};
describe('Thermal Core and Extreme Pressure',()=>{
    it('derives permanent center/corners, prevents overlap in all phase plans, and never mutates permanent input',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'thermal_core',level:lv}]),permanent=permanentThermal(lv),before=JSON.stringify(permanent);
            expect(s.board.fields).toEqual(permanent);expect(permanent.length).toBe(lv===3?5:1);
            for(let phase=1;phase<=12;phase++)for(let seed=0;seed<20;seed++){
                const fields=planTerrain([],phase,createSeededRng('thermal-'+seed),permanent).fields;
                expect(validTerrain(fields)).toBe(true);expect(fields.slice(0,permanent.length)).toEqual(permanent);
            }
            expect(JSON.stringify(permanent)).toBe(before);
            s.board.fields=[];expect(validDraft(s)).toBe(false);
        }
    });
    it('preserves ordinary thermal gold, caps relic gold separately and excludes opening farming',()=>{
        const group=[cube('a',2,2,1),cube('b',4,0,1),cube('c',4,1,1)];
        const fields=[...permanentThermal(3),{type:'hotzone',r:4,c:1}];
        const heat=thermalFusion(group,fields);expect(heat.factor).toBe(13);
        expect(thermalReward(heat,3,65)).toEqual({gold:15,relicGold:5,heatedByRelic:true});
        expect(thermalReward(heat,3,70)).toEqual({gold:10,relicGold:0,heatedByRelic:true});
        expect(thermalReward(heat,3,0,{opening:true})).toEqual({gold:10,relicGold:0,heatedByRelic:true});
    });
    it('pays genuine center fusion at L2 with thermal gold cap, keeps fields across actual rotation',()=>{
        const s=fresh([{id:'thermal_core',level:2}]);s.board.thermalGold=45;
        // Hold the center-row match in place with nonmatching supports.
        s.board.blocks=[cube('a',2,1,1),cube('b',2,2,1),cube('w1',3,1,-3),cube('w2',4,1,-3),cube('w3',3,2,-3),cube('w4',4,2,-3),cube('w5',3,3,-3),cube('w6',4,3,-3)];
        const r=resolve(s,3);expect(r.evidence.score).toBe(375);expect(r.evidence.eventGold).toBe(5);expect(r.board.thermalGold).toBe(50);
        const t=fresh([{id:'thermal_core',level:3}]);t.board.rotationRemaining=1;t.board.nextRotationDelta=90;
        const db=storage(),p=prepare(db,t,2),done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
        expect(done.ok).toBe(true);expect(done.snapshot.board.angle).toBe(90);expect(done.snapshot.board.fields).toEqual(permanentThermal(3));
    });
    it('uses the exact V2 additive density factors and thresholds',()=>{
        expect([15,16,25].map(n=>pressureBonus(1,n))).toEqual([0,.5,5]);
        expect([12,13,22,25].map(n=>pressureBonus(2,n))).toEqual([0,.75,7.5,7.5]);
        expect([12,13,22,25].map(n=>pressureBonus(3,n))).toEqual([0,1,10,10]);
    });
    it('credits one real dense launch refund through shared ledger, not on a nonfusion',()=>{
        const s=fresh([{id:'extreme_pressure',level:3}]);
        // 22 occupied: all walls except two equal cubes. The launch fills a
        // third free cell and completes a horizontal match at row 1.
        for(let r=1;r<5;r++)for(let c=0;c<5;c++)if(!(r===1&&c===2))s.board.blocks.push(cube('b'+r+'-'+c,r,c,r===1&&[0,1].includes(c)?1:-3));
        s.board.blocks.push(cube('top0',0,0,-3),cube('top1',0,1,-3),cube('top4',0,4,-3));
        expect(s.board.blocks.length).toBe(22);
        const db=storage(),p=prepare(db,s,2),r=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
        expect(r.events.find(e=>e.type==='fusion').points).toBe(825);
        expect(r.evidence.proposals.filter(x=>x.sourceId==='extreme_pressure')).toHaveLength(1);
        const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
        expect(done.ok).toBe(true);expect(done.snapshot.encounter.energy.refundBySource.extreme_pressure).toBe(1);
        s.board.nextPiece=2;const quiet=resolve(s,2);expect(quiet.evidence.proposals.filter(x=>x.sourceId==='extreme_pressure')).toHaveLength(0);
    });
});
