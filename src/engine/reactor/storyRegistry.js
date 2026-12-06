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
    scene('fracture-memory','act-1',60,'fracture',[line('nadir','Il varco non si è richiuso alle tue spalle. Per la prima volta, la mappa ha conservato una strada.','The passage didn’t close behind you. For the first time, the map has kept a road.')]),
    scene('forge-origin','act-2',60,'forge',[line('vela','Quel circuito… lo riconosco. È nostro. Non doveva trovarsi così lontano da Lume.','That circuit… I recognize it. It’s ours. It shouldn’t be this far from Lume.')]),
    scene('probability-memory','act-3',60,'probability',[line('sera','Ricordo di aver chiamato aiuto. Ricordo anche di non averlo mai fatto. Quale ricordo è il mio?','I remember calling for help. I also remember never doing it. Which memory is mine?')]),
    scene('entropy-answer','victory',100,'entropy',[line('core','Ho tenuto chiuse le porte perché nessuno scomparisse.','I kept the doors closed so that no one would disappear.'),line('ione','Lume a tutte le frequenze. Ci ricevete?','Lume on all frequencies. Do you read us?'),line('signal','Finalmente.','Finally.')]),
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
    const gates={'first-loss':losses>=1,'second-loss':losses>=2,'act-1':highest>=3,'act-2':highest>=6,'act-3':highest>=10,victory};
    return STORY_SCENES.filter(s=>gates[s.gate]&&!seen.includes(s.id)&&!dismissed.includes(s.id))
        .sort((a,b)=>b.priority-a.priority||SCENES.indexOf(a)-SCENES.indexOf(b));
}
export function nextStoryScene(input){return eligibleStoryScenes(input)[0]??null;}
