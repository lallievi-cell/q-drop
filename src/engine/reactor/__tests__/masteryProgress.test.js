import {describe,it,expect} from 'vitest';
import {advanceReactorMastery,emptyReactorMastery,projectMasteryArchive,validMasteryTotals,previewMasteryRewards,advanceGravityMask,validProofEvidence,rankThreeProof,validMasteryCheckpoint,projectRunProof} from '../masteryProgress.js';
import {readReactorProfile,prepareProfileRun} from '../profileBridge.js';
import {MASTERY_RULES} from '../../mastery';
import {P14_CAMPAIGN_ID,P16_CAMPAIGN_ID,campaignForId} from '../campaignLayout.js';
import {createEncounter} from '../encounter.js';
import {RECEIPT_PREFIX,validTerminalReceipt} from '../progressionReceipts.js';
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

describe('Rank III original same-expedition proof',()=>{
    const configs={core_standard:'equilibrium',core_caliber:'mandrel',core_cartographer:'tracker',core_heavy:'demolisher',core_chaotic:'vortex',core_greedy:'merchant'};
    const keys=['discount:1','recycler:1','condensatore:1','permafrost:1','discount:2'];
    function evidence(coreId,{cleared=6,metric,mask=0,purchases=[]}={}){
        const rule=MASTERY_RULES[coreId],totals={...emptyReactorMastery(),[rule.metric]:metric??rule.proof};
        if(coreId==='core_caliber')totals.fusions=totals.precisionFusions;
        if(coreId==='core_greedy')totals.validPurchases=purchases.length;
        return {...receipt(coreId+'-trial',coreId+':'+configs[coreId],totals,cleared),outcome:cleared===6?'checkpoint-clear':'sector-clear',fragments:cleared===6?25:10,proof:{gravityMask:mask,purchases}};
    }
    it('counts ordered preportal fusions in their real directions, not just rotation or cleanup',()=>{
        const events=[{type:'fusion'},{type:'rotation',angle:90},{type:'fusion'},{type:'rotation',angle:180}];
        expect(advanceGravityMask(0,{kind:'launch',angle:0,events})).toBe(3);
        expect(advanceGravityMask(3,{kind:'gadget',angle:180,events:[{type:'fusion'}]})).toBe(7);
        expect(advanceGravityMask(3,{kind:'launch',overrun:true,events})).toBe(3);
        expect(advanceGravityMask(0,{kind:'enter',events})).toBe(0);
    });
    it('preserves all six original same-run proof requirements and forbids partial checkpoint',()=>{
        for(const [id,rule] of Object.entries(MASTERY_RULES)){
            const opts=id==='core_standard'?{mask:7}:id==='core_greedy'?{purchases:keys}:{};
            const good=evidence(id,opts);expect(validTerminalReceipt(good),id).toBe(true);expect(rankThreeProof(good),id).toBe(true);
            expect(rankThreeProof(evidence(id,{...opts,cleared:3})),id).toBe(false);
            if(id!=='core_greedy')expect(rankThreeProof(evidence(id,{...opts,metric:rule.proof-1})),id).toBe(false);
        }
        expect(rankThreeProof(evidence('core_standard',{mask:3}))).toBe(false);
        expect(rankThreeProof(evidence('core_greedy',{purchases:keys.slice(0,4)}))).toBe(false);
        expect(rankThreeProof(evidence('core_greedy',{purchases:['discount:1','discount:2','discount:3','recycler:1','recycler:2']}))).toBe(false);
        const invalid=evidence('core_greedy',{purchases:[...keys,keys[0]]});
        expect(validProofEvidence(invalid.proof,invalid.mastery)).toBe(false);expect(validTerminalReceipt(invalid)).toBe(false);
    });
    it('requires lifetime rank II as well, grants +15 once, does not infer a proof from older receipts',()=>{
        const a=evidence('core_standard',{mask:7,metric:30});
        const later=receipt('later','core_standard:equilibrium',{...emptyReactorMastery(),fusions:80},0);
        expect(projectMasteryArchive([a]).records.core_standard).toMatchObject({rank:1,proofEarned:true});
        expect(previewMasteryRewards([a],later).map(r=>r.fragments)).toEqual([10,15]);
        expect(projectMasteryArchive([a,later,a]).rewardFragments).toBe(30);
        const old={...a,mastery:{...a.mastery,fusions:110}};delete old.proof;
        expect(projectMasteryArchive([old]).records.core_standard.rank).toBe(2);
        const full=evidence('core_standard',{mask:7,metric:110});
        const m=new Map([[RECEIPT_PREFIX+full.runId,JSON.stringify(full)]]),db={get length(){return m.size;},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null};
        expect(prepareProfileRun(db,{seed:'rank-iii',configurationId:'core_standard:resonance'}).ok).toBe(true);
    });
});

describe('Frozen P6 proof across the third sector',()=>{
    it('does not turn a failed P6 trial into a success after later fusions; retains an already completed trial',()=>{
        const mastery={...emptyReactorMastery(),fusions:110},proof={gravityMask:7,purchases:[]};
        const terminal={...receipt('nine','core_standard:equilibrium',mastery,9),outcome:'checkpoint-clear',fragments:40,revision:120,proof};
        const failed={totals:{...mastery,fusions:29},gravityMask:3,purchases:[]};
        expect(validMasteryCheckpoint(failed,mastery,proof,120)).toBe(true);
        expect(validTerminalReceipt({...terminal,masteryCheckpoint:failed})).toBe(true);
        expect(rankThreeProof({...terminal,masteryCheckpoint:failed})).toBe(false);
        expect(validTerminalReceipt(terminal)).toBe(false);
        const passed={totals:{...mastery,fusions:30},gravityMask:7,purchases:[]};
        expect(rankThreeProof({...terminal,masteryCheckpoint:passed})).toBe(true);
        expect(projectMasteryArchive([{...terminal,masteryCheckpoint:passed}]).rewardFragments).toBe(30);
        expect(validTerminalReceipt({...terminal,masteryCheckpoint:{...passed,gravityMask:15}})).toBe(false);
    });
});

describe('M6b4 campaign-aware first boss rights and frozen second boss proof',()=>{
    const expanded=(campaignId,cleared,mastery=emptyReactorMastery(),masteryCheckpoint)=>({
        ...receipt('trial-'+campaignId,'core_standard:equilibrium',mastery,cleared),version:2,campaignId,outcome:'lost',
        fragments:cleared>=campaignForId(campaignId).bossPhases[0]?10+5*(cleared-campaignForId(campaignId).bossPhases[0]):0,
        proof:{gravityMask:mastery.fusions>=3?7:0,purchases:[]},...(masteryCheckpoint?{masteryCheckpoint}:{})
    });
    it('does not award first-sector rights for P16 phase three and never duplicates mixed archive rank rewards',()=>{
        const totals={...emptyReactorMastery(),fusions:110},before=expanded(P16_CAMPAIGN_ID,3,totals),after=expanded(P16_CAMPAIGN_ID,4,totals);
        expect(validTerminalReceipt(before)).toBe(true);
        expect(projectMasteryArchive([before])).toMatchObject({clearedCoreCount:0,earnedCores:[],rewardFragments:0,records:{core_standard:{rank:0,bestPhase:3}}});
        expect(projectMasteryArchive([after])).toMatchObject({clearedCoreCount:1,earnedCores:['core_heavy'],rewardFragments:15,records:{core_standard:{rank:2}}});
        const legacy=receipt('legacy-mixed','core_standard:equilibrium',{...emptyReactorMastery(),fusions:110});
        expect(previewMasteryRewards([legacy],after)).toEqual([]);
        expect(projectMasteryArchive([legacy,after,after]).rewardFragments).toBe(15);
    });
    it.each([P14_CAMPAIGN_ID,P16_CAMPAIGN_ID])('requires the real frozen second boss checkpoint for %s',campaignId=>{
        const checkpoint=campaignForId(campaignId).masteryCheckpoint,totals={...emptyReactorMastery(),fusions:110};
        const passed={phase:checkpoint,totals:{...totals,fusions:30},gravityMask:7,purchases:[]};
        const failed={...passed,totals:{...totals,fusions:29}};
        const early=expanded(campaignId,checkpoint-1,totals);
        expect(validTerminalReceipt(early)).toBe(true);expect(rankThreeProof(early)).toBe(false);
        expect(validTerminalReceipt(expanded(campaignId,checkpoint,totals))).toBe(false);
        const good=expanded(campaignId,checkpoint+1,totals,passed),bad=expanded(campaignId,checkpoint+1,totals,failed);
        expect(validTerminalReceipt(good)).toBe(true);expect(rankThreeProof(good)).toBe(true);
        expect(validTerminalReceipt(bad)).toBe(true);expect(rankThreeProof(bad)).toBe(false);
        expect(validTerminalReceipt({...good,masteryCheckpoint:{...passed,phase:checkpoint-1}})).toBe(false);
        expect(projectMasteryArchive([good,good]).rewardFragments).toBe(30);
        const projected=projectRunProof({configurationId:good.configurationId,encounter:createEncounter({campaignId,phase:checkpoint+1}),history:Array(checkpoint).fill(null),mastery:totals,masteryGravityMask:7,masteryCheckpoint:failed,revision:60});
        expect(projected).toMatchObject({checkpointPhase:checkpoint,frozen:true,current:29,complete:false});
    });
});
