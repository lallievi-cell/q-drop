import {describe,it,expect} from 'vitest';
import {CORE_CONFIGURATIONS} from '../../coreConfigurations';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {createReactorRuntime} from '../runtime.js';
import {initializeDraft,stageDraft,commitDraft,chooseDraftRotation,validDraft,readDraft,DRAFT_KEY} from '../saveDraft.js';
import {planSpecialLaunch} from '../specialLaunch.js';
import {predictedSignalValue,reactorLanePlan} from '../navigation.js';
import {buildGrid} from '../../grid';
import {validOwnedRefunds} from '../energyLedger.js';
import {canActivate} from '../gadgets.js';
import {manualRotationDelta} from '../temporalRelics.js';
import {CONFIG_COVERAGE} from '../coverage.js';
const storage=()=>{const m=new Map();let fail=false;return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');m.set(k,v);},fail:v=>{fail=v;}};};
const build=ids=>ids.map(x=>typeof x==='string'?{id:x,level:3}:{id:x[0],level:x[1]});
const builds=[
    [],
    build(['discount','precision_chuck','counterweight','survey_coil','survey_tracker','phase_tuner','condensatore']),
    build(['gravity_bounce','recycler','combustion_engine','sbriciolatore','breach_bit','slingshot','cascade_amp']),
    build(['time_warp','giroscopio','twin_drop','dimensional_pocket','multiplier',['time_stasis',1],['entropic_shield',1]]),
];
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const shot=(lane,joker=false)=>({kind:'launch',lane,rotation:null,...(joker?{joker:true}:{})});
const fresh=(id,seed,relics=[])=>createInitialReactorDraft({runId:'audit-'+seed,seed,configurationId:id,relics});
const commit=(db,p,resolve=resolveReactorBoard)=>commitDraft(db,{expectedRaw:p.raw,resolve,resolveEntry:resolvePhaseTwoEntry,resolveReserve});
const stage=(db,r,c)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:c});
function apply(db,r,c,direction){
    let p=stage(db,r,c);expect(p.ok,JSON.stringify({c,error:p.error})).toBe(true);
    let next=commit(db,p);
    if(next.error==='rotation-required'){
        p=chooseDraftRotation(db,{expectedRaw:p.raw,direction});expect(p.ok).toBe(true);next=commit(db,p);
    }
    expect(next.ok,JSON.stringify({id:r.snapshot.configurationId,seed:r.snapshot.seed,phase:r.snapshot.encounter.contract.phase,step:r.snapshot.revision,c,error:next.error})).toBe(true);
    return next;
}
// Policy sees only legal trajectories, current value and board. Never evaluates
// an alternative full resolution or uses the next RNG draw to choose a move.
function choose(s,joker){
    const grid=buildGrid(s.board.blocks),plan=reactorLanePlan(s.board,s.seed,s.encounter.contract.phase,s.relics);
    const candidates=[];
    for(let lane=0;lane<5;lane++){
        const launch=planSpecialLaunch(s,lane,joker);if(!launch||!launch.shots.every(x=>x.path))continue;
        const path=launch.shots[0].path,value=predictedSignalValue(s,launch.shots[0],launch.value,0);
        const adjacent=[[0,1],[0,-1],[1,0],[-1,0]].map(([dr,dc])=>grid[path.r+dr]?.[path.c+dc]).filter(x=>x&&x.val>0&&(joker||x.val===value)).length;
        candidates.push({lane,utility:path.absorbed?-100:adjacent*12+path.cellsTraveled+(plan.beacon===lane&&!plan.claimed&&!joker?6:0)});
    }
    candidates.sort((a,b)=>b.utility-a.utility||a.lane-b.lane);
    return candidates[0]?.lane;
}
function auditCommand(s,step,index,project){
    const e=s.encounter,b=s.board,phase=e.contract.phase;
    if(e.status==='shield')return {kind:'shield'};
    if(e.status==='extract'||e.status==='portal'&&(index%2===0||e.portal.launchesUsed>=1))return {kind:'extract'};
    if(e.status==='shop'){
        const shop=project.shop;
        if(shop&&!s.market.some(a=>a.phase===phase&&a.kind==='buy')){
            const offer=shop.offers.find(x=>x.available);if(offer)return {kind:'buy',id:offer.id};
        }
        if(phase===1){
            const type=['transit','shelter','overload'][index%3];
            return {kind:'enter',type,maintenance:type==='shelter'?b.blocks.filter(x=>x.val===1||x.val===2).slice(0,2).map(x=>x.id):[]};
        }
        return {kind:'enter',type:'boss',anomalyId:index%2?'kinetic':'photonic',maintenance:[]};
    }
    if(e.status==='playing'){
        if(step%13===4&&canActivate(s.gadgets,'time_stasis','gadget')&&!b.stasisLaunches)return {kind:'gadget',id:'time_stasis'};
        if(step%11===5&&canActivate(s.gadgets,'disruptor','gadget')&&b.blocks.length){
            const t=b.blocks.find(x=>x.val<0)??b.blocks[0];return {kind:'gadget',id:'disruptor',r:t.r,c:t.c};
        }
        if(step%7===2)return {kind:'reserve'};
    }
    const joker=step%9===6&&canActivate(s.gadgets,'dark_matter','launch'),lane=choose(s,joker);
    expect(lane).not.toBeUndefined();return shot(lane,joker);
}
describe('M3.5g cross-core compatibility audit',()=>{
    it('runs 72 natural P1–P3 trajectories across the 18 configurations and four loadouts with exact journal replay',()=>{
        const report={runs:0,actions:0,launches:0,rotations:0,reserves:0,gadgets:0,jokers:0,entries:0,purchases:0,clears:0,terminal:{},byConfiguration:{}};
        expect(Object.keys(CONFIG_COVERAGE).sort()).toEqual(CORE_CONFIGURATIONS.map(c=>c.id).sort());
        for(const config of CORE_CONFIGURATIONS)for(const [index,relics] of builds.entries()){
            const seed='cross-'+index,a=storage(),b=storage(),initial=fresh(config.id,seed,relics);
            let live=initializeDraft(a,initial),replay=initializeDraft(b,initial);expect(live.ok).toBe(true);expect(replay.ok).toBe(true);
            const stats=report.byConfiguration[config.id]??={runs:0,launches:0,clears:0,maxPhase:1};
            for(let step=0;step<180;step++){
                const s=live.snapshot,e=s.encounter,phase=e.contract.phase;
                stats.maxPhase=Math.max(stats.maxPhase,phase);
                if(e.status==='gameover'||phase===3&&e.status==='shop')break;
                const runtime=createReactorRuntime(a);expect(runtime.restore().ok).toBe(true);
                const project=runtime.project(),command=auditCommand(s,step,index,project);
                const direction=['down','right','up','left'][(step+index)%4];
                live=apply(a,live,command,direction);replay=apply(b,replay,command,direction);
                expect(live.raw).toBe(replay.raw);expect(live.feedback).toEqual(replay.feedback);
                const t=live.snapshot,energy=t.encounter.energy;
                expect(validDraft(t)).toBe(true);expect(t.configurationId).toBe(config.id);
                expect(t.revision).toBe(s.revision+1);expect(t.board.launchCount).toBe(energy.spent);
                expect(energy.current).toBe(energy.start-energy.spent+energy.used+energy.shieldGranted);
                if(command.kind==='launch'){
                    expect(energy.spent).toBe(e.energy.spent+1);report.launches++;stats.launches++;
                    if(command.joker)report.jokers++;
                }
                if(command.kind==='reserve'){
                    expect(t.encounter.energy).toEqual(e.energy);expect(t.board.rotationRemaining).toBe(s.board.rotationRemaining);
                    expect(t.board.intervalIndex).toBe(s.board.intervalIndex);expect(t.board.navigation).toEqual(s.board.navigation);report.reserves++;
                }
                if(command.kind==='gadget'){expect(energy.spent).toBe(e.energy.spent);report.gadgets++;}
                if(command.kind==='enter'){expect(energy.spent).toBe(0);expect(t.board.intervalIndex).toBe(0);report.entries++;}
                if(command.kind==='buy')report.purchases++;
                if(command.kind==='extract'){report.clears++;stats.clears++;}
                if(live.feedback.rotation)report.rotations++;
                expect(live.feedback.refunds).toBeLessThanOrEqual(command.kind==='launch'?2:0);
                if(command.kind!=='buy')expect(validOwnedRefunds(energy,t.relics,config.id)).toBe(true);
                report.actions++;live=readDraft(a);replay=readDraft(b);
            }
            const e=live.snapshot.encounter;expect(e.status==='gameover'||e.contract.phase===3&&e.status==='shop',config.id+' '+seed).toBe(true);
            report.runs++;stats.runs++;const terminal=e.contract.phase+':'+e.status;report.terminal[terminal]=(report.terminal[terminal]??0)+1;
        }
        expect(report.runs).toBe(72);
        for(const stats of Object.values(report.byConfiguration)){expect(stats.runs).toBe(4);expect(stats.launches).toBeGreaterThan(0);}
        for(const k of ['rotations','reserves','gadgets','jokers','entries','purchases','clears'])expect(report[k],k).toBeGreaterThan(0);
        console.info('Reactor cross-core natural audit',JSON.stringify(report));
    },120000);
    it('forces every configuration through a real clear and route transition, and replays after failed storage write',()=>{
        for(const config of CORE_CONFIGURATIONS){
            const s=fresh(config.id,'route-audit');s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];s.board.nextPiece=10;s.board.maxBlock=10;
            const a=storage(),b=storage(),ra=initializeDraft(a,s),rb=initializeDraft(b,s);
            const ca=apply(a,ra,shot(2),'right'),cb=apply(b,rb,shot(2),'right');
            const sa=apply(a,ca,{kind:'extract'},'right'),sb=apply(b,cb,{kind:'extract'},'right');
            const command={kind:'enter',type:'transit',maintenance:[]},pa=stage(a,sa,command),pb=stage(b,sb,command);
            expect(pa.ok).toBe(true);expect(pb.ok).toBe(true);const entered=commit(a,pa);expect(entered.ok,config.id).toBe(true);
            b.fail(true);expect(commit(b,pb).error).toBe('storage-write');expect(b.getItem(DRAFT_KEY)).toBe(pb.raw);b.fail(false);
            expect(commit(b,readDraft(b)).raw).toBe(entered.raw);
            expect(entered.snapshot.configurationId).toBe(config.id);expect(entered.snapshot.history[0]).toEqual(sa.snapshot.encounter);
        }
    });
    it('rejects coherent but wrong manual and predicted rotations without writing',()=>{
        for(const manual of [false,true]){
            const s=fresh('core_standard:equilibrium','rotation-audit',manual?[{id:'giroscopio',level:3}]:[]);
            s.board.rotationRemaining=1;s.board.nextRotationDelta=90;
            const db=storage(),r=initializeDraft(db,s);let p=stage(db,r,shot(2));
            if(manual)p=chooseDraftRotation(db,{expectedRaw:p.raw,direction:'right'});
            const forged=commit(db,p,(snapshot,command)=>{const result=resolveReactorBoard(snapshot,command);result.board.angle=180;const e=result.events.find(x=>x.type==='rotation');e.angle=180;e.delta=180;return result;});
            expect(forged.ok).toBe(false);expect(readDraft(db).raw).toBe(p.raw);expect(commit(db,p).ok).toBe(true);
        }
        for(const a of [-450,-180,0,90,180,270,720])for(const [direction,target] of [['down',0],['right',90],['up',180],['left',270]]){
            const delta=manualRotationDelta(a,direction);expect([0,90,-90,180]).toContain(delta);expect(((a+delta)%360+360)%360).toBe(target);
        }
    });
});
