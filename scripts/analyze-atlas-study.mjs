import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [root,output='atlas-study-report.json',expectedArg='10']=process.argv.slice(2);
const expected=Number(expectedArg);
function list(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?list(join(dir,e.name)):e.name==='atlas-study.json'?[join(dir,e.name)]:[]);}
const rows=list(root).flatMap(path=>JSON.parse(readFileSync(path,'utf8')));
assert.equal(rows.length,324,'18 loadouts × 3 shot policies × 2 profiles × 3 route policies');
const stages=new Set(rows.map(r=>r.stage)),caps=new Set(rows.map(r=>r.phaseCap));
assert.equal(stages.size,1);assert.equal(caps.size,1);
const key=r=>[r.configurationId,r.policy,r.profile,r.routePolicy].join('|');
const map=new Map(rows.map(r=>[key(r),r]));assert.equal(map.size,324);
const mean=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null;
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const ratio=(a,b)=>b>0?a/b:null;
const phaseCap=rows[0].phaseCap;
const phases=[1,3,6,9,12].filter(p=>p<=phaseCap);
const stage=rows[0].stage;
assert(rows.every(r=>r.economyMetric==='gross-income-v2'),'Obsolete gross gold telemetry');
const experiments=new Set(rows.map(r=>r.experiment));assert.equal(experiments.size,1);const experiment=rows[0].experiment;
// Deterministic paired percentile bootstrap. Paired differences are within
// a loadout, shot policy, profile and seed; no cross-cell independence claim.
function ci(deltas){
    let state=0x9e3779b9;const samples=new Float64Array(10000);
    for(let i=0;i<samples.length;i++){
        let s=0;for(let j=0;j<deltas.length;j++){state=(Math.imul(state,1664525)+1013904223)>>>0;s+=deltas[state%deltas.length];}
        samples[i]=100*s/deltas.length;
    }
    samples.sort();return [samples[249],samples[9749]];
}
const rates=a=>Object.fromEntries(phases.map(p=>[p,mean(a.map(r=>Number(r.cleared>=p)))]));
function metrics(a){
    return {runs:a.length,clear:rates(a),meanCleared:mean(a.map(r=>r.cleared)),meanShots:mean(a.map(r=>r.shots)),
        goldPerClear:ratio(sum(a,r=>r.goldEarned),sum(a,r=>r.cleared)),fragmentsPerClear:ratio(sum(a,r=>r.fragments),sum(a,r=>r.cleared)),
        scorePerShot:ratio(sum(a,r=>r.totalScore),sum(a,r=>r.shots)),proofAmongClear6:mean(a.filter(r=>r.cleared>=6).map(r=>Number(r.proofAtClear))),
        incomplete:a.filter(r=>r.endState!=='gameover'&&r.cleared<phaseCap).length};
}
const cells=rows.map(row=>{
    assert.equal(row.results.length,expected);
    assert.equal(new Set(row.results.map(r=>r.seed)).size,expected);
    const base=map.get(key({...row,routePolicy:'transit'}));assert(base,'missing baseline');
    const baseBySeed=new Map(base.results.map(r=>[r.seed,r]));
    const pairs=row.results.map(r=>{const b=baseBySeed.get(r.seed);assert(b,'missing paired seed');return [r,b];});
    const m=metrics(row.results),b=metrics(base.results);
    const delta=Object.fromEntries(phases.map(p=>{
        const d=pairs.map(([r,s])=>Number(r.cleared>=p)-Number(s.cleared>=p));
        return [p,{pp:100*mean(d),ci95:row.routePolicy==='transit'?[0,0]:ci(d)}];
    }));
    const ratios=Object.fromEntries(['goldPerClear','fragmentsPerClear','scorePerShot'].map(k=>[k,ratio(m[k],b[k])]));
    const flags=[];
    if(m.incomplete)flags.push('incomplete');
    if(Math.abs(delta[6]?.pp||0)>10||Math.abs(delta[9]?.pp||0)>12)flags.push('clear-rate');
    if(Object.values(ratios).some(v=>v!==null&&(v<.8||v>1.25)))flags.push('economy-efficiency');
    if(m.proofAmongClear6!==null&&b.proofAmongClear6!==null&&Math.abs(m.proofAmongClear6-b.proofAmongClear6)>.15)flags.push('mastery-proof');
    return {configurationId:row.configurationId,policy:row.policy,profile:row.profile,routePolicy:row.routePolicy,metrics:m,delta,ratios,flags};
});
const routeTypes=['transit','shelter','overload','drift','quarry','boss'];
const policySummary=['transit','random','balanced'].map(policy=>{
    const data=rows.filter(r=>r.routePolicy===policy).flatMap(r=>r.results),choices=Object.fromEntries(routeTypes.map(t=>[t,{opportunities:0,selected:0,cleared:0,bonusWhenCleared:0}]));
    const masks=new Map();
    for(const run of data)for(const d of run.decisions){
        const feasible=d.candidates.filter(n=>n.available);
        assert(feasible.some(n=>n.id===d.chosenId),'illegal chosen route');
        const types=[...new Set(feasible.map(n=>n.type))].sort();
        for(const t of types)choices[t].opportunities++;
        const chosen=choices[d.chosenType];chosen.selected++;
        if(run.cleared>=d.phase){
            chosen.cleared++;
            chosen.bonusWhenCleared+=feasible.find(n=>n.id===d.chosenId).spec.routeGold;
        }
        // Choice entropy conditional on the feasible route type set, not boss
        // slots or differing reachability. Single-option decisions excluded.
        if(types.length>1){
            const key=types.join('|'),bucket=masks.get(key)||{types,counts:{},total:0};
            bucket.total++;bucket.counts[d.chosenType]=(bucket.counts[d.chosenType]||0)+1;masks.set(key,bucket);
        }
    }
    let entropySum=0,entropyCount=0;
    for(const m of masks.values()){
        const entropy=-Object.values(m.counts).reduce((s,n)=>{const p=n/m.total;return s+p*Math.log(p);},0)/Math.log(m.types.length);
        entropySum+=entropy*m.total;entropyCount+=m.total;
    }
    const routeStats=Object.fromEntries(Object.entries(choices).map(([type,c])=>[type,{...c,selectionRate:ratio(c.selected,c.opportunities),observedClearRate:ratio(c.cleared,c.selected)}]));
    return {policy,...metrics(data),routeStats,normalizedChoiceEntropy:ratio(entropySum,entropyCount),
        dominanceDiagnostics:policy==='balanced'?Object.entries(routeStats).filter(([type,c])=>type!=='boss'&&c.opportunities>=100&&c.selectionRate>.75).map(([type,c])=>({type,opportunities:c.opportunities,selectionRate:c.selectionRate})):[]};
});
const summary={stage,experiment,economyMetric:'gross-income-v2',phaseCap,seedCount:expected,totalRuns:rows.length*expected,flags:cells.filter(c=>c.flags.length).length,incomplete:sum(cells,c=>c.metrics.incomplete),policySummary,cells};
writeFileSync(output,JSON.stringify(summary,null,2));
const pct=n=>n===null?'n/a':(100*n).toFixed(1)+'%';
const lines=['# Quantum Expedition paired route study','','Stage: '+stage+' · '+summary.totalRuns+' runs · '+expected+' matched seeds per cell.','',
'Diagnostic only: simulated policies are not human playtests; observed route outcomes are not causal matched-snapshot comparisons.','',
'| Route policy | Clear P3 | Clear P6 | Clear P9 | Gold / clear | Choice entropy |','|---|---:|---:|---:|---:|---:|'];
for(const p of policySummary)lines.push('| '+[p.policy,pct(p.clear[3]??null),pct(p.clear[6]??null),pct(p.clear[9]??null),p.goldPerClear?.toFixed(2)??'n/a',p.normalizedChoiceEntropy?.toFixed(3)??'n/a'].join(' | ')+' |');
lines.push('','Flagged cells: '+summary.flags+' / '+cells.length+'. Incomplete runs: '+summary.incomplete+'.','','| Route (balanced) | Available | Chosen | Selection rate | Observed clear rate |','|---|---:|---:|---:|---:|');
for(const [type,c] of Object.entries(policySummary.find(p=>p.policy==='balanced').routeStats))lines.push('| '+[type,c.opportunities,c.selected,pct(c.selectionRate),pct(c.observedClearRate)].join(' | ')+' |');
lines.push('','Flags are screening diagnostics. The smoke study is not the final holdout. Full paired comparisons and 10,000-resample CIs are in JSON.');
writeFileSync(output.replace(/\.json$/,'.md'),lines.join('\n')+'\n');
console.info(JSON.stringify({stage,totalRuns:summary.totalRuns,incomplete:summary.incomplete,flags:summary.flags,policySummary},null,2));
assert.equal(summary.incomplete,0,'incomplete runs');
