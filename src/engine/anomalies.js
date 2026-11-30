export function getPhotonicRules(phase) {
    if (phase >= 9) return { moves: 20, multiplier: 8 };
    if (phase >= 6) return { moves: 15, multiplier: 5 };
    return { moves: 10, multiplier: 3 };
}

export function getRotationInterval(relics, anomaly, core) {
    const timeWarp = relics.find(relic => relic.id === 'time_warp');
    if (anomaly?.id === 'kinetic') return timeWarp?.level === 3 ? 5 : 2;
    if (timeWarp) return timeWarp.level >= 2 ? 8 : 6;
    return core === 'core_chaotic' ? 3 : 5;
}
