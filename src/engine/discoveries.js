export const DISCOVERIES = Object.freeze([
    { id: 'first_contact', category: 'exploration', metric: 'bestPhase', target: 1, reward: 5 },
    { id: 'first_anomaly', category: 'exploration', metric: 'bestPhase', target: 3, reward: 10 },
    { id: 'deep_space', category: 'exploration', metric: 'bestPhase', target: 6, reward: 15 },
    { id: 'event_boundary', category: 'exploration', metric: 'bestPhase', target: 9, reward: 25 },
    { id: 'matter', category: 'physics', metric: 'maxMerge', target: 5, reward: 5 },
    { id: 'critical_matter', category: 'physics', metric: 'maxMerge', target: 8, reward: 15 },
    { id: 'cascade', category: 'physics', metric: 'maxCombo', target: 3, reward: 10 },
    { id: 'fracture', category: 'physics', metric: 'totalWallsDestroyed', target: 30, reward: 10 },
    { id: 'catalog', category: 'research', metric: 'discoveredRelics', target: 8, reward: 5 },
    { id: 'catalog_deep', category: 'research', metric: 'discoveredRelics', target: 20, reward: 15 },
    { id: 'research_start', category: 'research', metric: 'unlockedRelics', target: 1, reward: 5 },
    { id: 'research_deep', category: 'research', metric: 'unlockedRelics', target: 6, reward: 15 },
]);
export function normalizeClaimedDiscoveries(value) {
    const ids = new Set(DISCOVERIES.map(item => item.id));
    return Array.isArray(value) ? [...new Set(value.filter(id => ids.has(id)))] : [];
}
export function getDiscoveryStatus(item, stats, wallet) {
    const value = ['discoveredRelics', 'unlockedRelics'].includes(item.metric)
        ? new Set(Array.isArray(wallet[item.metric]) ? wallet[item.metric] : []).size
        : stats?.[item.metric];
    const progress = Number.isFinite(value) ? Math.min(item.target, Math.max(0, Math.floor(value))) : 0;
    const claimed = wallet.claimedDiscoveries?.includes(item.id) ?? false;
    return { progress, claimed, ready: !claimed && progress >= item.target };
}
export function claimDiscovery(wallet, stats, id) {
    const item = DISCOVERIES.find(entry => entry.id === id);
    if (!item || !getDiscoveryStatus(item, stats, wallet).ready) return wallet;
    return { ...wallet, quantumFragments: wallet.quantumFragments + item.reward,
        claimedDiscoveries: [...normalizeClaimedDiscoveries(wallet.claimedDiscoveries), id] };
}
