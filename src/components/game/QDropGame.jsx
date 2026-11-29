import React, { useEffect } from 'react';
import { useGame } from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import MainMenu from '../ui/MainMenu';
import GameRules from '../ui/GameRules';
import GameShop from '../ui/GameShop';
import SplashScreen from '../ui/SplashScreen';
import GameHUD from './GameHUD';
import GameGrid from './GameGrid';
import GadgetDock from './GadgetDock';
import GameOver from './GameOver';
import RelicAlmanac from '../ui/RelicAlmanac';
import { AmbientParticles } from '../effects/ParticleEffects';
import SingularityOverlay from '../effects/SingularityOverlay';
import TutorialOverlay from './TutorialOverlay';
import { motion, AnimatePresence } from 'framer-motion';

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
        sfx,
        screenShake,
        activeAnomaly,
        isAlmanacOpen,
        setIsAlmanacOpen,
        hasSeenTutorial,
        setIsTutorialActive
    } = useGame();

    const { startRun } = useGameEngine();

    const [showSplash, setShowSplash] = React.useState(true);
    const [lastActiveState, setLastActiveState] = React.useState(gameState);

    useEffect(() => {
        if (gameState !== 'rules') {
            setLastActiveState(gameState);
        }
        
        // Auto-trigger tutorial if new player starts playing
        if (gameState === 'playing' && !hasSeenTutorial) {
            setIsTutorialActive(true);
        }
    }, [gameState, hasSeenTutorial, setIsTutorialActive]);

    const handleBackFromRules = () => {
        setGameState(lastActiveState);
    };

    return (
        <div className={`min-h-screen bg-slate-950 flex flex-col items-center justify-start pt-6 p-4 md:p-8 overflow-hidden touch-none select-none relative ${screenShake ? 'shake-animation' : ''}`}>

            {/* AAA Background Layers */}
            <div className={`nebula-bg transition-opacity duration-1000 ${activeAnomaly ? 'opacity-30' : 'opacity-100'}`} />

            {/* Anomaly Boss Room Overlay */}
            <div className={`anomaly-overlay ${activeAnomaly ? `active anomaly-${activeAnomaly.id}-room` : ''}`} />
            <AmbientParticles />
            <div className="vignette" />
            <SingularityOverlay />

            {/* Relic Almanac Modal */}
            <RelicAlmanac isOpen={isAlmanacOpen} onClose={() => setIsAlmanacOpen(false)} />

            {/* Interactive Tutorial Overlay */}
            <TutorialOverlay />

            {/* Cinematic Page Transitions */}
            <AnimatePresence mode="wait">
                {showSplash && (
                    <SplashScreen key="splash" onFinish={() => setShowSplash(false)} />
                )}

                {!showSplash && gameState === 'menu' && (
                    <motion.div key="menu" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={pageTransition}
                        className="w-full flex flex-col items-center justify-center min-h-screen">
                        <MainMenu onStart={startRun} onShowRules={() => setGameState('rules')} />
                    </motion.div>
                )}

                {!showSplash && gameState === 'rules' && (
                    <motion.div key="rules" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={pageTransition}
                        className="fixed inset-0 z-30 w-full flex flex-col items-center">
                        <GameRules onBack={handleBackFromRules} onStart={startRun} isPlaying={lastActiveState === 'playing'} />
                    </motion.div>
                )}

                {!showSplash && gameState === 'shop' && (
                    <motion.div key="shop" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={pageTransition}
                        className="fixed inset-0 z-30 w-full flex flex-col items-center">
                        <GameShop />
                    </motion.div>
                )}

                {!showSplash && (gameState === 'playing' || gameState === 'gameover') && (
                    <motion.div key="playing" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={pageTransition}
                        className="w-full flex flex-col items-center justify-center">
                        <GameHUD />
                        <GameGrid />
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
    );
};

export default QDropGame;
