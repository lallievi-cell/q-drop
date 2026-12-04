import process from 'node:process';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import * as context from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import { buildGrid, getDropVector, traceDrop, absorbingHoles } from '../grid';
import { findFusions } from '../fusions';
import { createSeededRng } from '../prng';
import { INITIAL_NAVIGATION, precisionLimit } from '../navigation';
import { calculateNextTargetScore, getInitialPhaseGadgets } from '../scoring';
import { getRotationInterval } from '../anomalies';
import { normalizeRunCounters } from '../../utils/storage';
import { ANOMALIES_DB, GRID_SIZE } from '../../utils/constants';

const readProvider = context.useGame;
const silent = () => {};
const sound = new Proxy({}, { get: () => silent });

// The policy sees the current launch and reserve only. It prefers an immediate match,
// then same-value neighbours, an active beacon and deeper lanes. It never reads future draws.
function chooseShot(state, actions, joker = false) {
    const { blocks, boardAngle, activeRelics, gridHazards, selectedCore, navigation, moveCounter } = state;
    const grid = buildGrid(blocks);
    const dir = getDropVector(boardAngle, 0).dir;
    let best;
    for (const swap of joker ? [false] : [false, true]) {
        const val = joker ? 0 : swap ? state.reservedPiece : state.nextPiece;
        if (val == null) continue;
        const holes = absorbingHoles(gridHazards, activeRelics, val);
        for (let lane = 0; lane < GRID_SIZE; lane++) {
            if (actions.isButtonBlocked(lane)) continue;
            const hit = traceDrop(grid, getDropVector(boardAngle, lane), holes);
            if (!hit) continue;
            const trial = { id: 'probe', r: hit.r, c: hit.c, val };
            const beacon = !actions.lanePlan.claimed && lane === actions.lanePlan.beacon && !hit.absorbed;
            const precision = swap && moveCounter - navigation.lastPrecision >= 3
                ? { id: trial.id, limit: precisionLimit(selectedCore, activeRelics) } : null;
            const groups = hit.absorbed ? [] : findFusions([...blocks.map(b => ({ ...b })), trial], dir, activeRelics, gridHazards, precision);
            const match = groups.find(fusion => fusion.group.includes(trial));
            const neighbors = blocks.filter(b => !b.isDestroyed && b.val === val && Math.abs(b.r - hit.r) + Math.abs(b.c - hit.c) === 1);
            const value = (match ? 20 + match.val * 3 + match.group.length : 0) + neighbors.length * 3
                + hit.cellsTraveled * .6 + (beacon ? 3 : 0) - (hit.absorbed ? 5 : 0)
                - Math.abs(2 - lane) * .08 - (swap ? .05 : 0);
            if (!best || value > best.value) best = { swap, lane, value, match: Boolean(match) };
        }
    }
    return best;
}

async function replay(seed, phase, core, boss) {
    const runSeed = 'playtest-' + seed;
    const rng = createSeededRng(runSeed);
    const relics = phase > 1 ? [{ id: 'multiplier', level: phase >= 6 ? 2 : 1 }] : [];
    const moves = phase === 1 ? 25 : 20 + phase * 2;
    const anomaly = ANOMALIES_DB.find(a => a.id === boss);
    const blocks = [];
    if (phase > 1) {
        for (let c = 0; c < GRID_SIZE; c++) {
            blocks.push({ r: 4, c, id: 'base-' + c, val: 2 + (c + seed) % 4 });
        }
        blocks.push({ r: 3, c: seed % GRID_SIZE, val: -1, id: 'wall' });
    }
    const state = {
        gameState: 'playing', phase, score: 0, targetScore: calculateNextTargetScore(phase, 0),
        movesLeft: moves, baseMoves: moves, boardAngle: 0, movesToGravityShift: getRotationInterval(relics, anomaly, core),
        moveCounter: 0, nextPiece: 1, reservedPiece: core === 'core_caliber' ? 2 : null,
        selectedCore: core, navigation: INITIAL_NAVIGATION, activeRelics: relics, activeAnomaly: anomaly,
        blocks, gridHazards: [], activeGadget: null, hasExchangedThisTurn: false, isNextPiecePromoted: false,
        gadgets: getInitialPhaseGadgets(relics, core), gold: 0, runSeed, nextRotationDelta: null, launchStreak: 0,
        isAnimating: false, totalWallsDestroyed: 0, maxBlockReached: 1, phaseScoreMultiplier: 1,
    };
    // SSR renders a fresh provider for each action. Preserve all run counters outside it.
    let runCounters = normalizeRunCounters();
    const captureControls = vi.fn();
    const spy = vi.spyOn(context, 'useGame').mockImplementation(() => {
        const value = {
            ...readProvider(), ...state, sfx: sound, nextRand: rng,
            readScore: () => state.score, emitBoardEvent: silent, updatePersistentStats: silent,
            readRunCounter: key => runCounters[key],
            writeRunCounter: (key, update) => { runCounters[key] = typeof update === 'function' ? update(runCounters[key]) : update; },
            resetRunCounters: () => { runCounters = normalizeRunCounters(); },
        };
        for (const key of Object.keys(state)) {
            const setter = 'set' + key.charAt(0).toUpperCase() + key.slice(1);
            if (setter in value) {
                value[setter] = update => { state[key] = typeof update === 'function' ? update(state[key]) : update; };
            }
        }
        return value;
    });
    function Controls() {
        captureControls(useGameEngine());
        return null;
    }
    function render() {
        renderToStaticMarkup(createElement(context.GameProvider, { sfx: sound }, createElement(Controls)));
        return captureControls.mock.lastCall[0];
    }
    try {
        for (let shot = 0; shot < moves && state.gameState === 'playing'; shot++) {
            let actions = render();
            if (state.reservedPiece == null && state.activeAnomaly?.id !== 'entropic') {
                actions.exchangeReservedPiece();
                actions = render();
            }
            let choice = chooseShot(state, actions);
            if (!choice) break;
            if (!choice.match && state.gadgets.includes('disruptor') && state.blocks.length >= 12) {
                const target = state.blocks.find(b => b.val < 0) || state.blocks.reduce((low, b) => b.val < low.val ? b : low);
                actions.activateDisruptor();
                actions = render();
                const laser = actions.triggerDisruptorOnTarget(target.r, target.c);
                await vi.runAllTimersAsync();
                await laser;
                if (state.gameState !== 'playing') break;
                actions = render();
                choice = chooseShot(state, actions);
                if (!choice) break;
            }
            if (!choice.match && state.gadgets.includes('dark_matter')) {
                const wild = chooseShot(state, actions, true);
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
            const play = actions.handleDrop(choice.lane);
            await vi.runAllTimersAsync();
            await play;
        }
        return { win: state.gameState === 'shop', score: state.score, turns: state.moveCounter };
    } finally {
        spy.mockRestore();
    }
}

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('replays seeded opening and boss phases through the board actions', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('localStorage', { getItem: () => null });
    const seeds = Number(process.env.QDROP_BALANCE_SEEDS || 2);
    const cases = [
        [1, 'core_standard'], [1, 'core_caliber'], [1, 'core_cartographer'],
        [3, 'core_standard'], [3, 'core_standard', 'gatekeeper'], [3, 'core_standard', 'kinetic'],
        [3, 'core_caliber', 'gatekeeper'], [6, 'core_standard'], [6, 'core_standard', 'parallax'],
        [6, 'core_cartographer', 'parallax'],
    ];
    for (const [phase, core, boss] of cases) {
        let wins = 0;
        let turns = 0;
        let score = 0;
        for (let seed = 1; seed <= seeds; seed++) {
            const result = await replay(seed, phase, core, boss);
            expect(result.turns).toBeGreaterThan(0);
            expect(Number.isFinite(result.score)).toBe(true);
            wins += Number(result.win);
            turns += result.turns;
            score += result.score;
        }
        if (phase === 1) expect(wins).toBeGreaterThan(0);
        if (seeds > 2) {
            console.info('QDROP replay', phase, core, boss || 'ordinary', wins + '/' + seeds, 'mean shots', (turns / seeds).toFixed(1), 'mean score', (score / seeds).toFixed(1));
        }
    }
}, 240000);


it('replays the same phase outcome for identical starting conditions and seed', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('localStorage', { getItem: () => null });
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const first = await replay(7, 3, 'core_caliber', 'gatekeeper');
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    expect(await replay(7, 3, 'core_caliber', 'gatekeeper')).toEqual(first);
}, 30000);
