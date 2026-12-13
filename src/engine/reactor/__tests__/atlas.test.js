import {describe,it,expect} from 'vitest';
import {availableAtlasDestinations,P14_ASCENT_ATLAS,atlasDestinations,atlasFrontier,routeAdmitted,SEEDED_ATLAS,FULL_ATLAS,P14_ATLAS,P16_ATLAS,atlasCampaignId,atlasBossPhases,atlasLimit,atlasQuarryPhase} from '../atlas.js';
import {PILOT_BOSS_ANOMALIES} from '../anomalyLoadout.js';
import {campaignForId,campaignDifficultyPhase} from '../campaignLayout.js';
import {quarryIds,validQuarryBoard} from '../quarry.js';
import {createEncounter} from '../encounter.js';
import {ordinaryRouteMission} from '../routeIdentity.js';
import {buildResearchSnapshot} from '../marketResearch.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {projectReactorRun} from '../runProjection.js';
const configurationId='core_standard:equilibrium';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const shot={kind:'launch',lane:2,rotation:null};
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
function act(db,r,c){const p=stage(db,r,c);expect(p.ok,p.error).toBe(true);const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry});expect(done.ok,done.error).toBe(true);return done;}
function high(s){s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];s.board.angle=0;s.board.nextPiece=10;s.board.maxBlock=10;return s;}
function clear(seed){
    const research=buildResearchSnapshot({seed,configurationId}),s=high(createInitialReactorDraft({runId:'atlas-test',seed,configurationId,research,atlasMode:SEEDED_ATLAS}));
    s.encounter.wallet=500;
    const db=storage(),shop=act(db,act(db,initializeDraft(db,s),shot),{kind:'extract'});
    return {db,shop};
}
describe('Versioned deterministic curated Atlas',()=>{
    it('keeps eight distinct boss offers on a surveyed route and preserves the original graph without the survey',()=>{
        for(let i=0;i<32;i++){
            const seed='turn-trial-'+i,research=buildResearchSnapshot({seed,configurationId}),mode=P14_ASCENT_ATLAS;
            const survey={contract:{phase:2,type:'transit'},status:'shop',mission:true};
            const offered=[];
            for(const phase of atlasBossPhases(mode)){
                const encounter=phase===3?survey:{contract:{phase:phase-1,type:'transit'},status:'shop'};
                const state={atlasMode:mode,seed,research,encounter,history:phase===3?[{}]:[{},survey]};
                const routes=availableAtlasDestinations(state);
                expect(routes.map(r=>r.lane)).toEqual([-1,1]);
                if(phase===3)expect(routes.some(r=>r.anomalyId==='kinetic')).toBe(true);
                for(const r of routes){
                    expect(routeAdmitted(state,phase,'boss',r.anomalyId)).toBe(true);
                    expect(r.nodeId.endsWith(':p'+phase+':'+r.anomalyId)).toBe(true);
                    offered.push(r.anomalyId);
                }
                const missed={...survey,mission:false};
                const usual={...state,encounter:phase===3?missed:encounter,history:[{},missed]};
                expect(availableAtlasDestinations(usual)).toEqual(atlasDestinations(seed,phase,{mode,research}));
            }
            expect(new Set(offered).size).toBe(8);
        }
    });
    it.each(['core_cartographer:tracker','core_caliber:mandrel'])('plays the turn trial, claims its reward and enters Kinetic with %s',core=>{
        const seed='first-turn-audit',research=buildResearchSnapshot({seed,configurationId:core});
        const s=high(createInitialReactorDraft({runId:'turn-trial',seed,configurationId:core,research,atlasMode:P14_ASCENT_ATLAS}));
        const db=storage();
        let r=act(db,initializeDraft(db,s),shot);
        r=act(db,r,{kind:'extract'});
        r=act(db,r,{kind:'enter',type:'transit',maintenance:[]});
        expect(r.snapshot.board.rotationRemaining).toBe(2);
        // Three separated pieces: only the turn can bring them together.
        const prepared=structuredClone(r.snapshot),db2=storage();
        prepared.board.blocks=[0,2,4].map(c=>cube('sample-'+c,4,c,10));
        prepared.board.nextPiece=1;prepared.board.angle=0;prepared.board.nextRotationDelta=90;
        r=initializeDraft(db2,prepared);
        r=act(db2,r,{...shot,lane:0});
        expect(r.snapshot.encounter.bossProgress).toEqual([]);
        r=act(db2,r,{...shot,lane:4});
        expect(r.snapshot.encounter.mission).toBe(true);
        expect(r.snapshot.encounter.bossProgress).toHaveLength(1);
        r=act(db2,r,{kind:'extract'});
        expect(r.snapshot.encounter.reward.breakdown.route).toBe(8);
        const offers=availableAtlasDestinations(r.snapshot);
        expect(offers.map(o=>o.anomalyId)).toContain('kinetic');
        r=act(db2,r,{kind:'enter',type:'boss',anomalyId:'kinetic',maintenance:[]});
        expect(r.snapshot.encounter.contract).toMatchObject({phase:3,anomalyId:'kinetic'});
        const boss=high(structuredClone(r.snapshot)),db3=storage();
        r=act(db3,initializeDraft(db3,boss),shot);
        r=act(db3,r,{kind:'extract'});
        expect(projectReactorRun(r.snapshot).rareDraft.offers).toContain('time_stasis');
        r=act(db3,r,{kind:'claim-rare',id:'time_stasis'});
        expect(r.snapshot.relics).toContainEqual({id:'time_stasis',level:1});

    });
    it('always offers central Transit and two distinct side routes, two distinct bosses and covers all identities across 1000 seeds',()=>{
        const ordinary=new Map(),bosses=new Map();
        for(let i=0;i<1000;i++){
            const seed='atlas-'+i,research=buildResearchSnapshot({seed,configurationId}),opts={mode:SEEDED_ATLAS,research};
            const normal=atlasDestinations(seed,2,opts),boss=atlasDestinations(seed,3,opts);
            expect(normal).toEqual(atlasDestinations(seed,2,opts));expect(boss).toEqual(atlasDestinations(seed,3,opts));
            expect(normal.map(r=>r.lane)).toEqual([-1,0,1]);expect(normal[1].type).toBe('transit');expect(new Set(normal.map(r=>r.nodeId)).size).toBe(3);
            expect(boss.map(r=>r.lane)).toEqual([-1,1]);expect(new Set(boss.map(r=>r.anomalyId)).size).toBe(2);
            for(const r of normal)ordinary.set(r.type,(ordinary.get(r.type)??0)+1);
            for(const r of boss)bosses.set(r.anomalyId,(bosses.get(r.anomalyId)??0)+1);
        }
        expect([...ordinary.keys()].sort()).toEqual(['drift','overload','shelter','transit']);
        expect([...bosses.keys()].sort()).toEqual([...PILOT_BOSS_ANOMALIES].sort());
        expect(ordinary.get('transit')).toBe(1000);
        for(const [id,n] of ordinary)if(id!=='transit')expect(n).toBeGreaterThan(500);
        for(const n of bosses.values())expect(n).toBeGreaterThan(140);
    });
    it('freezes routes through actual buy/reroll/reload and rejects unoffered destinations, including forged current contract',()=>{
        const {db,shop}=clear('atlas-actual'),before=projectReactorRun(shop.snapshot),routes=before.routeOffers;
        expect(routes).toHaveLength(3);expect(before.atlas.unknown).toEqual([{phase:3,kind:'boss'}]);
        expect(before.atlas.next).toHaveLength(3);expect(before.atlas.visited).toEqual([{phase:1,type:'transit',anomalyId:null,cleared:true}]);
        const forbidden=['shelter','overload','drift'].find(type=>!routes.some(r=>r.type===type));
        expect(stage(db,shop,{kind:'enter',type:forbidden,maintenance:[]}).ok).toBe(false);
        const bought=act(db,shop,{kind:'buy',id:before.shop.offers.find(o=>o.available).id}),rerolled=act(db,bought,{kind:'reroll'});
        expect(projectReactorRun(rerolled.snapshot).routeOffers).toEqual(routes);
        expect(atlasFrontier(readDraft(db).snapshot)).toEqual(before.atlas);
        // Keep the forced triple-ten P2 fixture neutral. The purchased item may
        // change group size or promotion rules; its acquisition and resale
        // are still real committed transactions in the tested history.
        const sold=act(db,rerolled,{kind:'sell',id:bought.snapshot.market.find(a=>a.kind==='buy').id});
        expect(projectReactorRun(sold.snapshot).routeOffers).toEqual(routes);
        const entry=act(db,sold,{kind:'enter',type:'transit',maintenance:[]});
        expect(entry.snapshot.encounter.contract.type).toBe('transit');
        expect(routeAdmitted(entry.snapshot,2,forbidden)).toBe(false);
        const db2=storage(),p2=act(db2,act(db2,initializeDraft(db2,high(entry.snapshot)),shot),{kind:'extract'});
        const bossOffers=projectReactorRun(p2.snapshot).routeOffers;expect(bossOffers).toHaveLength(2);
        const omitted=PILOT_BOSS_ANOMALIES.find(id=>!bossOffers.some(r=>r.anomalyId===id));
        expect(stage(db2,p2,{kind:'enter',type:'boss',anomalyId:omitted,maintenance:[]}).ok).toBe(false);
        const boss=act(db2,p2,{kind:'enter',type:'boss',anomalyId:bossOffers[0].anomalyId,maintenance:[]});
        expect(validDraft(boss.snapshot)).toBe(true);expect(atlasFrontier(boss.snapshot).visited.map(v=>v.type)).toEqual(['transit','transit','boss']);
        // Use the authentic alternate contract in an open fixture, then
        // change only atlas mode; a structurally valid but unoffered route
        // must not become a valid seeded history.
        const open=structuredClone(p2.snapshot);open.atlasMode='open';
        const db3=storage(),alternate=act(db3,initializeDraft(db3,open),{kind:'enter',type:'boss',anomalyId:omitted,maintenance:[]});
        expect(validDraft({...alternate.snapshot,atlasMode:SEEDED_ATLAS})).toBe(false);
    });
    it('keeps the restricted comparison and open curated fixtures exhaustive',()=>{
        const research=buildResearchSnapshot({seed:'open',configurationId});
        expect(atlasDestinations('open',2)).toHaveLength(3);
        expect(atlasDestinations('open',2,{research})).toHaveLength(4);
        expect(atlasDestinations('open',3)).toHaveLength(9);
        expect(()=>atlasDestinations('open',2,{mode:SEEDED_ATLAS})).toThrow();
    });
});

describe('M6b2 schedule-aware comparison graph (not runtime admission)',()=>{
    const choices=routes=>routes.map(({type,anomalyId,lane})=>({type,anomalyId,lane}));
    it.each([P14_ATLAS,P16_ATLAS])('preserves every reference draw and eight distinct offered boss IDs across 100 matched seeds for %s',mode=>{
        const campaignId=atlasCampaignId(mode),layout=campaignForId(campaignId);
        expect(atlasLimit(mode)).toBe(layout.length);
        expect(atlasBossPhases(mode)).toEqual(layout.bossPhases);
        for(let i=0;i<100;i++){
            const seed='length-atlas-'+i,research=buildResearchSnapshot({seed,configurationId}),bossIds=[];
            for(const row of layout.phases.slice(1)){
                const routes=atlasDestinations(seed,row.phase,{mode,research});
                expect(routes).toEqual(atlasDestinations(seed,row.phase,{mode,research}));
                expect(new Set(routes.map(r=>r.nodeId)).size).toBe(routes.length);
                if(!row.inserted)expect(choices(routes)).toEqual(choices(atlasDestinations(seed,row.anchor,{mode:FULL_ATLAS,research})));
                if(row.boss){expect(routes).toHaveLength(2);bossIds.push(...routes.map(r=>r.anomalyId));}
                else{expect(routes).toHaveLength(3);expect(routes[1].type).toBe('transit');}
            }
            expect(bossIds).toHaveLength(8);expect(new Set(bossIds).size).toBe(8);
        }
    });
    it('uses the actual sector entrance, hides future boss identities, and does not admit new schema35 runs',()=>{
        const seed='comparison-frontier',research=buildResearchSnapshot({seed,configurationId});
        for(const mode of [P14_ATLAS,P16_ATLAS]){
            const campaignId=atlasCampaignId(mode),phase=atlasQuarryPhase(mode);
            const encounter=createEncounter({campaignId,phase,type:'quarry'});
            const state={atlasMode:mode,research,seed,encounter,history:[],board:{blocks:quarryIds(phase).map((id,i)=>cube(id,4,i,-1)),launchCount:0}};
            expect(routeAdmitted(state,phase,'quarry')).toBe(true);
            expect(validQuarryBoard(state)).toBe(true);
            expect(validQuarryBoard({...state,board:{...state.board,blocks:[cube(quarryIds(phase===4?5:4)[0],4,0,-1)]}})).toBe(false);
            expect(validQuarryBoard({...state,board:{...state.board,blocks:[cube(quarryIds(phase)[0],4,0,-2)]}})).toBe(false);
            const first={...state,encounter:createEncounter({campaignId})};
            expect(atlasFrontier(first).unknown).toEqual([{phase:atlasBossPhases(mode)[0],kind:'boss'}]);
            expect(atlasFrontier(first).next).toEqual([]);
            const legacy=createInitialReactorDraft({runId:'gated-length',seed,configurationId,research,atlasMode:FULL_ATLAS});
            expect(validDraft({...legacy,atlasMode:mode})).toBe(false);
            expect(()=>atlasDestinations(seed,atlasLimit(mode)+1,{mode,research})).toThrow();
        }
        expect(atlasQuarryPhase(P14_ATLAS)).toBe(4);expect(atlasQuarryPhase(P16_ATLAS)).toBe(5);
        expect(campaignDifficultyPhase(9,atlasCampaignId(P14_ATLAS))).toBe(8);
        expect(campaignDifficultyPhase(10,atlasCampaignId(P14_ATLAS))).toBe(9);
        expect(campaignDifficultyPhase(13,atlasCampaignId(P14_ATLAS))).toBe(11);
        expect(ordinaryRouteMission('drift',11,atlasCampaignId(P14_ATLAS))).toEqual(ordinaryRouteMission('drift',10));
    });
});
