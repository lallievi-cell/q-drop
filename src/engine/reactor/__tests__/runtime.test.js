import {mapVisualToBoardCoords} from '../../grid';
import {motionPlan} from '../motion.js';
import {describe,it,expect} from 'vitest';
import {createReactorRuntime} from '../runtime.js';
import {DRAFT_KEY,DRAFT_SCHEMA,EXPANDED_DRAFT_SCHEMA,validDraft} from '../saveDraft.js';
import {P14_ATLAS,P16_ATLAS,FULL_ATLAS,atlasCampaignId} from '../atlas.js';
import {buildResearchSnapshot} from '../marketResearch.js';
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

describe('Laser gravity through the saved expedition',()=>{
    const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
    function fire(blocks,{angle=0,fields=[],maxBlock=4,seed=options.seed}={}){
        const db=storage(),rt=createReactorRuntime(db);
        const initial=rt.initialize({...options,seed}).snapshot;
        Object.assign(initial.board,{blocks,fields,angle,maxBlock});
        db.setItem(DRAFT_KEY,JSON.stringify(initial));
        expect(rt.restore().ok).toBe(true);
        const support=blocks.find(b=>b.id==='support');
        const result=rt.dispatch({kind:'gadget',id:'disruptor',r:support.r,c:support.c},initial.revision);
        expect(result.ok).toBe(true);
        const feedback=rt.readFeedback();
        expect(result.snapshot.gadgets.charges.disruptor).toBe(initial.gadgets.charges.disruptor-1);
        expect(result.snapshot.encounter.energy.spent).toBe(initial.encounter.energy.spent);
        expect(createReactorRuntime(db).restore().snapshot).toEqual(result.snapshot);
        return {board:result.snapshot.board,feedback};
    }
    it.each([0,90,180,270])('drops the stack toward visual bottom at %i degrees',angle=>{
        const at=(r)=>mapVisualToBoardCoords(2,r,angle);
        const blocks=[['support',4,4],['middle',3,2],['top',2,3]].map(([id,row,val])=>({id,...at(row),val,isFrozen:false}));
        const {board,feedback}=fire(blocks,{angle});
        expect(board.blocks.map(b=>[b.id,b.r,b.c])).toEqual([['middle',at(4).r,at(4).c],['top',at(3).r,at(3).c]]);
        const steps=motionPlan(feedback.motion);
        expect(steps.map(f=>f.kind)).toEqual(['laser','settle']);
        expect(steps[1].sprites.find(s=>s.id==='middle')).toMatchObject({from:{r:3,c:2},to:{r:4,c:2},moves:true});
    });
    it('keeps ice anchored but settles loose cubes and scores the fusion they form',()=>{
        const {board,feedback}=fire([cube('support',4,2,-1),cube('middle',3,2,2),cube('ice',2,2,4,true),
            cube('left',4,1,2),cube('right',4,3,2)]);
        expect(feedback.fusionCount).toBe(1);
        expect(feedback.scoreDelta).toBeGreaterThan(0);
        expect(board.blocks).toContainEqual(cube('ice',2,2,4,true));
        expect(board.blocks.some(b=>b.val===3&&b.r===4)).toBe(true);
    });
    it('absorbs a prism fragment born in a black hole before it can fall into the next cell',()=>{
        const {board,feedback}=fire([cube('support',3,3,1),cube('falling',2,2,3),
            cube('stop',2,3,4,true),cube('occupied',1,2,4,true)],{angle:90,
            fields:[{type:'prism',r:2,c:2},{type:'blackhole',r:3,c:2}]});
        expect(board.blocks.map(b=>b.id).sort()).toEqual(['falling','occupied','stop']);
        const effects=feedback.motion.flatMap(f=>f.effects??[]);
        expect(effects.filter(e=>e.type==='absorb')).toMatchObject([{r:3,c:2}]);
    });
    it('records the new highest cube when a free fall into a nebula promotes it',()=>{
        const blocks=[cube('support',4,2,1),cube('falling',3,2,1)];
        const {board}=fire(blocks,{fields:[{type:'nebula',r:4,c:2}],maxBlock:1,seed:'laser-nebula'});
        expect(board.blocks[0]).toMatchObject({id:'falling',r:4,c:2,val:2});
        expect(board.maxBlock).toBe(2);
    });
});

describe('Committed-only presentation feedback',()=>{
    it('never publishes a failed write or plays a committed action again on ordinary resume',()=>{
        const db=storage(),rt=createReactorRuntime(db);
        expect(rt.initialize(options).ok).toBe(true);
        expect(rt.readFeedback()).toBeNull();
        db.failNextCommit();
        expect(rt.dispatch(launch(2),rt.read().revision).error).toBe('storage-write');
        expect(rt.readFeedback()).toBeNull();
        const restored=createReactorRuntime(db);
        expect(restored.restore().ok).toBe(true);
        const feedback=restored.readFeedback();
        expect(feedback).toMatchObject({kind:'launch',scoreDelta:0,refunds:0,revision:restored.read().revision});
        expect(typeof feedback.launchId).toBe('string');
        feedback.scoreDelta=123456;
        expect(restored.readFeedback().scoreDelta).toBe(0);
        const again=createReactorRuntime(db);
        expect(again.restore().ok).toBe(true);
        expect(again.readFeedback()).toBeNull();
        expect(again.dispatch({...launch(1),score:99999},again.read().revision).ok).toBe(false);
        expect(again.readFeedback()).toBeNull();
    });
    it('reports real fusion and refund evidence, not proposed energy or inferred combo size',()=>{
        const db=storage(),rt=createReactorRuntime(db);
        expect(rt.initialize({...options,relics:[{id:'gravity_bounce',level:3}]}).ok).toBe(true);
        const result=rt.dispatch(launch(0),rt.read().revision);
        expect(result.ok).toBe(true);
        expect(rt.readFeedback()).toMatchObject({refunds:1,fusionCount:0,scoreDelta:0});
        expect(rt.read().encounter.energy.used).toBe(1);
        for(let i=0;i<8;i++){
            const before=rt.read();
            if(before.encounter.status!=='playing')break;
            const result=rt.dispatch(launch(i%5),before.revision);
            if(!result.ok)continue;
            const f=rt.readFeedback(),after=rt.read();
            expect(f.scoreDelta).toBe(after.encounter.score-before.encounter.score);
            expect(f.refunds).toBe(after.encounter.energy.used-before.encounter.energy.used);
        }
    });
});

describe('Committed physical motion frames',()=>{
    it('records actual landing, group, gravity and rotation frames without changing the saved schema',()=>{
        const db=storage(),rt=createReactorRuntime(db);rt.initialize(options);
        const seen=new Set();
        for(let i=0;i<15;i++){
            const before=rt.read();if(before.encounter.status!=='playing')break;
            const result=rt.dispatch(launch(i%5),before.revision);if(!result.ok)continue;
            const feedback=rt.readFeedback();
            expect(feedback.motion.length).toBeLessThanOrEqual(12);
            for(const f of feedback.motion){
                seen.add(f.kind);
                expect(f.before.blocks.length).toBeLessThanOrEqual(25);
                expect(f.after.blocks.length).toBeLessThanOrEqual(25);
                if(f.kind==='launch'){
                    expect(f.before.blocks.some(x=>x.id===f.id)).toBe(false);
                    expect(f.after.blocks.find(x=>x.id===f.id)).toBeDefined();
                }
                if(f.kind==='fusion')for(const merge of f.merges){
                    expect(merge.ids.every(id=>f.before.blocks.some(x=>x.id===id))).toBe(true);
                    expect(merge.points).toBeGreaterThan(0);
                }
                if(f.kind==='rotation')expect(f.after.angle-f.before.angle).toBe(f.delta);
            }
            expect(JSON.parse(db.getItem(DRAFT_KEY)).motion).toBeUndefined();
        }
        expect(seen.has('launch')).toBe(true);expect(seen.has('rotation')).toBe(true);
    });
});

describe('Explicit expanded schema and replay authority',()=>{
    const configurationId='core_standard:equilibrium';
    it.each([P14_ATLAS,P16_ATLAS])('initializes only explicit %s, replays a pending action and rejects cross-schema reinterpretation',atlasMode=>{
        const opts={...options,configurationId,atlasMode,research:buildResearchSnapshot({seed:options.seed,configurationId}),progressionMode:'random'};
        const a=storage(),b=storage(),ra=createReactorRuntime(a),rb=createReactorRuntime(b);
        expect(ra.initialize(opts).ok).toBe(true);expect(rb.initialize(opts).ok).toBe(true);
        const initial=ra.read(),campaignId=atlasCampaignId(atlasMode);
        expect(initial.schema).toBe(EXPANDED_DRAFT_SCHEMA);expect(initial.encounter.contract.campaignId).toBe(campaignId);
        expect(validDraft({...initial,schema:DRAFT_SCHEMA})).toBe(false);
        expect(validDraft({...initial,atlasMode:FULL_ATLAS})).toBe(false);
        expect(validDraft({...initial,atlasMode:atlasMode===P14_ATLAS?P16_ATLAS:P14_ATLAS})).toBe(false);
        expect(validDraft({...initial,encounter:{...initial.encounter,contract:{...initial.encounter.contract,campaignId:undefined}}})).toBe(false);
        b.failNextCommit();
        const expected=ra.dispatch(launch(2),ra.read().revision);expect(expected.ok).toBe(true);
        expect(rb.dispatch(launch(2),rb.read().revision).error).toBe('storage-write');
        expect(createReactorRuntime(b).restore()).toEqual(expected);
        expect(a.getItem(DRAFT_KEY)).toBe(b.getItem(DRAFT_KEY));
        const legacy=createReactorRuntime(storage());
        expect(legacy.initialize({...opts,atlasMode:FULL_ATLAS}).ok).toBe(true);
        expect(legacy.read().schema).toBe(DRAFT_SCHEMA);
        expect(validDraft({...legacy.read(),schema:EXPANDED_DRAFT_SCHEMA,atlasMode})).toBe(false);
        expect(createReactorRuntime(storage()).initialize({...opts,research:null}).ok).toBe(false);
    });
});
