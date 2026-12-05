import process from 'node:process';
import {describe,it,expect} from 'vitest';
import {writeFileSync} from 'node:fs';
import {CAREER_ARMS,CAREER_CONFIGS,LATE_CAREER_ARMS,LATE_CAREER_MODES,POWER_CAREER_MODES,LOGISTICS_ARMS,STRATEGY_ARMS,ASCENT_CAREER_ARMS,ASCENT_CAREER_STAGES,summarizeAscentCareers,summarizeEarnedOaths,runCareerStudy,summarizeCareers,summarizeLateCareers,summarizeStrategies} from '../careerStudy.js';
import {P14_TARGET_ATLAS,P14_GROWTH_ATLAS,P14_ASCENT_ATLAS} from '../atlas.js';
import {INVESTMENT_POLICY} from '../naturalStudy.js';
describe('Natural repeated expedition progression',()=>{
    it('starts fresh, claims only real receipts and compares actual affordable purchases',async()=>{
        const opts={sequence:0,configurationId:CAREER_CONFIGS[0],policy:'visible-greedy',runs:3};
        const careers=[];
        for(const arm of CAREER_ARMS)careers.push(await runCareerStudy({...opts,arm}));
        expect(careers.every(c=>!c.error&&c.completed===3),JSON.stringify(careers.map(c=>({arm:c.arm,error:c.error,completed:c.completed})))).toBe(true);
        for(const c of careers){
            expect(c.rows[0].balanceBefore).toBe(0);
            expect(c.rows[0].preparation).toBe('none');
            expect(c.rows[0].unlockedAtStart).toEqual([]);
            for(const r of c.rows)expect(r.totalEarned-r.totalSpent).toBe(r.balanceAfter);
        }
        expect(careers[0].rows.every(r=>r.totalSpent===0&&r.ownedAfter.length===0)).toBe(true);
        expect(careers[1].rows.some(r=>r.metaPurchases.length>0)).toBe(true);
        expect(careers[1].rows[0].cleared).toBe(careers[0].rows[0].cleared);
        expect(careers[2].rows[0].cleared).toBe(careers[0].rows[0].cleared);
        expect(summarizeCareers(careers)).toMatchObject({careers:3,pairs:1,runs:9,blocked:[]});
        expect(()=>summarizeCareers(careers.slice(1))).toThrow();
    },90000);
    it.runIf(process.env.QDROP_REACTOR_CAREER==='1')('compares career spending policies on matched seed sequences',async()=>{
        const configurations=CAREER_CONFIGS.filter(c=>!process.env.QDROP_REACTOR_CAREER_CORE||c.startsWith(process.env.QDROP_REACTOR_CAREER_CORE+':'));
        const careers=[];
        expect(configurations.length).toBeGreaterThan(0);
        for(const configurationId of configurations)for(const policy of ['visible-greedy','visible-tactical','random-legal'])for(let sequence=0;sequence<3;sequence++)for(const arm of CAREER_ARMS)
            careers.push(await runCareerStudy({sequence,configurationId,policy,arm,runs:8}));
        const report=summarizeCareers(careers);
        expect(report.careers).toBe(configurations.length*27);
        writeFileSync('reactor-career-study.json',JSON.stringify({report,careers},null,2));
        console.log('REACTOR_CAREER_REPORT',JSON.stringify(report));
        expect(report.blocked).toEqual([]);
    },1200000);
});

describe('Sustained battery experiment, earned rights only',()=>{
    it('replays a new career with no changes to unprepared runs and preserves first expedition outcomes',async()=>{
        const opts={sequence:0,configurationId:CAREER_CONFIGS[0],policy:'visible-greedy',runs:3};
        const base=await runCareerStudy({...opts,arm:'save',atlasMode:P14_TARGET_ATLAS});
        const candidate=await runCareerStudy({...opts,arm:'save',atlasMode:P14_GROWTH_ATLAS});
        const earned=await runCareerStudy({...opts,arm:'battery-first',atlasMode:P14_GROWTH_ATLAS});
        for(const c of [base,candidate,earned])expect(c).toMatchObject({completed:3,error:null});
        expect(candidate.rows.map(r=>[r.cleared,r.score,r.paidLaunches,r.receiptFragments])).toEqual(base.rows.map(r=>[r.cleared,r.score,r.paidLaunches,r.receiptFragments]));
        expect(earned.rows[0].cleared).toBe(base.rows[0].cleared);
        expect(earned.rows[0].preparation).toBe('none');
        expect(earned.rows.some(r=>r.preparation!=='none')).toBe(true);
    },90000);
    it.runIf(process.env.QDROP_REACTOR_GROWTH==='1')('compares sustained battery careers on matched seed sequences',async()=>{
        const configurations=CAREER_CONFIGS.filter(c=>!process.env.QDROP_REACTOR_CAREER_CORE||c.startsWith(process.env.QDROP_REACTOR_CAREER_CORE+':'));
        const careers=[];
        expect(configurations.length).toBeGreaterThan(0);
        for(const configurationId of configurations)for(const policy of ['visible-greedy','visible-tactical','random-legal'])for(let sequence=0;sequence<3;sequence++)for(const arm of CAREER_ARMS)
            careers.push(await runCareerStudy({sequence,configurationId,policy,arm,runs:8,atlasMode:P14_GROWTH_ATLAS}));
        const report=summarizeCareers(careers);
        expect(report.careers).toBe(configurations.length*27);
        writeFileSync('reactor-growth-study.json',JSON.stringify({report,careers},null,2));
        console.log('REACTOR_GROWTH_REPORT',JSON.stringify(report));
        expect(report.blocked).toEqual([]);
    },1200000);
});

describe('Current P14 permanent growth isolation',()=>{
    it('isolates earned research and battery rights, with unchanged first run',async()=>{
        const opts={sequence:0,configurationId:CAREER_CONFIGS[0],policy:'visible-greedy',runs:2,stage:'late-tune'};
        const careers=[];
        for(const atlasMode of LATE_CAREER_MODES)for(const arm of LATE_CAREER_ARMS)
            careers.push(await runCareerStudy({...opts,atlasMode,arm}));
        expect(careers.every(c=>!c.error&&c.completed===2),JSON.stringify(careers.map(c=>({arm:c.arm,mode:c.atlasMode,error:c.error})))).toBe(true);
        for(const atlasMode of LATE_CAREER_MODES){
            const rows=careers.filter(c=>c.atlasMode===atlasMode);
            const first=rows[0].rows[0];
            for(const c of rows){
                expect(c.rows[0]).toMatchObject({cleared:first.cleared,score:first.score,preparation:'none',unlockedAtStart:[]});
                for(const r of c.rows){
                    expect(r.totalEarned-r.totalSpent).toBe(r.balanceAfter);
                    if(c.arm==='battery-only'){expect(r.unlockedAtStart).toEqual([]);expect(r.metaPurchases.every(p=>p.id.startsWith('prep_energy_'))).toBe(true);}
                    if(c.arm==='research-only'){expect(r.preparation).toBe('none');expect(r.metaPurchases.every(p=>!p.id.startsWith('prep_'))).toBe(true);}
                }
            }
        }
        expect(summarizeLateCareers(careers)).toMatchObject({careers:10,runs:20,blocked:[]});
        expect(()=>summarizeLateCareers(careers.slice(1))).toThrow();
    },90000);
    it.runIf(process.env.QDROP_REACTOR_LATE_CAREER==='1')('compares isolated late career progression arms',async()=>{
        const configs=CAREER_CONFIGS.filter(c=>!process.env.QDROP_REACTOR_CAREER_CORE||c.startsWith(process.env.QDROP_REACTOR_CAREER_CORE+':'));
        expect(configs.length).toBeGreaterThan(0);
        const careers=[];
        for(const configurationId of configs)for(const policy of ['visible-greedy','visible-tactical'])for(let sequence=0;sequence<2;sequence++)
            for(const atlasMode of LATE_CAREER_MODES)for(const arm of LATE_CAREER_ARMS)
                careers.push(await runCareerStudy({sequence,configurationId,policy,arm,runs:6,atlasMode,stage:'late-tune'}));
        const report=summarizeLateCareers(careers);
        expect(report.careers).toBe(configs.length*40);
        writeFileSync('reactor-late-career.json',JSON.stringify({report,careers},null,2));
        console.log('REACTOR_LATE_CAREER_REPORT',JSON.stringify(report));
        expect(report.blocked).toEqual([]);
        expect(report.runs).toBe(configs.length*240);
    },1200000);
});

describe('Power C earned battery scaling, matched against Balance B',()=>{
    it('keeps unprepared careers identical across both power identities',async()=>{
        const opts={sequence:0,configurationId:CAREER_CONFIGS[0],policy:'visible-greedy',runs:2,stage:'power-tune',arm:'save'};
        const a=await runCareerStudy({...opts,atlasMode:POWER_CAREER_MODES[0]}),b=await runCareerStudy({...opts,atlasMode:POWER_CAREER_MODES[1]});
        expect(a.error).toBeNull();expect(b.error).toBeNull();expect(a.completed).toBe(2);expect(b.completed).toBe(2);
        expect(a.rows.map(r=>[r.cleared,r.score,r.paidLaunches,r.totalEarned])).toEqual(b.rows.map(r=>[r.cleared,r.score,r.paidLaunches,r.totalEarned]));
    },90000);
    it.runIf(process.env.QDROP_REACTOR_POWER_CAREER==='1')('compares power C earned growth',async()=>{
        const configs=CAREER_CONFIGS.filter(c=>!process.env.QDROP_REACTOR_CAREER_CORE||c.startsWith(process.env.QDROP_REACTOR_CAREER_CORE+':'));
        const careers=[];
        for(const configurationId of configs)for(const policy of ['visible-greedy','visible-tactical'])for(let sequence=0;sequence<2;sequence++)
            for(const atlasMode of POWER_CAREER_MODES)for(const arm of LATE_CAREER_ARMS)
                careers.push(await runCareerStudy({sequence,configurationId,policy,arm,runs:6,atlasMode,stage:'power-tune'}));
        const report=summarizeLateCareers(careers,{campaignModes:POWER_CAREER_MODES,stage:'power-tune'});
        expect(report.careers).toBe(configs.length*40);expect(report.runs).toBe(configs.length*240);
        writeFileSync('reactor-power-career.json',JSON.stringify({report,careers},null,2));
        console.log('REACTOR_POWER_CAREER_REPORT',JSON.stringify(report));expect(report.blocked).toEqual([]);
    },1200000);
});

describe('Logistics progression versus energy on Power C',()=>{
    it('uses only earned logistics tiers and never equips them together with batteries',async()=>{
        const opts={sequence:0,configurationId:CAREER_CONFIGS[0],policy:'visible-greedy',runs:3,stage:'logistics-tune',atlasMode:POWER_CAREER_MODES[1]};
        const careers=[];
        for(const arm of LOGISTICS_ARMS)careers.push(await runCareerStudy({...opts,arm}));
        expect(careers.every(c=>!c.error&&c.completed===3),JSON.stringify(careers.map(c=>({arm:c.arm,error:c.error})))).toBe(true);
        const first=careers[0].rows[0];
        for(const c of careers){expect(c.rows[0]).toMatchObject({cleared:first.cleared,score:first.score,preparation:'none'});}
        const logistics=careers.find(c=>c.arm==='logistics-only');
        expect(logistics.rows.some(r=>r.preparation.startsWith('prep_supply'))).toBe(true);
        expect(logistics.rows.every(r=>r.unlockedAtStart.length===0&&r.metaPurchases.every(p=>p.id.startsWith('prep_supply')))).toBe(true);
        expect(summarizeCareers(careers,LOGISTICS_ARMS)).toMatchObject({careers:4,runs:12,blocked:[]});
    },90000);
    it.runIf(process.env.QDROP_REACTOR_LOGISTICS_CAREER==='1')('compares logistics career arms',async()=>{
        const configs=CAREER_CONFIGS.filter(c=>!process.env.QDROP_REACTOR_CAREER_CORE||c.startsWith(process.env.QDROP_REACTOR_CAREER_CORE+':'));
        const careers=[];
        for(const configurationId of configs)for(const policy of ['visible-greedy','visible-tactical'])for(let sequence=0;sequence<2;sequence++)for(const arm of LOGISTICS_ARMS)
            careers.push(await runCareerStudy({sequence,configurationId,policy,arm,runs:6,atlasMode:POWER_CAREER_MODES[1],stage:'logistics-tune'}));
        const report=summarizeCareers(careers,LOGISTICS_ARMS);
        expect(report.careers).toBe(configs.length*16);expect(report.runs).toBe(configs.length*96);
        writeFileSync('reactor-logistics-career.json',JSON.stringify({report,careers},null,2));
        console.log('REACTOR_LOGISTICS_CAREER_REPORT',JSON.stringify(report));expect(report.blocked).toEqual([]);
    },1200000);
});

describe('Matched exclusive progression strategies',()=>{
    it('compares earned paths on identical initial expeditions',async()=>{
        const opts={sequence:0,configurationId:CAREER_CONFIGS[0],policy:'visible-greedy',runs:3,stage:'strategy-tune',atlasMode:POWER_CAREER_MODES[1]};
        const careers=[];
        for(const arm of STRATEGY_ARMS)careers.push(await runCareerStudy({...opts,arm}));
        expect(careers.every(c=>!c.error&&c.completed===3),JSON.stringify(careers.map(c=>({arm:c.arm,error:c.error})))).toBe(true);
        const first=careers[0].rows[0];
        for(const c of careers)expect(c.rows[0]).toMatchObject({cleared:first.cleared,score:first.score,preparation:'none'});
        const control=careers.find(c=>c.arm==='control-only');
        expect(control.rows.some(r=>r.preparation.startsWith('prep_control'))).toBe(true);
        expect(control.rows.every(r=>r.unlockedAtStart.length===0&&r.metaPurchases.every(p=>p.id.startsWith('prep_control')))).toBe(true);
        expect(summarizeStrategies(careers)).toMatchObject({careers:7,runs:21,blocked:[],completeGroups:1});
        expect(()=>summarizeStrategies(careers.slice(1))).toThrow();
    },90000);
    it.runIf(process.env.QDROP_REACTOR_STRATEGIES==='1')('compares three permanent preparation branches',async()=>{
        const configs=CAREER_CONFIGS.filter(c=>!process.env.QDROP_REACTOR_CAREER_CORE||c.startsWith(process.env.QDROP_REACTOR_CAREER_CORE+':'));
        expect(configs.length).toBeGreaterThan(0);const careers=[];
        for(const configurationId of configs)for(const policy of ['visible-greedy','visible-tactical'])for(let sequence=0;sequence<2;sequence++)for(const arm of STRATEGY_ARMS)
            careers.push(await runCareerStudy({sequence,configurationId,policy,arm,runs:6,atlasMode:POWER_CAREER_MODES[1],stage:'strategy-tune'}));
        const report=summarizeStrategies(careers);
        expect(report.careers).toBe(configs.length*28);expect(report.runs).toBe(configs.length*168);
        writeFileSync('reactor-strategy-career.json',JSON.stringify({report,careers},null,2));
        console.log('REACTOR_STRATEGY_CAREER_REPORT',JSON.stringify(report));expect(report.blocked).toEqual([]);
    },1200000);
});

describe('Ascent E earned progression careers',()=>{
    it('compares identical first runs and authentic exclusive preparations',async()=>{
        const opts={sequence:0,configurationId:CAREER_CONFIGS[0],policy:INVESTMENT_POLICY,runs:2,stage:ASCENT_CAREER_STAGES[0],atlasMode:P14_ASCENT_ATLAS};
        const careers=[];
        for(const arm of ASCENT_CAREER_ARMS)careers.push(await runCareerStudy({...opts,arm}));
        expect(careers.every(c=>!c.error&&c.completed===2),JSON.stringify(careers.map(c=>({arm:c.arm,error:c.error})))).toBe(true);
        const first=careers[0].rows[0];
        for(const c of careers){
            expect(c.rows[0]).toMatchObject({cleared:first.cleared,score:first.score,preparation:'none',unlockedAtStart:[]});
            for(const r of c.rows)expect(r.totalEarned-r.totalSpent).toBe(r.balanceAfter);
        }
        expect(summarizeAscentCareers(careers)[opts.stage]).toMatchObject({careers:4,runs:8,completeGroups:1,blocked:[]});
        expect(()=>summarizeAscentCareers(careers.slice(1))).toThrow();
    },90000);
    it.runIf(process.env.QDROP_REACTOR_ASCENT_CAREER==='1')('compares earned Ascent careers with deliberate investment',async()=>{
        const configs=CAREER_CONFIGS.filter(c=>!process.env.QDROP_REACTOR_CAREER_CORE||c.startsWith(process.env.QDROP_REACTOR_CAREER_CORE+':'));
        expect(configs.length).toBeGreaterThan(0);
        const careers=[];
        for(const configurationId of configs)for(const stage of ASCENT_CAREER_STAGES)for(const arm of ASCENT_CAREER_ARMS)
            careers.push(await runCareerStudy({sequence:0,configurationId,policy:INVESTMENT_POLICY,arm,runs:6,atlasMode:P14_ASCENT_ATLAS,stage}));
        const reports=summarizeAscentCareers(careers);
        writeFileSync('reactor-ascent-career.json',JSON.stringify({reports,careers},null,2));
        for(const [stage,report] of Object.entries(reports)){
            console.log('REACTOR_ASCENT_CAREER_REPORT',JSON.stringify({stage,...report}));
            expect(report.blocked).toEqual([]);expect(report.runs).toBe(configs.length*24);
        }
    },1200000);
});

describe('Natural earned endgame comparisons',()=>{
    it.runIf(process.env.QDROP_REACTOR_EARNED_OATHS==='1')('compares all five campaigns from naturally victorious careers',async()=>{
        // Predeclared historical winners: no synthetic unlock or prepared
        // board. Re-earn the original victories before using independent seeds.
        const cells=[
            ['core_standard:equilibrium','ascent-career-tune','battery-first'],
            ['core_caliber:mandrel','ascent-career-tune','battery-first'],
            ['core_caliber:mandrel','ascent-career-tune','control-first'],
            ['core_caliber:mandrel','ascent-career-holdout','save'],
            ['core_cartographer:tracker','ascent-career-holdout','control-first']
        ],careers=[];
        for(const [configurationId,stage,arm] of cells)
            careers.push(await runCareerStudy({sequence:0,configurationId,stage,arm,policy:INVESTMENT_POLICY,runs:6,atlasMode:P14_ASCENT_ATLAS,oathStudy:true}));
        expect(careers.every(c=>!c.error),JSON.stringify(careers.map(c=>({configurationId:c.configurationId,arm:c.arm,error:c.error})))).toBe(true);
        const report=summarizeEarnedOaths(careers);
        console.log('REACTOR_EARNED_OATH_REPORT',JSON.stringify(report));
        writeFileSync('reactor-earned-oaths.json',JSON.stringify({report,careers},null,2));
        expect(report.eligible).toBe(5);
        for(const stage of report.stages){expect(stage.n).toBe(25);expect(stage.validGroups).toBe(5);expect(stage.blocked).toEqual([]);}
    },1200000);
});

import {summarizeEarnedEcho,summarizeEchoComparison,summarizeEchoHoldout} from '../echoStudy.js';
describe('Natural earned Echo continuation',()=>{
    it.runIf(process.env.QDROP_REACTOR_EARNED_ECHO==='1')('continues genuine Ascent victories through Echo',async()=>{
        const cells=[
            ['core_standard:equilibrium','ascent-career-tune','battery-first'],
            ['core_caliber:mandrel','ascent-career-tune','battery-first'],
            ['core_caliber:mandrel','ascent-career-tune','control-first'],
            ['core_caliber:mandrel','ascent-career-holdout','save'],
            ['core_cartographer:tracker','ascent-career-holdout','control-first']
        ],careers=[];
        for(const [configurationId,stage,arm] of cells)
            careers.push(await runCareerStudy({sequence:0,configurationId,stage,arm,policy:INVESTMENT_POLICY,runs:6,atlasMode:P14_ASCENT_ATLAS,echoStudy:'comparison'}));
        expect(careers.every(c=>!c.error)).toBe(true);
        const report=summarizeEarnedEcho(careers);
        console.log('REACTOR_EARNED_ECHO_REPORT',JSON.stringify(report));
        const comparison=summarizeEchoComparison(careers);
        console.log('REACTOR_ECHO_COMPARISON_REPORT',JSON.stringify(comparison));
        writeFileSync('reactor-earned-echo.json',JSON.stringify({report,comparison,careers},null,2));
        expect(comparison.matched).toBe(5);expect(comparison.balance.blocked).toEqual([]);
        expect(report.sourceVictories).toBe(5);
        expect(report.blocked).toEqual([]);
        expect(report.stages[0].entered).toBe(5);
    },1200000);
});

describe('Independent earned Echo validation',()=>{
    it('does not interpret zero naturally victorious careers as a balance success',()=>{
        const c={sequence:1,configurationId:CAREER_CONFIGS[0],stage:ASCENT_CAREER_STAGES[0],arm:'save',policy:INVESTMENT_POLICY,requested:1,completed:1,error:null,rows:[{status:'lost'}],echoResults:[],echoResultsB:[]};
        expect(summarizeEchoHoldout([c])).toMatchObject({sourceRuns:1,careerCount:1,winningCareers:0,sourceVictories:0,conclusive:false,comparison:{matched:0,meanClearDelta:null}});
        expect(()=>summarizeEchoHoldout([c,c])).toThrow('Duplicate');
        expect(()=>summarizeEchoHoldout([{...c,rows:[{status:'victory'}]}])).toThrow('Missing naturally won');
        expect(()=>summarizeEchoComparison([{echoResults:[],echoResultsB:[{}]}])).toThrow('Missing Echo comparison arm');
    });
    it.runIf(process.env.QDROP_REACTOR_ECHO_HOLDOUT==='1')('compares Echo on independent unselected earned careers',async()=>{
        const configs=CAREER_CONFIGS.filter(c=>!process.env.QDROP_REACTOR_CAREER_CORE||c.startsWith(process.env.QDROP_REACTOR_CAREER_CORE+':'));
        expect(configs.length).toBeGreaterThan(0);
        const careers=[];
        for(const configurationId of configs)for(const stage of ASCENT_CAREER_STAGES)for(const arm of ASCENT_CAREER_ARMS)
            careers.push(await runCareerStudy({sequence:1,configurationId,stage,arm,policy:INVESTMENT_POLICY,runs:6,atlasMode:P14_ASCENT_ATLAS,echoStudy:'comparison'}));
        writeFileSync('reactor-echo-holdout.json',JSON.stringify({careers},null,2));
        const failures=careers.filter(c=>c.error||c.completed!==c.requested).map(c=>({configurationId:c.configurationId,stage:c.stage,arm:c.arm,error:c.error,completed:c.completed,requested:c.requested,last:c.rows.at(-1)}));
        if(failures.length)console.log('REACTOR_ECHO_HOLDOUT_FAILURES',JSON.stringify(failures.map(f=>({...f,last:f.last?{...f.last,resolutionEvidence:undefined}:null}))));
        // Full deterministic reproduction evidence remains in the uploaded artifact.
        for(const [i,f] of failures.entries())if(f.last?.resolutionEvidence)writeFileSync('reactor-echo-holdout-repro-'+i+'.json',JSON.stringify(f.last.resolutionEvidence,null,2));
        const report=summarizeEchoHoldout(careers);
        console.log('REACTOR_ECHO_HOLDOUT_REPORT',JSON.stringify(report));
        writeFileSync('reactor-echo-holdout.json',JSON.stringify({report,careers},null,2));
        expect(report.careerCount).toBe(configs.length*8);
        expect(report.sourceRuns).toBe(configs.length*48);
        expect(report.comparison.baseline.blocked).toEqual([]);
        expect(report.comparison.balance.blocked).toEqual([]);
        expect(report.comparison.matched).toBe(report.sourceVictories);
    },1200000);
});

describe('Natural Caliber delayed precision regression',()=>{
    it('completes the exact previously blocked Mutant career without loosening journal checks',async()=>{
        const career=await runCareerStudy({sequence:1,configurationId:'core_caliber:mandrel',stage:'ascent-career-holdout',arm:'battery-first',policy:INVESTMENT_POLICY,runs:6,atlasMode:P14_ASCENT_ATLAS});
        expect(career.error,JSON.stringify(career.rows.at(-1)?.resolutionEvidence??career.error)).toBeNull();
        expect(career.completed).toBe(6);
        expect(career.rows[5].seed).toBe('ascent-career-holdout-v1-1-5');
        expect(career.rows[5].phaseActions[6]).toBeGreaterThan(11);
    },90000);
});
