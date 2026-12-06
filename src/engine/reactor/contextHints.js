// Genesis G3a: contextual teaching is a read-only projection of the
// committed runtime and its already validated profile/receipt projections.
// It never reads future RNG, dispatches actions or changes game entitlements.
export const HINTS=Object.freeze({
    launch:Object.freeze({it:'Tocca una corsia per lanciare il cubo. Ogni lancio costa 1 energia.',en:'Tap a lane to drop the cube. Each launch costs 1 energy.'}),
    merge:Object.freeze({it:'Unisci almeno tre cubi uguali che si toccano per un lato, salvo regole speciali del nucleo.',en:'Merge at least three matching cubes touching along their sides, unless your core changes the rule.'}),
    portal:Object.freeze({it:'Obiettivo raggiunto! Esci ora o resta per cercare un bonus in oro.',en:'Target reached! Leave now or stay to earn a gold bonus.'}),
    workshop:Object.freeze({it:'Usa l’oro per acquistare o potenziare le reliquie. Puoi proseguire anche senza comprare.',en:'Use gold to buy or upgrade relics. You can continue without buying anything.'}),
    atlas:Object.freeze({it:'Confronta punti richiesti, energia e premi delle rotte. Conferma solo quando hai scelto.',en:'Compare each route’s target, energy and rewards. Confirm only when you have chosen.'}),
    boss:Object.freeze({it:'Il boss cambia le regole della plancia. Leggi il suo effetto; la missione è facoltativa.',en:'The boss changes board rules. Read its effect; its mission is optional.'}),
    seal:Object.freeze({it:'Scegli una reliquia rara: resterà con te per questa spedizione.',en:'Choose a rare relic: it stays with you for this expedition.'}),
    lossGrid:Object.freeze({it:'La plancia si è bloccata. Prova a lasciare liberi più ingressi, usando riserva e strumenti quando disponibili.',en:'The board became blocked. Keep more entrances free, using reserve and tools when available.'}),
    lossEnergy:Object.freeze({it:'L’energia è finita prima dell’obiettivo. Cerca fusioni e rotte adatte alla tua configurazione.',en:'Energy ran out before the target. Look for merges and routes suited to your configuration.'}),
    lossShield:Object.freeze({it:'Il recupero di emergenza non è bastato. Controlla gli spazi liberi e l’energia rimasta.',en:'Emergency recovery was insufficient. Check free space and remaining energy.'}),
    claim:Object.freeze({it:'Riscuoti il risultato per registrare i progressi effettivamente ottenuti.',en:'Claim the result to record the progress you actually earned.'}),
    research:Object.freeze({it:'I frammenti servono a sbloccare possibilità per le prossime spedizioni, non per acquistare nell’officina.',en:'Fragments unlock options for future expeditions, not purchases in the workshop.'}),
});
const lossHint={grid:'lossGrid',energy:'lossEnergy','shield-failed':'lossShield'};
// Returns at most one hint. Suppressed contexts do not consume the hint.
// The caller owns explicit acknowledgement/dismissal; no inferred "seen"
// state based on elapsed time or merely rendering this projection.
export function projectContextHint({snapshot,project,progress,screen,training,seen=[],enabled=true,busy=false,error=false,echo=false,modal=false,receiptState,autoClear=false}={}){
    if(!enabled||busy||error||echo||modal||autoClear||!progress?.ok)return null;
    const shown=id=>seen.includes(id);
    const pick=(...ids)=>ids.find(id=>id&&Object.hasOwn(HINTS,id)&&!shown(id))??null;
    const earlier=progress.receipts??[];
    if(screen==='research'){
        // A first visit does not assert that anything can be afforded.
        return earlier.length<=1?pick('research'):null;
    }
    const e=snapshot?.encounter,b=snapshot?.board;
    if(!e||!b||!project||snapshot.pending||snapshot.progressionMode!=='random')return null;
    const previous=earlier.filter(r=>r.runId!==snapshot.runId);
    const highest=previous.reduce((n,r)=>Math.max(n,r.cleared),0);
    const phase=e.contract.phase;
    if(screen==='recap'){
        if(e.status==='gameover'&&previous.length===0)
            return pick(lossHint[e.reason],receiptState==='pending'?'claim':null);
        return null;
    }
    if(screen==='seal'&&project.rareDraft?.offers?.length&&highest<phase)return pick('seal');
    if(screen==='atlas'&&e.status==='shop'&&project.routeOffers?.length&&phase===1&&highest<1)return pick('atlas');
    if(screen==='workshop'&&e.status==='shop'&&project.shop&&phase===1&&highest<1)return pick('workshop');
    if(screen!=='arena'||!['playing','portal'].includes(e.status))return null;
    if(e.status==='portal')return e.portal&&phase===1&&highest<1?pick('portal'):null;
    if(e.status==='playing'&&e.contract.anomalyId&&project.bossPhases?.[0]===phase&&highest<phase)return pick('boss');
    if(phase===1&&previous.length===0&&training?.state?.status!=='completed'&&b.launchCount===0)return pick('launch');
    // Do not assume the standard threshold for other specializations.
    if(phase===1&&previous.length===0&&training?.state?.status!=='completed'&&snapshot.configurationId==='core_standard:equilibrium'&&b.launchCount>0&&(snapshot.mastery?.fusions??0)===0)return pick('merge');
    return null;
}
