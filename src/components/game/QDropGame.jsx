import React, { Suspense, lazy, useState, useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { useGame } from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import { useKeyboardControls } from '../../hooks/useKeyboardControls';
import MainMenu from '../ui/MainMenu';
import SettingsModal from '../ui/SettingsModal';
import SplashScreen from '../ui/SplashScreen';
import MasteryNotice from '../ui/MasteryNotice';
import GameHUD from './GameHUD';
import GameGrid from './GameGrid';
import GadgetDock from './GadgetDock';
import GameOver from './GameOver';
import ExpeditionJump from './ExpeditionJump';
import { motion, AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion';
import { useTranslation } from '../../hooks/useTranslation';
import { exportActiveRunRaw,readActiveRunStatus,clearActiveRun } from '../../utils/storage';
import { themeForPhase } from '../../engine/atlasCatalog';
import { TARGETED_GADGETS } from '../../utils/constants';

const GameRules = lazy(() => import('../ui/GameRules'));
const GameShop = lazy(() => import('../ui/GameShop'));
const RelicAlmanac = lazy(() => import('../ui/RelicAlmanac'));
const TutorialOverlay = lazy(() => import('./TutorialOverlay'));
const AmbientParticles = lazy(() => import('../effects/ParticleEffects'));

const pageVariants = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 }
};

const pageTransition = {
    duration: 0.18,
    ease: [0.25, 0.1, 0.25, 1]
};

const subscribeVisibility=fn=>{document.addEventListener('visibilitychange',fn);return ()=>document.removeEventListener('visibilitychange',fn);};
const readHidden=()=>document.hidden;
const readServerHidden=()=>false;
const QDropGame = () => {
    const {
        gameState,
        setGameState,
        screenShake,
        activeAnomaly,
        isAlmanacOpen,
        setIsAlmanacOpen,
        isStatsModalOpen,
        setIsStatsModalOpen,
        isChoosingRotation,
        isAnimating,
        activeGadget,
        setActiveGadget,
        hasSeenTutorial,
        setIsTutorialActive,
        isTutorialActive,
        gameSettings,
        sfx, runRoute,expeditionEnabled,expeditionError,expeditionJump,
    } = useGame();

    const actions = useGameEngine();
    const { startRun, handleDrop, exchangeReservedPiece, activateDisruptor, armDarkMatter } = actions;
    const { lang } = useTranslation();
    const reducedMotion = useReducedMotion();
    const pageHidden=useSyncExternalStore(subscribeVisibility,readHidden,readServerHidden);
    const showEffects = !reducedMotion && gameSettings?.vfxEnabled !== false;

    const [showSplash, setShowSplash] = useState(true);
    const [showSettings, setShowSettings] = useState(false);
    const [lastActiveState, setLastActiveState] = useState('menu');
    const [keyboardCol, setKeyboardCol] = useState(null);
    const boardBlocked = Boolean(expeditionJump) || Boolean(runRoute?.mode==='expedition'&&isAnimating) || Boolean(expeditionError) || showSettings || isAlmanacOpen || isStatsModalOpen || isChoosingRotation || gameState === 'gameover';

    useEffect(() => {
        document.documentElement.lang = lang;
    }, [lang]);

    // Ensure WebAudio / BGM unlocks on first user gesture anywhere in the app
    useEffect(() => {
        const unlockAudio = () => sfx?.init();
        window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
        window.addEventListener('keydown', unlockAudio, { once: true, passive: true });
        return () => {
            window.removeEventListener('pointerdown', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };
    }, [sfx]);

    const recoveryTx=useRef(null);
    useEffect(()=>{
        const intent=runRoute?.pendingIntent;
        if(!expeditionEnabled||!intent||gameState!=='shop'||isAnimating||expeditionError||recoveryTx.current===intent.txId)return;
        recoveryTx.current=intent.txId;
        actions.nextPhase(intent.to.id);
    },[expeditionEnabled,runRoute,gameState,isAnimating,expeditionError,actions]);

    const handleStartRun = useCallback((options) => {
        let next=options||{};
        if(expeditionEnabled){
            const status=readActiveRunStatus();
            if(status.status==='ready'||status.status==='expedition'&&status.snapshot.gameState!=='gameover'){
                if(status.snapshot.phaseJournal?.receipt)return;
                if(!window.confirm(lang==='it'?'Abbandonare la partita salvata e iniziarne una nuova?':'Abandon the saved run and start a new one?'))return;
                next={...next,discardExisting:true};
            }
        }
        const started=startRun(next);
        if (started!==false&&!hasSeenTutorial) {
            setIsTutorialActive(true);
        }
    }, [startRun, hasSeenTutorial, setIsTutorialActive,expeditionEnabled,lang]);

    const handleOpenRules = useCallback((fromState) => {
        setLastActiveState(fromState);
        setGameState('rules');
    }, [setGameState]);

    const handleBackFromRules = useCallback(() => {
        setGameState(lastActiveState);
    }, [setGameState, lastActiveState]);

    const handleKeyboardDrop = useCallback((column) => {
        if (!isAnimating && !TARGETED_GADGETS.includes(activeGadget)) handleDrop(column);
    }, [isAnimating, activeGadget, handleDrop]);

    const handleEscape = useCallback(() => {
        if (showSettings) {
            setShowSettings(false);
        } else if (isStatsModalOpen) {
            setIsStatsModalOpen(false);
        } else if (isAlmanacOpen) {
            setIsAlmanacOpen(false);
        } else if (activeGadget) {
            setActiveGadget(null);
        } else if (gameState === 'rules') {
            handleBackFromRules();
        }
    }, [showSettings, isStatsModalOpen, setIsStatsModalOpen, isAlmanacOpen, setIsAlmanacOpen, activeGadget, setActiveGadget, gameState, handleBackFromRules]);

    useKeyboardControls({
        enabled: !showSplash && gameState === 'playing' && !boardBlocked && !isTutorialActive,
        selectedCol: keyboardCol,
        setSelectedCol: setKeyboardCol,
        onDrop: handleKeyboardDrop,
        onReserve: exchangeReservedPiece,
        onToggleLaser: activateDisruptor,
        onToggleJoker: armDarkMatter,
        onEscape: handleEscape,
    });

    useEffect(()=>{if(pageHidden)sfx?.stopAtlasCue?.();},[pageHidden,sfx]);
    const expeditionScene=runRoute?.mode==='expedition';
    const sceneTransition=expeditionScene?{duration:0}:pageTransition;
    const effectiveShake = showEffects && screenShake && gameSettings?.screenShakeEnabled !== false;

    const saveStatus=gameState==='menu'||expeditionError?readActiveRunStatus():null;
    const recoveryRequired=Boolean(expeditionError)||(!showSplash&&['invalid','unsupported','unavailable'].includes(saveStatus?.status))||(!showSplash&&!expeditionEnabled&&saveStatus?.status==='expedition');
    if(recoveryRequired)return <main className="qdrop-app" data-recovery-required="true">
        <section className="qdrop-dialog" role="alert" style={{margin:'auto',maxWidth:420,padding:24}}>
            <h1>{lang==='it'?'Recupero salvataggio':'Save recovery'}</h1>
            <p>{lang==='it'?'Partita protetta. Ricarica per tentare il recupero; puoi esportare il salvataggio originale.':'Run protected. Reload to retry recovery; you can export the original save.'}</p>
            <p>{expeditionError||saveStatus?.error||saveStatus?.status}</p>
            <button type="button" className="qdrop-button" onClick={()=>window.location.reload()}>{lang==='it'?'Ricarica':'Reload'}</button>
            <button type="button" className="qdrop-button" onClick={()=>{
                const raw=exportActiveRunRaw();if(raw===null)return;
                const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
                const link=document.createElement('a');link.href=url;link.download='qdrop-active-recovery.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
            }}>{lang==='it'?'Esporta salvataggio':'Export save'}</button>
            {['invalid','unsupported'].includes(saveStatus?.status)&&<button type="button" className="qdrop-button" onClick={()=>{
                if(window.confirm(lang==='it'?'Eliminare definitivamente il salvataggio non leggibile?':'Permanently discard the unreadable save?')&&clearActiveRun({explicitDiscard:true}))window.location.reload();
            }}>{lang==='it'?'Elimina salvataggio':'Discard save'}</button>}
        </section>
    </main>;
    return (
        <MotionConfig reducedMotion={showEffects ? 'user' : 'always'}>
        <div className="qdrop-app" data-scene={gameState} data-page-hidden={pageHidden} data-sector-theme={runRoute?.mode==='expedition'&&['playing','gameover'].includes(gameState)?themeForPhase(runRoute.activeNode.p):undefined} data-anomaly={gameState === 'playing' ? activeAnomaly?.id : undefined} data-vfx={showEffects ? 'on' : 'off'}>
            <div className="qdrop-room" aria-hidden="true" />
            {showEffects && activeAnomaly && (
                <Suspense fallback={null}><AmbientParticles /></Suspense>
            )}

            <AnimatePresence>
                {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
            </AnimatePresence>

            {/* Relic Almanac Modal */}
            <Suspense fallback={null}>
                {isAlmanacOpen && <RelicAlmanac isOpen={isAlmanacOpen} onClose={() => setIsAlmanacOpen(false)} />}
            </Suspense>

            {/* Interactive Tutorial Overlay */}
            <Suspense fallback={null}>
                <TutorialOverlay />
            </Suspense>

            <MasteryNotice blocked={showSplash || boardBlocked || isTutorialActive || isAnimating} />

            {/* Cinematic Page Transitions */}
            <AnimatePresence mode="wait">
                {showSplash && (
                    <SplashScreen key="splash" onFinish={() => setShowSplash(false)} />
                )}

                {!showSplash && gameState === 'menu' && (
                    <motion.div key="menu" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={pageTransition}>
                        <MainMenu onStart={handleStartRun} onShowRules={() => handleOpenRules('menu')} />
                    </motion.div>
                )}

                {!showSplash && gameState === 'rules' && (
                    <motion.div key="rules" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={pageTransition}
                        className="fixed inset-0 z-30 w-full flex flex-col items-center">
                        <Suspense fallback={null}>
                            <GameRules onBack={handleBackFromRules} onStart={handleStartRun} isPlaying={lastActiveState === 'playing'} />
                        </Suspense>
                    </motion.div>
                )}

                {!showSplash && gameState === 'shop' && (
                    <motion.div key="shop" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={sceneTransition} inert={Boolean(expeditionJump||runRoute?.pendingIntent)}
                        className="fixed inset-0 z-30 w-full flex flex-col items-center">
                        <Suspense fallback={null}>
                            <GameShop actions={actions} />
                        </Suspense>
                    </motion.div>
                )}

                {!showSplash && (gameState === 'playing' || gameState === 'gameover') && (
                    <motion.main key="playing" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={sceneTransition}
                        className="qdrop-arena">
                        <div className="qdrop-arena-layout" inert={boardBlocked}>
                            <GameHUD actions={actions} onOpenRules={() => handleOpenRules('playing')} onOpenSettings={() => setShowSettings(true)} showEffects={showEffects} />
                            <div className="qdrop-board-slot">
                                <GameGrid actions={actions} keyboardCol={keyboardCol} shake={effectiveShake} showEffects={showEffects} />
                            </div>
                            <GadgetDock actions={actions} />
                        </div>
                        {gameState === 'gameover' && <GameOver onRestart={startRun} />}
                    </motion.main>
                )}
            </AnimatePresence>
            {expeditionJump&&!pageHidden&&showEffects&&<ExpeditionJump jump={expeditionJump}/>}

        </div>
        </MotionConfig>
    );
};

export default QDropGame;
