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

it('offers the phase-four fork only after phase three and explains unavailable quarries', () => {
    function renderFork(phase, quarryRoute, available) {
        useGame.mockReturnValue({ phase, quarryRoute, activeRelics: [], shopOffer: [], gold: 80, rerollCost: 10 });
        return renderToStaticMarkup(<GameShop actions={{ canEnterQuarry: () => available }} />);
    }
    const regular = renderFork(3, undefined, true);
    expect(regular).toContain('Percorso della fase 4');
    expect(regular.match(/<input[^>]*value="regular"[^>]*>/)[0]).toContain('checked');
    expect(regular).toContain('+2 muri fragili · +30 oro se vinci');
    expect(renderFork(3, true, true).match(/<input[^>]*value="quarry"[^>]*>/)[0]).toContain('checked');
    const crowded = renderFork(3, true, false);
    expect(crowded.match(/<input[^>]*value="quarry"[^>]*>/)[0]).toContain('disabled');
    expect(crowded).toContain('Spazio insufficiente');
    expect(renderFork(4, true, false)).toContain('Cava +30 oro');
    for (const phase of [2, 4, 5, 6]) expect(renderFork(phase, false, false)).not.toContain('name="phase-route"');
});
