import { normalizeClaimedDiscoveries } from '../engine/discoveries';
import { emptyMastery, normalizeMastery, normalizeMasteryRun, reconcileMastery } from '../engine/mastery';

import { getBaseConfiguration, legacyRunLoadout, normalizeRunLoadout, normalizeEquippedConfigurations } from '../engine/coreConfigurations';
import { emptyConfigurationProgress,normalizeConfigurationProgress,reconcileConfigurationProgress } from '../engine/configurationProgress';
import { normalizeCorePhaseState } from '../engine/coreEffects';
import { decodeExpeditionSave,CLASSIC_ROUTE,EXPEDITION_SAVE_VERSION } from '../engine/expeditionSave';

const META_KEY = 'qdrop_meta_save';
const STATS_KEY = 'qdrop_stats_save';
const SETTINGS_KEY = 'qdrop_settings_save';
const ACTIVE_RUN_KEY = 'qdrop_active_run';
export const ACTIVE_RUN_VERSION = EXPEDITION_SAVE_VERSION;

export function normalizeRunCounters(saved) {
    const count = key => Number.isSafeInteger(saved?.[key]) && saved[key] >= 0 ? saved[key] : 0;
    return {
        eclipseCounter: count('eclipseCounter'),
        metronomoShieldActive: typeof saved?.metronomoShieldActive === 'boolean' ? saved.metronomoShieldActive : true,
        superconduttoreCapTurns: count('superconduttoreCapTurns'),
        phaseTunerCounter: count('phaseTunerCounter'),
    };
}

export const DEFAULT_META = {
    quantumFragments: 0,
    unlockedCores: ['core_standard', 'core_caliber', 'core_cartographer'],
    selectedCore: 'core_standard',
    equippedConfigurations: Object.fromEntries(['core_standard','core_caliber','core_cartographer','core_heavy','core_chaotic','core_greedy'].map(id=>[id,getBaseConfiguration(id).id])),
    unlockedRelics: [],
    metaUpgrades: { shopSlots: 3, startingGoldLevel: 0, gadgetSlots: 2, relicSlots: 4 },
    discoveredRelics: [],
    seenDiscoveries: [],
    claimedDiscoveries: [],
    coreMastery: emptyMastery(),
    configurationProgress:emptyConfigurationProgress(),
    hasSeenTutorial: false,
};

export const DEFAULT_STATS = {
    bestScore: 0,
    bestPhase: 0,
    totalPoints: 0,
    totalFusions: 0,
    totalWallsDestroyed: 0,
    totalRuns: 0,
    maxCombo: 0,
    maxMerge: 0,
    dailyBestScore: 0,
    dailyLastDate: null,
};

export const DEFAULT_SETTINGS = {
    masterVolume: 1.0,
    musicVolume: 0.6,
    sfxVolume: 1.0,
    vfxEnabled: true,
    screenShakeEnabled: true,
    turboMode: false,
    language: 'it',
};

function safeReadJson(key) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        console.error(`Failed to parse localStorage key "${key}"`, e);
        return null;
    }
}

function safeWriteJson(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (e) {
        console.error(`Failed to write localStorage key "${key}"`, e);
        return false;
    }
}

function normalizeMeta(saved) {
    const unlockedRelics = Array.isArray(saved?.unlockedRelics) ? saved.unlockedRelics : [];
    const discovered = Array.isArray(saved?.discoveredRelics) ? saved.discoveredRelics : [];
    const meta = {
        ...DEFAULT_META, ...saved,
        unlockedCores: [...new Set([...DEFAULT_META.unlockedCores, ...(Array.isArray(saved?.unlockedCores) ? saved.unlockedCores : [])])],
        unlockedRelics,
        claimedDiscoveries: normalizeClaimedDiscoveries(saved?.claimedDiscoveries),
        coreMastery: normalizeMastery(saved?.coreMastery),
        configurationProgress:normalizeConfigurationProgress(saved?.configurationProgress),
        discoveredRelics: [...new Set([...discovered, ...unlockedRelics])],
    };
    if (!getBaseConfiguration(meta.selectedCore) || !meta.unlockedCores.includes(meta.selectedCore)) meta.selectedCore = DEFAULT_META.selectedCore;
    meta.equippedConfigurations = normalizeEquippedConfigurations(saved?.equippedConfigurations,meta);
    return meta;
}

// The runtime still uses Classic only in this integration slice. Expose status
// explicitly so a future Expedition provider can recover instead of interpreting
// an unsupported/corrupt snapshot as a missing save.
export function readActiveRunStatus() {
    try {
        const raw=localStorage.getItem(ACTIVE_RUN_KEY);
        if(raw===null)return {status:'missing'};
        let parsed;
        try{parsed=JSON.parse(raw);}catch{return {status:'invalid',raw,error:'invalid-json'};}
        const decoded=decodeExpeditionSave(parsed);
        if(!decoded.ok)return {status:decoded.error==='version'?'unsupported':'invalid',raw,error:decoded.error};
        const snapshot={...decoded.snapshot,runCounters:normalizeRunCounters(decoded.snapshot.runCounters)};
        if(snapshot.runRoute.mode==='expedition')return {status:'expedition',raw,snapshot,sourceVersion:parsed.version};
        return {status:snapshot.gameState==='gameover'?'terminal':'ready',raw,snapshot,sourceVersion:parsed.version};
    } catch {return {status:'unavailable'};}
}
export function exportActiveRunRaw() {
    try{return localStorage.getItem(ACTIVE_RUN_KEY);}catch{return null;}
}
function blocksLegacyWrite(status) {
    return ['expedition','invalid','unsupported','unavailable'].includes(status);
}
// Profile writes from the legacy provider are intentionally blocked while an
// Expedition checkpoint exists. The journal adapter owns those writes until
// the provider is upgraded to reconcile and adopt journal state.
function legacyProfileWrite(key,value) {
    const status=readActiveRunStatus().status;
    if(status==='expedition'||status==='unavailable')return false;
    try{
        const raw=localStorage.getItem(key);
        const old=raw===null?null:JSON.parse(raw);
        if(raw!==null&&(!old||typeof old!=='object'||Array.isArray(old)))return false;
        const next=old?.expeditionReceipts?{...value,expeditionReceipts:old.expeditionReceipts}:value;
        return safeWriteJson(key,next);
    }catch{return false;}
}
export function loadMetaSave() {
    const meta = normalizeMeta(safeReadJson(META_KEY));
    const status=readActiveRunStatus();
    if(!['ready','terminal'].includes(status.status))return meta;
    const pending=status.snapshot,version=status.sourceVersion;
    if ([2,3,4].includes(version)) meta.coreMastery = reconcileMastery(meta.coreMastery, pending.masteryRun);
    if([3,4].includes(version))meta.configurationProgress=reconcileConfigurationProgress(meta.configurationProgress,pending.runLoadout,pending.masteryRun);
    return meta;
}

export function saveMetaSave(metaState) {
    if (!legacyProfileWrite(META_KEY, metaState)) return false;
    const status=readActiveRunStatus(),pending=status.snapshot;
    if(status.status!=='terminal')return true;
    const needsConfigReceipt=[3,4].includes(status.sourceVersion)&&normalizeRunLoadout(pending.runLoadout)?.mode==='random'&&pending.masteryRun?.eligible;
    if (metaState.coreMastery?.receipts?.[pending.masteryRun?.runId]?.completed && (!needsConfigReceipt||metaState.configurationProgress?.receipts?.[pending.masteryRun.runId]?.completed)) clearActiveRun();
    return true;
}

export function loadStatsSave() {
    const parsed = safeReadJson(STATS_KEY);
    return parsed ? { ...DEFAULT_STATS, ...parsed } : { ...DEFAULT_STATS };
}

export function saveStatsSave(stats) {
    return legacyProfileWrite(STATS_KEY,stats);
}

export function loadSettingsSave() {
    const parsed = safeReadJson(SETTINGS_KEY);
    return parsed ? { ...DEFAULT_SETTINGS, ...parsed } : { ...DEFAULT_SETTINGS };
}

export function saveSettingsSave(settings) {
    safeWriteJson(SETTINGS_KEY, settings);
}

export function loadActiveRun() {
    const result=readActiveRunStatus();
    return result.status==='ready'?result.snapshot:null;
}

export function saveActiveRun(snapshot) {
    if(blocksLegacyWrite(readActiveRunStatus().status)||snapshot.runRoute?.mode==='expedition')return false;
    const runLoadout = snapshot.runLoadout ? normalizeRunLoadout(snapshot.runLoadout) : legacyRunLoadout(snapshot.selectedCore || snapshot.masteryRun?.coreId || 'core_standard',snapshot.isDailyRun);
    if (!runLoadout) return false;
    const saved={...snapshot,selectedCore:runLoadout.coreId,version:ACTIVE_RUN_VERSION,runLoadout,
        runRoute:CLASSIC_ROUTE,phaseJournal:null,corePhaseState:normalizeCorePhaseState(snapshot.corePhaseState),
        runCounters:normalizeRunCounters(snapshot.runCounters),masteryRun:normalizeMasteryRun(snapshot.masteryRun),savedAt:Date.now()};
    return safeWriteJson(ACTIVE_RUN_KEY,saved);
}

export function clearActiveRun({explicitDiscard=false}={}) {
    try {
        if(!explicitDiscard&&blocksLegacyWrite(readActiveRunStatus().status))return false;
        localStorage.removeItem(ACTIVE_RUN_KEY);
        return true;
    } catch (e) {
        console.error('Failed to clear active run', e);
        return false;
    }
}

export function exportProfileBackup() {
    return JSON.stringify(
        {
            version: 2,
            exportedAt: new Date().toISOString(),
            meta: loadMetaSave(),
            stats: loadStatsSave(),
            settings: loadSettingsSave(),
        },
        null,
        2
    );
}

export function parseProfileBackup(rawJson) {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || !parsed.meta || !parsed.stats || ![undefined,1,2].includes(parsed.version)) {
        throw new Error('Invalid Q-Drop backup payload');
    }
    return {
        meta: normalizeMeta(parsed.meta),
        stats: { ...DEFAULT_STATS, ...parsed.stats },
        settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : null,
    };
}
