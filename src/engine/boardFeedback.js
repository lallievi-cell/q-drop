// Artwork and captions share semantic events. Purely informational notifications
// do not create an impact on every affected cube.
const impacts = {
    fusion: 'fusion', laser: 'laser', blast: 'blast', supernova: 'blast',
    fracture: 'fracture', shatter: 'shatter', crush: 'shatter', wall_form: 'fracture',
    exchange: 'portal', wormhole: 'portal', select_second: 'lock',
    absorb: 'pull', emission: 'emission', repulse: 'repulse',
    freeze: 'frost', double_frost: 'frost', refract: 'prism',
    corrode: 'acid', erode: 'acid', mutation: 'nebula', paradox_boost: 'nebula',
    decay: 'acid', sacrifice: 'blast', quake: 'fracture', ballast: 'fracture', impact: 'fracture',
    upgrade: 'emission', rebirth: 'rebirth', overcharge: 'prism', transform: 'nebula', eclipse: 'pull',
    combustion: 'shatter', beacon: 'emission', precision: 'prism', breach: 'fracture',
};

const commands = new Set(['laser', 'blast', 'exchange', 'select_second', 'cancel', 'stasis_start', 'big_bang', 'shield', 'shield_clear']);
const counted = new Set(['points', 'gold', 'moves', 'fragments']);
const priority = event => {
    if (event.key === 'fusion') return 5;
    if (commands.has(event.key)) return 4;
    if (event.key === 'hotzone' || event.key === 'straight' || event.key === 'apocalypse') return 3;
    if (impacts[event.key]) return 2;
    return 1;
};

const closingNotices = new Set(['streak', 'streak_decay', 'streak_shield']);

// Only events with a single possible owner belong here. Shared events such as
// gold, freeze, emission and exchange carry their actual source at the call site.
const relicByEvent = {
    rebirth: 'phoenix', duplicate: 'mirror', attract: 'magnet', impact: 'magnet', twin: 'twin_drop',
    ballast: 'ballast', crush: 'ballast', combustion: 'combustion_engine', slingshot: 'slingshot',
    thermal_core: 'thermal_core', corner: 'architect', edge: 'architect', overdrive: 'overdrive',
    resonance_gold: 'resonance', joker_ready: 'condensatore', pocket_charge: 'dimensional_pocket',
    pocket_gold: 'dimensional_pocket', streak_shield: 'metronomo', rebound: 'gravity_bounce',
    free_move: 'temporal_echo', apocalypse: 'apocalypse', apocalypse_bonus: 'apocalypse',
    paradox: 'mobius_strip', paradox_triple: 'mobius_strip', assimilation: 'assimilation',
    straight: 'sequencer', gold_double: 'diagonal', resonance: 'entanglement', double_frost: 'permafrost',
    promotion: 'sniper', triple: 'sniper', neutralize: 'sniper', sealed: 'sniper',
    overcharge: 'superconduttore', capacitor: 'superconduttore', transform: 'quake',
    eclipse: 'eclipse', eclipse_bonus: 'eclipse', lunar: 'eclipse', paradox_boost: 'controlled_paradox',
    sacrifice: 'ritual_sacrifice', shield: 'entropic_shield', shield_clear: 'entropic_shield',
    stasis_start: 'time_stasis', big_bang: 'big_bang', blast: 'unstable_core', supernova: 'supernova',
    laser_ready: 'phase_tuner',
};

function contributingRelics(events) {
    const ids = new Set();
    for (const { key, values } of events) {
        const owner = values.relic || relicByEvent[key];
        if (owner) ids.add(owner);
        for (const id of values.relics || []) ids.add(id);
    }
    return [...ids];
}

export function getRelicActivations(bursts) {
    const latest = new Map();
    for (const burst of bursts) {
        for (const id of contributingRelics(burst.events)) latest.set(id, burst.id);
    }
    return latest;
}

// These routes are independent of the primary impact on a cell. A thermal
// discharge, a mirrored cube and the fusion itself can all happen in one step.
export function getBoardTransfers(bursts) {
    const routes = new Map();
    for (const burst of bursts) {
        function connect(type, from, to) {
            const key = [type, from.r, from.c, to.r, to.c].join('/');
            routes.set(key, { id: burst.id + '/' + key, type, from, to });
        }
        for (const { c, r, key, values } of burst.events) {
            const cell = { c, r };
            if (key === 'hotzone') {
                for (const source of values.cells || [cell]) connect('thermal', source, cell);
            } else if (key === 'twin') {
                for (const lane of values.lanes || []) connect('twin', lane.from, lane.to);
            } else if (key === 'refract' && values.to) connect('prism', cell, values.to);
            else if (key === 'repulse') connect('repulsor', cell, { c: c + values.dx, r: r + values.dy });
            else if (key === 'duplicate' && values.from) connect('mirror', values.from, cell);
            else if (key === 'attract' && values.from) connect('magnet', values.from, cell);
            else if (key === 'emission' && values.from) connect('whitehole', values.from, cell);
        }
    }
    return [...routes.values()];
}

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
        relics: contributingRelics(sorted),
        title: fusions.length ? null : labels.shift(),
        details: labels,
    };
}
