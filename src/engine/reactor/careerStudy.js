// Repeated-run economy diagnostic. No manufactured receipts or profile rights.
import {runNaturalStudy} from './naturalStudy.js';
import {P14_ATLAS,P14_TARGET_ATLAS,P14_GROWTH_ATLAS} from './atlas.js';
import {readMetaResearch,metaProjectState,purchaseMetaResearch,researchGroups,getMetaProject} from './metaResearch.js';
import {prepareProfileRun,readReactorProfile,LEGACY_PROFILE_KEY} from './profileBridge.js';
import {readReactorProgress,terminalReceipt,receiptClaimState,claimTerminalReceipt} from './progressionReceipts.js';
import {readDraft,DRAFT_KEY} from './saveDraft.js';
export const CAREER_VERSION='reactor-career-v1';
export const CAREER_ARMS=Object.freeze(['save','battery-first','research-first']);
export const CAREER_CONFIGS=Object.freeze(['core_standard:equilibrium','core_caliber:mandrel','core_cartographer:tracker']);
const researchOrder=Object.freeze([...new Set(['discount','recycler','condensatore','permafrost','precision_chuck','survey_tracker',...researchGroups.flatMap(g=>[...g.nodes,...g.special].map(p=>p.id))])]);
const batteryOrder=['prep_energy_1','prep_energy_2'];
function storage(){
    const m=new Map();
    return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
}
// Test-only single-client lock adapter; real Web Locks remain browser-tested.
function locks(){
    let tail=Promise.resolve();
    return {request:(name,options,fn)=>{
        if(name!=='qdrop-reactor-research-v1'||options.mode!=='exclusive')throw Error('Unexpected lock');
        const next=tail.then(fn);tail=next.catch(()=>{});return next;
    }};
}
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const equip=state=>state.protocols.includes('prep_energy_2')?'prep_energy_2':state.protocols.includes('prep_energy_1')?'prep_energy_1':'none';
async function spend(db,lock,arm){
    const bought=[];
    if(arm==='save')return bought;
    // Save towards the next battery instead of spending its cost on research.
    // Research-first buys at most two nodes between runs; a controlled policy,
    // not an optimal player. Both use the same actual prerequisite journal.
    const buy=async id=>{
        const state=readMetaResearch(db);
        assert(state.ok,'research-read:'+state.error);
        const result=await purchaseMetaResearch(db,lock,id);
        assert(result.ok&&!result.replayed,'research-purchase:'+result.error);
        const cost=getMetaProject(id).cost;
        assert(result.state.balance===state.balance-cost,'purchase accounting');
        bought.push({id,cost});
    };
    if(arm==='battery-first'){
        for(const id of batteryOrder){
            const state=readMetaResearch(db);
            if(state.owned.includes(id))continue;
            if(metaProjectState(state,id)!=='available')return bought;
            await buy(id);
        }
    }
    for(let i=0;i<2;i++){
        const state=readMetaResearch(db);
        const id=researchOrder.find(id=>metaProjectState(state,id)==='available');
        if(!id)break;
        await buy(id);
    }
    if(arm==='research-first'){
        for(const id of batteryOrder){
            const state=readMetaResearch(db);
            if(metaProjectState(state,id)==='available')await buy(id);
        }
    }
    return bought;
}
export async function runCareerStudy({sequence,configurationId,policy='visible-tactical',arm='battery-first',runs=8,atlasMode=P14_TARGET_ATLAS}){
    assert(CAREER_CONFIGS.includes(configurationId)&&CAREER_ARMS.includes(arm)&&['random-legal','visible-greedy','visible-tactical'].includes(policy)&&[P14_ATLAS,P14_TARGET_ATLAS,P14_GROWTH_ATLAS].includes(atlasMode)&&Number.isInteger(runs)&&runs>=1&&runs<=30&&Number.isInteger(sequence)&&sequence>=0,'Invalid career cell');
    const db=storage(),lock=locks(),rows=[];
    let error=null;
    try{
        for(let i=0;i<runs;i++){
            const start=readMetaResearch(db),archive=readReactorProgress(db);
            assert(start.ok&&archive.ok&&archive.receipts.length===i&&db.getItem(DRAFT_KEY)===null,'Invalid career start');
            const preparation=equip(start),seed='career-tune-v1-'+sequence+'-'+i,runId='career-'+sequence+'-'+i;
            const prepared=prepareProfileRun(db,{seed,configurationId,preparation});
            assert(prepared.ok,'career-profile:'+prepared.error);
            const row=runNaturalStudy({seed,configurationId,policy,comparison:true,atlasMode,career:{storage:db,runId,preparation}});
            if(row.status==='blocked'){rows.push({...row,index:i+1,preparation,balanceBefore:start.balance});error=row.error;break;}
            const saved=readDraft(db);
            assert(saved.ok&&saved.snapshot.runId===runId,'Terminal draft missing');
            const receipt=terminalReceipt(saved.snapshot),progress=readReactorProgress(db);
            assert(receipt&&receiptClaimState(progress,receipt)==='claimed'&&progress.receipts.length===i+1,'Missing unique earned receipt');
            assert(progress.fragments-archive.fragments===receipt.fragments,'Incorrect receipt credit');
            assert(JSON.stringify(saved.snapshot.research)===JSON.stringify(prepared.options.research),'Frozen research changed');
            const replay=claimTerminalReceipt(db,{runId,revision:saved.snapshot.revision});
            assert(replay.ok&&replay.replayed,'Receipt replay failed');
            assert(readReactorProgress(db).earnedFragments===progress.earnedFragments,'Duplicate credit');
            assert((await purchaseMetaResearch(db,lock,'discount')).error==='active-draft','Active draft spending permitted');
            // Equivalent to the preview's explicit terminal discard, after
            // claim; never delete an active or unclaimed expedition.
            assert(db.getItem(DRAFT_KEY)===saved.raw,'Stale terminal draft');
            db.removeItem(DRAFT_KEY);
            const earned=readMetaResearch(db),purchases=await spend(db,lock,arm),end=readMetaResearch(db),rights=readReactorProfile(db).profile;
            assert(earned.ok&&end.ok&&end.earned-end.spent===end.balance&&end.balance>=0,'Invalid career accounting');
            assert(earned.earned-start.earned===receipt.fragments+progress.mastery.rewardFragments-archive.mastery.rewardFragments,'Earned fragment mismatch');
            assert(end.balance===earned.balance-purchases.reduce((sum,p)=>sum+p.cost,0),'Spend accounting');
            assert(db.getItem(LEGACY_PROFILE_KEY)===null,'Classic profile mutated');
            rows.push({...row,index:i+1,preparation,unlockedAtStart:[...prepared.options.research.unlockedRelics],
                balanceBefore:start.balance,receiptFragments:receipt.fragments,rankFragments:progress.mastery.rewardFragments-archive.mastery.rewardFragments,
                metaPurchases:purchases,balanceAfter:end.balance,totalEarned:end.earned,totalSpent:end.spent,ownedAfter:end.owned,
                rank:progress.mastery.records[configurationId.split(':')[0]].rank,
                availableConfigurations:rights.configurations.filter(c=>c.available).map(c=>c.id)});
        }
    }catch(e){error=String(e?.message??e);}
    return {version:CAREER_VERSION,sequence,configurationId,policy,arm,atlasMode,requested:runs,completed:rows.filter(r=>r.status!=='blocked').length,error,rows};
}
export function summarizeCareers(careers){
    const groups=new Map(),mean=(a,f)=>a.length?a.reduce((n,x)=>n+f(x),0)/a.length:null;
    for(const c of careers){
        const key=JSON.stringify([c.sequence,c.configurationId,c.policy,c.atlasMode,c.requested]),g=groups.get(key)??new Map();
        assert(CAREER_ARMS.includes(c.arm)&&!g.has(c.arm),'Duplicate/invalid career arm');
        g.set(c.arm,c);groups.set(key,g);
    }
    assert([...groups.values()].every(g=>g.size===CAREER_ARMS.length),'Missing career arm');
    const cells=[];
    for(const arm of CAREER_ARMS)for(const policy of [...new Set(careers.map(c=>c.policy))]){
        const all=careers.filter(c=>c.arm===arm&&c.policy===policy),ok=all.filter(c=>!c.error&&c.completed===c.requested);
        if(!all.length)continue;
        const max=Math.max(...all.map(c=>c.requested));
        cells.push({arm,policy,n:all.length,complete:ok.length,blocked:all.length-ok.length,completedRuns:all.reduce((n,c)=>n+c.completed,0),
            trajectory:Array.from({length:max},(_,i)=>{
                const rows=ok.flatMap(c=>c.rows[i]?[c.rows[i]]:[]);
                return {run:i+1,n:rows.length,meanCleared:mean(rows,r=>r.cleared),meanBalance:mean(rows,r=>r.balanceAfter),meanEarned:mean(rows,r=>r.totalEarned),meanOwned:mean(rows,r=>r.ownedAfter.length),firstBoss:rows.filter(r=>r.cleared>=3).length,secondBoss:rows.filter(r=>r.cleared>=6).length,thirdBoss:rows.filter(r=>r.cleared>=10).length,victories:rows.filter(r=>r.status==='victory').length};
            }),batteryII:ok.filter(c=>c.rows.some(r=>r.preparation==='prep_energy_2')).length,
            meanFirstPurchaseRun:mean(ok.filter(c=>c.rows.some(r=>r.metaPurchases.length)),c=>c.rows.find(r=>r.metaPurchases.length).index)});
    }
    const contrasts=[];
    for(const arm of CAREER_ARMS.filter(a=>a!=='save')){
        const valid=[...groups.values()].filter(g=>['save',arm].every(a=>!g.get(a).error&&g.get(a).completed===g.get(a).requested));
        contrasts.push({arm,matched:groups.size,valid:valid.length,deltaClears:mean(valid,g=>g.get(arm).rows.reduce((n,r,i)=>n+r.cleared-g.get('save').rows[i].cleared,0)/g.get(arm).requested),
            deltaLastClears:mean(valid,g=>g.get(arm).rows.at(-1).cleared-g.get('save').rows.at(-1).cleared),
            deltaEarned:mean(valid,g=>g.get(arm).rows.at(-1).totalEarned-g.get('save').rows.at(-1).totalEarned)});
    }
    return {version:CAREER_VERSION,careers:careers.length,pairs:groups.size,runs:careers.reduce((n,c)=>n+c.completed,0),cells,contrasts,blocked:careers.filter(c=>c.error||c.completed!==c.requested).map(c=>({sequence:c.sequence,configurationId:c.configurationId,policy:c.policy,arm:c.arm,completed:c.completed,error:c.error}))};
}
