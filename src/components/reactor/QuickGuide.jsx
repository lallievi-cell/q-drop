import {useState} from 'react';
import {BookOpen, Grid2X2} from 'lucide-react';
import {HazardVisual} from '../game/HazardVisual';
import {fieldCopy} from './gameplayCopy.js';

export default function QuickGuide({lang}) {
    const [page, setPage] = useState('rules');
    const it = lang === 'it';
    const L = (italian, english) => it ? italian : english;
    return <div className="rx-quick-guide">
        <div className="rx-guide-nav" role="group" aria-label={L('Sezioni del manuale','Manual sections')}>
            <button type="button" aria-pressed={page === 'rules'} data-rx-guide-page="rules" onClick={() => setPage('rules')}>
                <BookOpen size={16}/>{L('Regole','Rules')}
            </button>
            <button type="button" aria-pressed={page === 'tiles'} data-rx-guide-page="tiles" onClick={() => setPage('tiles')}>
                <Grid2X2 size={16}/>{L('Caselle speciali','Special tiles')}
            </button>
        </div>
        <div className="rx-guide-rules" hidden={page !== 'rules'}>
            <section>
                <h3>{L('Lancio e fusione','Launches and merges')}</h3>
                <p>{L('Tocca una corsia per lanciare il cubo mostrato in Prossimo. Ogni lancio costa 1 energia.','Tap a lane to drop the cube shown under Next. Each launch costs 1 energy.')}</p>
                <p>{L('Di norma, tre cubi uguali che si toccano per un lato si fondono in un cubo di valore superiore. Le reliquie e il nucleo possono cambiare questa regola.','Normally, three matching cubes touching along their sides merge into a higher-value cube. Relics and your core can change this rule.')}</p>
                <p>{L('Una cascata è una serie di fusioni innescate dallo stesso lancio. La serie premia invece più lanci consecutivi con fusioni.','A cascade is a chain of merges triggered by one launch. A streak rewards consecutive launches that produce merges.')}</p>
            </section>
            <section>
                <h3>{L('Gravità e riserva','Gravity and reserve')}</h3>
                <p>{L('La plancia ruota quando il contatore arriva a zero. La gravità cambia e i cubi cadono di nuovo. La riserva contiene un solo cubo. Toccala per metterci il prossimo cubo o scambiarlo con quello conservato.','The board turns when the countdown reaches zero. Gravity changes and cubes fall again. Reserve holds one cube. Tap it to store the next cube or swap it with the one already there.')}</p>
            </section>
            <section>
                <h3>{L('Portale e ricompense','Portal and rewards')}</h3>
                <p>{L('Raggiungi il punteggio richiesto prima di finire l’energia. Quando si apre il portale, puoi proseguire per un bonus in oro oppure uscire dalla fase. Normalmente metà dell’energia residua passa alla fase successiva, fino a 8 e nei limiti della destinazione.','Reach the target before running out of energy. When the portal opens, keep playing for bonus gold or leave the encounter. Normally half your remaining energy carries over, up to 8 and subject to the destination limit.')}</p>
                <p>{L('Le reliquie che recuperano energia condividono un limite: fino al 35% dell’energia iniziale della fase (arrotondato per difetto), al massimo 2 energie per lancio.','Energy-restoring relics share a limit: up to 35% of the starting energy (rounded down), at most 2 energy per launch.')}</p>
                <p>{L('Le reliquie ottenute durante una spedizione valgono per quella partita. Usa i frammenti nell’Osservatorio per sbloccare nuove possibilità nelle prossime spedizioni.','Relics collected during an expedition last for that run. Spend fragments in the Observatory to unlock new possibilities in future expeditions.')}</p>
            </section>
        </div>
        <div className="rx-field-guide" hidden={page !== 'tiles'}>
            {Object.entries(fieldCopy).map(([id,copy]) => <article key={id} data-rx-field-help={id}>
                <div className="rx-field-guide-art"><HazardVisual type={id} staticPreview/></div>
                <div><strong>{copy[it?0:2]}</strong><p>{copy[it?1:3]}</p></div>
            </article>)}
        </div>
    </div>;
}
