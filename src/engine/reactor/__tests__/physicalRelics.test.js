import {describe,it,expect} from 'vitest';
import {mirrorCount,spawnMirrors,attractBlocks,inheritMirrorLineage} from '../physicalRelics.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft} from '../saveDraft.js';
import {motionPlan} from '../motion.js';
import {mapBoardToVisualCoords} from '../../grid';
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const fresh=relics=>createInitialReactorDraft({runId:'physical-fixture',seed:'physical-fixture',relics});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const prepare=(db,s,lane)=>{const a=initializeDraft(db,s);expect(a.ok).toBe(true);const p=stageDraft(db,{expectedRaw:a.raw,expectedRevision:a.snapshot.revision,command:{kind:'launch',lane,rotation:null}});expect(p.ok).toBe(true);return p;};
const play=(s,lane)=>{const db=storage(),p=prepare(db,s,lane),done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
const noDraw=()=>{throw Error('Unexpected RNG draw');};
describe('Physical relics and actual transfer provenance',()=>{
    it('pulls one axial cell at original radii and extends only a boosted diagonal origin',()=>{
        for(const lv of [1,2,3])for(const boosted of [false,true]){
            const a=cube('center',4,0,2),b=cube('far',4,4,7),blocks=[a,b];
            const q=attractBlocks(blocks,[],a,lv,boosted);
            expect(q.events.length).toBe(boosted?1:0);
            expect(b.c).toBe(boosted?3:4);
            const c=cube('mid',4,3,6),r=attractBlocks([a,c],[],a,lv,false);
            expect(r.events.length).toBe(lv>=2?1:0);
        }
    });
    it('does not pull diagonal, frozen, selected, new clone, wall or Joker targets, or enter occupied/hole cells',()=>{
        const a=cube('center',2,2,2),blocks=[a,cube('frozen',0,2,4,true),cube('selected',2,0,4),
            cube('clone',2,4,4),cube('wall',4,2,-1),cube('diag',0,0,2),cube('joker',4,4,0)];
        expect(attractBlocks(blocks,[],a,3,true,new Set(['selected','clone'])).events).toEqual([]);
        expect(attractBlocks([a,cube('b',2,4,4)],[{type:'blackhole',r:2,c:3}],a,3,true).events).toEqual([]);
        expect(attractBlocks([a,cube('b',2,4,4),cube('w',2,3,-3)],[],a,3,true).events).toEqual([]);
    });
    it('unions level-3 detonation walls exactly once for each origin',()=>{
        const a=cube('center',2,2,2),b=cube('left',2,0,7),c=cube('top',0,2,8),w=cube('shared',1,1,-2);
        const q=attractBlocks([a,b,c,w],[],a,3,false);
        expect(q.events).toHaveLength(2);expect(q.walls.map(x=>x.id)).toEqual(['shared']);
        expect(w.val).toBe(-2);
    });
    it('has real magnet movement and rotated original optical coordinates after a committed fusion',()=>{
        const s=fresh([{id:'magnet',level:2}]);s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('pull',4,4,7)];
        // Three cubes on the bottom row put the canonical center at c=1.
        // The target c=4 is exactly within Magnet II's range of three.
        const done=play(s,2),events=done.feedback.motion.flatMap(f=>f.effects??[]),moved=events.find(e=>e.type==='attract');
        expect(done.snapshot.board.blocks.find(x=>x.val===2)).toMatchObject({r:4,c:1});
        expect(moved).toMatchObject({id:'pull',r:4,c:3,values:{from:{r:4,c:4}}});
        expect(done.snapshot.board.blocks.find(x=>x.id==='pull').c).toBe(3);
        for(const angle of [0,90,180,270]){
            const frame={kind:'settle',before:{angle,blocks:[cube('pull',4,4,7)],fields:[]},after:{angle,blocks:[cube('pull',4,3,7)],fields:[]},effects:[moved]};
            const step=motionPlan([frame])[0];
            expect(step.originalEvents[0]).toMatchObject({key:'attract',...mapBoardToVisualCoords(4,3,angle),values:{from:mapBoardToVisualCoords(4,4,angle)}});
        }
    });
    it('enforces mirror phase and action caps, level-3 extra promotion and no clone recursion',()=>{
        for(const lv of [1,2,3]){
            expect(mirrorCount(lv,3,0,false,false)).toBe(0);
            expect(mirrorCount(lv,4,0,false,false)).toBe(lv===1?1:2);
            expect(mirrorCount(lv,4,0,true,false)).toBe(0);
            expect(mirrorCount(lv,4,0,false,true)).toBe(0);
            const s=fresh([{id:'mirror',level:lv}]);s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('c',4,2,1)];
            const done=play(s,3),copies=done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='duplicate');
            expect(copies).toHaveLength(lv===1?1:2);
            expect(done.snapshot.board.mirrorClones).toBe(copies.length);
            expect(copies.every(e=>e.values.value===(lv===3?3:2))).toBe(true);
            expect(new Set(copies.map(e=>e.id)).size).toBe(copies.length);
            s.board.mirrorClones=lv===1?2:3;expect(play(s,3).snapshot.board.mirrorClones).toBe(s.board.mirrorClones);
        }
        const forged=fresh([]);forged.board.mirrorClones=1;expect(validDraft(forged)).toBe(false);
    });
    it('propagates same-action clone exclusion across ordinary surviving centers',()=>{
        const lineage=new Set(['clone']);
        const a=cube('normal-a',4,0,2),clone=cube('clone',4,1,2),b=cube('normal-b',4,2,3);
        expect(inheritMirrorLineage(lineage,[a,clone],a)).toBe(true);
        expect(inheritMirrorLineage(lineage,[b,{...a,val:3}],b)).toBe(true);
        expect(mirrorCount(3,4,0,false,lineage.has(b.id))).toBe(0);
        const source=cube('source',4,0,5),target={...b,r:4,c:3};
        expect(attractBlocks([source,target],[],source,3,false,lineage).events).toEqual([]);
        expect(inheritMirrorLineage(lineage,[source],source)).toBe(false);
        expect(lineage.has(source.id)).toBe(false);
    });
    it('limits clones to safe free cells, caps value, never draws on full board',()=>{
        const blocks=[];for(let r=0;r<5;r++)for(let c=0;c<5;c++)if(r!==0||c>1)blocks.push(cube('b'+r+c,r,c,-3));
        const fields=[{type:'blackhole',r:0,c:0}],events=spawnMirrors(blocks,fields,{r:4,c:4},9,3,2,()=>.9,()=> 'clone');
        expect(events).toHaveLength(1);expect(events[0]).toMatchObject({id:'clone',r:0,c:1,values:{value:10}});
        expect(spawnMirrors(blocks,fields,{r:4,c:4},9,3,2,noDraw,()=> 'another')).toEqual([]);
    });
    it('replays mixed clone and magnet action byte-identically',()=>{
        const s=fresh([{id:'mirror',level:3},{id:'magnet',level:3},{id:'diagonal',level:3}]);
        s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('c',4,2,1),cube('far',4,4,7)];
        const a=storage(),b=storage(),pa=prepare(a,s,3),pb=prepare(b,s,3);
        const commit=(db,p)=>commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
        const x=commit(a,pa),y=commit(b,pb);expect(x.ok).toBe(true);expect(y.ok).toBe(true);expect(x.raw).toBe(y.raw);
        expect(x.snapshot.board.mirrorClones).toBe(2);expect(validDraft(x.snapshot)).toBe(true);
    });
});
