import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,chooseDraftRotation,readDraft,validDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {reactorLanePlan,legalReactorLane} from '../navigation.js';
import {projectReactorRun} from '../runProjection.js';
import {mapVisualToBoardCoords} from '../../grid';
import {motionPlan} from '../motion.js';
import {seismicShift,mutantDecay,PILOT_BOSS_ANOMALIES} from '../anomalyLoadout.js';
import {permanentFields} from '../terrain.js';
import {ANOMALIES} from '../rules.js';
import {CORE_CONFIGURATIONS} from '../../coreConfigurations';
import {planSpecialLaunch} from '../specialLaunch.js';
import {canActivate} from '../gadgets.js';
import {buildGrid} from '../../grid';
import {validOwnedRefunds} from '../energyLedger.js';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const shot=lane=>({kind:'launch',lane,rotation:null});
const stage=(db,r,c)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:c});
function act(db,r,c){const p=stage(db,r,c);expect(p.ok,p.error).toBe(true);const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry,resolveReserve});expect(done.ok,done.error).toBe(true);return done;}
const plan=s=>reactorLanePlan(s.board,s.seed,s.encounter.contract.phase,s.relics);
function high(s){s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];s.board.angle=0;s.board.nextPiece=10;s.board.maxBlock=10;return s;}
function boss(anomalyId,configurationId='core_standard:equilibrium',relics=[]){
    const db=storage(),s=high(createInitialReactorDraft({runId:'anomaly-audit',seed:'anomaly-audit',configurationId,relics}));
    const first=act(db,initializeDraft(db,s),shot(2)),shop=act(db,first,{kind:'extract'}),p2=act(db,shop,{kind:'enter',type:'transit',maintenance:[]});
    const phaseTwoDb=storage(),second=act(phaseTwoDb,initializeDraft(phaseTwoDb,high(p2.snapshot)),shot(2)),ready=act(phaseTwoDb,second,{kind:'extract'});
    expect(projectReactorRun(ready.snapshot).routeOffers.map(x=>x.anomalyId)).toContain(anomalyId);
    return act(phaseTwoDb,ready,{kind:'enter',type:'boss',anomalyId,maintenance:[]}).snapshot;
}
function clock(s,spent){s.board.launchCount=spent;s.encounter.energy.spent=spent;s.encounter.energy.current=s.encounter.energy.start-spent;}
describe('Real P3 navigation anomalies',()=>{
    it('enters both bosses through real P1/P2 clears; preserves innate Cartographer beacon',()=>{
        for(const name of ['parallax','gatekeeper'])for(const id of ['core_standard:equilibrium','core_cartographer:tracker','core_cartographer:geometer','core_cartographer:explorer']){
            const s=boss(name,id);expect(s.encounter.contract.anomalyId).toBe(name);expect(s.board.navigationMode).toBe(name==='gatekeeper'&&id.includes('cartographer')?'gatekeeper_beacon':name);
            expect(s.board.navigation.captures).toBe(0);expect(validDraft(s)).toBe(true);
            const p=plan(s);if(name==='parallax'||id.includes('cartographer'))expect(p.beacon).not.toBeNull();
            if(name==='gatekeeper'){expect(p.gate).not.toBeNull();expect(p.beacon===p.gate).toBe(false);}
            const forged=structuredClone(s);forged.board.navigationMode=null;expect(validDraft(forged)).toBe(false);
        }
    });
    it('gates only legal lanes, advances every two paid launches, preserves timer on hold',()=>{
        for(const angle of [0,90,180,270]){
            const s=boss('gatekeeper','core_cartographer:tracker');s.board.blocks=[];s.board.angle=angle;s.board.nextPiece=8;s.board.maxBlock=8;
            const db=storage(),r=initializeDraft(db,s),p=plan(s);
            expect(p.gate).not.toBeNull();expect(p.beacon).not.toBe(p.gate);
            expect(stage(db,r,shot(p.gate)).ok).toBe(false);
            const a=act(db,r,shot(p.beacon));expect(a.snapshot.board.navigation.captures).toBe(1);expect(plan(a.snapshot).gate).toBe(p.gate);
            const held=act(db,a,{kind:'reserve'});expect(plan(held.snapshot).gate).toBe(p.gate);
            const b=act(db,held,shot(plan(held.snapshot).beacon));expect(plan(b.snapshot).gate).not.toBe(p.gate);
            s.board.blocks=[0,1,2,3].map(c=>({...cube('w'+c,0,c,-3),...mapVisualToBoardCoords(c,0,angle)}));
            expect(plan(s).gate).toBeNull();expect(legalReactorLane(s.board,s.seed,3,4)).toBe(true);
        }
    });
    it('freezes only primary on last missed launch, thaws oldest at cap two, survives reload',()=>{
        const s=boss('parallax');clock(s,8);s.board.rotationRemaining=2;s.board.nextPiece=8;s.board.maxBlock=8;
        s.board.blocks=[{...cube('old',4,0,3),isFrozen:true,parallaxFrost:2},{...cube('new',4,1,4),isFrozen:true,parallaxFrost:5}];
        const db=storage(),r=initializeDraft(db,s),lane=[2,3,4].find(l=>l!==plan(s).beacon),done=act(db,r,shot(lane));
        expect(done.snapshot.board.blocks.filter(x=>Object.hasOwn(x,'parallaxFrost')).map(x=>x.parallaxFrost).sort()).toEqual([5,8]);
        expect(done.snapshot.board.blocks.find(x=>x.id==='old').isFrozen).toBe(false);
        expect(done.feedback.navigationEvents).toContain('freeze');
        expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='freeze')).toBe(true);
        expect(readDraft(db).snapshot).toEqual(done.snapshot);
        const next=act(db,done,shot([2,3,4].find(l=>legalReactorLane(done.snapshot.board,s.seed,3,l))));
        expect(next.snapshot.board.blocks.every(x=>!Object.hasOwn(x,'parallaxFrost'))).toBe(true);
    });
    it('does not freeze after a capture in that cycle, nor let Joker claim a beacon',()=>{
        const s=boss('parallax');s.board.blocks=[];s.board.nextPiece=8;s.board.maxBlock=8;clock(s,2);
        const db=storage(),r=initializeDraft(db,s),lane=plan(s).beacon;
        const joker=act(db,r,{...shot(lane),joker:true});expect(joker.snapshot.board.navigation.captures).toBe(0);expect(joker.feedback.navigationEvents).not.toContain('freeze');
        s.board.navigation={...s.board.navigation,captures:1,lastBeacon:0};
        const d=storage(),a=act(d,initializeDraft(d,s),shot([0,1,2,3,4].find(l=>l!==lane)));expect(a.feedback.navigationEvents).not.toContain('freeze');
    });
});

describe('Real Entropic and Petrifying boss admission',()=>{
    it('locks reserve commands and retains the actual hidden queue, including Caliber reserve',()=>{
        const s=boss('entropic','core_caliber:mandrel');s.board.blocks=[];s.board.nextPiece=4;s.board.maxBlock=4;
        const db=storage(),r=initializeDraft(db,s);
        expect(r.ok).toBe(true);expect(s.board.reservedPiece).toBe(2);
        expect(stage(db,r,{kind:'reserve'}).error).toBe('invalid-command');expect(readDraft(db).raw).toBe(r.raw);
        const done=act(db,r,shot(2));expect(done.snapshot.board.blocks.some(b=>b.val===4)).toBe(true);
        expect(done.snapshot.board.reservedPiece).toBe(2);expect(done.snapshot.encounter.energy.spent).toBe(1);
    });
    it('suppresses the entry wall and generates exactly one actual wall on a nonzero rotation',()=>{
        for(const id of ['core_standard:equilibrium','core_heavy:recycler','core_chaotic:inversion']){
            const s=boss('petrifying',id);expect(s.board.blocks.every(b=>b.id!=='reactor-p3-wall')).toBe(true);
            s.board.blocks=[];s.board.fields=[];s.board.nextPiece=8;s.board.maxBlock=8;s.board.rotationRemaining=1;s.board.nextRotationDelta=id.includes('inversion')?180:90;
            const db=storage(),r=initializeDraft(db,s),done=act(db,r,shot(2));
            const formations=done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='wall-form');
            expect(formations).toHaveLength(1);expect(formations[0].values).toEqual({value:-1,source:'petrifying'});
            expect(done.feedback.motion.some(f=>f.after.blocks.some(b=>b.id===formations[0].id&&b.val===-1))).toBe(true);
            expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='wall_form')).toBe(true);
            expect(readDraft(db).snapshot).toEqual(done.snapshot);
        }
    });
    it('does not form a wall on reserve, gadget, nonrotating launch or Stasis',()=>{
        const s=boss('petrifying','core_standard:equilibrium',[{id:'time_stasis',level:1}]);s.board.blocks=[];s.board.rotationRemaining=1;s.board.nextPiece=8;s.board.maxBlock=8;
        const db=storage(),r=initializeDraft(db,s),held=act(db,r,{kind:'reserve'}),paused=act(db,held,{kind:'gadget',id:'time_stasis'}),done=act(db,paused,shot(2));
        for(const x of [held,paused,done])expect(x.feedback.motion.flatMap(f=>f.effects??[]).some(e=>e.type==='wall-form')).toBe(false);
        expect(done.snapshot.board.rotationRemaining).toBe(1);
    });
});

describe('Event Horizon, Seismic and Mutant actual encounters',()=>{
    it('admits every canonical boss and preserves the center hole through real rotations and thermal ownership',()=>{
        expect([...PILOT_BOSS_ANOMALIES].sort()).toEqual([...ANOMALIES].sort());
        for(const relics of [[],[{id:'thermal_core',level:3}],[{id:'controlled_paradox',level:1}]]){
            const s=boss('event_horizon','core_standard:equilibrium',relics);
            const expected=permanentFields(relics.find(r=>r.id==='thermal_core')?.level??0,'event_horizon');
            expect(s.board.fields).toEqual(expected);
            s.board.blocks=[];s.board.rotationRemaining=1;s.board.nextRotationDelta=90;
            const db=storage(),r=initializeDraft(db,s),done=act(db,r,shot(2));
            expect(done.snapshot.board.fields).toEqual(expect.arrayContaining(expected));
            expect(done.snapshot.board.fields.filter(f=>f.r===2&&f.c===2)).toEqual([{type:'blackhole',r:2,c:2}]);
            const forged=structuredClone(done.snapshot);forged.board.fields=forged.board.fields.filter(f=>f.type!=='blackhole');expect(validDraft(forged)).toBe(false);
            expect(readDraft(db).snapshot).toEqual(done.snapshot);
        }
    });
    it('uses the original Seismic two draws, never moves a frozen cube or a wall, and triggers only every third paid launch',()=>{
        const blocks=[cube('mobile',2,2,4),{...cube('frozen',1,2,8),isFrozen:true},cube('wall',2,1,-1)];
        const event=seismicShift(blocks,()=>0);expect(event).toMatchObject({id:'mobile',r:2,c:2,values:{to:{r:2,c:3}}});
        expect(blocks[0]).toMatchObject({r:2,c:3,val:4});expect(blocks[1]).toMatchObject({r:1,c:2,val:8,isFrozen:true});
        const s=boss('seismic');s.board.blocks=[];s.board.nextPiece=8;s.board.maxBlock=8;clock(s,2);
        const db=storage(),r=initializeDraft(db,s),held=act(db,r,{kind:'reserve'}),done=act(db,held,shot(2));
        expect(held.feedback.motion).toEqual([]);expect(done.snapshot.board.launchCount).toBe(3);
        expect(done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='seismic-shift')).toHaveLength(1);
        const next=act(db,done,shot(0));expect(next.feedback.motion.flatMap(f=>f.effects??[]).some(e=>e.type==='seismic-shift')).toBe(false);
    });
    it('decays exactly one highest numeric piece on rotation with no direct gold or fragment, removes value one',()=>{
        const blocks=[cube('high',4,0,9),cube('other',4,1,7),cube('wall',4,2,-3)];
        expect(mutantDecay(blocks,()=>0)).toMatchObject({id:'high',values:{before:9,after:8}});
        const low=[cube('low',4,4,1)];expect(mutantDecay(low,()=>0).values.after).toBe(0);expect(low[0].isDestroyed).toBe(true);
        const s=boss('mutant');s.board.blocks=[cube('high',4,4,9)];s.board.nextPiece=4;s.board.maxBlock=9;s.board.rotationRemaining=1;s.board.nextRotationDelta=90;
        const db=storage(),r=initializeDraft(db,s),done=act(db,r,shot(0));
        expect(done.snapshot.board.blocks.find(b=>b.id==='high').val).toBe(8);expect(done.snapshot.board.maxBlock).toBe(9);
        expect(done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='mutant-decay')).toHaveLength(1);
        expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='decay')).toBe(true);
        expect(done.feedback.creditedGold).toBe(0);expect(done.feedback.creditedFragments).toBe(0);
    });
});

describe('M3.6d1 boss cross-core compatibility and reserve-lock audit',()=>{
    it('does not let owned beacon recall or Dimensional Pocket mutate Entropic reserve',()=>{
        const s=boss('entropic','core_caliber:mandrel',[{id:'parallax_recall',level:1},{id:'dimensional_pocket',level:3}]);
        s.board.blocks=[];s.board.nextPiece=4;s.board.maxBlock=4;s.board.reservedPiece=2;s.board.reservePromoted=false;
        const db=storage(),r=initializeDraft(db,s),lane=plan(s).beacon,p=stage(db,r,shot(lane));expect(p.ok).toBe(true);
        const invalid=commitDraft(db,{expectedRaw:p.raw,resolve:(snapshot,command)=>{const result=resolveReactorBoard(snapshot,command);result.board.reservedPiece=5;return result;}});
        expect(invalid.ok).toBe(false);expect(readDraft(db).raw).toBe(p.raw);
        const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
        expect(done.ok,done.error).toBe(true);expect(done.snapshot.board.navigation.captures).toBe(1);
        expect(done.snapshot.board.reservedPiece).toBe(2);expect(done.snapshot.board.reservePromoted).toBe(false);
    });
    it('replays 324 prepared-entry P3 encounters covering all 18 cores, nine bosses and two equipment profiles',()=>{
        const builds={
            parallax:['survey_coil','survey_tracker','parallax_recall','phase_tuner'],
            gatekeeper:['twin_drop','survey_tracker','parallax_recall','condensatore'],
            kinetic:['time_warp','giroscopio','slingshot','temporal_echo'],
            photonic:['multiplier','gravity_bounce','combustion_engine','temporal_echo'],
            entropic:['parallax_recall','dimensional_pocket','counterweight','precision_chuck'],
            petrifying:['breach_bit','sbriciolatore','bulldozer','quake'],
            event_horizon:['thermal_core','controlled_paradox','sniper','apocalypse'],
            seismic:['mirror','time_stasis','magnet','cascade_amp'],
            mutant:['phoenix','giroscopio','ritual_sacrifice','overdrive']
        };
        const rare=new Set(['temporal_echo','controlled_paradox','time_stasis','ritual_sacrifice']);
        const report={scenarios:0,actions:0,launches:0,byBoss:{}};
        function commitAction(db,r,c,direction){
            let p=stage(db,r,c);expect(p.ok,JSON.stringify({anomaly:r.snapshot.encounter.contract.anomalyId,core:r.snapshot.configurationId,c,error:p.error})).toBe(true);
            let result=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveReserve});
            if(result.error==='rotation-required'){
                p=chooseDraftRotation(db,{expectedRaw:p.raw,direction});expect(p.ok).toBe(true);
                result=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveReserve});
            }
            expect(result.ok,JSON.stringify({anomaly:r.snapshot.encounter.contract.anomalyId,core:r.snapshot.configurationId,c,error:result.error})).toBe(true);
            return result;
        }
        function policy(s,step){
            const e=s.encounter,b=s.board,anomaly=e.contract.anomalyId;
            if(e.status==='shield')return {kind:'shield'};
            if(e.status==='extract'||e.status==='portal')return {kind:'extract'};
            if(step%13===4&&canActivate(s.gadgets,'time_stasis','gadget')&&!b.stasisLaunches)return {kind:'gadget',id:'time_stasis'};
            if(step%11===5&&canActivate(s.gadgets,'disruptor','gadget')&&b.blocks.length){
                const t=b.blocks.find(x=>x.val<0)??b.blocks[0];return {kind:'gadget',id:'disruptor',r:t.r,c:t.c};
            }
            if(step%7===2&&anomaly!=='entropic')return {kind:'reserve'};
            const joker=step%9===6&&canActivate(s.gadgets,'dark_matter','launch'),grid=buildGrid(b.blocks),signal=plan(s),candidates=[];
            for(let lane=0;lane<5;lane++){
                if(!legalReactorLane(b,s.seed,3,lane,s.relics))continue;
                // Entropic policy deliberately never reads the concealed value.
                if(anomaly==='entropic'&&!joker){candidates.push({lane,utility:signal.beacon===lane&&!signal.claimed?6:0});continue;}
                const launch=planSpecialLaunch(s,lane,joker),path=launch?.shots[0]?.path;
                if(!path)continue;
                const same=[[0,1],[0,-1],[1,0],[-1,0]].map(([dr,dc])=>grid[path.r+dr]?.[path.c+dc]).filter(x=>x&&x.val>0&&(joker||x.val===launch.value)).length;
                candidates.push({lane,utility:path.absorbed?-100:same*12+path.cellsTraveled+(signal.beacon===lane&&!signal.claimed&&!joker?6:0)});
            }
            candidates.sort((a,b)=>b.utility-a.utility||a.lane-b.lane);
            expect(candidates.length).toBeGreaterThan(0);
            return {...shot(candidates[0].lane),...(joker?{joker:true}:{})};
        }
        for(const anomaly of ANOMALIES)for(const {id} of CORE_CONFIGURATIONS)for(const equipped of [false,true]){
            const relics=equipped?builds[anomaly].map(id=>({id,level:rare.has(id)?1:3})):[];
            const initial=boss(anomaly,id,relics),a=storage(),b=storage();let live=initializeDraft(a,initial),replay=initializeDraft(b,initial);
            expect(live.ok).toBe(true);expect(replay.ok).toBe(true);
            const stats=report.byBoss[anomaly]??={runs:0,clears:0,launches:0,actions:0};
            for(let step=0;step<80;step++){
                const s=live.snapshot,e=s.encounter;
                if(['shop','gameover'].includes(e.status))break;
                const command=policy(s,step),direction=['down','right','up','left'][step%4];
                live=commitAction(a,live,command,direction);replay=commitAction(b,replay,command,direction);
                expect(live.raw).toBe(replay.raw);expect(live.feedback).toEqual(replay.feedback);
                const t=live.snapshot;expect(validDraft(t)).toBe(true);expect(t.configurationId).toBe(id);
                expect(t.encounter.contract.anomalyId).toBe(anomaly);
                expect(t.board.launchCount).toBe(e.energy.spent+Number(command.kind==='launch'));
                expect(validOwnedRefunds(t.encounter.energy,t.relics,id)).toBe(true);
                if(anomaly==='entropic')expect(t.board.reservedPiece).toBe(s.board.reservedPiece);
                if(anomaly==='event_horizon')expect(t.board.fields).toContainEqual({type:'blackhole',r:2,c:2});
                if(anomaly==='parallax')expect(t.board.blocks.filter(x=>Object.hasOwn(x,'parallaxFrost')).length).toBeLessThanOrEqual(2);
                if(command.kind==='launch'){report.launches++;stats.launches++;}
                report.actions++;stats.actions++;live=readDraft(a);replay=readDraft(b);
            }
            expect(['shop','gameover']).toContain(live.snapshot.encounter.status);
            stats.runs++;stats.clears+=Number(live.snapshot.encounter.status==='shop');report.scenarios++;
        }
        expect(report.scenarios).toBe(324);
        for(const stats of Object.values(report.byBoss)){expect(stats.runs).toBe(36);expect(stats.launches).toBeGreaterThan(0);}
        console.info('Reactor boss compatibility audit',JSON.stringify(report));
    },120000);
});

describe('Boss missions in real committed journal',()=>{
    it('tracks four legal distinct Gatekeeper lanes and does not count hold',()=>{
        const s=boss('gatekeeper');s.board.blocks=[];s.board.nextPiece=8;s.board.maxBlock=8;
        const db=storage();let r=initializeDraft(db,s);
        const first=[0,1,2,3,4].find(l=>legalReactorLane(s.board,s.seed,3,l));r=act(db,r,shot(first));
        expect(r.snapshot.encounter.bossProgress).toEqual([first]);
        r=act(db,r,{kind:'reserve'});expect(r.snapshot.encounter.bossProgress).toEqual([first]);
        // The helper matrix separately checks a four-lane completion; here
        // use actual legal actions and keep the encounter's evolving geometry.
        for(let i=0;i<3&&r.snapshot.encounter.status==='playing';i++){
            const t=r.snapshot,lane=[0,1,2,3,4].find(l=>!t.encounter.bossProgress.includes(l)&&legalReactorLane(t.board,t.seed,3,l));
            if(lane===undefined)break;r=act(db,r,shot(lane));
        }
        expect(new Set(r.snapshot.encounter.bossProgress).size).toBe(r.snapshot.encounter.bossProgress.length);
        expect(r.snapshot.encounter.mission).toBe(r.snapshot.encounter.bossProgress.length===4);
        expect(readDraft(db).snapshot).toEqual(r.snapshot);
    });
    it('awards Mutant creation once on the portal-opening fusion and rejects forged completion',()=>{
        const s=boss('mutant');s.board.blocks=[cube('m1',4,0,3),cube('m2',4,1,3)];s.board.nextPiece=3;s.board.maxBlock=3;s.board.rotationRemaining=4;
        const db=storage(),r=initializeDraft(db,s),done=act(db,r,shot(2));
        expect(done.snapshot.encounter.mission).toBe(true);expect(done.snapshot.encounter.bossProgress).toHaveLength(1);
        const forged=structuredClone(done.snapshot);forged.encounter.bossProgress=[];expect(validDraft(forged)).toBe(false);
        const highDb=storage(),ready=high(done.snapshot);ready.board.rotationRemaining=4;
        const open=act(highDb,initializeDraft(highDb,ready),shot(2)),shop=act(highDb,open,{kind:'extract'});
        expect(shop.snapshot.encounter.reward.breakdown.route).toBe(10);expect(shop.snapshot.encounter.bossProgress).toEqual(done.snapshot.encounter.bossProgress);
        expect(stage(highDb,shop,{kind:'extract'}).ok).toBe(false);
    });
});
