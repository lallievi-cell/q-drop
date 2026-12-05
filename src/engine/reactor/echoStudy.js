// Natural ECHO diagnostic. No prepared boards, hidden draws, or fabricated
// receipts. Uses the identical visible-only pilot as the winning career.
import {readDraft} from './saveDraft.js';
import {readReactorProgress,terminalReceipt} from './progressionReceipts.js';
import {captureEchoHandoff,ECHO_RULES_VERSION,ECHO_BALANCE_VERSION} from './echoHandoff.js';
import {startEchoRun,readEchoRun,createEchoRuntime,advanceEchoRun,claimEchoRecord,readEchoRecords,releaseEchoRun} from './echoRuntime.js';
import {chooseVisiblePilot} from './visiblePilot.js';
import {rotationOptions} from './temporalRelics.js';
import {boardPressure} from './boardPressure.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function runEarnedEchoStudy(db,{maxActions=600,rules=ECHO_RULES_VERSION}={}){
    const source=readDraft(db),archive=readReactorProgress(db);
    if(!source.ok||!archive.ok)return {status:'blocked',error:'invalid-source'};
    const receipt=terminalReceipt(source.snapshot),entries=[],outcomes=[],counts={},relics=source.snapshot.relics;
    let actions=0,command=null,detail=null;
    const row=(status,error=null)=>({status,error,rules,sourceRunId:receipt?.runId,seed:source.snapshot.seed,configurationId:source.snapshot.configurationId,preparation:source.snapshot.preparation,relics,actions,counts,entries,outcomes,lastCommand:command,...(detail?{detail}:{})});
    try{
        const capture=captureEchoHandoff(db,{expectedRaw:source.raw,runId:source.snapshot.runId,revision:source.snapshot.revision,rules});
        if(!capture.ok)return row('blocked',capture.error);
        let state=startEchoRun(db);
        if(!state.ok){detail=state.detail;return row('blocked',state.error);}
        let rt=createEchoRuntime(db,{onResolutionError:d=>{detail=d;}}),lastReserve=-1;
        let result=rt.restore();if(!result.ok)return row('blocked',result.error);
        entries.push({index:1,...boardPressure(result.snapshot)});
        while(actions<maxActions){
            const s=rt.read(),e=s.encounter,index=state.envelope.stage+1;
            if(['victory','gameover'].includes(e.status)){
                state=readEchoRun(db);if(!state.ok)return row('blocked',state.error);
                outcomes.push({index,cleared:e.status==='victory',score:e.score,target:e.contract.target,energyStart:e.energy.start,reason:e.reason,...boardPressure(s)});
                if(state.status==='between'){
                    state=advanceEchoRun(db,state.raw);if(!state.ok){detail=state.detail;return row('blocked',state.error);}
                    rt=createEchoRuntime(db,{onResolutionError:d=>{detail=d;}});result=rt.restore();
                    if(!result.ok)return row('blocked',result.error);
                    entries.push({index:index+1,...boardPressure(result.snapshot)});lastReserve=-1;continue;
                }
                const claimed=claimEchoRecord(db,state.raw);
                if(!claimed.ok)return row('blocked',claimed.error);
                const records=readEchoRecords(db);
                if(!records.ok||!records.records.some(r=>same(r,claimed.record)))return row('blocked','missing-echo-record');
                if(!same(readDraft(db),source)||!same(readReactorProgress(db),archive))return row('blocked','campaign-mutated');
                if(!releaseEchoRun(db,state.raw).ok)return row('blocked','echo-release');
                if(!same(readDraft(db),source)||!same(readReactorProgress(db),archive))return row('blocked','campaign-mutated-after-release');
                return {...row(state.status),cleared:state.cleared,score:state.score,record:claimed.record};
            }
            command=e.status==='shield'?{kind:'shield'}:e.status==='extract'?{kind:'extract'}:e.status==='portal'?chooseVisiblePilot(s,{allowReserve:false,portal:true}):e.status==='playing'?chooseVisiblePilot(s,{allowReserve:lastReserve!==s.board.launchCount}):null;
            if(!command)return row('blocked','unexpected-status:'+e.status);
            result=rt.dispatch(command,s.revision);
            if(result.error==='rotation-required'){
                const pending=rt.read();result=rt.chooseRotation(rotationOptions(pending)[0],pending.revision);
            }
            if(!result.ok)return row('blocked',result.error);
            if(command.kind==='reserve')lastReserve=s.board.launchCount;
            actions++;counts[command.kind]=(counts[command.kind]??0)+1;
        }
        return row('blocked','action-cap');
    }catch(e){return row('blocked',String(e?.message??e));}
}
export function summarizeEarnedEcho(careers){
    const rows=careers.flatMap(c=>(c.echoResults??[]).map(r=>({...r,stage:c.stage,arm:c.arm})));
    const valid=rows.filter(r=>['lost','victory'].includes(r.status)),mean=(xs,fn)=>xs.length?xs.reduce((n,x)=>n+fn(x),0)/xs.length:null;
    return {version:'reactor-earned-echo-v1',careers:careers.length,sourceVictories:rows.length,victories:valid.filter(r=>r.status==='victory').length,blocked:rows.filter(r=>r.status==='blocked'),stages:[1,2,3].map(index=>{
        const reached=valid.flatMap(r=>r.outcomes.filter(o=>o.index===index)),entries=valid.flatMap(r=>r.entries.filter(o=>o.index===index)),lost=reached.filter(o=>!o.cleared);
        return {index,entered:reached.length,cleared:reached.filter(o=>o.cleared).length,meanRatio:mean(reached,o=>o.score/o.target),meanEntryOccupancy:mean(entries,o=>o.occupied),meanEntryLanes:mean(entries,o=>o.openLanes),causes:Object.fromEntries(['grid','energy','shield-failed'].map(reason=>[reason,lost.filter(o=>o.reason===reason).length]))};
    })};
}

export function summarizeEchoComparison(careers){
    const baseline=summarizeEarnedEcho(careers),balance=summarizeEarnedEcho(careers.map(c=>({...c,echoResults:c.echoResultsB??[]})));
    if(careers.some(c=>!Array.isArray(c.echoResults)||!Array.isArray(c.echoResultsB)||c.echoResults.length!==c.echoResultsB.length))throw Error('Missing Echo comparison arm');
    const pairs=careers.flatMap(c=>c.echoResults.map((a,i)=>({a,b:c.echoResultsB[i]})));
    if(pairs.some(({a,b})=>!b||a.sourceRunId!==b.sourceRunId||a.seed!==b.seed||a.configurationId!==b.configurationId||!same(a.relics,b.relics)||a.preparation!==b.preparation||a.rules!==ECHO_RULES_VERSION||b.rules!==ECHO_BALANCE_VERSION))throw Error('Unmatched Echo source');
    const valid=pairs.filter(({a,b})=>a.status!=='blocked'&&b.status!=='blocked');
    return {version:'reactor-echo-comparison-v1',baseline,balance,matched:valid.length,meanClearDelta:valid.length?valid.reduce((n,{a,b})=>n+b.cleared-a.cleared,0)/valid.length:null};
}

// Include every predeclared career, even those which never win. A shard
// without a winning source is an inconclusive balance result, not a pass
// on difficulty. A source must appear exactly once in both arms.
export function summarizeEchoHoldout(careers){
    if(!careers.length||careers.some(c=>c.sequence!==1||c.error||c.completed!==c.requested||!Array.isArray(c.echoResults)||!Array.isArray(c.echoResultsB)))throw Error('Incomplete independent Echo careers');
    const ids=new Set();
    for(const c of careers){
        const id=JSON.stringify([c.configurationId,c.stage,c.arm,c.policy,c.sequence]);
        if(ids.has(id))throw Error('Duplicate holdout career');
        ids.add(id);
        const wins=c.rows.filter(r=>r.status==='victory');
        if(wins.length!==c.echoResults.length||wins.length!==c.echoResultsB.length)throw Error('Missing naturally won Echo source');
        for(const [i,w] of wins.entries()){
            const a=c.echoResults[i],b=c.echoResultsB[i];
            if(a.seed!==w.seed||b.seed!==w.seed||a.configurationId!==c.configurationId||b.configurationId!==c.configurationId||!same(a.relics,w.finalRelics)||!same(b.relics,w.finalRelics))throw Error('Echo holdout source mismatch');
        }
    }
    const comparison=summarizeEchoComparison(careers);
    return {version:'reactor-echo-holdout-v1',sourceRuns:careers.reduce((n,c)=>n+c.completed,0),careerCount:careers.length,
        winningCareers:careers.filter(c=>c.echoResults.length>0).length,
        sourceVictories:comparison.baseline.sourceVictories,
        conclusive:comparison.matched>=5&&comparison.baseline.blocked.length===0&&comparison.balance.blocked.length===0,
        comparison};
}
