import { beforeEach, describe, expect, it } from 'vitest';
import { createMasteryRun, recordMasteryEvent } from '../mastery';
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
        expect(loadActiveRun()).toMatchObject({version:2,blocks:board,rngState:777,masteryRun:null});
        expect(loadMetaSave()).toMatchObject({quantumFragments:297,unlockedRelics:['recycler']});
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
