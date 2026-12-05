import React, {Suspense,lazy} from 'react';
import { GameProvider } from './context/GameContext';
import { sfx } from './utils/soundEngine';
import QDropGame from './components/game/QDropGame';

const ReactorPreview=import.meta.env.VITE_QDROP_REACTOR_TEST==='1'?lazy(()=>import('./components/reactor/ReactorPreview')):null;

const App = () => {
    if(ReactorPreview&&new URLSearchParams(window.location.search).get('reactor')==='preview'){
        return <Suspense fallback={<div role="status">Reactor Expedition…</div>}><ReactorPreview/></Suspense>;
    }
    return (
        <GameProvider sfx={sfx} expeditionEnabled={import.meta.env.VITE_QDROP_EXPEDITION_TEST === '1'}>
            <QDropGame />
        </GameProvider>
    );
};

export default App;
