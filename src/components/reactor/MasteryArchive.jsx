import {useState} from 'react';
import {ChevronRight,LockKeyhole,Check} from 'lucide-react';
import {EntityVisual} from '../ui/EntitySvgArtwork';
import MasteryBadge from '../ui/MasteryBadge';
import {CORE_CLEAR_REQUIREMENTS} from '../../engine/reactor/masteryProgress.js';
import {MASTERY_REWARDS} from '../../engine/mastery';
import ReactorPanel from './ReactorPanel';

// All records come from the already validated, read-only profile projection.
// Inspecting another core never equips it or grants rights or currency.
const rankText=['—','I','II','III'];
const metrics={
    fusions:['Fusioni','Merges'],
    precisionFusions:['Fusioni tra il cubo della riserva e uno in plancia','Merges of a reserve cube with one on the board'],
    beaconCaptures:['Centri del Faro','Beacon hits'],
    wallsDestroyed:['Muri distrutti','Walls destroyed'],
    productiveRotations:['Rotazioni con fusioni','Turns with merges'],
    validPurchases:['Acquisti diversi per reliquia e livello','Distinct relic/level purchases'],
};
export default function MasteryArchive({lang,words,profile,progress,selectedConfig,layout,station=false}){
    const it=lang==='it',L=(a,b)=>it?a:b;
    const [inspected,setInspected]=useState(null),[tab,setTab]=useState('mastery');
    const archive=profile.masteryV2,cores=Object.keys(archive?.records??{}),core=cores.includes(inspected)?inspected:selectedConfig?.coreId??cores[0];
    const record=archive?.records[core];
    const configs=profile.configurations.filter(c=>c.coreId===core);
    const currentRank=configs[0]?.rank??0;
    const coreName=id=>words['core.'+id+'.name']??id;
    const configName=c=>words['config.'+c.name+'.name']??c.name;
    const metricName=metrics[record?.metric]?.[it?0:1]??'';
    const stats=progress.ok?progress.records:{};
    const totals=profile.configurations.reduce((acc,c)=>{
        const r=stats[c.id];if(r){acc.runs+=r.runs;acc.victories+=r.victories??0;acc.best=Math.max(acc.best,r.bestScore);}
        return acc;
    },{runs:0,victories:0,best:0});
    const number=n=>n.toLocaleString(it?'it-IT':'en-US');
    const firstBoss=layout.bossPhases[0];
    const unlockedCount=profile.unlockedCores.length;
    return <ReactorPanel title={L('Maestria e archivio','Mastery and archive')} lang={lang} testId="mastery-archive" trigger={<><MasteryBadge level={selectedConfig?.rank??0}/>{station?<span className="genesis-mastery-label"><strong>{L('Maestria','Mastery')}</strong><small>{L('Archivio','Archive')} · {unlockedCount}/6</small></span>:<><strong>{L('Maestria e archivio','Mastery and archive')}</strong><b>{unlockedCount}/6</b></>}<ChevronRight size={16}/></>}>
        <div className="rx-mastery-public">
            <div className="rx-observatory-tabs rx-mastery-tabs" role="group" aria-label={L('Sezioni progressi','Progress sections')}>
                <button type="button" data-rx-mastery-tab="mastery" aria-pressed={tab==='mastery'} onClick={()=>setTab('mastery')}>{L('Maestria','Mastery')}</button>
                <button type="button" data-rx-mastery-tab="archive" aria-pressed={tab==='archive'} onClick={()=>setTab('archive')}>{L('Archivio','Archive')}</button>
            </div>
            {!archive||!progress.ok?<p role="status">{L('Progressi non disponibili. Conserva il salvataggio.','Progress unavailable. Keep your save.')}</p>:<>
                <div className="rx-mastery-core-picker" role="group" aria-label={L('Esamina un nucleo','Inspect a core')}>{cores.map(id=>{
                    const rank=profile.configurations.find(c=>c.coreId===id)?.rank??0,owned=profile.unlockedCores.includes(id);
                    return <button type="button" key={id} data-rx-mastery-core={id} aria-pressed={core===id} onClick={()=>setInspected(id)}><EntityVisual id={id}/><strong>{coreName(id)}</strong><small>{owned?L('Rango ','Rank ')+rankText[rank]:L('Bloccato','Locked')}</small>{!owned&&<LockKeyhole size={13}/>}</button>;
                })}</div>
                {tab==='mastery'&&record?<section className="rx-mastery-deck" data-rx-mastery data-rx-mastery-inspected={core}>
                    <header><small>{L('NUCLEO SELEZIONATO PER L’ANALISI','CORE UNDER INSPECTION')}</small><strong>{coreName(core)} · {L('Rango V2','V2 rank')} {rankText[record.rank]}</strong>{currentRank>record.rank&&<p>{L('Le specializzazioni già ottenute nella V1 restano disponibili.','Specializations earned in V1 remain available.')}</p>}</header>
                    {!profile.unlockedCores.includes(core)&&<p className="rx-mastery-lock">{L('Supera il primo boss con ','Clear the first boss with ')}{CORE_CLEAR_REQUIREMENTS[core]} {L('nuclei diversi per sbloccarlo.','different cores to unlock this one.')} · {archive.clearedCoreCount}/{CORE_CLEAR_REQUIREMENTS[core]}</p>}
                    <p className="rx-mastery-intro">{L('Gioca e riscuoti i risultati per far crescere questo nucleo. I progressi si sommano tra le spedizioni.','Play and claim results to develop this core. Progress adds up across expeditions.')}</p>
                    <div className="rx-mastery-milestones">
                        {[1,2,3].map(tier=><article key={tier} data-earned={record.rank>=tier}>
                            <MasteryBadge level={tier}/><div><strong>{L('Maestria','Mastery')} {rankText[tier]}</strong>
                                <p>{tier===1?L('Sconfiggi il primo boss (fase '+firstBoss+').','Defeat the first boss (encounter '+firstBoss+').'):tier===2?L('Raggiungi '+record.target+' '+metricName.toLowerCase()+' nel totale delle tue spedizioni.','Reach '+record.target+' '+metricName.toLowerCase()+' across your expeditions.'):L('Completa anche la prova del Maestro.','Complete the Master’s trial as well.')}</p>
                                <small>{tier===1?L('Rango I','Rank I'):tier===2?L('Sblocca la seconda specializzazione','Unlocks the second specialization'):L('Sblocca la terza specializzazione','Unlocks the third specialization')}</small></div>
                            <b>{record.rewardRank>=tier?<Check size={18}/>: '+'+MASTERY_REWARDS[tier-1]+' ◇'}</b>
                        </article>)}
                    </div>
                    <div className="rx-mastery-track"><span>{metricName}</span><b>{number(record.lifetime)}/{record.target}</b><i role="progressbar" aria-label={metricName} aria-valuemin={0} aria-valuemax={record.target} aria-valuenow={Math.min(record.lifetime,record.target)} style={{'--mastery-progress':Math.min(100,record.lifetime/record.target*100)+'%'}}/></div>
                    <div className="rx-mastery-proof" data-rx-proof-earned={record.proofEarned}><MasteryBadge level={3}/><div><strong>{L('Prova del Maestro','Master’s trial')}</strong><p>{L('Entro la vittoria sul secondo boss (fase '+layout.masteryCheckpoint+'), in una sola spedizione:','By the second boss victory (encounter '+layout.masteryCheckpoint+'), in a single expedition:')} {core==='core_greedy'?L('acquista 4 reliquie diverse e completa almeno 5 acquisti distinti.','buy 4 different relics and complete at least 5 distinct purchases.'):record.proofTarget+' '+metricName.toLowerCase()+'.'} {core==='core_standard'?L('Fondi con almeno 3 direzioni della gravità.','Merge in at least 3 gravity directions.'):''}</p><b>{record.proofEarned?L('Prova superata','Trial complete'):L('Da conquistare','Not yet completed')}</b></div></div>
                    <div className="rx-mastery-configuration-list">{configs.map(c=><article key={c.id}><EntityVisual id={c.artKey}/><span><strong>{configName(c)}</strong><small>{c.available?L('Disponibile','Available'):c.lockedCore?L('Sblocca prima il nucleo','Unlock the core first'):L('Richiede Maestria ','Requires Mastery ')+rankText[c.requiredMastery]}</small></span>{c.available?<Check size={18}/>:<LockKeyhole size={16}/>}</article>)}</div>
                    <p className="rx-mastery-footnote">{L('Le azioni oltre il portale non aumentano la maestria di combattimento. Riscuoti il risultato a fine spedizione per registrare i progressi.','Actions after the portal opens do not add combat mastery. Claim the result after the expedition to record progress.')}</p>
                </section>:<section className="rx-mastery-deck" data-rx-mastery-records>
                    <header><small>{L('TUTTE LE SPEDIZIONI REGISTRATE','ALL RECORDED EXPEDITIONS')}</small><strong>{L('I tuoi risultati','Your results')}</strong></header>
                    <div className="rx-archive-overview">{[[L('Partite','Runs'),totals.runs],[L('Vittorie','Wins'),totals.victories],[L('Record','Best score'),totals.best]].map(([label,n])=><div key={label}><small>{label}</small><b>{number(n)}</b></div>)}</div>
                    <h3>{coreName(core)}</h3>
                    {configs.map(c=>{const r=stats[c.id];return <article className="rx-archive-config" key={c.id} data-rx-archive-config={c.id}><EntityVisual id={c.artKey}/><div><strong>{configName(c)}</strong>{r?<><small>{r.runs} {L('partite','runs')} · {r.victories??0} {L('vittorie','wins')}</small><small>{L('Fase più alta superata','Highest encounter cleared')}: {r.bestPhase} · {L('Record','Best')}: {number(r.bestScore)}</small></>:<small>{L('Nessuna spedizione registrata','No recorded expeditions')}</small>}</div></article>})}
                    <p className="rx-mastery-footnote">{L('I risultati includono tutte le campagne V2 registrate. Le sfide ECHO hanno un archivio separato.','Results include all recorded V2 campaigns. Echo challenges have a separate archive.')}</p>
                </section>}
            </>}
        </div>
    </ReactorPanel>;
}
