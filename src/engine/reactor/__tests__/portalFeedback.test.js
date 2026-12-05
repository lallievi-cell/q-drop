import {describe,it,expect} from 'vitest';
import {portalReadout} from '../portalFeedback.js';
const encounter={score:1500,energy:{current:8},contract:{phase:1,modifiers:{}},portal:{scoreAtOpen:1200,extraTarget:1800,launchesUsed:1,gadgetsUsed:0,bonusEarned:false}};
describe('Committed portal readout',()=>{
    it('uses the actual opening score, remaining actions, carry and bonus without writes',()=>{
        const raw=JSON.stringify(encounter);
        expect(portalReadout(encounter,null)).toEqual({target:1800,remaining:300,percent:50,bonus:false,baseBonus:15,launches:3,gadgets:2,carry:4,event:null});
        expect(portalReadout({...encounter,score:1200},{portalOpened:true}).percent).toBe(0);
        expect(portalReadout(encounter,{portalBonusEarned:true}).event).toBeNull();
        expect(JSON.stringify(encounter)).toBe(raw);
    });
    it('caps the progress and only celebrates a newly earned actual bonus',()=>{
        const won={...encounter,score:2000,portal:{...encounter.portal,bonusEarned:true}};
        expect(portalReadout(won,{portalBonusEarned:true})).toMatchObject({remaining:0,percent:100,bonus:true,event:'bonus'});
        expect(portalReadout(won,null).event).toBeNull();
    });
});
