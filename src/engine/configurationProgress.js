import { getConfiguration, normalizeRunLoadout } from './coreConfigurations';
import { normalizeMasteryRun } from './mastery';
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
export const emptyConfigurationProgress=()=>({version:1,records:{},receipts:{}});
export function normalizeConfigurationProgress(saved){
    const p=emptyConfigurationProgress();
    if(saved?.version!==1)return p;
    for(const [id,r] of Object.entries(saved.records||{})){
        if(!getConfiguration(id)||!r)continue;
        const runsStarted=count(r.runsStarted);
        p.records[id]={runsStarted,runsCompleted:Math.min(runsStarted,count(r.runsCompleted)),bestPhase:count(r.bestPhase),bestScore:count(r.bestScore)};
    }
    for(const [id,r] of Object.entries(saved.receipts||{})){
        if(validId(id)&&getConfiguration(r?.configurationId))p.receipts[id]={configurationId:r.configurationId,completed:r.completed===true};
    }
    return p;
}
// Only new, eligible random runs are credited. Never attribute legacy records retrospectively.
export function reconcileConfigurationProgress(profile,loadout,snapshot){
    const rules=normalizeRunLoadout(loadout),run=normalizeMasteryRun(snapshot);
    if(!rules||rules.mode!=='random'||!run?.eligible||run.coreId!==rules.coreId)return profile;
    const id=rules.configurationId,previous=profile.receipts[run.runId];
    if(previous&&(previous.configurationId!==id||previous.completed))return profile;
    const old=profile.records[id]||{runsStarted:0,runsCompleted:0,bestPhase:0,bestScore:0};
    const updated={runsStarted:Math.min(Number.MAX_SAFE_INTEGER,old.runsStarted+(previous?0:1)),
        runsCompleted:Math.min(Number.MAX_SAFE_INTEGER,old.runsCompleted+(run.completed?1:0)),
        bestPhase:Math.max(old.bestPhase,run.highestClearedPhase),bestScore:Math.max(old.bestScore,run.bestScore)};
    if(previous&&!run.completed&&Object.keys(updated).every(key=>updated[key]===old[key]))return profile;
    return {...profile,records:{...profile.records,[id]:updated},receipts:{...profile.receipts,[run.runId]:{configurationId:id,completed:run.completed}}};
}
