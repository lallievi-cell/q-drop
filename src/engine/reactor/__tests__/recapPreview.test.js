import {describe,it,expect} from 'vitest';
import {compareExpedition,recapReward} from '../recapPreview.js';
const receipt={version:2,runId:'current',campaignId:'reactor-p14-finale-a-v1',configurationId:'core_standard:equilibrium',cleared:6,score:40000,fragments:12};
describe('Terminal presentation',()=>{
    it('compares only earlier receipts of the same campaign and configuration, including after claim',()=>{
        const other=[{...receipt,runId:'other-mode',campaignId:'reactor-p14-balance-b-v1',cleared:14},{...receipt,runId:'other-core',configurationId:'core_caliber:mandrel',score:90000},{...receipt,runId:'old-version',version:1,cleared:12}];
        expect(compareExpedition({ok:true,receipts:other},receipt)).toMatchObject({attempts:0,first:true,phaseRecord:false});
        const old={...receipt,runId:'old',cleared:4,score:45000};
        const before=compareExpedition({ok:true,receipts:[...other,old]},receipt);
        expect(before).toEqual({attempts:1,first:false,bestPhase:4,bestScore:45000,phaseRecord:true,scoreRecord:false});
        expect(compareExpedition({ok:true,receipts:[...other,old,receipt]},receipt)).toEqual(before);
        expect(compareExpedition({ok:false},receipt)).toBeNull();
        expect(compareExpedition({ok:true,receipts:[]},null)).toBeNull();
    });
    it('separates consolation and mastery from normal run-local fragments without granting currency',()=>{
        expect(recapReward({receipt:{...receipt,fragments:1},receiptState:'pending',runFragments:0})).toEqual({state:'pending',base:0,consolation:1,fragments:1,mastery:0,total:1});
        expect(recapReward({receipt,receiptState:'claimed',runFragments:12,masteryRewards:[{fragments:5},{fragments:10}]})).toMatchObject({consolation:0,fragments:12,mastery:15,total:27});
        expect(recapReward({receipt:null,receiptState:'ineligible',runFragments:0})).toBeNull();
    });
});
