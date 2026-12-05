// V5 draft for the restricted M1 pilot. This is not a production save codec.
// It deliberately uses its own key and schema. Full relic/core/anomaly,
// shop, route graph and meta receipts must be added before enabling in App.
import {count,requireThat} from './rules.js';
import {validEncounter,nextActionId,settleEncounter,settleShield,extractEncounter} from './encounter.js';
import {validGadgets,canActivate,consumeGadget,baseGadgetUse} from './gadgets.js';
import {portalActionAllowed} from './portal.js';
import {planShieldPurge} from './shieldPurge.js';
import {isEntryBlocked} from '../grid';

export const DRAFT_KEY='qdrop_reactor_v5_draft_m1';
export const DRAFT_SCHEMA='reactor-v5-draft-2';
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const token=(x,max=120)=>typeof x==='string'&&x.length>0&&x.length<=max&&[...x].every(ch=>ch.charCodeAt(0)>=32);
const coord=n=>count(n)&&n<5;
const piece=n=>count(n)&&n<=10;
const uint32=n=>count(n)&&n<=0xffffffff;
const bool=n=>typeof n==='boolean';
const safeId=x=>token(x)&&!['__proto__','prototype','constructor'].includes(x);
const fail=error=>({ok:false,error});
const allowedRelics=['gravity_bounce','temporal_echo','recycler','combustion_engine','giroscopio','slingshot','entropic_shield'];
const blockKeys=['id','r','c','val','isFrozen'];
const boardKeys=['blocks','angle','rngState','nextPiece','reservedPiece','launchCount','rotationRemaining','nextRotationDelta','streak','maxBlock','runMultiplier','shieldUsed','bounceGoldEvents','combustionWalls'];
const keys=['schema','version','runId','seed','revision','configurationId','encounter','board','gadgets','relics','pending'];
function validBoard(b){
    if(!exact(b,boardKeys)||!Array.isArray(b.blocks)||b.blocks.length>25||!Number.isSafeInteger(b.angle)||b.angle%90!==0||
        !uint32(b.rngState)||!piece(b.nextPiece)||!(b.reservedPiece===null||piece(b.reservedPiece))||!count(b.launchCount)||
        !count(b.rotationRemaining)||b.rotationRemaining>8||![null,-90,90,180].includes(b.nextRotationDelta)||
        !count(b.streak)||!piece(b.maxBlock)||b.maxBlock<1||!count(b.runMultiplier)||b.runMultiplier<1||!bool(b.shieldUsed)||!count(b.bounceGoldEvents)||b.bounceGoldEvents>2||!count(b.combustionWalls)||b.combustionWalls>2)return false;
    return b.blocks.every(x=>exact(x,blockKeys)&&safeId(x.id)&&coord(x.r)&&coord(x.c)&&Number.isInteger(x.val)&&x.val>=-3&&x.val<=10&&bool(x.isFrozen))&&
        new Set(b.blocks.map(x=>x.id)).size===b.blocks.length&&new Set(b.blocks.map(x=>x.r+':'+x.c)).size===b.blocks.length;
}
const hasEntry=b=>[0,1,2,3,4].some(l=>!isEntryBlocked(b.blocks,b.angle,l));
function validCommand(c,s){
    if(!plain(c)||typeof c.kind!=='string')return false;
    const e=s.encounter,b=s.board;
    if(c.kind==='shield')return exact(c,['kind'])&&e.status==='shield';
    if(c.kind==='extract')return exact(c,['kind'])&&['portal','extract'].includes(e.status);
    if(!e.openingResolved||!['playing','portal'].includes(e.status)||e.portal&&!portalActionAllowed(e.portal,c.kind))return false;
    if(c.kind==='launch')return exact(c,['kind','lane','rotation'])&&coord(c.lane)&&e.energy.current>0&&!isEntryBlocked(b.blocks,b.angle,c.lane)&&
        [null,'down','right','up','left'].includes(c.rotation)&&
        (c.rotation===null||b.rotationRemaining===1&&s.relics.some(r=>r.id==='giroscopio'&&r.level===3));
    if(c.kind==='gadget')return exact(c,['kind','id','r','c'])&&c.id==='disruptor'&&coord(c.r)&&coord(c.c)&&
        canActivate(s.gadgets,c.id,c.kind)&&b.blocks.some(x=>x.r===c.r&&x.c===c.c);
    return false;
}
export function validDraft(s){
    try{
        if(!exact(s,keys)||s.schema!==DRAFT_SCHEMA||s.version!==5||!safeId(s.runId)||!token(s.seed,200)||!count(s.revision)||
            s.configurationId!=='core_standard:equilibrium'||!validEncounter(s.encounter)||!s.encounter.openingResolved||
            s.encounter.contract.type!=='transit'||s.encounter.contract.anomalyId!==null||
            !validBoard(s.board)||s.board.shieldUsed!==s.encounter.shieldUsed||s.board.launchCount!==s.encounter.energy.spent||
            !validGadgets(s.gadgets)||s.gadgets.coreId!=='core_standard'||s.gadgets.rareOwned.length||
            s.gadgets.phaseTunerLevel||s.gadgets.condensatoreLevel||!Array.isArray(s.relics)||s.relics.length>allowedRelics.length||
            !s.relics.every(r=>exact(r,['id','level'])&&allowedRelics.includes(r.id)&&count(r.level)&&r.level>=1&&r.level<=3&&
                (!['temporal_echo','entropic_shield'].includes(r.id)||r.level===1)&&(r.id!=='giroscopio'||r.level!==2))||
            new Set(s.relics.map(r=>r.id)).size!==s.relics.length)return false;
        if(s.revision!==s.encounter.revision)return false;
        if(['playing','portal'].includes(s.encounter.status)&&!hasEntry(s.board))return false;
        if(s.pending===null)return true;
        const p=s.pending;
        return exact(p,['revision','actionId','rngState','command'])&&p.revision===s.revision&&p.rngState===s.board.rngState&&
            p.actionId===nextActionId(s.encounter)&&validCommand(p.command,s);
    }catch{return false;}
}
export function createDraft({runId,seed,encounter,board,gadgets,relics=[]}){
    const s={schema:DRAFT_SCHEMA,version:5,runId,seed,revision:encounter.revision,configurationId:'core_standard:equilibrium',
        encounter,board,gadgets,relics,pending:null};
    requireThat(validDraft(s),'Invalid V5 draft');return structuredClone(s);
}
export function readDraft(storage){
    try{
        const raw=storage.getItem(DRAFT_KEY);if(raw===null)return fail('missing');
        let snapshot;try{snapshot=JSON.parse(raw);}catch{return {...fail('invalid-json'),raw};}
        if(!validDraft(snapshot))return {...fail('invalid-draft'),raw};
        return {ok:true,raw,snapshot};
    }catch{return fail('storage-read');}
}
function write(storage,expectedRaw,snapshot){
    if(!validDraft(snapshot))return fail('invalid-draft');
    try{
        if(storage.getItem(DRAFT_KEY)!==expectedRaw)return fail('stale-draft');
        const raw=JSON.stringify(snapshot);storage.setItem(DRAFT_KEY,raw);return {ok:true,raw,snapshot};
    }catch{return fail('storage-write');}
}
export function initializeDraft(storage,snapshot){
    if(snapshot.pending!==null)return fail('pending-initial');
    return write(storage,null,snapshot);
}
export function stageDraft(storage,{expectedRaw,expectedRevision,command}){
    const r=readDraft(storage);if(!r.ok)return r;
    const s=r.snapshot;
    if(r.raw!==expectedRaw||s.revision!==expectedRevision)return fail('stale-draft');
    if(s.pending||!validCommand(command,s))return fail('invalid-command');
    // Initial command cannot anticipate a manual rotation selection.
    if(command.kind==='launch'&&command.rotation!==null)return fail('invalid-command');
    return write(storage,r.raw,{...s,pending:{revision:s.revision,actionId:nextActionId(s.encounter),
        rngState:s.board.rngState,command:structuredClone(command)}});
}
// The manual decision is part of the ORIGINAL launch intent. No new revision,
// debit, score or RNG consumption. On reload replay the whole launch from the
// stable pre-launch board, never a partial animated state.
export function chooseDraftRotation(storage,{expectedRaw,direction}){
    const r=readDraft(storage);if(!r.ok)return r;
    if(r.raw!==expectedRaw)return fail('stale-draft');
    const s=r.snapshot,p=s.pending;
    if(!p||p.command.kind!=='launch'||p.command.rotation!==null||!['down','right','up','left'].includes(direction))return fail('invalid-rotation');
    const command={...p.command,rotation:direction};
    if(!validCommand(command,s))return fail('invalid-rotation');
    return write(storage,r.raw,{...s,pending:{...p,command}});
}
// Resolver contract is restricted to this draft's supported actions. It must
// be deterministic and side-effect free. The actual hook is NOT yet such a
// resolver. Administrative shield/extraction use real pure domain logic.
export function commitDraft(storage,{expectedRaw,resolve}){
    const r=readDraft(storage);if(!r.ok)return r;
    if(r.raw!==expectedRaw)return fail('stale-draft');
    const s=r.snapshot,p=s.pending;
    if(!p)return fail('no-pending-command');
    try{
        let encounter,board=s.board,gadgets=s.gadgets;
        if(p.command.kind==='extract'){
            encounter=extractEncounter(s.encounter,{expectedRevision:s.revision,...baseGadgetUse(gadgets)});
        }else if(p.command.kind==='shield'){
            const plan=planShieldPurge(board.blocks,board.angle);
            board={...board,blocks:plan.blocks.map(({id,r,c,val,isFrozen})=>({id,r,c,val,isFrozen:Boolean(isFrozen)})),shieldUsed:true};
            encounter=settleShield(s.encounter,{expectedRevision:s.revision,hasLegalEntry:plan.hasLegalEntry,removed:plan.removedIds.length});
        }else{
            requireThat(typeof resolve==='function','Missing board resolver');
            const result=resolve(structuredClone(s),structuredClone(p.command));
            if(result?.needsRotation===true){
                requireThat(p.command.kind==='launch'&&p.command.rotation===null&&s.board.rotationRemaining===1&&s.relics.some(x=>x.id==='giroscopio'&&x.level===3),'Unexpected rotation prompt');
                return {...fail('rotation-required'),raw:r.raw};
            }
            requireThat(plain(result)&&validBoard(result.board)&&plain(result.evidence),'Invalid resolution');
            board=result.board;
            requireThat(board.launchCount===s.board.launchCount+Number(p.command.kind==='launch')&&
                board.shieldUsed===s.board.shieldUsed&&board.bounceGoldEvents>=s.board.bounceGoldEvents&&board.combustionWalls>=s.board.combustionWalls,'Invalid resolved counters');
            if(p.command.kind==='launch'&&s.board.rotationRemaining===1&&s.relics.some(x=>x.id==='giroscopio'&&x.level===3))requireThat(p.command.rotation!==null,'Missing manual rotation');
            const proposals=result.evidence.proposals??[];
            for(const q of proposals)requireThat(s.relics.some(x=>x.id===q.sourceId&&x.level===q.level),'Unowned refund source');
            encounter=settleEncounter(s.encounter,{...result.evidence,expectedRevision:s.revision,actionId:p.actionId,kind:p.command.kind,
                hasLegalEntry:hasEntry(board),shieldAvailable:s.relics.some(x=>x.id==='entropic_shield')});
            encounter=encounter.encounter;
            board={...board,shieldUsed:encounter.shieldUsed};
            if(p.command.kind==='gadget')gadgets=consumeGadget(gadgets,{id:p.command.id,kind:'gadget'});
        }
        return write(storage,r.raw,{...s,revision:encounter.revision,encounter,board,gadgets,pending:null});
    }catch{return fail('resolution-error');}
}
