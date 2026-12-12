import {ChevronRight,Settings2,BookOpen,Radio,ArrowUpRight,Crosshair,HelpCircle} from 'lucide-react';
import ReactorPanel from './ReactorPanel';
import station from '../../assets/art/genesis/lume-cinematic.webp';
import researchEmblem from '../../assets/discoveries/research.webp';
import '../../styles/genesis.css';

const copy={
    first:['Inizia il viaggio','Begin the journey','Un segnale attraversa la Frattura.','A signal crosses the Fracture.'],
    new:['Nuova spedizione','New expedition','Il segnale è ancora là fuori.','The signal is still out there.'],
    resume:['Continua spedizione','Continue expedition','Il tuo reattore ti attende.','Your reactor awaits.'],
    claim:['Ritira ricompense','Claim rewards','Il risultato della spedizione ti attende.','Your expedition result awaits.'],
    result:['Risultato spedizione','Expedition result','Rivedi il risultato prima di ripartire.','Review your result before setting out again.'],
    recover:['Recupera salvataggio','Recover save','Il salvataggio richiede attenzione.','Your save needs attention.'],
    echo:['Continua ECHO','Continue ECHO','Oltre il varco, la spedizione continua.','Beyond the breach, the expedition continues.']
};
export default function StationHome({lang,state,length,onPrimary,onResearch,onEcho,onPrepare,onPractice,onJournal,storyNew,stationSpeaker,introUnread,hasEcho,canResearch,balance,mastery,guide,settings}){
    const it=lang==='it',L=(a,b)=>it?a:b,c=copy[state.kind];
    return <section className="genesis-home" data-rx-station data-rx-station-action={state.kind}>
        <header className="genesis-station-art">
            <img src={station} width="760" height="480" alt="" fetchPriority="high"/>
            <span className="genesis-station-tag"><Radio size={15}/>{L('Stazione Lume','Lume Station')}</span>
            <div className="genesis-mission">
                <h2>{L('L’ultimo segnale','The Last Signal')}</h2>
                <p>{c[it?2:3]}</p>
            </div>
        </header>
        <div className="genesis-station-actions">
            <button type="button" className="genesis-primary" data-rx-home-primary
                data-rx-resume={['resume','claim','result'].includes(state.kind)?true:undefined}
                data-rx-echo-resume={state.kind==='echo'?true:undefined} onClick={onPrimary}>
                <span><strong>{c[it?0:1]}</strong>{state.phase&&<small>{L('Fase','Encounter')} {state.phase}/{length}</small>}</span>
                <ArrowUpRight size={24}/>
            </button>
            <nav className="genesis-destinations" aria-label={L('Destinazioni della stazione','Station destinations')}>
                <button type="button" data-rx-research-open disabled={!canResearch} onClick={onResearch}>
                    <img src={researchEmblem} alt=""/><span><strong>{L('Osservatorio','Observatory')}</strong>
                    <small>{Number.isSafeInteger(balance)?balance+' ◇':L('Ricerca','Research')}</small></span><ChevronRight size={16}/>
                </button>
                {mastery}
                <button type="button" data-rx-station-training onClick={onPractice}>
                    <Crosshair/><span><strong>{L('Allenamento','Training')}</strong><small>{L('Prova le mosse','Practice moves')}</small></span><ChevronRight size={16}/>
                </button>
                <button type="button" data-rx-story-open data-story-new={storyNew||undefined} onClick={onJournal}>
                    <BookOpen/><span><strong>{L('Storia','Story')}</strong><small>{stationSpeaker?L('Parla con ','Talk to ')+stationSpeaker:storyNew?L('Nuovo segnale','New signal'):introUnread?L('Prologo','Prologue'):L('Diario dei segnali','Signal journal')}</small></span><ChevronRight size={16}/>
                </button>
                <ReactorPanel lang={lang} testId="help" title={L('Come si gioca','How to play')}
                    trigger={<><HelpCircle/><span><strong>{L('Come si gioca','How to play')}</strong><small>{L('Manuale di volo','Flight manual')}</small></span><ChevronRight size={16}/></>}>
                    {guide}
                </ReactorPanel>
                <ReactorPanel lang={lang} testId="station-settings" title={L('Impostazioni','Settings')}
                    trigger={<><Settings2/><span><strong>{L('Impostazioni','Settings')}</strong><small>{L('Audio e gioco','Audio and game')}</small></span><ChevronRight size={16}/></>}>
                    {settings}
                </ReactorPanel>
            </nav>
            {state.kind==='echo'&&<button type="button" className="genesis-echo" data-rx-station-new onClick={onPrepare}>{L('Nuova spedizione','New expedition')} <ChevronRight size={16}/></button>}
            {hasEcho&&<button type="button" className="genesis-echo" data-rx-station-echo onClick={onEcho}>ECHO · {L('Spedizioni e archivio','Expeditions and archive')} <ChevronRight size={16}/></button>}
        </div>
    </section>;
}
