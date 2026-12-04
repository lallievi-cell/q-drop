import process from 'node:process';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import * as context from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import { createSeededRng } from '../prng';
import { normalizeRunCounters } from '../../utils/storage';
import { calculateMaxRelicSlots } from '../../utils/constants';
import { chooseShot } from './helpers/balancePolicy';
import { createMasteryRun, recordMasteryEvent, MASTERY_RULES, gravityCount } from '../mastery';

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

function createSession(core, seed) {
    // Capture real provider defaults once, so the harness follows new state fields.
    let defaults;
    function Capture() {
        defaults = context.useGame();
        return null;
    }
    renderToStaticMarkup(createElement(context.GameProvider, { sfx: sound }, createElement(Capture)));
    const state = { ...defaults, selectedCore: core, menuCore:core,unlockedCores:[...new Set([...defaults.unlockedCores,core])], runLoadout:null };
    const rng = createSeededRng(seed);
    let counters = normalizeRunCounters();
    let corePhaseState = defaults.readCorePhaseState();
    const setters = {};
    for (const key of Object.keys(defaults)) {
        const name = 'set' + key[0].toUpperCase() + key.slice(1);
        if (typeof defaults[name] === 'function') {
            setters[name] = update => { state[key] = typeof update === 'function' ? update(state[key]) : update; };
        }
    }
    const spy = vi.spyOn(context, 'useGame').mockImplementation(() => ({
        ...state, ...setters, sfx: sound, emitBoardEvent: silent, clearBoardEvents: silent,
        clearSavedRunState: silent,
        beginMasteryRun: (id) => { state.masteryRun = createMasteryRun(id, 'sim-' + seed, true); },
        recordMastery: event => { state.masteryRun = recordMasteryEvent(state.masteryRun, event); },
        readScore: () => state.score,
        readGold:()=>state.gold,
        readCorePhaseState:()=>corePhaseState,
        writeCorePhaseState:update=>{corePhaseState=typeof update==='function'?update(corePhaseState):update;},
        nextRand: rng,
        copyRunRng: () => createSeededRng(rng.getState()),
        initRunRng: value => { state.runSeed = value; rng.setState(createSeededRng(value).getState()); },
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
        return actions;
    }
    return {
        state, render,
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

function buyAvailable(session, actions) {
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
        actions.buyRelic(offers[0]);
        purchases++;
        actions = render();
    }
    return purchases;
}

async function simulateRun(seed, core, phaseCap = 6, policy = 'intermediate') {
    const policyRandom = createSeededRng('policy-' + seed);
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const session = createSession(core, seed);
    const { state, render, settle } = session;
    const result = { cleared: 0, purchases: 0, bossRewards: 0, transitions: 0, shots: 0, phases: [] };
    try {
        render().startRun({ seed });
        let actions = render();
        // Hard cap is a test safety guard, not a game rule.
        for (let step = 0; step < 1000; step++) {
            if (state.gameState === 'gameover') break;
            if (state.gameState === 'shop') {
                result.cleared = state.phase;
                if (state.phase === 6) result.proofAtClear = state.masteryRun;
                result.phases.push({ phase: state.phase, score: state.score, turns: state.moveCounter });
                if (state.pendingRareDraft?.choices?.length) {
                    actions.claimRareRelic(state.pendingRareDraft.choices[0]);
                    result.bossRewards++;
                    actions = render();
                }
                result.purchases += buyAvailable(session, actions);
                actions = render();
                if (state.phase >= phaseCap) break;
                const previous = state.phase;
                actions = await settle(actions.nextPhase());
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
            if (!choice) break;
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
            actions = await settle(actions.handleDrop(choice.lane));
            result.shots++;
            expect(Number.isFinite(state.score)).toBe(true);
            expect(state.gold).toBeGreaterThanOrEqual(0);
        }
        return { ...result, endState: state.gameState, endPhase: state.phase, finalScore: state.score,
            mastery: state.masteryRun, fragments: state.runFragmentsEarned, relics: state.activeRelics.map(r => [r.id, r.level || 1]) };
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
    expect(transitions).toBeGreaterThan(0);
    expect(purchases).toBeGreaterThan(0);
    expect(await simulateRun('expedition-1', 'core_standard')).toEqual(await simulateRun('expedition-1', 'core_standard'));
}, 600000);
