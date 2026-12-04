import {describe,it,expect} from 'vitest';
import {emptyConfigurationProgress,reconcileConfigurationProgress,normalizeConfigurationProgress} from '../configurationProgress';
import {createMasteryRun,recordMasteryEvent} from '../mastery';
describe('configuration records',()=>{
    const loadout={coreId:'core_standard',configurationId:'core_standard:synthesis',rulesVersion:1,mode:'random'};
    it('does not count manual, daily, tutorial, legacy, locked-to-another-core or ineligible snapshots',()=>{
        const p=emptyConfigurationProgress(),r=createMasteryRun('core_standard','a',true);
        for(const mode of ['manual','daily','tutorial','legacy'])expect(reconcileConfigurationProgress(p,{...loadout,mode},r)).toBe(p);
        expect(reconcileConfigurationProgress(p,loadout,{...r,eligible:false})).toBe(p);
        expect(reconcileConfigurationProgress(p,loadout,{...r,coreId:'core_caliber'})).toBe(p);
    });
    it('handles repeated, older, switched and terminal snapshots without double counting',()=>{
        const p=emptyConfigurationProgress(),r=createMasteryRun('core_standard','a',true);
        let next=reconcileConfigurationProgress(p,loadout,r);
        expect(reconcileConfigurationProgress(next,loadout,r)).toBe(next);
        expect(reconcileConfigurationProgress(next,{...loadout,configurationId:'core_standard:resonance'},r)).toBe(next);
        const phase=recordMasteryEvent(r,{type:'phase',phase:3,score:1000});
        next=reconcileConfigurationProgress(next,loadout,phase);
        expect(reconcileConfigurationProgress(next,loadout,r)).toBe(next);
        const end=recordMasteryEvent(phase,{type:'finish',score:1100});
        next=reconcileConfigurationProgress(next,loadout,end);
        expect(reconcileConfigurationProgress(next,loadout,end)).toBe(next);
        expect(next.records[loadout.configurationId]).toEqual({runsStarted:1,runsCompleted:1,bestPhase:3,bestScore:1100});
        expect(normalizeConfigurationProgress(next)).toEqual(next);
    });
});
