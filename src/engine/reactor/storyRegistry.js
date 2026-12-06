// Genesis G4a — original authored dialogue, never a gameplay resource.
const line=(speaker,it,en)=>Object.freeze({speaker,it,en});
const scene=(id,gate,priority,art,lines)=>Object.freeze({id,gate,priority,art,lines:Object.freeze(lines)});
export const STORY_VERSION=1;
export const SPEAKERS=Object.freeze({
    ione:Object.freeze({name:'Ione',role:{it:'Operazioni · Stazione Lume',en:'Operations · Lume Station'}}),
    vela:Object.freeze({name:'Vela',role:{it:'Meccanica del reattore',en:'Reactor engineer'}}),
    nadir:Object.freeze({name:'Nadir',role:{it:'Cartografo',en:'Cartographer'}}),
    sera:Object.freeze({name:'Sera',role:{it:'Voce del segnale',en:'Voice in the signal'}}),
    signal:Object.freeze({name:'…',role:{it:'Trasmissione interrotta',en:'Interrupted transmission'}}),
    core:Object.freeze({name:{it:'Nucleo dell’Entropia',en:'Entropy Core'},role:{it:'Sistema di quarantena',en:'Quarantine system'}}),
});
export const PROLOGUE=Object.freeze([
    scene('intro-lume','intro',0,'lume',[line('ione','Qui Lume. Se guardi oltre il vetro, vedi ciò che resta delle strade tra i mondi.','Lume here. Beyond the glass is what remains of the roads between worlds.')]),
    scene('intro-signal','intro',0,'signal',[line('signal','…c’è ancora qualcuno? Non chiudete il varco…','…is anyone still there? Don’t close the passage…'),line('ione','È la terza volta che lo sentiamo. Sempre dalla stessa direzione.','Third time we’ve heard it. Always from the same direction.')]),
    scene('intro-choice','intro',0,'reactor',[line('ione','Posso mandare il reattore oltre la Frattura. Ma ho bisogno di qualcuno che lo guidi. Ci provi?','I can send the reactor beyond the Fracture. But I need someone to guide it. Will you try?')]),
]);
export const STORY_SCENES=Object.freeze([
    scene('return-first','first-loss',20,'lume',[line('ione','Ti ho riportato alla stazione. Il segnale è ancora lì. Ripartiamo quando sei pronto.','I brought you back to the station. The signal is still there. We’ll leave when you’re ready.')]),
    scene('return-vela','second-loss',10,'workshop',[line('vela','Abbiamo perso un reattore, non quello che hai imparato. Vediamo cosa possiamo fare meglio.','We lost a reactor, not what you learned. Let’s see what we can do better.')]),
    scene('return-third','third-loss',5,'lume',[line('ione','Ho lasciato accesa la lampada. Non serve fare tutto in una volta.','I left the lamp on. You don’t have to do everything at once.'),line('vela','E la prossima volta, magari, riportami anche il reattore.','And next time, perhaps bring the reactor back too.')]),
    scene('fracture-contact','clear-1',95,'signal',[line('ione','Quando hai stabilizzato il primo varco, la voce si è fatta più chiara. Non era un riflesso.','When you stabilized the first passage, the voice became clearer. It wasn’t a reflection.'),line('signal','…Lume? Mi ricevete?','…Lume? Do you read me?')]),
    scene('fracture-trace','clear-2',94,'fracture',[line('nadir','La tua seconda traccia non si sovrappone alla prima. La Frattura cambia strada mentre la attraversi.','Your second trace doesn’t overlap the first. The Fracture changes its roads as you travel.'),line('ione','Allora non cerchiamo una mappa perfetta. Cerchiamo una via di ritorno.','Then we don’t need a perfect map. We need a way home.')]),
    scene('fracture-memory','act-1',93,'fracture',[line('nadir','Il varco non si è richiuso alle tue spalle. Per la prima volta, la mappa ha conservato una strada.','The passage didn’t close behind you. For the first time, the map has kept a road.')]),
    scene('fracture-seal','act-1',92,'workshop',[line('vela','Il sigillo che hai riportato conserva una traccia. Non so ancora a chi appartenesse.','The seal you brought back holds a trace. I don’t know who it belonged to yet.'),line('nadir','La prossima strada porta alla Forgia. Teniamo aperta quella per casa.','The next road leads to the Forge. Keep the one home open.')]),
    scene('forge-origin','act-2',80,'forge',[line('vela','Quel circuito… lo riconosco. È nostro. Non doveva trovarsi così lontano da Lume.','That circuit… I recognize it. It’s ours. It shouldn’t be this far from Lume.')]),
    scene('probability-memory','act-3',70,'probability',[line('sera','Ricordo di aver chiamato aiuto. Ricordo anche di non averlo mai fatto. Quale ricordo è il mio?','I remember calling for help. I also remember never doing it. Which memory is mine?')]),
    scene('entropy-answer','victory',60,'entropy',[line('core','Ho tenuto chiuse le porte perché nessuno scomparisse.','I kept the doors closed so that no one would disappear.'),line('ione','Lume a tutte le frequenze. Ci ricevete?','Lume on all frequencies. Do you read us?'),line('signal','Finalmente.','Finally.')]),
]);
export const SCENES=Object.freeze([...PROLOGUE,...STORY_SCENES]);
const ids=new Set(SCENES.map(x=>x.id));
export const isStorySceneId=id=>ids.has(id);

// A presentation projection may only consume the canonical validated archive.
// An active, pending, corrupt or unclaimed expedition takes precedence.
// Earlier receipts lacking detailed boss IDs get generic milestones, never
// invented anomaly identities. The finale is exact-campaign evidence only.
const ASCENT_IDS=new Set(['reactor-p14-ascent-e-v1']);
export function eligibleStoryScenes({progress,stationKind,seen=[],dismissed=[],busy=false,error=false,echo=false}={}){
    if(!progress?.ok||busy||error||echo||!['new','first'].includes(stationKind))return [];
    const receipts=progress.receipts.filter(r=>ASCENT_IDS.has(r.campaignId)&&r.version===2);
    const highest=receipts.reduce((n,r)=>Math.max(n,r.cleared),0);
    const losses=receipts.filter(r=>r.outcome==='lost').length;
    const victory=receipts.some(r=>r.outcome==='victory'&&r.cleared===14);
    const gates={'first-loss':losses>=1,'second-loss':losses>=2,'third-loss':losses>=3,'clear-1':highest>=1,'clear-2':highest>=2,'act-1':highest>=3,'act-2':highest>=6,'act-3':highest>=10,victory};
    return STORY_SCENES.filter(s=>gates[s.gate]&&!seen.includes(s.id)&&!dismissed.includes(s.id))
        .sort((a,b)=>b.priority-a.priority||SCENES.indexOf(a)-SCENES.indexOf(b));
}
export function nextStoryScene(input){return eligibleStoryScenes(input)[0]??null;}
