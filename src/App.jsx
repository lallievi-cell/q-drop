import React, {Suspense,lazy} from 'react';
import { GameProvider } from './context/GameContext';
import { sfx } from './utils/soundEngine';
import QDropGame from './components/game/QDropGame';

const earlyAccess=import.meta.env.VITE_QDROP_REACTOR_EARLY_ACCESS==='1';
const ReactorPreview=earlyAccess||import.meta.env.VITE_QDROP_REACTOR_TEST==='1'?lazy(()=>import('./components/reactor/ReactorPreview')):null;

const App = () => {
    const route=new URLSearchParams(window.location.search).get('reactor');
    if(ReactorPreview&&(route==='preview'||earlyAccess&&route!=='classic')){
        return <Suspense fallback={<div role="status">Reactor Expedition…</div>}><ReactorPreview earlyAccess={earlyAccess&&route!=='preview'}/></Suspense>;
    }
    return (
        <GameProvider sfx={sfx} expeditionEnabled={import.meta.env.VITE_QDROP_EXPEDITION_TEST === '1'}>
            <QDropGame />
        </GameProvider>
    );
};

export default App;
