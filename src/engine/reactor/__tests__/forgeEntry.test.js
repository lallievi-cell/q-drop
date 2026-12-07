import {describe,it,expect} from 'vitest';
import process from 'node:process';
import {writeFileSync} from 'node:fs';
import {atlasDestinations,availableAtlasDestinations,FORGE_ATLAS,FORGE_COMPLETE_ATLAS,PROBABILITY_ATLAS,FULL_ATLAS,SEEDED_ATLAS,P14_ATLAS,P16_ATLAS,P14_MISSION_ATLAS,P14_SIGNATURE_ATLAS,P14_FINALE_ATLAS,P14_VOID_ATLAS,P14_SCARCITY_ATLAS,P14_DUAL_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS,P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS,atlasCampaignId} from '../atlas.js';
import {buildResearchSnapshot,researchNormalLimit} from '../marketResearch.js';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft,DRAFT_KEY,EXPANDED_DRAFT_SCHEMA} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {projectReactorRun} from '../runProjection.js';
import {readRareDraft} from '../market.js';
import {terminalReceipt,claimTerminalReceipt,readReactorProgress,validTerminalReceipt} from '../progressionReceipts.js';
import {legalReactorLane} from '../navigation.js';
import {rankThreeProof} from '../masteryProgress.js';
import {campaignForId,ascentFamily,ECHO_CAMPAIGN_IDS,ECHO_BALANCE_CAMPAIGN_IDS,echoOpeningWallCount} from '../campaignLayout.js';
import {permanentFields} from '../terrain.js';
import {projectFinalBoss} from '../finalBoss.js';
import {projectEndgame} from '../endgame.js';
import {captureEchoHandoff,readEchoHandoff,ECHO_HANDOFF_KEY} from '../echoHandoff.js';
import {startEchoRun,readEchoRun,createEchoRuntime,advanceEchoRun,claimEchoRecord,readEchoRecords,releaseEchoRun,recoverArchivedEchoHandoff,projectEchoArchive,ECHO_RECORD_PREFIX,ECHO_RUN_KEY} from '../echoRuntime.js';
import {readMarket} from '../market.js';
import {createReactorRuntime} from '../runtime.js';
import {quarryFeasible} from '../phaseEntry.js';
import {quarrySurvivors,quarryDestruction,QUARRY_IDS} from '../quarry.js';
const configurationId='core_standard:equilibrium';
const storage=()=>{const m=new Map();return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const shot={kind:'launch',lane:2,rotation:null};
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
function act(db,r,c){const p=stage(db,r,c);expect(p.ok,JSON.stringify({c,error:p.error,phase:r.snapshot.encounter.contract.phase,status:r.snapshot.encounter.status})).toBe(true);const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry,resolveReserve});expect(done.ok,JSON.stringify({c,error:done.error})).toBe(true);return done;}
function prepare(db,s){
    const t=structuredClone(s);t.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];t.board.angle=0;t.board.nextPiece=10;t.board.maxBlock=10;
    db.removeItem(DRAFT_KEY);const r=initializeDraft(db,t);expect(r.ok,r.error).toBe(true);return r;
}
function extract(db,s){return act(db,act(db,prepare(db,s),shot),{kind:'extract'});}
function startBoss(anomalyId,mode=FORGE_ATLAS){
    let seed,research;
    for(let i=0;i<100;i++){seed='forge-'+anomalyId+'-'+i;research=buildResearchSnapshot({seed,configurationId});if(atlasDestinations(seed,3,{mode:FORGE_ATLAS,research}).some(r=>r.anomalyId===anomalyId))break;}
    const db=storage(),s=createInitialReactorDraft({runId:'forge-'+anomalyId,seed,configurationId,research,atlasMode:mode,progressionMode:'random'});
    const p1=extract(db,s),p2=act(db,p1,{kind:'enter',type:'transit',maintenance:[]}),clear2=extract(db,p2.snapshot);
    const p3=act(db,clear2,{kind:'enter',type:'boss',anomalyId,maintenance:[]});
    return {db,extracted:extract(db,p3.snapshot)};
}
describe('First Forge encounter with actual boss reward handoff',()=>{
    it('preserves seeded P2/P3 destinations, gates P4 behind the rare claim, activates Stasis in P4 and keeps old receipt frozen',()=>{
        const {db,extracted}=startBoss('kinetic'),s=extracted.snapshot;
        for(const phase of [2,3])expect(atlasDestinations(s.seed,phase,{mode:FORGE_ATLAS,research:s.research})).toEqual(atlasDestinations(s.seed,phase,{mode:SEEDED_ATLAS,research:s.research}));
        expect(projectReactorRun(s).sliceComplete).toBe(false);expect(projectReactorRun(s).routeOffers).toEqual([]);
        expect(terminalReceipt(s)).toBeNull();expect(stage(db,extracted,{kind:'enter',type:'transit',maintenance:[]}).ok).toBe(false);
        expect(readRareDraft(s).offers[0]).toBe('time_stasis');
        const claimed=act(db,extracted,{kind:'claim-rare',id:'time_stasis'});
        expect(claimed.snapshot.encounter).toEqual(s.encounter);expect(claimed.snapshot.gadgets).toEqual(s.gadgets);
        expect(terminalReceipt(claimed.snapshot)).toBeNull();expect(projectReactorRun(claimed.snapshot).routeOffers).toHaveLength(3);
        const entered=act(db,claimed,{kind:'enter',type:'transit',maintenance:[]}),p4=entered.snapshot;
        expect(p4.encounter.contract.phase).toBe(4);expect(p4.encounter.contract.target).toBe(4000);
        expect(p4.encounter.contract.energy.carryIn).toBe(s.encounter.reward.breakdown.carry);
        expect(p4.history[2]).toEqual(s.encounter);expect(p4.board.reservedPiece).toBe(s.board.reservedPiece);expect(p4.board.angle).toBe(s.board.angle);
        expect(p4.relics).toContainEqual({id:'time_stasis',level:1});expect(p4.gadgets.rareOwned).toContain('time_stasis');
        expect(p4.board.blocks.filter(b=>b.val<0)).toHaveLength(2);
        expect(validDraft(p4)).toBe(true);expect(readDraft(db).snapshot).toEqual(p4);
        const stasis=act(db,entered,{kind:'gadget',id:'time_stasis'});
        expect(stasis.snapshot.gadgets.rareUses.time_stasis).toBe(1);expect(stasis.snapshot.board.stasisLaunches).toBe(5);
        expect(stasis.snapshot.encounter.energy.spent).toBe(0);
        expect(validDraft({...p4,atlasMode:SEEDED_ATLAS})).toBe(false);
    });
    it('preserves the P3 reward in the final P4 archive and forbids a second sector receipt',()=>{
        const {db,extracted}=startBoss('photonic');
        const claimed=act(db,extracted,{kind:'claim-rare',id:'temporal_echo'}),entered=act(db,claimed,{kind:'enter',type:'transit',maintenance:[]});
        expect(entered.snapshot.relics).toContainEqual({id:'temporal_echo',level:1});
        const final=extract(db,entered.snapshot),p=projectReactorRun(final.snapshot),receipt=terminalReceipt(final.snapshot);
        expect(p.sliceComplete).toBe(true);expect(p.cleared).toBe(4);expect(p.routeOffers).toEqual([]);
        expect(receipt).toMatchObject({outcome:'checkpoint-clear',cleared:4,fragments:p.fragments});
        expect(receipt.fragments).toBeGreaterThanOrEqual(15);
        expect(stage(db,final,{kind:'enter',type:'transit',maintenance:[]}).ok).toBe(false);
        expect(claimTerminalReceipt(db,{runId:receipt.runId,revision:receipt.revision}).ok).toBe(true);
        expect(claimTerminalReceipt(db,{runId:receipt.runId,revision:receipt.revision}).replayed).toBe(true);
        expect(readReactorProgress(db).records[configurationId]).toMatchObject({runs:1,sectorClears:1,bestPhase:4});
    });
});

describe('Quarry feasible frontier and marked wall receipts',()=>{
    it('uses the same opening planner in preview and entry, keeps IDs, pays 15G per real destruction',()=>{
        const {db,extracted}=startBoss('kinetic'),claimed=act(db,extracted,{kind:'claim-rare',id:'time_stasis'}),before=JSON.stringify(claimed.snapshot);
        expect(quarryFeasible(claimed.snapshot)).toBe(true);
        const offers=projectReactorRun(claimed.snapshot).routeOffers;
        expect(offers.map(r=>r.type)).toContain('quarry');expect(JSON.stringify(claimed.snapshot)).toBe(before);
        const entered=act(db,claimed,{kind:'enter',type:'quarry',maintenance:[]}),p4=entered.snapshot;
        expect(quarrySurvivors(p4.board).map(b=>b.id).sort()).toEqual([...QUARRY_IDS]);
        expect(p4.board.blocks.filter(b=>b.val<0)).toHaveLength(4);
        const wall=quarrySurvivors(p4.board)[0];
        const lasered=act(db,entered,{kind:'gadget',id:'disruptor',r:wall.r,c:wall.c});
        expect(lasered.snapshot.encounter.markedWalls).toBe(1);expect(quarrySurvivors(lasered.snapshot.board)).toHaveLength(1);
        expect(projectReactorRun(lasered.snapshot).routeMission.progress).toBe(1);
        const forged=structuredClone(lasered.snapshot);forged.encounter.markedWalls=2;expect(validDraft(forged)).toBe(false);
        // Keep surviving marked wall in a prepared board; a genuine triple
        // ten singularity destroys all stone walls during the paid launch.
        const s=structuredClone(lasered.snapshot),last=quarrySurvivors(s.board)[0];
        s.board.blocks=[{...last,r:1,c:4},cube('a',4,0,10),cube('b',4,1,10)];s.board.angle=0;s.board.nextPiece=10;s.board.maxBlock=10;
        db.removeItem(DRAFT_KEY);const ready=initializeDraft(db,s);expect(ready.ok,ready.error).toBe(true);
        const finished=act(db,act(db,ready,shot),{kind:'extract'});
        expect(finished.snapshot.encounter.markedWalls).toBe(2);expect(finished.snapshot.encounter.reward.breakdown.route).toBe(30);
        expect(readDraft(db).snapshot).toEqual(finished.snapshot);
    });
    it('fails closed on full geometry, does not consume RNG or expose positions, excludes non-real and overrun events',()=>{
        const {db,extracted}=startBoss('kinetic'),claimed=act(db,extracted,{kind:'claim-rare',id:'time_stasis'});
        const crowded=structuredClone(claimed.snapshot);
        crowded.board.blocks=Array.from({length:25},(_,i)=>cube('filled-'+i,Math.floor(i/5),i%5,8));
        const bytes=JSON.stringify(crowded);expect(quarryFeasible(crowded)).toBe(false);expect(availableAtlasDestinations(crowded).map(r=>r.type)).not.toContain('quarry');expect(JSON.stringify(crowded)).toBe(bytes);
        const entered=act(db,claimed,{kind:'enter',type:'quarry',maintenance:[]}),s=entered.snapshot,wall=quarrySurvivors(s.board)[0],after={...s.board,blocks:s.board.blocks.filter(b=>b.id!==wall.id)},events=[{type:'wall-destroyed',id:wall.id,source:'laser'}];
        expect(quarryDestruction(s,{kind:'gadget'},after,events)).toBe(1);
        expect(quarryDestruction(s,{kind:'opening'},after,events)).toBe(0);
        expect(quarryDestruction(s,{kind:'shield'},after,events)).toBe(0);
        expect(quarryDestruction({...s,encounter:{...s.encounter,portal:{}}},{kind:'gadget'},after,events)).toBe(0);
        expect(quarryDestruction(s,{kind:'launch'},after,[])).toBe(0);
    });
});

describe('Complete Forge checkpoint P1–P6',()=>{
    function nearClear(db,s){
        const t=structuredClone(s);
        t.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];t.board.angle=0;t.board.nextPiece=10;t.board.maxBlock=10;
        t.encounter.score=t.encounter.contract.target-1;
        db.removeItem(DRAFT_KEY);const ready=initializeDraft(db,t);expect(ready.ok,ready.error).toBe(true);
        return act(db,act(db,ready,shot),{kind:'extract'});
    }
    it('opens a real second workshop, keeps rare ownership, and finalizes an independent second boss draft and receipt',()=>{
        const {db,extracted}=startBoss('kinetic',FORGE_COMPLETE_ATLAS),claimed=act(db,extracted,{kind:'claim-rare',id:'time_stasis'});
        const entered=act(db,claimed,{kind:'enter',type:'transit',maintenance:[]}),p4=nearClear(db,entered.snapshot);
        expect(terminalReceipt(p4.snapshot)).toBeNull();
        const shop=projectReactorRun(p4.snapshot).shop;expect(shop).not.toBeNull();
        expect(projectReactorRun(p4.snapshot).routeOffers.map(o=>o.type)).toContain('transit');
        const p5=act(db,p4,{kind:'enter',type:'transit',maintenance:[]});
        expect(p5.snapshot.encounter.contract.target).toBe(7500);
        const clear5=nearClear(db,p5.snapshot),offers=projectReactorRun(clear5.snapshot).routeOffers;
        expect(offers).toHaveLength(2);expect(offers.every(o=>o.type==='boss'&&o.anomalyId!=='kinetic')).toBe(true);
        // Select a boss that does not conceal or gate the prepared launch.
        const chosen=offers.find(o=>!['gatekeeper','event_horizon'].includes(o.anomalyId))??offers[0];
        const p6=act(db,clear5,{kind:'enter',type:'boss',anomalyId:chosen.anomalyId,maintenance:[]});
        expect(p6.snapshot.encounter.contract.target).toBe(14000);
        const s=structuredClone(p6.snapshot);s.board.blocks=[];s.board.nextPiece=10;s.board.maxBlock=10;s.encounter.score=s.encounter.contract.target-1;
        // A single real fusion at a legal lane; avoid central black hole/gate.
        const phase6=structuredClone(s);
        phase6.board.angle=0;
        const lane=[0,1,2,3,4].find(l=>legalReactorLane(phase6.board,phase6.seed,6,l,phase6.relics)&&!(chosen.anomalyId==='event_horizon'&&l===2));
        phase6.board.blocks=[cube('x',4,lane,10),cube('y',3,lane,10)];
        db.removeItem(DRAFT_KEY);const ready=initializeDraft(db,phase6);expect(ready.ok,ready.error).toBe(true);
        const end=act(db,act(db,ready,{...shot,lane}),{kind:'extract'});
        expect(terminalReceipt(end.snapshot)).toBeNull();
        const rare=readRareDraft(end.snapshot).offers[0];expect(rare).toBeTruthy();expect(rare).not.toBe('time_stasis');
        const final=act(db,end,{kind:'claim-rare',id:rare}),r=terminalReceipt(final.snapshot);
        expect(final.snapshot.market.filter(a=>a.kind==='claim-rare').map(a=>a.phase)).toEqual([3,6]);
        expect(r).toMatchObject({outcome:'checkpoint-clear',cleared:6});
        expect(r.masteryCheckpoint).toEqual({totals:r.mastery,gravityMask:r.proof.gravityMask,purchases:r.proof.purchases});
        expect(r.proof.gravityMask&1).toBe(1);expect(r.mastery.fusions).toBeGreaterThanOrEqual(6);expect(r.proof.purchases).toEqual([]);
        expect(r.fragments).toBeGreaterThanOrEqual(25);expect(claimTerminalReceipt(db,{runId:r.runId,revision:r.revision}).ok).toBe(true);
        expect(readReactorProgress(db).records[configurationId]).toMatchObject({runs:1,sectorClears:2,bestPhase:6});
    });
});

describe('Probability Sea checkpoint P7–P9',()=>{
    function nearClear(db,s){
        const t=structuredClone(s);t.board.angle=0;t.board.blocks=[];t.board.nextPiece=10;t.board.maxBlock=10;t.encounter.score=t.encounter.contract.target-1;
        const lane=[0,1,3,4].find(l=>legalReactorLane(t.board,t.seed,t.encounter.contract.phase,l,t.relics));
        t.board.blocks=[cube('x',4,lane,10),cube('y',3,lane,10)];
        db.removeItem(DRAFT_KEY);const ready=initializeDraft(db,t);expect(ready.ok,ready.error).toBe(true);
        return act(db,act(db,ready,{...shot,lane}),{kind:'extract'});
    }
    it('replays actual entries through three sectors, keeps P6 proof frozen, admits a third distinct boss and rare',()=>{
        const {db,extracted}=startBoss('kinetic',PROBABILITY_ATLAS),s=extracted.snapshot;
        const first=act(db,extracted,{kind:'claim-rare',id:'time_stasis'});
        let current=first,checkpoint;
        for(let phase=4;phase<=9;phase++){
            const routes=projectReactorRun(current.snapshot).routeOffers;
            const choice=phase%3===0?routes.find(r=>!['gatekeeper','event_horizon'].includes(r.anomalyId))??routes[0]:routes.find(r=>r.type==='transit');
            expect(choice).toBeTruthy();
            const entered=act(db,current,{kind:'enter',type:choice.type,maintenance:[],...(choice.anomalyId?{anomalyId:choice.anomalyId}:{})});
            expect(entered.snapshot.encounter.contract.phase).toBe(phase);
            current=nearClear(db,entered.snapshot);
            if(phase===6){
                checkpoint=structuredClone(current.snapshot.masteryCheckpoint);expect(checkpoint).toBeTruthy();
                expect(terminalReceipt(current.snapshot)).toBeNull();
                expect(projectReactorRun(current.snapshot).routeOffers).toEqual([]);
            }
            if(phase>=7)expect(current.snapshot.masteryCheckpoint).toEqual(checkpoint);
            if(phase%3===0){
                const offers=readRareDraft(current.snapshot).offers;
                expect(offers.length).toBeGreaterThan(0);expect(offers.every(id=>!current.snapshot.relics.some(r=>r.id===id))).toBe(true);
                current=act(db,current,{kind:'claim-rare',id:offers[0]});
            }
            if(phase<9)expect(terminalReceipt(current.snapshot)).toBeNull();
        }
        const all=[3,6,9].flatMap(phase=>atlasDestinations(s.seed,phase,{mode:PROBABILITY_ATLAS,research:s.research}).map(r=>r.anomalyId));
        expect(new Set(all).size).toBe(6);
        const r=terminalReceipt(current.snapshot);expect(r).toMatchObject({outcome:'checkpoint-clear',cleared:9,masteryCheckpoint:checkpoint});
        expect(r.fragments).toBeGreaterThanOrEqual(40);
        expect(r.mastery.fusions).toBeGreaterThan(checkpoint.totals.fusions);expect(rankThreeProof(r)).toBe(false);
        expect(current.snapshot.market.filter(a=>a.kind==='claim-rare').map(a=>a.phase)).toEqual([3,6,9]);
        expect(claimTerminalReceipt(db,{runId:r.runId,revision:r.revision}).ok).toBe(true);
        expect(readReactorProgress(db).records[configurationId]).toMatchObject({runs:1,sectorClears:3,bestPhase:9});
        expect(readDraft(db).snapshot).toEqual(current.snapshot);
    });
});

describe('Complete P12 Entropy campaign and terminal victory',()=>{
    it('replays four sectors, four distinct rare claims and a single victory receipt; refuses P13 and further purchases',()=>{
        const {db,extracted}=startBoss('kinetic',FULL_ATLAS),s=extracted.snapshot;
        let current=act(db,extracted,{kind:'claim-rare',id:'time_stasis'}),checkpoint;
        for(let phase=4;phase<=12;phase++){
            const routes=projectReactorRun(current.snapshot).routeOffers;
            const choice=phase%3===0?routes.find(r=>!['gatekeeper','event_horizon'].includes(r.anomalyId))??routes[0]:routes.find(r=>r.type==='transit');
            expect(choice).toBeTruthy();
            const entered=act(db,current,{kind:'enter',type:choice.type,maintenance:[],...(choice.anomalyId?{anomalyId:choice.anomalyId}:{})});
            const t=structuredClone(entered.snapshot);t.board.angle=0;t.board.blocks=[];t.board.nextPiece=10;t.board.maxBlock=10;t.encounter.score=t.encounter.contract.target-1;
            const lane=[0,1,3,4].find(l=>legalReactorLane(t.board,t.seed,phase,l,t.relics));
            t.board.blocks=[cube('x',4,lane,10),cube('y',3,lane,10)];
            db.removeItem(DRAFT_KEY);const ready=initializeDraft(db,t);expect(ready.ok,ready.error).toBe(true);
            current=act(db,act(db,ready,{...shot,lane}),{kind:'extract'});
            expect(current.snapshot.encounter.status).toBe(phase===12?'victory':'shop');
            if(phase===6)checkpoint=structuredClone(current.snapshot.masteryCheckpoint);
            if(phase>=7)expect(current.snapshot.masteryCheckpoint).toEqual(checkpoint);
            if(phase%3===0){
                const offers=readRareDraft(current.snapshot).offers;
                expect(offers.length).toBeGreaterThan(0);
                expect(terminalReceipt(current.snapshot)).toBeNull();
                current=act(db,current,{kind:'claim-rare',id:offers[0]});
            }
            if(phase<12)expect(terminalReceipt(current.snapshot)).toBeNull();
        }
        const all=[3,6,9,12].flatMap(phase=>atlasDestinations(s.seed,phase,{mode:FULL_ATLAS,research:s.research}).map(r=>r.anomalyId));
        expect(new Set(all).size).toBe(8);
        const p=projectReactorRun(current.snapshot),r=terminalReceipt(current.snapshot);
        expect(p).toMatchObject({victory:true,sliceComplete:true,cleared:12,routeOffers:[],shop:null});
        expect(r).toMatchObject({outcome:'victory',cleared:12,masteryCheckpoint:checkpoint});
        expect(r.fragments).toBeGreaterThanOrEqual(55);
        expect(validTerminalReceipt({...r,outcome:'checkpoint-clear'})).toBe(false);
        expect(validTerminalReceipt({...r,cleared:11})).toBe(false);
        expect(current.snapshot.market.filter(a=>a.kind==='claim-rare').map(a=>a.phase)).toEqual([3,6,9,12]);
        expect(new Set(current.snapshot.market.filter(a=>a.kind==='claim-rare').map(a=>a.id)).size).toBe(4);
        for(const command of [{kind:'enter',type:'transit',maintenance:[]},{kind:'reroll'},shot,{kind:'extract'},{kind:'claim-rare',id:'time_stasis'}])expect(stage(db,current,command).ok).toBe(false);
        expect(()=>atlasDestinations(s.seed,13,{mode:FULL_ATLAS,research:s.research})).toThrow();
        expect(claimTerminalReceipt(db,{runId:r.runId,revision:r.revision}).ok).toBe(true);
        expect(claimTerminalReceipt(db,{runId:r.runId,revision:r.revision}).replayed).toBe(true);
        expect(readReactorProgress(db).records[configurationId]).toMatchObject({runs:1,victories:1,sectorClears:4,bestPhase:12});
        expect(readDraft(db).snapshot).toEqual(current.snapshot);
    });
});

describe('M6b5 expanded campaigns via actual journal actions on prepared boards',()=>{
    it.each([P14_ATLAS,P16_ATLAS,P14_MISSION_ATLAS,P14_SIGNATURE_ATLAS,P14_FINALE_ATLAS,P14_VOID_ATLAS,P14_SCARCITY_ATLAS,P14_DUAL_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS,P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS])('crosses all four boss gates and claims one durable victory in %s',atlasMode=>{
        const campaignId=atlasCampaignId(atlasMode),layout=campaignForId(campaignId),seed='expanded-prepared-v1',db=storage();
        const research=buildResearchSnapshot({seed,configurationId});
        const initial=createInitialReactorDraft({runId:'expanded-'+layout.length,seed,configurationId,research,atlasMode,progressionMode:'random'});
        let current=initializeDraft(db,initial),checkpoint=null;
        expect(current.ok).toBe(true);
        for(const row of layout.phases){
            const phase=row.phase;
            if(phase>1){
                const routes=projectReactorRun(current.snapshot).routeOffers;
                const choice=row.boss?routes.find(r=>!['gatekeeper','event_horizon'].includes(r.anomalyId))??routes[0]:routes.find(r=>r.type==='transit');
                expect(choice).toBeTruthy();
                current=act(db,current,{kind:'enter',type:choice.type,maintenance:[],...(choice.anomalyId?{anomalyId:choice.anomalyId}:{})});
            }
            expect(current.snapshot.schema).toBe(EXPANDED_DRAFT_SCHEMA);
            expect(projectReactorRun(current.snapshot).capacityReward).toBeUndefined();
            if(ascentFamily(campaignId))expect(researchNormalLimit([],campaignId,phase)).toBe(atlasMode===P14_ASCENT_COMPRESSION_ATLAS?4:4+layout.bossPhases.filter(p=>p<phase).length);
            expect(current.snapshot.encounter.contract).toMatchObject({phase,campaignId,target:row.target});
            expect(validDraft(current.snapshot)).toBe(true);
            expect(createReactorRuntime(db).restore().snapshot).toEqual(current.snapshot);
            if([P14_SIGNATURE_ATLAS,P14_FINALE_ATLAS,P14_VOID_ATLAS,P14_SCARCITY_ATLAS,P14_DUAL_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS,P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS].includes(atlasMode)&&[5,9,13].includes(phase)){
                expect(projectReactorRun(current.snapshot).signatureEncounter).toBeTruthy();
                const pulse=structuredClone(current.snapshot);pulse.board.angle=0;pulse.board.rotationRemaining=1;pulse.board.nextRotationDelta=90;
                pulse.board.blocks=[cube('pulse-existing',4,0,3)];pulse.board.nextPiece=1;
                db.removeItem(DRAFT_KEY);const readyPulse=initializeDraft(db,pulse);expect(readyPulse.ok,readyPulse.error).toBe(true);
                current=act(db,readyPulse,shot);
                expect(current.snapshot.board.fields.map(q=>q.type)).toEqual(expect.arrayContaining(phase===5?['hotzone','corrosive']:phase===9?['prism','hotzone']:['blackhole','whitehole','hotzone']));
                if(phase===9)expect(current.feedback.terrainContacts).toContain('exchange');
                expect(createReactorRuntime(db).restore().snapshot).toEqual(current.snapshot);
            }
            // Controlled near-clear boundary, not a natural gameplay win.
            // Every launch, extraction, purchase, rare and entry below is
            // processed by the real staged resolver and durable journal.
            if([P14_FINALE_ATLAS,P14_VOID_ATLAS,P14_SCARCITY_ATLAS,P14_DUAL_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS,P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS].includes(atlasMode)&&phase===14){
                const browserFixtures=[];
                for(let stageIndex=0;stageIndex<3;stageIndex++){
                    const final=projectFinalBoss(current.snapshot.encounter);
                    expect(final.broken).toBe(stageIndex);expect(final.complete).toBe(false);
                    const prepared=structuredClone(current.snapshot);prepared.board.angle=0;prepared.board.blocks=[];prepared.board.fields=permanentFields(prepared.relics.find(r=>r.id==='thermal_core')?.level??0,prepared.encounter.contract.anomalyId);
                    prepared.board.nextPiece=10;prepared.board.maxBlock=10;prepared.encounter.score=final.stage.threshold-1;
                    const finalLane=[0,1,3,4].find(l=>legalReactorLane(prepared.board,prepared.seed,phase,l,prepared.relics));
                    expect(finalLane).toBeDefined();prepared.board.blocks=[cube('final-x',4,finalLane,10),cube('final-y',3,finalLane,10)];
                    db.removeItem(DRAFT_KEY);const readyFinal=initializeDraft(db,prepared);expect(readyFinal.ok,readyFinal.error).toBe(true);
                    if(atlasMode===P14_FINALE_ATLAS&&process.env.QDROP_REACTOR_FINALE_FIXTURE==='1')browserFixtures.push({snapshot:structuredClone(readyFinal.snapshot),lane:finalLane});
                    current=act(db,readyFinal,{...shot,lane:finalLane});
                    expect(projectFinalBoss(current.snapshot.encounter).broken).toBe(stageIndex+1);
                    expect(current.feedback.finaleEvent).toMatchObject({broken:stageIndex+1,barrierBroken:true,complete:stageIndex===2});
                    expect(Object.hasOwn(current.snapshot,'finaleEvent')).toBe(false);
                    expect(Boolean(current.snapshot.encounter.portal)).toBe(stageIndex===2);
                    expect(createReactorRuntime(db).restore().snapshot).toEqual(current.snapshot);
                    if(stageIndex<2){expect(stage(db,current,{kind:'extract'}).ok).toBe(false);expect(current.snapshot.encounter.score).toBe(final.stage.threshold);}
                }
                if(atlasMode===P14_FINALE_ATLAS&&process.env.QDROP_REACTOR_FINALE_FIXTURE==='1')writeFileSync('reactor-finale-fixtures.json',JSON.stringify(browserFixtures));
                current=act(db,current,{kind:'extract'});
            }else{
            const t=structuredClone(current.snapshot);t.board.angle=0;t.board.blocks=[];t.board.nextPiece=10;t.board.maxBlock=10;t.encounter.score=t.encounter.contract.target-1;
            const lane=[0,1,3,4].find(l=>legalReactorLane(t.board,t.seed,phase,l,t.relics));
            expect(lane).toBeDefined();
            t.board.blocks=[cube('x',4,lane,10),cube('y',3,lane,10)];
            db.removeItem(DRAFT_KEY);const ready=initializeDraft(db,t);expect(ready.ok,JSON.stringify({phase,error:ready.error})).toBe(true);
            current=act(db,act(db,ready,{...shot,lane}),{kind:'extract'});
            }
            expect(current.snapshot.encounter.status).toBe(phase===layout.length?'victory':'shop');
            if(phase===layout.masteryCheckpoint){
                checkpoint=structuredClone(current.snapshot.masteryCheckpoint);expect(checkpoint.phase).toBe(phase);
            }
            if(phase>=layout.masteryCheckpoint)expect(current.snapshot.masteryCheckpoint).toEqual(checkpoint);
            if(row.boss){
                const reward=projectReactorRun(current.snapshot).capacityReward;
                if(ascentFamily(campaignId)&&atlasMode!==P14_ASCENT_COMPRESSION_ATLAS&&phase<layout.length){
                    const from=4+layout.bossPhases.filter(p=>p<phase).length;
                    expect(reward).toMatchObject({from,to:from+1,gain:1});
                    expect(projectReactorRun(createReactorRuntime(db).restore().snapshot).capacityReward).toEqual(reward);
                }else expect(reward).toBeUndefined();
                expect(readMarket(current.snapshot)).toBeNull();
                const offers=readRareDraft(current.snapshot).offers;expect(offers.length).toBeGreaterThan(0);
                expect(terminalReceipt(current.snapshot)).toBeNull();
                expect(stage(db,current,{kind:'enter',type:'transit',maintenance:[]}).ok).toBe(false);
                current=act(db,current,{kind:'claim-rare',id:offers[0]});
                expect(projectReactorRun(current.snapshot).capacityReward).toEqual(reward);
            }else{
                expect(readRareDraft(current.snapshot)).toBeNull();
                const shop=readMarket(current.snapshot);expect(shop).not.toBeNull();
                if(row.inserted){
                    const offer=shop.offers.find(o=>o.available);
                    expect(offer).toBeDefined();
                    const old=current.snapshot.encounter;
                    current=act(db,current,{kind:'buy',id:offer.id});
                    expect(current.snapshot.encounter).toEqual(old);
                }
            }
            if(phase<layout.length)expect(terminalReceipt(current.snapshot)).toBeNull();
        }
        const s=current.snapshot,r=terminalReceipt(s),p=projectReactorRun(s);
        expect(p).toMatchObject({campaignId,phaseCount:layout.length,bossPhases:layout.bossPhases,victory:true,sliceComplete:true,cleared:layout.length,routeOffers:[],shop:null});
        expect(r).toMatchObject({version:2,campaignId,outcome:'victory',cleared:layout.length,masteryCheckpoint:checkpoint});
        expect(r.fragments).toBeGreaterThanOrEqual(10+5*(layout.length-layout.bossPhases[0]));
        expect(s.market.filter(a=>a.kind==='claim-rare').map(a=>a.phase)).toEqual(layout.bossPhases);
        expect(s.market.filter(a=>a.kind==='buy').map(a=>a.phase)).toEqual(layout.phases.filter(q=>q.inserted).map(q=>q.phase));
        expect(rankThreeProof(r)).toBe(false);
        for(const c of [{kind:'enter',type:'transit',maintenance:[]},{kind:'reroll'},shot,{kind:'extract'},{kind:'claim-rare',id:'time_stasis'}])expect(stage(db,current,c).ok).toBe(false);
        if(atlasMode===P14_ASCENT_ATLAS){
            expect(captureEchoHandoff(db,{expectedRaw:readDraft(db).raw,runId:r.runId,revision:r.revision}).error).toBe('echo-victory-unclaimed');
            expect(db.getItem(ECHO_HANDOFF_KEY)).toBeNull();
        }
        expect(claimTerminalReceipt(db,{runId:r.runId,revision:r.revision}).ok).toBe(true);
        expect(claimTerminalReceipt(db,{runId:r.runId,revision:r.revision}).replayed).toBe(true);
        expect(readReactorProgress(db).campaignRecords[campaignId][configurationId]).toMatchObject({runs:1,victories:1,sectorClears:4,bestPhase:layout.length});
        expect(readDraft(db).snapshot).toEqual(s);
        if(atlasMode===P14_FINALE_ATLAS){
            expect(projectEndgame(readReactorProgress(db))).toMatchObject({available:true,unlocked:true,seal:false});
            const fresh=storage(),options={runId:'oath-after-win',seed,configurationId,research,atlasMode:P14_VOID_ATLAS,progressionMode:'random'};
            expect(createReactorRuntime(fresh).initialize(options).error).toBe('oath-locked');
            expect(fresh.getItem(DRAFT_KEY)).toBeNull();
            for(const mode of [P14_SCARCITY_ATLAS,P14_DUAL_ATLAS])expect(createReactorRuntime(fresh).initialize({...options,atlasMode:mode}).error).toBe('oath-locked');
            if(process.env.QDROP_REACTOR_FINALE_FIXTURE==='1')writeFileSync('reactor-finale-earned.json',JSON.stringify(r));
            db.removeItem(DRAFT_KEY);
            const started=createReactorRuntime(db).initialize(options);
            expect(started.ok).toBe(true);expect(started.snapshot.atlasMode).toBe(P14_VOID_ATLAS);
            expect(createReactorRuntime(db).restore().snapshot).toEqual(started.snapshot);
        }
        if(atlasMode===P14_ASCENT_ATLAS){
            const progress=readReactorProgress(db),sourceRaw=readDraft(db).raw,request={expectedRaw:sourceRaw,runId:r.runId,revision:r.revision};
            expect(captureEchoHandoff(db,{...request,revision:r.revision+1}).error).toBe('stale-draft');
            const captured=captureEchoHandoff(db,request);
            expect(captured).toMatchObject({ok:true,replayed:false,plan:{source:{runId:r.runId,revision:r.revision,configurationId},build:{board:s.board,relics:s.relics,gadgets:s.gadgets,research:s.research,preparation:s.preparation,wallet:s.encounter.wallet},campaignScore:r.score,campaignFragments:r.fragments}});
            expect(captured.plan.stages.map(q=>q.target)).toEqual([110,125,145].map(p=>Math.ceil(layout.phases[13].target*p/100)));
            expect(captureEchoHandoff(db,request)).toEqual({...captured,replayed:true});
            expect(readEchoHandoff(db).plan).toEqual(captured.plan);
            expect(readDraft(db).raw).toBe(sourceRaw);
            expect(readReactorProgress(db)).toEqual(progress);
            const echo=startEchoRun(db);
            expect(echo.ok,JSON.stringify(echo)).toBe(true);
            expect(echo.draft).toMatchObject({progressionMode:'practice',atlasMode:'echo-forge-v1',relics:s.relics,initialRelics:s.relics,seed:s.seed,configurationId,research:s.research,preparation:s.preparation});
            expect(echo.draft.encounter.contract.target).toBe(captured.plan.stages[0].target);
            expect(echo.draft.board.reservedPiece).toBe(s.board.reservedPiece);
            expect(terminalReceipt(echo.draft)).toBeNull();
            expect(startEchoRun(db).error).toBe('echo-run-exists');
            expect(advanceEchoRun(db,echo.raw).error).toBe('echo-stage-not-cleared');
            const echoRuntime=createEchoRuntime(db),restored=echoRuntime.restore();
            expect(restored.ok).toBe(true);
            if(restored.snapshot.encounter.status==='playing'){
                const lane=[0,1,2,3,4].find(l=>legalReactorLane(restored.snapshot.board,restored.snapshot.seed,1,l,restored.snapshot.relics));
                const shot=echoRuntime.dispatch({kind:'launch',lane,rotation:null},restored.snapshot.revision);
                expect(shot.ok||shot.error==='rotation-required',JSON.stringify(shot)).toBe(true);
                if(shot.ok)expect(createEchoRuntime(db).restore().snapshot).toEqual(shot.snapshot);
            }
            expect(readEchoRun(db).ok).toBe(true);
            expect(db.getItem(ECHO_RUN_KEY)).not.toBeNull();
            expect(readDraft(db).raw).toBe(sourceRaw);
            expect(readReactorProgress(db)).toEqual(progress);
            // Controlled near-clear fixtures exercise the real journal for
            // all three stages. These are explicitly NOT natural wins.
            let echoState=readEchoRun(db);
            expect(claimEchoRecord(db,echoState.raw).error).toBe('echo-not-terminal');
            expect(recoverArchivedEchoHandoff(db).error).toBe('echo-run-exists');
            expect(releaseEchoRun(db,echoState.raw).error).toBe('echo-record-unclaimed');
            for(let index=0;index<3;index++){
                expect(echoState.ok,JSON.stringify(echoState.error)).toBe(true);
                expect(echoState.envelope.stage).toBe(index);
                expect(echoState.draft.encounter.contract.target).toBe(captured.plan.stages[index].target);
                expect(echoState.draft.encounter.status).toBe('playing');
                // ECHO stage numbers are locally 1. Its signature must
                // still generate terrain at a real rotation from empty fields.
                const pulse=structuredClone(echoState.draft);
                pulse.board.angle=0;pulse.board.rotationRemaining=1;pulse.board.nextRotationDelta=90;
                pulse.board.blocks=[cube('echo-pulse-existing',4,0,3)];pulse.board.fields=[];pulse.board.nextPiece=1;
                expect(validDraft(pulse)).toBe(true);
                db.setItem(ECHO_RUN_KEY,JSON.stringify({...echoState.envelope,draftRaw:JSON.stringify(pulse)}));
                const pulseRt=createEchoRuntime(db),pulseReady=pulseRt.restore();expect(pulseReady.ok).toBe(true);
                const rotated=pulseRt.dispatch({kind:'launch',lane:2,rotation:null},pulseReady.snapshot.revision);
                expect(rotated.ok,JSON.stringify(rotated.error)).toBe(true);
                expect(rotated.snapshot.board.fields.map(q=>q.type)).toEqual(expect.arrayContaining(index===0?['hotzone','corrosive']:index===1?['prism','hotzone']:['blackhole','whitehole','hotzone']));
                echoState=readEchoRun(db);expect(echoState.ok).toBe(true);
                const near=structuredClone(echoState.draft);
                near.board.angle=0;near.board.blocks=[];near.board.fields=permanentFields(near.relics.find(r=>r.id==='thermal_core')?.level??0,null);
                near.board.nextPiece=10;near.board.maxBlock=10;near.encounter.score=near.encounter.contract.target-1;
                const lane=[0,1,2,3,4].find(l=>legalReactorLane(near.board,near.seed,1,l,near.relics));
                expect(lane).toBeDefined();
                near.board.blocks=[cube('echo-test-x',4,lane,10),cube('echo-test-y',3,lane,10)];
                expect(validDraft(near)).toBe(true);
                db.setItem(ECHO_RUN_KEY,JSON.stringify({...echoState.envelope,draftRaw:JSON.stringify(near)}));
                const rt=createEchoRuntime(db),ready=rt.restore();expect(ready.ok).toBe(true);
                expect(rt.dispatch({kind:'reroll'},ready.snapshot.revision).error).toBe('echo-command-unavailable');
                const other=createEchoRuntime(db);expect(other.restore().ok).toBe(true);
                let launched=rt.dispatch({kind:'launch',lane,rotation:null},ready.snapshot.revision);
                if(launched.error==='rotation-required')launched=rt.chooseRotation('down',ready.snapshot.revision);
                expect(launched.ok,JSON.stringify(launched.error)).toBe(true);
                expect(other.dispatch({kind:'reserve'},ready.snapshot.revision).ok).toBe(false);
                expect(launched.snapshot.encounter.portal).toBeTruthy();
                const extracted=rt.dispatch({kind:'extract'},launched.snapshot.revision);
                expect(extracted.ok,JSON.stringify(extracted.error)).toBe(true);
                echoState=readEchoRun(db);
                expect(echoState).toMatchObject({ok:true,cleared:index+1,status:index===2?'victory':'between'});
                expect(terminalReceipt(echoState.draft)).toBeNull();
                expect(createEchoRuntime(db).restore().snapshot).toEqual(echoState.draft);
                if(index<2){
                    expect(advanceEchoRun(db,'stale').error).toBe('stale-echo');
                    const next=advanceEchoRun(db,echoState.raw);expect(next.ok,JSON.stringify(next.error??next.detail)).toBe(true);
                    expect(next.draft.relics).toEqual(s.relics);
                    expect(next.draft.board.reservedPiece).toBe(echoState.draft.board.reservedPiece);
                    expect(next.draft.gadgets.supernovaUsed).toBe(echoState.draft.gadgets.supernovaUsed);
                    expect(next.draft.encounter.wallet).toBeGreaterThanOrEqual(echoState.draft.encounter.wallet);
                    echoState=next;
                }
            }
            expect(advanceEchoRun(db,echoState.raw).error).toBe('echo-stage-not-cleared');
            const echoRecord=claimEchoRecord(db,echoState.raw);
            expect(echoRecord).toMatchObject({ok:true,replayed:false,record:{sourceRunId:r.runId,outcome:'victory',cleared:3,score:echoState.score}});
            expect(claimEchoRecord(db,echoState.raw)).toEqual({...echoRecord,replayed:true});
            expect(readEchoRecords(db)).toMatchObject({ok:true,bestCleared:3,bestScore:echoState.score,victories:1,records:[echoRecord.record]});
            expect(readDraft(db).raw).toBe(sourceRaw);expect(readReactorProgress(db)).toEqual(progress);
                        const detached=storage();detached.setItem(ECHO_HANDOFF_KEY,captured.raw);
            expect(readEchoHandoff(detached).error).toBe('echo-victory-unclaimed');
            detached.setItem(ECHO_HANDOFF_KEY,'{broken');expect(readEchoHandoff(detached).error).toBe('invalid-echo-handoff');
            expect(projectEndgame(progress,campaignId)).toMatchObject({unlocked:true,highestRank:0});
            expect(projectEndgame(progress).unlocked).toBe(false);
            if(process.env.QDROP_REACTOR_FINALE_FIXTURE==='1'){writeFileSync('reactor-ascent-earned.json',JSON.stringify(r));writeFileSync('reactor-ascent-terminal.json',sourceRaw);writeFileSync('reactor-echo-record.json',echoState.raw);}
            const fresh=storage(),options={runId:'ascent-oath-after-win',seed,configurationId,research,atlasMode:P14_ASCENT_DUAL_ATLAS,progressionMode:'random'};
            expect(createReactorRuntime(fresh).initialize(options).error).toBe('oath-locked');
            expect(createReactorRuntime(fresh).initialize({...options,atlasMode:P14_ASCENT_COMPRESSION_ATLAS}).error).toBe('oath-locked');
            db.removeItem(DRAFT_KEY);
            expect(createReactorRuntime(db).initialize({...options,atlasMode:P14_DUAL_ATLAS}).error).toBe('oath-locked');
            const started=createReactorRuntime(db).initialize(options);
            expect(started.ok).toBe(true);
            expect(createReactorRuntime(db).restore().snapshot).toEqual(started.snapshot);
            expect(readEchoHandoff(db).plan).toEqual(captured.plan);
            expect(captureEchoHandoff(db,{expectedRaw:readDraft(db).raw,runId:started.snapshot.runId,revision:started.snapshot.revision}).error).toBe('echo-ineligible');
            expect(releaseEchoRun(db,echoState.raw).ok).toBe(true);
            expect(readEchoRun(db).error).toBe('missing');expect(readEchoHandoff(db).error).toBe('missing');
            expect(readEchoRecords(db).records).toEqual([echoRecord.record]);
            db.setItem(ECHO_HANDOFF_KEY,captured.raw);expect(startEchoRun(db).error).toBe('echo-already-recorded');
            expect(recoverArchivedEchoHandoff(db).ok).toBe(true);expect(readEchoHandoff(db).error).toBe('missing');
            expect(projectEchoArchive(readEchoRecords(db))).toMatchObject([{rules:'reactor-echo-v1',attempts:1,victories:1,bestCleared:3,bestScore:echoState.score,rows:[echoRecord.record]}]);
            const recordRaw=db.getItem(ECHO_RECORD_PREFIX+r.runId);db.setItem(ECHO_RECORD_PREFIX+r.runId,'{}');expect(readEchoRecords(db).ok).toBe(false);db.setItem(ECHO_RECORD_PREFIX+r.runId,recordRaw);
            expect(readReactorProgress(db)).toEqual(progress);
        }
        if([P14_ASCENT_VOID_ATLAS,P14_ASCENT_DUAL_ATLAS].includes(atlasMode)){
            expect(s.history.slice(2).every(e=>e.reward.breakdown.carry===0)).toBe(true);
            expect([...s.history,s.encounter].slice(3).every(e=>e.contract.energy.carryIn===0)).toBe(true);
        }
        if([P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS].includes(atlasMode)){
            const endgame=projectEndgame(readReactorProgress(db),campaignId);
            expect(endgame.unlocked).toBe(false);
            expect(Object.values(endgame.records).reduce((n,r)=>n+r.victories,0)).toBe(1);
            expect(endgame.highestRank).toBe(0);
        }
        if([P14_VOID_ATLAS,P14_DUAL_ATLAS].includes(atlasMode)){
            expect(s.history.slice(2).every(e=>e.reward.breakdown.carry===0)).toBe(true);
            expect([...s.history,s.encounter].slice(3).every(e=>e.contract.energy.carryIn===0)).toBe(true);
            expect(projectEndgame(readReactorProgress(db)).records[atlasMode===P14_VOID_ATLAS?'void-oath':'dual-oath']).toMatchObject({attempts:1,victories:1,seal:false});
        }
        if([P14_SCARCITY_ATLAS,P14_DUAL_ATLAS].includes(atlasMode)){
            expect([...s.history,s.encounter].slice(3).every(e=>e.reward.breakdown.base===e.contract.baseGold)).toBe(true);
            expect(projectEndgame(readReactorProgress(db)).records[atlasMode===P14_SCARCITY_ATLAS?'scarcity-oath':'dual-oath'].victories).toBe(1);
        }
        const forged=structuredClone(s);forged.history[0].contract.campaignId=undefined;expect(validDraft(forged)).toBe(false);
        const missing=structuredClone(s);missing.market=missing.market.filter(a=>!(a.kind==='claim-rare'&&a.phase===layout.bossPhases[0]));expect(validDraft(missing)).toBe(false);
    },60000);
});

describe('Sector mission on a real Forge journal boundary',()=>{
    it('credits two distinct paid heated launches, shows live progress, freezes at portal and pays once',()=>{
        const {db,extracted}=startBoss('kinetic',P14_MISSION_ATLAS);
        const first=act(db,extracted,{kind:'claim-rare',id:'time_stasis'});
        const offer=projectReactorRun(first.snapshot).routeOffers.find(r=>r.type==='transit');
        expect(offer.mission).toMatchObject({id:'forge-anneal',target:2,gold:20});
        let current=act(db,first,{kind:'enter',type:'transit',maintenance:[]});
        for(let i=0;i<2;i++){
            // Prepared board for an actual heated paid fusion; not natural play.
            const t=structuredClone(current.snapshot);t.board.angle=0;t.board.rotationRemaining=2;
            t.board.blocks=[cube('heat-a',4,0,1),cube('heat-b',4,1,1)];
            t.board.fields=[{type:'hotzone',r:4,c:0}];t.board.nextPiece=1;
            if(i)t.encounter.score=t.encounter.contract.target-1;
            db.removeItem(DRAFT_KEY);const ready=initializeDraft(db,t);expect(ready.ok,ready.error).toBe(true);
            current=act(db,ready,shot);
            expect(projectReactorRun(current.snapshot).routeMission).toMatchObject({id:'forge-anneal',progress:i+1,complete:i===1,locked:i===1});
            expect(createReactorRuntime(db).restore().snapshot).toEqual(current.snapshot);
            const forged=structuredClone(current.snapshot);forged.encounter.mission=!forged.encounter.mission;expect(validDraft(forged)).toBe(false);
        }
        const clear=act(db,current,{kind:'extract'});
        expect(clear.snapshot.encounter.reward.breakdown.route).toBe(20);
        expect(stage(db,clear,{kind:'extract'}).ok).toBe(false);
    });
});

describe('Quantum control paid action lifecycle',()=>{
    it('consumes bonus lasers, restores remaining charges and refills only on next phase entry',()=>{
        const db=storage(),seed='control-phase-entry',research=buildResearchSnapshot({seed,configurationId});
        const initial=createInitialReactorDraft({runId:'control-phase',seed,configurationId,research,atlasMode:P14_POWER_ATLAS,progressionMode:'random',preparation:'prep_control_2'});
        expect(initial.gadgets.initial.disruptor).toBe(3);
        const t=structuredClone(initial);t.board.blocks=[cube('control-target',4,4,1)];
        let current=initializeDraft(db,t);expect(current.ok).toBe(true);
        current=act(db,current,{kind:'gadget',id:'disruptor',r:4,c:4});
        expect(current.snapshot.gadgets.charges.disruptor).toBe(2);expect(current.snapshot.encounter.energy.spent).toBe(0);
        expect(createReactorRuntime(db).restore().snapshot).toEqual(current.snapshot);
        current=extract(db,current.snapshot);
        expect(current.snapshot.gadgets.charges.disruptor).toBe(2);
        current=act(db,current,{kind:'enter',type:'transit',maintenance:[]});
        expect(current.snapshot.gadgets).toMatchObject({controlLevel:2,initial:{disruptor:3},charges:{disruptor:3},baseUsed:{disruptor:0}});
        expect(createReactorRuntime(db).restore().snapshot).toEqual(current.snapshot);
    });
});

describe('Echo B immutable balance contracts',()=>{
    it('changes only candidate targets, energy and additional entry walls',()=>{
        const base=campaignForId(atlasCampaignId(P14_ASCENT_ATLAS)).phases[13].target;
        for(let i=0;i<3;i++){
            const a=campaignForId(ECHO_CAMPAIGN_IDS[i]).phases[0],b=campaignForId(ECHO_BALANCE_CAMPAIGN_IDS[i]).phases[0];
            expect(a.target).toBe(Math.ceil(base*[110,125,145][i]/100));
            expect(b.target).toBe(Math.ceil(base*[55,75,95][i]/100));
            expect(b.canonicalEnergy).toBe([44,45,46][i]);
            expect(echoOpeningWallCount(ECHO_CAMPAIGN_IDS[i],6,20)).toBe(6);
            expect(echoOpeningWallCount(ECHO_BALANCE_CAMPAIGN_IDS[i],6,8)).toBe(i+2);
            expect(echoOpeningWallCount(ECHO_BALANCE_CAMPAIGN_IDS[i],6,15)).toBe(1);
            expect(echoOpeningWallCount(ECHO_BALANCE_CAMPAIGN_IDS[i],6,20)).toBe(0);
        }
    });
});

describe('Visual-only terrain reference fixture',()=>{
    it('validates a non-production board containing all eight persistent fields and a covered stasis tile',()=>{
        const seed='visual-terrain-reference',research=buildResearchSnapshot({seed,configurationId});
        const s=createInitialReactorDraft({runId:'qa-terrain-reference',seed,configurationId,research,atlasMode:P14_ASCENT_ATLAS,progressionMode:'practice'});
        s.board.fields=['hotzone','stasis','nebula','corrosive','blackhole','prism','repulsor','whitehole'].map((type,i)=>({type,r:1+Math.floor(i/5),c:i%5}));
        s.board.fields.push({type:'stasis',r:4,c:0});
        s.board.blocks=[cube('qa-covered',4,0,2)];
        s.board.maxBlock=2;
        expect(validDraft(s)).toBe(true);
        const db=storage(),result=initializeDraft(db,s);
        expect(result.ok,result.error).toBe(true);
        if(process.env.QDROP_REACTOR_FINALE_FIXTURE==='1')writeFileSync('reactor-terrain-visual.json',db.getItem(DRAFT_KEY));
    });
});
