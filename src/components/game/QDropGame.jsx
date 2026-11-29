import React, { Suspense, lazy, useState, useCallback, useEffect } from 'react';
import { useGame } from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import { useKeyboardControls } from '../../hooks/useKeyboardControls';
import MainMenu from '../ui/MainMenu';
import SplashScreen from '../ui/SplashScreen';
import GameHUD from './GameHUD';
import GameGrid from './GameGrid';
import GadgetDock from './GadgetDock';
import GameOver from './GameOver';
import DiscoveryToast from './DiscoveryToast';
import { AmbientParticles } from '../effects/ParticleEffects';
import SingularityOverlay from '../effects/SingularityOverlay';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';

const GameRules = lazy(() => import('../ui/GameRules'));
const GameShop = lazy(() => import('../ui/GameShop'));
const RelicAlmanac = lazy(() => import('../ui/RelicAlmanac'));
const TutorialOverlay = lazy(() => import('./TutorialOverlay'));

const pageVariants = {
    initial: { opacity: 0, scale: 0.97 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.97 }
};

const pageTransition = {
    duration: 0.35,
    ease: [0.25, 0.1, 0.25, 1]
};

const QDropGame = () => {
    const {
        gameState,
        setGameState,
        screenShake,
        activeAnomaly,
        isAlmanacOpen,
        setIsAlmanacOpen,
        isStatsModalOpen,
        isChoosingRotation,
        activeGadget,
        setActiveGadget,
        hasSeenTutorial,
        setIsTutorialActive,
        isTutorialActive,
        gameSettings,
        sfx,
    } = useGame();

    const { startRun, handleDrop, exchangeReservedPiece, activateDisruptor, armDarkMatter } = useGameEngine();

    const [showSplash, setShowSplash] = useState(true);
    const [lastActiveState, setLastActiveState] = useState('menu');
    const [keyboardCol, setKeyboardCol] = useState(null);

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

    const handleStartRun = useCallback((options) => {
        startRun(options);
        if (!hasSeenTutorial) {
            setIsTutorialActive(true);
        }
    }, [startRun, hasSeenTutorial, setIsTutorialActive]);

    const handleOpenRules = useCallback((fromState) => {
        setLastActiveState(fromState);
        setGameState('rules');
    }, [setGameState]);

    const handleBackFromRules = useCallback(() => {
        setGameState(lastActiveState);
    }, [setGameState, lastActiveState]);

    const handleEscape = useCallback(() => {
        if (isAlmanacOpen) {
            setIsAlmanacOpen(false);
        } else if (activeGadget) {
            setActiveGadget(null);
        } else if (gameState === 'rules') {
            handleBackFromRules();
        }
    }, [isAlmanacOpen, setIsAlmanacOpen, activeGadget, setActiveGadget, gameState, handleBackFromRules]);

    useKeyboardControls({
        enabled: !showSplash && gameState === 'playing' && !isAlmanacOpen && !isStatsModalOpen && !isChoosingRotation && !isTutorialActive,
        selectedCol: keyboardCol,
        setSelectedCol: setKeyboardCol,
        onDrop: handleDrop,
        onReserve: exchangeReservedPiece,
        onToggleLaser: activateDisruptor,
        onToggleJoker: armDarkMatter,
        onEscape: handleEscape,
    });

    const effectiveShake = screenShake && gameSettings?.screenShakeEnabled !== false;

    return (
        <MotionConfig reducedMotion={gameSettings?.vfxEnabled === false ? 'always' : 'user'}>
        <div className={`min-h-screen bg-slate-950 flex flex-col items-center justify-start pt-6 p-4 md:p-8 overflow-hidden touch-none select-none relative ${effectiveShake ? 'shake-animation' : ''}`}>

            {/* AAA Background Layers */}
            <div className={`nebula-bg transition-opacity duration-1000 ${activeAnomaly ? 'opacity-30' : 'opacity-100'}`} />

            {/* Anomaly Boss Room Overlay */}
            <div className={`anomaly-overlay ${activeAnomaly ? `active anomaly-${activeAnomaly.id}-room` : ''}`} />
            {gameSettings?.vfxEnabled !== false && <AmbientParticles />}
            <div className="vignette" />
            <SingularityOverlay />

            {/* Relic Almanac Modal */}
            <Suspense fallback={null}>
                {isAlmanacOpen && <RelicAlmanac isOpen={isAlmanacOpen} onClose={() => setIsAlmanacOpen(false)} />}
            </Suspense>

            {/* Interactive Tutorial Overlay */}
            <Suspense fallback={null}>
                <TutorialOverlay />
            </Suspense>

            {/* Cinematic Page Transitions */}
            <AnimatePresence mode="wait">
                {showSplash && (
                    <SplashScreen key="splash" onFinish={() => setShowSplash(false)} />
                )}

                {!showSplash && gameState === 'menu' && (
                    <motion.div key="menu" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={pageTransition}
                        className="w-full flex flex-col items-center justify-center min-h-screen">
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
                    <motion.div key="shop" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={pageTransition}
                        className="fixed inset-0 z-30 w-full flex flex-col items-center">
                        <Suspense fallback={null}>
                            <GameShop />
                        </Suspense>
                    </motion.div>
                )}

                {!showSplash && (gameState === 'playing' || gameState === 'gameover') && (
                    <motion.div key="playing" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={pageTransition}
                        className="w-full flex flex-col items-center justify-center">
                        <DiscoveryToast isTutorialActive={isTutorialActive} />
                        <GameHUD onOpenRules={() => handleOpenRules('playing')} />
                        <GameGrid keyboardCol={keyboardCol} />
                        <GadgetDock />
                        {gameState === 'gameover' && <GameOver />}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Global CSS for animations like shake */}
            <style dangerouslySetInnerHTML={{
                __html: `
        .shake-animation {
          animation: shake 0.3s cubic-bezier(.36,.07,.19,.97) both;
        }
        @keyframes shake {
          10%, 90% { transform: translate3d(-1px, 0, 0); }
          20%, 80% { transform: translate3d(2px, 0, 0); }
          30%, 50%, 70% { transform: translate3d(-4px, 0, 0); }
          40%, 60% { transform: translate3d(4px, 0, 0); }
        }
      `}} />
        </div>
        </MotionConfig>
    );
};

export default QDropGame;
