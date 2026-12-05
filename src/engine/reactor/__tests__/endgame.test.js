import {describe,it,expect} from 'vitest';
import {P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_FINALE_CAMPAIGN_ID,P14_SIGNATURE_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID,campaignForId,campaignBaseSlots,batteryRechargeBonus,complementaryMarketCampaign} from '../campaignLayout.js';
import {createContract,extractionReward} from '../contract.js';
import {campaignExitCarry} from '../energyLedger.js';
import {projectEndgame,projectConquests,projectConquestRecap,oathFor,oathConditions,oathCampaignFor,toggleOathCampaign} from '../endgame.js';
import {createEncounter} from '../encounter.js';
import {projectFinalBoss} from '../finalBoss.js';
const id=P14_VOID_CAMPAIGN_ID;
const victory=campaignId=>({version:2,campaignId,outcome:'victory',cleared:14,configurationId:'core_standard:equilibrium',score:420000});
describe('Post-victory Void oath',()=>{
    it('requires an archived current finale victory, not a loss, reference or experimental predecessor',()=>{
        expect(projectEndgame({ok:false})).toMatchObject({available:false,unlocked:false,seal:false});
        const receipts=[victory(P14_SIGNATURE_CAMPAIGN_ID),{...victory(P14_FINALE_CAMPAIGN_ID),outcome:'lost',cleared:13}];
        expect(projectEndgame({ok:true,receipts})).toMatchObject({unlocked:false,attempts:0});
        receipts.push(victory(P14_FINALE_CAMPAIGN_ID));
        expect(projectEndgame({ok:true,receipts})).toMatchObject({unlocked:true,seal:false});
        receipts.push({...victory(id),outcome:'lost',cleared:8},victory(id));
        expect(projectEndgame({ok:true,receipts})).toMatchObject({unlocked:true,attempts:2,victories:1,bestPhase:14,bestScore:420000,seal:true,clearedConfigurations:['core_standard:equilibrium']});
    });
    it('changes only the transfer boundary, preserves batteries, targets, boss mechanics, and reward economy',()=>{
        expect(campaignForId(id)).toEqual(campaignForId(P14_FINALE_CAMPAIGN_ID));
        for(const row of campaignForId(id).phases)for(const initialBoost of [0,1,2]){
            const args={phase:row.phase,type:row.boss?'boss':'transit',anomalyId:row.boss?'kinetic':null,carryIn:0,modifiers:{initialBoost}};
            const baseline=createContract({...args,campaignId:P14_FINALE_CAMPAIGN_ID}),oath=createContract({...args,campaignId:id});
            expect({...oath,campaignId:baseline.campaignId}).toEqual(baseline);
            const rewardArgs={energy:10,portal:{bonusEarned:false}};
            expect(campaignExitCarry(10,oath)).toBe(row.phase>=3?0:5);
            expect(extractionReward(oath,rewardArgs)).toEqual({...extractionReward(baseline,rewardArgs),carry:row.phase>=3?0:5});
            if(row.phase>=4)expect(()=>createContract({...args,campaignId:id,carryIn:1})).toThrow();
        }
        expect(projectFinalBoss(createEncounter({phase:14,type:'boss',anomalyId:'photonic',campaignId:id})).stages.map(s=>s.threshold)).toEqual([111265,222530,317900]);
        expect(oathFor(P14_FINALE_CAMPAIGN_ID)).toBeNull();
    });
});

describe('Independent and combined oaths',()=>{
    it('maps all four combinations to immutable identities and retains normal finale rules',()=>{
        expect([oathCampaignFor(false,false),oathCampaignFor(true,false),oathCampaignFor(false,true),oathCampaignFor(true,true)]).toEqual([P14_FINALE_CAMPAIGN_ID,id,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID]);
        expect(oathConditions(P14_DUAL_CAMPAIGN_ID)).toEqual(['void','scarcity']);
        for(const row of campaignForId(id).phases)for(const type of row.boss?['boss']:row.phase===1?['transit']:['transit','shelter','overload','drift']){
            const args={phase:row.phase,type,anomalyId:row.boss?'kinetic':null,modifiers:{initialBoost:2}};
            const baseline=createContract({...args,campaignId:P14_FINALE_CAMPAIGN_ID});
            for(const campaignId of [P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID]){
                const contract=createContract({...args,campaignId}),expected=row.phase>=4?Math.floor(baseline.baseGold*.75):baseline.baseGold;
                expect({...contract,campaignId:baseline.campaignId,baseGold:baseline.baseGold}).toEqual(baseline);
                expect(contract.baseGold).toBe(expected);
                const rewardArgs={energy:10,portal:{bonusEarned:true},mission:true,contractLevel:3,investor:true,wallet:150};
                const base=extractionReward(baseline,rewardArgs),reward=extractionReward(contract,rewardArgs);
                expect(reward).toEqual({...base,base:expected,gold:base.gold-baseline.baseGold+expected,carry:campaignId===P14_DUAL_CAMPAIGN_ID&&row.phase>=3?0:base.carry});
                if(row.phase>=4&&campaignId===P14_DUAL_CAMPAIGN_ID)expect(()=>createContract({...args,campaignId,carryIn:1})).toThrow();
            }
        }
    });
    it('does not count a combined victory as two individual seals or count a loss as a victory',()=>{
        const receipts=[victory(P14_FINALE_CAMPAIGN_ID),victory(P14_DUAL_CAMPAIGN_ID),{...victory(P14_SCARCITY_CAMPAIGN_ID),outcome:'lost',cleared:10}];
        const e=projectEndgame({ok:true,receipts});
        expect(e.highestRank).toBe(2);expect(e.records['dual-oath']).toMatchObject({seal:true,victories:1});
        expect(e.records['void-oath']).toMatchObject({seal:false,attempts:0});
        expect(e.records['scarcity-oath']).toMatchObject({seal:false,attempts:1,bestPhase:10});
    });
});

describe('Ascent-specific endgame',()=>{
    const base=P14_ASCENT_CAMPAIGN_ID,voidId=P14_ASCENT_VOID_CAMPAIGN_ID,scarcity=P14_ASCENT_SCARCITY_CAMPAIGN_ID,dual=P14_ASCENT_DUAL_CAMPAIGN_ID;
    it('isolates rights and seal records from Finale A',()=>{
        const receipts=[victory(P14_FINALE_CAMPAIGN_ID),victory(P14_DUAL_CAMPAIGN_ID)];
        expect(projectEndgame({ok:true,receipts},base)).toMatchObject({unlocked:false,highestRank:0});
        receipts.push(victory(dual));expect(projectEndgame({ok:true,receipts},base).unlocked).toBe(false);
        receipts.push(victory(base));
        const projection=projectEndgame({ok:true,receipts},dual);
        expect(projection).toMatchObject({unlocked:true,highestRank:2});
        expect(projection.records['dual-oath']).toMatchObject({victories:1,seal:true});
        expect(projection.records['void-oath'].seal).toBe(false);
        expect(projectEndgame({ok:true,receipts},P14_FINALE_CAMPAIGN_ID).records['dual-oath'].victories).toBe(1);
        expect(projectEndgame({ok:true,receipts:[victory(base)]}).unlocked).toBe(false);
        expect([oathCampaignFor(false,false,base),oathCampaignFor(true,false,base),oathCampaignFor(false,true,base),oathCampaignFor(true,true,base)]).toEqual([base,voidId,scarcity,dual]);
    });
    it('inherits actual Ascent slots, market, targets and battery schedule; changes only oath conditions',()=>{
        for(const campaignId of [voidId,scarcity,dual]){
            expect(campaignForId(campaignId)).toEqual(campaignForId(base));
            expect(complementaryMarketCampaign(campaignId)).toBe(true);
            for(const row of campaignForId(base).phases)for(const initialBoost of [0,1,2]){
                const phase=row.phase,args={phase,type:row.boss?'boss':'transit',anomalyId:row.boss?'photonic':null,modifiers:{initialBoost}};
                const baseline=createContract({...args,campaignId:base}),trial=createContract({...args,campaignId});
                expect({...trial,campaignId:base,baseGold:baseline.baseGold}).toEqual(baseline);
                expect(trial.baseGold).toBe(phase>=4&&campaignId!==voidId?Math.floor(baseline.baseGold*.75):baseline.baseGold);
                expect(campaignBaseSlots(campaignId,phase)).toBe(campaignBaseSlots(base,phase));
                expect(batteryRechargeBonus(campaignId,phase,initialBoost,true)).toBe(batteryRechargeBonus(base,phase,initialBoost,true));
                expect(campaignExitCarry(10,trial)).toBe(phase>=3&&campaignId!==scarcity?0:campaignExitCarry(10,baseline));
            }
        }
    });
});

describe('Receipt-derived conquest atlas',()=>{
    const base=P14_ASCENT_CAMPAIGN_ID,dual=P14_ASCENT_DUAL_CAMPAIGN_ID;
    it('counts unique configuration and campaign pairs, without granting individual seals from combined wins',()=>{
        const receipts=[victory(base),victory(base),victory(dual),victory(P14_FINALE_CAMPAIGN_ID),{...victory(P14_ASCENT_VOID_CAMPAIGN_ID),outcome:'lost',cleared:10}];
        const p=projectConquests({ok:true,receipts},base);
        expect(p).toMatchObject({earned:2,total:90,completeConfigurations:0,completeFamilies:0});
        expect(p.rows.find(r=>r.configurationId==='core_standard:equilibrium').marks.map(m=>m.earned)).toEqual([true,false,false,true,false]);
        expect(p.families[0]).toMatchObject({coreId:'core_standard',earned:2,total:15});
        expect(projectConquests({ok:true,receipts}).earned).toBe(1);
        expect(projectConquests({ok:false,receipts},base).earned).toBe(0);
        expect(projectConquests({ok:true,receipts:[victory(dual)]},base).earned).toBe(0);
    });
    it('recognizes full conquest of all three specializations in a family',()=>{
        const receipts=['equilibrium','synthesis','resonance'].flatMap(name=>[base,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,dual,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].map(campaignId=>({...victory(campaignId),configurationId:'core_standard:'+name})));
        expect(projectConquests({ok:true,receipts},base)).toMatchObject({earned:15,total:90,completeConfigurations:3,completeFamilies:1});
    });
});

describe('Standalone Compression oath',()=>{
    const base=P14_ASCENT_CAMPAIGN_ID,id=P14_ASCENT_COMPRESSION_CAMPAIGN_ID;
    it('never combines compression with existing oaths or changes old campaign rules',()=>{
        expect(toggleOathCampaign(base,'compression')).toBe(id);
        expect(toggleOathCampaign(P14_ASCENT_DUAL_CAMPAIGN_ID,'compression')).toBe(id);
        expect(toggleOathCampaign(id,'compression')).toBe(base);
        expect(toggleOathCampaign(id,'void')).toBe(P14_ASCENT_VOID_CAMPAIGN_ID);
        expect(toggleOathCampaign(id,'scarcity')).toBe(P14_ASCENT_SCARCITY_CAMPAIGN_ID);
        expect(toggleOathCampaign(P14_FINALE_CAMPAIGN_ID,'compression')).toBe(P14_FINALE_CAMPAIGN_ID);
        expect(oathConditions(id)).toEqual(['compression']);
        expect(campaignForId(id)).toEqual(campaignForId(base));
        expect(complementaryMarketCampaign(id)).toBe(true);
        for(const row of campaignForId(base).phases){
            expect(campaignBaseSlots(id,row.phase)).toBe(4);
            expect(batteryRechargeBonus(id,row.phase,2,false)).toBe(batteryRechargeBonus(base,row.phase,2,false));
            const args={phase:row.phase,type:row.boss?'boss':'transit',anomalyId:row.boss?'kinetic':null};
            expect({...createContract({...args,campaignId:id}),campaignId:base}).toEqual(createContract({...args,campaignId:base}));
        }
        expect(projectEndgame({ok:true,receipts:[victory(base),victory(id)]},id).records['compression-oath'].seal).toBe(true);
        expect(projectEndgame({ok:true,receipts:[victory(id)]},id).unlocked).toBe(false);
    });
});

describe('Conquest victory recap',()=>{
    const base=P14_ASCENT_CAMPAIGN_ID,first={...victory(base),runId:'first'},compression={...victory(P14_ASCENT_COMPRESSION_CAMPAIGN_ID),runId:'compression'};
    it('previews the first mark and unlock, then reconstructs the same earned result on reload',()=>{
        const pending=projectConquestRecap({ok:true,receipts:[]},first,'pending');
        expect(pending).toMatchObject({claimed:false,newMark:true,firstUnlock:true,earned:1,total:90,configurationEarned:1,nextMark:'void-oath'});
        expect(projectConquestRecap({ok:true,receipts:[first]},first,'claimed')).toEqual({...pending,claimed:true});
        expect(projectConquestRecap({ok:true,receipts:[]},first,'claimed')).toBeNull();
        expect(projectConquestRecap({ok:true,receipts:[]},first,'conflict')).toBeNull();
        expect(projectConquestRecap({ok:false},first,'pending')).toBeNull();
        expect(projectConquestRecap({ok:true,receipts:[]},victory(P14_SIGNATURE_CAMPAIGN_ID),'pending')).toBeNull();
    });
    it('does not award repeated marks, or allow orphaned oath wins to unlock endgame',()=>{
        expect(projectConquestRecap({ok:true,receipts:[]},compression,'pending')).toBeNull();
        expect(projectConquestRecap({ok:true,receipts:[first]},compression,'pending')).toMatchObject({newMark:true,firstUnlock:false,earned:2,markId:'compression-oath'});
        const repeat={...first,runId:'repeat'};
        expect(projectConquestRecap({ok:true,receipts:[first,repeat]},repeat,'claimed')).toMatchObject({newMark:false,firstUnlock:false,earned:1});
    });
});
