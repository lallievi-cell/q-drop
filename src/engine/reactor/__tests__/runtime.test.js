import {describe,it,expect} from 'vitest';
import {createReactorRuntime} from '../runtime.js';
import {DRAFT_KEY} from '../saveDraft.js';
function storage(){
    const m=new Map();let writes=0,failAt=-1;
    return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{writes++;if(writes===failAt)throw Error('quota');m.set(k,v);},
        failNextCommit:()=>{failAt=writes+2;}};
}
const options={runId:'runtime-test',seed:'runtime-seed'};
const launch=lane=>({kind:'launch',lane,rotation:null});
describe('Restricted Reactor runtime command authority',()=>{
    it('replays a genuine pending action after a commit failure, identical to the uninterrupted run',()=>{
        const a=storage(),b=storage(),ra=createReactorRuntime(a),rb=createReactorRuntime(b);
        expect(ra.initialize(options).ok).toBe(true);expect(rb.initialize(options).ok).toBe(true);
        b.failNextCommit();
        const expected=ra.dispatch(launch(2),ra.read().revision);
        expect(expected.ok).toBe(true);
        expect(rb.dispatch(launch(2),rb.read().revision).error).toBe('storage-write');
        const restored=createReactorRuntime(b).restore();
        expect(restored).toEqual(expected);expect(a.getItem(DRAFT_KEY)).toBe(b.getItem(DRAFT_KEY));
    });
    it('rejects arbitrary evidence, stale revisions and duplicate Joker charge consumption',()=>{
        const db=storage(),rt=createReactorRuntime(db);rt.initialize(options);
        const initial=rt.read(),rev=initial.revision;
        expect(rt.dispatch({...launch(2),score:999999},rev).ok).toBe(false);
        const r=rt.dispatch({...launch(2),joker:true},rev);
        expect(r.ok).toBe(true);
        expect(r.snapshot.board.blocks[0].val).toBe(0);
        expect(r.snapshot.encounter.energy.spent).toBe(1);
        expect(r.snapshot.gadgets.charges.dark_matter).toBe(0);
        expect(rt.dispatch({...launch(1),joker:true},r.snapshot.revision).ok).toBe(false);
        expect(rt.dispatch(launch(1),rev).ok).toBe(false);
        const clone=rt.read();clone.encounter.wallet=999999;expect(rt.read().encounter.wallet).toBe(0);
    });
    it('cannot silently overwrite or advance a newer checkpoint in another runtime',()=>{
        const db=storage(),a=createReactorRuntime(db),b=createReactorRuntime(db);
        a.initialize(options);expect(b.initialize(options).ok).toBe(false);
        expect(b.restore().ok).toBe(true);
        expect(a.dispatch(launch(1),a.read().revision).ok).toBe(true);
        expect(b.dispatch(launch(2),b.read().revision).error).toBe('stale-draft');
        expect(b.restore().snapshot).toEqual(a.read());
    });
});
