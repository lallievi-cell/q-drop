import process from 'node:process';
import {describe,it,expect} from 'vitest';
import {writeFileSync} from 'node:fs';
import {CORE_CONFIGURATIONS} from '../../coreConfigurations';
import {runNaturalStudy,summarizeNaturalStudy,STUDY_POLICIES,STUDY_PROFILES} from '../naturalStudy.js';
const full=process.env.QDROP_REACTOR_NATURAL==='1';
describe('Natural P12 runtime diagnostic',()=>{
    it('replays a paired visible-policy seed deterministically with no prepared state',()=>{
        const options={seed:'natural-replay-v1',configurationId:'core_standard:equilibrium',policy:'visible-greedy',profile:'starter'};
        const a=runNaturalStudy(options),b=runNaturalStudy(options);
        expect(a).toEqual(b);expect(a.actions).toBeGreaterThan(0);
        // Explicitly classify a blocked engine state; never count it as a loss.
        expect(['lost','victory','blocked']).toContain(a.status);
    },60000);
    it.runIf(full)('runs all six base families across both profile and policy strata',()=>{
        const configs=CORE_CONFIGURATIONS.filter(c=>c.original),rows=[];
        const seeds=Math.max(1,Math.min(20,Number(process.env.QDROP_REACTOR_SEEDS)||3));
        for(const c of configs)for(const policy of STUDY_POLICIES)for(const profile of STUDY_PROFILES)for(let i=0;i<seeds;i++)
            rows.push(runNaturalStudy({seed:'natural-tune-v1-'+i,configurationId:c.id,policy,profile}));
        const report=summarizeNaturalStudy(rows);
        writeFileSync('reactor-natural-study.json',JSON.stringify({report,rows},null,2));
        console.log('REACTOR_NATURAL_REPORT',JSON.stringify(report));
        expect(rows).toHaveLength(configs.length*STUDY_POLICIES.length*STUDY_PROFILES.length*seeds);
        // This is a diagnostic study, not a release gate yet. Preserve
        // blocked runs and their exact command/error for the next repair.
        expect(rows.every(r=>['lost','victory','blocked'].includes(r.status))).toBe(true);
    },600000);
});
