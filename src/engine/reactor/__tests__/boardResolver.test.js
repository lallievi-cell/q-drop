import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,readDraft,stageDraft,chooseDraftRotation,commitDraft,DRAFT_KEY,validDraft} from '../saveDraft.js';
import {buildGrid,getDropVector,traceDrop} from '../../grid';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
function storage(){
    const m=new Map();let failing=false;
    return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(failing)throw Error('quota');m.set(k,v);},fail:v=>{failing=v;}};
}
const initial=(seed='real-board',relics=[])=>createInitialReactorDraft({runId:'test-'+seed,seed,relics});
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
const commit=(db,r)=>commitDraft(db,{expectedRaw:r.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry});
const launch=lane=>({kind:'launch',lane,rotation:null});
function act(db,r,command){
    let p=stage(db,r,command);
    if(!p.ok)throw Error('stage: '+p.error);
    let next=commit(db,p);
    if(next.error==='rotation-required'){
        p=chooseDraftRotation(db,{expectedRaw:p.raw,direction:'right'});
        next=commit(db,p);
    }
    if(!next.ok)throw Error('commit: '+next.error);
    return next;
}
// Uses only visible board and current piece: no lookahead into RNG or
// alternative resolution. This is a lightweight bot, not balance evidence.
function choose(s){
    const b=s.board,grid=buildGrid(b.blocks),options=[];
    for(let lane=0;lane<5;lane++){
        const path=traceDrop(grid,getDropVector(b.angle,lane));
        if(!path)continue;
        const neighbors=[[0,1],[0,-1],[1,0],[-1,0]].map(([dr,dc])=>grid[path.r+dr]?.[path.c+dc]).filter(x=>x?.val===b.nextPiece);
        options.push({lane,utility:neighbors.length*10+path.cellsTraveled});
    }
    options.sort((a,b)=>b.utility-a.utility||a.lane-b.lane);
    return options[0]?.lane;
}
describe('Real deterministic Reactor board + journal',()=>{
    it('resolves an actual three-piece fusion with exact score and a capped refund',()=>{
        const s=initial('fusion',[{id:'recycler',level:3},{id:'combustion_engine',level:3},{id:'gravity_bounce',level:3}]);
        s.board.blocks=[{id:'a',r:4,c:0,val:1,isFrozen:false},{id:'b',r:4,c:1,val:1,isFrozen:false}];
        const db=storage(),r=initializeDraft(db,s),p=stage(db,r,launch(2));
        const first=resolveReactorBoard(p.snapshot,p.snapshot.pending.command),second=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
        expect(first).toEqual(second);
        expect(first.evidence.score).toBe(75);
        expect(first.events.filter(e=>e.type==='fusion')).toHaveLength(1);
        expect(first.board.blocks).toHaveLength(1);expect(first.board.blocks[0].val).toBe(2);
        expect(first.evidence.proposals.map(x=>x.sourceId)).toEqual(['gravity_bounce','recycler','combustion_engine']);
        expect(p.snapshot.board.blocks).toHaveLength(2);
        const done=commit(db,p);
        expect(done.ok).toBe(true);
        expect(done.snapshot.encounter).toMatchObject({score:75,wallet:10,energy:{current:25,used:1,spent:1}});
    });
    it('replays a genuine launch after a failed write and preserves exact board, RNG and reward',()=>{
        const a=storage(),b=storage(),s=initial('quota',[{id:'gravity_bounce',level:3}]);
        const ra=initializeDraft(a,s),rb=initializeDraft(b,s);
        const pa=stage(a,ra,launch(2)),pb=stage(b,rb,launch(2));
        const expected=commit(a,pa);
        b.fail(true);expect(commit(b,pb).error).toBe('storage-write');b.fail(false);
        expect(b.getItem(DRAFT_KEY)).toBe(pb.raw);
        const replay=commit(b,readDraft(b));
        expect(replay.ok).toBe(true);expect(replay.raw).toBe(expected.raw);
        expect(replay.snapshot.encounter.wallet).toBe(10);
        expect(commit(b,pb).error).toBe('stale-draft');
    });
    it('replays a real manual rotation from the original prelaunch checkpoint',()=>{
        const a=storage(),b=storage(),s=initial('rotation',[{id:'giroscopio',level:3},{id:'temporal_echo',level:1}]);
        s.board.rotationRemaining=1;
        const ra=initializeDraft(a,s),rb=initializeDraft(b,s),pa=stage(a,ra,launch(2)),pb=stage(b,rb,launch(2));
        expect(commit(a,pa).error).toBe('rotation-required');expect(a.getItem(DRAFT_KEY)).toBe(pa.raw);
        expect(pb.ok).toBe(true);
        const ca=chooseDraftRotation(a,{expectedRaw:pa.raw,direction:'right'});
        const cb=chooseDraftRotation(b,{expectedRaw:readDraft(b).raw,direction:'right'});
        const ea=commit(a,ca),eb=commit(b,cb);
        expect(ea.ok).toBe(true);expect(ea.raw).toBe(eb.raw);
        expect(ea.snapshot.board).toMatchObject({angle:90,launchCount:1,rotationRemaining:5});
        expect(ea.snapshot.encounter.energy.spent).toBe(1);
    });
    it('does not credit energy for a laser-generated fusion and consumes one charge',()=>{
        const s=initial('laser',[{id:'recycler',level:3},{id:'combustion_engine',level:3}]);
        s.board.blocks=[{id:'a',r:4,c:0,val:1,isFrozen:false},{id:'b',r:4,c:1,val:1,isFrozen:false},
            {id:'c',r:4,c:2,val:1,isFrozen:false},{id:'target',r:0,c:4,val:2,isFrozen:false}];
        const db=storage(),r=initializeDraft(db,s),done=act(db,r,{kind:'gadget',id:'disruptor',r:0,c:4});
        expect(done.snapshot.encounter.score).toBe(75);
        expect(done.snapshot.encounter.energy).toEqual(s.encounter.energy);
        expect(done.snapshot.gadgets.charges.disruptor).toBe(0);
        expect(stage(db,done,{kind:'gadget',id:'disruptor',r:4,c:1}).ok).toBe(false);
    });
    it('runs 100 naturally generated phase-one encounters to an actual terminal, no injected score',()=>{
        const report={runs:0,cleared:0,failed:0,launches:0,overruns:0,refunds:0};
        for(let i=0;i<100;i++){
            const db=storage();
            const relics=i%2?[{id:'recycler',level:3},{id:'gravity_bounce',level:3},{id:'temporal_echo',level:1}]:[];
            let r=initializeDraft(db,initial('natural-'+i,relics));expect(r.ok).toBe(true);
            for(let step=0;step<80;step++){
                const s=r.snapshot,e=s.encounter;
                if(['shop','gameover'].includes(e.status))break;
                if(e.status==='extract'||e.status==='portal'&&(i%4!==1||e.portal.launchesUsed>=2)){
                    r=act(db,r,{kind:'extract'});continue;
                }
                if(e.status==='shield'){r=act(db,r,{kind:'shield'});continue;}
                const lane=choose(s);expect(lane).not.toBeUndefined();
                const before=r;
                r=act(db,r,launch(lane));
                expect(validDraft(r.snapshot)).toBe(true);
                expect(r.snapshot.encounter.energy.spent).toBe(before.snapshot.encounter.energy.spent+1);
                // Simulate reload after each committed action.
                r=readDraft(db);
            }
            const e=r.snapshot.encounter;
            expect(['shop','gameover']).toContain(e.status);
            if(e.status==='shop'){report.cleared++;if(e.portal.bonusEarned)report.overruns++;}
            else report.failed++;
            report.runs++;report.launches+=e.energy.spent;report.refunds+=e.energy.used;
        }
        expect(report.runs).toBe(100);expect(report.cleared).toBeGreaterThan(0);expect(report.refunds).toBeGreaterThan(0);
        console.info('Reactor natural P1 draft runs',JSON.stringify(report));
    },60000);
});

describe('Durable two-phase entry',()=>{
    it('replays a genuine cleared P1 into P2 with carry and route differences',()=>{
        let cleared=null;
        for(let i=0;i<100&&!cleared;i++){
            const db=storage();
            let r=initializeDraft(db,initial('entry-'+i,[{id:'gravity_bounce',level:3},{id:'recycler',level:3}]));
            for(let step=0;step<60;step++){
                const e=r.snapshot.encounter;
                if(e.status==='gameover')break;
                if(e.status==='portal'||e.status==='extract'){
                    cleared=act(db,r,{kind:'extract'}).snapshot;break;
                }
                r=act(db,r,launch(choose(r.snapshot)));
            }
        }
        expect(cleared).not.toBeNull();
        const results={};
        for(const type of ['transit','shelter','overload']){
            const a=storage(),b=storage();
            const r=initializeDraft(a,cleared),q=initializeDraft(b,cleared);
            const maintenance=type==='shelter'?cleared.board.blocks.filter(x=>x.val===1||x.val===2).slice(0,2).map(x=>x.id):[];
            const command={kind:'enter',type,maintenance};
            const p=stage(a,r,command),pb=stage(b,q,command);
            expect(p.ok).toBe(true);expect(pb.ok).toBe(true);
            const next=commit(a,p);
            b.fail(true);expect(commit(b,pb).error).toBe('storage-write');b.fail(false);
            expect(commit(b,readDraft(b)).raw).toBe(next.raw);
            expect(next.ok).toBe(true);
            const s=next.snapshot;
            expect(s.revision).toBe(cleared.revision+1);
            expect(s.history).toEqual([cleared.encounter]);
            expect(s.encounter.contract).toMatchObject({phase:2,type,energy:{carryIn:cleared.encounter.reward.breakdown.carry}});
            expect(s.encounter.wallet).toBe(cleared.encounter.wallet);
            expect(s.board).toMatchObject({angle:cleared.board.angle,launchCount:0,bounceGoldEvents:0,combustionWalls:0});
            expect(s.board.blocks.every(x=>!maintenance.includes(x.id))).toBe(true);
            expect(s.gadgets.charges.disruptor).toBe(1);
            expect(validDraft(s)).toBe(true);
            results[type]=s.encounter.contract;
            // Continue both restored runs naturally to the P2 terminal.
            let live=next,replayed=readDraft(b);
            for(let step=0;step<80;step++){
                const e=live.snapshot.encounter;
                if(['shop','gameover'].includes(e.status))break;
                const oldBoard=live.snapshot.board;
                const command=e.status==='portal'||e.status==='extract'?{kind:'extract'}:
                    e.status==='shield'?{kind:'shield'}:launch(choose(live.snapshot));
                live=act(a,live,command);replayed=act(b,replayed,command);
                expect(live.raw).toBe(replayed.raw);
                expect(live.snapshot.board.fields.every(f=>f.type==='hotzone')).toBe(true);
                expect(live.snapshot.board.fields.length).toBeLessThanOrEqual(1);
                if(command.kind==='launch'&&oldBoard.rotationRemaining>1)expect(live.snapshot.board.fields).toEqual(oldBoard.fields);
                expect(live.snapshot.revision).toBe(cleared.revision+live.snapshot.encounter.revision);
                replayed=readDraft(b);
            }
            expect(['shop','gameover']).toContain(live.snapshot.encounter.status);
            expect(live.snapshot.history).toEqual([cleared.encounter]);
            console.info('Reactor natural P2 terminal',JSON.stringify({type,status:live.snapshot.encounter.status,score:live.snapshot.encounter.score,energy:live.snapshot.encounter.energy.current}));
        }
        expect(results.transit.target).toBe(2000);expect(results.shelter.target).toBe(1900);expect(results.overload.target).toBe(2240);
        expect(results.shelter.baseGold).toBe(22);expect(results.shelter.energy.start).toBeGreaterThanOrEqual(results.transit.energy.start);
        console.info('Reactor natural P1 to P2 entry',JSON.stringify({carry:cleared.encounter.reward.breakdown.carry,score:cleared.encounter.score,contracts:results}));
    },60000);
});

describe('Original special-piece and wall effects from the real resolver',()=>{
    it('laser removes the real three-layer wall, emitting its actual position without fragment farming',()=>{
        const s=initial('armour-laser');
        s.board.blocks=[{id:'wall',r:4,c:4,val:-3,isFrozen:false}];
        const db=storage(),done=act(db,initializeDraft(db,s),{kind:'gadget',id:'disruptor',r:4,c:4});
        expect(done.snapshot.board.blocks).toHaveLength(0);
        const frame=done.feedback.motion.find(f=>f.kind==='laser');
        expect(frame.effects).toContainEqual({type:'laser',id:'wall',r:4,c:4});
        expect(frame.effects).toContainEqual({type:'wall-destroyed',id:'wall',source:'laser',r:4,c:4});
    });
    it('emits a real singularity center from a ten-cube fusion',()=>{
        const s=initial('singularity-real');
        s.board.blocks=[{id:'a',r:4,c:0,val:10,isFrozen:false},{id:'b',r:4,c:1,val:10,isFrozen:false}];
        s.board.nextPiece=10;s.board.maxBlock=10;
        const db=storage(),done=act(db,initializeDraft(db,s),launch(2));
        expect(done.feedback.singularity).toBe(true);
        const frame=done.feedback.motion.find(f=>f.effects?.some(e=>e.type==='singularity'));
        expect(frame.effects.find(e=>e.type==='singularity')).toMatchObject({r:4,c:1});
        expect(done.snapshot.board.runMultiplier).toBe(2);
    });
});
