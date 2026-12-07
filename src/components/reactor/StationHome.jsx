import {ChevronRight,Settings2,BookOpen,Radio,ArrowUpRight,Crosshair,HelpCircle} from 'lucide-react';
import ReactorPanel from './ReactorPanel';
import station from '../../assets/art/genesis/lume-cinematic.webp';
import researchEmblem from '../../assets/discoveries/research.webp';
import transitArt from '../../assets/art/expedition-rendered/route-transit-192.webp';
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
export default function StationHome({lang,state,length,onPrimary,onResearch,onEcho,onPrepare,onPractice,onJournal,storyNew,hasEcho,canResearch,balance,mastery,guide,settings}){
    const it=lang==='it',L=(a,b)=>it?a:b,c=copy[state.kind];
    return <section className="genesis-home" data-rx-station data-rx-station-action={state.kind}>
        <div className="genesis-station-art">
            <img src={station} width="760" height="480" alt="" fetchPriority="high"/>
            <span className="genesis-station-tag"><Radio size={14}/>{L('STAZIONE LUME','LUME STATION')}</span>
            <div className="genesis-signal" aria-hidden="true"><i/><i/><i/></div>
        </div>
        <div className="genesis-mission">
            <small>REACTOR EXPEDITION</small>
            <h2>{L('L’ultimo segnale','The Last Signal')}</h2>
            <p>{c[it?2:3]}</p>
        </div>
        <button type="button" className="genesis-primary" data-rx-home-primary data-rx-resume={['resume','claim','result'].includes(state.kind)?true:undefined} data-rx-echo-resume={state.kind==='echo'?true:undefined} onClick={onPrimary}>
            <img src={transitArt} alt=""/><span><strong>{c[it?0:1]}</strong>{state.phase&&<small>{L('Fase','Encounter')} {state.phase}/{length}</small>}</span><ArrowUpRight size={23}/>
        </button>
        <div className="genesis-destinations">
            <button type="button" data-rx-research-open disabled={!canResearch} onClick={onResearch}><img src={researchEmblem} alt=""/><span><strong>{L('Osservatorio','Observatory')}</strong><small>{Number.isSafeInteger(balance)?balance+' ◇':L('Ricerca','Research')}</small></span><ChevronRight size={17}/></button>
            {mastery}
            <button type="button" data-rx-station-training onClick={onPractice}><Crosshair size={23}/><span><strong>{L('Allenamento','Training')}</strong><small>{L('Prova le mosse','Practice moves')}</small></span><ChevronRight size={17}/></button>
            <button type="button" className="genesis-station-journal" data-rx-story-open data-story-new={storyNew||undefined} onClick={onJournal}><BookOpen size={23}/><span><strong>{L('Diario dei segnali','Signal journal')}</strong><small>{storyNew?L('Nuovo segnale','New signal'):L('Storia','Story')}</small></span><ChevronRight size={17}/></button>
            <ReactorPanel lang={lang} testId="help" title={L('Come si gioca','How to play')} trigger={<><HelpCircle size={23}/><span><strong>{L('Come si gioca','How to play')}</strong><small>{L('Guida','Guide')}</small></span><ChevronRight size={17}/></>}>{guide}</ReactorPanel>
            <ReactorPanel lang={lang} testId="station-settings" title={L('Impostazioni','Settings')} trigger={<><Settings2 size={23}/><span><strong>{L('Impostazioni','Settings')}</strong><small>{L('Audio e gioco','Audio and game')}</small></span><ChevronRight size={17}/></>}>{settings}</ReactorPanel>
        </div>
        {state.kind==='echo'&&<button type="button" className="genesis-echo" data-rx-station-new onClick={onPrepare}>{L('Nuova spedizione','New expedition')} <ChevronRight size={16}/></button>}
        {hasEcho&&<button type="button" className="genesis-echo" data-rx-station-echo onClick={onEcho}>ECHO · {L('Spedizioni e archivio','Expeditions and archive')} <ChevronRight size={16}/></button>}
    </section>;
}
