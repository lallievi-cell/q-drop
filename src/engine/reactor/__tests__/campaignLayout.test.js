import {describe,it,expect} from 'vitest';
import {campaignLayout,CAMPAIGN_LENGTHS,PREFERRED_CAMPAIGN_LENGTH,referenceBoss,referencePreviousBosses} from '../campaignLayout.js';
import {TARGETS,canonicalBudget,baseGold} from '../rules.js';
describe('Versioned comparison schedules',()=>{
    it('preserves every existing P12 target, boss, budget and gold anchor',()=>{
        const baseline=campaignLayout(12);expect(baseline.playable).toBe(true);
        expect(baseline.bossPhases).toEqual([3,6,9,12]);
        for(const p of baseline.phases){
            expect(p.target).toBe(TARGETS[p.phase]);expect(p.canonicalEnergy).toBe(canonicalBudget(p.phase));expect(p.baseGold).toBe(baseGold(p.phase));
            expect(referenceBoss(p.phase)).toBe(p.boss);expect(referencePreviousBosses(p.phase)).toEqual([3,6,9,12].filter(x=>x<p.phase));
        }
    });
    it('adds encounters between anchors without shifting early bosses in preferred P14',()=>{
        expect(PREFERRED_CAMPAIGN_LENGTH).toBe(14);
        const plan=campaignLayout(14);expect(plan.bossPhases).toEqual([3,6,10,14]);expect(plan.masteryCheckpoint).toBe(6);
        expect(plan.phases.filter(p=>p.inserted).map(p=>p.phase)).toEqual([9,13]);
        expect(plan.ordinaryShops).toBe(10);expect(plan.playable).toBe(false);
        expect(plan.phases.slice(0,6)).toEqual(campaignLayout(12).phases.slice(0,6));
    });
    it('keeps four unique boss milestones, monotone targets and identical endpoint anchors in all candidates',()=>{
        const base=campaignLayout(12);
        for(const length of CAMPAIGN_LENGTHS){
            const plan=campaignLayout(length);expect(plan.phases.length).toBe(length);expect(plan.rareDrafts).toBe(4);
            expect(plan.phases.filter(p=>!p.inserted).map(p=>p.target)).toEqual(base.phases.map(p=>p.target));
            expect(plan.phases.filter(p=>p.boss).map(p=>[p.target,p.photonicEnergy,p.photonicMultiplier])).toEqual(base.phases.filter(p=>p.boss).map(p=>[p.target,p.photonicEnergy,p.photonicMultiplier]));
            expect(plan.phases.every((p,i)=>!i||p.target>plan.phases[i-1].target)).toBe(true);
        }
        expect(campaignLayout(16).bossPhases).toEqual([4,8,12,16]);expect(campaignLayout(16).masteryCheckpoint).toBe(8);expect(campaignLayout(16).ordinaryShops).toBe(12);
        expect(()=>campaignLayout(15)).toThrow();
    });
});
