// Presentation projection only. Callers must supply the result of the
// existing draft/receipt/echo validators, never trust raw storage flags.
export function projectStation({draft,receiptState='ineligible',echoAvailable=false,returning=false}){
    if(draft?.ok){
        const s=draft.snapshot;
        // Pending commands always go through normal restore/recovery.
        if(!s.pending&&receiptState==='pending')return {kind:'claim',phase:s.encounter.contract.phase};
        if(!s.pending&&receiptState==='claimed')return {kind:'result',phase:s.encounter.contract.phase};
        return {kind:'resume',phase:s.encounter.contract.phase};
    }
    if(draft?.error!=='missing')return {kind:'recover'};
    if(echoAvailable)return {kind:'echo'};
    return {kind:returning?'new':'first'};
}