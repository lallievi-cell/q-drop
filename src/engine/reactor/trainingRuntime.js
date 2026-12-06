// Genesis G2: private lesson sandbox. No caller-supplied Storage, profile,
// arbitrary fixture or production runtime. Training never claims receipts.
import {createInitialReactorDraft} from './boardResolver.js';
import {createReactorRuntime} from './runtime.js';
import {initializeDraft,validDraft,DRAFT_KEY} from './saveDraft.js';
import {buildResearchSnapshot} from './marketResearch.js';
import {P14_ASCENT_ATLAS} from './atlas.js';
import {STANDARD_CONFIGURATION} from './coreLoadout.js';
import {terminalReceipt} from './progressionReceipts.js';

export const LESSON_IDS=Object.freeze(['launch','merge','reserve','rotation','laser','joker','portal']);
const block=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const shot=(lane,joker=false)=>({kind:'launch',lane,rotation:null,...(joker?{joker:true}:{})});
function lessonDraft(id){
    if(!LESSON_IDS.includes(id))throw Error('Unknown lesson');
    const seed='LUME-TRAINING-'+id;
    const s=createInitialReactorDraft({runId:'training-'+id,seed,configurationId:STANDARD_CONFIGURATION,
        atlasMode:P14_ASCENT_ATLAS,research:buildResearchSnapshot({seed,configurationId:STANDARD_CONFIGURATION}),progressionMode:'practice'});
    switch(id){
        case 'launch':s.board.nextPiece=2;s.board.maxBlock=2;break;
        case 'merge':
        case 'portal':s.board.blocks=[block('training-left',4,1,2),block('training-right',4,3,2)];s.board.nextPiece=2;s.board.maxBlock=2;
            if(id==='portal')s.encounter.score=s.encounter.contract.target-1;
            break;
        case 'reserve':s.board.nextPiece=2;s.board.maxBlock=2;break;
        case 'rotation':s.board.blocks=[block('training-anchor',4,0,2)];s.board.nextPiece=3;s.board.maxBlock=3;s.board.rotationRemaining=1;s.board.nextRotationDelta=90;break;
        case 'laser':s.board.blocks=[block('training-wall',4,2,-1)];break;
        case 'joker':s.board.blocks=[block('training-left',4,1,4),block('training-right',4,3,4)];s.board.nextPiece=1;s.board.maxBlock=4;break;
    }
    if(!validDraft(s)||s.progressionMode!=='practice')throw Error('Invalid canonical lesson '+id);
    return s;
}
function privateStorage(){
    const m=new Map();
    return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,
        setItem:(k,v)=>{if(k!==DRAFT_KEY)throw Error('Training cannot write progression');m.set(k,String(v));},
        removeItem:k=>{if(k!==DRAFT_KEY)throw Error('Training cannot remove progression');m.delete(k);}};
}
function permitted(id,step,c){
    if(!c||typeof c!=='object')return false;
    const launch=(lane,joker=false)=>c.kind==='launch'&&c.rotation===null&&(lane===null||c.lane===lane)&&Boolean(c.joker)===joker;
    switch(id){
        case 'launch':return step===0&&launch(null);
        case 'merge':return step===0&&launch(2);
        case 'reserve':return step<2&&c.kind==='reserve';
        case 'rotation':return step===0&&launch(null);
        case 'laser':return step===0&&c.kind==='gadget'&&c.id==='disruptor'&&c.r===4&&c.c===2;
        case 'joker':return step===0&&launch(2,true);
        case 'portal':return step===0?launch(2):step===1&&c.kind==='extract';
        default:return false;
    }
}
function proven(id,step,before,after,feedback){
    const b=before.board,a=after.board,e=after.encounter,old=before.encounter;
    switch(id){
        case 'launch':return a.launchCount===b.launchCount+1&&a.blocks.length===1&&a.blocks[0].val===2&&e.energy.spent===old.energy.spent+1;
        case 'merge':return a.blocks.some(x=>x.val===3)&&feedback?.fusionCount===1&&e.score>old.score;
        case 'reserve':return a.reservedPiece===b.nextPiece&&(step===0||a.nextPiece===b.reservedPiece)&&e.energy.spent===old.energy.spent;
        case 'rotation':return a.angle!==b.angle&&feedback?.motion?.some(f=>f.kind==='rotation');
        case 'laser':return !a.blocks.some(x=>x.id==='training-wall')&&after.gadgets.charges.disruptor===0&&e.energy.spent===old.energy.spent;
        case 'joker':return a.blocks.some(x=>x.val===5)&&after.gadgets.charges.dark_matter===0&&e.score>old.score;
        case 'portal':return step===0?e.status==='portal'&&e.score>=e.contract.target:e.status==='shop'&&Number.isInteger(e.reward?.breakdown.carry)&&!terminalReceipt(after);
        default:return false;
    }
}
// Lesson transitions require actual committed engine evidence. The UI can
// replay/restart a lesson but cannot mark an exercise completed by animation.
export function createTrainingSession(id){
    let rt,step,complete,failed;
    const restart=()=>{
        const db=privateStorage(),initial=initializeDraft(db,lessonDraft(id));
        if(!initial.ok)throw Error(initial.error);
        rt=createReactorRuntime(db);
        if(!rt.restore().ok)throw Error('Training restore failed');
        step=0;complete=false;failed=false;
    };
    restart();
    return Object.freeze({
        read:()=>({id,step,complete,failed,snapshot:rt.read(),feedback:rt.readFeedback()}),
        retry:()=>{restart();},
        dispatch(command){
            if(complete||failed||!permitted(id,step,command))return {ok:false,error:'lesson-action'};
            const before=rt.read(),result=rt.dispatch(command,before.revision);
            if(!result.ok)return result;
            const after=rt.read(),feedback=rt.readFeedback();
            if(!proven(id,step,before,after,feedback)){failed=true;return {ok:false,error:'lesson-evidence'};}
            step++;
            complete=step===(id==='reserve'||id==='portal'?2:1);
            return {ok:true,complete,step,snapshot:after,feedback};
        }
    });
}