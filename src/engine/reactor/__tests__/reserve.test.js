import {describe,it,expect} from 'vitest';
import {createReactorRuntime} from '../runtime.js';
import {createInitialReactorDraft} from '../boardResolver.js';
import {initializeDraft,DRAFT_KEY,validDraft} from '../saveDraft.js';
import {createSeededRng} from '../../prng';
import {drawNextPiece} from '../../turnRules';
import {createEncounter,settleEncounter,nextActionId} from '../encounter.js';
function storage(){
    const m=new Map();let writes=0,failAt=-1;
    return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{writes++;if(writes===failAt)throw Error('quota');m.set(k,v);},failNextCommit:()=>{failAt=writes+2;}};
}
const opts={runId:'reserve-test',seed:'reserve-test'};
const swap=rt=>rt.dispatch({kind:'reserve'},rt.read().revision);
const launch=(rt,lane=2)=>rt.dispatch({kind:'launch',lane,rotation:null},rt.read().revision);
function fixture(relics=[],score=0,extra={}){
    const db=storage(),s=createInitialReactorDraft({...opts,relics});
    s.encounter=settleEncounter(createEncounter(),{expectedRevision:0,actionId:nextActionId(createEncounter()),kind:'opening',score,hasLegalEntry:true}).encounter;
    Object.assign(s.board,{blocks:[{id:'a',r:4,c:0,val:1,isFrozen:false},{id:'b',r:4,c:1,val:1,isFrozen:false}],nextPiece:1,reservedPiece:1,...extra});
    expect(validDraft(s)).toBe(true);expect(initializeDraft(db,s).ok).toBe(true);
    const rt=createReactorRuntime(db);expect(rt.restore().ok).toBe(true);return {rt,db};
}
describe('Original reserve mechanics, durable Reactor preparation',()=>{
    it('draws once on first hold, swaps freely without extra RNG or resource changes, replays a failed write exactly',()=>{
        const a=storage(),b=storage(),ra=createReactorRuntime(a),rb=createReactorRuntime(b);
        expect(ra.initialize(opts).ok).toBe(true);expect(rb.initialize(opts).ok).toBe(true);
        const initial=ra.read(),rng=createSeededRng(initial.board.rngState),next=drawNextPiece(1,[],rng);
        b.failNextCommit();
        const held=swap(ra);expect(held.ok).toBe(true);
        expect(swap(rb).error).toBe('storage-write');
        expect(rb.readFeedback()).toBeNull();
        const restored=createReactorRuntime(b);expect(restored.restore()).toEqual(held);
        expect(a.getItem(DRAFT_KEY)).toBe(b.getItem(DRAFT_KEY));
        expect(held.snapshot.board).toMatchObject({reservedPiece:initial.board.nextPiece,nextPiece:next,rngState:rng.getState(),reserveRecalled:false});
        expect(held.snapshot.encounter).toEqual({...initial.encounter,revision:initial.encounter.revision+1});
        const rev=held.snapshot.revision;
        const second=swap(ra);expect(second.ok).toBe(true);
        expect(second.snapshot.board).toMatchObject({reservedPiece:next,nextPiece:initial.board.nextPiece,rngState:rng.getState(),reserveRecalled:true});
        expect(ra.dispatch({kind:'reserve'},rev).ok).toBe(false);
        const third=swap(ra);expect(third.ok).toBe(true);
        expect(third.snapshot.board).toEqual(held.snapshot.board);
        expect(ra.read().encounter.energy).toEqual(initial.encounter.energy);
        expect(ra.read().gadgets).toEqual(initial.gadgets);
        expect(ra.read().encounter.wallet).toBe(initial.encounter.wallet);
    });
    it('keeps reserve across extraction and phase entry without spending an overrun action',()=>{
        const {rt}=fixture([],990);
        expect(launch(rt).ok).toBe(true);
        const portal=rt.read();expect(portal.encounter.status).toBe('portal');
        expect(swap(rt).ok).toBe(true);
        const after=rt.read();
        expect(after.encounter.portal).toEqual(portal.encounter.portal);expect(after.encounter.energy).toEqual(portal.encounter.energy);
        expect(rt.dispatch({kind:'extract'},after.revision).ok).toBe(true);
        expect(swap(rt).ok).toBe(false);
        const clear=rt.read();
        expect(rt.dispatch({kind:'enter',type:'transit',maintenance:[]},clear.revision).ok).toBe(true);
        expect(rt.read().board.reservedPiece).toBe(after.board.reservedPiece);
        expect(rt.read().board.nextPiece).toBe(after.board.nextPiece);
        expect(rt.read().board.reserveRecalled).toBe(false);
    });
    it('Counterweight copies only an immediately fused recalled piece and respects swap parity',()=>{
        const {rt}=fixture([{id:'counterweight',level:1}]);
        expect(swap(rt).ok).toBe(true);expect(launch(rt).ok).toBe(true);
        expect(rt.read().board).toMatchObject({reservedPiece:2,reserveRecalled:false});
        const twice=fixture([{id:'counterweight',level:3}]).rt;
        expect(swap(twice).ok).toBe(true);expect(swap(twice).ok).toBe(true);
        expect(launch(twice).ok).toBe(true);expect(twice.read().board.reservedPiece).toBe(1);
        const joker=fixture([{id:'counterweight',level:3}]).rt;
        expect(swap(joker).ok).toBe(true);
        expect(joker.dispatch({kind:'launch',lane:2,rotation:null,joker:true},joker.read().revision).ok).toBe(true);
        expect(joker.read().board.reservedPiece).toBe(1);
    });
    it('Dimensional Pocket L3 grows once per launch, rewards a promoted immediate fusion, caps phase gold and ignores free gadget',()=>{
        const {rt}=fixture([{id:'dimensional_pocket',level:3}]);
        expect(swap(rt).ok).toBe(true);expect(rt.read().board.nextPromoted).toBe(true);
        expect(launch(rt).ok).toBe(true);
        expect(rt.read().board).toMatchObject({reservedPiece:2,reservePromoted:true,nextPromoted:false,pocketGoldEvents:1});
        expect(rt.read().encounter.wallet).toBe(15);
        const capped=fixture([{id:'dimensional_pocket',level:3}],0,{pocketGoldEvents:2}).rt;
        expect(swap(capped).ok).toBe(true);expect(launch(capped).ok).toBe(true);
        expect(capped.read().encounter.wallet).toBe(0);
        const maxed=fixture([{id:'dimensional_pocket',level:3}],0,{reservedPiece:10}).rt;
        expect(launch(maxed).ok).toBe(true);expect(maxed.read().board.reservedPiece).toBe(10);
        const laser=fixture([{id:'dimensional_pocket',level:3}]).rt;
        expect(laser.dispatch({kind:'gadget',id:'disruptor',r:4,c:0},laser.read().revision).ok).toBe(true);
        expect(laser.read().board.reservedPiece).toBe(1);expect(laser.read().encounter.wallet).toBe(0);
    });
});
