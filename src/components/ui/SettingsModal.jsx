import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Settings, Volume2, Monitor, Database, X, CheckCircle2, AlertTriangle, Download, Upload } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { CORES_DB, RELICS_DB } from '../../utils/constants';
import { exportProfileBackup, parseProfileBackup, DEFAULT_META, DEFAULT_STATS } from '../../utils/storage';
import { useTranslation } from '../../hooks/useTranslation';

const SettingsModal = ({ onClose }) => {
    const { 
        gameSettings, 
        setGameSettings, 
        setQuantumFragments, 
        setMetaUpgrades, 
        setUnlockedCores, 
        setSelectedCore, 
        setUnlockedRelics,
        setDiscoveredRelics,
        setSeenDiscoveries,
        setHasSeenTutorial,
        setPersistentStats,
        clearSavedRunState,
    } = useGame();
    
    const { t } = useTranslation();

    const [activeTab, setActiveTab] = useState('audio');
    const [confirmReset, setConfirmReset] = useState(false);
    const [backupStatus, setBackupStatus] = useState(null);
    const fileInputRef = useRef(null);

    const updateSetting = (key, value) => {
        setGameSettings(prev => ({ ...prev, [key]: value }));
    };

    const handleExportBackup = () => {
        const payload = exportProfileBackup();
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `qdrop-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        setBackupStatus({ ok: true, text: t('settings.backup_exported', 'Backup esportato!') });
    };

    const handleImportBackup = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const restored = parseProfileBackup(text);
            setQuantumFragments(restored.meta.quantumFragments);
            setUnlockedCores(restored.meta.unlockedCores);
            setSelectedCore(restored.meta.selectedCore);
            setUnlockedRelics(restored.meta.unlockedRelics);
            setMetaUpgrades(restored.meta.metaUpgrades);
            setDiscoveredRelics(restored.meta.discoveredRelics);
            setSeenDiscoveries(restored.meta.seenDiscoveries || []);
            setHasSeenTutorial(Boolean(restored.meta.hasSeenTutorial));
            setPersistentStats(restored.stats);
            if (restored.settings) setGameSettings(restored.settings);
            setBackupStatus({ ok: true, text: t('settings.backup_restored', 'Backup ripristinato!') });
        } catch {
            setBackupStatus({ ok: false, text: t('settings.backup_invalid', 'File di backup non valido.') });
        } finally {
            e.target.value = '';
        }
    };

    return createPortal(
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[999] bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
        >
            <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 20 }}
                className="w-full max-w-sm bg-slate-900 border-2 border-slate-700/50 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
                {/* Header */}
                <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
                    <div className="flex items-center gap-2">
                        <Settings className="text-slate-400" size={20} />
                        <h2 className="text-xl font-black text-white uppercase tracking-wider">{t('settings.title')}</h2>
                    </div>
                    <button onClick={onClose} className="p-2 bg-slate-800 hover:bg-red-500/20 hover:text-red-400 text-slate-400 rounded-lg transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-800 bg-slate-900">
                    <button 
                        onClick={() => setActiveTab('audio')} 
                        className={`flex-1 py-3 text-xs font-bold uppercase transition-all flex items-center gap-2 justify-center ${activeTab === 'audio' ? 'bg-cyan-900/40 text-cyan-400 border-b-2 border-cyan-500' : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'}`}
                    >
                        <Volume2 size={16} /> {t('settings.audio')}
                    </button>
                    <button 
                        onClick={() => setActiveTab('graphics')} 
                        className={`flex-1 py-3 text-xs font-bold uppercase transition-all flex items-center gap-2 justify-center ${activeTab === 'graphics' ? 'bg-fuchsia-900/40 text-fuchsia-400 border-b-2 border-fuchsia-500' : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'}`}
                    >
                        <Monitor size={16} /> {t('settings.graphics')}
                    </button>
                    <button 
                        onClick={() => setActiveTab('data')} 
                        className={`flex-1 py-3 text-xs font-bold uppercase transition-all flex items-center gap-2 justify-center ${activeTab === 'data' ? 'bg-emerald-900/40 text-emerald-400 border-b-2 border-emerald-500' : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'}`}
                    >
                        <Database size={16} /> {t('settings.data')}
                    </button>
                </div>

                {/* Content */}
                <div className="p-5 flex-1 overflow-y-auto min-h-[300px]">
                    {activeTab === 'audio' && (
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <div className="flex justify-between items-center text-sm font-bold">
                                    <span className="text-slate-300">{t('settings.master_volume')}</span>
                                    <span className="text-cyan-400">{Math.round(gameSettings.masterVolume * 100)}%</span>
                                </div>
                                <input 
                                    type="range" min="0" max="1" step="0.05" 
                                    value={gameSettings.masterVolume} 
                                    onChange={(e) => updateSetting('masterVolume', parseFloat(e.target.value))}
                                    className="w-full accent-cyan-500 h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                                />
                            </div>
                            
                            <div className="space-y-2">
                                <div className="flex justify-between items-center text-sm font-bold">
                                    <span className="text-slate-300">{t('settings.music')}</span>
                                    <span className="text-cyan-400">{Math.round(gameSettings.musicVolume * 100)}%</span>
                                </div>
                                <input 
                                    type="range" min="0" max="1" step="0.05" 
                                    value={gameSettings.musicVolume} 
                                    onChange={(e) => updateSetting('musicVolume', parseFloat(e.target.value))}
                                    className="w-full accent-cyan-500 h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                                />
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between items-center text-sm font-bold">
                                    <span className="text-slate-300">{t('settings.sfx')}</span>
                                    <span className="text-cyan-400">{Math.round(gameSettings.sfxVolume * 100)}%</span>
                                </div>
                                <input 
                                    type="range" min="0" max="1" step="0.05" 
                                    value={gameSettings.sfxVolume} 
                                    onChange={(e) => updateSetting('sfxVolume', parseFloat(e.target.value))}
                                    className="w-full accent-cyan-500 h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                                />
                            </div>
                        </div>
                    )}

                    {activeTab === 'graphics' && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-xl border border-slate-700/50">
                                <div className="pr-4">
                                    <h4 className="text-sm font-bold text-white mb-0.5">{t('settings.language')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('settings.language.desc')}</p>
                                </div>
                                <div className="flex bg-slate-900 rounded-lg p-1 border border-slate-700">
                                    <button 
                                        onClick={() => updateSetting('language', 'it')}
                                        className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${gameSettings.language === 'it' ? 'bg-fuchsia-600 text-white' : 'text-slate-500 hover:text-white'}`}
                                    >
                                        IT
                                    </button>
                                    <button 
                                        onClick={() => updateSetting('language', 'en')}
                                        className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${gameSettings.language === 'en' ? 'bg-fuchsia-600 text-white' : 'text-slate-500 hover:text-white'}`}
                                    >
                                        EN
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-xl border border-slate-700/50">
                                <div className="pr-2">
                                    <h4 className="text-sm font-bold text-white mb-0.5">{t('settings.vfx')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('settings.vfx.desc')}</p>
                                </div>
                                <button 
                                    onClick={() => updateSetting('vfxEnabled', !gameSettings.vfxEnabled)}
                                    className={`w-12 h-6 rounded-full transition-colors flex items-center px-1 ${gameSettings.vfxEnabled ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'}`}
                                >
                                    <motion.div layout className="w-4 h-4 rounded-full bg-white shadow-sm" />
                                </button>
                            </div>

                            <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-xl border border-slate-700/50">
                                <div className="pr-2">
                                    <h4 className="text-sm font-bold text-white mb-0.5">{t('settings.shake')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('settings.shake.desc')}</p>
                                </div>
                                <button 
                                    onClick={() => updateSetting('screenShakeEnabled', !gameSettings.screenShakeEnabled)}
                                    className={`w-12 h-6 rounded-full transition-colors flex items-center px-1 ${gameSettings.screenShakeEnabled ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'}`}
                                >
                                    <motion.div layout className="w-4 h-4 rounded-full bg-white shadow-sm" />
                                </button>
                            </div>

                            <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-xl border border-slate-700/50">
                                <div className="pr-2">
                                    <h4 className="text-sm font-bold text-white mb-0.5">{t('settings.turbo', 'Modalità Turbo')}</h4>
                                    <p className="text-[10px] text-slate-400 leading-tight">{t('settings.turbo.desc', 'Velocizza animazioni di caduta e cascate.')}</p>
                                </div>
                                <button 
                                    onClick={() => updateSetting('turboMode', !gameSettings.turboMode)}
                                    className={`w-12 h-6 rounded-full transition-colors flex items-center px-1 ${gameSettings.turboMode ? 'bg-cyan-500 justify-end' : 'bg-slate-700 justify-start'}`}
                                >
                                    <motion.div layout className="w-4 h-4 rounded-full bg-white shadow-sm" />
                                </button>
                            </div>
                        </div>
                    )}

                    {activeTab === 'data' && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    onClick={handleExportBackup}
                                    className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs transition-all flex items-center justify-center gap-1.5 border border-cyan-500/30"
                                >
                                    <Download size={14} /> {t('settings.export_backup', 'Esporta')}
                                </button>
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-fuchsia-300 font-bold text-xs transition-all flex items-center justify-center gap-1.5 border border-fuchsia-500/30"
                                >
                                    <Upload size={14} /> {t('settings.import_backup', 'Importa')}
                                </button>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="application/json,.json"
                                    onChange={handleImportBackup}
                                    className="hidden"
                                />
                            </div>
                            {backupStatus && (
                                <p className={`text-[11px] font-bold text-center ${backupStatus.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                                    {backupStatus.text}
                                </p>
                            )}

                            <div className="p-3 bg-yellow-900/20 border border-yellow-500/30 rounded-xl">
                                <div className="flex gap-2 items-center text-yellow-400 mb-2">
                                    <AlertTriangle size={16} />
                                    <h4 className="text-xs font-bold">{t('settings.dev_tools')}</h4>
                                </div>
                                <p className="text-[10px] text-yellow-200/70 leading-relaxed">
                                    {t('settings.dev_tools.desc')}
                                </p>
                            </div>

                            <button
                                onClick={() => {
                                    setQuantumFragments(99999);
                                    setMetaUpgrades({ shopSlots: 4, startingGoldLevel: 0, gadgetSlots: 2, relicSlots: 6 });
                                    setUnlockedCores(CORES_DB.map(c => c.id));
                                    setUnlockedRelics(RELICS_DB.filter(r => r.isUnlockable).map(r => r.id));
                                }}
                                className="w-full py-3 rounded-xl bg-emerald-900/40 hover:bg-emerald-800/60 text-emerald-400 font-bold text-xs transition-all flex items-center justify-center gap-2 border border-emerald-500/30"
                            >
                                <CheckCircle2 size={16} /> {t('settings.unlock_all')}
                            </button>
                            
                            {!confirmReset ? (
                                <button
                                    onClick={() => setConfirmReset(true)}
                                    className="w-full py-3 rounded-xl bg-red-900/20 hover:bg-red-900/40 text-red-400 font-bold text-xs transition-all flex items-center justify-center gap-2 border border-red-500/30"
                                >
                                    <X size={16} /> {t('settings.reset_data')}
                                </button>
                            ) : (
                                <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 space-y-2">
                                    <p className="text-[11px] font-bold text-red-200 text-center">
                                        {t('settings.reset_confirm', 'Azzerare tutti i progressi locali?')}
                                    </p>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setConfirmReset(false)}
                                            className="flex-1 py-2 rounded-lg bg-slate-800 text-slate-300 font-bold text-xs"
                                        >
                                            {t('shop.cancel', 'Annulla')}
                                        </button>
                                        <button
                                            onClick={() => {
                                                setQuantumFragments(DEFAULT_META.quantumFragments);
                                                setMetaUpgrades({ ...DEFAULT_META.metaUpgrades });
                                                setUnlockedCores([...DEFAULT_META.unlockedCores]);
                                                setSelectedCore(DEFAULT_META.selectedCore);
                                                setUnlockedRelics([]);
                                                setDiscoveredRelics([]);
                                                setSeenDiscoveries([]);
                                                setHasSeenTutorial(false);
                                                setPersistentStats({ ...DEFAULT_STATS });
                                                clearSavedRunState();
                                                setConfirmReset(false);
                                            }}
                                            className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs"
                                        >
                                            {t('settings.reset_confirm_btn', 'Conferma')}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </motion.div>
        </motion.div>,
        document.body
    );
};

export default SettingsModal;
