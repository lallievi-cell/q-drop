import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {RELICS_DB} from '../../../utils/constants';
import {researchTier} from '../../../engine/reactor/marketResearch.js';
import WorkshopOffer from '../WorkshopOffer';

function renderOffer(id, level, ownedLevel, lang) {
    return renderToStaticMarkup(createElement(WorkshopOffer, {
        offer:{id, level, price:100, available:false}, ownedLevel, lang
    }));
}

describe('workshop offer grades', () => {
    it.each([1, 2, 3])('displays tier %i and the offered level before inspection', tier => {
        const {id} = RELICS_DB.find(relic => researchTier(relic.id) === tier);
        const html = renderOffer(id, 1, 0, 'en');
        expect(html).toContain('data-rx-offer-tier="' + tier + '">Tier ' + ['', 'I', 'II', 'III'][tier] + '<');
        expect(html).toContain('>Lv. 1<');
        expect(html).toContain('Level 1 · 100 gold · Unavailable');
    });

    it('shows the actual jump when a Gyroscope upgrade skips level two', () => {
        const html = renderOffer('giroscopio', 3, 1, 'it');
        expect(html).toContain('>L1 → L3<');
        expect(html).toContain('Dal livello 1 al 3 · 100 oro · Non disponibile');
    });
});
