import React from 'react';
import { GameProvider } from './context/GameContext';
import { sfx } from './utils/soundEngine';
import QDropGame from './components/game/QDropGame';

const App = () => {
    return (
        <GameProvider sfx={sfx}>
            <QDropGame />
        </GameProvider>
    );
};

export default App;
