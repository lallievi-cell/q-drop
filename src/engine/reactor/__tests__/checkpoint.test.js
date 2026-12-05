import {describe,it,expect} from 'vitest';
import {createEncounter} from '../encounter.js';
import {createCheckpoint,initializeCheckpoint,readCheckpoint,stageCommand,resolveCommand} from '../checkpoint.js';
const key='isolated-m1-test';
function storage(){
    const map=new Map();let fail=false;
    return {getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');map.set(k,v);},fail:v=>{fail=v;}};
}
const initial=()=>createCheckpoint({runId:'test-run',seed:'test-seed',rngState:123,encounter:createEncounter()});
function resolver(s,command){
    return {rngState:(Math.imul(s.rngState,1664525)+1013904223)>>>0,
        evidence:command.kind==='extract'?{}:{score:command.kind==='launch'?1000:0,hasLegalEntry:true}};
}
const stage=(db,r,command)=>stageCommand(db,key,{expectedRaw:r.raw,expectedRevision:r.snapshot.encounter.revision,command});
const commit=(db,r)=>resolveCommand(db,key,{expectedRaw:r.raw,resolve:resolver});
describe('M1 isolated encounter journal (not a production save)',()=>{
    it('replays a staged launch exactly and never credits extraction twice',()=>{
        const a=storage(),b=storage();let ra=initializeCheckpoint(a,key,initial()),rb=initializeCheckpoint(b,key,initial());
        for(const command of [{kind:'opening'},{kind:'launch',lane:2},{kind:'extract'}]){
            const sa=stage(a,ra,command),sb=stage(b,rb,command);expect(sa.ok).toBe(true);expect(sb.ok).toBe(true);
            ra=commit(a,sa);
            // Simulate process recreation by rereading persisted pending bytes.
            rb=commit(b,readCheckpoint(b,key));
            expect(ra.ok).toBe(true);expect(rb.raw).toBe(ra.raw);
        }
        expect(ra.snapshot.encounter.wallet).toBe(45);
        expect(stage(a,ra,{kind:'extract'}).ok).toBe(false);
    });
    it('fails closed on quota errors and recovers the exact pending action',()=>{
        const db=storage(),r=initializeCheckpoint(db,key,initial());
        db.fail(true);expect(stage(db,r,{kind:'opening'}).error).toBe('storage-write');
        expect(db.getItem(key)).toBe(r.raw);db.fail(false);
        const s=stage(db,r,{kind:'opening'});db.fail(true);expect(commit(db,s).error).toBe('storage-write');
        expect(db.getItem(key)).toBe(s.raw);db.fail(false);
        const result=commit(db,readCheckpoint(db,key));expect(result.ok).toBe(true);
        expect(result.snapshot.encounter.revision).toBe(1);expect(result.snapshot.pending).toBeNull();
    });
    it('rejects stale clients, corrupt bytes and attempts to overwrite an existing checkpoint',()=>{
        const db=storage(),r=initializeCheckpoint(db,key,initial()),s=stage(db,r,{kind:'opening'});
        expect(stage(db,r,{kind:'opening'}).error).toBe('stale-checkpoint');
        expect(initializeCheckpoint(db,key,initial()).error).toBe('stale-checkpoint');
        const committed=commit(db,s);
        expect(commit(db,s).error).toBe('stale-checkpoint');
        expect(db.getItem(key)).toBe(committed.raw);
        db.setItem(key,'{"schema":"future"}');expect(readCheckpoint(db,key)).toMatchObject({ok:false,raw:'{"schema":"future"}'});
        expect(initializeCheckpoint(db,key,initial()).ok).toBe(false);
    });
    it('rejects invalid resolution, leaves pending bytes and does not permit hidden command fields',()=>{
        const db=storage(),r=initializeCheckpoint(db,key,initial());
        expect(stage(db,r,{kind:'opening',score:999999}).ok).toBe(false);
        const s=stage(db,r,{kind:'opening'});
        expect(resolveCommand(db,key,{expectedRaw:s.raw,resolve:()=>({rngState:123,evidence:{score:-1,hasLegalEntry:true}})}).error).toBe('resolution-error');
        expect(db.getItem(key)).toBe(s.raw);expect(commit(db,s).ok).toBe(true);
    });
});
