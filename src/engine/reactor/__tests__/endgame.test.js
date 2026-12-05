import {describe,it,expect} from 'vitest';
import {P14_VOID_CAMPAIGN_ID,P14_FINALE_CAMPAIGN_ID,P14_SIGNATURE_CAMPAIGN_ID,campaignForId} from '../campaignLayout.js';
import {createContract,extractionReward} from '../contract.js';
import {campaignExitCarry} from '../energyLedger.js';
import {projectEndgame,oathFor} from '../endgame.js';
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
