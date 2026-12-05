// Internal, in-memory integration pilot. Never instantiate in the production
// provider. The board remains the real hook's V1 board resolver; only the
// accepted action boundary, energy and extraction authority move to V2.
// A failed action blocks this pilot; durable rollback is a separate M1 gate.
import {validEncounter,nextActionId,settleEncounter,extractEncounter} from './encounter.js';
import {shadowEnergy} from './shadowEnergy.js';
import {canActivate,consumeGadget,validGadgets,baseGadgetUse} from './gadgets.js';
import {portalActionAllowed} from './portal.js';
import {requireThat,count} from './rules.js';
const supported=new Set(['gravity_bounce','temporal_echo','recycler','combustion_engine','giroscopio','slingshot']);
export function createActionPilot(initial,gadgets){
    requireThat(validEncounter(initial)&&initial.openingResolved&&initial.contract.anomalyId===null&&
        initial.contract.type==='transit'&&validGadgets(gadgets)&&gadgets.coreId==='core_standard'&&gadgets.rareOwned.length===0&&
        gadgets.phaseTunerLevel===0&&gadgets.condensatoreLevel===0,'Unsupported M1 pilot state');
    let encounter=structuredClone(initial),charges=structuredClone(gadgets),pending=null,blocked=false,last=null;
    const active=()=>!blocked&&pending===null&&['playing','portal'].includes(encounter.status);
    return Object.freeze({
        isEnabled:()=>true,
        read:()=>structuredClone(encounter),
        readGadgets:()=>structuredClone(charges),
        readLast:()=>structuredClone(last),
        isBlocked:()=>blocked,
        isPending:()=>pending!==null,
        begin({kind,phase,target,score,wallet,moves,baseMoves,coreId,anomalyId,relics,gadgetId=null}){
            if(!active()||!['launch','gadget'].includes(kind)||encounter.portal&&!portalActionAllowed(encounter.portal,kind)||
                kind==='launch'&&encounter.energy.current===0||phase!==encounter.contract.phase||target!==encounter.contract.target||
                score!==encounter.score||wallet!==encounter.wallet||moves!==encounter.energy.current||baseMoves!==encounter.energy.start||
                coreId!=='core_standard'||anomalyId!==null||!Array.isArray(relics)||relics.some(r=>!supported.has(r.id)))return false;
            if(kind==='gadget'&&gadgetId!=='disruptor'||kind==='launch'&&gadgetId!==null)return false;
            if(gadgetId&&!canActivate(charges,gadgetId,kind))return false;
            pending={kind,gadgetId,events:[],actionId:nextActionId(encounter)};
            return true;
        },
        observe(event){if(pending&&!blocked)pending.events.push(structuredClone(event));},
        finish({score,wallet,hasLegalEntry}){
            requireThat(!blocked&&pending&&count(score)&&count(wallet)&&wallet>=encounter.wallet,'Invalid pilot settlement');
            try{
                const p=pending,shadow=shadowEnergy(encounter.energy,{kind:p.kind,actionId:p.actionId,events:p.events});
                requireThat(shadow.boundary.score===score&&shadow.boundary.phase===encounter.contract.phase&&shadow.boundary.target===encounter.contract.target&&
                    shadow.boundary.hasGeometricEntry===hasLegalEntry,'Mismatched real boundary');
                const result=settleEncounter(encounter,{expectedRevision:encounter.revision,actionId:p.actionId,kind:p.kind,score,hasLegalEntry,
                    proposals:shadow.proposals,eventGold:wallet-encounter.wallet});
                const nextCharges=p.gadgetId?consumeGadget(charges,{id:p.gadgetId,kind:p.kind}):charges;
                encounter=result.encounter;charges=nextCharges;pending=null;
                last={kind:p.kind,records:result.records,legacyRemaining:shadow.boundary.legacyRemaining,creditedGold:result.creditedGold};
                return structuredClone(encounter);
            }catch(error){blocked=true;throw error;}
        },
        extract(){
            requireThat(!blocked&&!pending&&['portal','extract'].includes(encounter.status),'Extraction unavailable');
            encounter=extractEncounter(encounter,{expectedRevision:encounter.revision,...baseGadgetUse(charges)});
            return structuredClone(encounter);
        },
        abortIncomplete(){if(pending)blocked=true;},
    });
}
