import { normalizeClaimedDiscoveries } from '../engine/discoveries';
import { emptyMastery, normalizeMastery, normalizeMasteryRun, reconcileMastery } from '../engine/mastery';

import { getBaseConfiguration, legacyRunLoadout, normalizeRunLoadout, normalizeEquippedConfigurations } from '../engine/coreConfigurations';
import { emptyConfigurationProgress,normalizeConfigurationProgress,reconcileConfigurationProgress } from '../engine/configurationProgress';
import { normalizeCorePhaseState } from '../engine/coreEffects';

const META_KEY = 'qdrop_meta_save';
const STATS_KEY = 'qdrop_stats_save';
const SETTINGS_KEY = 'qdrop_settings_save';
const ACTIVE_RUN_KEY = 'qdrop_active_run';
export const ACTIVE_RUN_VERSION = 3;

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

export function loadMetaSave() {
    const meta = normalizeMeta(safeReadJson(META_KEY));
    const pending = safeReadJson(ACTIVE_RUN_KEY);
    if ([2, ACTIVE_RUN_VERSION].includes(pending?.version)) meta.coreMastery = reconcileMastery(meta.coreMastery, pending.masteryRun);
    if(pending?.version===ACTIVE_RUN_VERSION)meta.configurationProgress=reconcileConfigurationProgress(meta.configurationProgress,pending.runLoadout,pending.masteryRun);
    return meta;
}

export function saveMetaSave(metaState) {
    if (!safeWriteJson(META_KEY, metaState)) return false;
    const pending = safeReadJson(ACTIVE_RUN_KEY);
    const needsConfigReceipt=pending?.version===ACTIVE_RUN_VERSION&&normalizeRunLoadout(pending.runLoadout)?.mode==='random'&&pending.masteryRun?.eligible;
    if (pending?.gameState === 'gameover' && metaState.coreMastery?.receipts?.[pending.masteryRun?.runId]?.completed && (!needsConfigReceipt||metaState.configurationProgress?.receipts?.[pending.masteryRun.runId]?.completed)) clearActiveRun();
    return true;
}

export function loadStatsSave() {
    const parsed = safeReadJson(STATS_KEY);
    return parsed ? { ...DEFAULT_STATS, ...parsed } : { ...DEFAULT_STATS };
}

export function saveStatsSave(stats) {
    safeWriteJson(STATS_KEY, stats);
}

export function loadSettingsSave() {
    const parsed = safeReadJson(SETTINGS_KEY);
    return parsed ? { ...DEFAULT_SETTINGS, ...parsed } : { ...DEFAULT_SETTINGS };
}

export function saveSettingsSave(settings) {
    safeWriteJson(SETTINGS_KEY, settings);
}

export function loadActiveRun() {
    const parsed = safeReadJson(ACTIVE_RUN_KEY);
    if (!parsed || (parsed.gameState !== 'playing' && parsed.gameState !== 'shop')) {
        return null;
    }
    // Unversioned snapshots are the legacy format; do not silently load a future format.
    if (parsed.version !== undefined && ![1,2, ACTIVE_RUN_VERSION].includes(parsed.version)) return null;
    const runLoadout = parsed.version === ACTIVE_RUN_VERSION ? normalizeRunLoadout(parsed.runLoadout) : legacyRunLoadout(parsed.selectedCore || 'core_standard',parsed.isDailyRun);
    if (!runLoadout) return null;
    return { ...parsed, selectedCore:runLoadout.coreId, version: ACTIVE_RUN_VERSION, runLoadout, corePhaseState:normalizeCorePhaseState(parsed.corePhaseState), runCounters: normalizeRunCounters(parsed.runCounters), masteryRun: normalizeMasteryRun(parsed.masteryRun) };
}

export function saveActiveRun(snapshot) {
    const runLoadout = snapshot.runLoadout ? normalizeRunLoadout(snapshot.runLoadout) : legacyRunLoadout(snapshot.selectedCore || snapshot.masteryRun?.coreId || 'core_standard',snapshot.isDailyRun);
    if (!runLoadout) return false;
    return safeWriteJson(ACTIVE_RUN_KEY, { ...snapshot, selectedCore:runLoadout.coreId, version: ACTIVE_RUN_VERSION, runLoadout, corePhaseState:normalizeCorePhaseState(snapshot.corePhaseState), runCounters: normalizeRunCounters(snapshot.runCounters), masteryRun: normalizeMasteryRun(snapshot.masteryRun), savedAt: Date.now() });
}

export function clearActiveRun() {
    try {
        localStorage.removeItem(ACTIVE_RUN_KEY);
    } catch (e) {
        console.error('Failed to clear active run', e);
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
