import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { useGame } from '../../context/GameContext';
import { groupFloorFields } from '../../utils/floorFields';
import GameGrid from './GameGrid';

vi.mock('../../context/GameContext', () => ({ useGame: vi.fn() }));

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
