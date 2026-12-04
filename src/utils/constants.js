import { getPhotonicRules } from '../engine/anomalies.js';

export const GRID_SIZE = 5;
export const TARGETED_GADGETS = ['disruptor', 'unstable_core', 'wormhole'];

// AAA BLOCK PALETTE — Vivid gradients with per-level glow colors
export const COLORS = {
    '-3': 'bg-gradient-to-br from-indigo-950 via-black to-indigo-950 border border-indigo-500/30 text-indigo-500',
    '-2': 'bg-gradient-to-br from-zinc-500 via-zinc-600 to-zinc-800 text-zinc-300',
    '-1': 'bg-gradient-to-br from-stone-600 to-stone-800 text-stone-500',
    1: 'bg-gradient-to-br from-cyan-300 via-cyan-400 to-cyan-600 text-slate-900',
    2: 'bg-gradient-to-br from-blue-400 via-blue-500 to-blue-700 text-white',
    3: 'bg-gradient-to-br from-violet-400 via-indigo-500 to-indigo-700 text-white',
    4: 'bg-gradient-to-br from-purple-400 via-purple-500 to-purple-700 text-white',
    5: 'bg-gradient-to-br from-fuchsia-400 via-fuchsia-500 to-fuchsia-700 text-white',
    6: 'bg-gradient-to-br from-pink-400 via-pink-500 to-pink-700 text-white',
    7: 'bg-gradient-to-br from-rose-400 via-rose-500 to-rose-700 text-white',
    8: 'bg-gradient-to-br from-red-400 via-red-500 to-red-700 text-white',
    9: 'bg-gradient-to-br from-orange-400 via-orange-500 to-orange-700 text-white',
    10: 'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-slate-900',
};

// Per-level glow color for particle effects and shadows
export const BLOCK_GLOW = {
    '-3': 'rgba(99, 102, 241, 0.4)',
    '-2': 'rgba(161, 161, 170, 0.3)',
    '-1': 'rgba(120, 113, 108, 0.3)',
    1: 'rgba(34, 211, 238, 0.6)',
    2: 'rgba(59, 130, 246, 0.6)',
    3: 'rgba(99, 102, 241, 0.6)',
    4: 'rgba(168, 85, 247, 0.6)',
    5: 'rgba(217, 70, 239, 0.6)',
    6: 'rgba(236, 72, 153, 0.6)',
    7: 'rgba(244, 63, 94, 0.6)',
    8: 'rgba(239, 68, 68, 0.6)',
    9: 'rgba(249, 115, 22, 0.6)',
    10: 'rgba(245, 158, 11, 0.6)',
};

export const RELICS_DB = [
    {
        id: 'survey_coil', name: "Bobina di rilevamento",
        desc: "Attiva il faro. I cubi fino al [2] che lo centrano salgono di un livello prima della fusione.",
        descL2: "Il faro promuove cubi fino al [3].",
        descL3: "Il faro promuove cubi fino al [4].",
        cost: 110, tier: 2, minPhase: 4, tags: ['beacon', 'utility'],
    },
    {
        id: 'survey_tracker', name: "Tracciante",
        desc: "Attiva il faro. Centrarlo con un cubo numerato dà 3 monete, una volta ogni tre lanci.",
        descL2: "Ogni centro dà 5 monete.",
        descL3: "Ogni centro dà 7 monete.",
        cost: 50, tier: 1, minPhase: 1, tags: ['beacon', 'economy'],
    },
    {
        id: 'counterweight', name: "Contrappeso",
        desc: "Se il cubo richiamato si fonde subito, la riserva sale al valore prodotto, fino al [3].",
        descL2: "Il limite della riserva sale al [4].",
        descL3: "Il limite della riserva sale al [5].",
        cost: 105, tier: 2, minPhase: 4, tags: ['reserve', 'utility'],
    },
    {
        id: 'precision_chuck', name: "Mandrino",
        desc: "Una coppia richiamata dalla riserva si fonde fino al [2] o al [4] con Calibro. Ricarica di 3 lanci.",
        descL2: "Il limite della coppia sale al [3] o al [5] con Calibro.",
        descL3: "Il limite della coppia sale al [4] o al [6] con Calibro.",
        cost: 55, tier: 1, minPhase: 1, tags: ['reserve', 'utility'],
    },
    // 🟢 TIER 1 - COMUNI (Sbloccate da subito, costo base basso)
    {
        id: 'multiplier', name: 'Catalizzatore',
        desc: 'Bonus punti fisso (+0.5x base).',
        descL2: 'Bonus punti aumentato (+1.0x base).',
        descL3: 'Bonus punti massimo (+1.5x base). Distruggere Muri dà 500pt bonus.',
        cost: 40, icon: '🔥', color: 'from-orange-500 to-red-500', tier: 1, minPhase: 1,
        tags: ['scoring']
    },
    {
        id: 'golden_contract', name: 'Contratto Aureo',
        desc: '+20 Monete bonus a fine Fase.',
        descL2: '+40 Monete bonus a fine Fase.',
        descL3: '+75 Monete e 1 Frammento Quantico garantito.',
        cost: 50, icon: '📜', color: 'from-yellow-400 to-yellow-600', tier: 1, minPhase: 1,
        tags: ['economy']
    },
    {
        id: 'bulldozer', name: 'Schiacciasassi',
        desc: 'Distruggere un Muro dà +15 Monete.',
        descL2: 'Danneggiare un muro dà +5 Monete.',
        descL3: 'Distruggere un Muro genera un [1] o [2] al suo posto.',
        cost: 55, icon: '🚜', color: 'from-stone-400 to-stone-600', tier: 1, minPhase: 1,
        tags: ['destruction', 'economy']
    },
    {
        id: 'discount', name: 'Micro-Gravità',
        desc: 'I blocchi [1] si fondono in 2 unità.',
        descL2: 'Anche i blocchi [2] si fondono in 2 unità.',
        descL3: 'Anche i blocchi [3] si fondono in 2 unità.',
        cost: 60, icon: '🪶', color: 'from-indigo-400 to-purple-500', tier: 1, minPhase: 1, isUnlockable: true, unlockCost: 80,
        tags: ['utility']
    },
    {
        id: 'scavenger', name: 'Cercatore',
        desc: 'Ogni fusione: 20% di droppare +5 Monete.',
        descL2: 'Probabilità sale al 40%.',
        descL3: 'Drop monete +15 e chance di droppare 1 Frammento.',
        cost: 45, icon: '🔍', color: 'from-emerald-400 to-emerald-600', tier: 1, minPhase: 1,
        tags: ['economy']
    },
    {
        id: 'twin_drop', name: 'Doppio Lancio',
        desc: 'Ogni 5 lanci, il blocco si sdoppia.',
        descL2: 'Triggera ogni 3 lanci.',
        descL3: 'I blocchi sdoppiati arrivano con +1 al loro valore.',
        cost: 65, icon: '👯', color: 'from-pink-400 to-rose-500', tier: 1, minPhase: 1,
        tags: ['utility']
    },
    {
        id: 'recycler', name: 'Riciclatore',
        desc: 'Fusioni al bordo: 25% di recuperare +1 Mossa.',
        descL2: 'Probabilità di recupero mossa sale al 50%.',
        descL3: 'Recupero garantito (100%) e pulizia Hazard adiacenti.',
        cost: 50, icon: '♻️', color: 'from-teal-400 to-emerald-500', tier: 1, minPhase: 1, isUnlockable: true, unlockCost: 75,
        tags: ['gravity', 'utility']
    },
    {
        id: 'permafrost', name: 'Gelo Perenne',
        desc: 'Fonditi col ghiaccio! Usa blocchi congelati come normali.',
        descL2: 'I blocchi scongelati valgono il doppio (x2 pt).',
        descL3: 'Scongelare un blocco ne congela un altro casuale (Loop).',
        cost: 70, icon: '🧊', color: 'from-cyan-300 to-cyan-500', tier: 1, minPhase: 3, isUnlockable: true, unlockCost: 90,
        tags: ['utility']
    },
    {
        id: 'condensatore', name: 'Condensatore',
        desc: 'Mega-Merge (4+): 15% chance ricarica Joker.',
        descL2: 'Mega-Merge (4+): 30% chance ricarica Joker.',
        descL3: 'God-Merge (6+): Ricarica istantanea del Joker.',
        cost: 55, icon: '🔋', color: 'from-blue-400 to-cyan-500', tier: 1, minPhase: 1, isUnlockable: true, unlockCost: 80,
        tags: ['utility', 'gravity']
    },
    {
        id: 'metronomo', name: 'Metronomo',
        desc: 'Lo Streak base sale di +0.40x a mossa.',
        descL2: 'Lo Streak sale di +0.60x a mossa.',
        descL3: 'Scudo Streak: il primo errore mantiene lo streak intatto.',
        cost: 65, icon: '⏱️', color: 'from-amber-400 to-orange-500', tier: 1, minPhase: 1,
        tags: ['score', 'combo']
    },
    {
        id: 'dimensional_pocket', name: 'Tasca Dimensionale',
        desc: 'Il pezzo in Riserva ha il 30% di probabilità di crescere (+1) ad ogni mossa (Cap 6).',
        descL2: 'Probabilità di crescita sale al 60% (Cap 8).',
        descL3: 'Crescita garantita ogni mossa (Cap 10). Se il pezzo fonde subito al lancio: +15 Oro.',
        cost: 60, icon: '🎒', color: 'from-indigo-400 to-blue-600', tier: 1, minPhase: 1, isUnlockable: true, unlockCost: 150,
        tags: ['tactics', 'utility']
    },
    {
        id: 'thermal_core', name: 'Cuore Termico',
        desc: 'Cella centrale (2,2) è una Hotzone permanente.',
        descL2: 'Hotzone centrale premiata con +20 Oro invece di +10.',
        descL3: 'Hotzone permanenti anche ai 4 angoli della griglia.',
        cost: 75, icon: '☀️', color: 'from-orange-500 to-red-600', tier: 1, minPhase: 1, isUnlockable: true, unlockCost: 120,
        tags: ['economy', 'scoring']
    },
    {
        id: 'gravity_bounce', name: 'Rimbalzo Gravitazionale',
        desc: 'Caduta 4+: 30% chance di recuperare la mossa.',
        descL2: 'Caduta 4+: 60% chance di recuperare la mossa.',
        descL3: 'Caduta 4+: 100% chance mossa e +10 Oro bonus.',
        cost: 60, icon: '⚡', color: 'from-yellow-400 to-amber-600', tier: 1, minPhase: 1, isUnlockable: true, unlockCost: 100,
        tags: ['gravity', 'utility']
    },
    {
        id: 'architect', name: 'Architetto',
        desc: 'Fusioni negli angoli valgono x3 punti.',
        descL2: 'Angoli x3 e Bordi x1.5 punti.',
        descL3: 'Bordi x2. Angoli x3 e +2 Promozione (Max [10]).',
        cost: 70, icon: '🏗️', color: 'from-blue-500 to-indigo-600', tier: 1, minPhase: 1, isUnlockable: true, unlockCost: 120,
        tags: ['scoring', 'logic']
    },
    {
        id: 'critical_mass', name: 'Massa Critica',
        desc: 'Le fusioni richiedono 4 pezzi, ma valgono x2 Punteggio.',
        descL2: 'Punteggio x3.',
        descL3: 'Punteggio x3. Il pezzo generato dalla fusione sale di +2 livelli.',
        cost: 65, icon: '⚛️', color: 'from-purple-600 to-indigo-900', tier: 1, minPhase: 1,
        tags: ['scoring', 'logic']
    },
    {
        id: 'combustion_engine', name: 'Motore a Combustione',
        desc: 'Fondere tre blocchi [1] restituisce +1 Mossa.',
        descL2: 'Fondere blocchi [1] o [2] restituisce +1 Mossa.',
        descL3: 'Restituisce +2 Mosse e distrugge un Muro casuale.',
        cost: 65, icon: '⚙️', color: 'from-orange-600 to-red-700', tier: 1, minPhase: 1,
        tags: ['utility', 'logic']
    },

    // 🔵 TIER 2 - AVANZATE (Sbloccate da Fase 4+, costo medio)
    {
        id: 'quake', name: 'Terremoto',
        desc: 'Rotazione distrugge un [1] casuale (+punti).',
        descL2: 'Distrugge TUTTI gli [1] sulla riga bassa (+punti).',
        descL3: 'Prende di mira Muri, trasformandoli in pezzi [1].',
        cost: 95, icon: '🌋', color: 'from-red-500 to-red-800', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 180,
        tags: ['destruction', 'scoring']
    },
    {
        id: 'last_breath', name: 'Ultimo Respiro',
        desc: 'Se hai 5 o meno Mosse, il punteggio è x5.0.',
        descL2: '5 Mosse = x5.0 | 3 Mosse = x10.0.',
        descL3: 'Il bonus scala fino a x30.0 quando resta solo 1 Mossa!',
        cost: 125, icon: '💓', color: 'from-red-600 to-rose-900', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 250,
        tags: ['scoring']
    },
    {
        id: 'ballast', name: 'Zavorra',
        desc: 'I blocchi [6+] sono Pesanti: scambiano posizione con i [1-2] sottostanti.',
        descL2: 'Anche i blocchi [5+] diventano Pesanti.',
        descL3: 'Schiacciamento: Se un Pesante scambia con un [1], lo distrugge e guadagna +1 Valore.',
        cost: 110, icon: '⚓', color: 'from-blue-800 to-slate-900', tier: 2, minPhase: 4,
        tags: ['gravity', 'logic']
    },
    {
        id: 'time_warp', name: 'Dilatazione',
        desc: 'La rotazione scatta ogni 6 mosse.',
        descL2: 'La rotazione scatta ogni 8 mosse.',
        descL3: 'La plancia ruota ogni 8 mosse, ogni 5 durante l’Anomalia Cinetica.',
        cost: 110, icon: '⏳', color: 'from-blue-400 to-sky-600', tier: 2, minPhase: 4,
        tags: ['gravity']
    },
    {
        id: 'capitalist', name: 'Capitalismo',
        desc: '+0.1x Punti ogni 40 Monete (Max +10.0x).',
        descL2: '+0.2x Punti ogni 40 Monete (Max +20.0x).',
        descL3: '+0.3x Punti ogni 40 Monete (Max +35.0x).',
        cost: 125, icon: '💎', color: 'from-sky-300 to-blue-500', tier: 2, minPhase: 4,
        tags: ['economy', 'scoring']
    },
    {
        id: 'giroscopio', name: 'Giroscopio',
        desc: 'Mostra il verso della prossima rotazione.',
        descL2: 'Scegli una rotazione di 90° in senso orario o antiorario.',
        descL3: 'Quando scatta la rotazione, scegli la direzione della gravità.',
        cost: 110, icon: '🎡', color: 'from-indigo-400 to-purple-600', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 180,
        tags: ['gravity', 'utility']
    },
    {
        id: 'slingshot', name: 'Effetto Fionda',
        desc: 'Fusioni puramente da rotazione valgono x3.',
        descL2: 'Fusioni da rotazione valgono x5.',
        descL3: 'Se la rotazione causa un Mega-Merge, rida 1 Mossa.',
        cost: 100, icon: '🪃', color: 'from-lime-400 to-green-600', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 250,
        tags: ['gravity', 'scoring']
    },
    {
        id: 'sniper', name: 'Cecchino Spaziale',
        desc: 'Se cade 4+ celle, promuove (+1) i blocchi [1-4] adiacenti alla fusione.',
        descL2: 'L\'onda d\'urto promuove tutti i blocchi [1-4] in un\'area 3x3.',
        descL3: 'I blocchi promossi valgono x3 pt se fusi subito. Sigilla Anomalie.',
        cost: 115, icon: '🎯', color: 'from-orange-400 to-orange-700', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 300,
        tags: ['utility']
    },
    {
        id: 'magnet', name: 'Calamita Quantica',
        desc: 'Attira blocchi da 2 celle per formare fusioni.',
        descL2: 'Raggio aumentato a 3 celle di distanza.',
        descL3: 'Cascate magnetiche innescano mini-detonazioni sicure.',
        cost: 130, icon: '🧲', color: 'from-blue-600 to-indigo-800', tier: 2, minPhase: 4,
        tags: ['utility']
    },
    {
        id: 'mirror', name: 'Riflesso Cosmico',
        desc: 'Mega-Merge 4+ crea un clone in campo.',
        descL2: 'Mega-Merge 4+ crea DUE cloni.',
        descL3: 'Il clone generato nasce di livello +1!',
        cost: 105, icon: '🪞', color: 'from-slate-400 to-stone-500', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 200,
        tags: ['utility']
    },
    {
        id: 'phase_tuner',
        name: 'Sintonizzatore di Fase',
        desc: 'Il Laser ha +1 carica per ogni fase (2 usi totali).',
        descL2: 'Il Laser ha +2 cariche per ogni fase (3 usi totali).',
        descL3: 'Ogni 3 fusioni [4+] ricaricano +1 carica Laser.',
        cost: 115,
        icon: '🛰️',
        color: 'from-blue-400 to-indigo-600',
        tier: 2,
        minPhase: 3,
        tags: ['utility', 'arsenal']
    },
    {
        id: 'cascade_amp', name: 'Ampli Cascata',
        desc: 'Crescita combo accelerata (+2 per reazione).',
        descL2: 'Crescita combo massima (+3 per reazione).',
        descL3: 'Combo +3. Al 5° step genera un Buco Bianco (Pezzo [3] bonus).',
        cost: 135, icon: '🔗', color: 'from-purple-400 to-fuchsia-600', tier: 2, minPhase: 4,
        tags: ['scoring']
    },
    {
        id: 'modular_interface', name: 'Interfaccia Modulare',
        desc: '+2 slot extra per le reliquie (il primo occupato da questa).',
        descL2: '+3 slot extra totali (il primo occupato da questa).',
        descL3: '+4 slot extra totali (il primo occupato da questa).',
        cost: 140, icon: '🧩', color: 'from-indigo-500 to-cyan-500', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 350,
        tags: ['utility', 'gravity']
    },
    {
        id: 'resonance', name: 'Risonanza',
        desc: 'Cascate pazzesche erogano +10 Oro sul posto.',
        descL2: 'Le cascate erogano +25 Oro fisso.',
        descL3: 'Esplosioni rivelano Frammenti nelle Hotzone.',
        cost: 105, icon: '📳', color: 'from-sky-500 to-indigo-600', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 250,
        tags: ['economy']
    },
    {
        id: 'quantum_infuser', name: 'Infusore Quantico',
        desc: 'Chance rara (8%) che appaia un blocco [5] al lancio.',
        descL2: 'Chance per blocchi [5] (6%) e [6] (4%).',
        descL3: 'Chance per blocchi [5] (6%), [6] (4%) e [7] (2%).',
        cost: 115, icon: '🧪', color: 'from-purple-500 to-emerald-600', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 400,
        tags: ['utility']
    },
    {
        id: 'sequencer', name: 'Sequenziatore',
        desc: 'Fonde 3 numeri in scala (1..3). Punti x1.5.',
        descL2: 'Scala fino a 4 pezzi (1..4). Punti x3.',
        descL3: 'Scala fino a 5 pezzi (1..5). Punti x10!',
        cost: 115, icon: '🔢', color: 'from-blue-500 to-indigo-600', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 200,
        tags: ['logic', 'scoring']
    },
    {
        id: 'sbriciolatore', name: 'Sbriciolatore',
        desc: 'Muro distrutto = +0.1x Moltiplicatore permanente (Cap +10x).',
        descL2: 'Muro distrutto = +0.2x Moltiplicatore permanente (Cap +20x).',
        descL3: 'Muro = +0.3x (Cap +30x) E distruzione muro dà +500pt bonus.',
        cost: 120, icon: '🔨', color: 'from-stone-500 to-amber-900', tier: 2, minPhase: 4, isUnlockable: true, unlockCost: 250,
        isLucid: true,
        tags: ['scoring', 'destruction']
    },
    {
        id: 'mobius_strip', name: 'Nastro di Möbius',
        desc: 'I bordi Destro e Sinistro comunicano.',
        descL2: 'Comunicano anche i bordi Alto e Basso (Toroide).',
        descL3: 'Fusioni "Paradosso" ai bordi = Punti x3 e Danno Muri.',
        cost: 150, icon: '♾️', color: 'from-indigo-500 to-fuchsia-500', tier: 3, minPhase: 7, isUnlockable: true, unlockCost: 500,
        tags: ['logic', 'utility']
    },
    {
        id: 'assimilation', name: 'Legge dell\'Assimilazione',
        desc: 'Un [6+] fonde mangiando pezzi di 1 liv inf (Es: 6-6-5).',
        descL2: 'Un [6+] può mangiare pezzi fino a 2 liv inf (Es: 7-6-5).',
        descL3: 'A fine caduta, il peso di un [8+] disintegra gli [1] o [2] sottostanti.',
        cost: 160, icon: '🦠', color: 'from-green-600 to-emerald-900', tier: 3, minPhase: 8,
        tags: ['logic', 'destruction']
    },
    {
        id: 'extreme_pressure', name: 'Pressione Estrema',
        desc: 'Ogni cella occupata oltre la 15ma dà +1.0x Punteggio (Max +10.0x).',
        descL2: 'Oltre la 10ma cella dà +1.5x (Max +22.5x).',
        descL3: 'Oltre la 10ma cella dà +2.0x (Max +30.0x). Se la griglia ha 23+ blocchi, recuperi +1 Mossa per fusione.',
        cost: 180, icon: '🧱', color: 'from-slate-700 to-black', tier: 3, minPhase: 7,
        tags: ['scoring', 'utility']
    },
    // 🟣 TIER 3 - EPICHE (Sbloccate da Fase 7+, costo drammatico)
    {
        id: 'diagonal', name: 'Asse Diagonale',
        desc: 'Sblocca Fusioni diagonali in tutta la griglia.',
        descL2: 'Fusioni in diagonale valgono Punti e Oro x2.',
        descL3: 'Fusioni diagonali estendono il raggio magnetico automat.',
        cost: 180, icon: '✨', color: 'from-amber-400 to-orange-500', tier: 3, minPhase: 7, isUnlockable: true, unlockCost: 350,
        tags: ['utility', 'scoring']
    },
    {
        id: 'phoenix', name: 'Fenice',
        desc: '30% chance che blocco distrutto rinasca [1].',
        descL2: '60% chance di rinascita (anche come [2]).',
        descL3: '100% rinascita. I blocchi [8+] tornano intatti!',
        cost: 190, icon: '🔥', color: 'from-rose-500 to-orange-600', tier: 3, minPhase: 7,
        tags: ['utility']
    },
    {
        id: 'overdrive', name: 'Overdrive',
        desc: 'Rotazione conferisce x2 Punti per 3 mosse.',
        descL2: 'Durata estesa a 5 mosse post-rotazione.',
        descL3: 'Le fusioni effettuate raddoppiano il refill barra Target.',
        cost: 200, icon: '⚡', color: 'from-yellow-300 to-amber-600', tier: 3, minPhase: 7,
        tags: ['scoring', 'gravity']
    },
    {
        id: 'eclipse', name: 'Eclissi',
        desc: 'Ogni 10 mosse auto-distrugge pezzo peggiore (+Punti).',
        descL2: 'Avviene ogni 7 mosse.',
        descL3: 'Invece di distruggerlo, Muta il blocco promuovendolo a [3].',
        cost: 220, icon: '🌘', color: 'from-slate-700 to-black', tier: 3, minPhase: 7, isUnlockable: true, unlockCost: 350,
        tags: ['destruction', 'utility']
    },
    {
        id: 'apocalypse', name: 'Apocalisse',
        desc: 'Combo 6+ devasta tutti i blocchi [1] e [2] del tabellone.',
        descL2: 'Devasta i blocchi donando un pieno compenso.',
        descL3: 'La devastazione spazza via anche Anomalie e Ghiaccio.',
        cost: 215, icon: '💥', color: 'from-red-600 to-rose-900', tier: 3, minPhase: 7, isUnlockable: true, unlockCost: 500,
        tags: ['destruction', 'utility']
    },
    {
        id: 'entanglement', name: 'Entanglement',
        desc: 'Portali 🌀: i blocchi scambiati ottengono +1 al valore.',
        descL2: 'Se i blocchi sono uguali, si fondono (x2 punti).',
        descL3: 'Il Portale scambia ora 2 coppie di blocchi (4 pezzi).',
        cost: 160, icon: '🌌', color: 'from-purple-500 to-pink-600', tier: 3, minPhase: 7, isUnlockable: true, unlockCost: 450,
        tags: ['utility', 'combo', 'gravity']
    },
    {
        id: 'superconduttore', name: 'Superconduttore',
        desc: 'Il CAP dello Streak sale a 5.0x.',
        descL2: 'Il CAP dello Streak sale a 8.0x.',
        descL3: 'Mantenere il CAP x3 turni genera un blocco [10].',
        cost: 200, icon: '🔌', color: 'from-yellow-400 to-orange-600', tier: 3, minPhase: 7, isUnlockable: true, unlockCost: 500,
        tags: ['score', 'combo']
    },
];

// 🧬 CORES STARTING CLASSES
export const CORES_DB = [
    { id: 'core_standard', name: 'Nucleo Standard', desc: 'Bilanciamento perfetto. Nessun malus, nessun bonus.', icon: '⚛️', color: 'from-slate-400 to-slate-600', unlockCost: 0 },
    { id: 'core_caliber', name: "Calibro", desc: "Riserva iniziale [2]. Fondi una coppia dalla riserva fino al [3], ogni 3 lanci. Parti senza Laser.", unlockCost: 0 },
    { id: 'core_cartographer', name: "Cartografo", desc: "Segui il faro. Ogni 2 centri recuperi un Laser esaurito. Parti senza Joker.", unlockCost: 0 },
    { id: 'core_heavy', name: 'Nucleo Pesante', desc: 'Inizi con lo Schiacciasassi. I Muri spawnano fin dalla Fase 1!', icon: '🪨', color: 'from-stone-500 to-stone-800', unlockCost: 100 },
    { id: 'core_chaotic', name: 'Nucleo Caotico', desc: 'Rotazione ogni 3 mosse. Combo Multiplier parte da x2 fisse.', icon: '🌀', color: 'from-fuchsia-500 to-purple-800', unlockCost: 200 },
    { id: 'core_greedy', name: 'Nucleo Avaro', desc: 'Shop scontato del 30%. Zero Oro bonus per le mosse avanzate.', icon: '🪙', color: 'from-amber-400 to-yellow-600', unlockCost: 300 }
];

// ── ANOMALY SYSTEM ──
export const ANOMALY_INTERVAL = 3; // Every 3 phases

export const ANOMALIES_DB = [
    { id: 'parallax', name: "Parallasse", desc: "Centra il faro con un cubo numerato entro tre lanci. Se lo manchi, il terzo cubo numerato gela. Al massimo due cubi restano gelati dal boss.", challenger: true },
    { id: 'gatekeeper', name: "Il Doganiere", desc: "Una serranda chiude una corsia per due lanci. Cambia corsia seguendo le luci rosse. L’ultimo ingresso utile resta libero.", challenger: true },
    { id: 'kinetic', name: 'Anomalia Cinetica', subtitle: 'Il Caos', icon: '🌪️', color: 'from-orange-500 to-red-600', desc: 'La plancia ruota ogni 2 mosse.', effect: 'Rotazione ogni 2 mosse, ogni 5 con Dilatazione L3' },
    { id: 'entropic', name: 'Anomalia Entropica', subtitle: 'Il Buio', icon: '🌑', color: 'from-slate-600 to-slate-900', desc: 'Il prossimo cubo è nascosto e la riserva è bloccata.', effect: 'Nasconde il prossimo pezzo e disabilita la Riserva' },
    { id: 'petrifying', name: 'Anomalia Pietrificante', subtitle: 'La Pietrificazione', icon: '🪨', color: 'from-stone-500 to-stone-800', desc: 'Nessun nuovo muro a inizio fase. A ogni rotazione ne cade uno.', effect: 'Spawn dinamico di muri ad ogni rotazione' },
    { id: 'photonic', name: 'Anomalia Fotonica', subtitle: 'Il Lampo', icon: '⚡', color: 'from-yellow-400 to-amber-600', desc: 'Fase 3: 10 mosse, punti ×3. Fase 6: 15 mosse, ×5. Dalla fase 9: 20 mosse, ×8.', effect: 'Mosse e punti scalano con la fase' },
    { id: 'event_horizon', name: 'Orizzonte degli Eventi', subtitle: 'La Singolarità', icon: '⭕', color: 'from-black to-slate-900', desc: 'Un buco nero occupa la casella centrale per tutta la fase.', effect: 'Buco Nero permanente al centro (2,2)' },
    { id: 'seismic', name: 'Sismica', subtitle: 'Il Tremore', icon: '🌋', color: 'from-orange-600 to-stone-900', desc: 'Ogni 3 mosse un terremoto sposta un cubo in una casella vicina libera.', effect: 'Sposta un blocco casuale ogni 3 mosse' },
    { id: 'mutant', name: 'Mutante', subtitle: 'Il Decadimento', icon: '🦠', color: 'from-green-500 to-emerald-900', desc: 'A ogni rotazione, il cubo di valore più alto perde un livello.', effect: 'Declassa il blocco di valore massimo ad ogni rotazione' },
];

// ── GADGET SYSTEM (BASE TOOLS) ──
export const GADGETS_DB = [
    { id: 'disruptor', name: 'Laser', icon: '⚡', color: 'from-orange-400 to-red-600', desc: 'Distrugge istantaneamente un blocco selezionato (1 uso/fase).' },
    { id: 'dark_matter', name: 'Joker', icon: '🌌', color: 'from-purple-500 to-indigo-700', desc: 'Sostituisce il prossimo pezzo con Materia Oscura [0] (1 uso/fase).' }
];


export function getRelicTier(relic) {
    return relic.tier || RELICS_DB.find(item => item.id === relic.id)?.tier || 1;
}

// ── ARTEFATTI ATTIVI (Ex Rare Relics) ──
export const RARE_RELICS_DB = [
    { id: 'parallax_recall', name: "Richiamo", desc: "Attiva il faro. Un centro copia il valore del cubo in riserva e scongela i cubi che toccano un suo lato.", originBoss: 'parallax', rarity: 'rare', cost: 200, type: 'passive', tags: ['beacon', 'reserve'] },
    { id: 'breach_bit', name: "Punta di varco", desc: "Il primo cubo numerato che atterra contro un muro ogni tre lanci gli toglie uno strato.", originBoss: 'gatekeeper', rarity: 'rare', cost: 200, type: 'passive', tags: ['destruction'] },
    { id: 'unstable_core', name: 'Detonatore', desc: 'In un’area di 3×3 caselle distrugge i cubi da 1 a 4 e toglie uno strato ai muri.', icon: '🧨', color: 'from-violet-500 to-fuchsia-700', rarity: 'rare', cost: 200, type: 'active', cooldown: 'two_rotations', tags: ['destruction'] },
    { id: 'temporal_echo', name: 'Eco Temporale', desc: 'Ogni quarto lancio lascia intatto il contatore delle mosse.', icon: '⏰', color: 'from-teal-400 to-cyan-600', rarity: 'rare', cost: 200, type: 'passive', tags: ['gravity'] },
    { id: 'entropic_shield', name: 'Scudo Cinetico', desc: 'Una volta per partita recuperi metà delle mosse iniziali della fase, almeno 5, quando le esaurisci o resti bloccato. Se la plancia è bloccata, elimina anche i cubi da 1 a 3.', icon: '🛡️', color: 'from-sky-400 to-blue-700', rarity: 'rare', cost: 200, type: 'passive', tags: ['utility'] },
    { id: 'supernova', name: 'Evolutore', desc: 'Aumenta di uno il valore di tutti i cubi numerati, fino a 10.', icon: '🧬', color: 'from-rose-400 to-red-700', rarity: 'rare', cost: 200, type: 'active', cooldown: 'run', tags: ['utility'] },
    { id: 'wormhole', name: 'Wormhole', desc: 'Scegli due blocchi sulla plancia per scambiarli di posto.', icon: '🕳️', color: 'from-purple-400 to-indigo-800', rarity: 'rare', cost: 200, type: 'active', cooldown: 'phase', tags: ['utility'] },
    { id: 'big_bang', name: 'Big Bang', desc: 'Rimescola i blocchi fra le caselle occupate. Le nuove adiacenze possono generare fusioni.', icon: '💥', color: 'from-orange-500 to-yellow-500', rarity: 'rare', cost: 250, type: 'active', cooldown: 'phase', tags: ['gravity'] },
    { id: 'time_stasis', name: 'Stasi Temporale', desc: 'Ferma il conto alla rovescia della rotazione per i prossimi 5 lanci.', icon: '⏳', color: 'from-amber-200 to-yellow-400', rarity: 'rare', cost: 250, type: 'active', cooldown: 'phase', tags: ['gravity'] },
    { id: 'controlled_paradox', name: 'Paradosso Controllato', desc: 'Le nebulose aumentano di uno il valore dei cubi, fino a 10. I buchi neri inghiottono solo i muri.', icon: '🌌', color: 'from-fuchsia-500 to-indigo-600', rarity: 'rare', cost: 250, type: 'passive', tags: ['utility', 'logic'] },
    { id: 'ritual_sacrifice', name: 'Sacrificio Rituale', desc: 'A ogni rotazione sacrifica il cubo di valore più basso. I cubi da 1 a 6 che ne toccano un lato salgono di un livello.', icon: '🩸', color: 'from-red-600 to-rose-900', rarity: 'rare', cost: 250, type: 'passive', tags: ['destruction', 'utility'] },
];

export const formatCompactNumber = (number) => {
    if (!number) return '0';
    if (number < 10000) return number.toLocaleString();
    if (number < 1000000) return (number / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return (number / 1000000).toFixed(2).replace(/\.00$/, '') + 'M';
};
export const getRelicDescriptions = (relic) => {
    if (!relic) return [];
    const template = RELICS_DB.find(item => item.id === relic.id) || RARE_RELICS_DB.find(item => item.id === relic.id);
    const { desc, descL2, descL3 } = { ...template, ...relic };
    const levels = [];
    if (desc) levels.push({ level: 1, text: desc });
    if (descL2) levels.push({ level: 2, text: descL2 });
    if (descL3) levels.push({ level: 3, text: descL3 });

    // Filter based on current level (optional: could show all but dimmed?)
    // User requested showing "anche dei lv precedenti", so we show everything up to current level.
    const currentLevel = relic.level || 1;
    return levels.filter(l => l.level <= currentLevel);
};

export const calculateMaxRelicSlots = (metaUpgrades, activeRelics) => {
    const baseSlots = metaUpgrades?.relicSlots || 4;
    const modularRelic = activeRelics?.find(r => r.id === 'modular_interface');
    const extraSlots = modularRelic ? (modularRelic.level === 1 ? 2 : (modularRelic.level === 2 ? 3 : 4)) : 0;
    return baseSlots + extraSlots;
};
export const calculateStreakMultiplier = (launchStreak, activeRelics) => {
    if (!activeRelics) return 1.0 + (launchStreak * 0.25);

    const metronomoRelic = activeRelics.find(r => r.id === 'metronomo');
    const metronomoLvl = metronomoRelic?.level || 1;
    const streakStep = metronomoRelic ? (metronomoLvl >= 2 ? 0.60 : 0.40) : 0.25;
    const streakMult = 1.0 + (launchStreak * streakStep);

    const scRelic = activeRelics.find(r => r.id === 'superconduttore');
    const scLvl = scRelic?.level || 1;
    const maxCap = scRelic ? (scLvl >= 2 ? 8.0 : 5.0) : 3.0;

    return Math.min(maxCap, streakMult);
};
export const calculateCurrentMultipliers = (activeRelics, activeAnomaly, launchStreak, phaseScoreMultiplier, movesLeft, gold = 0, totalWallsDestroyed = 0, occupiedCells = 0, phase = 3) => {
    const multipliers = [];

    // --- 1. BASE MULTIPLIER (Additive) ---
    let baseMult = 1.0;
    
    // Catalizzatore (multiplier)
    const multiplierRelic = activeRelics?.find(r => r.id === 'multiplier');
    if (multiplierRelic) {
        const catLvl = multiplierRelic.level || 1;
        const catBonus = catLvl === 1 ? 0.5 : catLvl === 2 ? 1.0 : 1.5;
        baseMult += catBonus;
        multipliers.push({ id: 'multiplier', name: 'Catalizzatore', val: 1 + catBonus, icon: '🔥', type: 'additive' });
    }

    // Sbriciolatore
    const sformerRelic = activeRelics?.find(r => r.id === 'sbriciolatore');
    if (sformerRelic) {
        const sLvl = sformerRelic.level || 1;
        const bonusPerWall = sLvl === 1 ? 0.1 : (sLvl === 2 ? 0.2 : 0.3);
        const maxSBonus = sLvl === 1 ? 10.0 : (sLvl === 2 ? 20.0 : 30.0);
        const sBonus = Math.min(maxSBonus, (totalWallsDestroyed || 0) * bonusPerWall);
        if (sBonus > 0) {
            baseMult += sBonus;
            multipliers.push({ id: 'sbriciolatore', name: 'Sbriciolatore', val: 1 + sBonus, icon: '🔨', type: 'additive' });
        }
    }

    // Capitalismo
    const capRelic = activeRelics?.find(r => r.id === 'capitalist');
    if (capRelic) {
        const capLvl = capRelic.level || 1;
        const capFactor = capLvl === 1 ? 0.1 : (capLvl === 2 ? 0.2 : 0.3);
        const capMax = capLvl === 1 ? 10.0 : (capLvl === 2 ? 20.0 : 35.0);
        const capBonus = Math.min(capMax, Math.floor(gold / 40) * capFactor);
        if (capBonus > 0) {
            baseMult += capBonus;
            multipliers.push({ id: 'capitalist', name: 'Capitalismo', val: 1 + capBonus, icon: '💰', type: 'additive' });
        }
    }

    // Pressione Estrema (Extreme Pressure)
    const epRelic = activeRelics?.find(r => r.id === 'extreme_pressure');
    if (epRelic) {
        const epLvl = epRelic.level || 1;
        let epBonus = 0;
        if (epLvl === 1 && occupiedCells > 15) epBonus = Math.min(10, (occupiedCells - 15) * 1);
        else if (epLvl >= 2 && occupiedCells > 10) {
            const factor = epLvl === 2 ? 1.5 : 2.0;
            const max = epLvl === 2 ? 22.5 : 30;
            epBonus = Math.min(max, (occupiedCells - 10) * factor);
        }
        if (epBonus > 0) {
            baseMult += epBonus;
            multipliers.push({ id: 'extreme_pressure', name: 'Pressione', val: 1 + epBonus, icon: '🧱', type: 'additive' });
        }
    }

    // --- 2. MULTIPLICATIVE LAYERS ---
    
    // Streak Multiplier
    const streakMult = calculateStreakMultiplier(launchStreak, activeRelics);
    if (streakMult > 1) {
        multipliers.push({ id: 'streak', name: 'Serie', val: streakMult, icon: '🔥', type: 'multiplicative' });
    }

    // Singolarità (Permanent Phase Multiplier)
    if (phaseScoreMultiplier > 1) {
        multipliers.push({ id: 'singularity', name: 'Singolarità', val: phaseScoreMultiplier, icon: '🔯', type: 'multiplicative' });
    }

    // Anomalia Fotonica
    if (activeAnomaly?.id === 'photonic') {
        multipliers.push({ id: 'photonic', name: 'Fotonica', val: getPhotonicRules(phase).multiplier, icon: '⚡', type: 'multiplicative' });
    }

    // Ultimo Respiro
    const lbRelic = activeRelics?.find(r => r.id === 'last_breath');
    if (lbRelic && movesLeft <= 5) {
        const lbLvl = lbRelic.level || 1;
        let lbMult = 5.0;
        if (lbLvl === 2 && movesLeft <= 3) lbMult = 10.0;
        else if (lbLvl === 3) lbMult = Math.max(5, 30 / Math.max(1, movesLeft));
        multipliers.push({ id: 'last_breath', name: 'Ultimo Respiro', val: lbMult, icon: '💓', type: 'multiplicative' });
    }

    // Massa Critica
    const cmRelic = activeRelics?.find(r => r.id === 'critical_mass');
    if (cmRelic) {
        const cmMult = cmRelic.level >= 2 ? 3.0 : 2.0;
        multipliers.push({ id: 'critical_mass', name: 'Massa Critica', val: cmMult, icon: '⚛️', type: 'multiplicative' });
    }

    // Paradosso Controllato (Rare)
    const cpRelic = activeRelics?.find(r => r.id === 'controlled_paradox');
    if (cpRelic && activeAnomaly) {
        multipliers.push({ id: 'paradox', name: 'Paradosso', val: 1.5, icon: '🌌', type: 'multiplicative' });
    }

    const totalMultiplicative = multipliers.filter(m => m.type === 'multiplicative').reduce((acc, m) => acc * m.val, 1);
    const total = baseMult * totalMultiplicative;
    return { multipliers, total, baseMult };
};


// 🌌 CONSTELLATIONS DB (Meta-Shop Skill Trees)
export const CONSTELLATIONS_DB = [
    {
        id: 'space',
        nameKey: 'constellation.space',
        descKey: 'constellation.space.desc',
        color: 'from-indigo-500 to-purple-600',
        icon: '🌌',
        nodes: [
            { relicId: 'discount', cost: 80 },
            { relicId: 'architect', cost: 120 },
            { relicId: 'mirror', cost: 200 },
            { relicId: 'diagonal', cost: 350 },
            { relicId: 'mobius_strip', cost: 500 }
        ]
    },
    {
        id: 'destruction',
        nameKey: 'constellation.destruction',
        descKey: 'constellation.destruction.desc',
        color: 'from-orange-500 to-red-600',
        icon: '💥',
        nodes: [
            { relicId: 'recycler', cost: 75 },
            { relicId: 'quake', cost: 180 },
            { relicId: 'sbriciolatore', cost: 250 },
            { relicId: 'eclipse', cost: 350 },
            { relicId: 'apocalypse', cost: 500 }
        ]
    },
    {
        id: 'gravity',
        nameKey: 'constellation.gravity',
        descKey: 'constellation.gravity.desc',
        color: 'from-blue-500 to-cyan-500',
        icon: '🎡',
        nodes: [
            { relicId: 'gravity_bounce', cost: 100 },
            { relicId: 'giroscopio', cost: 180 },
            { relicId: 'slingshot', cost: 250 },
            { relicId: 'sniper', cost: 300 },
            { relicId: 'entanglement', cost: 450 }
        ]
    },
    {
        id: 'mastery',
        nameKey: 'constellation.mastery',
        descKey: 'constellation.mastery.desc',
        color: 'from-yellow-400 to-amber-600',
        icon: '⚡',
        nodes: [
            { relicId: 'condensatore', cost: 80 },
            { relicId: 'sequencer', cost: 200 },
            { relicId: 'last_breath', cost: 250 },
            { relicId: 'modular_interface', cost: 350 },
            { relicId: 'superconduttore', cost: 500 }
        ]
    },
    {
        id: 'anomaly',
        nameKey: 'constellation.anomaly',
        descKey: 'constellation.anomaly.desc',
        color: 'from-emerald-500 to-teal-600',
        icon: '☢️',
        nodes: [
            { relicId: 'permafrost', cost: 90 },
            { relicId: 'thermal_core', cost: 120 },
            { relicId: 'dimensional_pocket', cost: 150 },
            { relicId: 'resonance', cost: 250 },
            { relicId: 'quantum_infuser', cost: 400 }
        ]
    }
];
