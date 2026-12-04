import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [root,output='configuration-report.json',expectedArg='100']=process.argv.slice(2);
const expected=Number(expectedArg);
function list(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?list(join(dir,e.name)):e.name==='study.json'?[join(dir,e.name)]:[]);}
const rows=list(root).flatMap(path=>JSON.parse(readFileSync(path,'utf8')));
assert.equal(rows.length,108,'18 configurations x 3 policies x 2 profiles');
assert.equal(new Set(rows.map(r=>r.stage)).size,1,'mixed tuning/holdout stages');
const map=new Map(rows.map(r=>[[r.core,r.policy,r.profile,r.configurationId].join('|'),r]));
assert.equal(map.size,108,'duplicate or missing study cells');
const baseline={core_standard:'equilibrium',core_caliber:'mandrel',core_cartographer:'tracker',core_heavy:'demolisher',core_chaotic:'vortex',core_greedy:'merchant'};
const mean=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null;
const median=a=>{a=[...a].sort((a,b)=>a-b);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null;};
const rate=(a,p)=>mean(a.map(r=>Number(r.cleared>=p)));
function ci(deltas){let state=0x9e3779b9;const samples=[];for(let i=0;i<10000;i++){let sum=0;for(let j=0;j<deltas.length;j++){state=(Math.imul(state,1664525)+1013904223)>>>0;sum+=deltas[state%deltas.length];}samples.push(100*sum/deltas.length);}samples.sort((a,b)=>a-b);return [samples[249],samples[9749]];}
function stats(a){return {clear1:rate(a,1),clear3:rate(a,3),clear6:rate(a,6),clear9:rate(a,9),medianPhase:median(a.map(r=>r.cleared)),medianScorePerShot:median(a.map(r=>r.totalScore/Math.max(1,r.shots))),medianGoldEarned:median(a.map(r=>r.goldEarned)),meanPurchases:mean(a.map(r=>r.purchases)),meanFragments:mean(a.map(r=>r.fragments)),proofAmongClear6:mean(a.filter(r=>r.cleared>=6).map(r=>Number(r.proofAtClear?.tier3))),meanConfigEvents:mean(a.map(r=>r.telemetry?.configEvents||0)),meanScoreBonus:mean(a.map(r=>r.telemetry?.scoreBonus||0)),meanScorePenalty:mean(a.map(r=>r.telemetry?.scorePenalty||0)),incomplete:a.filter(r=>r.endState!=='gameover'&&r.cleared<9).length};}
const cells=rows.map(row=>{
    assert.equal(row.results.length,expected);
    const base=map.get([row.core,row.policy,row.profile,row.core+':'+baseline[row.core]].join('|'));
    assert(base);
    const bySeed=new Map(base.results.map(r=>[r.seed,r]));
    assert.equal(bySeed.size,expected);
    const seen=new Set(row.results.map(r=>r.seed));assert.equal(seen.size,expected);
    const paired=row.results.map(r=>{const b=bySeed.get(r.seed);assert(b,'missing paired seed');return [r,b];});
    const delta=Object.fromEntries([1,3,6,9].map(p=>{const d=paired.map(([a,b])=>Number(a.cleared>=p)-Number(b.cleared>=p));return [p,{pp:100*mean(d),ci95:ci(d)}];}));
    const s=stats(row.results),b=stats(base.results);
    const ratio=b.medianScorePerShot?s.medianScorePerShot/b.medianScorePerShot:null;
    const flags=[];
    if(s.incomplete)flags.push('incomplete-runs');
    if(delta[1].pp< -10)flags.push('early-accessibility');
    if(Math.abs(delta[6].pp)>10||Math.abs(delta[9].pp)>12)flags.push('clear-rate');
    if(delta[6].ci95[0]< -15||delta[6].ci95[1]>15)flags.push('uncertainty');
    if(ratio!==null&&(ratio<.8||ratio>1.25))flags.push('score-efficiency');
    if(s.proofAmongClear6!==null&&b.proofAmongClear6!==null&&Math.abs(s.proofAmongClear6-b.proofAmongClear6)>.15&&row.configurationId!==base.configurationId)flags.push('mastery-proof');
    return {core:row.core,configurationId:row.configurationId,policy:row.policy,profile:row.profile,stage:row.stage,stats:s,delta,scoreRatio:ratio,flags};
});
writeFileSync(output,JSON.stringify({seedCount:expected,totalRuns:rows.length*expected,cells},null,2));
const lines=['# Configuration study report','','Flags are diagnostics, not automatic balance decisions. Paired bootstrap 95% CI; 10,000 resamples.','', '| Config | Policy | Profile | Phase 6 | Δ pp (95% CI) | Phase 9 Δ pp | Score/shot ratio | Flags |','|---|---|---|---:|---|---:|---:|---|'];
for(const c of cells)lines.push('| '+[c.configurationId,c.policy,c.profile,(100*c.stats.clear6).toFixed(0)+'%',c.delta[6].pp.toFixed(1)+' ['+c.delta[6].ci95.map(x=>x.toFixed(1)).join(', ')+']',c.delta[9].pp.toFixed(1),c.scoreRatio?.toFixed(2)??'n/a',c.flags.join(', ')||'—'].join(' | ')+' |');
writeFileSync(output.replace(/\.json$/,'.md'),lines.join('\n')+'\n');
console.info('Study analyzed:',rows.length*expected,'runs;',cells.filter(c=>c.flags.length).length,'flagged cells');
console.info('Incomplete cells:',cells.filter(c=>c.stats.incomplete).map(c=>[c.configurationId,c.policy,c.profile,c.stats.incomplete]));
