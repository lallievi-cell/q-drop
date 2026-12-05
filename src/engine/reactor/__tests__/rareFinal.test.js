import {describe,it,expect} from 'vitest';
import {wormholePair,swapWormhole,shuffleOccupied} from '../rareRelics.js';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,chooseDraftRotation,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {requiresManualRotation} from '../temporalRelics.js';
import {createReactorRuntime} from '../runtime.js';
import {motionPlan} from '../motion.js';
import {createSeededRng} from '../../prng';
const fresh=ids=>createInitialReactorDraft({runId:'rare-final',seed:'rare-final',relics:ids.map(x=>typeof x==='string'?{id:x,level:1}:x)});
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
const commit=(db,p)=>{expect(p.ok).toBe(true);const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveReserve});expect(done.ok,done.error).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
const act=(db,r,c)=>commit(db,stage(db,r,c));
const launch=lane=>({kind:'launch',lane,rotation:null});
const swap=(first,second)=>({kind:'gadget',id:'wormhole',first,second});
const bang={kind:'gadget',id:'big_bang'},stasis={kind:'gadget',id:'time_stasis'};
describe('Final rare actives',()=>{
    it('validates distinct existing targets and prevents a wall swap into a protected hole',()=>{
        const blocks=[cube('a',4,0,3),cube('wall',4,1,-2),cube('b',4,4,7)],fields=[{type:'blackhole',r:4,c:0}];
        expect(wormholePair(blocks,fields,'a','a')).toBeNull();
        expect(wormholePair(blocks,fields,'a','missing')).toBeNull();
        expect(wormholePair(blocks,fields,'a','wall')).toBeNull();
        expect(swapWormhole(blocks,fields,'a','b')).toMatchObject({ids:['a','b'],r:4,c:0,values:{toR:4,toC:4,relic:'wormhole'}});
        expect(blocks[0]).toMatchObject({r:4,c:4,val:3});expect(blocks[2]).toMatchObject({r:4,c:0,val:7});
    });
    it('consumes only a committed two-target Wormhole, retains both IDs, and projects actual teleport paths',()=>{
        const s=fresh(['wormhole']);s.board.blocks=[cube('a',4,0,3),cube('b',4,4,7)];
        const db=storage(),a=initializeDraft(db,s);
        expect(stage(db,a,swap('a','a')).ok).toBe(false);expect(readDraft(db).raw).toBe(a.raw);
        const done=act(db,a,swap('a','b'));expect(done.snapshot.board.blocks.find(x=>x.id==='a').c).toBe(4);
        expect(done.snapshot.board.blocks.find(x=>x.id==='b').c).toBe(0);
        expect(done.snapshot.gadgets.rareUses.wormhole).toBe(1);expect(done.snapshot.encounter.energy.spent).toBe(0);expect(done.feedback.refunds).toBe(0);
        const frame=motionPlan(done.feedback.motion).find(f=>f.originalEvents.some(e=>e.key==='exchange'));
        expect(frame.sprites.filter(x=>x.teleport).map(x=>x.id).sort()).toEqual(['a','b']);
        expect(stage(db,done,swap('a','b')).ok).toBe(false);
    });
    it('shuffles exactly occupied cells and preserves identity, value and frozen state over 256 seeds',()=>{
        const source=[cube('a',4,0,3,true),cube('b',3,2,7),cube('w',4,3,-2),cube('c',4,4,8)];
        const fields=[{type:'blackhole',r:4,c:0}];
        for(let i=0;i<256;i++){
            const blocks=structuredClone(source),copy=structuredClone(source);
            shuffleOccupied(blocks,fields,createSeededRng(i));shuffleOccupied(copy,fields,createSeededRng(i));
            expect(blocks).toEqual(copy);
            expect(blocks.map(b=>b.r+':'+b.c).sort()).toEqual(source.map(b=>b.r+':'+b.c).sort());
            expect(blocks.map(({id,val,isFrozen})=>({id,val,isFrozen}))).toEqual(source.map(({id,val,isFrozen})=>({id,val,isFrozen})));
            expect(blocks.find(b=>b.r===4&&b.c===0).val).toBeGreaterThanOrEqual(0);
        }
    });
    it('commits Big Bang once, preserves material through its shuffle frame and deterministic reload',()=>{
        const s=fresh(['big_bang']);s.board.blocks=[cube('a',4,0,3,true),cube('b',4,1,7,true),cube('c',4,4,8,true)];
        const a=storage(),b=storage(),x=initializeDraft(a,s),y=initializeDraft(b,s);
        const first=act(a,x,bang),second=act(b,y,bang);expect(first.raw).toBe(second.raw);
        expect(first.snapshot.gadgets.rareUses.big_bang).toBe(1);expect(first.snapshot.encounter.energy.spent).toBe(0);expect(first.feedback.refunds).toBe(0);
        const frame=first.feedback.motion.find(f=>f.effects?.some(e=>e.type==='big_bang'));expect(frame).toBeDefined();
        expect(frame.after.blocks.map(z=>z.id).sort()).toEqual(['a','b','c']);
        expect(stage(a,first,bang).ok).toBe(false);
    });
    it('pauses exactly five paid launches, including Joker, leaving reserve and free gadget outside the count',()=>{
        const s=fresh(['time_stasis']);s.board.rotationRemaining=1;s.board.nextRotationDelta=90;s.board.nextPiece=8;
        s.board.blocks=[cube('laser-target',4,4,9)];
        const db=storage();let r=act(db,initializeDraft(db,s),stasis);
        expect(r.snapshot.board.stasisLaunches).toBe(5);expect(r.snapshot.board.rotationRemaining).toBe(1);
        expect(r.snapshot.encounter.energy.spent).toBe(0);expect(stage(db,r,stasis).ok).toBe(false);
        r=act(db,r,{kind:'reserve'});expect(r.snapshot.board.stasisLaunches).toBe(5);
        r=act(db,r,{kind:'gadget',id:'disruptor',r:4,c:4});expect(r.snapshot.board.stasisLaunches).toBe(5);
        for(let i=0;i<5;i++){
            r=act(db,r,i===0?{...launch(i),joker:true}:launch(i));
            expect(r.snapshot.board.stasisLaunches).toBe(4-i);
            expect(r.snapshot.board.rotationRemaining).toBe(1);expect(r.snapshot.board.angle).toBe(0);
            expect(r.snapshot.board.launchCount).toBe(i+1);
        }
        expect(r.snapshot.encounter.energy.spent).toBe(5);
        const next=act(db,r,launch(0));expect(next.snapshot.board.angle).toBe(90);expect(next.snapshot.board.rotationRemaining).toBe(5);
    });
    it('uses the same manual rotation decision across all countdowns and pause states',()=>{
        for(const lv of [0,1,3])for(let countdown=1;countdown<=8;countdown++)for(let pause=0;pause<=5;pause++){
            const relics=lv?[{id:'giroscopio',level:lv}]:[];
            expect(requiresManualRotation({rotationRemaining:countdown,stasisLaunches:pause},relics)).toBe(lv===3&&countdown===1&&pause===0);
        }
    });
    it('reloads a staged paused launch at each of the five ticks and resumes the manual choice on the sixth, in all orientations',()=>{
        for(const [angle,direction] of [[0,'right'],[90,'up'],[180,'left'],[270,'down']]){
            const s=fresh(['time_stasis',{id:'giroscopio',level:3}]);s.board.angle=angle;s.board.rotationRemaining=1;s.board.nextPiece=8;
            const db=storage();let r=act(db,initializeDraft(db,s),stasis);
            for(let i=0;i<5;i++){
                const p=stage(db,r,launch(i));expect(p.ok,p.error).toBe(true);
                expect(chooseDraftRotation(db,{expectedRaw:p.raw,direction}).ok).toBe(false);
                const runtime=createReactorRuntime(db),restored=runtime.restore();
                expect(restored.ok,restored.error).toBe(true);
                r=readDraft(db);
                expect(r.snapshot.board.angle).toBe(angle);
                expect(r.snapshot.board.rotationRemaining).toBe(1);
                expect(r.snapshot.board.stasisLaunches).toBe(4-i);
                expect(r.snapshot.board.launchCount).toBe(i+1);
                expect(runtime.readFeedback().rotation).toBeNull();
                const second=createReactorRuntime(db);expect(second.restore().ok).toBe(true);
                expect(second.readFeedback()).toBeNull();expect(readDraft(db).raw).toBe(r.raw);
            }
            const runtime=createReactorRuntime(db);expect(runtime.restore().ok).toBe(true);
            const revision=runtime.read().revision,ask=runtime.dispatch(launch(0),revision);
            expect(ask.error).toBe('rotation-required');expect(runtime.read().board.launchCount).toBe(5);
            const resumed=createReactorRuntime(db);expect(resumed.restore().error).toBe('rotation-required');
            const chosen=resumed.chooseRotation(direction,revision);expect(chosen.ok,chosen.error).toBe(true);
            expect(chosen.snapshot.board.angle).toBe(angle+90);
            expect(chosen.snapshot.board.stasisLaunches).toBe(0);
            expect(chosen.snapshot.board.launchCount).toBe(6);
            expect(chosen.snapshot.gadgets.rareUses.time_stasis).toBe(1);
            expect(resumed.readFeedback().rotation).toBe(90);
        }
    });
    it('rejects a resolver that changes the angle or countdown on activating stasis',()=>{
        const s=fresh(['time_stasis']);s.board.rotationRemaining=2;
        for(const key of ['angle','rotationRemaining']){
            const db=storage(),p=stage(db,initializeDraft(db,s),stasis);expect(p.ok).toBe(true);
            const bad=commitDraft(db,{expectedRaw:p.raw,resolve:(snapshot,command)=>{
                const result=resolveReactorBoard(snapshot,command);
                result.board[key]=key==='angle'?90:1;
                return result;
            }});
            expect(bad.ok).toBe(false);expect(readDraft(db).raw).toBe(p.raw);
            expect(readDraft(db).snapshot.gadgets.rareUses.time_stasis).toBe(0);
        }
    });
    it('suppresses manual rotation prompt during stasis and rejects premature manual choices',()=>{
        const s=fresh(['time_stasis',{id:'giroscopio',level:3}]);s.board.rotationRemaining=1;
        const db=storage(),a=act(db,initializeDraft(db,s),stasis),p=stage(db,a,launch(2));
        expect(chooseDraftRotation(db,{expectedRaw:p.raw,direction:'right'}).ok).toBe(false);
        expect(commit(db,p).snapshot.board.stasisLaunches).toBe(4);
        const bad=fresh([]);bad.board.stasisLaunches=1;expect(validDraft(bad)).toBe(false);
    });
});
