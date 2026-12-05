import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft} from '../saveDraft.js';
import {reactorFusions,wrappedCell,fusionWalls,diagonalBonus,singularityArea,fusionGroupFactor,assimilationPrey,scoreFusion} from '../fusionRules.js';
import {buildGrid} from '../../grid';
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


describe('Reactor fusion-rule family B: diagonal and toroidal geometry',()=>{
    it('requires actual diagonal geometry, doubles score and only the group thermal gold at levels 2/3',()=>{
        for(const lv of [0,1,2,3]){
            const s=fresh(lv?[{id:'diagonal',level:lv}]:[]);
            s.board.blocks=[cube('left',4,0,1),cube('right',4,2,1),cube('wall',4,1,-3)];
            s.board.fields=[{type:'hotzone',r:4,c:0}];
            const done=play(s,1);
            expect(done.snapshot.encounter.score).toBe(lv===0?0:lv===1?375:750);
            expect(done.snapshot.encounter.wallet).toBe(lv===0?0:lv===1?10:20);
            expect(done.snapshot.board.diagonalGold).toBe(lv>=2?10:0);
        }
    });
    it('limits diagonal extra gold independently of wallet and other group rewards',()=>{
        expect(diagonalBonus(30,0)).toBe(20);expect(diagonalBonus(10,17)).toBe(3);expect(diagonalBonus(10,20)).toBe(0);
        const s=fresh([{id:'diagonal',level:2}]);s.board.diagonalGold=17;
        s.board.blocks=[cube('left',4,0,1),cube('right',4,2,1),cube('wall',4,1,-3)];
        s.board.fields=[{type:'hotzone',r:4,c:0}];
        const done=play(s,1);expect(done.snapshot.board.diagonalGold).toBe(20);expect(done.snapshot.encounter.wallet).toBe(13);
        const invalid=fresh([]);invalid.board.diagonalGold=1;expect(validDraft(invalid)).toBe(false);
    });
    it('wraps horizontal seams at L1, vertical seams only L2+, with no duplicate group IDs',()=>{
        const x=[cube('a',4,0,1),cube('b',4,4,1),cube('c',4,3,1)];
        const y=[cube('a',0,2,1),cube('b',4,2,1),cube('c',3,2,1)];
        for(const lv of [0,1,2,3]){
            const relics=lv?[{id:'mobius_strip',level:lv}]:[];
            const fx=reactorFusions(structuredClone(x),'down',relics,[],null).fusions;
            const fy=reactorFusions(structuredClone(y),'right',relics,[],null).fusions;
            expect(fx.length).toBe(lv?1:0);expect(fy.length).toBe(lv>=2?1:0);
            for(const q of [...fx,...fy]){expect(q.isParadox).toBe(true);expect(new Set(q.group.map(b=>b.id)).size).toBe(3);}
        }
    });
    it('applies paradox multiplier only to genuine wrapped groups; one damage per wall per group',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'mobius_strip',level:lv}]);
            s.board.blocks=[cube('a',4,0,1),cube('b',4,4,1),cube('near',4,2,-3),cube('far',3,3,-3),cube('support',4,3,8)];
            const done=play(s,1);
            expect(done.snapshot.encounter.score).toBe(lv===3?225:75);
            expect(done.snapshot.board.blocks.find(b=>b.id==='near').val).toBe(-2);
            expect(done.snapshot.board.blocks.find(b=>b.id==='far').val).toBe(lv===3?-2:-3);
            const effects=done.feedback.motion.flatMap(f=>f.effects??[]);
            expect(effects.filter(e=>e.type==='wall-damaged'&&e.id==='near')).toHaveLength(1);
            expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='paradox_triple')).toBe(lv===3);
        }
    });
    it('deduplicates wall adjacency and global targets, and wraps singularity area without duplicate cells',()=>{
        const a=cube('a',4,0,1),b=cube('b',4,4,-3),c=cube('c',0,0,-2),d=cube('d',2,2,-3),blocks=[a,b,c,d];
        expect(wrappedCell(5,-1,1)).toBeNull();expect(wrappedCell(5,-1,2)).toEqual({r:0,c:4});
        expect(fusionWalls([a],blocks,buildGrid(blocks),1,false).map(x=>x.id)).toEqual(['b']);
        expect(new Set(fusionWalls([a],blocks,buildGrid(blocks),3,true).map(x=>x.id))).toEqual(new Set(['b','c','d']));
        expect(singularityArea(blocks,a,2).map(x=>x.id)).toEqual(['a','b','c']);
    });
    it('composes wrapped diagonal and frost with minimum-group rules without duplicate consumption',()=>{
        const s=fresh([{id:'diagonal',level:2},{id:'mobius_strip',level:3},{id:'permafrost',level:2},{id:'discount',level:1}]);
        s.board.blocks=[cube('a',4,4,1,true),cube('b',4,1,1)];
        const done=play(s,0);
        // Horizontal seam connects all three; no actual diagonal in this group.
        expect(done.snapshot.encounter.score).toBe(450);
        expect(done.snapshot.board.blocks.map(b=>b.val)).toEqual([2]);
    });
});


describe('Reactor fusion-rule family C: assimilation and sequences',()=>{
    const resolve=(s,lane)=>{const db=storage(),p=stage(db,s,lane);return resolveReactorBoard(p.snapshot,p.snapshot.pending.command);};
    it('uses the maximum real value, half score and a strict mixed-group gap',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'assimilation',level:lv}]);s.board.nextPiece=6;
            s.board.blocks=[cube('a',4,0,5),cube('b',4,1,6)];
            const r=resolve(s,2);
            expect(r.evidence.score).toBe(1200);expect(r.board.blocks.map(b=>b.val)).toEqual([7]);
            expect(r.events.some(e=>e.type==='assimilation')).toBe(true);
            s.board.blocks[0].val=4;
            const gap=resolve(s,2);expect(gap.evidence.score).toBe(lv===1?0:1200);
        }
        const relics=[{id:'assimilation',level:2}];
        const branch=[cube('a',2,2,6),cube('low',1,2,4),cube('high',3,2,8),cube('same',2,1,6)];
        for(const f of reactorFusions(branch,'down',relics,[],null).fusions){
            const values=f.group.filter(b=>b.val>0).map(b=>b.val);
            expect(Math.max(...values)-Math.min(...values)).toBeLessThanOrEqual(2);
        }
    });
    it('does not turn a mixed group of small values or a maximum block into assimilation',()=>{
        const relics=[{id:'assimilation',level:3}];
        for(const values of [[3,4,5],[8,9,10]]){
            const blocks=values.map((v,c)=>cube('b'+c,4,c,v));
            expect(reactorFusions(blocks,'down',relics,[],null).fusions).toHaveLength(0);
        }
    });
    it('crushes one layer of small numeric prey before settling, not walls or Joker, no loot',()=>{
        const s=fresh([{id:'assimilation',level:3}]);s.board.nextPiece=8;
        s.board.blocks=[cube('prey',4,2,1),cube('wall',4,3,-2)];
        const done=play(s,2);
        expect(done.snapshot.board.blocks.map(b=>b.val).sort((a,b)=>a-b)).toEqual([-2,8]);
        expect(done.snapshot.encounter.score).toBe(0);expect(done.snapshot.encounter.wallet).toBe(0);expect(done.snapshot.encounter.eventFragments).toBe(0);
        expect(done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='assimilation'&&e.values.crushed)).toHaveLength(1);
        for(const [dir,dr,dc] of [['down',1,0],['up',-1,0],['right',0,1],['left',0,-1]]){
            const p=cube('predator',2,2,8),target=cube('prey',2+dr,2+dc,2);
            expect(assimilationPrey([p,target],dir)).toEqual([target]);
            expect(assimilationPrey([p,{...target,val:-1}],dir)).toEqual([]);
            expect(assimilationPrey([p,{...target,val:0}],dir)).toEqual([]);
        }
    });
    it('scores consecutive lengths 3/4/5 with the actual V2 factors 1.5/3/5 and promotes maximum',()=>{
        for(const [lv,n,score] of [[1,3,337],[2,4,1800],[3,5,10000]]){
            const s=fresh([{id:'sequencer',level:lv}]);s.board.nextPiece=n;
            s.board.blocks=Array.from({length:n-1},(_,i)=>cube('b'+i,4,i,i+1));
            const r=resolve(s,n-1);
            expect(r.evidence.score).toBe(score);expect(r.board.blocks.map(b=>b.val)).toEqual([n+1]);
            expect(r.events.find(e=>e.type==='straight').values.count).toBe(n);
        }
    });
    it('supports descending sequences, one Joker, stasis, critical minimum and seam geometry',()=>{
        const seq=[{id:'sequencer',level:3}];
        const blocks=[cube('a',4,0,3),cube('j',4,1,0),cube('b',4,2,1)];
        expect(reactorFusions(blocks,'down',seq,[],null).fusions[0]).toMatchObject({isSequential:true,val:3,length:3});
        expect(reactorFusions(blocks,'down',seq,[{type:'stasis',r:4,c:1}],null).fusions).toHaveLength(0);
        expect(reactorFusions(blocks,'down',[...seq,{id:'critical_mass',level:1}],[],null).fusions).toHaveLength(0);
        const seam=[cube('a',4,3,1),cube('b',4,4,2),cube('c',4,0,3)];
        expect(reactorFusions(seam,'down',[...seq,{id:'mobius_strip',level:1}],[],null).fusions[0]).toMatchObject({isSequential:true,isParadox:true});
    });
    it('selects overlapping candidates using V2 group value and consumes each id once',()=>{
        const relics=[{id:'sequencer',level:3}];
        const blocks=[cube('a',4,0,1),cube('b',4,1,2),cube('c',4,2,3),cube('d',4,3,4),cube('e',4,4,5),
            cube('f',3,4,5),cube('g',2,4,5)];
        const {fusions,targetedBlockIds}=reactorFusions(blocks,'down',relics,[],null);
        expect(fusions).toHaveLength(1);expect(fusions[0]).toMatchObject({isSequential:true,length:5});
        expect(targetedBlockIds.size).toBe(5);expect(fusionGroupFactor(fusions[0])).toBe(5);
    });
});


describe('Authoritative fusion priority and provenance',()=>{
    it('prefers the genuinely higher-scoring hotzone match over an overlapping cold sequence',()=>{
        const relics=[{id:'sequencer',level:2}];
        const blocks=[cube('a',4,0,1),cube('b',4,1,2),cube('c',4,2,3),cube('d',4,3,4),
            cube('e',3,3,4),cube('f',2,3,4)];
        expect(reactorFusions(blocks,'down',relics,[],null).fusions[0]).toMatchObject({isSequential:true,length:4});
        const fields=[{type:'hotzone',r:3,c:3},{type:'hotzone',r:2,c:3}];
        const best=reactorFusions(blocks,'down',relics,fields,null).fusions[0];
        expect(best.group.map(b=>b.val)).toEqual([4,4,4]);
        expect(best.isSequential).toBeUndefined();
        expect(scoreFusion(best,relics,fields).points).toBe(4050);
    });
    it('does not mutate even a frozen input array when detecting a paradox group',()=>{
        const blocks=Object.freeze([cube('a',4,0,1),cube('b',4,4,1),cube('c',4,3,1)].map(Object.freeze));
        const before=JSON.stringify(blocks);
        const result=reactorFusions(blocks,'down',[{id:'mobius_strip',level:3}],[],null);
        expect(result.fusions[0].isParadox).toBe(true);
        expect(JSON.stringify(blocks)).toBe(before);
    });
    it('uses the same exact group score under all local factors and common wave multipliers',()=>{
        const group=[cube('a',4,0,1,true),cube('b',3,1,1),cube('c',2,2,1),cube('d',2,3,1)];
        const f={group,val:1,center:group[0],isDiagonal:true,isParadox:true};
        const relics=[{id:'critical_mass',level:3},{id:'permafrost',level:2},{id:'diagonal',level:2},{id:'mobius_strip',level:3}];
        const result=scoreFusion(f,relics,[{type:'hotzone',r:4,c:0}],{combo:2,multiplier:1.5,rotationFactor:3});
        expect(result.rules.factor).toBe(36);expect(result.rules.promotion).toBe(2);
        expect(result.points).toBe(243000);
    });
    it('does not award large-match fragments for impure assimilation',()=>{
        const s=fresh([{id:'assimilation',level:2}]);s.board.nextPiece=6;
        s.board.blocks=[cube('a',4,0,5),cube('b',4,1,6),cube('c',4,2,6),cube('d',4,3,6),cube('e',4,4,6)];
        const db=storage(),p=stage(db,s,0),r=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
        expect(r.events.find(e=>e.type==='fusion').size).toBe(6);
        expect(r.evidence.eventFragments).toBe(0);
    });
});
