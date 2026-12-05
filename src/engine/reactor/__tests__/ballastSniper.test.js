import {describe,it,expect} from 'vitest';
import {applyGravityStep} from '../../gravity';
import {mapVisualToBoardCoords,getGravityDir} from '../../grid';
import {sniperCells,sealSniperField} from '../physicalRelics.js';
import {scoreFusion} from '../fusionRules.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft} from '../saveDraft.js';
import {motionPlan} from '../motion.js';
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const fresh=relics=>createInitialReactorDraft({runId:'ballast-sniper',seed:'ballast-sniper',relics});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const play=(s,lane)=>{const db=storage(),a=initializeDraft(db,s);expect(a.ok).toBe(true);const p=stageDraft(db,{expectedRaw:a.raw,expectedRevision:a.snapshot.revision,command:{kind:'launch',lane,rotation:null}});expect(p.ok).toBe(true);const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
describe('Ballast and Sniper',()=>{
    it('uses shared ballast threshold, swaps and crushes in four orientations with real routes',()=>{
        for(const lv of [1,2,3])for(const angle of [0,90,180,270]){
            const a={...cube('heavy',0,0,lv===1?6:5),...mapVisualToBoardCoords(2,3,angle)};
            const b={...cube('light',0,0,1),...mapVisualToBoardCoords(2,4,angle)},blocks=[a,b],routes=[];
            const r=applyGravityStep(blocks,getGravityDir(angle),{activeRelics:[{id:'ballast',level:lv}],recordMotion:q=>routes.push(q)});
            expect(r.moved).toBe(true);
            expect(a).toMatchObject(mapVisualToBoardCoords(2,4,angle));
            if(lv===3){expect(b.isDestroyed).toBe(true);expect(a.val).toBe(6);expect(r.events[0].key).toBe('crush');}
            else{expect(b).toMatchObject(mapVisualToBoardCoords(2,3,angle));expect(routes.some(q=>q.id==='light')).toBe(true);expect(r.events[0].key).toBe('ballast');}
            expect(routes.some(q=>q.id==='heavy')).toBe(true);
        }
    });
    it('crushes during committed paid settling without reward, updates max and leaves frozen material alone',()=>{
        const s=fresh([{id:'ballast',level:3}]);s.board.nextPiece=9;s.board.blocks=[cube('light',4,2,1)];
        const done=play(s,2);
        expect(done.snapshot.board.blocks.map(b=>b.val)).toEqual([10]);expect(done.snapshot.board.maxBlock).toBe(10);
        expect(done.snapshot.encounter.score).toBe(0);expect(done.snapshot.encounter.wallet).toBe(0);expect(done.snapshot.encounter.eventFragments).toBe(0);
        expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='crush')).toBe(true);
        s.board.blocks[0].isFrozen=true;expect(play(s,2).snapshot.board.blocks.map(b=>b.val).sort((a,b)=>a-b)).toEqual([1,9]);
    });
    it('promotes only neighboring 1–4 after a real long-shot center, preserving original effect keys',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'sniper',level:lv}]);s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('target',4,3,4)];
            s.board.fields=[{type:'hotzone',r:4,c:2}];
            const done=play(s,2),target=done.snapshot.board.blocks.find(x=>x.id==='target');
            expect(target.val).toBe(5);expect(Boolean(target.isSniperPromoted)).toBe(lv===3);
            expect(done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='sniper-upgrade')).toHaveLength(1);
            expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='upgrade'&&e.values.relic==='sniper')).toBe(true);
            s.board.fields=[];const quiet=play(s,2);expect(quiet.snapshot.board.blocks.find(x=>x.id==='target').val).toBe(4);
        }
    });
    it('uses cardinal and 3x3 neighborhoods, deduplicates wrapped cells, protects permanent fields',()=>{
        expect(sniperCells({r:2,c:2},1,0)).toHaveLength(4);expect(sniperCells({r:2,c:2},2,0)).toHaveLength(8);
        expect(sniperCells({r:0,c:0},3,2)).toHaveLength(8);expect(sniperCells({r:0,c:0},3,0)).toHaveLength(3);
        const permanent=[{type:'hotzone',r:2,c:2}],fields=[...permanent,{type:'stasis',r:2,c:3}];
        expect(sealSniperField(fields,{r:2,c:2},permanent)).toBe(false);expect(sealSniperField(fields,{r:2,c:3},permanent)).toBe(true);expect(fields).toEqual(permanent);
        const s=fresh([{id:'sniper',level:3}]);s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('target',4,3,4)];
        s.board.fields=[{type:'hotzone',r:4,c:2},{type:'stasis',r:4,c:3}];
        const done=play(s,2);expect(done.snapshot.board.fields).toEqual([{type:'hotzone',r:4,c:2}]);
    });
    it('seals a transient hole hit by long sniper III without a free refund or retained cube',()=>{
        const s=fresh([{id:'sniper',level:3}]);s.board.fields=[{type:'blackhole',r:3,c:2}];
        const done=play(s,2);expect(done.snapshot.board.fields).toEqual([]);expect(done.snapshot.board.blocks).toEqual([]);
        expect(done.snapshot.encounter.energy.spent).toBe(1);expect(done.feedback.refunds).toBe(0);
        expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='neutralize')).toBe(true);
    });
    it('scores marked group triple, consumes its mark and rejects unowned provenance',()=>{
        const group=[{...cube('a',4,0,2),isSniperPromoted:true},cube('b',4,1,2),cube('c',4,2,2)];
        const result=scoreFusion({group,val:2,center:group[0]},[{id:'sniper',level:3}],[]);
        expect(result.rules.sniperTriple).toBe(true);expect(result.points).toBe(450);
        const s=fresh([{id:'sniper',level:3}]);s.board.nextPiece=2;s.board.blocks=group.slice(0,2);
        const done=play(s,2);expect(done.snapshot.encounter.score).toBe(450);
        expect(done.snapshot.board.blocks.every(b=>!b.isSniperPromoted)).toBe(true);
        const forged=fresh([]);forged.board.blocks=[group[0]];expect(validDraft(forged)).toBe(false);
    });
});
