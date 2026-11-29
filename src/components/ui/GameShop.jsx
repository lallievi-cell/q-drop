import React from 'react';
import { useGame } from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import { RefreshCw, Library, Lock, ArrowRight, Coins, Sparkles, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import RareDraft from './RareDraft';
import RelicIcon from './RelicIcon';
import { EntityVisual } from './EntitySvgArtwork';
import { useTranslation } from '../../hooks/useTranslation';
import { hasRelicSynergy } from '../../engine/relics';

import { GADGETS_DB, RARE_RELICS_DB, RELICS_DB, ANOMALIES_DB, ANOMALY_INTERVAL, CORES_DB, getRelicDescriptions, calculateMaxRelicSlots } from '../../utils/constants';

const GameShop = () => {
    const {
        phase, lastEarnedGold, gold, activeRelics, shopOffer, pendingRareDraft, pendingAnomaly, metaUpgrades, setIsAlmanacOpen, rerollCost
    } = useGame();
    const { t } = useTranslation();

    const isNextAnomaly = !!pendingAnomaly;
    const anomalyPreview = pendingAnomaly;
    const { buyRelic, rerollShop, nextPhase, sellRelic: engineSellRelic } = useGameEngine();

    const [selectedRelicToSell, setSelectedRelicToSell] = React.useState(null);
    const [rerollKey, setRerollKey] = React.useState(0);

    const handleReroll = () => {
        rerollShop();
        setRerollKey(k => k + 1);
    };

    React.useEffect(() => {
        confetti({
            particleCount: 50,
            spread: 70,
            origin: { y: 0.4 },
            colors: ['#fbbf24', '#f59e0b', '#d97706', '#eab308', '#fde68a'],
            gravity: 0.8
        });
    }, []);

    const handleBuy = (relic) => {
        buyRelic(relic);
        confetti({ particleCount: 20, spread: 40, origin: { y: 0.7 }, colors: ['#fbbf24', '#f59e0b'] });
    };

    const handleSell = () => {
        if (!selectedRelicToSell) return;
        engineSellRelic(selectedRelicToSell);
        setSelectedRelicToSell(null);
    };

    return (
        <div className="fixed inset-0 text-slate-100 flex flex-col items-center bg-slate-950 overflow-hidden">
            {/* ═══ FIXED HEADER ═══ */}
            <div className="w-full max-w-md flex-shrink-0 px-4 pt-4">
                <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 200 }}
                    className="text-center mb-2"
                >
                    <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-b from-amber-200 to-amber-500"
                        style={{ textShadow: '0 0 30px rgba(251,191,36,0.3)' }}>
                        {t('shop.phase_title', { phase })}
                    </h2>
                    <div className="inline-flex items-center gap-1 text-emerald-400 font-bold text-[10px] bg-emerald-900/20 px-2.5 py-0.5 rounded-full border border-emerald-500/20 mt-1">
                        + {lastEarnedGold} {t('shop.coins')} <Sparkles size={11} />
                    </div>
                </motion.div>

                {/* Gold Status Bar */}
                <div className="flex items-center gap-2 mb-2">
                    <div className="hud-glass px-3 py-1.5 flex items-center gap-1.5 flex-shrink-0">
                        <span className="text-lg font-black text-amber-400 flex items-center gap-1.5" style={{ textShadow: '0 0 15px rgba(251,191,36,0.4)' }}>
                            <Coins size={16} className="text-amber-400" /> {gold}
                        </span>
                    </div>
                    <div className="flex bg-slate-800/50 p-0.5 rounded-lg flex-1 border border-slate-700/50 shadow-inner">
                        <div className="flex-1 py-1.5 text-[9px] font-bold uppercase tracking-wider rounded-md bg-slate-700 text-amber-400 shadow-md text-center">
                            {t('shop.relics_upgrades')}
                        </div>
                    </div>
                </div>
            </div>

            {/* ═══ SCROLLABLE MIDDLE ═══ */}
            <div className="w-full max-w-md flex-1 min-h-0 overflow-y-auto px-4 pb-2">
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.15 }}>
                    {/* Inventory */}
                    <div className="flex flex-col gap-1.5 mb-2 p-2 hud-glass relative shop-inventory">
                        {/* Standard Relics Row */}
                        <div className="flex items-center overflow-x-auto hide-scrollbar flex-nowrap gap-2 px-1 py-1">
                            {/* Almanac Trigger in Shop */}
                            <button
                                onClick={() => setIsAlmanacOpen(true)}
                                className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 active:scale-95 transition-all hover:bg-emerald-500/20 shadow-sm flex-shrink-0"
                                title={t('shop.almanac')}
                            >
                                <Library size={16} />
                            </button>
                            <div className="flex gap-1.5 items-center justify-start flex-1">
                            {Array.from({ length: calculateMaxRelicSlots(metaUpgrades, activeRelics) }).map((_, i) => {
                                const standardRelics = activeRelics.filter(r => !r.rarity);
                                const relic = standardRelics[i];
                                return (
                                    <div
                                        key={`inv-${i}`}
                                        onClick={() => relic && setSelectedRelicToSell(relic)}
                                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-all relative flex-shrink-0 ${relic
                                            ? 'bg-gradient-to-br from-slate-700 to-slate-800 border border-slate-600 shadow-lg cursor-pointer hover:ring-2 ring-red-500/50'
                                            : 'bg-slate-900/50 border border-dashed border-slate-700'
                                            }`}
                                    >
                                        {relic ? <RelicIcon id={relic.id} size={16} /> : <div className="w-1 h-1 rounded-full bg-slate-700" />}
                                        {relic && (
                                            <div className={`absolute -bottom-1 -right-1 ${(relic.level || 1) === 3 ? 'bg-amber-400 text-slate-900 ring-1 ring-amber-200' : 'bg-slate-800 text-white border border-white/10'} text-[6px] font-black rounded-[2px] px-[2.5px] py-[1px] leading-none shadow-sm z-10`}>
                                                {relic.level || 1}
                                            </div>
                                        )}
                                    </div>
                                )
                            })}
                            </div>
                        </div>
                        {/* Rare Relics Row (if any) */}
                        {activeRelics.some(r => r.rarity === 'rare') && (
                            <div className="w-full flex">
                                <div className="flex bg-fuchsia-950/30 border border-fuchsia-500/20 rounded-md p-1 overflow-x-auto hide-scrollbar gap-1 flex-1">
                                    <div className="flex items-center justify-center px-2 mr-1 text-[7px] text-fuchsia-400/80 font-bold uppercase tracking-widest border-r border-fuchsia-500/20 flex-shrink-0 text-center leading-tight w-12 flex-col">
                                        {t('shop.boss_relics')}
                                    </div>
                                    <div className="flex gap-1 pr-1">
                                        {activeRelics.filter(r => r.rarity === 'rare').map((relic, i) => (
                                            <div key={`rare-${i}`} onClick={() => setSelectedRelicToSell(relic)}
                                                className={`w-7 h-7 rounded border border-fuchsia-500/50 flex items-center justify-center text-xs shadow-[0_0_10px_rgba(192,38,211,0.3)] cursor-pointer hover:ring-2 ring-red-500/50 bg-gradient-to-br ${relic.color} flex-shrink-0`}>
                                                <RelicIcon id={relic.id} />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Shop Header */}
                    <div className="flex justify-between items-center mb-2 mt-1 px-1">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('shop.title')}</span>
                        <button onClick={handleReroll} disabled={gold < rerollCost}
                            className="flex items-center reroll-button text-[10px] font-bold px-2.5 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 hover:bg-slate-700 hover:text-white disabled:opacity-40 transition-all shadow-sm active:scale-95">
                            <RefreshCw size={12} className="mr-1.5" /> {t('shop.reroll')} ({rerollCost})
                        </button>
                    </div>

                    {/* Tier & Level Unlock Notifications */}
                    <AnimatePresence>
                        {phase === 3 && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-2">
                                <div className="p-2 bg-amber-900/20 border border-amber-500/30 rounded-xl text-center flex items-center justify-center gap-2">
                                    <span className="text-[10px] font-bold text-amber-300">{t('shop.unlock_t1_l2')}</span>
                                </div>
                            </motion.div>
                        )}
                        {phase === 4 && (
                            <motion.div initial={{ opacity: 0, height: 0, scale: 0.9 }} animate={{ opacity: 1, height: 'auto', scale: 1 }} exit={{ opacity: 0, height: 0, scale: 0.9 }}
                                className="mb-2 overflow-hidden">
                                <div className="p-2.5 bg-blue-900/30 border border-blue-500/50 rounded-xl text-center flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(59,130,246,0.2)]">
                                    <Sparkles size={15} className="text-blue-300 shrink-0" />
                                    <span className="text-[10px] font-bold text-blue-300">{t('shop.unlock_t2')}</span>
                                </div>
                            </motion.div>
                        )}
                        {phase === 6 && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-2">
                                <div className="p-2 bg-amber-900/30 border border-amber-500/50 rounded-xl text-center flex items-center justify-center gap-2">
                                    <span className="text-[10px] font-bold text-amber-400">{t('shop.unlock_t1_l3')}</span>
                                </div>
                            </motion.div>
                        )}
                        {phase === 7 && (
                            <motion.div initial={{ opacity: 0, height: 0, scale: 0.9 }} animate={{ opacity: 1, height: 'auto', scale: 1 }} exit={{ opacity: 0, height: 0, scale: 0.9 }}
                                className="mb-2 overflow-hidden">
                                <div className="p-2.5 bg-fuchsia-900/40 border border-fuchsia-500/50 rounded-xl text-center flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(192,38,211,0.3)]">
                                    <Sparkles size={15} className="text-fuchsia-300 shrink-0" />
                                    <div className="flex flex-col">
                                        <span className="text-[10px] font-bold text-fuchsia-300">{t('shop.unlock_t3')}</span>
                                        <span className="text-[8px] text-fuchsia-400/80">{t('shop.unlock_t2_l2')}</span>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                        {phase === 10 && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-2">
                                <div className="p-2 bg-slate-800/50 border border-slate-500/30 rounded-xl text-center flex flex-col gap-1">
                                    <span className="text-[10px] font-bold text-slate-300">{t('shop.unlock_t2_l3_t3_l2')}</span>
                                </div>
                            </motion.div>
                        )}
                        {phase === 13 && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-2">
                                <div className="p-2 bg-amber-900/40 border border-amber-400/50 rounded-xl text-center">
                                    <span className="text-[10px] font-black text-amber-200 uppercase tracking-tighter">{t('shop.unlock_t3_l3')}</span>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Relic Cards */}
                    <div className="space-y-2.5 shop-items">
                        <AnimatePresence mode="popLayout">
                            {shopOffer.map((relic, idx) => {
                                const getTierStyle = (tier) => {
                                    switch (tier) {
                                        case 1: return { border: 'border-emerald-500/30', badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30', label: 'T1', glow: 'shadow-[0_4px_20px_-5px_rgba(16,185,129,0.3)]' };
                                        case 2: return { border: 'border-blue-500/30', badge: 'bg-blue-500/10 text-blue-400 border-blue-500/30', label: 'T2', glow: 'shadow-[0_4px_20px_-5px_rgba(59,130,246,0.3)]' };
                                        case 3: return { border: 'border-fuchsia-500/40', badge: 'bg-fuchsia-500/10 text-fuchsia-400 border-fuchsia-500/40', label: 'T3', glow: 'shadow-[0_8px_30px_-5px_rgba(192,38,211,0.4)]' };
                                        default: return { border: 'border-white/10', badge: 'bg-slate-800 text-slate-400 border-white/10', label: '', glow: 'shadow-lg' };
                                    }
                                };
                                const ts = getTierStyle(relic.tier);
                                const hasSynergy = hasRelicSynergy(relic, activeRelics);
                                return (
                                    <motion.div 
                                        key={`${relic.id}-${rerollKey}`} 
                                        initial={{ opacity: 0, y: 15, scale: 0.98 }} 
                                        animate={{ opacity: 1, y: 0, scale: 1 }} 
                                        exit={{ opacity: 0, scale: 0.95 }}
                                        transition={{ duration: 0.4, delay: idx * 0.05, type: "spring", stiffness: 300, damping: 25 }}
                                        className={`relative overflow-hidden rounded-[1.25rem] border ${ts.border} flex items-stretch bg-slate-900/40 backdrop-blur-md ${ts.glow}`}
                                    >
                                        {/* Card Top Inner Highlight */}
                                        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none z-20" />

                                        {/* Subtle animated background glow entirely restricted inside the card bounds */}
                                        <div className={`absolute -inset-10 opacity-[0.15] blur-2xl rounded-full bg-gradient-to-tr ${relic.color} pointer-events-none z-0`} />
                                        
                                        {/* Sweeping Shimmer Effect */}
                                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-[150%] animate-[shimmer_3s_infinite] pointer-events-none z-20" />

                                        {/* Left Icon Area */}
                                        <div className="p-2 border-r border-slate-700/50 flex flex-col items-center justify-center w-[80px] flex-shrink-0 relative overflow-hidden z-10">
                                            <div className={`absolute inset-0 bg-gradient-to-br ${relic.color} opacity-20`} />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />
                                            
                                            <div className="relative z-10 w-12 h-12 mb-1 filter drop-shadow-[0_0_12px_rgba(255,255,255,0.35)]">
                                                <RelicIcon id={relic.id} tier={relic.tier} level={relic.nextLevel} />
                                            </div>
                                            {relic.isUpgrade && (
                                                <div className="relative z-10 bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 text-[9px] font-black px-1.5 py-0.5 rounded shadow-[0_2px_4px_rgba(0,0,0,0.5)] whitespace-nowrap border border-amber-200/50 tracking-wide uppercase">
                                                    L{relic.nextLevel - 1} ➔ L{relic.nextLevel}
                                                </div>
                                            )}
                                        </div>

                                        {/* Right Content Area */}
                                        <div className="flex-1 px-3.5 py-3 flex flex-col justify-between relative z-10 bg-gradient-to-br from-slate-900/60 to-slate-950/80">
                                            <div>
                                                <div className="flex items-center justify-between mb-1.5 flex-wrap gap-y-1">
                                                    <h4 className="font-extrabold text-slate-100 text-[14px] leading-tight drop-shadow-md pr-1">{t(`relic.${relic.id}.name`, relic.name)}</h4>
                                                    <div className="flex items-center gap-1">
                                                        {hasSynergy && (
                                                            <span className="text-[8px] font-black tracking-wider uppercase px-1.5 py-0.5 rounded-md border bg-cyan-500/15 text-cyan-300 border-cyan-400/30">
                                                                {t('shop.synergy', 'Sinergia')}
                                                            </span>
                                                        )}
                                                        <span className={`text-[9px] font-black tracking-[0.15em] uppercase px-1.5 py-0.5 rounded-md border ${ts.badge}`}>{ts.label}</span>
                                                    </div>
                                                </div>
                                                {relic.isUpgrade && (
                                                    <p className="text-[9px] text-slate-500 line-clamp-1 mb-0.5">
                                                        L{relic.nextLevel - 1}: {t(`relic.${relic.id}.desc${relic.nextLevel - 1 > 1 ? 'L' + (relic.nextLevel - 1) : ''}`, relic.nextLevel - 1 === 2 ? relic.descL2 : relic.desc)}
                                                    </p>
                                                )}
                                                <p className="text-[10.5px] text-slate-200/90 leading-relaxed line-clamp-2 pr-1 font-medium drop-shadow-sm">
                                                    {relic.isUpgrade && <span className="text-amber-400 font-black mr-1">L{relic.nextLevel}:</span>}
                                                    {t(`relic.${relic.id}.desc${relic.nextLevel > 1 ? 'L'+relic.nextLevel : ''}`, relic.nextLevel === 2 ? relic.descL2 : (relic.nextLevel === 3 ? relic.descL3 : relic.desc))}
                                                </p>
                                            </div>
                                            
                                            <div className="flex justify-end mt-3">
                                                <button onClick={() => handleBuy(relic)} disabled={gold < relic.cost || (activeRelics.filter(r => !r.rarity).length >= calculateMaxRelicSlots(metaUpgrades, activeRelics) && !relic.isUpgrade)}
                                                    className="px-4 py-1.5 rounded-xl font-black text-[11px] disabled:opacity-40 disabled:saturate-0 disabled:shadow-none transition-all active:scale-95 flex items-center justify-center gap-2 min-w-[100px] border border-white/10"
                                                    style={{ background: 'linear-gradient(180deg, #f59e0b, #b45309)', color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.5)', boxShadow: '0 4px 12px rgba(245,158,11,0.2), inset 0 1px 1px rgba(255,255,255,0.3)' }}>
                                                    <span className="drop-shadow-sm tracking-wide">{t('shop.buy_button')}</span>
                                                    <div className="w-px h-3 bg-white/30" />
                                                    <span className="text-amber-100 flex items-center gap-1 font-bold"><Coins size={12} className="text-amber-200" /> {relic.cost}</span>
                                                </button>
                                            </div>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </AnimatePresence>
                    </div>
                </motion.div>
            </div>

            {/* ═══ FIXED BOTTOM ═══ */}
            <div className="w-full max-w-md flex-shrink-0 px-4 pb-4 pt-2 bg-slate-950 z-20 shadow-[0_-15px_30px_-15px_rgba(2,6,23,1)] mt-auto">


                {/* Anomaly Warning */}
                {isNextAnomaly && anomalyPreview && (
                    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3, type: 'spring' }}
                        className="mb-2 p-2.5 rounded-xl border border-red-500/30 bg-red-950/20 backdrop-blur-sm">
                        <div className="flex items-center gap-2.5">
                            <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.8 }} className="w-8 h-8 rounded-lg bg-red-950/60 border border-red-500/30 p-1 flex items-center justify-center shrink-0">
                                <EntityVisual id={anomalyPreview.id} />
                            </motion.div>
                            <div>
                                <h3 className="text-[10px] font-black text-red-400 uppercase tracking-wider flex items-center gap-1">
                                    <AlertTriangle size={11} className="shrink-0" />
                                    {t('shop.next_anomaly')}: {t(`anomaly.${anomalyPreview.id}.name`, anomalyPreview.name)}
                                </h3>
                                <p className="text-[8px] text-red-300/70 mt-0.5 leading-tight">{t(`anomaly.${anomalyPreview.id}.desc`, anomalyPreview.desc)}</p>
                            </div>
                        </div>
                    </motion.div>
                )}

                {/* Next Phase Button */}
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={nextPhase}
                    className={`w-full py-3.5 rounded-2xl text-white font-black text-base holo-shimmer ${isNextAnomaly ? 'animate-pulse-border' : ''} shadow-lg relative z-30`}
                    style={{
                        background: isNextAnomaly ? 'linear-gradient(180deg, #dc2626, #991b1b)' : 'linear-gradient(180deg, #3b82f6, #4338ca)',
                        boxShadow: isNextAnomaly ? '0 8px 30px rgba(220,38,38,0.3), inset 0 1px 0 rgba(255,255,255,0.2)' : '0 8px 30px rgba(59,130,246,0.3), inset 0 1px 0 rgba(255,255,255,0.2)'
                    }}>
                    {isNextAnomaly ? `${t('shop.face_anomaly')} ${t(`anomaly.${anomalyPreview?.id}.name`, anomalyPreview?.name || 'Anomalia')} ➔` : `${t('shop.start_phase')} ${phase + 1} ➔`}
                </motion.button>
            </div>

            {/* Rare Draft Overlay */}
            {pendingRareDraft && <RareDraft />}

            {/* Sell Confirmation Overlay */}
            <AnimatePresence>
                {selectedRelicToSell && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm"
                        onClick={() => setSelectedRelicToSell(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 10 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 10 }}
                            className="bg-slate-900 border border-red-500/30 p-5 rounded-2xl shadow-2xl flex flex-col items-center max-w-[260px] w-full"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="w-14 h-14 mb-3 rounded-xl bg-slate-800/80 border border-white/10 p-1 flex items-center justify-center">
                                <RelicIcon id={selectedRelicToSell.id} level={selectedRelicToSell.level} rarity={selectedRelicToSell.rarity} />
                            </div>
                            <span className="text-sm text-slate-300 mb-2 text-center">
                                {t('shop.sell_confirm', { name: t(`relic.${selectedRelicToSell.id}.name`, selectedRelicToSell.name), gold: Math.floor(selectedRelicToSell.cost / 2) })}
                            </span>
                            <div className="flex flex-col gap-2 mb-4 w-full">
                                {getRelicDescriptions(selectedRelicToSell).map((lvl) => (
                                    <div key={lvl.level} className="text-[10px] text-left leading-relaxed px-1">
                                        <span className={`font-black mr-1 ${lvl.level === selectedRelicToSell.level ? 'text-amber-400' : 'text-slate-500'}`}>
                                            LV.{lvl.level}:
                                        </span>
                                        <span className={lvl.level === selectedRelicToSell.level ? 'text-slate-300' : 'text-slate-500'}>
                                            {t(`relic.${selectedRelicToSell.id}.desc${lvl.level === 1 ? '' : `L${lvl.level}`}`, lvl.text)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <div className="flex gap-3 w-full">
                                <button onClick={() => setSelectedRelicToSell(null)} className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-400 text-xs font-bold active:scale-95 transition-all">{t('shop.cancel')}</button>
                                <button onClick={handleSell} className="flex-1 py-2 rounded-xl bg-red-600 sell-confirm-button text-white text-xs font-bold active:scale-95 transition-all shadow-[0_0_15px_rgba(220,38,211,0.4)]">{t('shop.sell')}</button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default GameShop;
