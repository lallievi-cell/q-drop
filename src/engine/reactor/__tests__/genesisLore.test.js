import {describe,it,expect} from 'vitest';
import {MARKET_NORMAL_IDS,MARKET_RARE_IDS} from '../marketResearch.js';
import {PILOT_BOSS_ANOMALIES} from '../anomalyLoadout.js';
import {RELIC_LORE,ANOMALY_LORE,loreLine} from '../genesisLore.js';
describe('Genesis lore is optional fiction, not a mechanical description',()=>{
    it('covers exactly every canonical relic and all nine pilot anomaly IDs',()=>{
        expect(Object.keys(RELIC_LORE).sort()).toEqual([...MARKET_NORMAL_IDS,...MARKET_RARE_IDS].sort());
        expect(Object.keys(RELIC_LORE)).toHaveLength(58);
        expect(Object.keys(ANOMALY_LORE).sort()).toEqual([...PILOT_BOSS_ANOMALIES].sort());
        for(const [kind,catalog] of [['relic',RELIC_LORE],['anomaly',ANOMALY_LORE]])for(const [id,words] of Object.entries(catalog))for(const lang of ['it','en']){
            expect(loreLine(id,lang,kind)).toBe(words[lang]);expect(words[lang].length).toBeGreaterThan(10);
            expect(words[lang].split(/\s+/).length).toBeLessThanOrEqual(25);
            expect(words[lang]).not.toMatch(/\d+%|\+\d+|\d+\s*[EG]/);
        }
        expect(loreLine('unknown','it')).toBeNull();expect(loreLine('__proto__','en')).toBeNull();
    });
});
