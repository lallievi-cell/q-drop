import {describe,it,expect} from 'vitest';
import {RELICS_DB,RARE_RELICS_DB} from '../../../utils/constants';
import {effect,names,relicNames,relicBenefit} from '../relicCopy.js';

describe('Public V2 relic copy',()=>{
    it('covers the entire original catalog, with full descriptions at every purchasable level in both languages',()=>{
        const all=[...RELICS_DB,...RARE_RELICS_DB];
        expect(all).toHaveLength(58);
        expect(Object.keys(relicNames).sort()).toEqual(all.map(r=>r.id).sort());
        for(const relic of all)for(const lang of ['it','en'])for(const level of RARE_RELICS_DB.some(r=>r.id===relic.id)?[1]:[1,2,3]){
            const description=effect(relic.id,level,lang);
            expect(names(relic.id,lang)).not.toBe(relic.id);
            expect(relicBenefit(relic.id,lang).length).toBeGreaterThan(10);
            expect(relicBenefit(relic.id,lang).length).toBeLessThanOrEqual(40);
            expect(description.length,relic.id+' '+lang+' '+level).toBeGreaterThan(20);
            expect(description).not.toMatch(/undefined|NaN|\bnull\b|\[object Object\]/);
            expect(description).not.toMatch(/\bcap\b|\bpreportale\b|\bcooldown\b/i);
        }
    });
    it('preserves selected V2-specific values rather than borrowing incompatible V1 values',()=>{
        expect(effect('golden_contract',1,'it')).toContain('12 oro');
        expect(effect('golden_contract',3,'it')).toContain('45 oro');
        expect(effect('temporal_echo',1,'it')).toContain('4 energie');
        expect(effect('gravity_bounce',3,'en')).toContain('100%');
        expect(effect('quantum_infuser',3,'it')).toContain('2% per un 7');
        expect(effect('wormhole',1,'it')).toContain('una volta per fase');
        expect(effect('last_breath',3,'it')).toContain('×4');
    });
});
