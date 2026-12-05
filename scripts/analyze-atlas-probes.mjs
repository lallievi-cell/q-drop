import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [root,output='atlas-probe-report.json']=process.argv.slice(2);
const list=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?list(join(dir,e.name)):e.name==='atlas-probe.json'?[join(dir,e.name)]:[]);
const files=list(root);assert.equal(files.length,12,'six cores × two shot policies');
const shards=files.map(path=>JSON.parse(readFileSync(path,'utf8')));
const experiments=new Set(shards.map(s=>s.experiment));assert.equal(experiments.size,1);
const experiment=shards[0].experiment;assert(['v1','drift90'].includes(experiment));
assert(shards.every(s=>s.economyMetric==='gross-income-v2'),'Mixed or obsolete economy telemetry');
const data=shards.flatMap(s=>s.rows);
for(const r of data){assert.equal(r.base.earned,r.base.walletDelta);assert.equal(r.trial.earned,r.trial.walletDelta);}
assert.equal(new Set(data.map(r=>[r.configurationId,r.profile,r.policy,r.phase,r.seed,r.type].join('|'))).size,data.length,'duplicate matched intervention');
const coverage=shards.reduce((a,s)=>{for(const k of Object.keys(a))a[k]+=s.coverage[k];return a;},{unreached:0,unavailable:0,paired:0});
assert.equal(coverage.paired,data.length);
const mean=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null;
// Cluster bootstrap: repeated route tests sharing a seed across configurations/profiles
// must not be treated as independent phase observations.
function clusterCI(rows,metric){
    const clusters=new Map();
    for(const row of rows){
        const id=row.seed;
        const cluster=clusters.get(id)||[];cluster.push(metric(row));clusters.set(id,cluster);
    }
    const units=[...clusters.values()].map(a=>[a.reduce((s,n)=>s+n,0),a.length]);
    if(!units.length)return null;
    let state=0x9e3779b9;const samples=new Float64Array(10000);
    for(let i=0;i<samples.length;i++){
        let s=0,n=0;for(let j=0;j<units.length;j++){
            state=(Math.imul(state,1664525)+1013904223)>>>0;
            const [total,count]=units[state%units.length];s+=total;n+=count;
        }samples[i]=s/n;
    }
    samples.sort();return [samples[249],samples[9749]];
}
const types=['shelter','overload','drift','quarry'];
function summarize(rows){
    const survival=r=>100*(Number(r.trial.cleared)-Number(r.base.cleared));
    const gold=r=>r.trial.earned-r.base.earned;
    return {pairs:rows.length,transitClear:mean(rows.map(r=>Number(r.base.cleared))),alternateClear:mean(rows.map(r=>Number(r.trial.cleared))),
        survivalDeltaPP:mean(rows.map(survival)),survivalCI95:clusterCI(rows,survival),goldDelta:mean(rows.map(gold)),goldCI95:clusterCI(rows,gold),
        bothCleared:rows.filter(r=>r.base.cleared&&r.trial.cleared).length,
        extraShots:mean(rows.map(r=>r.trial.shots-r.base.shots))};
}
const routes=Object.fromEntries(types.map(type=>[type,summarize(data.filter(r=>r.type===type))]));
const strata=types.flatMap(type=>[2,4,5,7].flatMap(phase=>['intermediate','specialist'].map(policy=>{
    const rows=data.filter(r=>r.type===type&&r.phase===phase&&r.policy===policy);
    return {type,phase,policy,...summarize(rows)};
}))).filter(s=>s.pairs);
const densityStrata=types.flatMap(type=>['open','medium','crowded'].map(density=>{
    const rows=data.filter(r=>r.type===type&&(r.condition.occupied>=18?'crowded':r.condition.occupied>=10?'medium':'open')===density);
    return {type,density,...summarize(rows)};
})).filter(s=>s.pairs);
const entryStrata=types.flatMap(type=>['restricted','open'].map(entries=>({type,entries,...summarize(data.filter(r=>r.type===type&&(r.condition.openEntries<=2?'restricted':'open')===entries))}))).filter(s=>s.pairs);
const report={experiment,economyMetric:'gross-income-v2',densityStrata,entryStrata,method:'identical deterministic post-shop prefix replay, exact context/RNG equality before intervention; phase endpoint; clustered 10k bootstrap',coverage,routes,strata};
writeFileSync(output,JSON.stringify(report,null,2));
const fmt=x=>x===null?'n/a':x.toFixed(2);
const ci=x=>x?x.map(fmt).join(', '):'n/a';
const lines=['# Atlas matched-route interventions','','Rule variant: '+experiment+' · corrected gross gold income (cross-checked against wallet delta).','','Paired comparisons from identical shop states, feasible routes only. Clusters: seed (shared across configurations, profiles and policies); only 12 distinct seeds, so interpret cautiously. Gold is incremental earned gold even on loss, not remaining wallet. Bot study, not human evidence.','','| Route | Pairs | Transit clear | Alternative clear | Δ clear pp (95% CI) | Δ gold (95% CI) |','|---|---:|---:|---:|---|---|'];
for(const [type,r] of Object.entries(routes))lines.push('| '+[type,r.pairs,fmt(r.transitClear===null?null:100*r.transitClear)+'%',fmt(r.alternateClear===null?null:100*r.alternateClear)+'%',fmt(r.survivalDeltaPP)+' ['+ci(r.survivalCI95)+']',fmt(r.goldDelta)+' ['+ci(r.goldCI95)+']'].join(' | ')+' |');
lines.push('','### Inherited board condition (exploratory strata)','','| Route | Occupancy | Pairs | Δ clear pp | Δ gold |','|---|---|---:|---:|---:|');
for(const r of densityStrata)lines.push('| '+[r.type,r.density,r.pairs,fmt(r.survivalDeltaPP),fmt(r.goldDelta)].join(' | ')+' |');
lines.push('','Coverage: '+JSON.stringify(coverage)+'.','Minimum 200 feasible pairs/type is a coverage goal, not automatic balance approval.');
writeFileSync(output.replace(/\.json$/,'.md'),lines.join('\n')+'\n');
console.info(JSON.stringify(report,null,2));
