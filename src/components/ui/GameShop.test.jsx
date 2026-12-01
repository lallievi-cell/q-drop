import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { useGame } from '../../context/GameContext';
import GameShop from './GameShop';

vi.mock('../../context/GameContext', () => ({ useGame: vi.fn() }));

function renderOffers(activeRelics) {
    useGame.mockReturnValue({
        phase: 13, gold: 810, rerollCost: 10, activeRelics, gameSettings: { language: 'it' },
        shopOffer: [
            { id: 'multiplier', cost: 40 },
            { id: 'giroscopio', cost: 165, nextLevel: 2, isUpgrade: true },
            { id: 'phoenix', cost: 419, nextLevel: 3, isUpgrade: true },
        ],
    });
    const markup = renderToStaticMarkup(<GameShop actions={{}} />);
    return markup.match(/<button\b[^>]*class="qdrop-offer"[\s\S]*?<\/button>/g);
}

it('shows tier and resulting level on every offer before inspection, including old saves without a tier', () => {
    const offers = renderOffers([{ id: 'giroscopio', level: 1 }, { id: 'phoenix', level: 2 }]);
    expect(offers).toHaveLength(3);
    const labels = ['Lv. 1', 'Lv. 1 → 2', 'Lv. 2 → 3'];
    for (const [index, card] of offers.entries()) {
        expect(card).toContain('>Tier ' + (index + 1) + '<');
        expect(card).toContain('>' + labels[index] + '<');
        expect(card.match(/data-lit="true"/g)).toHaveLength(index + 1);
    }
});

it('displays the actual purchase level after an offered upgrade has been sold', () => {
    const offers = renderOffers([]);
    expect(offers[2]).toContain('>Tier 3<');
    expect(offers[2]).toContain('>Lv. 1<');
    expect(offers[2]).toContain('data-upgrade="false"');
});
