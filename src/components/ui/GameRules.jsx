import React from 'react';
import { ChevronLeft, Target, ArrowDown, Zap, Play, Box, Coins, Skull } from 'lucide-react';
import { motion } from 'framer-motion';
import { COLORS } from '../../utils/constants';
import { useTranslation } from '../../hooks/useTranslation';
import BlockVisual from '../game/BlockVisual';
import { HazardVisual } from '../game/HazardVisual';

const BLOCK_LEVELS = Object.keys(COLORS).map(Number).filter(level => level > 0);

const HazardSample = ({ type }) => (
    <div className="qdrop-rule-hazard qdrop-well" data-field={type} aria-hidden="true">
        <HazardVisual type={type} />
    </div>
);

const GameRules = ({ onBack, onStart, isPlaying }) => {
    const { t } = useTranslation();

    const sections = [
        {
            icon: <Target className="text-cyan-400" size={18} />,
            title: t('rules.sec1.title', "L'Obiettivo"),
            text: <>{t('rules.sec1.text1', "Supera le 'Fasi' raggiungendo il ")}<span className="text-cyan-400 font-bold">{t('rules.sec1.text_span', 'Target Score')}</span>{t('rules.sec1.text2', " prima di finire le mosse. Se finisci le mosse o se lo schermo si riempie in altezza, la Run è fallita.")}</>
        },
        {
            icon: <ArrowDown className="text-blue-400" size={18} />,
            title: t('rules.sec2.title', "Lancio & Gravità"),
            text: <>{t('rules.sec2.text1', 'Usa i pulsanti in alto per far cadere i blocchi. Di base, ogni ')}<span className="text-blue-400 font-bold">{t('rules.sec2.text_span', '5 mosse')}</span>{t('rules.sec2.text2', ' la plancia ruota ')}<strong className="text-white">{t('rules.sec2.text_strong', 'casualmente')}</strong>{t('rules.sec2.text3', ' di 90° o 180°. I blocchi crolleranno verso il nuovo "basso". Adattati alla nuova gravità!')}</>
        },
        {
            icon: <Zap className="text-amber-400" size={18} />,
            title: t('rules.sec3.title', "Fusioni & Combo"),
            text: <>{t('rules.sec3.text1', 'Fondi ')}<span className="text-amber-400 font-bold">{t('rules.sec3.text_span', '3 o più blocchi uguali')}</span>{t('rules.sec3.text2', " per aumentare il loro numerale e guadagnare punti. Le fusioni a catena (Combo) moltiplicano l'oro e i punti guadagnati in proporzione.")}</>
        },
        {
            icon: <Coins className="text-yellow-400" size={18} />,
            title: t('rules.sec4.title', "Economia e Reliquie"),
            text: <>{t('rules.sec4.text1', 'I punti incassati generano ')}<span className="text-yellow-400 font-bold">{t('rules.sec4.text_span', 'Oro')}</span>{t('rules.sec4.text2', ". Nello Shop puoi acquistare Reliquie (es. ")}<span className="text-indigo-400 font-bold">{t('rules.sec4.text_span2', 'Tasca Dimensionale')}</span>{t('rules.sec4.text3', " che regala +15 Oro a fusione istantanea al Liv 3).")}</>
        },
        {
            icon: <Skull className="text-fuchsia-400" size={18} />,
            title: t('rules.sec5.title', "Fasi Anomale (Boss)"),
            text: <>{t('rules.sec5.text1', 'Ogni ')}<span className="text-fuchsia-400 font-bold">{t('rules.sec5.text_span', '3 Fasi superate')}</span>{t('rules.sec5.text2', " affronterai un'Anomalia. Si tratta di violenti modificatori di partita (es. Buio, meno mosse, reset dei muri). Superale per ottenere potenti Reliquie Rare!")}</>
        }
    ];

    return (
        <div className="qdrop-rules-screen text-slate-100 flex flex-col items-center relative w-full">
            {/* ═══ FIXED HEADER ═══ */}
            <div className="qdrop-rules-width qdrop-rules-header">
                <div className="flex items-center gap-3">
                    <motion.button
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        onClick={onBack}
                        className="qdrop-button qdrop-quiet-button"
                    >
                        <ChevronLeft size={16} className="mr-0.5" /> {isPlaying ? t('rules.back', 'Torna al Gioco') : t('rules.menu', 'Menu')}
                    </motion.button>
                    <h2 className="qdrop-section-heading">{t('rules.title', 'Manuale di Gioco')}</h2>
                </div>
            </div>

            {/* ═══ SCROLLABLE CONTENT ═══ */}
            <div className="w-full qdrop-rules-width flex-1 min-h-0 overflow-y-auto px-4 pb-2">
                <div className="space-y-2.5">
                    {sections.map((s, idx) => (
                        <motion.div
                            key={idx}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.08 }}
                            className="hud-glass p-3.5 holo-shimmer"
                        >
                            <div className="flex items-center mb-1.5">
                                {s.icon}
                                <h3 className="text-sm font-bold text-white ml-2">{s.title}</h3>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed">{s.text}</p>
                        </motion.div>
                    ))}

                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="hud-glass p-3.5 holo-shimmer mt-4"
                    >
                        <div className="flex items-center mb-3 border-b border-slate-700/50 pb-2">
                            <Box className="text-purple-400" size={18} />
                            <h3 className="text-sm font-bold text-white ml-2">{t('rules.blocks.title', 'Guida ai Blocchi')}</h3>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-2">
                                <h4 className="text-xs font-bold text-sky-400">{t('rules.b1.title', 'Blocchi Numerici')}</h4>
                                <p className="qdrop-rule-copy">{t('rules.b1.desc')}</p>
                                <ul className="qdrop-rule-blocks">
                                    {BLOCK_LEVELS.map(value => (
                                        <li key={value} className="qdrop-rule-block"><BlockVisual value={value} /></li>
                                    ))}
                                </ul>
                            </div>

                            <div className="space-y-2 border-t border-slate-800/50 pt-3">
                                <h4 className="text-xs font-bold text-slate-300">{t('rules.b2.title', 'Muri (Ostacoli 1-2-3 Livelli)')}</h4>
                                <div className="flex gap-2" aria-hidden="true">
                                    {[-3, -2, -1].map(value => (
                                        <div key={value} className="qdrop-rule-block"><BlockVisual value={value} /></div>
                                    ))}
                                </div>
                                <p className="qdrop-rule-copy">{t('rules.b2.desc1')}<strong className="text-white">{t('rules.b2.strong')}</strong>{t('rules.b2.desc2')}<span className="text-amber-400 font-bold">{t('rules.b2.span')}</span>{t('rules.b2.desc3')}</p>
                                <p className="qdrop-rule-copy">{t('rules.b2.desc4')}</p>
                            </div>

                            <div className="flex gap-3 items-center border-t border-slate-800/50 pt-3">
                                <div className="qdrop-rule-block" aria-hidden="true"><BlockVisual value={0} /></div>
                                <div>
                                    <h4 className="text-xs font-bold text-fuchsia-400">{t('rules.b3.title', 'Joker (Materia Oscura)')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.b3.desc')}</p>
                                </div>
                            </div>

                            <div className="flex gap-3 items-center border-t border-slate-800/50 pt-3">
                                <div className="qdrop-rule-block" aria-hidden="true"><BlockVisual value={2} frozen /></div>
                                <div>
                                    <h4 className="text-xs font-bold text-sky-300">{t('rules.b4.title', 'Ghiaccio Corrotto')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.b4.desc')}</p>
                                </div>
                            </div>

                            {/* Dynamic Hazards Section Title */}
                            <div className="flex items-center mt-6 mb-2 border-b border-slate-700/30 pb-1">
                                <h3 className="text-xs font-bold text-slate-400">{t('rules.hazards.title', 'Anomalie Spaziali (Griglia)')}</h3>
                            </div>

                            <div className="qdrop-rule-terrain-guide">
                                <p className="qdrop-rule-copy">{t('terrain.guide')}</p>
                                <div className="qdrop-terrain-examples">
                                    <figure><div className="qdrop-well qdrop-terrain-sample"><BlockVisual value={-2} /></div>
                                        <figcaption>{t('terrain.wall')}</figcaption></figure>
                                    <figure><div className="qdrop-well qdrop-terrain-sample" data-field="hotzone"><HazardVisual type="hotzone" /></div>
                                        <figcaption>{t('terrain.empty')}</figcaption></figure>
                                    <figure><div className="qdrop-well qdrop-terrain-sample" data-field="hotzone">
                                        <HazardVisual type="hotzone" covered /><BlockVisual value={2} field="hotzone" /></div>
                                        <figcaption>{t('terrain.covered')}</figcaption></figure>
                                </div>
                            </div>

                            {/* Hotzone */}
                            <div className="flex gap-3 items-center">
                                <HazardSample type="hotzone" />
                                <div>
                                    <h4 className="text-xs font-bold text-red-400">{t('rules.h1.title', 'Hotzone (Punti x5)')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.h1.desc', 'Cella ultra-energetica. Qualsiasi blocco che si fonde trovandosi su questa cella garantisce il quintuplo dei punti base.')}</p>
                                </div>
                            </div>

                            {/* Nebula */}
                            <div className="flex gap-3 items-center">
                                <HazardSample type="nebula" />
                                <div>
                                    <h4 className="text-xs font-bold text-fuchsia-400">{t('rules.h2.title', 'Nebulosa Mutagena')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.h2.desc', 'Cella radioattiva. Se un blocco si ferma qui sopra a fine turno, muterà casualmente in un blocco di livello inferiore (1 o 2) perdendo il suo valore.')}</p>
                                </div>
                            </div>

                            {/* Blackhole */}
                            <div className="flex gap-3 items-center">
                                <HazardSample type="blackhole" />
                                <div>
                                    <h4 className="text-xs font-bold text-slate-500">{t('rules.h3.title', 'Buco Nero')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.h3.desc', 'Vuoto assoluto. Qualsiasi blocco che viene trascinato dalla gravità e cade in questa cella verrà obliterato e rimosso dalla plancia temporaneamente.')}</p>
                                </div>
                            </div>

                            {/* Portals */}
                            <div className="flex gap-3 items-center">
                                <HazardSample type="portal" />
                                <div>
                                    <h4 className="text-xs font-bold text-blue-400">{t('rules.h4.title', 'Portali Quantici')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.h4.desc')}</p>
                                </div>
                            </div>

                            {/* White Hole */}
                            <div className="flex gap-3 items-center">
                                <HazardSample type="whitehole" />
                                <div>
                                    <h4 className="text-xs font-bold text-white">{t('rules.h5.title', 'Buco Bianco')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.h5.desc', 'Generatore di materia. Ad ogni rotazione, "sputa" un blocco di valore [1] o [2] in una cella libera. Attento a non farti intasare la plancia!')}</p>
                                </div>
                            </div>

                            {/* Corrosive */}
                            <div className="flex gap-3 items-center">
                                <HazardSample type="corrosive" />
                                <div>
                                    <h4 className="text-xs font-bold text-green-400">{t('rules.h6.title', 'Pozza Corrosiva')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.h6.desc', 'Danno posizionale. Riduce di 1 il valore dei blocchi che ci atterrano sopra. Estremamente utile per sciogliere i Muri senza usare mosse!')}</p>
                                </div>
                            </div>

                            {/* Stasis */}
                            <div className="flex gap-3 items-center">
                                <HazardSample type="stasis" />
                                <div>
                                    <h4 className="text-xs font-bold text-amber-500">{t('rules.h7.title', 'Campo di Stasi')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.h7.desc', 'Parcheggio tattico. I blocchi su questa cella non possono fondersi. Usalo per salvare pezzi preziosi per il momento perfetto.')}</p>
                                </div>
                            </div>

                            {/* Prism */}
                            <div className="flex gap-3 items-center">
                                <HazardSample type="prism" />
                                <div>
                                    <h4 className="text-xs font-bold text-fuchsia-400">{t('rules.h8.title', 'Prisma di Rifrazione')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.h8.desc', 'Sdoppiamento aritmetico. Se un pezzo [3+] atterra qui, si spacca in due blocchi di valore inferiore. Utile per moltiplicare i pezzi sul campo.')}</p>
                                </div>
                            </div>

                            {/* Repulsor */}
                            <div className="flex gap-3 items-center">
                                <HazardSample type="repulsor" />
                                <div>
                                    <h4 className="text-xs font-bold text-red-500">{t('rules.h9.title', 'Repulsore Magnetico')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.h9.desc', 'Deviazione cinetica. Non permette ai blocchi di fermarsi sopra, deviandoli lateralmente durante la caduta gravitazionale.')}</p>
                                </div>
                            </div>

                            <section className="qdrop-navigation-rules">
                                <h3>{t('nav.rules_title')}</h3>
                                <p className="qdrop-rule-copy">{t('nav.rules_reserve_swap')}</p>
                                <p className="qdrop-rule-copy">{t('nav.rules_precision')}</p>
                                <p className="qdrop-rule-copy">{t('nav.rules_precision_charge')}</p>
                                <p className="qdrop-rule-copy">{t('nav.rules_beacon')}</p>
                            </section>

                            {/* Event Horizon Section Title */}
                            <div className="flex items-center mt-6 mb-2 border-b border-amber-700/30 pb-1">
                                <h3 className="text-xs font-bold text-amber-500">{t('rules.events.title', 'Eventi Cataclismatici')}</h3>
                            </div>

                            {/* Singularity */}
                            <div className="flex gap-3 items-center">
                                <div className="qdrop-rule-event" aria-hidden="true"><span className="qdrop-singularity-lens" /></div>
                                <div>
                                    <h4 className="text-xs font-bold text-amber-400">{t('rules.e1.title')}</h4>
                                    <p className="qdrop-rule-copy">{t('rules.e1.desc1', "L'apice del gioco. Si ottiene fondendo tre blocchi di valore massimo [10]. Causa l'obliterazione di ")}<strong className="text-white">{t('rules.e1.strong', 'tutti i muri')}</strong>{t('rules.e1.desc2', " sulla plancia, danni enormi in un'area 3x3 radiante e applica un moltiplicatore Punti permanente per il resto del livello.")}</p>
                                </div>
                            </div>

                        </div>
                    </motion.div>
                </div>
            </div>

            {/* ═══ FIXED BOTTOM ═══ */}
            <div className="qdrop-rules-width qdrop-rules-footer">
                <motion.button
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={isPlaying ? onBack : onStart}
                    className={`qdrop-button w-full ${isPlaying ? '' : 'qdrop-button-primary'}`}
                >
                    <Play className="mr-2" size={18} fill="currentColor" />
                    {isPlaying ? t('rules.btn.resume', 'RIPRENDI PARTITA') : t('rules.btn.start', 'HO CAPITO, GIOCA')}
                </motion.button>
            </div>
        </div>
    );
};

export default GameRules;
