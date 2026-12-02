import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { useGame } from '../../context/GameContext';
import { groupFloorFields } from '../../utils/floorFields';
import GameGrid from './GameGrid';
import ScoreFeedback from './ScoreFeedback';

vi.mock('../../context/GameContext', () => ({ useGame: vi.fn() }));

it('keeps combo scores, relic names and singularity awards in the HUD with reduced effects', () => {
    const bursts = [{ id: 1, started: 0, expires: 1500, events: [
        { c: 2, r: 4, key: 'fusion', values: { stepPoints: 450, count: 3, combo: 2 } },
        { c: 3, r: 4, key: 'duplicate', values: { from: { c: 2, r: 4 } } },
    ] }];
    const singularity = { c: 2, r: 4, points: 50450 };
    useGame.mockReturnValue({
        blocks: [], gridHazards: [], activeRelics: [], boardAngle: 0, boardEvents: bursts, singularityActive: singularity,
        movesLeft: 10, nextPiece: 2, gameSettings: { language: 'en' },
    });
    const board = renderToStaticMarkup(<GameGrid actions={{}} showEffects />);
    expect(board).not.toContain('role="status"');
    expect(board).not.toContain('Cosmic Reflection');
    expect(board).toContain('qdrop-singularity-lens');
    const score = renderToStaticMarkup(<ScoreFeedback bursts={bursts} />);
    expect(score).toContain('+450');
    expect(score).toContain('Combo 2');
    expect(score).toContain('Cosmic Reflection');
    const special = renderToStaticMarkup(<ScoreFeedback bursts={[]} singularity={singularity} phaseMultiplier={2} />);
    expect(special).toContain('+50,450');
    expect(special).toContain('×2');
});

it('keeps the floor markings in the well under a frozen cube and counts the remaining wall layers', () => {
    useGame.mockReturnValue({
        blocks: [{ id: 'glass', r: 4, c: 2, val: 4, isFrozen: true }, { id: 'stone', r: 4, c: 0, val: -2 }],
        gridHazards: [{ type: 'hotzone', r: 4, c: 2 }], activeRelics: [], boardAngle: 0, boardEvents: [],
        movesLeft: 10, nextPiece: 2, gameSettings: { language: 'en' },
    });
    const markup = renderToStaticMarkup(<GameGrid actions={{}} showEffects={false} />);
    const wells = markup.slice(markup.indexOf('class="qdrop-wells"'), markup.indexOf('class="qdrop-blocks"'));
    const pieces = markup.slice(markup.indexOf('class="qdrop-blocks"'));
    expect(wells).toContain('data-field="hotzone" data-covered="true"');
    expect(wells).toContain('>×5<');
    expect(pieces).not.toContain('qdrop-floor-rim');
    expect(pieces).toContain('data-seated="true"');
    expect(pieces).toContain('qdrop-piece-ice');
    expect(pieces).toContain('class="qdrop-wall-layers"><i></i><i></i></span>');
});

it('preserves both floor effects at Event Horizon and normalizes legacy portal ends', () => {
    const cells = groupFloorFields([
        { r: 2, c: 2, type: 'hotzone' }, { r: 2, c: 2, type: 'blackhole' }, { r: 2, c: 2, type: 'hotzone' },
        { r: 4, c: 0, type: 'portal_a' }, { r: 4, c: 1, type: 'portal_b' },
    ]);
    expect(cells.get('2,2')).toEqual(['blackhole', 'hotzone']);
    expect(cells.get('4,0')).toEqual(['portal']);
    expect(cells.get('4,1')).toEqual(['portal']);
});
