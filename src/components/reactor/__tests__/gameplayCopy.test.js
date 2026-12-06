import {describe,it,expect} from 'vitest';
import {CORE_CONFIGURATIONS} from '../../../engine/coreConfigurations';
import {bossMission} from '../../../engine/reactor/bossMissions.js';
import {configurationCopy,fieldCopy,missionCopy} from '../gameplayCopy.js';
describe('V2 player rule copy',()=>{
    it('covers all 18 configurations in both languages',()=>{
        expect(CORE_CONFIGURATIONS).toHaveLength(18);
        for(const c of CORE_CONFIGURATIONS)for(const lang of ['it','en'])expect(configurationCopy(c.id,lang).length).toBeGreaterThan(25);
        expect(configurationCopy('core_greedy:merchant','it')).toContain('20%');
        expect(configurationCopy('core_greedy:investor','it')).toContain('15%');
        expect(configurationCopy('core_greedy:investor','it')).toContain('10%');
        expect(configurationCopy('core_greedy:transmuter','it')).toContain('35%');
    });
    it('covers ten special tiles/events and all optional boss missions',()=>{
        expect(Object.keys(fieldCopy)).toHaveLength(10);
        for(const text of Object.values(fieldCopy)){expect(text).toHaveLength(4);expect(text[1].length).toBeGreaterThan(20);expect(text[3].length).toBeGreaterThan(20);}
        for(const id of ['parallax','gatekeeper','kinetic','entropic','petrifying','photonic','event_horizon','seismic','mutant'])for(const lang of ['it','en'])expect(missionCopy(bossMission(id),lang).length).toBeGreaterThan(12);
    });
});
