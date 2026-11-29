import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGame } from '../../context/GameContext';
import { 
    ChevronRight, 
    X, 
    Zap, 
    RotateCw, 
    Target, 
    ShoppingBag, 
    BookOpen, 
    MousePointer2,
    Play,
    Sparkles,
    Atom,
    RefreshCw,
    ChevronLeft,
    Shield,
    Library,
    BarChart2,
    Trophy,
    ArrowRight,
    Lock
} from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';

import { COLORS } from '../../utils/constants';

const getTutorialSteps = (t) => ({
    core: [
        {
            id: 'intro',
            title: t('tutorial.intro.title', "Benvenuto nel Multiverso"),
            text: t('tutorial.intro.text', "Q-Drop è un puzzle tattico di precisione. La tua missione è fondere blocchi energetici per prevenire il collasso dimensionale."),
            icon: <Zap className="text-cyan-400" />,
            position: 'center'
        },
        {
            id: 'launch_info',
            title: t('tutorial.launch_info.title', "Il Lancio Tattico"),
            text: t('tutorial.launch_info.text', "Usa la precisione quantica per posizionare i tuoi blocchi. Clicca su una colonna della griglia o usa gli indicatori a freccia sopra di essa per lanciare il pezzo attuale."),
            highlight: '.next-piece-indicator, .game-interaction-zone',
            icon: <MousePointer2 className="text-blue-400" />,
            position: 'top'
        },
        {
            id: 'launch_action',
            title: t('tutorial.launch_action.title', "Prova il Lancio"),
            text: t('tutorial.launch_action.text', "Lancia il tuo primo blocco energetico nella griglia."),
            highlight: '.next-piece-indicator, .game-interaction-zone',
            icon: <Zap className="text-cyan-400" />,
            position: 'top',
            interactive: true,
            setup: (set) => { 
                set.setBlocks([]); 
                set.setNextPiece(1); 
            },
            objective: (state) => state.blocks.length > 0,
            goalText: t('tutorial.launch_action.goal', "Clicca su una colonna per lanciare!")
        },
        {
            id: 'reserve',
            title: t('tutorial.reserve.title', "La Riserva Quantica"),
            text: t('tutorial.reserve.text', "Puoi conservare un blocco premendo sullo slot centrale. Scambialo strategicamente per preparare grandi fusioni o salvarti da situazioni difficili!"),
            highlight: '.reserve-indicator',
            icon: <Play className="text-cyan-400" />,
            position: 'top'
        },
        {
            id: 'fusions_info',
            title: t('tutorial.fusions_info.title', "Fusioni N+1"),
            text: t('tutorial.fusions_info.text', "Unisci 3 o più blocchi identici per fonderli. La fusione può avvenire in qualsiasi forma: in linea, a 'L', a 'U' o blocchi sparsi, purché siano adiacenti!"),
            highlight: '.game-interaction-zone',
            icon: <Zap className="text-amber-400" />,
            position: 'center'
        },
        {
            id: 'fusions_action',
            title: t('tutorial.fusions_action.title', "Esegui la Fusione"),
            text: t('tutorial.fusions_action.text', "La fusione è la chiave per sopravvivere e scalare il punteggio."),
            highlight: '.next-piece-indicator, .game-interaction-zone',
            icon: <Zap className="text-amber-400" />,
            position: 'center',
            interactive: true,
            setup: (set) => { 
                set.setBlocks([
                    { id: 't1', val: 2, r: 4, c: 2, isNew: false },
                    { id: 't2', val: 2, r: 3, c: 2, isNew: false }
                ]); 
                set.setNextPiece(2); 
            },
            objective: (state) => state.blocks.some(b => b.val === 3),
            goalText: t('tutorial.fusions_action.goal', "Lancia il [2] nella colonna centrale per fondere!")
        },
        {
            id: 'moves_score',
            title: t('tutorial.moves_score.title', "Obiettivi e Mosse"),
            text: t('tutorial.moves_score.text', "Il target indica il punteggio da raggiungere. Hai un numero limitato di mosse per farlo: se finiscono prima del target, la partita termina."),
            highlight: '.score-indicator, .target-score-indicator, .moves-indicator, .score-progress',
            icon: <Target className="text-red-400" />,
            position: 'top'
        },
        {
            id: 'multipliers',
            title: t('tutorial.multipliers.title', "Moltiplicatori"),
            text: t('tutorial.multipliers.text', "Aumenta il tuo score facendo fusioni in serie (Streak) o superando i target velocemente. Più moltiplicatori accumuli, più velocemente scali le fasi!"),
            highlight: '.multipliers-indicator',
            icon: <Zap className="text-orange-400" />,
            position: 'top'
        },
        {
            id: 'gravity',
            title: t('tutorial.gravity.title', "Inversione di Gravità"),
            text: t('tutorial.gravity.text', "Guarda il contatore! Quando arriva a zero, la gravità cambia direzione. Pianifica i tuoi lanci prevedendo il prossimo shift."),
            highlight: '.rotation-counter',
            icon: <RotateCw className="text-purple-400" />,
            position: 'center'
        },
        {
            id: 'almanac_stats',
            title: t('tutorial.almanac_stats.title', "Almanacco e Statistiche"),
            text: t('tutorial.almanac_stats.text', "Qui potrai consultare le Reliquie scoperte (che vedremo tra poco nello Shop) e monitorare i tuoi moltiplicatori e record di sessione."),
            highlight: '.almanac-button, .stats-button',
            icon: <BookOpen className="text-emerald-400" />,
            position: 'center'
        },
        {
            id: 'laser_info',
            title: t('tutorial.laser_info.title', "Strumento: Laser"),
            text: t('tutorial.laser_info.text', "Il Laser ti permette di distruggere un blocco sulla griglia senza consumare mosse. Usalo per liberare spazio o rimuovere ostacoli!"),
            highlight: '.gadget-disruptor',
            icon: <Zap className="text-orange-400" />,
            position: 'bottom'
        },
        {
            id: 'laser_activate',
            title: t('tutorial.laser_activate.title', "Attiva il Laser"),
            text: t('tutorial.laser_activate.text', "Prima di usarlo, devi selezionarlo nel tuo arsenale. Clicca sull'icona del Laser per attivarlo."),
            highlight: '.gadget-disruptor',
            icon: <Zap className="text-orange-400" />,
            position: 'bottom',
            interactive: true,
            setup: (ctrl) => { 
                ctrl.setBlocks([
                    { id: 'bg1', val: 1, r: 4, c: 0, isNew: false },
                    { id: 'bg2', val: 2, r: 4, c: 1, isNew: false },
                    { id: 'laser_target', val: 9, r: 4, c: 2, isNew: false },
                    { id: 'bg3', val: 3, r: 4, c: 3, isNew: false },
                    { id: 'bg4', val: 1, r: 4, c: 4, isNew: false },
                    { id: 'bg5', val: 2, r: 3, c: 2, isNew: false },
                ]); 
                ctrl.setGadgets(['disruptor']);
                ctrl.setMovesLeft(10);
                ctrl.setActiveGadget(null);
            },
            objective: (state) => state.activeGadget === 'disruptor',
            goalText: t('tutorial.laser_activate.goal', "Clicca l'icona del Laser!")
        },
        {
            id: 'laser_action',
            title: t('tutorial.laser_action.title', "Usa il Laser"),
            text: t('tutorial.laser_action.text', "Ottimo! Ora il Laser è attivo. Clicca direttamente sul blocco [9] per disintegrarlo istantaneamente."),
            highlight: '[data-block-id="laser_target"]',
            icon: <Zap className="text-orange-400" />,
            position: 'bottom',
            interactive: true,
            objective: (state) => !state.blocks.some(b => b.id === 'laser_target'),
            goalText: t('tutorial.laser_action.goal', "Clicca sul blocco [9]!")
        },
        {
            id: 'joker_info',
            title: t('tutorial.joker_info.title', "Strumento: Joker"),
            text: t('tutorial.joker_info.text', "Il Jolly [0] può fondersi con qualsiasi altro blocco. È una risorsa preziosa per completare fusioni difficili."),
            highlight: '.gadget-dark_matter',
            icon: <Atom className="text-fuchsia-400" />,
            position: 'bottom'
        },
        {
            id: 'joker_activate',
            title: t('tutorial.joker_activate.title', "Prepara il Jolly"),
            text: t('tutorial.joker_activate.text', "Proprio come il laser, devi prima caricare la Materia Oscura nel lanciatore. Clicca sull'icona del Jolly."),
            highlight: '.gadget-dark_matter',
            icon: <Atom className="text-fuchsia-400" />,
            position: 'bottom',
            interactive: true,
            setup: (ctrl) => { 
                ctrl.setBlocks([
                    { id: 'j_bg1', val: 1, r: 4, c: 0, isNew: false },
                    { id: 'j_bg2', val: 2, r: 4, c: 1, isNew: false },
                    { id: 'j1', val: 4, r: 4, c: 2, isNew: false },
                    { id: 'j2', val: 4, r: 4, c: 3, isNew: false },
                    { id: 'j_bg3', val: 1, r: 3, c: 2, isNew: false }
                ]); 
                ctrl.setNextPiece(4);
                ctrl.setGadgets(['dark_matter']);
                ctrl.setActiveGadget(null);
            },
            objective: (state) => state.activeGadget === 'dark_matter',
            goalText: t('tutorial.joker_activate.goal', "Clicca l'icona del Jolly!")
        },
        {
            id: 'joker_action',
            title: t('tutorial.joker_action.title', "Lancia il Jolly"),
            text: t('tutorial.joker_action.text', "Perfetto. Il tuo prossimo pezzo è ora uno [0]. Lanciato tra i due [4] per innescare una fusione e ottenere un [5]!"),
            highlight: '.drop-col-2, .drop-col-3, [data-block-id="j1"], [data-block-id="j2"]',
            icon: <Atom className="text-fuchsia-400" />,
            position: 'bottom',
            interactive: true,
            objective: (state) => state.blocks.some(b => b.val === 5),
            goalText: t('tutorial.joker_action.goal', "Lancia il Jolly nella colonna centrale!")
        }
    ],
    shop: [
        {
            id: 'buying',
            title: t('tutorial.buying.title', "L'Arsenale"),
            text: t('tutorial.buying.text', "Nello Shop compri le Reliquie: artefatti che stravolgono le regole a tuo favore. Ad esempio, il 'Catalizzatore' aumenta i punti fusione, mentre il 'Contratto Aureo' ti regala Oro extra ogni fase!"),
            highlight: '.shop-items',
            icon: <ShoppingBag className="text-fuchsia-400" />,
            position: 'center',
            setup: (ctrl) => {
                ctrl.setGold(150);
                ctrl.setShopOffer([
                    { id: 'multiplier', name: 'Catalizzatore', cost: 40, tier: 1, color: 'from-orange-500 to-red-500', desc: 'Bonus punti fisso (+0.5x base).', icon: '🔥' },
                    { id: 'golden_contract', name: 'Contratto Aureo', cost: 50, tier: 1, color: 'from-yellow-400 to-yellow-600', desc: '+20 Monete bonus a fine Fase.', icon: '📜' }
                ]);
            }
        },
        {
            id: 'relic_levels',
            title: t('tutorial.relic_levels.title', "Tier e Potenziamenti"),
            text: t('tutorial.relic_levels.text', "Esistono 3 Tier di rarità (Comuni, Avanzate, Epiche). Ogni Reliquia può evolvere fino al Livello 3: comprando un doppione di una reliquia che già possiedi, ne aumenterai permanentemente il potere!"),
            highlight: '.shop-items',
            icon: <Zap className="text-amber-400" />,
            position: 'center'
        },
        {
            id: 'reroll',
            title: t('tutorial.reroll.title', "Nuove Offerte"),
            text: t('tutorial.reroll.text', "Se non vedi nulla di interessante, puoi lanciare un Reroll. Attenzione: il costo raddoppia ad ogni utilizzo nello stesso shop!"),
            highlight: '.reroll-button',
            icon: <RefreshCw className="text-amber-400" />,
            position: 'top'
        },
        {
            id: 'selling',
            title: t('tutorial.selling.title', "Gestione Inventario"),
            text: t('tutorial.selling.text', "Puoi vendere le Reliquie che non ti servono più per recuperare metà del loro valore in Oro. Clicca su una Reliquia nel tuo inventario per iniziare."),
            highlight: '.shop-inventory',
            icon: <ShoppingBag className="text-emerald-400" />,
            position: 'top',
            setup: (ctrl) => {
                ctrl.setActiveRelics([
                    { id: 'multiplier', name: 'Catalizzatore', cost: 40, tier: 1, color: 'from-orange-500 to-red-500', level: 1, icon: '🔥' }
                ]);
            }
        },
        {
            id: 'timeline',
            title: t('tutorial.timeline.title', "Ciclo Vitale Reliquie"),
            text: t('tutorial.timeline.text', "Nuovi Tier di reliquie e livelli superiori appaiono man mano che avanzi nelle Fasi. Consulta la tabella di marcia per pianificare la tua build."),
            icon: <Play className="text-amber-500" />,
            position: 'center',
            showTimeline: true
        }
    ],
    boss: [
        {
            id: 'boss_intro',
            title: t('tutorial.boss_intro.title', "Orizzonte Boss"),
            text: t('tutorial.boss_intro.text', "Ogni 3 Fasi affronterai un'Anomalia Boss. Superarla è difficile, ma la ricompensa è leggendaria!"),
            highlight: '.phase-indicator',
            icon: <Sparkles className="text-purple-500" />,
            position: 'top'
        },
        {
            id: 'rare_relics',
            title: t('tutorial.rare_relics.title', "Manufatti Rari"),
            text: t('tutorial.rare_relics.text', "Dopo ogni Boss, potrai scegliere tra due Reliquie Rare gratuite: potenti strumenti attivi che definiscono il tuo stile di gioco."),
            highlight: '.relic-slots-indicator',
            icon: <Trophy className="text-yellow-400" />,
            position: 'center'
        }
    ]
});

const ALL_SEGMENTS = ['core', 'boss', 'shop'];

const SEGMENT_GROUPS = {
    intro: ['core', 'boss'],
    shop: ['shop']
};

const RelicTimeline = ({ t }) => {
    const timeline = [
        { phase: 1, label: 'T1', detail: 'Livello 1' },
        { phase: 3, label: 'T1', detail: 'Livello 2' },
        { phase: 4, label: 'T2', detail: 'Livello 1' },
        { phase: 6, label: 'T1', detail: 'Livello 3' },
        { phase: 7, label: 'T2/3', detail: 'L2 / L1' },
        { phase: 10, label: 'T2/3', detail: 'L3 / L2' },
        { phase: 13, label: 'T3', detail: 'Livello 3' },
    ];

    return (
        <div className="w-full bg-slate-950/50 rounded-2xl border border-white/5 p-4 my-4 overflow-hidden shadow-inner">
            <div className="flex items-center gap-2 mb-5">
                <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{t?.('tutorial.ui.timeline', 'Tabella di Marcia Multiverso')}</span>
            </div>
            
            <div className="relative flex justify-between items-start pt-2 px-1">
                {/* Connecting Line */}
                <div className="absolute top-[18px] inset-x-6 h-[2px] bg-slate-800" />
                <div className="absolute top-[18px] left-6 right-6 h-[2px] bg-gradient-to-r from-emerald-500/0 via-cyan-500/50 to-fuchsia-500/0" />
                
                {timeline.map((item, i) => (
                    <div key={i} className="relative z-10 flex flex-col items-center">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center border-2 transition-all duration-700 shadow-lg ${
                            item.label === 'T1' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400 shadow-emerald-500/5' :
                            item.label === 'T2' ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-400 shadow-cyan-500/5' :
                            'border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-400 shadow-fuchsia-500/5'
                        }`}>
                            <span className="text-[10px] font-black tracking-tighter">{item.label}</span>
                        </div>
                        <div className="mt-3 text-[8px] font-black text-slate-200 tracking-tighter uppercase">{t('ui.phase', 'Fase')} {item.phase}</div>
                        <div className="text-[7px] font-bold text-slate-500 uppercase tracking-widest mt-0.5 opacity-80">{item.detail}</div>
                    </div>
                ))}
            </div>
            
            <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 border-t border-white/5 pt-4">
                <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-[2px] bg-emerald-500/20 border border-emerald-500/40" />
                    <span className="text-[7px] font-bold text-slate-500 uppercase tracking-widest">Tier 1: Comuni</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-[2px] bg-cyan-500/20 border border-cyan-500/40" />
                    <span className="text-[7px] font-bold text-slate-500 uppercase tracking-widest">Tier 2: Avanzate</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-[2px] bg-fuchsia-500/20 border border-fuchsia-500/40" />
                    <span className="text-[7px] font-bold text-slate-500 uppercase tracking-widest">Tier 3: Epiche</span>
                </div>
            </div>
        </div>
    );
};

// 4-RECTANGLE MASKING LOGIC (Reliable click-through)
const SpotlightMask = ({ spotlightRect, isClickBlocked }) => {
    if (!spotlightRect) {
        return <div className="absolute inset-0 bg-slate-950/80 pointer-events-auto" />;
    }

    const { left, top, width, height } = spotlightRect;
    const rightWidth = `calc(100% - ${left + width}px)`;
    const bottomTop = top + height;

    return (
        <div className="absolute inset-0 pointer-events-none">
            {/* Top */}
            <div className="absolute top-0 left-0 right-0 bg-slate-950/80 pointer-events-auto transition-all duration-300" style={{ height: top }} />
            {/* Left */}
            <div className="absolute top-0 left-0 bg-slate-950/80 pointer-events-auto transition-all duration-300" style={{ top, height, width: left }} />
            {/* Right */}
            <div className="absolute top-0 right-0 bg-slate-950/80 pointer-events-auto transition-all duration-300" style={{ top, height, width: rightWidth }} />
            {/* Bottom */}
            <div className="absolute bottom-0 left-0 right-0 bg-slate-950/80 pointer-events-auto transition-all duration-300" style={{ top: bottomTop }} />
            
            {/* Center / Hole - Handle blocking independently */}
            {isClickBlocked && (
                <div 
                    className="absolute pointer-events-auto bg-transparent transition-all duration-300" 
                    style={{ top, left, width, height }} 
                />
            )}
        </div>
    );
};

const TutorialOverlay = () => {
    const { 
        isTutorialActive, 
        setIsTutorialActive, 
        gameState, 
        setHasSeenTutorial,
        hasSeenTutorial,
        blocks, setBlocks,
        setNextPiece,
        setGadgets,
        setMovesLeft,
        setScore,
        setGold,
        setPhase,
        setTargetScore,
        setBoardAngle,
        setShopOffer,
        setActiveRelics,
        score,
        activeGadget,
        setActiveGadget
    } = useGame();
    
    const hasSeenIntroRef = React.useRef(hasSeenTutorial);
    const hasSeenShopRef = React.useRef(hasSeenTutorial);

    const [currentSegment, setCurrentSegment] = useState('core');
    const [stepIndex, setStepIndex] = useState(0);
    const [spotlightRect, setSpotlightRect] = useState(null);
    const [objectiveMet, setObjectiveMet] = useState(false);
    
    // Pass t to getTutorialSteps
    const { t } = useTranslation();

    const steps = useMemo(() => getTutorialSteps(t)[currentSegment] || [], [currentSegment, t]);
    const currentStep = useMemo(() => steps[stepIndex], [steps, stepIndex]);

    useEffect(() => {
        if (hasSeenTutorial) {
            hasSeenIntroRef.current = true;
            hasSeenShopRef.current = true;
        } else {
            hasSeenIntroRef.current = false;
            hasSeenShopRef.current = false;
        }
    }, [hasSeenTutorial]);

    useEffect(() => {
        if (isTutorialActive || hasSeenTutorial) return;
        let timer;
        if (gameState === 'playing' && !hasSeenIntroRef.current) {
            timer = setTimeout(() => {
                setCurrentSegment('core');
                setStepIndex(0);
                setObjectiveMet(false);
                setIsTutorialActive(true);
            }, 0);
        } else if (gameState === 'shop' && !hasSeenShopRef.current) {
            timer = setTimeout(() => {
                setCurrentSegment('shop');
                setStepIndex(0);
                setObjectiveMet(false);
                setIsTutorialActive(true);
            }, 0);
        }
        return () => clearTimeout(timer);
    }, [gameState, isTutorialActive, hasSeenTutorial, setIsTutorialActive]);

    const handleNext = useCallback(() => {
        if (currentStep.interactive && !objectiveMet) return;
        setObjectiveMet(false);

        if (stepIndex < steps.length - 1) {
            setStepIndex(prev => prev + 1);
        } else {
            // Segment complete. Check if there are more segments in the current group
            let group = null;
            if (SEGMENT_GROUPS.intro.includes(currentSegment)) group = SEGMENT_GROUPS.intro;
            else if (SEGMENT_GROUPS.shop.includes(currentSegment)) group = SEGMENT_GROUPS.shop;

            if (group) {
                const segIdxInGroup = group.indexOf(currentSegment);
                if (segIdxInGroup < group.length - 1) {
                    const nextSeg = group[segIdxInGroup + 1];
                    
                    // Reset game state when finishing 'core' to start clean for the player
                    if (currentSegment === 'core') {
                        setBlocks([]);
                        setMovesLeft(25);
                        setScore(0);
                        setGold(0);
                        setPhase(1);
                        setTargetScore(1000);
                        setBoardAngle(0);
                        setGadgets(['disruptor', 'dark_matter']);
                    }

                    setCurrentSegment(nextSeg);
                    setStepIndex(0);
                    return;
                }
            }

            // Group complete
            setIsTutorialActive(false);
            if (group === SEGMENT_GROUPS.intro) hasSeenIntroRef.current = true;
            if (group === SEGMENT_GROUPS.shop) {
                hasSeenShopRef.current = true;
                setHasSeenTutorial(true); // Fully done
            }
        }
    }, [
        currentStep, objectiveMet, stepIndex, steps.length, currentSegment, 
        setStepIndex, setBlocks, setMovesLeft, setScore, setGold, setPhase, 
        setTargetScore, setBoardAngle, setGadgets, setCurrentSegment, 
        setIsTutorialActive, setHasSeenTutorial
    ]);

    const handleSkip = useCallback((e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        
        setObjectiveMet(false);
        setIsTutorialActive(false);
        setHasSeenTutorial(true);
        hasSeenIntroRef.current = true;
        hasSeenShopRef.current = true;

        // Reset game state if we skip during 'core' to avoid being stuck with tutorial blocks
        if (currentSegment === 'core') {
            setBlocks([]);
            setMovesLeft(25);
            setScore(0);
            setGold(0);
            setPhase(1);
            setTargetScore(1000);
            setBoardAngle(0);
            setGadgets(['disruptor', 'dark_matter']);
        }
    }, [setIsTutorialActive, setHasSeenTutorial, currentSegment, setBlocks, setMovesLeft, setScore, setGold, setPhase, setTargetScore, setBoardAngle, setGadgets]);

    // Handle initial setup for interactive steps
    useEffect(() => {
        if (isTutorialActive && currentStep?.setup) {
            currentStep.setup({ 
                setBlocks, setNextPiece, setGadgets, setMovesLeft, 
                setScore, setGold, setPhase, setTargetScore, setBoardAngle,
                setShopOffer, setActiveRelics, setActiveGadget
            });
        }
    }, [currentStep, isTutorialActive, setBlocks, setNextPiece, setGadgets, setMovesLeft, setScore, setGold, setPhase, setTargetScore, setBoardAngle, setShopOffer, setActiveRelics, setActiveGadget]);

    // Watch for objective completion and auto-advance
    useEffect(() => {
        if (isTutorialActive && currentStep?.interactive && !objectiveMet) {
            // Objective detection
            if (currentStep.objective({ blocks, score, activeGadget })) {
                const isActivationStep = currentStep.id.endsWith('_activate');
                const delayMs = isActivationStep ? 300 : 1000;

                const metTimer = setTimeout(() => setObjectiveMet(true), 0);
                const advanceTimer = setTimeout(() => {
                    handleNext();
                }, delayMs);
                
                return () => {
                    clearTimeout(metTimer);
                    clearTimeout(advanceTimer);
                };
            }

            // FAIL-SAFE: If gadget was consumed but objective NOT met, re-give gadget
            // only for the action steps where gadget is needed
            if (currentStep.id.endsWith('_action') && !activeGadget) {
                const targetGadget = currentStep.id.includes('laser') ? 'disruptor' : 'dark_matter';
                const timer = setTimeout(() => {
                    setGadgets([targetGadget]);
                    setActiveGadget(targetGadget);
                }, 1500); // Wait for animation
                return () => clearTimeout(timer);
            }
        }
    }, [blocks, score, currentStep, isTutorialActive, objectiveMet, activeGadget, handleNext, setGadgets, setActiveGadget]);

    // Spotlight logic: find the highlighted element(s) and get their collective bounds
    useEffect(() => {
        const highlightSelector = currentStep?.highlight;
        
        if (highlightSelector && isTutorialActive) {
            const updateSpotlight = () => {
                const elements = document.querySelectorAll(highlightSelector);
                if (elements.length > 0) {
                    let minTop = Infinity;
                    let minLeft = Infinity;
                    let maxBottom = -Infinity;
                    let maxRight = -Infinity;

                    elements.forEach(el => {
                        const rect = el.getBoundingClientRect();
                        if (rect.width === 0 || rect.height === 0) return;
                        minTop = Math.min(minTop, rect.top);
                        minLeft = Math.min(minLeft, rect.left);
                        maxBottom = Math.max(maxBottom, rect.bottom);
                        maxRight = Math.max(maxRight, rect.right);
                    });

                    if (minTop === Infinity) {
                        setSpotlightRect(null);
                        return;
                    }

                    setSpotlightRect({
                        top: minTop - 8,
                        left: minLeft - 8,
                        width: (maxRight - minLeft) + 16,
                        height: (maxBottom - minTop) + 16,
                        borderRadius: 16
                    });
                } else {
                    setSpotlightRect(null);
                }
            };
            
            const rafId = requestAnimationFrame(updateSpotlight);
            window.addEventListener('resize', updateSpotlight);
            const timer = setTimeout(updateSpotlight, 100);
            return () => {
                cancelAnimationFrame(rafId);
                window.removeEventListener('resize', updateSpotlight);
                clearTimeout(timer);
            };
        } else {
            const rafId = requestAnimationFrame(() => setSpotlightRect(null));
            return () => cancelAnimationFrame(rafId);
        }
    }, [currentStep, isTutorialActive]);

    if (!isTutorialActive || !currentStep) return null;

    // Calculate modal placement to avoid spotlight overlap
    const getModalClasses = () => {
        const base = "relative w-full max-w-sm pointer-events-auto shadow-2xl rounded-3xl overflow-hidden border border-slate-700/50 bg-slate-900/90 backdrop-blur-xl z-[210] transition-all duration-500 mx-auto ";
        
        if (!spotlightRect) return base;

        const screenMid = window.innerHeight / 2;
        const spotlightMid = spotlightRect.top + (spotlightRect.height / 2);

        // More aggressive offsets to keep out of the way
        if (spotlightMid < screenMid) {
            return base + "mt-auto mb-2";
        } else {
            return base + "mb-auto mt-2";
        }
    };

    const isClickBlocked = !currentStep?.interactive || objectiveMet;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[200] pointer-events-none"
            >
                {/* INTERACTIVE BACKGROUND DARKENER */}
                <SpotlightMask spotlightRect={spotlightRect} isClickBlocked={isClickBlocked} />

                {/* VISUAL SPOTLIGHT (HAS GLOW, BUT NO INTERACTION) */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                    <defs>
                        <filter id="spotlight-glow">
                            <feGaussianBlur stdDeviation="15" result="blur" />
                            <feComposite in="SourceGraphic" in2="blur" operator="over" />
                        </filter>
                    </defs>
                    {spotlightRect && (
                        <rect 
                            x={spotlightRect.left} 
                            y={spotlightRect.top} 
                            width={spotlightRect.width} 
                            height={spotlightRect.height} 
                            rx={spotlightRect.borderRadius || 12} 
                            fill="none"
                            stroke="rgba(6,182,212,0.4)"
                            strokeWidth="2"
                            className="animate-pulse"
                            filter="url(#spotlight-glow)"
                        />
                    )}
                </svg>

                <div className={`absolute inset-x-0 inset-y-0 flex flex-col items-center ${currentStep.interactive ? 'p-2' : 'p-6'} pointer-events-none`}>
                    <motion.div
                        key={`${currentSegment}-${stepIndex}`}
                        initial={{ scale: 0.9, y: 20, opacity: 0 }}
                        animate={{ scale: 1, y: 0, opacity: 1 }}
                        exit={{ scale: 0.9, y: 20, opacity: 0 }}
                        className={getModalClasses()}
                    >
                        {/* Progress Bar */}
                        <div className="absolute top-0 inset-x-0 h-1 flex">
                            {ALL_SEGMENTS.map((seg) => {
                                const segIdx = ALL_SEGMENTS.indexOf(seg);
                                const currentSegIdx = ALL_SEGMENTS.indexOf(currentSegment);
                                const isDone = segIdx < currentSegIdx;
                                const isCurrent = segIdx === currentSegIdx;
                                
                                // For the current segment, subdivide by steps
                                if (isCurrent) {
                                    return steps.map((_, i) => (
                                        <div 
                                            key={`${seg}-${i}`} 
                                            className={`flex-1 transition-colors duration-500 ${i <= stepIndex ? 'bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,1)]' : 'bg-slate-800'}`} 
                                        />
                                    ));
                                } else {
                                    return <div key={seg} className={`flex-1 ${isDone ? 'bg-emerald-500' : 'bg-slate-800'}`} />;
                                }
                            }).flat()}
                        </div>

                        <div className={currentStep.interactive ? "p-3 px-4" : "p-6"}>
                            {!currentStep.interactive ? (
                                <>
                                    <div className="flex items-center gap-4 mb-4">
                                        <div className="w-12 h-12 text-2xl rounded-2xl bg-slate-800 flex items-center justify-center shadow-inner border border-slate-700/50">
                                            {currentStep.icon}
                                        </div>
                                        <div className="flex-1">
                                            <h3 className="text-lg font-black text-white tracking-tight uppercase leading-tight">
                                                {currentStep.title}
                                            </h3>
                                            <div className="text-[9px] font-bold text-slate-500 tracking-[0.2em] uppercase">
                                                {currentSegment.toUpperCase()} • {stepIndex + 1}/{steps.length}
                                            </div>
                                        </div>
                                    </div>
                                    <p className="text-sm text-slate-300 leading-relaxed mb-6">
                                        {currentStep.text}
                                    </p>
                                </>
                            ) : (
                                <div className="flex flex-col gap-2 mb-3">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 text-xs rounded-lg bg-slate-800 flex items-center justify-center border border-slate-700/50">
                                                {currentStep.icon}
                                            </div>
                                            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                {currentStep.title}
                                            </h3>
                                        </div>
                                        <div className="text-[8px] font-bold text-slate-600 uppercase tracking-widest">
                                            {stepIndex + 1}/{steps.length}
                                        </div>
                                    </div>
                                    <div className={`p-2 px-3 rounded-xl border transition-all duration-500 ${
                                        objectiveMet 
                                        ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400' 
                                        : 'bg-amber-500/10 border-amber-500/20 text-amber-500'
                                    }`}>
                                        <div className="flex items-center gap-2">
                                            {objectiveMet ? <Sparkles size={12} /> : <Target size={12} className="animate-pulse" />}
                                            <span className="text-[10px] font-black uppercase tracking-tight leading-tight">
                                                {objectiveMet ? t('tutorial.ui.great', "Ottimo! Prosegui") : currentStep.goalText}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {currentStep.showTimeline && <RelicTimeline t={t} />}

                            <div className="flex gap-2">
                                <button
                                    onClick={handleSkip}
                                    className={`flex-1 ${currentStep.interactive ? 'py-1.5' : 'py-3'} rounded-2xl text-[10px] font-bold text-slate-400 hud-glass hover:bg-white/10 active:scale-95 z-[220] transition-all uppercase tracking-widest pointer-events-auto`}
                                >
                                    {t('tutorial.ui.skip', 'Salta')}
                                </button>
                                <button
                                    onClick={handleNext}
                                    disabled={currentStep.interactive && !objectiveMet}
                                    className={`flex-[2] ${currentStep.interactive ? 'py-1.5' : 'py-3'} rounded-2xl text-[10px] font-black text-white flex items-center justify-center gap-2 transition-all uppercase tracking-widest ${
                                        currentStep.interactive && !objectiveMet
                                        ? 'bg-slate-800 text-slate-600 grayscale cursor-not-allowed'
                                        : 'bg-gradient-to-r from-cyan-600 to-blue-700 shadow-lg shadow-cyan-500/20 hover:brightness-110 active:scale-95'
                                    }`}
                                >
                                    {objectiveMet ? "Ok" : (stepIndex === steps.length - 1 && currentSegment === 'boss' ? t('tutorial.ui.finish', 'Fine') : t('tutorial.ui.next', 'Avanti'))}
                                    <ChevronRight size={14} />
                                </button>
                            </div>
                        </div>

                        {/* Cosmetic Glows */}
                        <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-cyan-500/10 blur-[50px] rounded-full" />
                        <div className="absolute -top-10 -right-10 w-32 h-32 bg-blue-500/10 blur-[50px] rounded-full" />
                    </motion.div>
                </div>
            </motion.div>
        </AnimatePresence>
    );
};

export default TutorialOverlay;
