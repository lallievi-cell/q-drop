import {ChartNoAxesColumnIncreasing} from 'lucide-react';
import ReactorPanel from './ReactorPanel';
import {names} from './relicCopy.js';

export function FlightFactorStrip({factors,lang}) {
    const it=lang==='it',number=new Intl.NumberFormat(it?'it-IT':'en-US',{maximumFractionDigits:2});
    const rows=[[it?'Base':'Base',factors.base],[it?'Serie':'Streak',factors.streak],
        [it?'Singolarità':'Singularity',factors.run],[names('last_breath',lang),factors.breath],
        [names('overdrive',lang),factors.drive],[it?'Camera':'Chamber',factors.chamber]].filter(([,n])=>n!==1);
    return rows.length>0&&<div className="rx-live-factors" aria-label={it?'Moltiplicatori attivi':'Active multipliers'}>
        {rows.map(([label,n])=><span key={label}>{label} <b>×{number.format(n)}</b></span>)}
    </div>;
}

export default function FlightStats({snapshot, project, feedback, lang, factors:m}) {
    const it = lang === 'it';
    const number = new Intl.NumberFormat(it ? 'it-IT' : 'en-US', {maximumFractionDigits:2});
    const factor = value => '×' + number.format(value);
    const baseSources = [['multiplier', m.catalyst], ['extreme_pressure', m.pressure],
        ['capitalist', m.capital], ['sbriciolatore', m.walls]].filter(([, value]) => value > 0);
    const factors = [
        [it ? 'Base di fusione' : 'Fusion base', m.base],
        [it ? 'Serie' : 'Streak', m.streak],
        [it ? 'Singolarità' : 'Singularities', m.run],
        [names('last_breath', lang), m.breath], [names('overdrive', lang), m.drive],
        [it ? 'Camera fotonica' : 'Photonic chamber', m.chamber],
    ];
    const {board, encounter, mastery} = snapshot;
    const stats = [
        [it ? 'Punti spedizione' : 'Expedition score', project.totalScore],
        [it ? 'Fusioni totali' : 'Total fusions', mastery?.fusions],
        [it ? 'Muri distrutti' : 'Walls destroyed', mastery?.wallsDestroyed],
        [it ? 'Lanci nella fase' : 'Launches this encounter', board.launchCount],
        [it ? 'Serie attuale' : 'Current streak', board.streak],
        [it ? 'Energia recuperata nella fase' : 'Energy recovered this encounter', encounter.energy.used],
        [it ? 'Cubo massimo' : 'Highest cube', board.maxBlock],
    ];
    const title = it ? 'Moltiplicatori e statistiche' : 'Multipliers and statistics';
    return <ReactorPanel lang={lang} testId="flight-stats" title={title}
        triggerLabel={title + ' · ' + factor(m.total)}
        trigger={<><ChartNoAxesColumnIncreasing size={16}/><span><small>{it?'Fusione':'Fusion'}</small><strong data-rx-fusion-factor={m.total}>{factor(m.total)}</strong></span></>}>
        <section className="rx-flight-stats">
            <h3>{it?'Moltiplicatore attuale':'Current multiplier'} <b>{factor(m.total)}</b></h3>
            <p>{it?'Calcolato sulla plancia attuale. Durante il lancio, ogni ondata ricalcola la serie e i bonus. Caselle e combinazioni speciali si applicano alla singola fusione.':'Based on the current board. Each wave updates streak and bonuses during the launch. Tile and special combination bonuses apply to individual merges.'}</p>
            <dl>{factors.filter(([, value], i) => i < 3 || value !== 1).map(([label, value], i)=><div key={label}>
                <dt>{label}{i===0 && baseSources.map(([id,n])=><small key={id}>{names(id,lang)} +{number.format(n)}</small>)}</dt><dd>{factor(value)}</dd>
            </div>)}</dl>
            <h3>{it?'Statistiche di volo':'Flight statistics'}</h3>
            <dl>{stats.filter(([,value])=>Number.isFinite(value)).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{number.format(value)}</dd></div>)}</dl>
            {feedback && ['launch','gadget'].includes(feedback.kind) && <p>{it?'Ultima mossa':'Last action'} · +{number.format(feedback.scoreDelta)} PT · {feedback.fusionCount} {it?'fusioni':'merges'}</p>}
        </section>
    </ReactorPanel>;
}
