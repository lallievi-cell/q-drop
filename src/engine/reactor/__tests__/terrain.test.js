import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft,DRAFT_KEY} from '../saveDraft.js';
import {validTerrain,planThermalFields} from '../terrain.js';
import {createSeededRng} from '../../prng';
const fresh=()=>createInitialReactorDraft({runId:'terrain-test',seed:'terrain-test'});
const block=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
function db(){const m=new Map();let fail=false;return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');m.set(k,v);},fail:v=>{fail=v;}};}
const command={kind:'launch',lane:2,rotation:null};
function pending(s,storage){const r=initializeDraft(storage,s);expect(r.ok).toBe(true);const p=stageDraft(storage,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});expect(p.ok).toBe(true);return p;}
const commit=(d,p)=>commitDraft(d,{expectedRaw:p.raw,resolve:resolveReactorBoard});
describe('Restricted original board terrain',()=>{
    it('validates exact board-space fields, rejects duplicates, unsupported types and coordinates',()=>{
        expect(validTerrain([{type:'hotzone',r:4,c:0},{type:'stasis',r:4,c:1}])).toBe(true);
        for(const fields of [[{type:'hotzone',r:5,c:0}],[{type:'nebula',r:0,c:0}],[{type:'hotzone',r:0,c:0,permanent:true}],[{type:'hotzone',r:0,c:0},{type:'stasis',r:0,c:0}]]){
            expect(validTerrain(fields)).toBe(false);const s=fresh();s.board.fields=fields;expect(validDraft(s)).toBe(false);
        }
    });
    it('uses the original additive thermal factor, original center preference and +10 gold per heated cell',()=>{
        for(const n of [0,1,2]){
            const s=fresh();s.board.blocks=[block('a',4,0,1),block('b',4,1,1)];
            s.board.fields=Array.from({length:n},(_,c)=>({type:'hotzone',r:4,c}));
            const d=db(),p=pending(s,d),result=resolveReactorBoard(p.snapshot,command);
            expect(result.evidence.score).toBe(75*(1+4*n));expect(result.evidence.eventGold).toBe(10*n);
            if(n)expect(result.board.blocks[0]).toMatchObject({id:'a',r:4,c:0,val:2});
            const done=commit(d,p);expect(done.ok).toBe(true);expect(done.snapshot.board.fields).toEqual(s.board.fields);
            expect(done.snapshot.encounter.wallet).toBe(10*n);expect(done.snapshot.encounter.energy.spent).toBe(1);
        }
    });
    it('excludes a stasis occupant from fusion, including a Joker neighbor; no fake score or refund',()=>{
        const s=fresh();s.board.blocks=[block('a',4,0,1),block('b',4,1,0)];
        s.board.fields=[{type:'stasis',r:4,c:1}];
        const d=db(),p=pending(s,d),done=commit(d,p);
        expect(done.ok).toBe(true);expect(done.snapshot.encounter.score).toBe(0);
        expect(done.snapshot.board.blocks).toHaveLength(3);expect(done.snapshot.encounter.energy.spent).toBe(1);
    });
    it('replays a heated fusion after storage failure byte-for-byte, never pays twice',()=>{
        const s=fresh();s.board.blocks=[block('a',4,0,1),block('b',4,1,1)];s.board.fields=[{type:'hotzone',r:4,c:0}];
        const a=db(),b=db(),pa=pending(s,a),pb=pending(s,b),expected=commit(a,pa);
        expect(expected.ok).toBe(true);b.fail(true);expect(commit(b,pb).error).toBe('storage-write');b.fail(false);
        expect(b.getItem(DRAFT_KEY)).toBe(pb.raw);expect(commit(b,readDraft(b)).raw).toBe(expected.raw);
        expect(commit(b,pb).error).toBe('stale-draft');
    });
    it('plans only free distinct cells with seeded repeatability and original P2/P3 bounds',()=>{
        const blocks=[block('a',2,2,1)];
        for(const phase of [2,3])for(let i=0;i<100;i++){
            const a=planThermalFields(blocks,phase,createSeededRng('field-'+i)),b=planThermalFields(blocks,phase,createSeededRng('field-'+i));
            expect(a).toEqual(b);expect(validTerrain(a)).toBe(true);expect(a.length).toBeLessThanOrEqual(phase-1);
            expect(a.every(f=>Math.abs(f.r-2)+Math.abs(f.c-2)===1)).toBe(true);
        }
        expect(planThermalFields([],1,()=>{throw Error('unexpected draw');})).toEqual([]);
    });
});
