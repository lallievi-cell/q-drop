import {describe,it,expect} from 'vitest';
import {wallDestructionPolicy,bulldozerReward} from '../economyRelics.js';
import {createInitialReactorDraft,resolveReactorBoard,resolveOpeningBoard} from '../boardResolver.js';
import {createEncounter} from '../encounter.js';
import {initializeDraft,stageDraft,commitDraft,validDraft} from '../saveDraft.js';
import {motionPlan} from '../motion.js';
import {mapVisualToBoardCoords} from '../../grid';
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const fresh=(extra=[])=>createInitialReactorDraft({runId:'wall-audit',seed:'wall-audit',relics:[{id:'sbriciolatore',level:3},{id:'multiplier',level:3},{id:'bulldozer',level:2},...extra]});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const launch=lane=>({kind:'launch',lane,rotation:null});
function act(db,r,command){
    const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
    expect(p.ok,p.error).toBe(true);
    const result=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
    const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
    expect(done.ok,done.error).toBe(true);expect(validDraft(done.snapshot)).toBe(true);
    return {done,result};
}
function play(s,command=launch(2)){const db=storage();return act(db,initializeDraft(db,s),command);}
describe('Wall destruction source and accounting audit',()=>{
    it('defines an explicit source/action/portal matrix and excludes administrative removal',()=>{
        const sources=['fusion','breach_bit','magnet','combustion_engine','singularity','sniper','quake','unstable_core','laser','blackhole','corrosive','shield','maintenance','unknown'];
        for(const [i,source] of sources.entries())for(const kind of ['opening','launch','gadget'])for(const overrun of [false,true]){
            expect(wallDestructionPolicy(source,{kind,overrun})).toEqual({
                crusher:kind!=='opening'&&i<11&&!overrun,
                catalyst:kind==='launch'&&i<3,
                fragment:kind!=='opening'&&i<3&&!overrun
            });
        }
        expect(bulldozerReward(3,0,true,'magnet')).toEqual({gold:15,spawn:true});
        expect(bulldozerReward(2,0,false,'magnet')).toEqual({gold:5,spawn:false});
        for(const source of ['blackhole','corrosive','laser','unstable_core','quake','shield','maintenance']){
            expect(bulldozerReward(3,0,true,source)).toEqual({gold:0,spawn:false});
        }
    });
    it('credits real absorbed and dissolved walls once in every gravity orientation, without strike rewards',()=>{
        for(const angle of [0,90,180,270])for(const type of ['blackhole','corrosive']){
            const s=fresh();s.board.angle=angle;s.board.nextPiece=8;
            s.board.blocks=[{...cube('wall',0,0,type==='blackhole'?-3:-1),...mapVisualToBoardCoords(0,2,angle)}];
            s.board.fields=[{type,...mapVisualToBoardCoords(0,4,angle)}];
            const {done,result}=play(s);
            expect(result.events.filter(e=>e.type==='wall-destroyed')).toEqual([{type:'wall-destroyed',id:'wall',source:type,...mapVisualToBoardCoords(0,4,angle)}]);
            expect(done.snapshot.board.crusherWalls).toBe(1);expect(done.snapshot.encounter.score).toBe(500);
            expect(done.snapshot.encounter.wallet).toBe(0);expect(done.snapshot.encounter.eventFragments).toBe(0);expect(done.feedback.refunds).toBe(0);
            expect(done.snapshot.board.blocks.some(x=>x.id==='wall')).toBe(false);
            expect(result.events.filter(e=>e.type==='catalyst-wall')).toHaveLength(0);
            expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).filter(e=>e.key===(type==='blackhole'?'absorb':'erode'))).toHaveLength(1);
        }
    });
    it('does not count nonlethal corrosion and cannot issue a second environmental receipt on a later pass',()=>{
        const s=fresh();s.board.blocks=[cube('armour',3,0,-2)];s.board.fields=[{type:'corrosive',r:4,c:0}];s.board.nextPiece=8;
        const db=storage(),{done,result}=act(db,initializeDraft(db,s),launch(2));
        expect(done.snapshot.board.blocks.find(x=>x.id==='armour')).toMatchObject({val:-1,isCorroded:true});
        expect(result.events.filter(e=>e.type==='wall-destroyed')).toEqual([]);
        expect(done.snapshot.board.crusherWalls).toBe(0);
        const next=act(db,done,launch(4));expect(next.done.snapshot.board.crusherWalls).toBe(0);
        expect(next.result.events.filter(e=>e.type==='wall-destroyed')).toEqual([]);
    });
    it('uses shared strike accounting for an actual magnet detonation, lethal and nonlethal',()=>{
        for(const val of [-2,-1]){
            const s=fresh([{id:'magnet',level:3}]);
            s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('pull',4,4,7),cube('wall',3,3,val,true)];
            const {done,result}=play(s);
            expect(result.events.some(e=>e.type==='attract'&&e.id==='pull')).toBe(true);
            expect(done.snapshot.encounter.wallet).toBe(val===-1?15:5);
            expect(done.snapshot.board.crusherWalls).toBe(val===-1?1:0);
            expect(done.snapshot.encounter.eventFragments).toBe(val===-1?1:0);
            expect(result.events.filter(e=>e.type==='wall-destroyed')).toHaveLength(val===-1?1:0);
            if(val===-1){
                expect(result.events.find(e=>e.type==='wall-destroyed').source).toBe('magnet');
                expect(result.events.filter(e=>e.type==='catalyst-wall')).toHaveLength(1);
                expect(done.snapshot.encounter.score-result.events.filter(e=>e.type==='fusion').reduce((n,e)=>n+e.points,0)).toBe(1000);
            }else expect(done.snapshot.board.blocks.find(x=>x.id==='wall').val).toBe(-1);
        }
    });
    it('caps both wall score bonuses at two despite three distinct walls, with a single credited encounter fragment',()=>{
        const s=fresh();s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('w1',3,0,-1),cube('w2',3,1,-1),cube('w3',4,3,-1)];
        const {done,result}=play(s);
        const ids=result.events.filter(e=>e.type==='wall-destroyed').map(e=>e.id);
        expect(ids.sort()).toEqual(['w1','w2','w3']);expect(new Set(ids).size).toBe(3);
        expect(done.snapshot.board.crusherWalls).toBe(3);
        expect(result.events.filter(e=>e.type==='crusher-bonus')).toHaveLength(2);
        expect(result.events.filter(e=>e.type==='catalyst-wall')).toHaveLength(2);
        expect(done.snapshot.encounter.score-result.events.filter(e=>e.type==='fusion').reduce((n,e)=>n+e.points,0)).toBe(2000);
        expect(done.snapshot.encounter.wallet).toBe(45);expect(done.snapshot.encounter.eventFragments).toBe(1);
    });
    it('excludes opening and overrun from permanent crusher progression, and free laser from strike rewards',()=>{
        const opening=fresh();opening.encounter=createEncounter();opening.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('c',4,2,1),cube('wall',4,3,-1)];
        const initial=resolveOpeningBoard(opening);
        expect(initial.events.filter(e=>e.type==='wall-destroyed')).toHaveLength(1);
        expect(initial.board.crusherWalls).toBe(0);expect(initial.evidence.eventGold).toBe(0);expect(initial.evidence.eventFragments).toBe(0);
        expect(initial.events.filter(e=>e.type==='catalyst-wall')).toHaveLength(0);
        const free=fresh();free.board.blocks=[cube('wall',4,4,-3)];
        const direct=play(free,{kind:'gadget',id:'disruptor',r:4,c:4});
        expect(direct.done.snapshot.board.crusherWalls).toBe(1);expect(direct.done.snapshot.encounter.score).toBe(500);
        expect(direct.done.snapshot.encounter.wallet).toBe(0);expect(direct.done.snapshot.encounter.eventFragments).toBe(0);
        expect(direct.done.snapshot.encounter.energy.spent).toBe(0);expect(direct.done.feedback.refunds).toBe(0);
        const s=fresh();s.board.nextPiece=6;s.board.blocks=[cube('a',4,0,6),cube('b',4,1,6),cube('wall',4,4,-1)];
        const db=storage(),first=act(db,initializeDraft(db,s),launch(2));
        expect(first.done.snapshot.encounter.status).toBe('portal');
        const next=act(db,first.done,{kind:'gadget',id:'disruptor',r:4,c:4});
        expect(next.done.snapshot.board.crusherWalls).toBe(0);expect(next.done.snapshot.encounter.score).toBe(first.done.snapshot.encounter.score);
        expect(next.done.snapshot.encounter.eventFragments).toBe(0);
    });
});
