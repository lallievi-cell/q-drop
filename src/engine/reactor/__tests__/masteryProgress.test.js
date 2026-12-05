import {describe,it,expect} from 'vitest';
import {advanceReactorMastery,emptyReactorMastery,projectMasteryArchive,validMasteryTotals,previewMasteryRewards} from '../masteryProgress.js';
import {readReactorProfile,prepareProfileRun} from '../profileBridge.js';
import {RECEIPT_PREFIX} from '../progressionReceipts.js';
const receipt=(runId,configurationId,mastery,cleared=3)=>({version:1,runId,seed:runId,revision:60,configurationId,outcome:cleared===3?'sector-clear':'lost',cleared,score:4000,paidLaunches:35,fragments:cleared===3?10:1,discoveries:[],...(mastery?{mastery}:{})});
describe('Reactor mastery candidate',()=>{
    it('counts characteristic real events and paid acquisition identities, excludes cleanup, shield, practice callers and overrun',()=>{
        const zero=emptyReactorMastery(),events=[{type:'fusion',precision:true,rotation:false},{type:'fusion',rotation:true},{type:'beacon'},{type:'rotation',delta:90},{type:'wall-destroyed',id:'w',source:'laser'},{type:'wall-destroyed',id:'w',source:'laser'},{type:'wall-destroyed',id:'x',source:'shield'}];
        const next=advanceReactorMastery(zero,{kind:'launch',events});
        expect(next).toEqual({fusions:2,precisionFusions:1,beaconCaptures:1,wallsDestroyed:1,productiveRotations:1,validPurchases:0});
        for(const kind of ['enter','shield','reserve','extract'])expect(advanceReactorMastery(zero,{kind,events})).toEqual(zero);
        expect(advanceReactorMastery(zero,{kind:'launch',overrun:true,events})).toEqual(zero);
        expect(advanceReactorMastery(next,{kind:'buy',acquisitions:['recycler:1','recycler:1','recycler:2']}).validPurchases).toBe(2);
        expect(validMasteryTotals({...next,precisionFusions:3},60)).toBe(false);
    });
    it('preserves V1 thresholds, separates families, never fabricates rank III or historical metrics',()=>{
        const a=receipt('a','core_standard:equilibrium',{...emptyReactorMastery(),fusions:60}),b=receipt('b','core_standard:equilibrium',{...emptyReactorMastery(),fusions:50},0),c=receipt('c','core_caliber:mandrel',undefined),d=receipt('d','core_cartographer:tracker',undefined);
        expect(projectMasteryArchive([a]).records.core_standard.rank).toBe(1);
        expect(projectMasteryArchive([a,b,a]).records.core_standard).toMatchObject({rank:2,lifetime:110,bestPhase:3});
        expect(projectMasteryArchive([c]).records.core_caliber).toMatchObject({rank:1,lifetime:0});
        expect(projectMasteryArchive([a,b,c]).earnedCores).toEqual(['core_heavy','core_chaotic']);
        expect(projectMasteryArchive([a,b,c,d]).earnedCores).toEqual(['core_heavy','core_chaotic','core_greedy']);
    });
    it('inherits earned V1 rights and admits new V2 rights without writing profile',()=>{
        const legacy=JSON.stringify({unlockedCores:['core_heavy'],coreMastery:{version:1,cores:{core_heavy:{bestPhase:6,lifetime:{wallsDestroyed:30},tier3:true}},receipts:{}}});
        const r=receipt('earned','core_standard:equilibrium',{...emptyReactorMastery(),fusions:110});
        const m=new Map([['qdrop_meta_save',legacy],[RECEIPT_PREFIX+r.runId,JSON.stringify(r)]]);
        const db={get length(){return m.size;},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null,setItem:()=>{throw Error('read only');}};
        const p=readReactorProfile(db).profile;
        expect(p.configurations.find(c=>c.id==='core_standard:synthesis').available).toBe(true);
        expect(p.configurations.find(c=>c.id==='core_standard:resonance').available).toBe(false);
        expect(p.configurations.find(c=>c.id==='core_heavy:titan').available).toBe(true);
        expect(prepareProfileRun(db,{seed:'earned',configurationId:'core_standard:synthesis'}).ok).toBe(true);
        expect(db.getItem('qdrop_meta_save')).toBe(legacy);
    });
});

describe('One-time V2 rank reward entitlements',()=>{
    it('derives original +5/+10 from distinct new V2 ranks, never re-awards duplicate or old-format receipts',()=>{
        const old=receipt('old','core_standard:equilibrium',undefined),a=receipt('a','core_standard:equilibrium',{...emptyReactorMastery(),fusions:60}),b=receipt('b','core_standard:equilibrium',{...emptyReactorMastery(),fusions:50},0);
        expect(projectMasteryArchive([old]).rewardFragments).toBe(0);
        expect(previewMasteryRewards([old],a)).toEqual([{id:'core_standard:1',coreId:'core_standard',tier:1,fragments:5}]);
        expect(previewMasteryRewards([old,a],b).map(r=>r.fragments)).toEqual([10]);
        expect(projectMasteryArchive([old,a,b,b,a]).rewardFragments).toBe(15);
        expect(previewMasteryRewards([a,b],b)).toEqual([]);
        expect(projectMasteryArchive([b]).rewardFragments).toBe(0);
    });
    it('requires a new-format clear for credit even when old rights and new loss metrics already qualify rank II',()=>{
        const old=receipt('old','core_standard:equilibrium',undefined),loss=receipt('loss','core_standard:synthesis',{...emptyReactorMastery(),fusions:110},0),clear=receipt('clear','core_standard:synthesis',emptyReactorMastery());
        expect(projectMasteryArchive([old,loss]).records.core_standard).toMatchObject({rank:2,rewardRank:0});
        expect(previewMasteryRewards([old,loss],clear).map(r=>r.fragments)).toEqual([5,10]);
        expect(projectMasteryArchive([old,loss,clear]).rewardFragments).toBe(15);
    });
});
