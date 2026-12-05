import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {reactorWallCount} from '../coreLoadout.js';
import {mapVisualToBoardCoords} from '../../grid';
const fresh=(name,relics=[])=>createInitialReactorDraft({runId:'heavy-test',seed:'heavy-test',configurationId:'core_heavy:'+name,relics});
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const shot=lane=>({kind:'launch',lane,rotation:null});
const stage=(db,r,command)=>{const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});expect(p.ok,p.error).toBe(true);return p;};
const act=(db,r,command)=>{const p=stage(db,r,command),done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry});expect(done.ok,done.error).toBe(true);return done;};
const play=(s,c)=>{const db=storage();return act(db,initializeDraft(db,s),c);};
describe('Heavy configurations and real wall receipts',()=>{
    it('preserves starter relic and canonical initial walls without duplicating fixture ownership',()=>{
        const d=fresh('demolisher');expect(d.relics).toEqual([{id:'bulldozer',level:1}]);expect(d.board.blocks).toEqual([]);
        expect(fresh('demolisher',[{id:'bulldozer',level:2}]).relics).toEqual([{id:'bulldozer',level:2}]);
        expect(fresh('recycler').board.blocks).toEqual([cube('configuration-wall-0',4,2,-1)]);
        expect(fresh('titan').board.blocks).toEqual([cube('configuration-wall-0',4,1,-1),cube('configuration-wall-1',4,3,-1)]);
        for(const name of ['recycler','titan'])expect(fresh(name).relics).toEqual([]);
        const invalid=structuredClone(d);invalid.initialRelics=[];invalid.relics=[];expect(validDraft(invalid)).toBe(false);
    });
    it('credits 12 per real destruction, capped at 36, independently of acquired Bulldozer',()=>{
        for(const starting of [0,24,36])for(const bulldozer of [0,1]){
            const s=fresh('recycler',bulldozer?[{id:'bulldozer',level:1}]:[]);
            s.board.coreWallGold=starting;s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('w1',3,0,-1),cube('w2',3,1,-1),cube('w3',4,3,-1)];
            const done=play(s,shot(2));expect(done.snapshot.board.coreWallGold).toBe(36);
            expect(done.feedback.creditedGold).toBe(36-starting+45*bulldozer);
            expect(done.snapshot.encounter.eventFragments).toBe(1);
        }
        const s=fresh('recycler');s.board.blocks=[cube('w',4,4,-3)];
        const done=play(s,{kind:'gadget',id:'disruptor',r:4,c:4});expect(done.snapshot.board.coreWallGold).toBe(12);
        expect(done.snapshot.encounter.energy.spent).toBe(0);
    });
    it('shares one Titan and Breach Bit primary hit per three-launch cycle in all orientations',()=>{
        for(const angle of [0,90,180,270])for(const breach of [false,true]){
            const s=fresh('titan',breach?[{id:'breach_bit',level:1}]:[]);s.board.angle=angle;
            s.board.blocks=[{...cube('wall',4,2,-3),...mapVisualToBoardCoords(2,4,angle)}];
            const db=storage(),first=act(db,initializeDraft(db,s),shot(2));
            expect(first.snapshot.board.blocks.find(x=>x.id==='wall').val).toBe(-2);
            expect(first.snapshot.board.navigation.lastBreach).toBe(0);expect(first.feedback.navigationEvents).toContain('breach');
            // Another direct contact in the same cycle cannot spend a second hit.
            const next=structuredClone(first.snapshot);next.board.blocks=next.board.blocks.filter(b=>b.val<0);
            const d=storage(),second=act(d,initializeDraft(d,next),shot(2));
            expect(second.snapshot.board.blocks.find(x=>x.id==='wall').val).toBe(-2);
            expect(second.feedback.navigationEvents).not.toContain('breach');
        }
    });
    it('uses the ordinary P3 wall budget and Heavy-only P2 wall except for Titan, resets phase gold',()=>{
        for(const name of ['demolisher','recycler','titan']){
            const s=fresh(name);s.board.nextPiece=10;s.board.maxBlock=10;s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];
            const db=storage(),clear=act(db,initializeDraft(db,s),shot(2)),shop=act(db,clear,{kind:'extract'}),entered=act(db,shop,{kind:'enter',type:'transit',maintenance:[]});
            expect(entered.snapshot.board.blocks.filter(b=>b.id==='reactor-p2-wall')).toHaveLength(name==='titan'?0:1);
            expect(entered.snapshot.board.coreWallGold).toBe(0);expect(entered.snapshot.configurationId).toBe(s.configurationId);
            expect(reactorWallCount(s.configurationId,3)).toBe(1);
        }
    });
    it('rejects forged Heavy counters and source receipts without committing',()=>{
        const s=fresh('titan');s.board.coreWallGold=12;expect(validDraft(s)).toBe(false);
        const t=fresh('recycler');t.board.blocks=[cube('wall',4,4,-1)];const db=storage(),init=initializeDraft(db,t),p=stage(db,init,{kind:'gadget',id:'disruptor',r:4,c:4});
        const forged=commitDraft(db,{expectedRaw:p.raw,resolve:(snapshot,command)=>{const r=resolveReactorBoard(snapshot,command);r.board.coreWallGold=24;return r;}});
        expect(forged.ok).toBe(false);expect(readDraft(db).raw).toBe(p.raw);
        expect(commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard}).ok).toBe(true);
    });
});
