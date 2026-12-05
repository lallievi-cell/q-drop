// Terminal presentation only. Compare exact campaign/configuration and
// exclude the current receipt so claiming/reloading cannot erase a record.
export function compareExpedition(progress,receipt){
    if(!progress?.ok||!receipt)return null;
    const previous=progress.receipts.filter(r=>r.runId!==receipt.runId&&r.configurationId===receipt.configurationId&&r.version===receipt.version&&r.campaignId===receipt.campaignId);
    if(!previous.length)return {attempts:0,first:true,bestPhase:null,bestScore:null,phaseRecord:false,scoreRecord:false};
    const bestPhase=Math.max(...previous.map(r=>r.cleared)),bestScore=Math.max(...previous.map(r=>r.score));
    return {attempts:previous.length,first:false,bestPhase,bestScore,phaseRecord:receipt.cleared>bestPhase,scoreRecord:receipt.score>bestScore};
}
export function recapReward({receipt,receiptState,runFragments,masteryRewards=[]}){
    if(!receipt)return null;
    const mastery=masteryRewards.reduce((n,r)=>n+r.fragments,0);
    return {state:receiptState,base:runFragments,consolation:Math.max(0,receipt.fragments-runFragments),fragments:receipt.fragments,mastery,total:receipt.fragments+mastery};
}
