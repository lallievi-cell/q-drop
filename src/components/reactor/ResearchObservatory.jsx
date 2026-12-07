import {useEffect,useState,useRef} from 'react';
import {ArrowLeft,Check,LockKeyhole,Gem,X} from 'lucide-react';
import {researchGroups,getMetaProject,readMetaResearch,metaProjectState,purchaseMetaResearch,RESEARCH_JOURNAL_KEY} from '../../engine/reactor/metaResearch.js';
import {PREPARATIONS} from '../../engine/reactor/preparation.js';
import {campaignForId} from '../../engine/reactor/campaignLayout.js';
import {protocolDetail} from '../../engine/reactor/preparationPresentation.js';
import {RECEIPT_PREFIX} from '../../engine/reactor/progressionReceipts.js';
import {discoveryArt} from '../ui/discoveryArtwork';
import RelicIcon from '../ui/RelicIcon';
import GenesisLore from './GenesisLore';
import {EntityVisual} from '../ui/EntitySvgArtwork';
import archiveArt from '../../assets/art/panels/archive.webp';
import it from '../../i18n/it.json';
import en from '../../i18n/en.json';
const groupShort={space:['Spazio','Space'],destruction:['Distruzione','Destruction'],gravity:['Gravità','Gravity'],mastery:['Punti','Score'],anomaly:['Anomalie','Anomalies']};
const hues={space:'#b3a5ff',destruction:'#f2a06f',gravity:'#73d8f8',mastery:'#f0d283',anomaly:'#7fd9b6'};
export default function ResearchObservatory({lang,close,names,effect,campaignId,preparation,earlyAccess=false}){
    const tr=lang==='it'?it:en,L=(a,b)=>lang==='it'?a:b;
    const [state,setState]=useState(()=>readMetaResearch(window.localStorage));
    const [tab,setTab]=useState('research');
    const modal=useRef(null),lastNode=useRef(null);
    const [groupId,setGroupId]=useState('space'),[selected,setSelected]=useState('discount');
    const [busy,setBusy]=useState(false),[notice,setNotice]=useState(null),[completed,setCompleted]=useState(null);
    const guard=useRef(false),back=useRef(null),detail=useRef(null),group=researchGroups.find(g=>g.id===groupId),p=getMetaProject(selected);
    const status=metaProjectState(state,selected),supported=typeof navigator.locks?.request==='function';
    const availableCount=g=>[...g.nodes,...g.special].filter(x=>state.ok&&state.owned.includes(x.id)).length;
    const researchTotal=researchGroups.reduce((n,g)=>n+g.nodes.length+g.special.length,0),researchOwned=state.ok?researchGroups.reduce((n,g)=>n+availableCount(g),0):0;
    const labels={researched:L('Ricercata','Researched'),inherited:L('Ereditata V1','Inherited V1'),available:L('Da sbloccare','Available'),locked:L('Ricerca precedente richiesta','Unlock first missing'),unaffordable:L('Frammenti insufficienti','Not enough fragments'),unavailable:L('Progressi non disponibili','Archive unavailable')};
    const layout=campaignForId(campaignId);
    function inspect(id){setSelected(id);setNotice(null);setCompleted(null);if(earlyAccess){lastNode.current=document.activeElement;modal.current?.showModal();}else if(window.matchMedia('(max-width: 600px)').matches)detail.current?.scrollIntoView({block:'nearest',behavior:'instant'});}
    const selectGroup=g=>{setGroupId(g.id);setSelected(g.nodes.find(x=>metaProjectState(state,x.id)==='available')?.id??g.nodes[0].id);setNotice(null);setCompleted(null);};
    useEffect(()=>{back.current?.focus();const refresh=ev=>{if(!ev||ev.key===null||ev.key===RESEARCH_JOURNAL_KEY||ev.key==='qdrop_meta_save'||ev.key?.startsWith(RECEIPT_PREFIX))setState(readMetaResearch(window.localStorage));};
        const focus=()=>refresh();window.addEventListener('storage',refresh);window.addEventListener('focus',focus);
        return()=>{window.removeEventListener('storage',refresh);window.removeEventListener('focus',focus);};},[]);
    async function buy(id=selected){
        if(guard.current||!supported||metaProjectState(state,id)!=='available')return;
        guard.current=true;setBusy(true);setNotice(null);
        try{const result=await purchaseMetaResearch(window.localStorage,navigator.locks,id);setState(readMetaResearch(window.localStorage));
            if(result.ok){setCompleted(result.replayed?null:id);setNotice(PREPARATIONS.some(p=>p.id===id)?L('Protocollo sbloccato: equipaggialo nella preparazione.','Protocol unlocked: equip it during preparation.'):L('Reliquia sbloccata! Potrai trovarla nelle prossime spedizioni.','Relic unlocked! You can find it in future expeditions.'));}
            else setNotice(L('Ricerca non completata. Verifica il saldo e riprova.','Research incomplete. Check your balance and retry.'));
        }finally{guard.current=false;setBusy(false);}
    }
    function node(x,index){
        const s=metaProjectState(state,x.id),owned=s==='researched'||s==='inherited';
        return <button type="button" className="rx-research-node" data-rx-project={x.id} data-state={s} data-selected={selected===x.id} aria-pressed={selected===x.id}
            key={x.id} onClick={()=>inspect(x.id)}>
            <span className="rx-research-orbit"><RelicIcon id={x.id} unframed/>{owned?<Check size={12}/>:s==='locked'?<LockKeyhole size={12}/>:null}</span>
            <span className="rx-research-node-label"><small>{String(index+1).padStart(2,'0')} · T{['','I','II','III'][x.tier]} · P{x.phase}</small><strong>{names(x.id,lang)}</strong><small className="rx-research-node-status">{earlyAccess&&s==='locked'?L('Serve una ricerca','Research required'):earlyAccess&&s==='unaffordable'?L('Servono frammenti','Fragments needed'):labels[s]}</small></span>
            <span className="rx-research-node-cost">{owned?<Check size={14} aria-hidden="true"/>:x.cost+' ◇'}</span>
        </button>;
    }
    return <section className="rx-panel rx-observatory" data-rx-observatory data-rx-public={earlyAccess||undefined} style={{'--research-accent':hues[groupId]}}>
        <div className="rx-observatory-hero" style={{backgroundImage:'linear-gradient(90deg, #08131de8, #08131d44), url('+archiveArt+')'}}>
            <button type="button" ref={back} disabled={busy} onClick={close} className="rx-observatory-back" data-rx-research-close><ArrowLeft size={17}/>{earlyAccess?L('Stazione Lume','Lume Station'):L('Preparazione','Preparation')}</button>
            <div className="rx-observatory-title"><img src={discoveryArt('research')} alt=""/><div><small>{L('ARCHIVIO ORBITALE / 01','ORBITAL ARCHIVE / 01')}</small><h2>{L('Osservatorio quantico','Quantum observatory')}</h2><p>{L('La conoscenza sopravvive alla spedizione.','Knowledge outlasts the expedition.')}</p></div></div>
            <div className="rx-observatory-wallet"><Gem size={20}/><div><small>{L('FRAMMENTI V2 DISPONIBILI','AVAILABLE V2 FRAGMENTS')}</small><strong data-rx-research-balance>{state.ok?state.balance:'—'}</strong></div><span>{state.ok?researchOwned:'—'}/{researchTotal} {L('ricerche','research')}</span></div>
        </div>
        {earlyAccess&&<div className="rx-observatory-tabs" role="group" aria-label={L("Sezioni osservatorio","Observatory sections")}><button type="button" aria-pressed={tab==="research"} data-rx-observatory-tab="research" onClick={()=>setTab("research")}>{L("Costellazioni","Constellations")}</button><button type="button" aria-pressed={tab==="protocols"} data-rx-observatory-tab="protocols" onClick={()=>setTab("protocols")}>{L("Protocolli","Protocols")}</button></div>}
        {earlyAccess?<details className="rx-observatory-ledger"><summary>{L("Bilancio e progressi","Balance and progress")}</summary><div className="rx-research-overview"><div><small>{L('Guadagnati','Earned')}</small><strong>{state.ok?state.earned:'—'} ◇</strong></div><div><small>{L('Investiti','Invested')}</small><strong>{state.ok?state.spent:'—'} ◇</strong></div><div><small>{L('Protocolli','Protocols')}</small><strong>{state.ok?state.protocols.length:'—'}/{PREPARATIONS.length}</strong></div></div>
        <div className="rx-research-completion" data-rx-research-count={researchOwned}><span>{L('Reliquie sbloccate','Relics unlocked')}</span><b>{researchOwned}/{researchTotal}</b><div role="progressbar" aria-label={L('Ricerche sbloccate','Unlocked research')} aria-valuemin={0} aria-valuemax={researchTotal} aria-valuenow={researchOwned}><i style={{width:100*researchOwned/researchTotal+'%'}}/></div></div>
        {state.ok&&state.masteryEarned>0&&<div className="rx-observatory-source" data-rx-mastery-earned><span>{L('Premi Maestria inclusi','Mastery rewards included')}</span><strong>+{state.masteryEarned} ◇</strong></div>}</details>:<><div className="rx-research-overview"><div><small>{L('Guadagnati','Earned')}</small><strong>{state.ok?state.earned:'—'} ◇</strong></div><div><small>{L('Investiti','Invested')}</small><strong>{state.ok?state.spent:'—'} ◇</strong></div><div><small>{L('Protocolli','Protocols')}</small><strong>{state.ok?state.protocols.length:'—'}/{PREPARATIONS.length}</strong></div></div>
        <div className="rx-research-completion" data-rx-research-count={researchOwned}><span>{L('Reliquie sbloccate','Relics unlocked')}</span><b>{researchOwned}/{researchTotal}</b><div role="progressbar" aria-label={L('Ricerche sbloccate','Unlocked research')} aria-valuemin={0} aria-valuemax={researchTotal} aria-valuenow={researchOwned}><i style={{width:100*researchOwned/researchTotal+'%'}}/></div></div>
        {state.ok&&state.masteryEarned>0&&<div className="rx-observatory-source" data-rx-mastery-earned><span>{L('Premi Maestria inclusi','Mastery rewards included')}</span><strong>+{state.masteryEarned} ◇</strong></div>}</>}
        <div hidden={earlyAccess&&tab!=='research'} className="rx-observatory-research">
        <div className="rx-research-groups" role="group" aria-label={L('Costellazioni','Constellations')}>{researchGroups.map(g=><button type="button" key={g.id} data-rx-research-group={g.id} aria-label={tr[g.nameKey]??g.id} aria-pressed={groupId===g.id} style={{'--branch':hues[g.id]}} onClick={()=>selectGroup(g)}><EntityVisual id={g.id}/><strong>{earlyAccess?groupShort[g.id][lang==='it'?0:1]:tr[g.nameKey]??g.id}</strong><small>{availableCount(g)}/{g.nodes.length+g.special.length}</small><span className="rx-research-group-meter" aria-hidden="true"><i style={{width:100*availableCount(g)/(g.nodes.length+g.special.length)+'%'}}/></span></button>)}</div>
        <div className="rx-observatory-content">
            <div className="rx-constellation"><header><small>{L('COSTELLAZIONE','CONSTELLATION')} / {String(researchGroups.indexOf(group)+1).padStart(2,'0')}</small><h3>{tr[group.nameKey]}</h3><p>{tr[group.descKey]}</p><div className="rx-constellation-progress"><span>{L('Reliquie sbloccate','Relics unlocked')}</span><b>{availableCount(group)}/{group.nodes.length+group.special.length}</b></div></header>
                <div className="rx-research-path">{group.nodes.map(node)}</div>
                {group.special.length>0&&<><h4>{L('Reliquie speciali','Special relics')}</h4><div className="rx-research-path">{group.special.map(node)}</div></>}
            </div>
            {earlyAccess?<dialog ref={modal} className="rx-choice-dialog rx-info-dialog rx-research-modal" aria-label={L("Dettagli progetto","Project details")} onCancel={ev=>{if(busy)ev.preventDefault();}} onClose={()=>lastNode.current?.focus()} onClick={ev=>{if(!busy&&ev.target===modal.current)modal.current.close();}}><div className="rx-choice-sheet"><header><h2>{L("Analisi progetto","Project analysis")}</h2><button type="button" disabled={busy} onClick={()=>modal.current?.close()} aria-label={L("Chiudi","Close")}><X size={22}/></button></header><div className="rx-info-scroll"><article ref={detail} className="rx-research-detail" data-rx-research-detail={selected} data-state={status} data-unlock-pulse={completed===selected||undefined}>
                <div className="rx-research-detail-top"><span className="rx-research-kicker">{L('PROGETTO','PROJECT')} · TIER {['','I','II','III'][p.tier]}</span><span className="rx-research-status" data-rx-research-status={status}>{labels[status]}</span></div>
                <div className="rx-research-display"><RelicIcon id={selected} unframed/></div><h3>{names(selected,lang)}</h3>
                <p className="rx-research-effect"><b>L1</b> {effect(selected,1,lang)}</p>{earlyAccess&&<GenesisLore id={selected} lang={lang}/>}
                <div className="rx-research-spec"><span>{L('Puoi trovarla dalla fase','Can appear from encounter')}</span><strong>{p.phase}</strong></div>
                {p.requires&&<div className="rx-research-spec"><span>{L('Prima sblocca','Unlock first')}</span><strong>{names(p.requires,lang)} {state.ok&&state.owned.includes(p.requires)?'✓':' · '+L('mancante','missing')}</strong></div>}
                {p.phase>layout.length&&<p className="rx-research-note">{L('Oltre la durata dell’itinerario selezionato.','Beyond the selected itinerary length.')}</p>}
                <p className="rx-research-note">{L('Dopo averla sbloccata, potrai trovarla nelle offerte delle prossime spedizioni. Non la ricevi subito.','Once unlocked, this relic may appear in future expeditions. It is not granted at the start.')}</p>
                <dl className="rx-research-purchase"><div><dt>{L('Costo ricerca','Research cost')}</dt><dd>{p.cost} ◇</dd></div><div><dt>{L('Saldo dopo','Balance after')}</dt><dd data-rx-research-after={status==='available'?state.balance-p.cost:undefined}>{status==='available'?(state.balance-p.cost)+' ◇':'—'}</dd></div></dl>
                <button type="button" className="rx-primary rx-research-buy" data-rx-research-buy={selected} disabled={busy||!supported||status!=='available'} onClick={()=>buy()}>{status==='inherited'?L('Già sbloccata in V1','Already unlocked in V1'):status==='researched'?L('Ricerca completata','Research complete'):status==='locked'?L('Ricerca precedente richiesta','Unlock first missing'):status==='unaffordable'?L('Frammenti insufficienti','Not enough fragments'):L('Sblocca reliquia','Unlock relic')+' · '+p.cost+' ◇'}</button>
                {!supported&&<p role="status">{L('Acquisti non disponibili su questo browser.','Purchases unavailable on this browser.')}</p>}
                {!state.ok&&<p role="status">{L('Archivio non leggibile. Nessun addebito.','Archive unavailable. No debit.')}</p>}
                {notice&&<p role="status" className="rx-research-notice">{notice}</p>}
            </article></div></div></dialog>:<article ref={detail} className="rx-research-detail" data-rx-research-detail={selected} data-state={status} data-unlock-pulse={completed===selected||undefined}>
                <div className="rx-research-detail-top"><span className="rx-research-kicker">{L('PROGETTO','PROJECT')} · TIER {['','I','II','III'][p.tier]}</span><span className="rx-research-status" data-rx-research-status={status}>{labels[status]}</span></div>
                <div className="rx-research-display"><RelicIcon id={selected} unframed/></div><h3>{names(selected,lang)}</h3>
                <p className="rx-research-effect"><b>L1</b> {effect(selected,1,lang)}</p>{earlyAccess&&<GenesisLore id={selected} lang={lang}/>}
                <div className="rx-research-spec"><span>{L('Puoi trovarla dalla fase','Can appear from encounter')}</span><strong>{p.phase}</strong></div>
                {p.requires&&<div className="rx-research-spec"><span>{L('Prima sblocca','Unlock first')}</span><strong>{names(p.requires,lang)} {state.ok&&state.owned.includes(p.requires)?'✓':' · '+L('mancante','missing')}</strong></div>}
                {p.phase>layout.length&&<p className="rx-research-note">{L('Oltre la durata dell’itinerario selezionato.','Beyond the selected itinerary length.')}</p>}
                <p className="rx-research-note">{L('Dopo averla sbloccata, potrai trovarla nelle offerte delle prossime spedizioni. Non la ricevi subito.','Once unlocked, this relic may appear in future expeditions. It is not granted at the start.')}</p>
                <dl className="rx-research-purchase"><div><dt>{L('Costo ricerca','Research cost')}</dt><dd>{p.cost} ◇</dd></div><div><dt>{L('Saldo dopo','Balance after')}</dt><dd data-rx-research-after={status==='available'?state.balance-p.cost:undefined}>{status==='available'?(state.balance-p.cost)+' ◇':'—'}</dd></div></dl>
                <button type="button" className="rx-primary rx-research-buy" data-rx-research-buy={selected} disabled={busy||!supported||status!=='available'} onClick={()=>buy()}>{status==='inherited'?L('Già sbloccata in V1','Already unlocked in V1'):status==='researched'?L('Ricerca completata','Research complete'):status==='locked'?L('Ricerca precedente richiesta','Unlock first missing'):status==='unaffordable'?L('Frammenti insufficienti','Not enough fragments'):L('Sblocca reliquia','Unlock relic')+' · '+p.cost+' ◇'}</button>
                {!supported&&<p role="status">{L('Acquisti non disponibili su questo browser.','Purchases unavailable on this browser.')}</p>}
                {!state.ok&&<p role="status">{L('Archivio non leggibile. Nessun addebito.','Archive unavailable. No debit.')}</p>}
                {notice&&<p role="status" className="rx-research-notice">{notice}</p>}
            </article>}

        </div>
        </div>
        <section className="rx-protocols" hidden={earlyAccess&&tab!=="protocols"}><header><small>{L('INGEGNERIA / 02','ENGINEERING / 02')}</small><h3>{L('Protocolli di partenza','Starting protocols')}</h3><p>{L('Energia, capitale o controllo della plancia: scegli un solo protocollo. I livelli non si sommano.','Energy, capital or board control: choose one protocol. Tiers do not stack.')}</p><small className="rx-protocol-itinerary" data-rx-protocol-length={layout.length}>{L('Itinerario selezionato','Selected itinerary')} · {layout.length} {L('fasi','encounters')}</small></header><div className="rx-protocol-grid">{PREPARATIONS.map(p=>{const s=metaProjectState(state,p.id),owned=s==='researched';return <article key={p.id} className="rx-protocol-card" data-rx-protocol-id={p.id} data-state={s} data-equipped={owned&&preparation===p.id}><RelicIcon id={p.art} unframed/><div><strong>{p[lang]}</strong><b>{p.control?'+'+p.control+' '+L('cariche','charges'):p.energy?'+'+p.energy+' E':'+'+p.gold+' G'}</b><small>{protocolDetail(p,campaignId,lang)}</small><small className="rx-protocol-status">{owned&&preparation===p.id?L('Equipaggiato','Equipped'):labels[s]}</small></div><button type="button" className="qdrop-button" data-rx-protocol-buy={p.id} disabled={busy||!supported||s!=='available'} onClick={()=>buy(p.id)}>{owned?L('Sbloccato','Unlocked'):s==='locked'?L('Richiede ','Requires ')+PREPARATIONS.find(x=>x.id===p.requires)?.[lang]:p.cost+' ◇'}</button></article>;})}</div>{completed&&PREPARATIONS.some(p=>p.id===completed)&&notice&&<p role="status" className="rx-research-notice">{notice}</p>}</section>
        <footer>{L('Progressi V2 separati da quelli del gioco classico.','V2 progress is separate from Classic.')}</footer>
    </section>;
}
