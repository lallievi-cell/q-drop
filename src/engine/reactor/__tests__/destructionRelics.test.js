import {describe,it,expect} from 'vitest';
import {phoenixCap,phoenixValue,apocalypseDue,apocalypseTargets} from '../destructionRelics.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft} from '../saveDraft.js';
import {motionPlan} from '../motion.js';
const fresh=relics=>createInitialReactorDraft({runId:'destruction-fixture',seed:'destruction-fixture',relics});
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const prepare=(db,s,lane)=>{const a=initializeDraft(db,s);expect(a.ok).toBe(true);const p=stageDraft(db,{expectedRaw:a.raw,expectedRevision:a.snapshot.revision,command:{kind:'launch',lane,rotation:null}});expect(p.ok).toBe(true);return p;};
const play=(s,lane)=>{const db=storage(),p=prepare(db,s,lane),done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
const rngOf=(...xs)=>()=>{if(!xs.length)throw Error('Unexpected random draw');return xs.shift();};
describe('Destruction and revival bounds',()=>{
    it('matches exact Phoenix chances, value draws and 8+ preservation',()=>{
        expect([1,2,3].map(phoenixCap)).toEqual([2,3,4]);
        expect(phoenixValue(1,7,rngOf(.3))).toBeNull();
        expect(phoenixValue(1,7,rngOf(.299))).toBe(1);
        expect(phoenixValue(2,7,rngOf(.6))).toBeNull();
        expect(phoenixValue(2,7,rngOf(.59,.49))).toBe(2);
        expect(phoenixValue(2,7,rngOf(.59,.5))).toBe(1);
        expect(phoenixValue(3,8,rngOf())).toBe(8);
        expect(phoenixValue(3,7,rngOf(.1))).toBe(2);
        expect(phoenixValue(3,-1,rngOf())).toBeNull();
    });
    it('revives real consumed original IDs once and obeys the phase cap, even with high cubes',()=>{
        const s=fresh([{id:'phoenix',level:3}]);s.board.nextPiece=8;
        s.board.blocks=[cube('a',4,0,8),cube('b',4,1,8)];
        const a=play(s,2);
        expect(a.snapshot.board.phoenixRespawns).toBe(2);
        expect(a.snapshot.board.blocks.map(b=>b.val).sort((a,b)=>a-b)).toEqual([8,8,9]);
        const events=a.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='rebirth');
        expect(events).toHaveLength(2);expect(new Set(events.map(e=>e.id)).size).toBe(2);
        expect(motionPlan(a.feedback.motion).flatMap(f=>f.originalEvents).filter(e=>e.key==='rebirth')).toHaveLength(2);
        s.board.phoenixRespawns=3;expect(play(s,2).snapshot.board.phoenixRespawns).toBe(4);
        s.board.phoenixRespawns=4;expect(play(s,2).snapshot.board.blocks).toHaveLength(1);
    });
    it('preserves deterministic replay even with further low-cube cascades',()=>{
        const s=fresh([{id:'phoenix',level:3},{id:'discount',level:3}]);
        s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('c',4,2,2)];
        const a=storage(),b=storage(),pa=prepare(a,s,3),pb=prepare(b,s,3);
        const resolve=resolveReactorBoard(pa.snapshot,pa.snapshot.pending.command),ids=resolve.events.filter(e=>e.type==='rebirth').map(e=>e.id);
        expect(ids.length).toBeGreaterThan(0);expect(ids.length).toBeLessThanOrEqual(4);expect(new Set(ids).size).toBe(ids.length);
        const commit=(db,p)=>commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
        const x=commit(a,pa),y=commit(b,pb);expect(x.ok).toBe(true);expect(y.ok).toBe(true);expect(x.raw).toBe(y.raw);
    });
    it('only qualifies Apocalypse at combo six on a paid launch, one trigger/action and two/phase',()=>{
        expect(apocalypseDue(3,5,false,0,true)).toBe(false);
        expect(apocalypseDue(1,6,false,0,true)).toBe(true);
        expect(apocalypseDue(3,12,true,0,true)).toBe(false);
        expect(apocalypseDue(3,6,false,2,true)).toBe(false);
        expect(apocalypseDue(3,6,false,0,false)).toBe(false);
    });
    it('never removes walls, Joker or permanent fields; thaws only at level III',()=>{
        const blocks=[cube('a',4,0,1),cube('b',4,1,2,true),cube('c',4,2,5,true),cube('w',4,3,-2),cube('j',4,4,0)];
        const permanent=[{type:'hotzone',r:2,c:2}],fields=[...permanent,{type:'stasis',r:3,c:3}];
        for(const lv of [1,2,3]){
            const t=apocalypseTargets(blocks,fields,lv,permanent);
            expect(t.remove.map(b=>b.id)).toEqual(['a','b']);
            expect(t.thaw.map(b=>b.id)).toEqual(lv===3?['b','c']:[]);
            expect(t.seal).toEqual(lv===3?[fields[1]]:[]);
        }
    });
    it('executes a real second-wave combo6 with Amplifier, bounded compensation and protected thermal center',()=>{
        // Discount pairs 1+1 then 2+2. The detached value1 remains
        // outside both groups until Apocalypse removes it.
        for(const lv of [1,2,3]){
            const s=fresh([{id:'apocalypse',level:lv},{id:'cascade_amp',level:3},{id:'discount',level:2},{id:'thermal_core',level:1}]);
            s.board.blocks=[cube('a',4,0,1),cube('b',3,0,2),cube('victim',4,4,1),cube('ice',4,3,7,true)];
            s.board.fields.push({type:'stasis',r:0,c:4});
            const db=storage(),p=prepare(db,s,1),r=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
            expect(r.evidence.waves).toBe(2);expect(r.board.apocalypseEvents).toBe(1);
            expect(r.events.filter(e=>e.type==='apocalypse')).toHaveLength(1);
            expect(r.board.blocks.some(b=>b.id==='victim')).toBe(false);
            expect(r.board.fields.some(f=>f.r===2&&f.c===2&&f.type==='hotzone')).toBe(true);
            expect(r.board.fields.some(f=>f.type==='stasis')).toBe(lv!==3);
            expect(r.board.blocks.find(b=>b.id==='ice').isFrozen).toBe(lv!==3);
            expect(r.evidence.score-r.events.filter(e=>e.type==='fusion').reduce((n,e)=>n+e.points,0)).toBe(lv===1?50:2550);
            expect(r.evidence.eventGold).toBe(0);
            const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);
            s.board.apocalypseEvents=2;const capped=play(s,1);expect(capped.snapshot.board.apocalypseEvents).toBe(2);expect(capped.snapshot.board.blocks.some(b=>b.id==='victim')).toBe(true);
        }
    });
    it('rejects forged unowned counters',()=>{
        for(const key of ['phoenixRespawns','apocalypseEvents']){const s=fresh([]);s.board[key]=1;expect(validDraft(s)).toBe(false);}
    });
});
