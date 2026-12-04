import { normalizeClaimedDiscoveries } from '../engine/discoveries';

const META_KEY = 'qdrop_meta_save';
const STATS_KEY = 'qdrop_stats_save';
const SETTINGS_KEY = 'qdrop_settings_save';
const ACTIVE_RUN_KEY = 'qdrop_active_run';
export const ACTIVE_RUN_VERSION = 1;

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
    unlockedRelics: [],
    metaUpgrades: { shopSlots: 3, startingGoldLevel: 0, gadgetSlots: 2, relicSlots: 4 },
    discoveredRelics: [],
    seenDiscoveries: [],
    claimedDiscoveries: [],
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
    } catch (e) {
        console.error(`Failed to write localStorage key "${key}"`, e);
    }
}

function normalizeMeta(saved) {
    const unlockedRelics = Array.isArray(saved?.unlockedRelics) ? saved.unlockedRelics : [];
    const discovered = Array.isArray(saved?.discoveredRelics) ? saved.discoveredRelics : [];
    return {
        ...DEFAULT_META, ...saved,
        unlockedCores: [...new Set([...DEFAULT_META.unlockedCores, ...(Array.isArray(saved?.unlockedCores) ? saved.unlockedCores : [])])],
        unlockedRelics,
        claimedDiscoveries: normalizeClaimedDiscoveries(saved?.claimedDiscoveries),
        discoveredRelics: [...new Set([...discovered, ...unlockedRelics])],
    };
}

export function loadMetaSave() {
    return normalizeMeta(safeReadJson(META_KEY));
}

export function saveMetaSave(metaState) {
    safeWriteJson(META_KEY, metaState);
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
    if (parsed.version !== undefined && parsed.version !== ACTIVE_RUN_VERSION) return null;
    return { ...parsed, version: ACTIVE_RUN_VERSION, runCounters: normalizeRunCounters(parsed.runCounters) };
}

export function saveActiveRun(snapshot) {
    safeWriteJson(ACTIVE_RUN_KEY, { ...snapshot, version: ACTIVE_RUN_VERSION, runCounters: normalizeRunCounters(snapshot.runCounters), savedAt: Date.now() });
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
            version: 1,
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
    if (!parsed || typeof parsed !== 'object' || !parsed.meta || !parsed.stats) {
        throw new Error('Invalid Q-Drop backup payload');
    }
    return {
        meta: normalizeMeta(parsed.meta),
        stats: { ...DEFAULT_STATS, ...parsed.stats },
        settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : null,
    };
}
