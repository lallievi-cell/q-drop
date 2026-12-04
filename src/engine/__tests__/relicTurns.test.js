import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as context from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';

const readGame = context.useGame;
const silent = () => {};
const sfx = { init: silent, playClick: silent, playDrop: silent, playRotate: silent, playMerge: silent, playPowerup: silent, playCrash: silent, playNebula: silent, playWin: silent };

// Drive the same launch action as the board, capturing the two counters affected by these relics.
async function playTurn(rows, column, activeRelics, overrides = {}) {
    const blocks = rows.map(([r, c, val, isFrozen = false]) => ({ id: r + '-' + c, r, c, val, isFrozen }));
    let score = 0;
    let movesLeft = overrides.movesLeft ?? 12;
    const Controls = vi.fn(() => null);
    vi.spyOn(context, 'useGame').mockImplementation(() => ({
        ...readGame(), gameState: 'playing', targetScore: 999999, nextPiece: 2, nextRotationDelta: 90,
        movesToGravityShift: 1, blocks, activeRelics, movesLeft, ...overrides,
        setScore: update => { score = update(score); },
        readScore: () => score,
        setMovesLeft: update => { movesLeft = update(movesLeft); },
    }));
    function Board() {
        const actions = useGameEngine();
        return createElement(Controls, { onDrop: actions.handleDrop });
    }
    renderToStaticMarkup(createElement(context.GameProvider, { sfx }, createElement(Board)));
    const turn = Controls.mock.calls[0][0].onDrop(column);
    await vi.runAllTimersAsync();
    await turn;
    return { score, movesLeft, blocks };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it('settles a last-move quarry victory once and pays nothing on defeat', async () => {
    for (const [quarryRoute, targetScore, reward] of [[false, 1, 45], [true, 1, 75], [true, 4000, 0]]) {
        const setLastEarnedGold = vi.fn();
        const setGameState = vi.fn();
        await playTurn([[4, 0, 2], [4, 1, 2]], 2, [], {
            phase: 4, quarryRoute, movesLeft: 1, movesToGravityShift: 4, targetScore, setLastEarnedGold, setGameState,
        });
        expect(setLastEarnedGold.mock.calls).toEqual(reward ? [[reward]] : []);
        expect(setGameState.mock.calls).toEqual([[reward ? 'shop' : 'gameover']]);
    }
});

it('awards Slingshot only when gravity completes the match on the same board', async () => {
    const rows = [[2, 2, 2], [3, 2, 2], [4, 2, -1], [4, 3, 3]];
    const direct = await playTurn(rows, 2, []);
    const rotated = await playTurn(rows, 4, []);
    expect(direct.score).toBeGreaterThan(0);
    expect(rotated.score).toBeGreaterThan(0);
    for (const [level, multiplier] of [[1, 3], [2, 5]]) {
        const relics = [{ id: 'slingshot', level }];
        expect((await playTurn(rows, 2, relics)).score).toBe(direct.score);
        expect((await playTurn(rows, 4, relics)).score).toBe(rotated.score * multiplier);
    }
});

it('refunds a rotation Mega-Merge on the last move and at the move cap', async () => {
    const rows = [[1, 0, 2], [2, 0, 3], [2, 1, 2], [3, 0, 4], [3, 1, 5], [3, 2, 2], [4, 0, 6], [4, 1, 7], [4, 2, 8]];
    const slingshot = { id: 'slingshot', level: 3 };
    for (const movesLeft of [1, 25]) {
        const result = await playTurn(rows, 4, [slingshot], { movesLeft, baseMoves: 25 });
        expect(result.movesLeft).toBe(movesLeft);
    }
    const free = await playTurn(rows, 4, [slingshot, { id: 'temporal_echo' }], { moveCounter: 3, movesLeft: 25, baseMoves: 25 });
    expect(free.movesLeft).toBe(25);
});

it('keeps an anomaly-created match at ordinary value on a rotation turn', async () => {
    const rows = [[4, 0, 3], [4, 1, 4], [4, 2, 3]];
    const options = { nextPiece: 1, activeAnomaly: { id: 'mutant' } };
    const ordinary = await playTurn(rows, 4, [], options);
    const equipped = await playTurn(rows, 4, [{ id: 'slingshot', level: 2 }], options);
    expect(ordinary.score).toBeGreaterThan(0);
    expect(equipped.score).toBe(ordinary.score);
});

it('thaws only the fused ice and spreads it to other cubes at level three', async () => {
    const rows = [[4, 0, 2, true], [4, 1, 2, true], [4, 3, 7], [4, 4, 8]];
    const turn = level => playTurn(rows, 2, [{ id: 'permafrost', level }], { movesToGravityShift: 4 });
    const first = await turn(1);
    expect(first.score).toBeGreaterThan(0);
    expect(first.blocks.filter(b => b.isFrozen)).toHaveLength(0);
    const second = await turn(2);
    expect(second.score).toBe(first.score * 2);
    expect(second.blocks.filter(b => b.isFrozen)).toHaveLength(0);
    const third = await turn(3);
    expect(third.score).toBe(second.score);
    expect(third.blocks.filter(b => b.isFrozen).map(b => b.val).sort()).toEqual([7, 8]);
});
