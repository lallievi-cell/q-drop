// Experimental M1 journal, deliberately NOT the production V5 format.
// No profile writes, no V4 key reuse, no production integration. The future
// resolver must include full board, RNG, relic/counter and profile evidence.
import {count,requireThat} from './rules.js';
import {validEncounter,nextActionId,settleEncounter,settleShield,extractEncounter} from './encounter.js';
export const CHECKPOINT_SCHEMA='reactor-encounter-m1';
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const idOk=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(s);
const uint32=x=>count(x)&&x<=0xffffffff;
const fail=error=>({ok:false,error});
function validCommand(c,s){
    if(!plain(c)||typeof c.kind!=='string')return false;
    if(c.kind==='opening')return exact(c,['kind'])&&s.status==='playing'&&!s.openingResolved;
    if(c.kind==='extract')return exact(c,['kind'])&&['portal','extract'].includes(s.status);
    if(c.kind==='shield')return exact(c,['kind'])&&s.status==='shield';
    if(!s.openingResolved||!['playing','portal'].includes(s.status))return false;
    if(c.kind==='launch')return exact(c,['kind','lane'])&&count(c.lane)&&c.lane<5&&s.energy.current>0;
    // A real gadget command will include typed target selections and charge
    // validation in the board resolver. This narrow pilot has only an ID.
    if(c.kind==='gadget')return exact(c,['kind','id'])&&idOk(c.id);
    return false;
}
export function createCheckpoint({runId,seed,rngState,encounter}){
    const s={schema:CHECKPOINT_SCHEMA,runId,seed,rngState,encounter,pending:null};
    requireThat(validCheckpoint(s),'Invalid initial checkpoint');return s;
}
export function validCheckpoint(s){
    if(!exact(s,['schema','runId','seed','rngState','encounter','pending'])||s.schema!==CHECKPOINT_SCHEMA||!idOk(s.runId)||
        typeof s.seed!=='string'||s.seed.length<1||s.seed.length>200||!uint32(s.rngState)||!validEncounter(s.encounter))return false;
    if(s.pending===null)return true;
    const p=s.pending;
    return exact(p,['actionId','revision','rngState','command'])&&p.actionId===nextActionId(s.encounter)&&
        p.revision===s.encounter.revision&&p.rngState===s.rngState&&validCommand(p.command,s.encounter);
}
export function readCheckpoint(storage,key){
    try{
        const raw=storage.getItem(key);if(raw===null)return fail('missing');
        let snapshot;try{snapshot=JSON.parse(raw);}catch{return {...fail('invalid-json'),raw};}
        if(!validCheckpoint(snapshot))return {...fail('invalid-checkpoint'),raw};
        return {ok:true,raw,snapshot};
    }catch{return fail('storage-read');}
}
function write(storage,key,expectedRaw,snapshot){
    if(!validCheckpoint(snapshot))return fail('invalid-checkpoint');
    try{
        if(storage.getItem(key)!==expectedRaw)return fail('stale-checkpoint');
        const raw=JSON.stringify(snapshot);storage.setItem(key,raw);return {ok:true,raw,snapshot};
    }catch{return fail('storage-write');}
}
export function initializeCheckpoint(storage,key,snapshot){
    if(!validCheckpoint(snapshot)||snapshot.pending!==null||snapshot.encounter.revision!==0)return fail('invalid-initial');
    return write(storage,key,null,snapshot);
}
export function stageCommand(storage,key,{expectedRaw,expectedRevision,command}){
    const r=readCheckpoint(storage,key);if(!r.ok)return r;
    const s=r.snapshot;
    if(r.raw!==expectedRaw||s.encounter.revision!==expectedRevision)return fail('stale-checkpoint');
    if(s.pending||!validCommand(command,s.encounter))return fail('invalid-or-busy-command');
    return write(storage,key,r.raw,{...s,pending:{actionId:nextActionId(s.encounter),revision:expectedRevision,rngState:s.rngState,command:structuredClone(command)}});
}
// The resolver is pure and must be versioned. It receives a clone; it cannot
// mutate durable bytes. It returns evidence, not an arbitrary next state.
// No external side effects may occur until the commit succeeds.
export function resolveCommand(storage,key,{expectedRaw,resolve}){
    const r=readCheckpoint(storage,key);if(!r.ok)return r;
    const s=r.snapshot,p=s.pending;
    if(r.raw!==expectedRaw)return fail('stale-checkpoint');
    if(!p||typeof resolve!=='function')return fail('no-pending-command');
    try{
        const result=resolve(structuredClone(s),structuredClone(p.command));
        requireThat(plain(result)&&uint32(result.rngState)&&plain(result.evidence),'Invalid resolver result');
        const evidence=result.evidence;
        let encounter,output=null;
        if(p.command.kind==='extract')encounter=extractEncounter(s.encounter,{...evidence,expectedRevision:p.revision});
        else if(p.command.kind==='shield')encounter=settleShield(s.encounter,{...evidence,expectedRevision:p.revision});
        else {
            output=settleEncounter(s.encounter,{...evidence,kind:p.command.kind,expectedRevision:p.revision,actionId:p.actionId});
            encounter=output.encounter;
        }
        const next={...s,rngState:result.rngState,encounter,pending:null};
        const committed=write(storage,key,r.raw,next);
        return committed.ok?{...committed,output}:committed;
    }catch{return fail('resolution-error');}
}
