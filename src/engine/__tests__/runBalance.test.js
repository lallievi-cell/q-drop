import process from 'node:process';
import { writeFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import * as context from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import { createSeededRng } from '../prng';
import { normalizeRunCounters } from '../../utils/storage';
import { calculateMaxRelicSlots, RELICS_DB } from '../../utils/constants';
import { chooseShot } from './helpers/balancePolicy';
import { chooseStudyRoute,routeUtility,STUDY_ROUTE_POLICIES } from './helpers/atlasPolicy';
import { createMasteryRun, recordMasteryEvent, MASTERY_RULES, gravityCount } from '../mastery';
import { createExpeditionRoute,clearExpeditionPhase,bindNextBoss,commitRouteIntent } from '../routeProgress';
import { availableNodes } from '../atlasGraph';
import { planRouteEntry } from '../phaseJournal';
import { describeBoardCondition } from '../boardCondition';

// A simulation-only calibration override. Neither the shipped catalog nor
// active V1 save interpretation changes. Candidate is explicit in every output.
vi.mock('../atlasCatalog',async importOriginal=>{
    const actual=await importOriginal();
    const variant=process.env.QDROP_ATLAS_EXPERIMENT||'v1';
    if(variant==='v1')return actual;
    if(variant!=='drift90')throw new Error('Unknown Atlas experiment '+variant);
    return {...actual,ROUTE_CATALOG:Object.freeze({...actual.ROUTE_CATALOG,
        drift:Object.freeze({...actual.ROUTE_CATALOG.drift,movesPercent:90})})};
});

// A lightweight hook adapter for the real engine, not a second implementation
// of its rules. Refs survive renders; effects run after each synthetic render.
// This deliberately does not claim to emulate React scheduling or browser UI.
const adapter = vi.hoisted(() => ({ active: false, refs: [], cursor: 0, effects: [] }));
vi.mock('react', async importOriginal => {
    const actual = await importOriginal();
    return {
        ...actual,
        useCallback: (fn, deps) => adapter.active ? fn : actual.useCallback(fn, deps),
        useMemo: (fn, deps) => adapter.active ? fn() : actual.useMemo(fn, deps),
        useRef: initial => {
            if (!adapter.active) return actual.useRef(initial);
            const index = adapter.cursor++;
            return adapter.refs[index] ?? (adapter.refs[index] = { current: initial });
        },
        useEffect: (fn, deps) => {
            if (!adapter.active) return actual.useEffect(fn, deps);
            adapter.effects.push(fn);
        },
    };
});

const silent = () => {};
const sound = new Proxy({}, { get: () => silent });

function createSession(core, seed, configurationId, profileMode='starter',routePolicy=null,captureTrace=false) {
    // Capture real provider defaults once, so the harness follows new state fields.
    let defaults;
    function Capture() {
        defaults = context.useGame();
        return null;
    }
    renderToStaticMarkup(createElement(context.GameProvider, { sfx: sound }, createElement(Capture)));
    const state = { ...defaults, selectedCore: core, menuCore:core,unlockedCores:[...new Set([...defaults.unlockedCores,core])], runLoadout:null };
    if(configurationId){
        const rule=MASTERY_RULES[core];
        state.hasSeenTutorial=true;
        state.coreMastery={version:1,cores:{[core]:{bestPhase:3,lifetime:{[rule.metric]:rule.target},tier3:true,claimedRewards:[]}},receipts:{}};
        state.equippedConfigurations={...state.equippedConfigurations,[core]:configurationId};
        if(profileMode==='advanced'){
            state.unlockedRelics=RELICS_DB.filter(r=>r.isUnlockable).map(r=>r.id);
            state.metaUpgrades={...state.metaUpgrades,shopSlots:4,relicSlots:6};
        }
    }
    const rng = createSeededRng(seed);
    let counters = normalizeRunCounters();
    let corePhaseState = defaults.readCorePhaseState?.() || {};
    const trace=[];
    let runRoute=null;
    const expeditionBridge=routePolicy?{
        readRoute:()=>runRoute,
        beginRun:({seed:routeSeed,enabled})=>{runRoute=enabled?createExpeditionRoute(routeSeed,state.masteryRun.runId):null;},
        clearPhase:(p,bossIds)=>{runRoute=clearExpeditionPhase(runRoute,p);if(bossIds)runRoute=bindNextBoss(runRoute,bossIds);},
        stageEntry:({nodeId,expectedRevision})=>{
            const staged=planRouteEntry({...state,runRoute,rngState:rng.getState()},{nodeId,expectedRevision});
            return staged.ok?{...staged,spec:staged.snapshot.runRoute.pendingIntent.to.spec}:staged;
        },
        adoptEntry:entry=>{runRoute=commitRouteIntent(entry.snapshot.runRoute,entry.snapshot.runRoute.pendingIntent.txId);},
    }:undefined;
    const setters = {};
    for (const key of Object.keys(defaults)) {
        const name = 'set' + key[0].toUpperCase() + key.slice(1);
        if (typeof defaults[name] === 'function') {
            setters[name] = update => { state[key] = typeof update === 'function' ? update(state[key]) : update; };
        }
    }
    const spy = vi.spyOn(context, 'useGame').mockImplementation(() => ({
        ...state, ...setters, expeditionBridge, sfx: sound, emitBoardEvent: silent, clearBoardEvents: silent,
        clearSavedRunState: silent,
        beginMasteryRun: (id) => { state.masteryRun = createMasteryRun(id, 'sim-' + seed, true); },
        recordMastery: event => { state.masteryRun = recordMasteryEvent(state.masteryRun, event); },
        readScore: () => state.score,
        readGold:()=>state.gold,
        readCorePhaseState:()=>corePhaseState,
        writeCorePhaseState:update=>{corePhaseState=typeof update==='function'?update(corePhaseState):update;},
        nextRand: rng,
        copyRunRng: () => createSeededRng(rng.getState()),
        initRunRng: (value,explicitState=null) => { state.runSeed = value; rng.setState(explicitState===null?createSeededRng(value).getState():explicitState); },
        readRunCounter: key => counters[key],
        writeRunCounter: (key, update) => { counters[key] = typeof update === 'function' ? update(counters[key]) : update; },
        resetRunCounters: () => { counters = normalizeRunCounters(); },
        earnFragments: amount => { state.quantumFragments += amount; state.runFragmentsEarned += amount; },
        updatePersistentStats: patch => { state.persistentStats = { ...state.persistentStats, ...patch }; },
    }));
    adapter.active = true;
    adapter.refs = [];
    function render() {
        let actions;
        // A second pass sees changes made by effects (e.g. the rotation preview).
        for (let pass = 0; pass < 2; pass++) {
            adapter.cursor = 0;
            adapter.effects = [];
            // eslint-disable-next-line react-hooks/rules-of-hooks
            actions = useGameEngine();
            for (const effect of adapter.effects) effect();
        }
        if(process.env.QDROP_BASELINE_TRACE||captureTrace){
            // Compare only pre-existing semantic gameplay state, not new loadout metadata or UI animation flags.
            const fields=['gameState','phase','score','targetScore','movesLeft','baseMoves','gold','boardAngle','movesToGravityShift','nextPiece','reservedPiece','gadgets','activeGadget','activeAnomaly','pendingAnomaly','pendingRareDraft','moveCounter','navigation','nextRotationDelta','forcedRotation','isChoosingRotation','launchStreak','maxBlockReached','phaseScoreMultiplier','runFragmentsEarned','runRelicPool','shopOffer','activeRelics','gridHazards','sessionStats'];
            const snapshot=Object.fromEntries(fields.map(key=>[key,state[key]]));
            snapshot.blocks=state.blocks.filter(b=>!b.isDestroyed).map(({r,c,val,isFrozen,parallaxFrost})=>({r,c,val,isFrozen:Boolean(isFrozen),parallaxFrost})).sort((a,b)=>a.r-b.r||a.c-b.c||a.val-b.val);
            snapshot.rngState=rng.getState();snapshot.counters={...counters};snapshot.mastery=state.masteryRun;
            trace.push(JSON.parse(JSON.stringify(snapshot)));
        }
        return actions;
    }
    return {
        state, render,trace,readCorePhaseState:()=>corePhaseState,getRngState:()=>rng.getState(),
        // Exact deterministic replay checkpoint: every JSON-valued context field,
        // engine RNG, run counters, core phase state and route; exclude only
        // functions and the intentionally silent audio facade.
        probeSnapshot:()=>JSON.parse(JSON.stringify({...state,sfx:undefined,runRoute,rngState:rng.getState(),runCounters:counters,corePhaseState})),
        readRoute:()=>runRoute,previewRoute:nodeId=>expeditionBridge?.stageEntry({nodeId,expectedRevision:runRoute.revision}),
        async settle(promise) {
            // nextPhase installs new rules before its deferred opening cascade.
            render();
            await vi.runAllTimersAsync();
            await promise;
            return render();
        },
        dispose() { adapter.active = false; adapter.refs = []; spy.mockRestore(); },
    };
}

function buyAvailable(session, actions, policy='intermediate') {
    const { state, render } = session;
    let purchases = 0;
    for (let i = 0; i < 10; i++) {
        const slots = calculateMaxRelicSlots(state.metaUpgrades, state.activeRelics);
        const offers = state.shopOffer.filter(relic => relic.cost <= state.gold &&
            (state.activeRelics.some(owned => owned.id === relic.id) || state.activeRelics.filter(owned => !owned.rarity).length < slots));
        // Transparent, inexpensive heuristic: upgrades first, then affordable scoring relics.
        offers.sort((a, b) => Number(b.isUpgrade) - Number(a.isUpgrade)
            || Number(b.tags?.includes('scoring')) - Number(a.tags?.includes('scoring')) || a.cost - b.cost);
        if (!offers.length) break;
        // Save only after establishing a functional build; never skip an affordable upgrade merely to collect interest.
        if(policy==='specialist'&&state.runLoadout?.configurationId==='core_greedy:investor'&&state.phase>=3&&state.activeRelics.filter(r=>!r.rarity).length>=3&&!offers[0].isUpgrade&&state.gold-offers[0].cost<40) break;
        actions.buyRelic(offers[0]);
        purchases++;
        actions = render();
    }
    return purchases;
}

async function simulateRun(seed, core, phaseCap = 6, policy = 'intermediate', configurationId,profileMode='starter',routePolicy=null,captureTrace=false,probe=null) {
    const policyRandom = createSeededRng('policy-' + seed);
    const routeRandom=createSeededRng('atlas-policy-'+seed);
    const routeDecisions=[];
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const session = createSession(core, seed,configurationId,profileMode,routePolicy,captureTrace);
    const { state, render, settle } = session;
    const recordConfigEvents=()=>{const s=session.readCorePhaseState();return {scoreBonus:s.scoreBonus||0,scorePenalty:s.scorePenalty||0,boostedGroups:s.boostedGroups||0,penalizedGroups:s.penalizedGroups||0,configEvents:s.configEvents||0};};
    const accumulateConfigEvents=()=>{const snapshot=recordConfigEvents();for(const key of Object.keys(telemetry))telemetry[key]+=snapshot[key];};
    const result = { cleared: 0, purchases: 0, bossRewards: 0, transitions: 0, shots: 0, phases: [] };
    const telemetry={scoreBonus:0,scorePenalty:0,boostedGroups:0,penalizedGroups:0,configEvents:0};
    let stopped=null,probeBefore=null,endGoldBeforeShop=null;
    try {
        render().startRun({ seed,expedition:Boolean(routePolicy) });
        let actions = render();
        if(configurationId) expect(state.runLoadout?.configurationId).toBe(configurationId);
        // Hard cap is a test safety guard, not a game rule.
        for (let step = 0; step < 1000; step++) {
            if (state.gameState === 'gameover') break;
            if (state.gameState === 'shop') {
                result.cleared = state.phase;
                if(state.phase===phaseCap)endGoldBeforeShop=state.gold;
                if (state.phase === 6) result.proofAtClear = state.masteryRun;
                result.phases.push({ phase: state.phase, score: state.score, turns: state.moveCounter,...(configurationId?{gold:state.gold,coreState:session.readCorePhaseState()}: {}) });
                if (state.pendingRareDraft?.choices?.length) {
                    actions.claimRareRelic(state.pendingRareDraft.choices[0]);
                    result.bossRewards++;
                    actions = render();
                }
                result.purchases += buyAvailable(session, actions,policy);
                actions = render();
                if (state.phase >= phaseCap) break;
                if(configurationId)accumulateConfigEvents();
                const previous = state.phase;
                if(routePolicy){
                    const route=session.readRoute();
                    const options=availableNodes({seed,phase:state.phase,currentId:route.activeNode.id,quarryFeasible:true});
                    const candidates=options.map(n=>{
                        if(!n.available)return {...n,spec:null};
                        const plan=session.previewRoute(n.id);
                        return {...n,available:plan?.ok===true,spec:plan?.ok?plan.spec:null,reason:plan?.ok?null:plan?.error||'invalid-preview'};
                    });
                    const context={previousScore:state.score,previousShots:state.moveCounter,shotPolicy:policy};
                    const beforeRng=session.getRngState();
                    const probeNow=probe&&probe.phase===state.phase+1;
                    if(probeNow){
                        probeBefore={snapshot:session.probeSnapshot(),policyRng:policyRandom.getState(),routeRng:routeRandom.getState(),
                            candidates:candidates.map(n=>({id:n.id,type:n.type,available:n.available,spec:n.spec})),gold:state.gold,
                            earned:state.sessionStats.totalGoldEarned,shots:result.shots};
                        // The comparison endpoint is the requested phase. Do
                        // not substitute transit when the experiment is infeasible.
                        if(!candidates.some(n=>n.available&&n.type===probe.type))break;
                    }
                    const chosen=chooseStudyRoute(candidates,probeNow?'force:'+probe.type:probe?'transit':routePolicy,context,routeRandom);
                    const planned=session.previewRoute(chosen.id);
                    expect(planned.ok).toBe(true);
                    expect(session.getRngState()).toBe(beforeRng);
                    routeDecisions.push({phase:state.phase+1,chosenId:chosen.id,chosenType:chosen.type,anomalyId:chosen.spec.anomalyId,
                        candidates:candidates.map(n=>({id:n.id,type:n.type,available:n.available,reason:n.reason,spec:n.spec,
                            utility:n.available?routeUtility(n,context):null})),beforeGold:state.gold});
                    actions=await settle(actions.nextPhase(chosen.id));
                    const actual=session.readRoute().activeNode;
                    expect(actual.id).toBe(chosen.id);
                    expect(state.targetScore).toBe(planned.spec.target);
                    expect(state.baseMoves).toBe(planned.spec.moves);
                    expect(state.phase).toBe(actual.p);
                }else actions = await settle(actions.nextPhase());
                expect(state.phase).toBe(previous + 1);
                result.transitions++;
                continue;
            }
            if (state.isChoosingRotation) {
                actions = await settle(actions.setManualGravity('down'));
                continue;
            }
            if (state.reservedPiece == null && state.activeAnomaly?.id !== 'entropic') {
                actions.exchangeReservedPiece();
                actions = render();
            }
            let choice = chooseShot(state, actions, false, policy, policyRandom);
            if ((!choice || !choice.match) && state.gadgets.includes('disruptor') && state.blocks.length >= 12) {
                const target = state.blocks.find(b => b.val < 0) || state.blocks.reduce((low, b) => b.val < low.val ? b : low);
                actions.activateDisruptor();
                actions = render();
                actions = await settle(actions.triggerDisruptorOnTarget(target.r, target.c));
                if (state.gameState !== 'playing') continue;
                choice = chooseShot(state, actions, false, policy, policyRandom);
            }
            if (!choice){if(configurationId)stopped={reason:'no-legal-shot',phase:state.phase,moves:state.movesLeft,shieldUsed:state.entropicShieldUsed,angle:state.boardAngle,blocks:state.blocks.filter(b=>!b.isDestroyed).map(({r,c,val})=>({r,c,val})),gadgets:state.gadgets};break;}
            if (!choice.match && state.gadgets.includes('dark_matter')) {
                const wild = chooseShot(state, actions, true, policy, policyRandom);
                if (wild?.match) {
                    actions.armDarkMatter();
                    actions = render();
                    choice = wild;
                }
            }
            if (choice.swap) {
                actions.exchangeReservedPiece();
                actions = render();
            }
            const beforeShot = configurationId ? JSON.stringify({phase:state.phase,angle:state.boardAngle,nextPiece:state.nextPiece,activeRelics:state.activeRelics.map(r=>[r.id,r.level||1]),hazards:state.gridHazards,anomaly:state.activeAnomaly?.id,blocks:state.blocks,rngState:session.getRngState(),choice}) : null;
            actions = await settle(actions.handleDrop(choice.lane));
            result.shots++;
            expect(Number.isFinite(state.score)).toBe(true);
            expect(state.gold).toBeGreaterThanOrEqual(0);
            if(configurationId){
                const live=state.blocks.filter(b=>!b.isDestroyed);
                if(new Set(live.map(b=>b.r+':'+b.c)).size!==live.length){
                    const duplicates=live.filter(b=>live.some(other=>other!==b&&other.r===b.r&&other.c===b.c));
                    throw new Error('Duplicate occupied cell '+JSON.stringify({seed,configurationId,profileMode,policy,shot:result.shots,duplicates,beforeShot:JSON.parse(beforeShot)}));
                }
                expect(live.every(b=>b.r>=0&&b.r<5&&b.c>=0&&b.c<5&&b.val<=10)).toBe(true);
                expect(state.movesLeft).toBeLessThanOrEqual(state.baseMoves);
            }
        }
        if(configurationId)accumulateConfigEvents();
        return { ...result, endState: state.gameState, endPhase: state.phase, finalScore: state.score,
            mastery: state.masteryRun, fragments: state.runFragmentsEarned, relics: state.activeRelics.map(r => [r.id, r.level || 1]),
            ...(configurationId?{configurationId,profileMode,gold:state.gold,coreState:session.readCorePhaseState(),goldEarned:state.sessionStats.totalGoldEarned,telemetry,totalScore:result.phases.reduce((sum,p)=>sum+p.score,0)+(state.gameState==='shop'?0:state.score),endReason:state.gameOverReason,highestBlock:state.maxBlockReached,stopped}:{}),
            ...(routePolicy?{route:session.readRoute(),routeDecisions}:{}),
            ...(probe?{probeBefore,endGoldBeforeShop:endGoldBeforeShop??state.gold}:{}),
            ...(process.env.QDROP_BASELINE_TRACE||captureTrace?{trace:session.trace}:{}) };
    } finally {
        session.dispose();
    }
}

afterEach(() => {
    adapter.active = false;
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('simulates continuous seeded expeditions including shops and phase transitions', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('localStorage', { getItem: () => null });
    vi.stubGlobal('navigator', {});
    const seeds = Number(process.env.QDROP_RUN_SEEDS || 2);
    expect(Number.isInteger(seeds) && seeds > 0 && seeds <= 1000).toBe(true);
    let transitions = 0;
    let purchases = 0;
    const traceResults=[];
    const cores = ['core_standard', 'core_caliber', 'core_cartographer', 'core_heavy', 'core_chaotic', 'core_greedy'];
    const policies = (process.env.QDROP_RUN_POLICIES || 'intermediate').split(',');
    expect(policies.every(p => ['beginner','intermediate','specialist'].includes(p))).toBe(true);
    for (const policy of policies) for (const core of cores) {
        const results = [];
        for (let i = 1; i <= seeds; i++) {
            const result = await simulateRun('expedition-' + i, core, 6, policy);
            expect(result.shots).toBeGreaterThan(0);
            expect(result.shots).toBeLessThan(1000);
            expect(result.cleared).toBeLessThanOrEqual(6);
            transitions += result.transitions;
            purchases += result.purchases;
            expect(result.mastery.coreId).toBe(core);
            expect(result.mastery.highestClearedPhase).toBe(result.cleared);
            results.push(result);
            if(process.env.QDROP_BASELINE_TRACE) traceResults.push({core,policy,seed:i,result});
        }
        const rule = MASTERY_RULES[core];
        const events = results.map(r => r.mastery.totals[rule.metric]);
        const significant = results.filter(r => r.cleared >= 3);
        const candidates = {core_standard:[15,25,30,35,40],core_caliber:[4,6,8,10,12,14],core_cartographer:[8,15,20,25,30,35],core_heavy:[6,8,9,10,12],core_chaotic:[2,3,4,5,6],core_greedy:[3,4,5,6]}[core];
        const proofValues = results.filter(r => r.proofAtClear).map(r => {
            const run = r.proofAtClear;
            if (core === 'core_standard' && gravityCount(run.gravityMask) < 3) return 0;
            if (core === 'core_greedy') return new Set(run.purchases.map(p => p.split(':')[0])).size;
            return run.totals[rule.metric];
        });
        const candidateProofs = Object.fromEntries(candidates.map(v => [v,proofValues.filter(n=>n>=v).length]));
        const greedyUpgrades = core === 'core_greedy' ? results.filter(r => r.proofAtClear && new Set(r.proofAtClear.purchases.map(p=>p.split(':')[0])).size >= 4 && r.proofAtClear.totals.validPurchases >= 5).length : undefined;
        console.info('QDROP run balance', JSON.stringify({
            core, policy, seeds, meanMastery: events.reduce((a,b)=>a+b,0)/seeds,
            meanSignificant: significant.length ? significant.reduce((sum,r)=>sum+r.mastery.totals[rule.metric],0)/significant.length : null,
            proofCount: results.filter(r=>r.mastery.tier3).length, candidateProofs, greedyUpgrades, reached: [1, 2, 3, 4, 5, 6].map(phase => results.filter(r => r.cleared >= phase).length),
            meanShots: results.reduce((sum, r) => sum + r.shots, 0) / seeds,
            meanPurchases: results.reduce((sum, r) => sum + r.purchases, 0) / seeds,
            bossRewards: results.reduce((sum, r) => sum + r.bossRewards, 0),
            ...(seeds <= 2 ? { mastery: results.map(r => ({ totals: r.mastery.totals, proof: r.mastery.tier3 })) } : {}),
        }));
    }
    if(process.env.QDROP_BASELINE_TRACE) writeFileSync(process.env.QDROP_BASELINE_TRACE,JSON.stringify(traceResults));
    expect(transitions).toBeGreaterThan(0);
    expect(purchases).toBeGreaterThan(0);
    expect(await simulateRun('expedition-1', 'core_standard')).toEqual(await simulateRun('expedition-1', 'core_standard'));
}, 600000);

const catalog={
    core_standard:['equilibrium','synthesis','resonance'],core_caliber:['mandrel','frequency','compression'],
    core_cartographer:['tracker','geometer','explorer'],core_heavy:['demolisher','recycler','titan'],
    core_chaotic:['vortex','inversion','pendulum'],core_greedy:['merchant','investor','transmuter']
};
const study=process.env.QDROP_CONFIG_STUDY;
it.skipIf(!study)('runs all selected specializations through real engine hooks',async()=>{
    vi.useFakeTimers();vi.stubGlobal('localStorage',{getItem:()=>null});vi.stubGlobal('navigator',{});
    const seeds=Number(process.env.QDROP_CONFIG_SEEDS||2),phaseCap=Number(process.env.QDROP_CONFIG_PHASE_CAP||9);
    const policy=process.env.QDROP_CONFIG_POLICY||'specialist',profile=process.env.QDROP_CONFIG_PROFILE||'starter';
    const stage=process.env.QDROP_CONFIG_STAGE||'pilot';
    const selected=process.env.QDROP_CONFIG_CORE;
    const records=[];
    for(const [core,names] of Object.entries(catalog)){
        if(selected&&selected!==core)continue;
        for(const name of names){
            const configurationId=core+':'+name;
            const results=[];
            for(let i=1;i<=seeds;i++){
                const seed='config-'+stage+'-'+i;
                const result=await simulateRun(seed,core,phaseCap,policy,configurationId,profile);
                expect(result.shots).toBeGreaterThan(0);expect(result.shots).toBeLessThan(1000);
                expect(result.mastery.highestClearedPhase).toBe(result.cleared);
                results.push({seed,...result});
            }
            records.push({core,configurationId,policy,profile,stage,results});
            console.info('QDROP configuration study',JSON.stringify({configurationId,policy,profile,stage,seeds,
                reached:Array.from({length:phaseCap},(_,i)=>results.filter(r=>r.cleared>=i+1).length),
                meanShots:results.reduce((a,r)=>a+r.shots,0)/seeds,
                meanPurchases:results.reduce((a,r)=>a+r.purchases,0)/seeds,
                proofCount:results.filter(r=>r.mastery.tier3).length,
                meanFragments:results.reduce((a,r)=>a+r.fragments,0)/seeds,
                meanGoldEarned:results.reduce((a,r)=>a+r.goldEarned,0)/seeds}));
        }
    }
    if(process.env.QDROP_CONFIG_OUTPUT)writeFileSync(process.env.QDROP_CONFIG_OUTPUT,JSON.stringify(records,null,2));
    expect(records.length).toBe(selected?3:18);
},900000);

it.skipIf(Boolean(process.env.QDROP_BASELINE_TRACE))('entropic shield recovers simultaneous move exhaustion and sealed entry or ends an unrecoverable run',async()=>{
    vi.useFakeTimers();vi.stubGlobal('localStorage',{getItem:()=>null});vi.stubGlobal('navigator',{});
    for(const [nextPiece,expected] of [[1,'playing'],[9,'gameover']]){
        const session=createSession('core_standard','shield-boundary');
        const {state,render,settle}=session;
        try{
            render().startRun({seed:'shield-boundary'});
            const blocks=[];
            for(let r=0;r<5;r++)for(let c=0;c<5;c++)if(r!==0||c!==2)blocks.push({id:'shield-'+r+'-'+c,r,c,val:4+(r+c)%2});
            Object.assign(state,{blocks,boardAngle:0,movesLeft:1,baseMoves:25,nextPiece,score:0,targetScore:1000000000,
                movesToGravityShift:5,activeRelics:[{id:'entropic_shield',rarity:'rare',level:1}],entropicShieldUsed:false,
                gridHazards:[],activeAnomaly:null,reservedPiece:null});
            const actions=await settle(render().handleDrop(2));
            expect(state.entropicShieldUsed).toBe(true);
            expect(state.gameState).toBe(expected);
            if(expected==='playing'){
                expect(state.movesLeft).toBeGreaterThan(0);
                expect([0,1,2,3,4].some(l=>!actions.isButtonBlocked(l))).toBe(true);
            }else expect(state.gameOverReason).toBe('grid');
        }finally{session.dispose();}
    }
});

// Actual engine hook adapter evidence; browser/persistence tests run separately.
it('preserves transit-only traces and exercises route modifiers through real engine hooks',async()=>{
    vi.useFakeTimers();vi.stubGlobal('localStorage',{getItem:()=>null});vi.stubGlobal('navigator',{});
    let transitions=0,modified=0;
    for(const [core,names] of Object.entries(catalog))for(const name of names){
        const config=core+':'+name,seed='atlas-baseline-1';
        const classic=await simulateRun(seed,core,6,'specialist',config,'starter',null,true);
        const transit=await simulateRun(seed,core,6,'specialist',config,'starter','transit',true);
        expect(transit.trace).toEqual(classic.trace);
        expect(transit.cleared).toBe(classic.cleared);
        const risk=await simulateRun('atlas-risk-1',core,6,'specialist',config,'advanced','risk');
        expect(risk.shots).toBeGreaterThan(0);
        expect(risk.endState==='gameover'||risk.cleared>=6).toBe(true);
        expect(risk.route.history.length).toBe(risk.cleared);
        transitions+=risk.transitions;
        modified+=risk.route.history.filter(n=>!['transit','boss'].includes(n.type)).length;
    }
    expect(transitions).toBeGreaterThan(0);expect(modified).toBeGreaterThan(0);
},600000);

const atlasStudy=process.env.QDROP_ATLAS_STUDY;
it.skipIf(!atlasStudy)('runs paired Atlas route-policy study with real engine hooks',async()=>{
    vi.useFakeTimers();vi.stubGlobal('localStorage',{getItem:()=>null});vi.stubGlobal('navigator',{});
    const seeds=Number(process.env.QDROP_ATLAS_SEEDS||10),phaseCap=Number(process.env.QDROP_ATLAS_PHASE_CAP||9);
    const stage=process.env.QDROP_ATLAS_STAGE||'smoke';
    const selected=process.env.QDROP_ATLAS_CORE;
    const shotPolicies=(process.env.QDROP_ATLAS_SHOT_POLICIES||'beginner,intermediate,specialist').split(',');
    const profiles=(process.env.QDROP_ATLAS_PROFILES||'starter,advanced').split(',');
    const routePolicies=(process.env.QDROP_ATLAS_ROUTE_POLICIES||STUDY_ROUTE_POLICIES.join(',')).split(',');
    expect(Number.isInteger(seeds)&&seeds>=1&&seeds<=1000).toBe(true);
    expect(['smoke','tune','holdout','stress','probe'].includes(stage)).toBe(true);
    const records=[],incomplete=[];
    const experiment=process.env.QDROP_ATLAS_EXPERIMENT||'v1';
    for(const [core,names] of Object.entries(catalog)){
        if(selected&&selected!==core)continue;
        for(const name of names)for(const policy of shotPolicies)for(const profile of profiles)for(const routePolicy of routePolicies){
            const configurationId=core+':'+name,results=[];
            for(let i=1;i<=seeds;i++){
                const seed='atlas-'+stage+'-'+i;
                const result=await simulateRun(seed,core,phaseCap,policy,configurationId,profile,routePolicy);
                expect(result.shots).toBeGreaterThan(0);
                expect(result.shots).toBeLessThan(1000);
                expect(result.mastery.highestClearedPhase).toBe(result.cleared);
                expect(result.route.history.length).toBe(result.cleared);
                expect(result.routeDecisions.length).toBe(result.transitions);
                if(result.endState!=='gameover'&&result.cleared<phaseCap)incomplete.push({configurationId,policy,profile,routePolicy,seed,stopped:result.stopped});
                results.push({seed,cleared:result.cleared,endState:result.endState,endPhase:result.endPhase,endReason:result.endReason,shots:result.shots,
                    totalScore:result.totalScore,goldEarned:result.goldEarned,fragments:result.fragments,purchases:result.purchases,
                    proofAtClear:Boolean(result.proofAtClear?.tier3),phases:result.phases,decisions:result.routeDecisions,stopped:result.stopped});
            }
            records.push({core,configurationId,policy,profile,routePolicy,stage,phaseCap,experiment,economyMetric:'gross-income-v2',results});
            console.info('QDROP Atlas study',JSON.stringify({configurationId,policy,profile,routePolicy,stage,seeds,
                reached:[1,3,6,9,12].map(p=>results.filter(r=>r.cleared>=p).length),
                meanGold:results.reduce((a,r)=>a+r.goldEarned,0)/seeds,
                incomplete:results.filter(r=>r.endState!=='gameover'&&r.cleared<phaseCap).length}));
        }
    }
    if(process.env.QDROP_ATLAS_OUTPUT)writeFileSync(process.env.QDROP_ATLAS_OUTPUT,JSON.stringify(records));
    expect(records.length).toBe((selected?3:18)*shotPolicies.length*profiles.length*routePolicies.length);
    expect(incomplete,JSON.stringify(incomplete.slice(0,10))).toEqual([]);
},1800000);

const probeStudy=process.env.QDROP_ATLAS_PROBE;
it.skipIf(!probeStudy)('compares alternate routes from exactly replayed post-shop states',async()=>{
    vi.useFakeTimers();vi.stubGlobal('localStorage',{getItem:()=>null});vi.stubGlobal('navigator',{});
    const selected=process.env.QDROP_ATLAS_CORE;
    const seeds=Number(process.env.QDROP_ATLAS_PROBE_SEEDS||12);
    const policy=process.env.QDROP_ATLAS_PROBE_POLICY||'specialist';
    const experiment=process.env.QDROP_ATLAS_EXPERIMENT||'v1';
    const rows=[],coverage={unreached:0,unavailable:0,paired:0};
    for(const [core,names] of Object.entries(catalog)){
        if(selected&&selected!==core)continue;
        for(const name of names)for(const profile of ['starter','advanced'])for(const phase of [2,4,5,7]){
            for(let i=1;i<=seeds;i++){
                const seed='atlas-probe-'+i,configurationId=core+':'+name;
                const base=await simulateRun(seed,core,phase,policy,configurationId,profile,'transit',false,{phase,type:'transit'});
                if(!base.probeBefore){coverage.unreached++;continue;}
                const candidates=base.probeBefore.candidates.filter(n=>n.type!=='transit');
                const outcome=r=>({cleared:r.cleared>=phase,earned:r.goldEarned-r.probeBefore.earned,
                    walletDelta:r.endGoldBeforeShop-r.probeBefore.gold,
                    shots:r.shots-r.probeBefore.shots,score:r.phases.find(p=>p.phase===phase)?.score??r.finalScore,
                    endState:r.endState});
                expect(base.endState==='gameover'||base.cleared>=phase).toBe(true);
                for(const node of candidates){
                    if(!node.available){coverage.unavailable++;continue;}
                    const trial=await simulateRun(seed,core,phase,policy,configurationId,profile,'transit',false,{phase,type:node.type});
                    expect(trial.probeBefore,'paired prefix not reached').toEqual(base.probeBefore);
                    expect(trial.routeDecisions.at(-1)?.chosenId).toBe(node.id);
                    expect(trial.endState==='gameover'||trial.cleared>=phase).toBe(true);
                    // No purchases or sales occur between this boundary and the next shop opening.
                    // Independently verify the gross-income counter against actual wallet changes.
                    expect(outcome(base).earned).toBe(outcome(base).walletDelta);
                    expect(outcome(trial).earned).toBe(outcome(trial).walletDelta);
                    coverage.paired++;
                    rows.push({seed,configurationId,profile,policy,phase,type:node.type,base:outcome(base),trial:outcome(trial),
                        beforeGold:base.probeBefore.gold,spec:node.spec,
                        condition:describeBoardCondition(base.probeBefore.snapshot.blocks,base.probeBefore.snapshot.boardAngle),
                        previousMoves:base.probeBefore.snapshot.movesLeft,previousBaseMoves:base.probeBefore.snapshot.baseMoves});
                }
            }
        }
    }
    expect(rows.length).toBeGreaterThan(0);
    if(process.env.QDROP_ATLAS_PROBE_OUTPUT)writeFileSync(process.env.QDROP_ATLAS_PROBE_OUTPUT,JSON.stringify({rows,coverage,experiment,economyMetric:'gross-income-v2'}));
    console.info('QDROP matched shop probes',JSON.stringify({selected,policy,seeds,coverage}));
},1800000);

it('replays an identical pre-route shop and actually intervenes on one feasible alternative',async()=>{
    vi.useFakeTimers();vi.stubGlobal('localStorage',{getItem:()=>null});vi.stubGlobal('navigator',{});
    let paired=0;
    for(let i=1;i<=5&&!paired;i++){
        const seed='atlas-probe-'+i,core='core_standard',config=core+':equilibrium',phase=2;
        const base=await simulateRun(seed,core,phase,'specialist',config,'starter','transit',false,{phase,type:'transit'});
        if(!base.probeBefore)continue;
        const alternative=base.probeBefore.candidates.find(n=>n.available&&n.type!=='transit');
        if(!alternative)continue;
        const trial=await simulateRun(seed,core,phase,'specialist',config,'starter','transit',false,{phase,type:alternative.type});
        expect(trial.probeBefore).toEqual(base.probeBefore);
        expect(trial.routeDecisions.at(-1)?.chosenId).toBe(alternative.id);
        expect(trial.endState==='gameover'||trial.cleared>=phase).toBe(true);
        paired++;
    }
    expect(paired).toBe(1);
},60000);
