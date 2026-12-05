import {describe,it,expect} from 'vitest';
import {buildResearchSnapshot} from '../marketResearch.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft} from '../saveDraft.js';
import {terminalReceipt,claimTerminalReceipt,readReactorProgress,RECEIPT_PREFIX} from '../progressionReceipts.js';
const configurationId='core_standard:equilibrium';
function storage(){const m=new Map([['qdrop_meta_save','original-profile'],['qdrop_active_run','original-active']]);return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
function fresh(runId,progressionMode='random'){
    const seed='receipt-test-'+runId,research=buildResearchSnapshot({seed,configurationId});
    return createInitialReactorDraft({runId,seed,configurationId,research,progressionMode});
}
// Prepared pre-loss checkpoint followed by a real paid launch and durable
// terminal transaction. No fabricated terminal score/reward object.
function lose(db,runId,mode='random'){
    const s=fresh(runId,mode),e=s.encounter;
    e.energy.spent=e.energy.start-1;e.energy.current=1;e.revision=e.energy.spent+1;s.revision=e.revision;s.board.launchCount=e.energy.spent;
    s.board.blocks=[];s.board.nextPiece=8;s.board.maxBlock=8;s.board.rotationRemaining=4;
    const init=initializeDraft(db,s);expect(init.ok,init.error).toBe(true);
    const staged=stageDraft(db,{expectedRaw:init.raw,expectedRevision:s.revision,command:{kind:'launch',lane:2,rotation:null}});expect(staged.ok).toBe(true);
    const result=commitDraft(db,{expectedRaw:staged.raw,resolve:resolveReactorBoard});expect(result.ok,result.error).toBe(true);expect(result.snapshot.encounter.status).toBe('gameover');return result;
}
const claim=(db,r)=>claimTerminalReceipt(db,{runId:r.snapshot.runId,revision:r.snapshot.revision});
describe('Separate permanent V2 terminal receipts',()=>{
    it('does not award practice, active or pending runs and never touches original profile',()=>{
        const db=storage(),s=fresh('playing');expect(terminalReceipt(s)).toBeNull();
        const r=lose(db,'practice','practice');expect(terminalReceipt(r.snapshot)).toBeNull();expect(claim(db,r).error).toBe('receipt-ineligible');
        expect(readReactorProgress(db)).toMatchObject({ok:true,fragments:0,receipts:[]});expect(db.getItem('qdrop_meta_save')).toBe('original-profile');
    });
    it('awards one candidate consolation and never duplicates on retry/reload, aggregates distinct runs',()=>{
        const db=storage(),r=lose(db,'loss-a'),receipt=terminalReceipt(r.snapshot);
        expect(receipt).toMatchObject({outcome:'lost',fragments:1,cleared:0});expect(receipt.paidLaunches).toBeGreaterThanOrEqual(8);
        expect(claim(db,r)).toMatchObject({ok:true,replayed:false});expect(claim(db,r)).toMatchObject({ok:true,replayed:true});
        expect(readReactorProgress(db)).toMatchObject({ok:true,fragments:1,records:{[configurationId]:{runs:1,bestPhase:0,sectorClears:0,bestScore:0}}});
        const key=[...Array(db.length).keys()].map(i=>db.key(i)).find(k=>k.startsWith('qdrop_reactor_v5_draft'));
        db.removeItem(key);const r2=lose(db,'loss-b');expect(claim(db,r2).ok).toBe(true);
        expect(readReactorProgress(db)).toMatchObject({ok:true,fragments:2,records:{[configurationId]:{runs:2}}});
        expect(db.getItem('qdrop_active_run')).toBe('original-active');expect(db.getItem('qdrop_meta_save')).toBe('original-profile');
    });
    it('recovers quota failure, rejects stale revision and conflicting same-ID receipt',()=>{
        const db=storage(),r=lose(db,'fault');const original=db.setItem;
        db.setItem=(k,v)=>{if(k.startsWith(RECEIPT_PREFIX))throw Error('quota');original(k,v);};
        expect(claim(db,r).error).toBe('receipt-write');expect(readDraft(db).raw).toBe(r.raw);expect(readReactorProgress(db).fragments).toBe(0);
        db.setItem=original;expect(claimTerminalReceipt(db,{runId:'fault',revision:r.snapshot.revision-1}).error).toBe('stale-draft');
        expect(claim(db,r).ok).toBe(true);const key=RECEIPT_PREFIX+'fault',record=JSON.parse(db.getItem(key));
        db.setItem(key,JSON.stringify({...record,score:1}));expect(claim(db,r).error).toBe('receipt-conflict');
        db.setItem(key,'{');expect(readReactorProgress(db).ok).toBe(false);expect(readDraft(db).raw).toBe(r.raw);
    });
});
