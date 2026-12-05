import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft} from '../saveDraft.js';
import {reactorFusions} from '../fusionRules.js';
import {motionPlan} from '../motion.js';
const fresh=relics=>createInitialReactorDraft({runId:'fusion-rules',seed:'fusion-rules',relics});
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const storage=()=>{const m=new Map();let failing=false;return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(failing)throw Error('quota');m.set(k,v);},fail:v=>{failing=v;}};};
const stage=(db,s,lane)=>{const r=initializeDraft(db,s);expect(r.ok).toBe(true);const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:{kind:'launch',lane,rotation:null}});expect(p.ok).toBe(true);return p;};
const commit=(db,p)=>commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
function play(s,lane){const db=storage(),done=commit(db,stage(db,s,lane));expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;}
describe('Reactor fusion-rule family A',()=>{
    it('Micro-Gravity admits pairs exactly through each level limit, with real score and no false precision credit',()=>{
        for(const lv of [1,2,3])for(const value of [lv,lv+1]){
            const s=fresh([{id:'discount',level:lv}]);s.board.nextPiece=value;s.board.blocks=[cube('match',4,1,value)];
            const done=play(s,2);
            expect(done.snapshot.encounter.score).toBe(value===lv?50*value:0);
            expect(done.snapshot.board.blocks.length).toBe(value===lv?1:2);
            expect(done.snapshot.board.navigation.lastPrecision).toBe(-3);
            if(value===lv)expect(done.snapshot.board.blocks[0].val).toBe(value+1);
        }
    });
    it('Critical Mass requires four ordinary cubes and applies exact 2/3/3 factors and L3 promotion',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'critical_mass',level:lv}]);s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
            expect(play(s,2).snapshot.encounter.score).toBe(0);
            s.board.blocks.push(cube('c',4,2,1));
            const done=play(s,3);
            expect(done.snapshot.encounter.score).toBe(lv===1?300:450);
            expect(done.snapshot.board.blocks.map(b=>b.val)).toEqual([lv===3?3:2]);
        }
    });
    it('composes Micro-Gravity and Critical Mass before first-wave recalled precision, never grants phantom cooldown',()=>{
        const relics=[{id:'discount',level:1},{id:'critical_mass',level:1},{id:'precision_chuck',level:1}];
        const s=fresh(relics);s.board.blocks=[cube('a',4,1,1)];
        expect(play(s,2).snapshot.encounter.score).toBe(0);
        s.board.reservedPiece=1;s.board.reserveRecalled=true;
        const done=play(s,2);
        expect(done.snapshot.encounter.score).toBe(100);expect(done.snapshot.board.navigation.lastPrecision).toBe(0);
        const t=fresh([{id:'discount',level:1},{id:'precision_chuck',level:1}]);t.board.blocks=[cube('a',4,1,1)];t.board.reservedPiece=1;t.board.reserveRecalled=true;
        expect(play(t,2).snapshot.board.navigation.lastPrecision).toBe(-3);
    });
    it('Permafrost enables frozen matches, thaws survivors, and doubles only a group with real ice',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'permafrost',level:lv}]);s.board.blocks=[cube('ice',4,0,1,true),cube('b',4,1,1)];
            const done=play(s,2);expect(done.snapshot.encounter.score).toBe(lv===1?75:150);
            expect(done.snapshot.board.blocks).toHaveLength(1);expect(done.snapshot.board.blocks[0].isFrozen).toBe(false);
            expect(done.feedback.motion.flatMap(f=>f.effects??[]).some(e=>e.type==='double_frost')).toBe(lv>=2);
            s.board.blocks[0].isFrozen=false;expect(play(s,2).snapshot.encounter.score).toBe(75);
        }
    });
    it('keeps Stasis authoritative even with Permafrost and rejects wrapped or diagonal geometry without its relic',()=>{
        const s=fresh([{id:'permafrost',level:3}]);s.board.blocks=[cube('ice',4,0,1,true),cube('b',4,1,1)];s.board.fields=[{type:'stasis',r:4,c:0}];
        expect(play(s,2).snapshot.encounter.score).toBe(0);
        const blocks=[cube('a',4,0,1),cube('b',4,4,1),cube('c',3,4,1)];
        expect(reactorFusions(blocks,'down',s.relics,[],null).fusions).toHaveLength(0);
    });
    it('refreezes at most one non-targeted survivor, with deterministic replay after write failure',()=>{
        const s=fresh([{id:'permafrost',level:3}]);
        s.board.blocks=[cube('a',4,0,1,true),cube('b',4,1,1,true),cube('target1',4,3,7),cube('target2',4,4,8)];
        const a=storage(),b=storage(),pa=stage(a,s,2),pb=stage(b,s,2),done=commit(a,pa);
        expect(done.ok).toBe(true);expect(done.snapshot.board.blocks.filter(q=>q.isFrozen)).toHaveLength(1);
        expect(done.snapshot.board.blocks.find(q=>q.isFrozen).id).toMatch(/^target/);
        const effects=done.feedback.motion.flatMap(f=>f.effects??[]);
        expect(effects.filter(e=>e.type==='freeze'&&e.values.relic==='permafrost')).toHaveLength(1);
        expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='double_frost')).toBe(true);
        b.fail(true);expect(commit(b,pb).error).toBe('storage-write');b.fail(false);
        expect(commit(b,readDraft(b)).raw).toBe(done.raw);
    });
});
