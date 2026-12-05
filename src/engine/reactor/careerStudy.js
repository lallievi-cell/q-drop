// Repeated-run economy diagnostic. No manufactured receipts or profile rights.
import {runNaturalStudy,PILOT_POLICY,INVESTMENT_POLICY} from './naturalStudy.js';
import {P14_ATLAS,P14_TARGET_ATLAS,P14_GROWTH_ATLAS,P14_FINALE_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_ASCENT_ATLAS,P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS,atlasCampaignId} from './atlas.js';
import {readMetaResearch,metaProjectState,purchaseMetaResearch,researchGroups,getMetaProject} from './metaResearch.js';
import {prepareProfileRun,readReactorProfile,LEGACY_PROFILE_KEY} from './profileBridge.js';
import {readReactorProgress,terminalReceipt,receiptClaimState,claimTerminalReceipt} from './progressionReceipts.js';
import {readDraft,DRAFT_KEY} from './saveDraft.js';
import {projectEndgame} from './endgame.js';
import {runEarnedEchoStudy} from './echoStudy.js';
import {ECHO_BALANCE_VERSION} from './echoHandoff.js';
export const CAREER_VERSION='reactor-career-v1';
export const CAREER_ARMS=Object.freeze(['save','battery-first','research-first']);
export const LATE_CAREER_ARMS=Object.freeze(['save','battery-only','research-only','battery-first','research-first']);
export const LATE_CAREER_MODES=Object.freeze([P14_FINALE_ATLAS,P14_BALANCE_ATLAS]);
export const POWER_CAREER_MODES=Object.freeze([P14_BALANCE_ATLAS,P14_POWER_ATLAS]);
export const LOGISTICS_ARMS=Object.freeze(['save','battery-only','logistics-only','logistics-first']);
export const STRATEGY_ARMS=Object.freeze(['save','battery-only','logistics-only','control-only','battery-first','logistics-first','control-first']);
export const ASCENT_CAREER_ARMS=Object.freeze(['save','battery-first','logistics-first','control-first']);
export const ASCENT_OATH_MODES=Object.freeze([P14_ASCENT_ATLAS,P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS]);
export const ASCENT_CAREER_STAGES=Object.freeze(['ascent-career-tune','ascent-career-holdout']);
export const CAREER_CONFIGS=Object.freeze(['core_standard:equilibrium','core_caliber:mandrel','core_cartographer:tracker']);
const researchOrder=Object.freeze([...new Set(['discount','recycler','condensatore','permafrost','precision_chuck','survey_tracker',...researchGroups.flatMap(g=>[...g.nodes,...g.special].map(p=>p.id))])]);
const batteryOrder=['prep_energy_1','prep_energy_2'];
const supplyOrder=['prep_supply','prep_supply_2','prep_supply_3'];
const logisticsArm=arm=>arm==='logistics-only'||arm==='logistics-first';
const controlOrder=['prep_control_1','prep_control_2'];
const controlArm=arm=>arm==='control-only'||arm==='control-first';
const equipControl=state=>[...controlOrder].reverse().find(id=>state.protocols.includes(id))??'none';
const equipSupply=state=>[...supplyOrder].reverse().find(id=>state.protocols.includes(id))??'none';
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
    if(controlArm(arm)){
        for(const id of controlOrder){
            const state=readMetaResearch(db);
            if(state.owned.includes(id))continue;
            if(metaProjectState(state,id)!=='available')return bought;
            await buy(id);
        }
        if(arm==='control-only')return bought;
    }
    if(logisticsArm(arm)){
        for(const id of supplyOrder){
            const state=readMetaResearch(db);
            if(state.owned.includes(id))continue;
            if(metaProjectState(state,id)!=='available')return bought;
            await buy(id);
        }
        if(arm==='logistics-only')return bought;
    }
    if(arm==='battery-first'||arm==='battery-only'){
        for(const id of batteryOrder){
            const state=readMetaResearch(db);
            if(state.owned.includes(id))continue;
            if(metaProjectState(state,id)!=='available')return bought;
            await buy(id);
        }
    }
    if(arm==='battery-only')return bought;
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
export async function runCareerStudy({sequence,configurationId,policy='visible-tactical',arm='battery-first',runs=8,atlasMode=P14_TARGET_ATLAS,stage='legacy',oathStudy=false,echoStudy=false}){
    const ascent=ASCENT_CAREER_STAGES.includes(stage);
    assert(CAREER_CONFIGS.includes(configurationId)&&(ascent?ASCENT_CAREER_ARMS:stage==='legacy'?CAREER_ARMS:stage==='logistics-tune'?LOGISTICS_ARMS:stage==='strategy-tune'?STRATEGY_ARMS:LATE_CAREER_ARMS).includes(arm)&&(ascent?[PILOT_POLICY,INVESTMENT_POLICY]:['random-legal','visible-greedy','visible-tactical']).includes(policy)&&(ascent?[P14_ASCENT_ATLAS]:stage==='legacy'?[P14_ATLAS,P14_TARGET_ATLAS,P14_GROWTH_ATLAS]:['logistics-tune','strategy-tune'].includes(stage)?[P14_POWER_ATLAS]:stage==='power-tune'?POWER_CAREER_MODES:LATE_CAREER_MODES).includes(atlasMode)&&['legacy','late-tune','power-tune','logistics-tune','strategy-tune',...ASCENT_CAREER_STAGES].includes(stage)&&Number.isInteger(runs)&&runs>=1&&runs<=30&&Number.isInteger(sequence)&&sequence>=0,'Invalid career cell');
    const db=storage(),lock=locks(),rows=[];
    assert(!oathStudy||ascent,'Oath study requires Ascent career');
    assert(!echoStudy||ascent,'Echo study requires Ascent career');
    const echoResults=[],echoResultsB=[];
    let error=null;
    try{
        for(let i=0;i<runs;i++){
            const start=readMetaResearch(db),archive=readReactorProgress(db);
            assert(start.ok&&archive.ok&&archive.receipts.length===i&&db.getItem(DRAFT_KEY)===null,'Invalid career start');
            const preparation=controlArm(arm)?equipControl(start):logisticsArm(arm)?equipSupply(start):equip(start),seed=(ascent?stage+'-v1-':stage==='strategy-tune'?'career-strategy-tune-v1-':stage==='logistics-tune'?'career-logistics-tune-v1-':stage==='legacy'?'career-tune-v1-':stage==='power-tune'?'career-power-tune-v1-':'career-finale-tune-v1-')+sequence+'-'+i,runId='career-'+sequence+'-'+i;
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
            if(echoStudy&&row.status==='victory'){
                echoResults.push(runEarnedEchoStudy(copyStorage(db)));
                if(echoStudy==='comparison')echoResultsB.push(runEarnedEchoStudy(copyStorage(db),{rules:ECHO_BALANCE_VERSION}));
            }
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
    let oathComparison=null;
    if(oathStudy&&!error){
        try{
            oathComparison=compareEarnedOaths(db,{configurationId,policy,arm,stage,sequence});
        }catch(e){error=String(e?.message??e);}
    }
    return {version:CAREER_VERSION,stage,sequence,configurationId,policy,arm,atlasMode,requested:runs,completed:rows.filter(r=>r.status!=='blocked').length,error,rows,...(oathStudy?{oathComparison}:{}),...(echoStudy?{echoResults}:{}),...(echoStudy==='comparison'?{echoResultsB}:{})};
}
export function summarizeCareers(careers,arms=CAREER_ARMS){
    const groups=new Map(),mean=(a,f)=>a.length?a.reduce((n,x)=>n+f(x),0)/a.length:null;
    for(const c of careers){
        const key=JSON.stringify([c.stage??'legacy',c.sequence,c.configurationId,c.policy,c.atlasMode,c.requested]),g=groups.get(key)??new Map();
        assert(arms.includes(c.arm)&&!g.has(c.arm),'Duplicate/invalid career arm');
        g.set(c.arm,c);groups.set(key,g);
    }
    assert([...groups.values()].every(g=>g.size===arms.length),'Missing career arm');
    const cells=[];
    for(const arm of arms)for(const policy of [...new Set(careers.map(c=>c.policy))]){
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
    for(const arm of arms.filter(a=>a!=='save')){
        const valid=[...groups.values()].filter(g=>['save',arm].every(a=>!g.get(a).error&&g.get(a).completed===g.get(a).requested));
        contrasts.push({arm,matched:groups.size,valid:valid.length,deltaClears:mean(valid,g=>g.get(arm).rows.reduce((n,r,i)=>n+r.cleared-g.get('save').rows[i].cleared,0)/g.get(arm).requested),
            deltaLastClears:mean(valid,g=>g.get(arm).rows.at(-1).cleared-g.get('save').rows.at(-1).cleared),
            deltaEarned:mean(valid,g=>g.get(arm).rows.at(-1).totalEarned-g.get('save').rows.at(-1).totalEarned)});
    }
    return {version:CAREER_VERSION,careers:careers.length,pairs:groups.size,runs:careers.reduce((n,c)=>n+c.completed,0),cells,contrasts,blocked:careers.filter(c=>c.error||c.completed!==c.requested).map(c=>({sequence:c.sequence,configurationId:c.configurationId,policy:c.policy,arm:c.arm,completed:c.completed,error:c.error}))};
}

// Compare each campaign separately; the five arms isolate permanent battery
// power from increased market variety and actual combinations of purchases.
export function summarizeLateCareers(careers,{campaignModes=LATE_CAREER_MODES,stage='late-tune'}={}){
    const mean=(xs,fn)=>xs.length?xs.reduce((n,x)=>n+fn(x),0)/xs.length:null;
    assert(careers.length>0&&careers.every(c=>c.stage===stage&&campaignModes.includes(c.atlasMode)),'Invalid late career set');
    const key=c=>JSON.stringify([c.sequence,c.configurationId,c.policy,c.arm,c.requested]);
    const modes=campaignModes.map(atlasMode=>{
        const rows=careers.filter(c=>c.atlasMode===atlasMode);
        assert(rows.length>0,'Missing late career mode');
        const report=summarizeCareers(rows,LATE_CAREER_ARMS);
        const groups=new Map();
        for(const c of rows){const k=JSON.stringify([c.sequence,c.configurationId,c.policy,c.requested]),g=groups.get(k)??new Map();g.set(c.arm,c);groups.set(k,g);}
        const contrasts=LATE_CAREER_ARMS.filter(a=>a!=='save').map(arm=>{
            const pairs=[...groups.values()].filter(g=>['save',arm].every(a=>!g.get(a).error&&g.get(a).completed===g.get(a).requested));
            const runs=pairs.flatMap(g=>g.get(arm).rows.map((r,i)=>({r,base:g.get('save').rows[i],index:i+1})));
            const max=Math.max(...rows.map(c=>c.requested));
            return {arm,pairs:pairs.length,trajectory:Array.from({length:max},(_,i)=>{
                const sample=runs.filter(r=>r.index===i+1);
                return {run:i+1,n:sample.length,deltaClears:mean(sample,x=>x.r.cleared-x.base.cleared),
                    improved:sample.filter(x=>x.r.cleared>x.base.cleared).length,
                    regressed:sample.filter(x=>x.r.cleared<x.base.cleared).length,
                    prepared:sample.filter(x=>x.r.preparation!=='none').length};
            }),meanBestClearDelta:mean(pairs,g=>Math.max(...g.get(arm).rows.map(r=>r.cleared))-Math.max(...g.get('save').rows.map(r=>r.cleared))),
                meanPostFirstDelta:mean(runs.filter(x=>x.index>1),x=>x.r.cleared-x.base.cleared)};
        });
        return {atlasMode,report,contrasts,keys:rows.map(key).sort()};
    });
    assert(JSON.stringify(modes[0].keys)===JSON.stringify(modes[1].keys),'Unmatched campaign career cells');
    return {version:'reactor-late-career-v1',careers:careers.length,runs:careers.reduce((n,c)=>n+c.completed,0),
        blocked:modes.flatMap(m=>m.report.blocked.map(b=>({...b,atlasMode:m.atlasMode}))),
        modes:modes.map(({atlasMode,report,contrasts})=>({atlasMode,report,contrasts}))};
}

// Same seed sequences and policy, compare each exclusive preparation directly.
export function summarizeStrategies(careers){
    const report=summarizeCareers(careers,STRATEGY_ARMS),mean=(xs,f)=>xs.length?xs.reduce((n,x)=>n+f(x),0)/xs.length:null;
    assert(careers.length>0&&careers.every(c=>c.stage==='strategy-tune'&&c.atlasMode===P14_POWER_ATLAS),'Invalid strategy study');
    const groups=new Map();
    for(const c of careers){const k=JSON.stringify([c.sequence,c.configurationId,c.policy,c.requested]),g=groups.get(k)??new Map();g.set(c.arm,c);groups.set(k,g);}
    const complete=[...groups.values()].filter(g=>[...g.values()].every(c=>!c.error&&c.completed===c.requested));
    const comparisons=STRATEGY_ARMS.filter(a=>a!=='save').map(arm=>{
        const pairs=complete.flatMap(g=>g.get(arm).rows.slice(1).map((r,i)=>({r,base:g.get('save').rows[i+1]})));
        return {arm,n:pairs.length,postFirstDelta:mean(pairs,x=>x.r.cleared-x.base.cleared),meanBestDelta:mean(complete,g=>Math.max(...g.get(arm).rows.map(r=>r.cleared))-Math.max(...g.get('save').rows.map(r=>r.cleared))),
            improved:pairs.filter(x=>x.r.cleared>x.base.cleared).length,regressed:pairs.filter(x=>x.r.cleared<x.base.cleared).length,
            meanLaserUses:mean(pairs,x=>x.r.gadgetUses.laser),meanJokerUses:mean(pairs,x=>x.r.gadgetUses.joker),
            meanPurchases:mean(pairs,x=>x.r.purchases.length),prepared:pairs.filter(x=>x.r.preparation!=='none').length};
    });
    return {...report,studyVersion:'reactor-strategies-v1',completeGroups:complete.length,comparisons};
}

// Compare persistent careers, not synthetic fully researched profiles. Report
// first wins separately from average clears and do not pool tune/holdout.
export function summarizeAscentCareers(careers){
    assert(careers.length>0&&careers.every(c=>ASCENT_CAREER_STAGES.includes(c.stage)&&c.atlasMode===P14_ASCENT_ATLAS),'Invalid Ascent career set');
    const mean=(xs,fn)=>xs.length?xs.reduce((n,x)=>n+fn(x),0)/xs.length:null;
    return Object.fromEntries([...new Set(careers.map(c=>c.stage))].map(stage=>{
        const selected=careers.filter(c=>c.stage===stage),report=summarizeCareers(selected,ASCENT_CAREER_ARMS),groups=new Map();
        for(const c of selected){const k=JSON.stringify([c.sequence,c.configurationId,c.policy,c.requested]),g=groups.get(k)??new Map();g.set(c.arm,c);groups.set(k,g);}
        const complete=[...groups.values()].filter(g=>[...g.values()].every(c=>!c.error&&c.completed===c.requested));
        const firstWin=c=>c.rows.find(r=>r.status==='victory')?.index??null;
        const outcomes=ASCENT_CAREER_ARMS.map(arm=>{
            const cs=complete.map(g=>g.get(arm)),pairs=complete.flatMap(g=>g.get(arm).rows.slice(1).map((r,i)=>({r,base:g.get('save').rows[i+1]}))),wins=cs.filter(c=>firstWin(c)!==null);
            return {arm,n:cs.length,winningCareers:wins.length,victories:cs.reduce((n,c)=>n+c.rows.filter(r=>r.status==='victory').length,0),meanFirstWin:mean(wins,firstWin),
                firstRunWins:cs.filter(c=>firstWin(c)===1).length,postFirstDelta:mean(pairs,x=>x.r.cleared-x.base.cleared),
                meanBest:mean(cs,c=>Math.max(...c.rows.map(r=>r.cleared))),meanFinalBalance:mean(cs,c=>c.rows.at(-1).balanceAfter),
                meanFinalOwned:mean(cs,c=>c.rows.at(-1).ownedAfter.length),preparedRuns:cs.reduce((n,c)=>n+c.rows.filter(r=>r.preparation!=='none').length,0)};
        });
        return [stage,{...report,completeGroups:complete.length,outcomes}];
    }));
}

// Fork only real completed career storage. All five arms receive exactly the
// same archive, frozen research and preparation. Trial earnings never flow
// back into the parent career or another arm.
function copyStorage(db){
    const copy=storage();
    for(let i=0;i<db.length;i++){const key=db.key(i);copy.setItem(key,db.getItem(key));}
    return copy;
}
function compareEarnedOaths(db,{configurationId,policy,arm,stage,sequence}){
    const progress=readReactorProgress(db),research=readMetaResearch(db);
    assert(progress.ok&&research.ok&&db.getItem(DRAFT_KEY)===null,'Invalid oath comparison parent');
    if(!projectEndgame(progress,atlasCampaignId(P14_ASCENT_ATLAS)).unlocked)return {eligible:false,rows:[]};
    const preparation=controlArm(arm)?equipControl(research):logisticsArm(arm)?equipSupply(research):equip(research),rows=[];
    for(const trialStage of ['tune','holdout']){
        const seed='earned-oath-'+trialStage+'-v1-'+stage+'-'+sequence;
        for(const atlasMode of ASCENT_OATH_MODES){
            const fork=copyStorage(db),runId='earned-oath-'+trialStage;
            const row=runNaturalStudy({seed,configurationId,policy,atlasMode,comparison:true,career:{storage:fork,runId,preparation}});
            if(row.status!=='blocked'){
                const saved=readDraft(fork),receipt=saved.ok?terminalReceipt(saved.snapshot):null,archive=readReactorProgress(fork);
                assert(receipt&&receiptClaimState(archive,receipt)==='claimed'&&archive.receipts.length===progress.receipts.length+1,'Missing oath comparison receipt');
                assert(receipt.campaignId===atlasCampaignId(atlasMode),'Wrong oath receipt campaign');
                assert(readMetaResearch(fork).spent===research.spent,'Unexpected oath research spend');
            }
            rows.push({...row,trialStage,preparation});
        }
    }
    assert(readReactorProgress(db).receipts.length===progress.receipts.length&&readMetaResearch(db).balance===research.balance&&db.getItem(DRAFT_KEY)===null,'Oath comparison mutated parent');
    return {eligible:true,rows};
}
export function summarizeEarnedOaths(careers){
    const eligible=careers.filter(c=>c.oathComparison?.eligible),mean=(xs,fn)=>xs.length?xs.reduce((sum,r)=>sum+fn(r),0)/xs.length:null;
    assert(careers.length>0&&careers.every(c=>!c.error&&c.completed===c.requested&&c.oathComparison),'Incomplete oath study careers');
    const stages=['tune','holdout'].map(stage=>{
        const groups=eligible.map(c=>c.oathComparison.rows.filter(r=>r.trialStage===stage));
        assert(groups.every(g=>g.length===ASCENT_OATH_MODES.length&&ASCENT_OATH_MODES.every(m=>g.filter(r=>r.atlasMode===m).length===1)),'Incomplete oath pair');
        const blocked=groups.flat().filter(r=>r.status==='blocked'),valid=groups.filter(g=>g.every(r=>r.status!=='blocked'));
        const cells=ASCENT_OATH_MODES.map(atlasMode=>{
            const pairs=valid.map(g=>({r:g.find(r=>r.atlasMode===atlasMode),base:g.find(r=>r.atlasMode===P14_ASCENT_ATLAS)}));
            return {atlasMode,n:pairs.length,meanCleared:mean(pairs,x=>x.r.cleared),deltaClears:mean(pairs,x=>x.r.cleared-x.base.cleared),victories:pairs.filter(x=>x.r.status==='victory').length,firstBoss:pairs.filter(x=>x.r.cleared>=3).length,secondBoss:pairs.filter(x=>x.r.cleared>=6).length,thirdBoss:pairs.filter(x=>x.r.cleared>=10).length,meanGold:mean(pairs,x=>x.r.investmentActions.reduce((n,a)=>n+a.cost,0))};
        });
        return {stage,n:groups.flat().length,validGroups:valid.length,cells,blocked};
    });
    return {version:'reactor-earned-oath-study-v1',careers:careers.length,eligible:eligible.length,stages};
}
