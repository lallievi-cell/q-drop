import {useEffect,useState,useRef} from 'react';
import {ArrowLeft,Check,LockKeyhole,Gem} from 'lucide-react';
import {researchGroups,getMetaProject,readMetaResearch,metaProjectState,purchaseMetaResearch,RESEARCH_JOURNAL_KEY} from '../../engine/reactor/metaResearch.js';
import {PREPARATIONS} from '../../engine/reactor/preparation.js';
import {RECEIPT_PREFIX} from '../../engine/reactor/progressionReceipts.js';
import {discoveryArt} from '../ui/discoveryArtwork';
import RelicIcon from '../ui/RelicIcon';
import {EntityVisual} from '../ui/EntitySvgArtwork';
import archiveArt from '../../assets/art/panels/archive.webp';
import it from '../../i18n/it.json';
import en from '../../i18n/en.json';
const hues={space:'#b3a5ff',destruction:'#f2a06f',gravity:'#73d8f8',mastery:'#f0d283',anomaly:'#7fd9b6'};
export default function ResearchObservatory({lang,close,names,effect}){
    const tr=lang==='it'?it:en,L=(a,b)=>lang==='it'?a:b;
    const [state,setState]=useState(()=>readMetaResearch(window.localStorage));
    const [groupId,setGroupId]=useState('space'),[selected,setSelected]=useState('discount');
    const [busy,setBusy]=useState(false),[notice,setNotice]=useState(null),[completed,setCompleted]=useState(null);
    const guard=useRef(false),back=useRef(null),group=researchGroups.find(g=>g.id===groupId),p=getMetaProject(selected);
    const status=metaProjectState(state,selected),supported=typeof navigator.locks?.request==='function';
    const availableCount=g=>[...g.nodes,...g.special].filter(x=>state.ok&&state.owned.includes(x.id)).length;
    const selectGroup=g=>{setGroupId(g.id);setSelected(g.nodes.find(x=>metaProjectState(state,x.id)==='available')?.id??g.nodes[0].id);setNotice(null);};
    useEffect(()=>{back.current?.focus();const refresh=ev=>{if(!ev||ev.key===null||ev.key===RESEARCH_JOURNAL_KEY||ev.key==='qdrop_meta_save'||ev.key?.startsWith(RECEIPT_PREFIX))setState(readMetaResearch(window.localStorage));};
        const focus=()=>refresh();window.addEventListener('storage',refresh);window.addEventListener('focus',focus);
        return()=>{window.removeEventListener('storage',refresh);window.removeEventListener('focus',focus);};},[]);
    async function buy(id=selected){
        if(guard.current||!supported||metaProjectState(state,id)!=='available')return;
        guard.current=true;setBusy(true);setNotice(null);
        try{const result=await purchaseMetaResearch(window.localStorage,navigator.locks,id);setState(readMetaResearch(window.localStorage));
            if(result.ok){setCompleted(id);setNotice(PREPARATIONS.some(p=>p.id===id)?L('Protocollo sbloccato: equipaggialo nella preparazione.','Protocol unlocked: equip it during preparation.'):L('Ricerca completata. Disponibile nel catalogo delle prossime spedizioni.','Research complete. Available in future expedition pools.'));}
            else setNotice(L('Ricerca non completata. Verifica il saldo e riprova.','Research incomplete. Check your balance and retry.'));
        }finally{guard.current=false;setBusy(false);}
    }
    function node(x,index){
        const s=metaProjectState(state,x.id),owned=s==='researched'||s==='inherited';
        return <button type="button" className="rx-research-node" data-rx-project={x.id} data-state={s} data-selected={selected===x.id} aria-pressed={selected===x.id}
            key={x.id} onClick={()=>{setSelected(x.id);setNotice(null);}}>
            <span className="rx-research-orbit"><RelicIcon id={x.id} unframed/>{owned?<Check size={12}/>:s==='locked'?<LockKeyhole size={12}/>:null}</span>
            <span className="rx-research-node-label"><small>{String(index+1).padStart(2,'0')} · T{['','I','II','III'][x.tier]}</small><strong>{names(x.id,lang)}</strong></span>
            <span className="rx-research-node-cost">{owned?L('ATTIVA','ACTIVE'):x.cost+' ◇'}</span>
        </button>;
    }
    return <section className="rx-panel rx-observatory" data-rx-observatory style={{'--research-accent':hues[groupId]}}>
        <div className="rx-observatory-hero" style={{backgroundImage:'linear-gradient(90deg, #08131de8, #08131d44), url('+archiveArt+')'}}>
            <button type="button" ref={back} disabled={busy} onClick={close} className="rx-observatory-back" data-rx-research-close><ArrowLeft size={17}/>{L('Preparazione','Preparation')}</button>
            <div className="rx-observatory-title"><img src={discoveryArt('research')} alt=""/><div><small>{L('ARCHIVIO ORBITALE / 01','ORBITAL ARCHIVE / 01')}</small><h2>{L('Osservatorio quantico','Quantum observatory')}</h2><p>{L('La conoscenza sopravvive alla spedizione.','Knowledge outlasts the expedition.')}</p></div></div>
            <div className="rx-observatory-wallet"><Gem size={20}/><div><small>{L('FRAMMENTI V2 DISPONIBILI','AVAILABLE V2 FRAGMENTS')}</small><strong data-rx-research-balance>{state.ok?state.balance:'—'}</strong></div><span>{state.ok?state.owned.length-state.protocols.length:'—'}/{researchGroups.reduce((n,g)=>n+g.nodes.length+g.special.length,0)} {L('ricerche','research')}</span></div>
        </div>
        {state.ok&&state.masteryEarned>0&&<div className="rx-observatory-source" data-rx-mastery-earned><span>{L('Premi Maestria inclusi','Mastery rewards included')}</span><strong>+{state.masteryEarned} ◇</strong></div>}
        <div className="rx-research-groups" role="group" aria-label={L('Costellazioni','Constellations')}>{researchGroups.map(g=><button type="button" key={g.id} data-rx-research-group={g.id} aria-pressed={groupId===g.id} style={{'--branch':hues[g.id]}} onClick={()=>selectGroup(g)}><EntityVisual id={g.id}/><strong>{tr[g.nameKey]??g.id}</strong><small>{availableCount(g)}/{g.nodes.length+g.special.length}</small></button>)}</div>
        <div className="rx-observatory-content">
            <div className="rx-constellation"><header><small>{L('COSTELLAZIONE','CONSTELLATION')} / {String(researchGroups.indexOf(group)+1).padStart(2,'0')}</small><h3>{tr[group.nameKey]}</h3><p>{tr[group.descKey]}</p></header>
                <div className="rx-research-path">{group.nodes.map(node)}</div>
                {group.special.length>0&&<><h4>{L('Ramo specialistico','Specialist branch')}</h4><div className="rx-research-path">{group.special.map(node)}</div></>}
            </div>
            <article className="rx-research-detail" data-rx-research-detail={selected} data-unlock-pulse={completed===selected||undefined}>
                <span className="rx-research-kicker">{L('PROGETTO','PROJECT')} · TIER {['','I','II','III'][p.tier]}</span>
                <div className="rx-research-display"><RelicIcon id={selected} unframed/></div><h3>{names(selected,lang)}</h3>
                <p>{effect(selected,1,lang)}</p>
                <div className="rx-research-spec"><span>{L('Disponibile in spedizione dalla fase','Available in expedition from phase')}</span><strong>{p.phase}</strong></div>
                {p.requires&&<div className="rx-research-spec"><span>{L('Prerequisito','Prerequisite')}</span><strong>{names(p.requires,lang)}</strong></div>}
                {p.phase>12&&<p className="rx-research-note">{L('Ricerca per i settori futuri: oltre il limite P12 del prototipo.','Research for future sectors beyond the P12 prototype limit.')}</p>}
                <p className="rx-research-note">{L('Sblocca una possibilità nel pool, non una reliquia iniziale garantita.','Unlocks a pool possibility, not guaranteed starting equipment.')}</p>
                <button type="button" className="rx-primary rx-research-buy" data-rx-research-buy={selected} disabled={busy||!supported||status!=='available'} onClick={()=>buy()}>{status==='inherited'?L('Già sbloccata in V1','Already unlocked in V1'):status==='researched'?L('Ricerca completata','Research complete'):status==='locked'?L('Prerequisito mancante','Prerequisite missing'):status==='unaffordable'?L('Frammenti insufficienti','Not enough fragments'):L('Completa ricerca','Complete research')+' · '+p.cost+' ◇'}</button>
                {!supported&&<p role="status">{L('Acquisti non disponibili su questo browser.','Purchases unavailable on this browser.')}</p>}
                {!state.ok&&<p role="status">{L('Archivio non leggibile. Nessun addebito.','Archive unavailable. No debit.')}</p>}
                {notice&&<p role="status" className="rx-research-notice">{notice}</p>}
            </article>
        </div>
        <section className="rx-protocols"><header><small>{L('INGEGNERIA / 02','ENGINEERING / 02')}</small><h3>{L('Protocolli di partenza','Starting protocols')}</h3><p>{L('Sblocca una dotazione permanente. Equipaggia un solo protocollo per spedizione.','Unlock permanent preparation. Equip only one protocol per expedition.')}</p></header><div className="rx-protocol-grid">{PREPARATIONS.map(p=>{const s=metaProjectState(state,p.id),owned=s==='researched';return <article key={p.id} className="rx-protocol-card" data-state={s}><RelicIcon id={p.art} unframed/><div><strong>{p[lang]}</strong><b>{p.energy?'+'+p.energy+' E':'+'+p.gold+' G'}</b><small>{p.energy?L('Solo fase 1','Phase 1 only'):L('Oro iniziale','Starting gold')}</small></div><button type="button" className="qdrop-button" data-rx-protocol-buy={p.id} disabled={busy||!supported||s!=='available'} onClick={()=>buy(p.id)}>{owned?L('Sbloccato','Unlocked'):s==='locked'?L('Richiede Batteria I','Requires Battery I'):p.cost+' ◇'}</button></article>;})}</div>{completed&&PREPARATIONS.some(p=>p.id===completed)&&notice&&<p role="status" className="rx-research-notice">{notice}</p>}</section>
        <footer>{L('Ricerca sperimentale V2 · prezzi candidati · il profilo V1 non viene modificato','Experimental V2 research · candidate prices · V1 profile unchanged')}</footer>
    </section>;
}
