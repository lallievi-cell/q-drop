import React from 'react';
import { ChevronLeft, Target, ArrowDown, Zap, Play, Box, Coins, Skull } from 'lucide-react';
import { motion } from 'framer-motion';
import { BLOCK_GLOW, HAZARDS_DB } from '../../utils/constants';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';

const GameRules = ({ onBack, onStart, isPlaying }) => {
    const { setIsTutorialActive, setGameState } = useGame();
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
            text: <>{t('rules.sec4.text1', 'I punti incassati generano 💰 ')}<span className="text-yellow-400 font-bold">{t('rules.sec4.text_span', 'Oro')}</span>{t('rules.sec4.text2', ". Nello Shop puoi acquistare Reliquie (es. ")}<span className="text-indigo-400 font-bold">{t('rules.sec4.text_span2', 'Tasca Dimensionale')}</span>{t('rules.sec4.text3', " che regala +15 Oro a fusione istantanea al Liv 3).")}</>
        },
        {
            icon: <Skull className="text-fuchsia-400" size={18} />,
            title: t('rules.sec5.title', "Fasi Anomale (Boss)"),
            text: <>{t('rules.sec5.text1', 'Ogni ')}<span className="text-fuchsia-400 font-bold">{t('rules.sec5.text_span', '3 Fasi superate')}</span>{t('rules.sec5.text2', " affronterai un'Anomalia. Si tratta di violenti modificatori di partita (es. Buio, meno mosse, reset dei muri). Superale per ottenere potenti Reliquie Rare!")}</>
        }
    ];

    return (
        <div className="h-screen text-slate-100 flex flex-col items-center relative w-full bg-slate-950">
            {/* ═══ FIXED HEADER ═══ */}
            <div className="w-full max-w-md flex-shrink-0 px-4 pt-4">
                <div className="flex items-center justify-between mb-3">
                    <motion.button
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        onClick={onBack}
                        className="flex items-center text-cyan-400 font-bold hover:text-cyan-300 transition-colors hud-glass px-2.5 py-1.5 text-xs"
                    >
                        <ChevronLeft size={16} className="mr-0.5" /> {isPlaying ? t('rules.back', 'Torna al Gioco') : t('rules.menu', 'Menu')}
                    </motion.button>
                    <h2 className="text-xl font-black text-white tracking-tight">{t('rules.title', 'Manuale di Gioco')}</h2>
                    <div className="w-10" /> {/* Spacer to keep title centered */}
                </div>
            </div>

            {/* ═══ SCROLLABLE CONTENT ═══ */}
            <div className="w-full max-w-md flex-1 min-h-0 overflow-y-auto px-4 pb-2">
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
                            {/* Standard Block */}
                            <div className="flex gap-3 items-center">
                                <div className="w-10 h-10 flex-shrink-0 glossy-block flex items-center justify-center font-black text-white text-lg rounded-xl shadow-[0_4px_12px_rgba(0,0,0,0.4),_0_0_8px_rgba(6,182,212,0.15),_inset_0_2px_3px_rgba(255,255,255,0.25),_inset_0_-2px_6px_rgba(0,0,0,0.4)] bg-sky-500 overflow-hidden relative">
                                    <span className="relative z-10">1</span>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-sky-400">{t('rules.b1.title', 'Blocchi Numerici')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.b1.desc', 'Fondi 3 blocchi uguali per aumentarne il numerale. Più alto è il numero, maggiori i punti in palio.')}</p>
                                </div>
                            </div>

                            {/* Wall Blocks */}
                            <div className="flex gap-3 items-start mt-2 border-t border-slate-800/50 pt-3">
                                <div className="flex flex-col gap-2">
                                    {/* Wall -1 (Stage 3/Broken) */}
                                    <div className="w-10 h-10 flex-shrink-0 relative overflow-hidden flex items-center justify-center rounded-xl overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.4)]">
                                        <div className="absolute inset-0 bg-stone-700 before:absolute before:inset-0 before:bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] before:from-stone-500/40 before:to-transparent border-t-2 border-l-2 border-stone-500 shadow-[inset_-4px_-4px_10px_rgba(0,0,0,0.6)]">
                                            <div className="w-full h-full opacity-20 bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,#000_5px,#000_6px)]"></div>
                                        </div>
                                    </div>
                                    {/* Wall -2 (Stage 2/Cracked) */}
                                    <div className="w-10 h-10 flex-shrink-0 relative overflow-hidden flex items-center justify-center rounded-xl overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.4)]">
                                        <div className="absolute inset-0 bg-slate-600 before:absolute before:inset-0 before:bg-gradient-to-br before:from-slate-400 before:to-slate-800 border-2 border-slate-400 shadow-[inset_0_0_15px_rgba(0,0,0,0.8)]">
                                            <div className="absolute inset-[15%] border border-slate-400/30 flex items-center justify-center bg-slate-800/50 shadow-inner">
                                                <div className="w-2 h-2 rounded-full bg-cyan-400/80 shadow-[0_0_8px_rgba(34,211,238,0.8)]"></div>
                                            </div>
                                            <div className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                                            <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                                            <div className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                                            <div className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                                        </div>
                                    </div>
                                    {/* Wall -3 (Stage 1/Full) */}
                                    <div className="w-10 h-10 flex-shrink-0 relative overflow-hidden flex items-center justify-center rounded-xl overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.4)]">
                                        <div className="absolute inset-0 bg-indigo-950 before:absolute before:inset-0 before:bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] before:from-purple-900/50 before:to-black border border-indigo-500/30 shadow-[inset_0_0_20px_rgba(0,0,0,1)] flex items-center justify-center">
                                            <div className="w-3/4 h-3/4 bg-black rotate-45 border border-fuchsia-500/20 shadow-[0_0_15px_rgba(192,38,211,0.3)]"></div>
                                            <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80"></div>
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-1">
                                    <h4 className="text-xs font-bold text-slate-300">{t('rules.b2.title', 'Muri (Ostacoli 1-2-3 Livelli)')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.b2.desc1', 'I muri bloccano le cascate. Ricevono ')}<strong className="text-white">{t('rules.b2.strong', '1 colpo')}</strong>{t('rules.b2.desc2', ' per fusione adiacente. Romperli dà ')}<span className="text-amber-400 font-bold">{t('rules.b2.span', '500pt bonus')}</span>{t('rules.b2.desc3', ' con certe reliquie.')}</p>
                                    <p className="text-[10px] text-slate-400 leading-tight mt-1">{t('rules.b2.desc4', "Esistono muri a 3 strati (scuri), 2 strati (grigi), e 1 strato (mattoni). Rompili dal basso verso l'alto.")}</p>
                                </div>
                            </div>

                            {/* Joker Block */}
                            <div className="flex gap-3 items-center border-t border-slate-800/50 pt-3">
                                <div className="w-10 h-10 flex-shrink-0 relative overflow-hidden flex items-center justify-center rounded-xl shadow-[0_4px_12px_rgba(0,0,0,0.4)]">
                                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 border border-white/40 shadow-[inset_0_0_20px_rgba(255,255,255,0.5),0_0_15px_rgba(236,72,153,0.6)] flex items-center justify-center overflow-hidden">
                                        <div className="absolute w-full h-full bg-[conic-gradient(from_0deg,transparent_0_340deg,white_360deg)] animate-[spin_2s_linear_infinite] opacity-50"></div>
                                        <div className="w-[85%] h-[85%] rounded-md bg-gradient-to-br from-indigo-900 via-purple-900 to-black flex items-center justify-center shadow-inner z-10">
                                            <div className="w-2 h-2 rounded-full bg-white animate-ping"></div>
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-fuchsia-400">{t('rules.b3.title', 'Joker (Materia Oscura)')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.b3.desc', "Un blocco jolly rarissimo. Assume automaticamente il valore di qualsiasi blocco numerico adiacente con cui può chiudere una fusione al contatto.")}</p>
                                </div>
                            </div>

                            {/* Ice Block */}
                            <div className="flex gap-3 items-center border-t border-slate-800/50 pt-3">
                                <div className="w-10 h-10 flex-shrink-0 relative">
                                    <div className="w-full h-full glossy-block flex items-center justify-center font-black text-white text-lg rounded-xl shadow-[0_4px_12px_rgba(0,0,0,0.4),_0_0_8px_rgba(56,189,248,0.15),_inset_0_2px_3px_rgba(255,255,255,0.25),_inset_0_-2px_6px_rgba(0,0,0,0.4)] bg-blue-500">2</div>
                                    <div className="absolute inset-0 z-30 rounded-xl border-2 border-sky-300/60 shadow-[inset_0_0_15px_rgba(125,211,252,0.8),0_0_15px_rgba(125,211,252,0.5)] bg-sky-100/30 backdrop-blur-[2px] backdrop-brightness-125 overflow-hidden flex items-center justify-center pointer-events-none">
                                        <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent mix-blend-overlay"></div>
                                        <div className="w-[150%] h-[150%] bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.2)_25%,rgba(255,255,255,0.2)_50%,transparent_50%,transparent_75%,rgba(255,255,255,0.2)_75%,rgba(255,255,255,0.2)_100%)] bg-[length:20px_20px] mix-blend-overlay opacity-50"></div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-sky-300">{t('rules.b4.title', 'Ghiaccio Corrotto')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.b4.desc', "Blocchi numerici ibernati. Non cadono per gravità e non si fondono direttamente. Devi completare una fusione a loro adiacente per scioglierli.")}</p>
                                </div>
                            </div>

                            {/* Dynamic Hazards Section Title */}
                            <div className="flex items-center mt-6 mb-2 border-b border-slate-700/30 pb-1">
                                <h3 className="text-xs font-bold text-slate-400">{t('rules.hazards.title', 'Anomalie Spaziali (Griglia)')}</h3>
                            </div>

                            {/* Hotzone */}
                            <div className="flex gap-3 items-center">
                                <div className={`w-10 h-10 flex-shrink-0 relative border-2 ${HAZARDS_DB.hotzone.color} rounded-xl overflow-hidden`}>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-1/2 h-1/2 rounded-full bg-red-500/40 blur-md animate-pulse"></div>
                                        <div className="absolute text-red-500/60 font-black text-lg animate-pulse mix-blend-screen" style={{ textShadow: '0 0 10px rgba(239,68,68,0.8)' }}>x5</div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-red-400">{t('rules.h1.title', 'Hotzone (Punti x5)')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.h1.desc', 'Cella ultra-energetica. Qualsiasi blocco che si fonde trovandosi su questa cella garantisce il quintuplo dei punti base.')}</p>
                                </div>
                            </div>

                            {/* Nebula */}
                            <div className="flex gap-3 items-center">
                                <div className={`w-10 h-10 flex-shrink-0 border-2 ${HAZARDS_DB.nebula.color} rounded-xl overflow-hidden relative`}>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-3/4 h-3/4 rounded-full border border-fuchsia-400/30 border-dashed animate-[spin_8s_linear_infinite] flex items-center justify-center">
                                            <div className="w-1/2 h-1/2 rounded-full border border-purple-400/40 border-dotted animate-[spin_4s_linear_infinite_reverse]"></div>
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-fuchsia-400">{t('rules.h2.title', 'Nebulosa Mutagena')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.h2.desc', 'Cella radioattiva. Se un blocco si ferma qui sopra a fine turno, muterà casualmente in un blocco di livello inferiore (1 o 2) perdendo il suo valore.')}</p>
                                </div>
                            </div>

                            {/* Blackhole */}
                            <div className="flex gap-3 items-center">
                                <div className={`w-10 h-10 flex-shrink-0 border-2 ${HAZARDS_DB.blackhole.color} rounded-xl overflow-hidden relative`}>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-[85%] h-[85%] rounded-full bg-black shadow-[0_0_15px_rgba(0,0,0,1)] border-t-2 border-r border-indigo-900/40 animate-[spin_2s_linear_infinite] flex items-center justify-center">
                                            <div className="w-1/2 h-1/2 rounded-full bg-black shadow-[inset_0_0_20px_rgba(0,0,0,1)]"></div>
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-slate-500">{t('rules.h3.title', 'Buco Nero')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.h3.desc', 'Vuoto assoluto. Qualsiasi blocco che viene trascinato dalla gravità e cade in questa cella verrà obliterato e rimosso dalla plancia temporaneamente.')}</p>
                                </div>
                            </div>

                            {/* Portals */}
                            <div className="flex gap-3 items-center">
                                <div className="flex gap-1 flex-shrink-0">
                                    <div className={`w-8 h-8 flex-shrink-0 border-2 ${HAZARDS_DB.portal_a.color} rounded-xl overflow-hidden relative`}>
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <div className="w-1/2 h-1/2 rounded-full bg-blue-400 shadow-[0_0_10px_rgba(59,130,246,1)] animate-ping"></div>
                                        </div>
                                    </div>
                                    <div className={`w-8 h-8 flex-shrink-0 border-2 ${HAZARDS_DB.portal_b.color} rounded-xl overflow-hidden relative`}>
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <div className="w-1/2 h-1/2 rounded-full bg-orange-400 shadow-[0_0_10px_rgba(249,115,22,1)] animate-pulse"></div>
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-blue-400">{t('rules.h4.title', 'Portali Quantici')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.h4.desc', 'Teletrasporto istantaneo. I blocchi che cadono nel portale Azzurro (A) usciranno immediatamente, mantenendo la loro velocità gravitazionale, dal portale Arancione (B).')}</p>
                                </div>
                            </div>

                            {/* White Hole */}
                            <div className="flex gap-3 items-center">
                                <div className={`w-10 h-10 flex-shrink-0 border-2 ${HAZARDS_DB.whitehole.color} rounded-xl overflow-hidden relative`}>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-1/2 h-1/2 rounded-full bg-white animate-ping opacity-30"></div>
                                        <div className="w-1/4 h-1/4 rounded-full bg-white shadow-[0_0_15px_rgba(255,255,255,1)]"></div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-white">{t('rules.h5.title', 'Buco Bianco')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.h5.desc', 'Generatore di materia. Ad ogni rotazione, "sputa" un blocco di valore [1] o [2] in una cella libera. Attento a non farti intasare la plancia!')}</p>
                                </div>
                            </div>

                            {/* Corrosive */}
                            <div className="flex gap-3 items-center">
                                <div className={`w-10 h-10 flex-shrink-0 border-2 ${HAZARDS_DB.corrosive.color} rounded-xl overflow-hidden relative`}>
                                    <div className="absolute inset-x-0 bottom-0 h-1/2 bg-green-500/30 animate-pulse"></div>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="text-[10px] text-green-400 font-bold">ACID</div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-green-400">{t('rules.h6.title', 'Pozza Corrosiva')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.h6.desc', 'Danno posizionale. Riduce di 1 il valore dei blocchi che ci atterrano sopra. Estremamente utile per sciogliere i Muri senza usare mosse!')}</p>
                                </div>
                            </div>

                            {/* Stasis */}
                            <div className="flex gap-3 items-center">
                                <div className={`w-10 h-10 flex-shrink-0 border-2 ${HAZARDS_DB.stasis.color} rounded-xl overflow-hidden relative`}>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-3/4 h-3/4 border border-amber-500/40 rotate-45 animate-pulse"></div>
                                        <div className="w-1/2 h-1/2 border border-amber-500/60 -rotate-45 absolute"></div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-amber-500">{t('rules.h7.title', 'Campo di Stasi')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.h7.desc', 'Parcheggio tattico. I blocchi su questa cella non possono fondersi. Usalo per salvare pezzi preziosi per il momento perfetto.')}</p>
                                </div>
                            </div>

                            {/* Prism */}
                            <div className="flex gap-3 items-center">
                                <div className={`w-10 h-10 flex-shrink-0 border-2 ${HAZARDS_DB.prism.color} rounded-xl overflow-hidden relative`}>
                                    <div className="absolute inset-0 bg-gradient-to-tr from-fuchsia-500/20 via-cyan-500/20 to-yellow-500/20 animate-pulse"></div>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-b-[14px] border-b-white/40"></div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-fuchsia-400">{t('rules.h8.title', 'Prisma di Rifrazione')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.h8.desc', 'Sdoppiamento aritmetico. Se un pezzo [3+] atterra qui, si spacca in due blocchi di valore inferiore. Utile per moltiplicare i pezzi sul campo.')}</p>
                                </div>
                            </div>

                            {/* Repulsor */}
                            <div className="flex gap-3 items-center">
                                <div className={`w-10 h-10 flex-shrink-0 border-2 ${HAZARDS_DB.repulsor.color} rounded-xl overflow-hidden relative`}>
                                    <div className="absolute inset-0 flex items-center justify-center flex-col gap-1">
                                        <div className="w-4 h-0.5 bg-red-500 animate-bounce"></div>
                                        <div className="w-6 h-0.5 bg-red-400 animate-bounce delay-75"></div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-red-500">{t('rules.h9.title', 'Repulsore Magnetico')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.h9.desc', 'Deviazione cinetica. Non permette ai blocchi di fermarsi sopra, deviandoli lateralmente durante la caduta gravitazionale.')}</p>
                                </div>
                            </div>

                            {/* Event Horizon Section Title */}
                            <div className="flex items-center mt-6 mb-2 border-b border-amber-700/30 pb-1">
                                <h3 className="text-xs font-bold text-amber-500">{t('rules.events.title', 'Eventi Cataclismatici')}</h3>
                            </div>

                            {/* Singularity */}
                            <div className="flex gap-3 items-center">
                                <div className="w-10 h-10 flex-shrink-0 relative">
                                    <div className="w-full h-full glossy-block flex items-center justify-center font-black text-white text-lg rounded-xl shadow-[0_4px_12px_rgba(0,0,0,0.4),_0_0_20px_rgba(251,191,36,0.6),_inset_0_2px_3px_rgba(255,255,255,0.25),_inset_0_-2px_6px_rgba(0,0,0,0.4)] bg-amber-500 overflow-hidden">
                                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-300 via-yellow-500 to-amber-700 animate-[spin_3s_linear_infinite]"></div>
                                        <span className="relative z-10 text-xl filter drop-shadow-[0_0_8px_rgba(255,255,255,1)]">✨</span>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-amber-400">{t('rules.e1.title', 'La Singolarità (Valore 11)')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('rules.e1.desc1', "L'apice del gioco. Si ottiene fondendo tre blocchi di valore massimo [10]. Causa l'obliterazione di ")}<strong className="text-white">{t('rules.e1.strong', 'tutti i muri')}</strong>{t('rules.e1.desc2', " sulla plancia, danni enormi in un'area 3x3 radiante e applica un moltiplicatore Punti permanente per il resto del livello.")}</p>
                                </div>
                            </div>

                        </div>
                    </motion.div>
                </div>
            </div>

            {/* ═══ FIXED BOTTOM ═══ */}
            <div className="w-full max-w-md flex-shrink-0 px-4 pb-4 pt-2">
                <motion.button
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={isPlaying ? onBack : onStart}
                    className="w-full py-3 rounded-2xl font-black text-base flex items-center justify-center holo-shimmer"
                    style={{
                        background: isPlaying
                            ? 'linear-gradient(180deg, #334155, #1e293b)'
                            : 'linear-gradient(180deg, #22d3ee, #2563eb)',
                        color: isPlaying ? '#22d3ee' : 'white',
                        boxShadow: isPlaying
                            ? '0 4px 20px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.05)'
                            : '0 8px 30px rgba(6,182,212,0.3), inset 0 1px 0 rgba(255,255,255,0.3)',
                    }}
                >
                    <Play className="mr-2" size={18} fill="currentColor" />
                    {isPlaying ? t('rules.btn.resume', 'RIPRENDI PARTITA') : t('rules.btn.start', 'HO CAPITO, GIOCA')}
                </motion.button>
            </div>
        </div>
    );
};

export default GameRules;
