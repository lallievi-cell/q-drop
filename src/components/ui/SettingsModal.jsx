import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Settings, Volume2, Monitor, Database, X, CheckCircle2, AlertTriangle, Download, Upload } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { CORES_DB, RELICS_DB } from '../../utils/constants';
import { exportProfileBackup, parseProfileBackup, DEFAULT_META, DEFAULT_STATS,readActiveRunStatus } from '../../utils/storage';
import { useDialogEscape } from '../../hooks/useDialogEscape';
import { useTranslation } from '../../hooks/useTranslation';
import { useGameUpdate,checkGameUpdate } from '../../hooks/useGameUpdate';

const SettingsModal = ({ onClose }) => {
    const { 
        gameSettings, gameState,
        setGameSettings, 
        setQuantumFragments, 
        setMetaUpgrades, 
        setUnlockedCores, 
        setSelectedCore, 
        setUnlockedRelics,
        setDiscoveredRelics,
        setClaimedDiscoveries,
        setCoreMastery,
        setEquippedConfigurations,setConfigurationProgress,
        setSeenDiscoveries,
        setHasSeenTutorial,
        setPersistentStats,
        clearSavedRunState,
    } = useGame();
    
    const { t,lang } = useTranslation();
    const updateStatus=useGameUpdate();
    const profileLocked=readActiveRunStatus().status==='expedition';
    const canEditProfile=gameState==='menu'&&!profileLocked;

    const [activeTab, setActiveTab] = useState('audio');
    const [confirmReset, setConfirmReset] = useState(false);
    const [backupStatus, setBackupStatus] = useState(null);
    const fileInputRef = useRef(null);

    useDialogEscape(onClose);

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
        if (!file || !canEditProfile) return;
        try {
            const text = await file.text();
            const restored = parseProfileBackup(text);
            if(readActiveRunStatus().status==='expedition')throw new Error('Protected checkpoint');
            setQuantumFragments(restored.meta.quantumFragments);
            setUnlockedCores(restored.meta.unlockedCores);
            setSelectedCore(restored.meta.selectedCore);
            setUnlockedRelics(restored.meta.unlockedRelics);
            setMetaUpgrades(restored.meta.metaUpgrades);
            setDiscoveredRelics(restored.meta.discoveredRelics);
            setClaimedDiscoveries(restored.meta.claimedDiscoveries);
            setCoreMastery(restored.meta.coreMastery);
            setEquippedConfigurations(restored.meta.equippedConfigurations);
            setConfigurationProgress(restored.meta.configurationProgress);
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
            className="qdrop-overlay qdrop-settings-overlay"
        >
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="qdrop-dialog qdrop-settings-panel qdrop-mixer"
                role="dialog" aria-modal="true" aria-labelledby="qdrop-settings-title"
            >
                {/* Header */}
                <div className="qdrop-settings-header qdrop-panel-heading flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Settings className="text-slate-400" size={20} />
                        <h2 id="qdrop-settings-title">{t('settings.title')}</h2>
                    </div>
                    <button type="button" autoFocus onClick={onClose} className="qdrop-button qdrop-icon-button qdrop-quiet-button" aria-label={t('discovery.close')}>
                        <X size={20} />
                    </button>
                </div>

                {/* Tabs */}
                <div className="qdrop-settings-tabs">
                    <button 
                        onClick={() => setActiveTab('audio')} 
                        className="qdrop-button qdrop-quiet-button" aria-pressed={activeTab === 'audio'}
                    >
                        <Volume2 size={16} /> {t('settings.audio')}
                    </button>
                    <button 
                        onClick={() => setActiveTab('graphics')} 
                        className="qdrop-button qdrop-quiet-button" aria-pressed={activeTab === 'graphics'}
                    >
                        <Monitor size={16} /> {t('settings.graphics')}
                    </button>
                    <button 
                        onClick={() => setActiveTab('data')} 
                        className="qdrop-button qdrop-quiet-button" aria-pressed={activeTab === 'data'}
                    >
                        <Database size={16} /> {t('settings.data')}
                    </button>
                </div>

                {/* Content */}
                <div className="qdrop-settings-body p-4 sm:p-5 flex-1 overflow-y-auto min-h-0">
                    {activeTab === 'audio' && (
                        <div className="qdrop-audio-settings">
                            {[['masterVolume', 'settings.master_volume'], ['musicVolume', 'settings.music'], ['sfxVolume', 'settings.sfx']].map(([key, title]) => {
                                const percent = Math.round(gameSettings[key] * 100) + '%';
                                return <label key={key} className="qdrop-audio-channel">
                                    <span><strong>{t(title)}</strong><output>{percent}</output></span>
                                    <input type="range" min="0" max="1" step="0.05" value={gameSettings[key]}
                                        aria-label={t(title)} aria-valuetext={percent} style={{ '--volume': percent }}
                                        onChange={event => updateSetting(key, Number(event.target.value))} />
                                </label>;
                            })}
                        </div>
                    )}

                    {activeTab === 'graphics' && (
                        <div className="qdrop-graphics-settings">
                            <div className="qdrop-language-setting qdrop-setting-row">
                                <div><h4>{t('settings.language')}</h4><p className="qdrop-setting-description">{t('settings.language.desc')}</p></div>
                                <div className="qdrop-language-keys">
                                    {['it','en'].map(code => <button key={code} type="button" className="qdrop-button qdrop-icon-button"
                                        onClick={() => updateSetting('language', code)} aria-pressed={gameSettings.language === code}>{code.toUpperCase()}</button>)}
                                </div>
                            </div>
                            {[['vfxEnabled','vfx'],['screenShakeEnabled','shake'],['turboMode','turbo']].map(([key, label]) =>
                                <div key={key} className="qdrop-setting-row">
                                    <div><h4>{t('settings.' + label)}</h4><p className="qdrop-setting-description">{t('settings.' + label + '.desc')}</p></div>
                                    <button type="button" role="switch" aria-checked={Boolean(gameSettings[key])} aria-label={t('settings.' + label)}
                                        className="qdrop-setting-switch" onClick={() => updateSetting(key, !gameSettings[key])}>
                                        <span aria-hidden="true" />
                                    </button>
                                </div>)}
                        </div>
                    )}

                    {activeTab === 'data' && (
                        <div className="space-y-4">
                            <section className="qdrop-update-card" data-pwa-status={updateStatus} aria-label={t('pwa.title')}>
                                <header><span className="qdrop-update-light" aria-hidden="true"/><h4>{t('pwa.title')}</h4><small>{(import.meta.env.VITE_BUILD_ID||'dev').slice(0,7)}</small></header>
                                <div role="status" aria-live="polite">
                                    <strong>{t('pwa.'+updateStatus)}</strong>
                                    <p>{t(updateStatus==='waiting'?'pwa.close_all':updateStatus==='unsupported'?'pwa.unsupported_desc':'pwa.safe_desc')}</p>
                                </div>
                                {updateStatus!=='unsupported'&&updateStatus!=='waiting'&&<button type="button" className="qdrop-button qdrop-data-action" disabled={['checking','installing','downloading'].includes(updateStatus)} onClick={()=>void checkGameUpdate()}>{t('pwa.check')}</button>}
                            </section>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    onClick={handleExportBackup}
                                    className="qdrop-button qdrop-data-action"
                                >
                                    <Download size={14} /> {t('settings.export_backup', 'Esporta')}
                                </button>
                                <button
                                    disabled={!canEditProfile}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="qdrop-button qdrop-data-action"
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
                            {!canEditProfile && <p className="text-[11px] text-center text-slate-300">{profileLocked?(lang==='it'?'Completa o abbandona la Expedition prima di modificare il profilo.':'Finish or abandon the Expedition before changing the profile.'):t('mastery.profile_menu_only')}</p>}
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
                                    if(profileLocked)return;
                                    setQuantumFragments(99999);
                                    setMetaUpgrades({ shopSlots: 4, startingGoldLevel: 0, gadgetSlots: 2, relicSlots: 6 });
                                    setUnlockedCores(CORES_DB.map(c => c.id));
                                    setUnlockedRelics(RELICS_DB.filter(r => r.isUnlockable).map(r => r.id));
                                }}
                                disabled={profileLocked}
                                className="qdrop-button qdrop-data-action w-full"
                            >
                                <CheckCircle2 size={16} /> {t('settings.unlock_all')}
                            </button>
                            
                            {!confirmReset ? (
                                <button
                                    disabled={!canEditProfile}
                                    onClick={() => setConfirmReset(true)}
                                    className="qdrop-button qdrop-danger-button w-full"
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
                                            className="qdrop-button flex-1"
                                        >
                                            {t('shop.cancel', 'Annulla')}
                                        </button>
                                        <button
                                            disabled={!canEditProfile}
                                            onClick={() => {
                                                if (!canEditProfile||readActiveRunStatus().status==='expedition') return;
                                                setQuantumFragments(DEFAULT_META.quantumFragments);
                                                setMetaUpgrades({ ...DEFAULT_META.metaUpgrades });
                                                setUnlockedCores([...DEFAULT_META.unlockedCores]);
                                                setSelectedCore(DEFAULT_META.selectedCore);
                                                setUnlockedRelics([]);
                                                setDiscoveredRelics([]);
                                                 setClaimedDiscoveries([]);
                                                setCoreMastery(DEFAULT_META.coreMastery);
                                                setEquippedConfigurations(DEFAULT_META.equippedConfigurations);
                                                setConfigurationProgress(DEFAULT_META.configurationProgress);
                                                setSeenDiscoveries([]);
                                                setHasSeenTutorial(false);
                                                setPersistentStats({ ...DEFAULT_STATS });
                                                clearSavedRunState();
                                                setConfirmReset(false);
                                            }}
                                            className="qdrop-button qdrop-danger-button flex-1"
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
