import {describe,it,expect} from 'vitest';
import {encodeRunShare,parseRunShare,resolveSharedRun} from '../runShare';
const profile={unlockedCores:['core_caliber','core_standard'],coreMastery:{cores:{core_caliber:{bestPhase:3,lifetime:{precisionFusions:45},tier3:true}}}};
const loadout={coreId:'core_caliber',configurationId:'core_caliber:compression',rulesVersion:1,mode:'random'};
describe('versioned run share',()=>{
    it('roundtrips seed including punctuation and unicode',()=>{
        const code=encodeRunShare('a|b % 日本',loadout);
        expect(parseRunShare(code)).toMatchObject({ok:true,seed:'a|b % 日本',configurationId:loadout.configurationId,coreId:loadout.coreId,rulesVersion:1});
    });
    it('supports simple seeds and rejects malformed/unsupported codes',()=>{
        expect(parseRunShare(' ABC ')).toEqual({ok:true,seed:'ABC',configurationId:null});
        for(const input of ['','QDR1|bad|abc','QDR1|core_caliber:compression|%ZZ','QDR1|core_caliber:compression|','x'.repeat(33),'a\n b','\ud800'])expect(parseRunShare(input).ok).toBe(false);
        expect(parseRunShare('QDR2|core_caliber:compression|ABC').error).toBe('version');
    });
    it('uses the exact unlocked shared loadout independently of menu and refuses locked codes',()=>{
        const code=encodeRunShare('ABC',loadout);
        expect(resolveSharedRun(code,profile,'core_standard',{})).toMatchObject({ok:true,configurationId:loadout.configurationId,seed:'ABC'});
        expect(resolveSharedRun(code,{...profile,coreMastery:{}},'core_standard',{})).toEqual({ok:false,error:'locked'});
        expect(resolveSharedRun('ABC',profile,'core_caliber',{'core_caliber':'core_caliber:compression'})).toMatchObject({ok:true,configurationId:loadout.configurationId});
    });
});
