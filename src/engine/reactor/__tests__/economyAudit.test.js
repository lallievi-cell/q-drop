import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard,resolveOpeningBoard} from '../boardResolver.js';
import {createEncounter} from '../encounter.js';
import {validateEconomyReceipts} from '../economyReceipts.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft} from '../saveDraft.js';
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const fresh=relics=>createInitialReactorDraft({runId:'economy-audit',seed:'economy-audit',relics});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const launch=lane=>({kind:'launch',lane,rotation:null});
function stage(db,s,command=launch(2)){
    const a=initializeDraft(db,s);expect(a.ok,a.error).toBe(true);
    const p=stageDraft(db,{expectedRaw:a.raw,expectedRevision:a.snapshot.revision,command});
    expect(p.ok,p.error).toBe(true);return p;
}
function play(s,command=launch(2)){
    const db=storage(),p=stage(db,s,command),r=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
    const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
    expect(done.ok,done.error).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return {done,r};
}
const heat=(r,c)=>({type:'hotzone',r,c});
describe('Economic source receipts and shared credits',()=>{
    it('reconciles simultaneous bounce, thermal and wall gold with exact source counters',()=>{
        const s=fresh([{id:'gravity_bounce',level:3},{id:'thermal_core',level:2},{id:'bulldozer',level:2}]);
        s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('wall',4,3,-1)];
        s.board.fields.push(heat(4,2));
        const {done,r}=play(s);
        expect(r.events.filter(e=>e.type==='gold-offer').map(e=>[e.source,e.amount]).sort()).toEqual([['bulldozer',15],['gravity_bounce',10],['terrain',10]]);
        expect(done.feedback).toMatchObject({offeredGold:35,creditedGold:35,offeredFragments:1,creditedFragments:1});
        expect(done.snapshot.encounter.wallet).toBe(35);expect(done.snapshot.board.bulldozerGold).toBe(15);
        expect(done.feedback.refundRecords.reduce((n,e)=>n+e.accepted,0)).toBe(done.feedback.refunds);
    });
    it('enforces a shared portal gold cap and never proposes fragments after opening',()=>{
        const s=fresh([{id:'gravity_bounce',level:3}]);s.board.nextPiece=6;
        s.board.blocks=[cube('a',4,0,6),cube('b',4,1,6)];
        const first=play(s).done;expect(first.snapshot.encounter.status).toBe('portal');
        const fixture=structuredClone(first.snapshot);fixture.board.nextPiece=1;
        fixture.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('c',4,3,1),cube('d',4,4,1),cube('e',3,1,1)];
        fixture.board.fields=[heat(4,0),heat(4,1),heat(4,2)];
        const {done,r}=play(fixture);
        expect(r.events.some(e=>e.type==='fusion'&&e.size>=6)).toBe(true);
        expect(done.feedback.offeredGold).toBeGreaterThanOrEqual(30);
        expect(done.feedback.creditedGold).toBe(20);expect(done.snapshot.encounter.portal.extraGold).toBe(20);
        expect(done.snapshot.encounter.wallet-first.snapshot.encounter.wallet).toBe(20);
        expect(done.feedback.offeredFragments).toBe(0);expect(done.feedback.creditedFragments).toBe(0);
        const again=structuredClone(done.snapshot);again.board.nextPiece=1;again.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];again.board.fields=[heat(4,2)];
        const last=play(again).done;
        expect(last.feedback.offeredGold).toBeGreaterThan(0);expect(last.feedback.creditedGold).toBe(0);
        expect(last.snapshot.encounter.wallet).toBe(done.snapshot.encounter.wallet);
    });
    it('rejects forged gold totals, source counters, unowned sources and fragments before writing',()=>{
        const mutations=[
            r=>{r.evidence.eventGold++;},
            r=>{r.board.bulldozerGold++;},
            r=>{r.events.push({type:'gold-offer',source:'unknown',amount:1});r.evidence.eventGold++;},
            r=>{r.evidence.eventFragments++;},
            r=>{r.events.push({type:'fragment-offer',source:'scavenger',amount:1});r.evidence.eventFragments++;}
        ];
        for(const mutate of mutations){
            const s=fresh([{id:'bulldozer',level:3}]),db=storage(),p=stage(db,s);
            const bad=commitDraft(db,{expectedRaw:p.raw,resolve:(snapshot,command)=>{const r=resolveReactorBoard(snapshot,command);mutate(r);return r;}});
            expect(bad.ok).toBe(false);expect(readDraft(db).raw).toBe(p.raw);
        }
    });
    it('allows ordinary opening heat but not relic gold or fragments',()=>{
        const s=fresh([{id:'thermal_core',level:2},{id:'scavenger',level:3},{id:'diagonal',level:3}]);
        s.encounter=createEncounter();s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('c',4,2,1)];
        s.board.fields.push(heat(4,2));
        const r=resolveOpeningBoard(s);
        expect(r.evidence.eventGold).toBe(10);expect(r.evidence.eventFragments).toBe(0);
        expect(r.events.filter(e=>e.type==='gold-offer')).toEqual([{type:'gold-offer',source:'terrain',amount:10}]);
        expect(()=>validateEconomyReceipts(s.board,r.board,s.relics,r,{kind:'opening'})).not.toThrow();
    });
    it('rejects a synthetic Joker recharge even with an owned condenser',()=>{
        const s=fresh([{id:'condensatore',level:3}]),db=storage(),p=stage(db,s,{...launch(2),joker:true});
        const bad=commitDraft(db,{expectedRaw:p.raw,resolve:(snapshot,command)=>{
            const r=resolveReactorBoard(snapshot,command);r.evidence.jokerTriggered=true;
            r.events.push({type:'joker_ready',r:2,c:2,values:{relic:'condensatore'}});return r;
        }});
        expect(bad.ok).toBe(false);expect(readDraft(db).raw).toBe(p.raw);
        expect(readDraft(db).snapshot.gadgets.charges.dark_matter).toBe(1);
    });
});
