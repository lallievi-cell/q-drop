// Artwork and captions share semantic events. Purely informational notifications
// do not create an impact on every affected cube.
const impacts = {
    fusion: 'fusion', laser: 'laser', blast: 'blast', supernova: 'blast',
    fracture: 'fracture', shatter: 'shatter', crush: 'shatter', wall_form: 'fracture',
    exchange: 'portal', wormhole: 'portal', select_second: 'lock',
    absorb: 'pull', attract: 'pull', emission: 'emission', repulse: 'repulse',
    freeze: 'frost', double_frost: 'frost', refract: 'prism',
    corrode: 'acid', erode: 'acid', mutation: 'nebula', paradox_boost: 'nebula',
    decay: 'acid', sacrifice: 'blast', quake: 'fracture', ballast: 'fracture', impact: 'fracture',
    upgrade: 'emission', rebirth: 'emission', overcharge: 'prism', transform: 'nebula', eclipse: 'pull',
};

const commands = new Set(['laser', 'blast', 'exchange', 'select_second', 'cancel', 'stasis_start', 'shield', 'shield_clear']);
const counted = new Set(['points', 'gold', 'moves', 'fragments']);
const priority = event => {
    if (event.key === 'fusion') return 5;
    if (commands.has(event.key)) return 4;
    if (event.key === 'hotzone' || event.key === 'straight' || event.key === 'apocalypse') return 3;
    if (impacts[event.key]) return 2;
    return 1;
};

const closingNotices = new Set(['streak', 'streak_decay', 'streak_shield']);

// A streak computed at the end of a cascade belongs to its score. It must not
// reappear at another board edge after that score has faded.
export function appendBoardBurst(bursts, burst) {
    const active = bursts.filter(item => item.expires > burst.started);
    const previous = active.filter(item => !item.captionFor).at(-1);
    const attach = previous?.events.some(event => event.key === 'fusion')
        && burst.events.every(event => closingNotices.has(event.key));
    return [...active.slice(-7), attach ? { ...burst, captionFor: previous.id } : burst];
}

export function getBoardImpacts(bursts) {
    const cells = new Map();
    for (const burst of bursts) {
        for (const [index, event] of burst.events.entries()) {
            const type = impacts[event.key];
            if (!type) continue;
            const cell = event.r + ':' + event.c;
            const previous = cells.get(cell);
            if (previous?.burstId === burst.id && priority(previous.event) >= priority(event)) continue;
            cells.set(cell, { id: burst.id + '-' + index, burstId: burst.id, type, event });
        }
    }
    return [...cells.values()];
}

export function getBoardReadout(bursts) {
    const standalone = bursts.filter(item => !item.captionFor);
    const major = standalone.filter(item => item.events.some(event => priority(event) >= 4));
    const burst = major.at(-1) || standalone.at(-1);
    if (!burst) return null;
    const related = bursts.filter(item => item.captionFor === burst.id).flatMap(item => item.events);
    const sorted = [...burst.events, ...related].sort((a, b) => priority(b) - priority(a));
    const primary = sorted[0];
    const fusions = sorted.filter(event => event.key === 'fusion');
    const details = new Map();

    for (const { key, values } of sorted.filter(event => event.key !== 'fusion')) {
        const previous = details.get(key);
        if (!previous) details.set(key, { key, values });
        else if (counted.has(key)) {
            details.set(key, { key, values: { count: previous.values.count + values.count } });
        } else if (key === 'hotzone') {
            details.set(key, { key: 'thermal_gold', values: { gold: previous.values.gold + values.gold } });
        }
    }
    const labels = [...details.values()];
    return {
        id: burst.id,
        origin: primary,
        effect: impacts[primary.key] || 'notice',
        fusionCount: fusions.length,
        points: fusions.length ? primary.values.stepPoints : 0,
        combo: fusions.length ? primary.values.combo : 0,
        cubes: fusions.reduce((sum, event) => sum + event.values.count, 0),
        title: fusions.length ? null : labels.shift(),
        details: labels,
    };
}
