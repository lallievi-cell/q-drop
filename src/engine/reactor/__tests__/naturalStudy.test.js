import process from 'node:process';
import {describe,it,expect} from 'vitest';
import {writeFileSync} from 'node:fs';
import {CORE_CONFIGURATIONS} from '../../coreConfigurations';
import {runNaturalStudy,summarizeNaturalStudy,STUDY_POLICIES,STUDY_PROFILES,COMPARISON_MODES,COMPARISON_POLICIES,summarizeLengthComparison,TARGET_STUDY_MODES,GROWTH_PROFILES,summarizeTargetStudy,summarizeBalanceStudy,PILOT_POLICY,INVESTMENT_POLICY,summarizePilotStudy,diagnosePhaseFailures} from '../naturalStudy.js';
import {P14_FINALE_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS} from '../atlas.js';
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

const compare=process.env.QDROP_REACTOR_COMPARE==='1';
describe('M6b7 paired natural campaign diagnostic',()=>{
    it('replays the tactical proxy deterministically and records matched campaign dimensions',()=>{
        const options={seed:'length-smoke-v1',configurationId:'core_standard:equilibrium',policy:'visible-tactical',profile:'starter',comparison:true};
        const rows=COMPARISON_MODES.map(atlasMode=>runNaturalStudy({...options,atlasMode}));
        expect(rows.map(r=>r.length)).toEqual([12,14,16]);
        expect(rows.every(r=>r.actions>0)).toBe(true);
        expect(rows[1]).toEqual(runNaturalStudy({...options,atlasMode:COMPARISON_MODES[1]}));
        const report=summarizeLengthComparison(rows);
        expect(report).toMatchObject({n:3,pairs:1});
        expect(report.cells).toHaveLength(3);expect(report.contrasts).toHaveLength(2);
        expect(()=>summarizeLengthComparison(rows.slice(0,2))).toThrow();
        expect(()=>summarizeLengthComparison([...rows,rows[0]])).toThrow();
        // Missing/blocked evidence is never relabelled as a game loss.
        const blocked=summarizeLengthComparison(rows.map(r=>r.length===14?{...r,status:'blocked',error:'fixture'}:r));
        expect(blocked.cells.find(c=>c.length===14)).toMatchObject({blocked:1,terminal:0,losses:0,victories:0});
        expect(blocked.contrasts.find(c=>c.length===14)).toMatchObject({valid:0,excluded:1,deltaSectors:null});
    },90000);
    it.runIf(compare)('runs paired P12/P14/P16 across every configuration in the selected family',()=>{
        const core=process.env.QDROP_REACTOR_COMPARE_CORE;
        const configs=CORE_CONFIGURATIONS.filter(c=>!core||c.coreId===core);
        const seeds=Math.max(1,Math.min(20,Number(process.env.QDROP_REACTOR_COMPARE_SEEDS)||2)),rows=[];
        const stage=process.env.QDROP_REACTOR_COMPARE_STAGE??'tune';
        expect(['tune','holdout']).toContain(stage);expect(configs.length).toBeGreaterThan(0);
        for(const c of configs)for(const policy of COMPARISON_POLICIES)for(const profile of STUDY_PROFILES)for(let i=0;i<seeds;i++)
            for(const atlasMode of COMPARISON_MODES)rows.push(runNaturalStudy({seed:'length-'+stage+'-v1-'+i,configurationId:c.id,policy,profile,atlasMode,comparison:true}));
        const report=summarizeLengthComparison(rows);
        expect(rows).toHaveLength(configs.length*COMPARISON_POLICIES.length*STUDY_PROFILES.length*seeds*3);
        expect(report.pairs*3).toBe(rows.length);
        writeFileSync('reactor-length-comparison.json',JSON.stringify({stage,core:core??'all',report,rows},null,2));
        console.log('REACTOR_LENGTH_REPORT',JSON.stringify({...report,blocked:report.blocked.map(r=>({seed:r.seed,configurationId:r.configurationId,length:r.length,policy:r.policy,profile:r.profile,phase:r.phase,error:r.error,lastCommand:r.lastCommand}))}));
        expect(rows.every(r=>['lost','victory','blocked'].includes(r.status))).toBe(true);
    },1200000);
});

describe('M6b7b previously blocked natural Caliber cases',()=>{
    // First matched report: nine resolution errors. Re-run precisely these
    // cases, not an easier replacement seed. All must terminate naturally.
    const cases=[
        ['mandrel',12,'visible-tactical',1],['mandrel',14,'visible-tactical',1],['mandrel',16,'visible-tactical',1],
        ['frequency',12,'visible-greedy',0],['frequency',12,'visible-greedy',1],['frequency',14,'visible-greedy',1],
        ['frequency',12,'visible-tactical',1],['frequency',14,'visible-tactical',1],['frequency',16,'visible-tactical',1]
    ];
    it.each(cases)('replays %s P%i %s seed %i without a blocked engine state',(name,length,policy,index)=>{
        const row=runNaturalStudy({seed:'length-tune-v1-'+index,configurationId:'core_caliber:'+name,length,policy,profile:'starter',atlasMode:COMPARISON_MODES[[12,14,16].indexOf(length)],comparison:true});
        expect(row.length).toBe(length);
        expect(['lost','victory'],JSON.stringify({name,length,policy,index,phase:row.phase,error:row.error,command:row.lastCommand})).toContain(row.status);
    },90000);
});

describe('M6b7c paired target curve and permanent preparation',()=>{
    it('runs both immutable P14 arms and requires complete matched pairs',()=>{
        const opts={seed:'target-smoke-v1',configurationId:'core_standard:equilibrium',policy:'visible-greedy',comparison:true};
        const rows=GROWTH_PROFILES.flatMap(profile=>TARGET_STUDY_MODES.map(atlasMode=>runNaturalStudy({...opts,profile,atlasMode})));
        expect(rows.every(r=>['lost','victory'].includes(r.status))).toBe(true);
        const summary=summarizeTargetStudy(rows);
        expect(summary).toMatchObject({n:6,pairs:3,blocked:[]});
        expect(summary.growth).toHaveLength(4);expect(summary.contrasts).toHaveLength(3);
        expect(()=>summarizeTargetStudy(rows.slice(1))).toThrow();
    },90000);
    it.runIf(process.env.QDROP_REACTOR_TARGET==='1')('runs matched P14 target and preparation study',()=>{
        const core=process.env.QDROP_REACTOR_COMPARE_CORE;
        const configs=CORE_CONFIGURATIONS.filter(c=>!core||c.coreId===core);
        const seeds=Math.max(1,Math.min(20,Number(process.env.QDROP_REACTOR_COMPARE_SEEDS)||2)),rows=[];
        const stage=process.env.QDROP_REACTOR_COMPARE_STAGE??'tune';
        expect(['tune','holdout']).toContain(stage);expect(configs.length).toBeGreaterThan(0);
        // Keep the original tune seed pair; compare stronger visible policies.
        for(const c of configs)for(const policy of ['visible-greedy','visible-tactical'])for(const profile of GROWTH_PROFILES)for(let i=0;i<seeds;i++)
            for(const atlasMode of TARGET_STUDY_MODES)rows.push(runNaturalStudy({seed:'length-'+stage+'-v1-'+i,configurationId:c.id,policy,profile,atlasMode,comparison:true}));
        const report=summarizeTargetStudy(rows);
        expect(rows).toHaveLength(configs.length*2*GROWTH_PROFILES.length*seeds*2);
        expect(report.pairs*2).toBe(rows.length);
        writeFileSync('reactor-target-study.json',JSON.stringify({stage,core:core??'all',report,rows},null,2));
        console.log('REACTOR_TARGET_REPORT',JSON.stringify({...report,blocked:report.blocked.map(r=>({seed:r.seed,configurationId:r.configurationId,atlasMode:r.atlasMode,policy:r.policy,profile:r.profile,phase:r.phase,error:r.error,lastCommand:r.lastCommand}))}));
    },1200000);
});

describe('Natural P14 signature candidate',()=>{
    it.runIf(process.env.QDROP_REACTOR_SIGNATURE==='1')('runs current P14 candidate without prepared boards',()=>{
        const rows=[];
        for(const c of CORE_CONFIGURATIONS.filter(c=>c.original))for(const policy of ['visible-greedy','visible-tactical'])for(const profile of GROWTH_PROFILES)for(let i=0;i<2;i++)
            rows.push(runNaturalStudy({seed:'signature-tune-v1-'+i,configurationId:c.id,policy,profile,atlasMode:P14_FINALE_ATLAS,comparison:true}));
        const report={n:rows.length,blocked:rows.filter(r=>r.status==='blocked'),victories:rows.filter(r=>r.status==='victory').length,clears:Array.from({length:14},(_,i)=>rows.filter(r=>r.status!=='blocked'&&r.cleared>=i+1).length),signatureEntries:[5,9,13].map(phase=>rows.filter(r=>r.routeChoices.some(q=>q.phase===phase&&q.type==='transit')).length)};
        expect(rows).toHaveLength(72);
        writeFileSync('reactor-signature-study.json',JSON.stringify({report,rows},null,2));
        console.log('REACTOR_SIGNATURE_REPORT',JSON.stringify(report));
        expect(report.blocked).toEqual([]);
    },600000);
});

describe('Paired late-campaign balance experiment',()=>{
    it('replays a complete pair on a real runtime and rejects incomplete or duplicate reports',()=>{
        const opts={seed:'signature-tune-v1-0',configurationId:'core_standard:equilibrium',policy:'visible-tactical',profile:'prepared',comparison:true};
        const rows=[P14_FINALE_ATLAS,P14_BALANCE_ATLAS].map(atlasMode=>runNaturalStudy({...opts,atlasMode}));
        const report=summarizeBalanceStudy(rows);expect(report).toMatchObject({n:2,pairs:1,validPairs:1,blocked:[]});
        for(let p=1;p<=5;p++)expect(rows[0].phaseOutcomes[p]).toEqual(rows[1].phaseOutcomes[p]);
        expect(()=>summarizeBalanceStudy(rows.slice(1))).toThrow();
        expect(()=>summarizeBalanceStudy([...rows,rows[0]])).toThrow();
    },90000);
    it.runIf(process.env.QDROP_REACTOR_LATE_BALANCE==='1')('compares late curve B on tuning and holdout seeds',()=>{
        const core=process.env.QDROP_REACTOR_COMPARE_CORE;
        const configs=CORE_CONFIGURATIONS.filter(c=>c.original&&(!core||c.coreId===core));
        expect(configs.length).toBeGreaterThan(0);
        const reports={},all=[];
        for(const stage of ['tune','holdout']){
            const rows=[];
            for(const c of configs)for(const policy of ['visible-greedy','visible-tactical'])for(const profile of GROWTH_PROFILES)for(let i=0;i<2;i++)
                for(const atlasMode of [P14_FINALE_ATLAS,P14_BALANCE_ATLAS])rows.push(runNaturalStudy({seed:'signature-'+stage+'-v1-'+i,configurationId:c.id,policy,profile,atlasMode,comparison:true}));
            const report=summarizeBalanceStudy(rows);expect(report.n).toBe(configs.length*24);
            reports[stage]=report;all.push(...rows);
            console.log('REACTOR_LATE_BALANCE_REPORT',JSON.stringify({stage,...report}));
        }
        writeFileSync('reactor-late-balance.json',JSON.stringify({reports,rows:all},null,2));
        for(const report of Object.values(reports))expect(report.blocked).toEqual([]);
    },1200000);
});

describe('Exact Caliber holdout P9 regression',()=>{
    it('replays the discovered resolution block and reports its underlying guard',()=>{
        const row=runNaturalStudy({seed:'signature-holdout-v1-0',configurationId:'core_caliber:mandrel',policy:'visible-tactical',profile:'prepared',atlasMode:P14_BALANCE_ATLAS,comparison:true});
        expect(['lost','victory'],JSON.stringify({phase:row.phase,error:row.error,detail:row.resolutionDetail,lastCommand:row.lastCommand})).toContain(row.status);
    },90000);
});

describe('Synergy D matched natural market experiment',()=>{
    const modes=[P14_POWER_ATLAS,P14_SYNERGY_ATLAS],summary=rows=>summarizeBalanceStudy(rows,{modes,version:'reactor-p14-synergy-d-study-v1'});
    it('terminates both immutable candidates without prepared board state',()=>{
        const opts={seed:'synergy-smoke-v1',configurationId:'core_standard:equilibrium',policy:'visible-greedy',profile:'starter',comparison:true};
        const rows=modes.map(atlasMode=>runNaturalStudy({...opts,atlasMode}));
        expect(summary(rows)).toMatchObject({n:2,pairs:1,validPairs:1,blocked:[]});
        expect(rows[0].phaseOutcomes[1]).toEqual(rows[1].phaseOutcomes[1]);
    },90000);
    it.runIf(process.env.QDROP_REACTOR_SYNERGY==='1')('compares synergy stock against power C',()=>{
        const configs=CORE_CONFIGURATIONS.filter(c=>c.original),reports={},all=[];
        for(const stage of ['tune','holdout']){
            const rows=[];
            for(const c of configs)for(const policy of ['visible-greedy','visible-tactical'])for(const profile of GROWTH_PROFILES)for(const atlasMode of modes)
                rows.push(runNaturalStudy({seed:'synergy-'+stage+'-v1-0',configurationId:c.id,policy,profile,atlasMode,comparison:true}));
            reports[stage]=summary(rows);expect(rows).toHaveLength(72);all.push(...rows);
            console.log('REACTOR_SYNERGY_REPORT',JSON.stringify({stage,...reports[stage]}));
        }
        writeFileSync('reactor-synergy-study.json',JSON.stringify({reports,rows:all},null,2));
        for(const report of Object.values(reports))expect(report.blocked).toEqual([]);
    },1200000);
});

describe('Visible first-wave pilot diagnostic',()=>{
    const policies=['visible-tactical',PILOT_POLICY];
    it('replays a natural matched pair deterministically without prepared boards',()=>{
        const opts={seed:'pilot-smoke-v1',configurationId:'core_standard:equilibrium',profile:'starter',atlasMode:P14_SYNERGY_ATLAS,comparison:true};
        const rows=policies.map(policy=>runNaturalStudy({...opts,policy}));
        expect(summarizePilotStudy(rows)).toMatchObject({n:2,pairs:1,validPairs:1,blocked:[]});
        expect(runNaturalStudy({...opts,policy:PILOT_POLICY})).toEqual(rows[1]);
        expect(()=>summarizePilotStudy(rows.slice(1))).toThrow();
    },90000);
    it.runIf(process.env.QDROP_REACTOR_VISIBLE_PILOT==='1')('compares visible first wave pilot to tactical baseline',()=>{
        const rows=[],configs=CORE_CONFIGURATIONS.filter(c=>c.original);
        for(const c of configs)for(const profile of GROWTH_PROFILES)for(const seed of ['pilot-tune-v1-0','pilot-holdout-v1-0'])for(const policy of policies)
            rows.push(runNaturalStudy({seed,configurationId:c.id,profile,policy,atlasMode:P14_SYNERGY_ATLAS,comparison:true}));
        const reports=Object.fromEntries(['tune','holdout'].map(stage=>[stage,summarizePilotStudy(rows.filter(r=>r.seed.includes('-'+stage+'-')))]));
        expect(rows).toHaveLength(72);
        for(const [stage,report] of Object.entries(reports))console.log('REACTOR_VISIBLE_PILOT_REPORT',JSON.stringify({stage,...report}));
        writeFileSync('reactor-visible-pilot.json',JSON.stringify({reports,rows},null,2));
        for(const report of Object.values(reports))expect(report.blocked).toEqual([]);
    },1200000);
});

describe('Visible pilot fusion contract and phase loss accounting',()=>{
    it('does not count blocked runs as player losses, and uses conditional clear rates',()=>{
        const phaseOutcomes={2:{reason:'energy',score:1800,target:2000,energy:0,occupancy:10,wallCount:1,normalCount:1,rareCount:0,finalBreaks:0}};
        const rows=[{status:'lost',phase:2,cleared:1,phaseOutcomes},{status:'blocked',phase:2,cleared:1},{status:'victory',phase:14,cleared:14}];
        const result=diagnosePhaseFailures(rows);
        expect(result[0]).toMatchObject({entered:2,cleared:2,clearRate:1});
        expect(result[1]).toMatchObject({entered:2,cleared:1,failed:1,clearRate:.5,causes:{energy:1,grid:0,'shield-failed':0},nearMisses:1,meanTargetRatio:.9});
        expect(result[2]).toMatchObject({entered:1,cleared:1,failed:0,meanTargetRatio:null});
        expect(()=>diagnosePhaseFailures([{status:'lost',phase:2,cleared:1,phaseOutcomes:{}}])).toThrow();
    });
});

describe('Natural manual-rotation transaction regression',()=>{
    it('replays the exact P4 pilot drift failure without an invalid initial rotation command',()=>{
        const row=runNaturalStudy({seed:'pilot-tune-v1-0',configurationId:'core_standard:equilibrium',profile:'starter',atlasMode:P14_SYNERGY_ATLAS,policy:PILOT_POLICY,comparison:true});
        expect(['lost','victory'],JSON.stringify({phase:row.phase,error:row.error,lastCommand:row.lastCommand})).toContain(row.status);
    },90000);
});

describe('Ascent E capacity growth comparison',()=>{
    const modes=[P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS],summarize=rows=>summarizeBalanceStudy(rows,{modes,version:'reactor-p14-ascent-e-study-v1'});
    it('terminates both candidates with unchanged first sector',()=>{
        const opts={seed:'ascent-smoke-v1',configurationId:'core_standard:equilibrium',policy:PILOT_POLICY,profile:'starter',comparison:true};
        const rows=modes.map(atlasMode=>runNaturalStudy({...opts,atlasMode}));
        expect(summarize(rows)).toMatchObject({n:2,pairs:1,validPairs:1,blocked:[]});
        for(const phase of [1,2,3])expect(rows[0].phaseOutcomes[phase]).toEqual(rows[1].phaseOutcomes[phase]);
    },90000);
    it.runIf(process.env.QDROP_REACTOR_ASCENT==='1')('compares earned encounter capacity against synergy D',()=>{
        const configs=CORE_CONFIGURATIONS.filter(c=>c.original),reports={},all=[];
        for(const stage of ['tune','holdout']){
            const rows=[];
            for(const c of configs)for(const policy of ['visible-tactical',PILOT_POLICY])for(const profile of GROWTH_PROFILES)for(const atlasMode of modes)
                rows.push(runNaturalStudy({seed:'ascent-'+stage+'-v1-0',configurationId:c.id,policy,profile,atlasMode,comparison:true}));
            reports[stage]=summarize(rows);expect(rows).toHaveLength(72);all.push(...rows);
            console.log('REACTOR_ASCENT_REPORT',JSON.stringify({stage,...reports[stage]}));
        }
        writeFileSync('reactor-ascent-study.json',JSON.stringify({reports,rows:all},null,2));
        for(const report of Object.values(reports))expect(report.blocked).toEqual([]);
    },1200000);
});

describe('Ascent E visible investment policy',()=>{
    const policies=[PILOT_POLICY,INVESTMENT_POLICY],summarize=rows=>summarizePilotStudy(rows,{policies,atlasMode:P14_ASCENT_ATLAS,version:'reactor-visible-investment-study-v1'});
    it('matches a real runtime pair with committed gold evidence',()=>{
        const opts={seed:'ascent-holdout-v1-0',configurationId:'core_standard:equilibrium',profile:'prepared',atlasMode:P14_ASCENT_ATLAS,comparison:true};
        const rows=policies.map(policy=>runNaturalStudy({...opts,policy}));
        expect(summarize(rows)).toMatchObject({n:2,pairs:1,validPairs:1,blocked:[]});
        for(const row of rows)expect(row.investmentActions.every(a=>a.cost>=0&&a.walletAfter>=0)).toBe(true);
        expect(rows[1].investmentActions.filter(a=>a.kind==='reroll').every(a=>a.cost===10)).toBe(true);
        expect(()=>summarize(rows.slice(1))).toThrow();
    },90000);
    it.runIf(process.env.QDROP_REACTOR_INVESTMENT==='1')('compares deliberate investment against first wave pilot',()=>{
        const configs=CORE_CONFIGURATIONS.filter(c=>c.original),rows=[];
        for(const c of configs)for(const profile of GROWTH_PROFILES)for(const seed of ['investment-tune-v1-0','investment-holdout-v1-0'])for(const policy of policies)
            rows.push(runNaturalStudy({seed,configurationId:c.id,profile,policy,atlasMode:P14_ASCENT_ATLAS,comparison:true}));
        const reports=Object.fromEntries(['tune','holdout'].map(stage=>[stage,summarize(rows.filter(r=>r.seed.includes('-'+stage+'-')))]));
        expect(rows).toHaveLength(72);
        for(const [stage,report] of Object.entries(reports))console.log('REACTOR_INVESTMENT_REPORT',JSON.stringify({stage,...report}));
        writeFileSync('reactor-investment-study.json',JSON.stringify({reports,rows},null,2));
        for(const report of Object.values(reports))expect(report.blocked).toEqual([]);
    },1200000);
});

describe('Committed entry pressure evidence',()=>{
    it('distinguishes an opening loss, a crowded inherited board and a later grid loss',()=>{
        const rows=[{phase:2,entry:{occupied:25,openLanes:0},launches:0},{phase:2,entry:{occupied:22,openLanes:2},launches:5},{phase:2,entry:{occupied:10,openLanes:4},launches:15}].map(({phase,entry,launches})=>({
            status:'lost',phase,cleared:1,entryPressure:{1:{occupied:1,openLanes:5},2:entry},
            phaseOutcomes:{2:{reason:'grid',score:900,target:2000,energy:3,occupancy:25,wallCount:4,normalCount:2,rareCount:0,finalBreaks:0,terminalPressure:{launches}}}
        }));
        expect(diagnosePhaseFailures(rows)[1]).toMatchObject({entered:3,entryEvidence:3,meanEntryOccupancy:19,gridLossOrigins:{opening:1,'crowded-entry':1,developed:1,unknown:0}});
    });
});
