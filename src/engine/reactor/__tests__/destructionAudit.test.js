import {describe,it,expect} from 'vitest';
import {phoenixEligible} from '../destructionRelics.js';
import {inheritMirrorLineage} from '../physicalRelics.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {createSeededRng} from '../../prng';
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const fresh=relics=>createInitialReactorDraft({runId:'destruction-audit',seed:'destruction-audit',relics});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const prepare=(db,s,lane)=>{const a=initializeDraft(db,s);expect(a.ok,a.error).toBe(true);const p=stageDraft(db,{expectedRaw:a.raw,expectedRevision:a.snapshot.revision,command:{kind:'launch',lane,rotation:null}});expect(p.ok,p.error).toBe(true);return p;};
const commit=(db,p,resolve=resolveReactorBoard)=>commitDraft(db,{expectedRaw:p.raw,resolve});
describe('Cross-family revival and devastation audit',()=>{
    it('restricts same-action revival to original pieces, including propagated mirror lineage',()=>{
        const originals=new Set(['a','b','launch','joker','wall']),attempted=new Set(['b']),lineage=new Set(['clone']);
        const a=cube('a',4,0,3),clone=cube('clone',4,1,3);
        expect(phoenixEligible(a,originals,attempted,lineage)).toBe(true);
        expect(phoenixEligible(cube('launch',4,2,1),originals,attempted,lineage)).toBe(true);
        for(const [id,val] of [['b',3],['clone',3],['prism',3],['cascade',3],['bulldozer',1],['joker',0],['wall',-1]]){
            expect(phoenixEligible(cube(id,4,0,val),originals,attempted,lineage)).toBe(false);
        }
        inheritMirrorLineage(lineage,[a,clone],a);
        expect(phoenixEligible(a,originals,attempted,lineage)).toBe(false);
        // Lineage is action-local: on the following paid action it is ordinary material.
        expect(phoenixEligible(a,new Set(['a']),new Set(),new Set())).toBe(true);
    });
    it('revives true ten-fusion casualties but never the collateral victims of the singularity',()=>{
        const s=fresh([{id:'phoenix',level:3}]);s.board.nextPiece=10;s.board.maxBlock=10;
        s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10),cube('collateral',3,1,7,true),cube('remote',4,4,8)];
        const db=storage(),p=prepare(db,s,2),r=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
        expect(r.events.filter(e=>e.type==='singularity')).toHaveLength(1);
        const rebirths=r.events.filter(e=>e.type==='rebirth');
        expect(rebirths).toHaveLength(2);expect(rebirths.map(e=>e.id)).not.toContain('collateral');
        expect(r.board.blocks.some(b=>b.id==='collateral')).toBe(false);expect(r.board.blocks.some(b=>b.id==='remote')).toBe(true);
        expect(r.board.runMultiplier).toBe(2);expect(r.board.phoenixRespawns).toBe(2);
        expect(r.evidence.score-r.events.filter(e=>e.type==='fusion').reduce((n,e)=>n+e.points,0)).toBe(5000);
        const done=commit(db,p);expect(done.ok,done.error).toBe(true);expect(validDraft(done.snapshot)).toBe(true);
    });
    it('combines mirror, phoenix, apocalypse and amplified cascades across deterministic seed fixtures',()=>{
        for(let seed=0;seed<64;seed++){
            const s=fresh([{id:'mirror',level:3},{id:'phoenix',level:3},{id:'apocalypse',level:3},{id:'cascade_amp',level:3},{id:'discount',level:3},{id:'thermal_core',level:1}]);
            s.board.rngState=createSeededRng(seed).getState();
            s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('c',4,2,1),cube('d',3,0,2),cube('e',3,1,2),cube('f',4,4,7,true)];
            const db=storage(),p=prepare(db,s,3),r=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
            const rebirths=r.events.filter(e=>e.type==='rebirth'),mirrors=r.events.filter(e=>e.type==='duplicate'),devastations=r.events.filter(e=>e.type==='apocalypse');
            const originalIds=new Set([...s.board.blocks.map(b=>b.id),...r.events.filter(e=>e.type==='launch').map(e=>e.id)]);
            expect(rebirths.every(e=>originalIds.has(e.id))).toBe(true);
            expect(new Set(rebirths.map(e=>e.id)).size).toBe(rebirths.length);
            expect(rebirths.length).toBeLessThanOrEqual(4);expect(mirrors.length).toBeLessThanOrEqual(2);expect(devastations.length).toBeLessThanOrEqual(1);
            expect(r.board.fields).toContainEqual({type:'hotzone',r:2,c:2});
            expect(new Set(r.board.blocks.map(b=>b.r+':'+b.c)).size).toBe(r.board.blocks.length);
            const done=commit(db,p);expect(done.ok,done.error).toBe(true);expect(validDraft(done.snapshot)).toBe(true);
            const other=storage(),again=commit(other,prepare(other,s,3));expect(again.raw).toBe(done.raw);
        }
    });
    it('rejects counters unsupported by actual receipts, without publishing an action',()=>{
        for(const [id,key] of [['phoenix','phoenixRespawns'],['mirror','mirrorClones'],['apocalypse','apocalypseEvents']]){
            const s=fresh([{id,level:3}]),db=storage(),p=prepare(db,s,2);
            const bad=commit(db,p,(snapshot,command)=>{
                const r=resolveReactorBoard(snapshot,command);r.board[key]++;return r;
            });
            expect(bad.ok,key).toBe(false);expect(readDraft(db).raw).toBe(p.raw);
            expect(readDraft(db).snapshot.board[key]).toBe(0);
        }
    });
    it('resets phase destruction budgets on actual extraction and entry, preserving run progression',()=>{
        const s=fresh([{id:'phoenix',level:3},{id:'mirror',level:3},{id:'apocalypse',level:3}]);
        // Previously earned mirror/apocalypse counts are seeded fixture state.
        // Phoenix and the clear themselves come from a genuine ten-fusion.
        s.board.mirrorClones=2;s.board.apocalypseEvents=1;
        s.board.nextPiece=10;s.board.maxBlock=10;s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];
        const db=storage(),done=commit(db,prepare(db,s,2));expect(done.ok,done.error).toBe(true);
        expect(done.snapshot.board.phoenixRespawns).toBe(2);
        expect(done.snapshot.board.runMultiplier).toBe(2);
        expect(['portal','extract']).toContain(done.snapshot.encounter.status);
        const extract=stageDraft(db,{expectedRaw:done.raw,expectedRevision:done.snapshot.revision,command:{kind:'extract'}});
        expect(extract.ok,extract.error).toBe(true);
        const shop=commit(db,extract);expect(shop.ok,shop.error).toBe(true);
        const enter=stageDraft(db,{expectedRaw:shop.raw,expectedRevision:shop.snapshot.revision,command:{kind:'enter',type:'transit',maintenance:[]}});
        expect(enter.ok,enter.error).toBe(true);
        for(const key of ['phoenixRespawns','mirrorClones','apocalypseEvents']){
            const bad=commitDraft(db,{expectedRaw:enter.raw,resolveEntry:(snapshot,command,next)=>{
                const r=resolvePhaseTwoEntry(snapshot,command,next);r.board[key]=1;return r;
            }});
            expect(bad.ok,key).toBe(false);expect(readDraft(db).raw).toBe(enter.raw);
        }
        const entered=commitDraft(db,{expectedRaw:enter.raw,resolveEntry:resolvePhaseTwoEntry});
        expect(entered.ok,entered.error).toBe(true);
        expect(entered.snapshot.encounter.contract.phase).toBe(2);
        expect(entered.snapshot.board).toMatchObject({phoenixRespawns:0,mirrorClones:0,apocalypseEvents:0,runMultiplier:2});
        expect(validDraft(entered.snapshot)).toBe(true);
    });
    it('rejects duplicate or synthetic rebirth receipts even with a matching counter',()=>{
        for(const ids of [['a','a'],['synthetic']]){
            const s=fresh([{id:'phoenix',level:3}]);s.board.blocks=[cube('a',4,0,7)];
            const db=storage(),p=prepare(db,s,2);
            const bad=commit(db,p,(snapshot,command)=>{
                const r=resolveReactorBoard(snapshot,command);
                r.board.phoenixRespawns=ids.length;
                r.events.push(...ids.map(id=>({type:'rebirth',id,r:4,c:0,values:{relic:'phoenix',value:1}})));
                return r;
            });
            expect(bad.ok).toBe(false);expect(readDraft(db).raw).toBe(p.raw);
        }
    });
});
