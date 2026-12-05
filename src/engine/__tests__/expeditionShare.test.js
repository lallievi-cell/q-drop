import { describe,expect,it } from 'vitest';
import { encodeExpeditionShare,parseExpeditionShare,resolveExpeditionShare } from '../expeditionShare';
const loadout={coreId:'core_standard',configurationId:'core_standard:equilibrium',rulesVersion:1,mode:'random'};
const profile={unlockedCores:['core_standard'],coreMastery:{version:1,cores:{},receipts:{}}};
describe('versioned Expedition share codes',()=>{
    it('round-trips explicit QDR2 and preserves explicit QDR1 as Classic',()=>{
        const seed='QD-A B%|';
        const code=encodeExpeditionShare(seed,loadout,'expedition');
        expect(code).toMatch(/^QDR2\|/);
        expect(parseExpeditionShare(code)).toMatchObject({ok:true,seed,configurationId:loadout.configurationId,routeMode:'expedition',routeVersion:1,explicitRuleset:true});
        expect(parseExpeditionShare(encodeExpeditionShare(seed,loadout,'classic'))).toMatchObject({ok:true,seed,routeMode:'classic',routeVersion:0,explicitRuleset:true});
        expect(parseExpeditionShare('QD-SIMPLE')).toMatchObject({ok:true,seed:'QD-SIMPLE',routeMode:'expedition',explicitRuleset:false});
        expect(encodeExpeditionShare(seed,loadout,'unknown')).toBeNull();
    });
    it('rejects unknown/malformed rulesets and locked configurations',()=>{
        for(const code of ['QDR3|core_standard:equilibrium|ABC','QDR2|fake|ABC','QDR2|core_standard:equilibrium|%ZZ','QDR2|core_standard:equilibrium|','QDR2|core_standard:equilibrium|A|B']){
            expect(parseExpeditionShare(code).ok).toBe(false);
        }
        expect(resolveExpeditionShare('QDR2|core_standard:synthesis|ABC',profile,'core_standard',{})).toEqual({ok:false,error:'locked'});
        expect(resolveExpeditionShare('QDR2|core_standard:equilibrium|ABC',profile,'core_standard',{})).toMatchObject({ok:true,routeMode:'expedition'});
    });
});
