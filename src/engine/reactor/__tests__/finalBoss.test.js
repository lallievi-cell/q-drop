import {describe,it,expect} from 'vitest';
import {P14_FINALE_CAMPAIGN_ID,P14_SIGNATURE_CAMPAIGN_ID} from '../campaignLayout.js';
import {createEncounter,settleEncounter,settleReserve,extractEncounter,nextActionId,validEncounter} from '../encounter.js';
import {projectFinalBoss,finalStagePulse,finalBossFeedback} from '../finalBoss.js';
import {planSignaturePulse} from '../signatureEncounters.js';
const start=(campaignId=P14_FINALE_CAMPAIGN_ID,anomalyId='kinetic')=>createEncounter({phase:14,type:'boss',campaignId,anomalyId});
const resolve=(e,kind,score,hasLegalEntry=true)=>settleEncounter(e,{expectedRevision:e.revision,actionId:nextActionId(e),kind,score,hasLegalEntry}).encounter;
describe('Three stage Entropy Core',()=>{
    it.each(['kinetic','photonic','event_horizon'])('requires three distinct paid barrier breaks, preserves ledger and admits overrun (%s)',anomalyId=>{
        let e=start(P14_FINALE_CAMPAIGN_ID,anomalyId),target=e.contract.target,thresholds=projectFinalBoss(e).stages.map(s=>s.threshold);
        expect(thresholds).toEqual([111265,222530,317900]);
        // Opening and gadgets can damage but cannot cross a barrier.
        e=resolve(e,'opening',target*2);expect(e.score).toBe(thresholds[0]-1);expect(e.finalBreaks).toEqual([]);
        e=resolve(e,'gadget',target*2);expect(e.finalBreaks).toEqual([]);expect(e.energy.spent).toBe(0);
        const initial=e.energy.start;
        for(let i=0;i<3;i++){
            const before=e;
            e=resolve(e,'launch',target*2);
            expect(e.finalBreaks).toHaveLength(i+1);expect(e.energy.current).toBe(initial-i-1);
            expect(e.energy.spent).toBe(i+1);expect(e.contract).toEqual(before.contract);
            expect(validEncounter(JSON.parse(JSON.stringify(e)))).toBe(true);
            expect(validEncounter({...e,finalBreaks:[]})).toBe(false);
            if(i<2){
                expect(e.score).toBe(thresholds[i]);expect(e.status).toBe('playing');expect(e.portal).toBeNull();
                expect(()=>extractEncounter(e,{expectedRevision:e.revision})).toThrow();
                const reserved=settleReserve(e,{expectedRevision:e.revision});expect(reserved.finalBreaks).toEqual(e.finalBreaks);e=reserved;
            }
        }
        expect(e.score).toBe(target*2);expect(projectFinalBoss(e).complete).toBe(true);
        expect(e.portal.openedAtAction).toBe('p14:a'+e.finalBreaks[2]);
        e=resolve(e,'launch',e.portal.extraTarget);
        expect(e.portal.bonusEarned).toBe(true);expect(e.finalBreaks).toHaveLength(3);
        e=extractEncounter(e,{expectedRevision:e.revision});expect(e.status).toBe('victory');expect(e.reward.breakdown.fragments).toBe(5);
    });
    it('can lose at an intermediate stage; never gives a reward or free recharge',()=>{
        let e=resolve(start(),'opening',0),target=e.contract.target;
        e=resolve(e,'launch',target*2,false);
        expect(e.status).toBe('gameover');expect(e.finalBreaks).toHaveLength(1);expect(e.reward).toBeNull();expect(e.portal).toBeNull();
    });
    it('preserves old final contract semantics and uses distinct existing pulse patterns per stage',()=>{
        let old=resolve(start(P14_SIGNATURE_CAMPAIGN_ID),'opening',0);
        old=resolve(old,'launch',old.contract.target);expect(old.portal).not.toBeNull();expect(Object.hasOwn(old,'finalBreaks')).toBe(false);expect(projectFinalBoss(old)).toBeNull();
        let e=resolve(start(),'opening',0);
        for(const pattern of [['hotzone','hotzone','corrosive'],['prism','hotzone'],['blackhole','whitehole','hotzone']]){
            const pulse=planSignaturePulse(finalStagePulse(e),[],0);
            expect(pulse.fields.map(x=>x.type)).toEqual(pattern);
            e=resolve(e,'launch',e.contract.target*2);
        }
    });
});

describe('Finale feedback is a committed-state projection',()=>{
    it('reports discarded damage and distinct breaks, not reserve or reload events',()=>{
        let e=resolve(start(),'opening',0),next=resolve(e,'gadget',200000);
        expect(finalBossFeedback(e,next,'gadget',200000)).toEqual({broken:0,barrierBroken:false,complete:false,discarded:88736});
        e=next;next=resolve(e,'launch',200000);
        expect(finalBossFeedback(e,next,'launch',200000)).toEqual({broken:1,barrierBroken:true,complete:false,discarded:88735});
        expect(finalBossFeedback(next,next,'reserve',200000)).toBeNull();
        e=next;next=resolve(e,'launch',300000);
        expect(finalBossFeedback(e,next,'launch',300000)).toMatchObject({broken:2,barrierBroken:true,discarded:77470});
        e=next;next=resolve(e,'launch',400000);
        expect(finalBossFeedback(e,next,'launch',400000)).toEqual({broken:3,barrierBroken:true,complete:true,discarded:0});
        expect(finalBossFeedback(next,next,'extract',400000)).toBeNull();
        const old=resolve(start(P14_SIGNATURE_CAMPAIGN_ID),'opening',0);
        expect(finalBossFeedback(old,old,'launch',400000)).toBeNull();
    });
});
