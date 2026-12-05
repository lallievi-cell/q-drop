import React from 'react';
import { GameProvider } from './context/GameContext';
import { sfx } from './utils/soundEngine';
import QDropGame from './components/game/QDropGame';

const App = () => {
    return (
        <GameProvider sfx={sfx} expeditionEnabled={import.meta.env.VITE_QDROP_EXPEDITION_TEST === '1'}>
            <QDropGame />
        </GameProvider>
    );
};

export default App;
