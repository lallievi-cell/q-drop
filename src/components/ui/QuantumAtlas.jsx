import { useState,useRef,useEffect,useMemo } from 'react';
import { ArrowLeft,ArrowRight,Coins,Check,Lock,Crosshair,Hourglass } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { buildAtlasView } from '../../engine/atlasView';
import { computePhaseSpec } from '../../engine/routeRules';
import { routePressure } from '../../engine/routePressure';
import SectorSeal from './SectorSeal';
import {describeBoardCondition} from '../../engine/boardCondition';
import AtlasBoardCondition from './AtlasBoardCondition';
import { ANOMALIES_DB } from '../../utils/constants';
import { EntityVisual } from './EntitySvgArtwork';
import AnomalyEffect from './AnomalyEffect';
import transit from '../../assets/art/expedition-rendered/route-transit-192.webp';
import transitLarge from '../../assets/art/expedition-rendered/route-transit-384.webp';
import shelter from '../../assets/art/expedition-rendered/route-shelter-192.webp';
import shelterLarge from '../../assets/art/expedition-rendered/route-shelter-384.webp';
import overload from '../../assets/art/expedition-rendered/route-overload-192.webp';
import overloadLarge from '../../assets/art/expedition-rendered/route-overload-384.webp';
import drift from '../../assets/art/expedition-rendered/route-drift-192.webp';
import driftLarge from '../../assets/art/expedition-rendered/route-drift-384.webp';
import quarry from '../../assets/art/expedition-rendered/route-quarry-192.webp';
import quarryLarge from '../../assets/art/expedition-rendered/route-quarry-384.webp';
import boss from '../../assets/art/expedition-rendered/route-boss-192.webp';
import bossLarge from '../../assets/art/expedition-rendered/route-boss-384.webp';
import '../../styles/atlas.css';

const ART={transit,shelter,overload,drift,quarry,boss};
const LARGE_ART={transit:transitLarge,shelter:shelterLarge,overload:overloadLarge,drift:driftLarge,quarry:quarryLarge,boss:bossLarge};
function nodeName(n,t){
    return n.anomalyId?t('anomaly.'+n.anomalyId+'.short'):t('atlas.route.'+n.type+'.name');
}
function RouteArt({node,className}){
    return node.anomalyId?<EntityVisual id={node.anomalyId} className={className}/>:<img className={className} src={(className==='atlas-inspector-image'?LARGE_ART:ART)[node.type]} alt="" draggable={false}/>;
}
export default function QuantumAtlas({route,gold,relics,actions,onBack,busy}){
    const {t,lang}=useTranslation();
    const {sfx,blocks,boardAngle}=useGame();
    const condition=useMemo(()=>describeBoardCondition(blocks,boardAngle),[blocks,boardAngle]);
    const title=useRef(null),lock=useRef(false);
    const [selectedId,setSelectedId]=useState(null);
    const [error,setError]=useState(false);
    const [committing,setCommitting]=useState(false);
    const view=useMemo(()=>buildAtlasView(route,actions.canEnterQuarry()),[route,actions.canEnterQuarry]);
    const options=view?.nodes.filter(n=>n.status==='available')||[];
    const selected=options.find(n=>n.id===selectedId)||options.find(n=>n.type==='transit')||options[0];
    const spec=selected?computePhaseSpec({p:selected.p,type:selected.type,anomalyId:selected.anomalyId??null}):null;
    const pressure=spec?routePressure(spec):null;
    const anomaly=selected?.anomalyId?ANOMALIES_DB.find(a=>a.id===selected.anomalyId):null;
    const number=new Intl.NumberFormat(lang);
    const formatDelta=n=>n===0?'—':n>0?'+'+number.format(n):number.format(n);
    const percent=new Intl.NumberFormat(lang,{maximumFractionDigits:1,signDisplay:'exceptZero'});
    const percentText=n=>n===0?'—':percent.format(n)+'%';
    const preview=selected?actions.previewRoute?.(selected.id):null;
    const disabled=busy||committing||!selected||preview?.ok===false;
    useEffect(()=>{title.current?.focus({preventScroll:true});},[]);
    async function confirm(){
        if(disabled||lock.current)return;
        lock.current=true;setCommitting(true);setError(false);
        try{
            const result=await actions.nextPhase(selected.id,{expectedRevision:route.revision,expectedFingerprint:preview?.fingerprint??null});
            if(result===false)setError(true);
        }catch{setError(true);}
        finally{lock.current=false;setCommitting(false);}
    }
    if(!view)return null;
    return <main className="qdrop-atlas qdrop-shop" data-atlas="true" data-atlas-test="true" data-sector-theme={view.theme} onKeyDown={e=>{
        if(e.key==='Escape'&&!busy&&!committing){e.stopPropagation();onBack();}
    }}>
        <section className="qdrop-atlas-shell" aria-labelledby="atlas-title">
            <header className="qdrop-shop-header qdrop-atlas-header">
                <div><p className="qdrop-shop-phase">{t('atlas.expedition')} / {t('atlas.sector',{sector:String(view.sector).padStart(2,'0')})}</p>
                    <h1 id="atlas-title" ref={title} tabIndex={-1}>Quantum Atlas</h1></div>
                <div className="qdrop-shop-balance"><span>{t('ui.gold')}</span><strong><Coins size={18}/>{number.format(gold)}</strong></div>
            </header>
            <div className="qdrop-atlas-body">
                <section className="atlas-chart" aria-label={t('atlas.map')}>
                    <div className="atlas-chart-heading"><div><p>{t('atlas.destination')}</p><h2>{t(view.sector>4?'atlas.sector.deep':'atlas.sector.'+view.theme)}</h2></div><SectorSeal theme={view.theme} sector={view.sector}/></div>
                    <div className="atlas-map" data-rows={view.rows.length} role="group" aria-label={t('atlas.map')}>
                        <div className="atlas-coordinate-grid" aria-hidden="true"/>
                        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="atlas-connections" aria-hidden="true">
                            {view.edges.map(e=>{
                                const d='M'+e.x1+' '+e.y1+' C'+e.x1+' '+(e.y1+e.y2)/2+' '+e.x2+' '+(e.y1+e.y2)/2+' '+e.x2+' '+e.y2;
                                return <path key={e.from+'>'+e.to} d={d} data-edge={e.status} data-selected={e.to===selected?.id&&e.status==='available'||undefined} vectorEffect="non-scaling-stroke"/>;
                            })}
                        </svg>
                        {view.rows.map(row=><span key={row[0].p} className="atlas-row-label" style={{top:row[0].y+'%'}}>{String(row[0].p).padStart(2,'0')}</span>)}
                        {view.nodes.map(n=>{
                            const name=nodeName(n,t),pickable=n.status==='available';
                            const state=t('atlas.status.'+n.status);
                            const contents=<><span className="atlas-node-frame"><RouteArt node={n} className="atlas-node-art"/>
                                {n.status==='current'||n.status==='visited'?<Check className="atlas-node-mark" size={13}/>:n.status==='blocked'||n.status==='excluded'?<Lock className="atlas-node-mark" size={12}/>:null}</span><span className="atlas-node-name">{name}</span></>;
                            const pos={left:n.x+'%',top:n.y+'%'};
                            return pickable?<button key={n.id} type="button" className="atlas-node" style={pos} data-route-id={n.id} data-route-type={n.type}
                                data-status={n.status} aria-pressed={selected?.id===n.id} disabled={busy||committing}
                                aria-label={name+' · '+t('ui.phase')+' '+n.p+' · '+state}
                                onClick={()=>{if(selected?.id!==n.id)sfx?.playAtlasSelect?.(n.type);setSelectedId(n.id);setError(false);}}>{contents}</button>
                                :<div key={n.id} className="atlas-node" style={pos} data-status={n.status}
                                    aria-label={name+' · '+t('ui.phase')+' '+n.p+' · '+state+(n.reason==='quarry-space'?' · '+t('route.no_room'):'')}>{contents}</div>;
                        })}
                    </div>
                    <div className="atlas-legend"><span data-legend="visited">{t('atlas.status.visited')}</span><span data-legend="available">{t('atlas.status.available')}</span><span data-legend="future">{t('atlas.status.future')}</span></div>
                </section>
                <section className="atlas-inspector" data-contract-type={selected?.type} aria-live="polite">
                    <AtlasBoardCondition condition={condition} t={t}/>
                    {selected&&spec?<><header className="atlas-inspector-heading"><div className="atlas-inspector-art"><RouteArt node={selected} className="atlas-inspector-image"/></div>
                        <div><p className="atlas-eyebrow">{t('atlas.next_phase',{phase:spec.p})}</p><h2>{nodeName(selected,t)}</h2><p>{anomaly?<AnomalyEffect anomaly={anomaly} phase={spec.p} relics={relics}/>:t('atlas.route.'+selected.type+'.desc')}</p></div></header>
                        <dl className="atlas-metrics">
                            <div><dt><Crosshair size={13}/>{t('ui.target')}</dt><dd>{number.format(spec.target)}</dd><small data-change={pressure.targetPercent<0?'benefit':pressure.targetPercent>0?'cost':'neutral'}>{percentText(pressure.targetPercent)}</small></div>
                            <div><dt><Hourglass size={13}/>{t('ui.moves')}</dt><dd>{number.format(spec.moves)}</dd><small data-change={pressure.movesPercent>0?'benefit':pressure.movesPercent<0?'cost':'neutral'}>{percentText(pressure.movesPercent)}</small></div>
                            <div><dt><Coins size={13}/>{t('atlas.gold_change')}</dt><dd data-delta={spec.routeGold<0?'negative':spec.routeGold>0?'positive':'neutral'}>{spec.routeGold===0?'0':formatDelta(spec.routeGold)}</dd><small>{t('atlas.on_clear')}</small></div>
                        </dl>
                        <div className="atlas-pressure" data-pressure={pressure.pressurePercent>0?'high':pressure.pressurePercent<0?'low':'neutral'} aria-label={t('atlas.pressure_help')} title={t('atlas.pressure_help')}>
                            <div><span>{t('atlas.pressure')}</span><strong>{number.format(pressure.pointsPerMove)} <small>{t('atlas.points_move')}</small></strong></div>
                            <div className="atlas-pressure-change"><span>{t('atlas.vs_standard')}</span><strong>{pressure.pressurePercent===0?'0%':percentText(pressure.pressurePercent)}</strong></div>
                        </div>
                        {spec.extraWalls>0&&<p className="atlas-hint">{t('atlas.extra_walls',{count:spec.extraWalls})}</p>}
                        {preview?.ok===false&&<p role="alert" className="atlas-hint">{t('atlas.unavailable')}</p>}
                    </>:<p>{t('atlas.unavailable')}</p>}
                    {error&&<p className="atlas-hint" role="alert">{t('atlas.unavailable')}</p>}
                </section>
            </div>
            <footer className="qdrop-shop-footer qdrop-atlas-footer"><button type="button" className="qdrop-button" onClick={onBack} disabled={busy||committing}><ArrowLeft size={17}/>{t('atlas.back')}</button>
                <button type="button" className="qdrop-button qdrop-button-primary" data-confirm-route disabled={disabled} onClick={confirm}>{committing?t('atlas.jumping'):t('atlas.confirm')}<ArrowRight size={18}/></button></footer>
        </section>
    </main>;
}
