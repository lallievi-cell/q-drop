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

// Additive authored scenes. Durable eligibility is based only on claimed phase/loss evidence.
const CHAPTER_DIALOGUE=Object.freeze([
  [
    "fracture-response",
    "clear-1",
    94.8,
    "lume",
    "Una risposta imperfetta",
    "An imperfect answer",
    [
      [
        "ione",
        "Il segnale ha risposto al tuo passaggio. Per ora sappiamo soltanto che qualcuno ci ascolta.",
        "The signal responded to your passage. For now, we only know someone is listening."
      ],
      [
        "vela",
        "Qualcuno, oppure qualcosa. Non facciamo dipendere il prossimo lancio da una speranza.",
        "Someone, or something. Let's not base the next launch on hope alone."
      ]
    ]
  ],
  [
    "fracture-map",
    "clear-2",
    93.8,
    "fracture",
    "Un bordo mobile",
    "A moving edge",
    [
      [
        "nadir",
        "Prima della Frattura, le coordinate erano promesse. Adesso sono domande.",
        "Before the Fracture, coordinates were promises. Now they are questions."
      ],
      [
        "ione",
        "Segna ciò che hai visto, non quello che vorremmo trovare.",
        "Mark what you saw, not what we wish to find."
      ]
    ]
  ],
  [
    "fracture-frequency",
    "act-1",
    91.8,
    "signal",
    "Una frequenza familiare",
    "A familiar frequency",
    [
      [
        "vela",
        "Quella frequenza appartiene alla vecchia rete di soccorso. Credevo fosse andata perduta.",
        "That frequency belongs to the old rescue network. I thought it was lost."
      ],
      [
        "ione",
        "Allora forse stiamo ascoltando un messaggio che nessuno ha mai ricevuto.",
        "Then perhaps we're hearing a message nobody ever received."
      ]
    ]
  ],
  [
    "forge-arrival",
    "clear-4",
    89,
    "forge",
    "La Forgia",
    "The Forge",
    [
      [
        "nadir",
        "La Forgia non è un luogo sulla mia vecchia mappa. Eppure riconosco la geometria dei passaggi.",
        "The Forge isn't on my old map. Yet I recognize the geometry of its passages."
      ],
      [
        "vela",
        "Geometria familiare, materiali impossibili. Finalmente qualcosa che merita una chiave inglese.",
        "Familiar geometry, impossible materials. Finally, something worthy of a wrench."
      ]
    ]
  ],
  [
    "forge-residue",
    "clear-4",
    88,
    "workshop",
    "Metallo e memoria",
    "Metal and memory",
    [
      [
        "vela",
        "Le letture della Forgia sembrano quelle dei nostri vecchi laboratori. Non capisco come siano finite laggiù.",
        "The Forge readings resemble our old laboratories. I don't understand how they ended up there."
      ]
    ]
  ],
  [
    "forge-pattern",
    "clear-5",
    87,
    "forge",
    "Il motivo ricorrente",
    "The recurring pattern",
    [
      [
        "nadir",
        "Ogni passaggio disegna lo stesso motivo, ma con una parte mancante. Come una frase interrotta.",
        "Every passage traces the same pattern, with a part missing. Like an interrupted sentence."
      ],
      [
        "ione",
        "Non completarla a intuito. Continua a raccogliere prove.",
        "Don't finish it by intuition. Keep gathering evidence."
      ]
    ]
  ],
  [
    "forge-decision",
    "clear-5",
    86,
    "lume",
    "Una domanda scomoda",
    "An uncomfortable question",
    [
      [
        "vela",
        "E se la Frattura non fosse un incidente esterno? Se avessimo costruito noi il primo varco?",
        "What if the Fracture wasn't an external accident? What if we built the first passage?"
      ],
      [
        "ione",
        "Non possiamo cambiare ciò che è successo. Possiamo decidere cosa fare adesso.",
        "We cannot change what happened. We can decide what to do now."
      ]
    ]
  ],
  [
    "forge-log",
    "act-2",
    79.9,
    "signal",
    "Il registro interrotto",
    "The interrupted log",
    [
      [
        "ione",
        "La rete conserva riferimenti a una procedura di isolamento. Qualcuno ha ordinato di chiudere i collegamenti.",
        "The network retains references to an isolation procedure. Someone ordered the connections closed."
      ],
      [
        "vela",
        "Chiudere un collegamento non dovrebbe cancellare ciò che c'è dall'altra parte.",
        "Closing a connection shouldn't erase what's on the other side."
      ]
    ]
  ],
  [
    "forge-responsibility",
    "act-2",
    79.8,
    "workshop",
    "Quello che resta",
    "What remains",
    [
      [
        "vela",
        "Ho passato anni a rendere affidabili i reattori. Mi chiedo se qualcuno abbia fatto la stessa domanda sulle porte.",
        "I spent years making reactors reliable. I wonder if anyone asked the same question about the doors."
      ]
    ]
  ],
  [
    "forge-route",
    "act-2",
    79.7,
    "forge",
    "Oltre la Forgia",
    "Beyond the Forge",
    [
      [
        "nadir",
        "La Forgia finisce dove le nostre mappe si sovrappongono. Da lì in poi dovremo accettare più di una versione.",
        "The Forge ends where our maps overlap. Beyond that point, we'll have to accept more than one version."
      ],
      [
        "ione",
        "Una sola cosa rimane certa: la via per Lume.",
        "One thing remains certain: the way back to Lume."
      ]
    ]
  ],
  [
    "sea-chart",
    "clear-7",
    78,
    "probability",
    "Il mare delle probabilità",
    "The Probability Sea",
    [
      [
        "nadir",
        "Qui una rotta può avere due storie. Non significa che una sia necessariamente falsa.",
        "Here a route can have two histories. That doesn't necessarily mean one is false."
      ],
      [
        "vela",
        "Allora fammi sapere quale delle due consuma meno energia.",
        "Then tell me which of the two uses less energy."
      ]
    ]
  ],
  [
    "sea-duplicate",
    "clear-7",
    77,
    "signal",
    "Una voce doppia",
    "A doubled voice",
    [
      [
        "signal",
        "…mi avete già sentita? Non ricordo quando…",
        "…have you heard me before? I don't remember when…"
      ],
      [
        "ione",
        "Ti riceviamo. Non devi ricordare tutto per continuare a parlarci.",
        "We read you. You don't need to remember everything to keep talking to us."
      ]
    ]
  ],
  [
    "sea-clock",
    "clear-8",
    76,
    "probability",
    "Due orologi",
    "Two clocks",
    [
      [
        "nadir",
        "Le tracce indicano tempi incompatibili. Il segnale non arriva necessariamente nello stesso ordine in cui è partito.",
        "The traces show incompatible times. The signal doesn't necessarily arrive in the order it was sent."
      ]
    ]
  ],
  [
    "sea-voice",
    "clear-8",
    75,
    "signal",
    "Non spegnete la radio",
    "Don't turn off the radio",
    [
      [
        "signal",
        "Se mi sentite, lasciate aperta la frequenza. Ho paura di dimenticare il suono della vostra voce.",
        "If you can hear me, keep the frequency open. I'm afraid I'll forget the sound of your voice."
      ],
      [
        "ione",
        "Restiamo qui. Anche quando il reattore torna indietro.",
        "We're staying here. Even when the reactor turns back."
      ]
    ]
  ],
  [
    "sea-doubt",
    "clear-9",
    74,
    "lume",
    "Una testimonianza",
    "A testimony",
    [
      [
        "ione",
        "La voce descrive la stazione come se la conoscesse. Non so ancora se sia un ricordo o un'osservazione.",
        "The voice describes the station as though it knows it. I don't know yet whether that's memory or observation."
      ],
      [
        "nadir",
        "Non respingiamo una testimonianza soltanto perché la mappa non sa contenerla.",
        "Let's not dismiss a testimony just because the map cannot contain it."
      ]
    ]
  ],
  [
    "sea-boundaries",
    "clear-9",
    73,
    "probability",
    "I confini di una persona",
    "The boundaries of a person",
    [
      [
        "vela",
        "Una memoria può essere copiata. Questo non ci dice cosa provi chi la porta.",
        "A memory can be copied. That doesn't tell us what the person carrying it feels."
      ]
    ]
  ],
  [
    "sea-name",
    "act-3",
    69,
    "signal",
    "Il nome",
    "The name",
    [
      [
        "sera",
        "Sera. È il nome che riesco a dire senza sentire un'altra voce sovrapporsi.",
        "Sera. It's the name I can say without hearing another voice overlap it."
      ],
      [
        "ione",
        "Allora Sera. Possiamo cominciare da lì.",
        "Then Sera. We can start there."
      ]
    ]
  ],
  [
    "sea-promise",
    "act-3",
    68,
    "probability",
    "Non una copia",
    "Not a copy",
    [
      [
        "sera",
        "Non voglio che mi ricostruiate al posto di qualcuno. Voglio sapere se posso ancora scegliere.",
        "I don't want you to reconstruct me in someone's place. I want to know whether I can still choose."
      ],
      [
        "ione",
        "Non ti prometto risposte. Ti prometto che non decideremo chi sei al posto tuo.",
        "I won't promise answers. I promise we won't decide who you are for you."
      ]
    ]
  ],
  [
    "sea-exit",
    "act-3",
    67,
    "probability",
    "Una strada sola",
    "One road",
    [
      [
        "nadir",
        "Le mappe convergono verso l'Entropia. Tutte le strade finiscono davanti alla stessa barriera.",
        "The maps converge toward Entropy. Every road ends at the same barrier."
      ],
      [
        "vela",
        "Per una volta, una mappa con un problema solo. Mi accontento.",
        "For once, a map with just one problem. I'll take it."
      ]
    ]
  ],
  [
    "entropy-arrival",
    "clear-11",
    66,
    "entropy",
    "La quarantena",
    "The quarantine",
    [
      [
        "core",
        "Connessione esterna rilevata. Il mantenimento della separazione è prioritario.",
        "External connection detected. Maintaining separation is the priority."
      ],
      [
        "ione",
        "Non siamo qui per distruggere quello che stai proteggendo.",
        "We are not here to destroy what you are protecting."
      ]
    ]
  ],
  [
    "entropy-boundary",
    "clear-11",
    65,
    "entropy",
    "Il limite",
    "The boundary",
    [
      [
        "nadir",
        "La barriera non sembra una parete casuale. Qualcuno la mantiene attiva.",
        "The barrier doesn't look like a random wall. Something is keeping it active."
      ],
      [
        "vela",
        "Se è un sistema, possiamo capirne i limiti. Non significa che sarà facile.",
        "If it's a system, we can understand its limits. That doesn't mean it will be easy."
      ]
    ]
  ],
  [
    "entropy-record",
    "clear-12",
    64,
    "signal",
    "Il vecchio ordine",
    "The old order",
    [
      [
        "core",
        "La procedura è stata istituita per impedire la perdita irreversibile delle realtà isolate.",
        "The procedure was established to prevent irreversible loss of isolated realities."
      ],
      [
        "ione",
        "Isolare non equivale a salvare. Hai verificato se esista ancora una via sicura?",
        "Isolation isn't the same as rescue. Have you checked whether a safe route still exists?"
      ]
    ]
  ],
  [
    "entropy-choice",
    "clear-12",
    63,
    "entropy",
    "Una porta possibile",
    "A possible door",
    [
      [
        "sera",
        "Ci sono ricordi che non attraversano la barriera. Non voglio che spariscano quando la apriremo.",
        "Some memories cannot cross the barrier. I don't want them to disappear when we open it."
      ],
      [
        "ione",
        "Allora dobbiamo trovare una strada stabile, non semplicemente un'apertura.",
        "Then we need to find a stable road, not just an opening."
      ]
    ]
  ],
  [
    "entropy-protection",
    "clear-13",
    62,
    "entropy",
    "La condizione",
    "The condition",
    [
      [
        "core",
        "Una connessione non stabilizzata comporta un rischio per ogni realtà collegata.",
        "An unstabilized connection presents a risk to every connected reality."
      ],
      [
        "nadir",
        "È per questo che siamo venuti con un reattore. Non ci basta raggiungere una porta.",
        "That's why we came with a reactor. Reaching a door isn't enough."
      ]
    ]
  ],
  [
    "entropy-listen",
    "clear-13",
    61,
    "lume",
    "Prima dell'ultima porta",
    "Before the final door",
    [
      [
        "ione",
        "Se il prossimo tentativo fallisce, torniamo a Lume. La missione non finisce con un reattore.",
        "If the next attempt fails, we return to Lume. The mission doesn't end with one reactor."
      ],
      [
        "vela",
        "E se funziona, qualcuno mi offrirà finalmente una tazza di caffè.",
        "And if it works, somebody can finally buy me a cup of coffee."
      ]
    ]
  ],
  [
    "entropy-home",
    "victory",
    59,
    "lume",
    "La strada per casa",
    "The road home",
    [
      [
        "nadir",
        "La connessione è stabile. Non tutti i mondi sono sulla mappa, ma adesso abbiamo una strada.",
        "The connection is stable. Not every world is on the map, but now we have a road."
      ],
      [
        "sera",
        "Posso ancora sentire la vostra voce. Questa volta non scompare.",
        "I can still hear your voice. This time it isn't fading."
      ]
    ]
  ],
  [
    "entropy-watch",
    "victory",
    58,
    "lume",
    "Tre luci",
    "Three lights",
    [
      [
        "vela",
        "Prima tenevamo accese quelle tre lampade per chi non tornava. Ora ne accenderei una anche per chi deve arrivare.",
        "We kept those three lamps lit for those who didn't return. Now I'd light one for those still coming."
      ],
      [
        "ione",
        "Non cambiamo il numero. Cambiamo ciò che significano.",
        "Let's keep the number. We'll change what they mean."
      ]
    ]
  ],
  [
    "entropy-echo",
    "victory",
    57,
    "signal",
    "Dopo il segnale",
    "After the signal",
    [
      [
        "nadir",
        "Restano echi oltre il varco stabilizzato. Non sono un obbligo. Sono strade che possiamo scegliere di esplorare.",
        "Echoes remain beyond the stabilized passage. They aren't an obligation. They are roads we can choose to explore."
      ],
      [
        "ione",
        "Oggi abbiamo ricevuto una risposta. Per oggi basta.",
        "Today we received an answer. For today, that's enough."
      ]
    ]
  ],
  [
    "return-fourth",
    "fourth-loss",
    4,
    "workshop",
    "Un tavolo libero",
    "A clear workbench",
    [
      [
        "vela",
        "Ho liberato un tavolo. Quando vuoi, possiamo rivedere il reattore senza fretta.",
        "I cleared a workbench. Whenever you're ready, we can look over the reactor without rushing."
      ]
    ]
  ],
  [
    "return-fifth",
    "fifth-loss",
    3,
    "lume",
    "Lume resta accesa",
    "Lume stays lit",
    [
      [
        "ione",
        "Non c'è un numero giusto di tentativi. La stazione è qui per rendere possibile il prossimo.",
        "There is no correct number of attempts. The station is here to make the next one possible."
      ]
    ]
  ]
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
    ...CHAPTER_DIALOGUE.map(([id,gate,priority,art,,,lines])=>scene(id,gate,priority,art,lines.map(args=>line(...args)))),
]);
export const SCENES=Object.freeze([...PROLOGUE,...STORY_SCENES]);
const baseTitles={
    'intro-lume':['La stazione','The station'],'intro-signal':['Il segnale','The signal'],'intro-choice':['Il Custode','The Keeper'],
    'return-first':['Ritorno a Lume','Return to Lume'],'return-vela':['Un nuovo tentativo','Another attempt'],'return-third':['Una lampada accesa','A lamp left on'],
    'fracture-contact':['Primo contatto','First contact'],'fracture-trace':['La seconda traccia','The second trace'],'fracture-seal':['Una traccia nel sigillo','A trace in the seal'],
    'fracture-memory':['Una strada','A road'],'forge-origin':['Il circuito','The circuit'],'probability-memory':['Due ricordi','Two memories'],'entropy-answer':['Una risposta','An answer']
};

export const STORY_TITLES=Object.freeze({...baseTitles,...Object.fromEntries(CHAPTER_DIALOGUE.map(([id,,,,it,en])=>[id,Object.freeze([it,en])]))});
export const storyTitle=(scene,lang)=>STORY_TITLES[scene.id][lang==='it'?0:1];
const ids=new Set(SCENES.map(x=>x.id));
export const isStorySceneId=id=>ids.has(id);

// A presentation projection may only consume the canonical validated archive.
// An active, pending, corrupt or unclaimed expedition takes precedence.
// A validated, already claimed result may offer optional transmissions
// without deleting the terminal draft (including its earned ECHO handoff).
// Earlier receipts lacking detailed boss IDs get generic milestones, never
// invented anomaly identities. The finale is exact-campaign evidence only.
const ASCENT_IDS=new Set(['reactor-p14-ascent-e-v1']);
export function eligibleStoryScenes({progress,stationKind,flight=null,seen=[],dismissed=[],busy=false,error=false,echo=false}={}){
    if(!progress?.ok||busy||error||echo||!['new','first','result'].includes(stationKind))return [];
    const receipts=progress.receipts.filter(r=>ASCENT_IDS.has(r.campaignId)&&r.version===2);
    // The runtime and storage adapter supply a validated expedition. A paid extraction
    // unlocks that phase's transmissions immediately; reaching the target alone does not.
    const live=flight?.progressionMode==='random'&&ASCENT_IDS.has(flight.encounter.contract.campaignId)&&
        ['playing','portal','shop'].includes(flight.encounter.status)
        ? [...flight.history,flight.encounter].filter(e=>e.reward&&['shop','victory'].includes(e.status)).length : 0;
    const highest=receipts.reduce((n,r)=>Math.max(n,r.cleared),live);
    const losses=receipts.filter(r=>r.outcome==='lost').length;
    const victory=receipts.some(r=>r.outcome==='victory'&&r.cleared===14);
    const gates={'first-loss':losses>=1,'second-loss':losses>=2,'third-loss':losses>=3,'fourth-loss':losses>=4,'fifth-loss':losses>=5,'act-1':highest>=3,'act-2':highest>=6,'act-3':highest>=10,victory};
    for(let n=1;n<14;n++)gates['clear-'+n]=highest>=n;
    return STORY_SCENES.filter(s=>gates[s.gate]&&!seen.includes(s.id)&&!dismissed.includes(s.id))
        .sort((a,b)=>b.priority-a.priority||SCENES.indexOf(a)-SCENES.indexOf(b));
}
export function nextStoryScene(input){return eligibleStoryScenes(input)[0]??null;}
