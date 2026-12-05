import { beforeEach, describe, expect, it } from 'vitest';
import { legacyRunLoadout } from '../coreConfigurations';
import { createMasteryRun, recordMasteryEvent } from '../mastery';
import { createExpeditionRoute } from '../routeProgress';
import { emptyPhaseJournal } from '../expeditionSave';
import {
    ACTIVE_RUN_VERSION,
    normalizeRunCounters,
    DEFAULT_META,
    DEFAULT_STATS,
    loadMetaSave,
    saveMetaSave,
    loadActiveRun,
    saveActiveRun,
    clearActiveRun,
    readActiveRunStatus,
    exportActiveRunRaw,
    exportProfileBackup,
    parseProfileBackup,
} from '../../utils/storage';

function createMemoryStorage() {
    const store = new Map();
    return {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
        clear: () => store.clear(),
    };
}

describe('storage persistence and backups', () => {
    beforeEach(() => {
        globalThis.localStorage = createMemoryStorage();
    });

    it('loads defaults when empty and persists meta progress', () => {
        expect(loadMetaSave()).toEqual(DEFAULT_META);
        saveMetaSave({ ...DEFAULT_META, quantumFragments: 250, unlockedRelics: ['recycler'] });
        expect(loadMetaSave().quantumFragments).toBe(250);
        expect(loadMetaSave().unlockedRelics).toEqual(['recycler']);
    });

    it('saves, loads, and clears active runs while ignoring non-active states', () => {
        saveActiveRun({ gameState: 'playing', phase: 4, score: 3500 });
        const loaded = loadActiveRun();
        expect(loaded.phase).toBe(4);
        expect(loaded.score).toBe(3500);

        saveActiveRun({ gameState: 'gameover', phase: 4, score: 3500 });
        expect(loadActiveRun()).toBeNull();

        saveActiveRun({ gameState: 'shop', phase: 5, score: 11000 });
        expect(loadActiveRun().gameState).toBe('shop');
        clearActiveRun();
        expect(loadActiveRun()).toBeNull();
    });

    it('preserves gameplay counters across active-run saves', () => {
        const runCounters = {
            eclipseCounter: 6, metronomoShieldActive: false,
            superconduttoreCapTurns: 2, phaseTunerCounter: 1,
        };
        saveActiveRun({ gameState: 'playing', phase: 6, rngState: 42, runCounters });
        expect(loadActiveRun()).toMatchObject({ version: ACTIVE_RUN_VERSION, rngState: 42, runCounters });
    });

    it('migrates legacy runs and normalizes malformed counters without discarding the board', () => {
        const blocks = [{ id: 'a', r: 4, c: 0, val: 2 }];
        localStorage.setItem('qdrop_active_run', JSON.stringify({ gameState: 'playing', blocks }));
        expect(loadActiveRun()).toMatchObject({ blocks, version: ACTIVE_RUN_VERSION, runCounters: normalizeRunCounters() });
        expect(normalizeRunCounters({ eclipseCounter: -1, phaseTunerCounter: 1.5, metronomoShieldActive: false, superconduttoreCapTurns: 2 }))
            .toEqual({ eclipseCounter: 0, phaseTunerCounter: 0, metronomoShieldActive: false, superconduttoreCapTurns: 2 });
        localStorage.setItem('qdrop_active_run', JSON.stringify({ gameState: 'playing', version: ACTIVE_RUN_VERSION + 1 }));
        expect(loadActiveRun()).toBeNull();
    });

    it('recovers terminal mastery checkpoint before clearing it after wallet write', () => {
        let run = createMasteryRun('core_caliber', 'crash-test', true);
        run = recordMasteryEvent(run, { type: 'fusion', groups: 4, precision: 3 });
        run = recordMasteryEvent(run, { type: 'finish', score: 500 });
        saveActiveRun({ gameState: 'gameover', masteryRun: run });
        expect(loadActiveRun()).toBeNull();
        const meta = loadMetaSave();
        expect(meta.coreMastery.cores.core_caliber.lifetime.precisionFusions).toBe(3);
        saveMetaSave(meta);
        expect(localStorage.getItem('qdrop_active_run')).toBeNull();
        expect(loadMetaSave().coreMastery.cores.core_caliber.lifetime.precisionFusions).toBe(3);
    });

    it('recovers active progress from a committed checkpoint without double credit', () => {
        const run = recordMasteryEvent(createMasteryRun('core_cartographer','active-recovery',true), {type:'beacon'});
        saveActiveRun({gameState:'playing',phase:1,masteryRun:run,rngState:123});
        const recovered = loadMetaSave();
        expect(recovered.coreMastery.cores.core_cartographer.lifetime.beaconCaptures).toBe(1);
        saveMetaSave(recovered);
        expect(loadMetaSave().coreMastery.cores.core_cartographer.lifetime.beaconCaptures).toBe(1);
        expect(loadActiveRun().rngState).toBe(123);
        expect(parseProfileBackup(exportProfileBackup()).meta.coreMastery).toEqual(recovered.coreMastery);
    });

    it('migrates a v1 run and preserves its board and legacy profile balance', () => {
        const board = [{id:'old',r:4,c:3,val:2}];
        localStorage.setItem('qdrop_active_run', JSON.stringify({version:1,gameState:'playing',blocks:board,rngState:777}));
        localStorage.setItem('qdrop_meta_save', JSON.stringify({quantumFragments:297,unlockedRelics:['recycler']}));
        expect(loadActiveRun()).toMatchObject({version:ACTIVE_RUN_VERSION,blocks:board,rngState:777,masteryRun:null});
        expect(loadMetaSave()).toMatchObject({quantumFragments:297,unlockedRelics:['recycler']});
    });

    it('migrates v2 to original loadout and recovers old terminal receipts',()=>{
        localStorage.setItem('qdrop_active_run',JSON.stringify({version:2,gameState:'playing',selectedCore:'core_caliber',rngState:77}));
        expect(loadActiveRun()).toMatchObject({runLoadout:legacyRunLoadout('core_caliber'),rngState:77});
        const run=recordMasteryEvent(createMasteryRun('core_caliber','old-finish',true),{type:'finish'});
        localStorage.setItem('qdrop_active_run',JSON.stringify({version:2,gameState:'gameover',masteryRun:run}));
        expect(loadMetaSave().coreMastery.cores.core_caliber.runsCompleted).toBe(1);
    });
    it('preserves alternative loadout and phase counters; rejects unknown rules without erasing raw data',()=>{
        const runLoadout={coreId:'core_caliber',configurationId:'core_caliber:compression',rulesVersion:1,mode:'random'};
        expect(saveActiveRun({gameState:'playing',runLoadout,corePhaseState:{beaconRefunds:1,intervalIndex:3},rngState:77})).toBe(true);
        expect(loadActiveRun()).toMatchObject({runLoadout,corePhaseState:{beaconRefunds:1,intervalIndex:3},rngState:77});
        const raw=JSON.stringify({version:3,gameState:'playing',runLoadout:{...runLoadout,rulesVersion:99}});
        localStorage.setItem('qdrop_active_run',raw);
        expect(loadActiveRun()).toBeNull();expect(localStorage.getItem('qdrop_active_run')).toBe(raw);
    });
    it('recovers configuration records without double credit and exports them',()=>{
        const runLoadout={coreId:'core_standard',configurationId:'core_standard:synthesis',rulesVersion:1,mode:'random'};
        let run=createMasteryRun('core_standard','config-test',true);
        run=recordMasteryEvent(run,{type:'phase',phase:4,score:4000});
        saveActiveRun({gameState:'playing',runLoadout,masteryRun:run});
        let meta=loadMetaSave();
        expect(meta.configurationProgress.records[runLoadout.configurationId]).toEqual({runsStarted:1,runsCompleted:0,bestPhase:4,bestScore:4000});
        saveMetaSave(meta);expect(loadMetaSave().configurationProgress).toEqual(meta.configurationProgress);
        run=recordMasteryEvent(run,{type:'finish',score:4200});
        saveActiveRun({gameState:'gameover',runLoadout,masteryRun:run});
        meta=loadMetaSave();expect(meta.configurationProgress.records[runLoadout.configurationId]).toEqual({runsStarted:1,runsCompleted:1,bestPhase:4,bestScore:4200});
        saveMetaSave(meta);expect(localStorage.getItem('qdrop_active_run')).toBeNull();
        expect(parseProfileBackup(exportProfileBackup()).meta.configurationProgress).toEqual(meta.configurationProgress);
    });
    it('migrates V3 alternatives to a Classic V4 envelope without changing loadout or RNG',()=>{
        const runLoadout={coreId:'core_standard',configurationId:'core_standard:synthesis',rulesVersion:1,mode:'random'};
        const run=createMasteryRun('core_standard','v3-classic',true);
        const snapshot={version:3,gameState:'shop',phase:4,runLoadout,masteryRun:run,rngState:321,
            blocks:[{id:'one',r:4,c:0,val:2}],quarryRoute:true};
        localStorage.setItem('qdrop_active_run',JSON.stringify(snapshot));
        const loaded=loadActiveRun();
        expect(loaded).toMatchObject({version:4,runRoute:{version:0,mode:'classic'},phaseJournal:null,runLoadout,rngState:321,quarryRoute:true});
        expect(saveActiveRun(loaded)).toBe(true);
        expect(JSON.parse(localStorage.getItem('qdrop_active_run')).version).toBe(4);
        expect(loadMetaSave().configurationProgress.records[runLoadout.configurationId].runsStarted).toBe(1);
    });
    it('preserves V3 terminal configuration receipt reconciliation after the version bump',()=>{
        const runLoadout={coreId:'core_standard',configurationId:'core_standard:synthesis',rulesVersion:1,mode:'random'};
        const run=recordMasteryEvent(createMasteryRun('core_standard','v3-terminal',true),{type:'finish',score:4200});
        localStorage.setItem('qdrop_active_run',JSON.stringify({version:3,gameState:'gameover',runLoadout,masteryRun:run}));
        const meta=loadMetaSave();
        expect(meta.configurationProgress.records[runLoadout.configurationId].runsCompleted).toBe(1);
        expect(saveMetaSave(meta)).toBe(true);
        expect(localStorage.getItem('qdrop_active_run')).toBeNull();
    });
    it('protects an actual Expedition checkpoint and its profile from the Classic provider',()=>{
        const raw=JSON.stringify({version:4,gameState:'playing',phase:1,score:400,targetScore:1000,baseMoves:25,movesLeft:22,gold:0,
            blocks:[],boardAngle:0,rngState:123,runSeed:'QD-TEST',activeRelics:[],shopOffer:[],
            runLoadout:{coreId:'core_standard',configurationId:'core_standard:equilibrium',rulesVersion:1,mode:'random'},
            masteryRun:createMasteryRun('core_standard','run-1',true),
            runRoute:createExpeditionRoute('QD-TEST','run-1'),phaseJournal:emptyPhaseJournal()});
        localStorage.setItem('qdrop_active_run',raw);
        localStorage.setItem('qdrop_meta_save',JSON.stringify({quantumFragments:100}));
        expect(readActiveRunStatus().status).toBe('expedition');
        expect(loadActiveRun()).toBeNull();
        expect(saveActiveRun({gameState:'playing',phase:1})).toBe(false);
        expect(saveMetaSave({...DEFAULT_META,quantumFragments:0})).toBe(false);
        expect(clearActiveRun()).toBe(false);
        expect(exportActiveRunRaw()).toBe(raw);
        expect(loadMetaSave().quantumFragments).toBe(100);
    });
    it('does not silently overwrite or delete unsupported or corrupt saves',()=>{
        for(const [raw,status] of [['{"version":99,"gameState":"playing"}','unsupported'],['{broken','invalid']]){
            localStorage.setItem('qdrop_active_run',raw);
            expect(readActiveRunStatus().status).toBe(status);
            expect(loadActiveRun()).toBeNull();
            expect(saveActiveRun({gameState:'playing',phase:1})).toBe(false);
            expect(clearActiveRun()).toBe(false);
            expect(exportActiveRunRaw()).toBe(raw);
            expect(clearActiveRun({explicitDiscard:true})).toBe(true);
        }
    });
    it('exports and parses valid profile backup JSON and rejects invalid payloads', () => {
        saveMetaSave({ ...DEFAULT_META, quantumFragments: 777 });
        const raw = exportProfileBackup();
        const parsed = parseProfileBackup(raw);
        expect(parsed.meta.quantumFragments).toBe(777);
        expect(parsed.stats).toEqual(DEFAULT_STATS);

        expect(() => parseProfileBackup('{"invalid":true}')).toThrow();
    });
});
