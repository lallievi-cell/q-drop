import process from 'node:process';
import {describe,it,expect} from 'vitest';
import {writeFileSync} from 'node:fs';
import {CAREER_ARMS,CAREER_CONFIGS,runCareerStudy,summarizeCareers} from '../careerStudy.js';
import {P14_TARGET_ATLAS,P14_GROWTH_ATLAS} from '../atlas.js';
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
