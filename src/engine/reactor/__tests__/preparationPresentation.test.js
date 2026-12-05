import {describe,it,expect} from 'vitest';
import {batterySchedule,protocolDetail,protocolSummary} from '../preparationPresentation.js';
import {P14_FINALE_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID} from '../campaignLayout.js';
import {preparationFor} from '../preparation.js';
describe('Canonical protocol presentation',()=>{
    it('shows the actual Power C and Synergy D recharge by phase, including Photonic',()=>{
        const expected=[{from:2,to:3,normal:2,photonic:1},{from:4,to:6,normal:4,photonic:2},{from:7,to:10,normal:6,photonic:3},{from:11,to:14,normal:8,photonic:4}];
        for(const id of [P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID]){
            expect(batterySchedule(id,2)).toEqual(expected);
            expect(protocolDetail(preparationFor('prep_energy_2'),id,'it')).toContain('P11–14 +8 E (Photonic +4)');
        }
        expect(batterySchedule(undefined,2)).toEqual([]);
        expect(batterySchedule(P14_FINALE_CAMPAIGN_ID,1)).toEqual([{from:4,to:14,normal:2,photonic:1}]);
        expect(protocolSummary(preparationFor('prep_supply_3'),P14_SYNERGY_CAMPAIGN_ID,'en')).toBe('+80 G');
        expect(protocolSummary(preparationFor('prep_control_2'),P14_SYNERGY_CAMPAIGN_ID,'it')).toBe('+2 cariche/fase');
    });
});
