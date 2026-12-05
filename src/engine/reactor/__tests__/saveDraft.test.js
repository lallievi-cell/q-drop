import {describe,it,expect} from 'vitest';
import {createEncounter,settleEncounter,nextActionId} from '../encounter.js';
import {createGadgetLedger} from '../gadgets.js';
import {createDraft,validDraft,initializeDraft,readDraft,stageDraft,chooseDraftRotation,commitDraft,DRAFT_KEY} from '../saveDraft.js';

function storage(){
    const m=new Map();let failing=false;
    return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(failing)throw Error('quota');m.set(k,v);},fail:v=>{failing=v;}};
}
function fresh({manual=false,score=990}={}){
    let e=createEncounter();
    e=settleEncounter(e,{expectedRevision:0,actionId:nextActionId(e),kind:'opening',score,hasLegalEntry:true}).encounter;
    return createDraft({runId:'draft-run',seed:'draft-seed',encounter:e,gadgets:createGadgetLedger({coreId:'core_standard'}),
        relics:manual?[{id:'giroscopio',level:3}]:[],board:{blocks:[],angle:0,rngState:123,nextPiece:1,reservedPiece:null,
            launchCount:0,rotationRemaining:manual?1:5,nextRotationDelta:null,streak:0,maxBlock:1,runMultiplier:1,shieldUsed:false,bounceGoldEvents:0,combustionWalls:0,productiveRotations:0,reserveRecalled:false,reservePromoted:false,nextPromoted:false,pocketGoldEvents:0}});
}
// Deterministic test resolver, not the live fusion engine. It proves durable
// command/rotation semantics independently of the future board adapter.
function resolve(s,c){
    if(c.kind==='launch'&&s.board.rotationRemaining===1&&c.rotation===null)return {needsRotation:true};
    const board={...s.board,blocks:[{id:'cube-'+s.revision,r:4,c:c.lane,val:1,isFrozen:false}],
        launchCount:s.board.launchCount+1,rotationRemaining:c.rotation===null?4:5,rngState:(Math.imul(s.board.rngState,1664525)+1013904223)>>>0,
        angle:c.rotation==='right'?90:0};
    return {board,evidence:{score:1000,eventGold:0},events:c.rotation===null?[]:[{type:'rotation',delta:board.angle-s.board.angle,angle:board.angle}]};
}
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
const commit=(db,r)=>commitDraft(db,{expectedRaw:r.raw,resolve});
describe('V5 restricted draft journal',()=>{
    it('replays the original manual-rotation launch with identical bytes and one debit',()=>{
        const a=storage(),b=storage();const initial=fresh({manual:true});
        const ra=initializeDraft(a,initial),rb=initializeDraft(b,initial);
        const command={kind:'launch',lane:2,rotation:null};
        const sa=stage(a,ra,command),sb=stage(b,rb,command);
        expect(sa.ok).toBe(true);expect(sb.ok).toBe(true);
        expect(commit(a,sa).error).toBe('rotation-required');expect(a.getItem(DRAFT_KEY)).toBe(sa.raw);
        const ca=chooseDraftRotation(a,{expectedRaw:sa.raw,direction:'right'});
        const cb=chooseDraftRotation(b,{expectedRaw:readDraft(b).raw,direction:'right'});
        expect(ca.ok).toBe(true);expect(cb.raw).toBe(ca.raw);
        expect(ca.snapshot.revision).toBe(initial.revision);
        expect(chooseDraftRotation(a,{expectedRaw:ca.raw,direction:'left'}).error).toBe('invalid-rotation');
        const ea=commit(a,ca),eb=commit(b,readDraft(b));
        expect(ea.ok).toBe(true);expect(eb.raw).toBe(ea.raw);
        expect(ea.snapshot.encounter).toMatchObject({status:'portal',energy:{spent:1,current:24},wallet:0});
        expect(ea.snapshot.board).toMatchObject({angle:90,launchCount:1});
        const ex=stage(a,ea,{kind:'extract'});const done=commit(a,ex);
        expect(done.ok).toBe(true);expect(done.snapshot.encounter.wallet).toBe(45);
        expect(stage(a,done,{kind:'extract'}).ok).toBe(false);
    });
    it('preserves pending bytes on write failure and rejects stale or invalid commands',()=>{
        const db=storage(),r=initializeDraft(db,fresh()),command={kind:'launch',lane:2,rotation:null};
        expect(stage(db,r,{...command,score:999999}).ok).toBe(false);
        expect(stage(db,r,{...command,rotation:'up'}).ok).toBe(false);
        db.fail(true);expect(stage(db,r,command).error).toBe('storage-write');db.fail(false);
        expect(db.getItem(DRAFT_KEY)).toBe(r.raw);
        const s=stage(db,r,command);expect(stage(db,r,command).error).toBe('stale-draft');
        db.fail(true);expect(commit(db,s).error).toBe('storage-write');db.fail(false);
        expect(db.getItem(DRAFT_KEY)).toBe(s.raw);expect(commit(db,readDraft(db)).ok).toBe(true);
    });
    it('rejects unknown schemas, duplicate coordinates, invalid counters and unowned proposals',()=>{
        const s=fresh();
        expect(validDraft({...s,version:6})).toBe(false);
        expect(validDraft({...s,board:{...s.board,launchCount:1}})).toBe(false);
        const b={id:'a',r:0,c:0,val:1,isFrozen:false};
        expect(validDraft({...s,board:{...s.board,blocks:[b,{...b,id:'b'}]}})).toBe(false);
        const db=storage(),r=initializeDraft(db,s),p=stage(db,r,{kind:'launch',lane:0,rotation:null});
        const bad=commitDraft(db,{expectedRaw:p.raw,resolve:(snapshot,command)=>{
            const result=resolve(snapshot,command);
            result.evidence.proposals=[{sourceId:'recycler',actionId:p.snapshot.pending.actionId,eventId:'f',level:3,amount:1,eligible:true}];
            return result;
        }});
        expect(bad.error).toBe('resolution-error');expect(db.getItem(DRAFT_KEY)).toBe(p.raw);
        db.setItem(DRAFT_KEY,'{"version":99}');expect(readDraft(db)).toMatchObject({ok:false,raw:'{"version":99}'});
    });
    it('uses the real pure shield planner and consumes no extra energy or gold on purge',()=>{
        let e=createEncounter();
        e=settleEncounter(e,{expectedRevision:0,actionId:nextActionId(e),kind:'opening',score:0,hasLegalEntry:false,shieldAvailable:true}).encounter;
        const blocks=Array.from({length:25},(_,i)=>({id:'b'+i,r:Math.floor(i/5),c:i%5,val:i===0?1:4,isFrozen:false}));
        const b=fresh().board;
        const s=createDraft({runId:'shield-run',seed:'shield-seed',encounter:e,board:{...b,blocks,shieldUsed:true},
            gadgets:createGadgetLedger({coreId:'core_standard'}),relics:[{id:'entropic_shield',level:1}]});
        const db=storage(),r=initializeDraft(db,s),p=stage(db,r,{kind:'shield'}),done=commitDraft(db,{expectedRaw:p.raw});
        expect(done.ok).toBe(true);expect(done.snapshot.board.blocks).toHaveLength(24);
        expect(done.snapshot.encounter).toMatchObject({status:'playing',wallet:0,shieldUsed:true,energy:e.energy});
    });
});
