import {useState,useRef,useEffect,useCallback,lazy,Suspense} from 'react';
import {useReducedMotion} from 'framer-motion';
import ReactorMotionLayer from './ReactorMotionLayer';
import {motionPlan,reactorCue} from '../../engine/reactor/motion.js';
import {sfx} from '../../utils/soundEngine';
import {createReactorRuntime} from '../../engine/reactor/runtime.js';
import {readDraft,DRAFT_KEY} from '../../engine/reactor/saveDraft.js';
import {mapBoardToVisualCoords,mapVisualToBoardCoords,predictLandingCell,absorbingHoles} from '../../engine/grid.js';
import {blastTargets,supernovaTargets,wormholePair} from '../../engine/reactor/rareRelics.js';
import {canActivate} from '../../engine/reactor/gadgets.js';
import {normalSlotLimit,normalRelicCount} from '../../engine/reactor/utilityRelics.js';
import {exitCarry} from '../../engine/reactor/energyLedger.js';
import {rotationInterval,eclipseInterval,rotationOptions,driftChoice} from '../../engine/reactor/temporalRelics.js';
import {launchPreview,planSpecialLaunch} from '../../engine/reactor/specialLaunch.js';
import {researchTier,researchNormalCount,researchNormalLimit,MARKET_RARE_IDS} from '../../engine/reactor/marketResearch.js';
import {readReactorProfile,prepareProfileRun} from '../../engine/reactor/profileBridge.js';
import {readMetaResearch} from '../../engine/reactor/metaResearch.js';
import {PREPARATIONS,preparationFor} from '../../engine/reactor/preparation.js';
import {CORE_CLEAR_REQUIREMENTS,previewMasteryRewards} from '../../engine/reactor/masteryProgress.js';
import MasteryBadge from '../ui/MasteryBadge';
import ResearchObservatory from './ResearchObservatory';
import {readReactorProgress,terminalReceipt,claimTerminalReceipt,receiptClaimState,RECEIPT_PREFIX} from '../../engine/reactor/progressionReceipts.js';
import profileIt from '../../i18n/it.json';
import profileEn from '../../i18n/en.json';
import {bossMission} from '../../engine/reactor/bossMissions.js';
import {reserveAvailable} from '../../engine/reactor/anomalyLoadout.js';
import {reactorLanePlan,legalReactorLane,predictedSignalValue} from '../../engine/reactor/navigation.js';
import {generateRandomSeed} from '../../engine/prng.js';
import BlockVisual from '../game/BlockVisual';
import {HazardVisual} from '../game/HazardVisual';
import {EntityVisual} from '../ui/EntitySvgArtwork';
import GameBrand from '../ui/GameBrand';
import RelicIcon from '../ui/RelicIcon';
import {ChevronDown,LockKeyhole,Coins,RotateCw,Check} from 'lucide-react';
import '../../styles/atlas.css';
import researchEmblem from '../../assets/discoveries/research.webp';
import transitArt from '../../assets/art/expedition-rendered/route-transit-192.webp';
import shelterArt from '../../assets/art/expedition-rendered/route-shelter-192.webp';
import overloadArt from '../../assets/art/expedition-rendered/route-overload-192.webp';
import driftArt from '../../assets/art/atlas/drift.svg';
import '../../styles/reactor-preview.css';

const AmbientParticles=lazy(()=>import('../effects/ParticleEffects'));

const strings={
    it:{title:'Reactor Expedition',prototype:'PROTOTIPO INTERNO · P1–P3',home:'Gioco classico',start:'Inizia spedizione',resume:'Riprendi spedizione',seed:'Seed della spedizione (facoltativo)',intro:'Tre incontri. Una riserva di energia. Scegli quando estrarre e quale rotta affrontare.',isolated:'Salvataggio separato. Nessun premio al profilo principale.',energy:'Energia',score:'Punteggio',gold:'Oro',refunds:'Rimborsi',rotation:'Rotazione tra',next:'Prossimo',reserve:'Riserva',swap:'Scambia il pezzo in riserva',laser:'Laser',joker:'Joker',portal:'Portale aperto',extract:'Estrai',overrun:'Oltrelimite',carry:'Energia trasferibile',bonus:'Bonus',actions:'Lanci / gadget residui',shop:'Officina orbitale',route:'Seleziona rotta',enter:'Conferma salto',reroll:'Rigenera offerte',owned:'Equipaggiamento',empty:'Nessuna reliquia',buy:'Acquista',upgrade:'Potenzia',maintenance:'Manutenzione opzionale: fino a 2 cubi [1–2] oppure uno strato di muro.',complete:'Settore completato',lost:'Spedizione terminata',recap:'Riepilogo',total:'Punteggio totale',fragments:'Frammenti locali',spent:'Oro speso',gross:'Oro ottenuto',newRun:'Nuova spedizione',discard:'Eliminare il salvataggio sperimentale? Il profilo principale non sarà modificato.',recover:'Riprova il recupero',export:'Esporta salvataggio',error:'Azione non completata. Nessun nuovo comando finché il recupero non è riuscito.',manual:'Scegli gravità',up:'Su',down:'Giù',left:'Sinistra',right:'Destra',shield:'Recupero di emergenza',auto:'Estrazione obbligatoria',clearReward:'Premio estrazione',skip:'Nessun acquisto obbligatorio.',limit:'Limite prototipo: il boss conclude il settore; le ricompense restano locali.',lane:'Corsia',wall:'Muro',cell:'Cella',selectLaser:'Seleziona un blocco da distruggere',cancel:'Annulla',select:'Seleziona',transit:'Transito',shelter:'Rifugio',overload:'Sovraccarico',drift:'Deriva',kinetic:'Cinetica',photonic:'Fotonica',parallax:'Parallasse',gatekeeper:'Doganiere',entropic:'Entropica',petrifying:'Pietrificante',event_horizon:'Orizzonte degli Eventi',seismic:'Sismica',mutant:'Mutante',routeDetail:'Obiettivo / energia / oro base'},
    en:{title:'Reactor Expedition',prototype:'INTERNAL PROTOTYPE · P1–P3',home:'Classic game',start:'Start expedition',resume:'Resume expedition',seed:'Expedition seed (optional)',intro:'Three encounters. One energy reserve. Choose when to extract and which route to take.',isolated:'Separate save. No main-profile rewards.',energy:'Energy',score:'Score',gold:'Gold',refunds:'Refunds',rotation:'Rotate in',next:'Next',reserve:'Reserve',swap:'Swap reserved piece',laser:'Laser',joker:'Joker',portal:'Portal open',extract:'Extract',overrun:'Overrun',carry:'Transferable energy',bonus:'Bonus',actions:'Launches / gadgets left',shop:'Orbital workshop',route:'Select route',enter:'Confirm jump',reroll:'Refresh offers',owned:'Loadout',empty:'No relics',buy:'Buy',upgrade:'Upgrade',maintenance:'Optional maintenance: up to 2 [1–2] cubes or one wall layer.',complete:'Sector complete',lost:'Expedition ended',recap:'Recap',total:'Total score',fragments:'Local fragments',spent:'Gold spent',gross:'Gold earned',newRun:'New expedition',discard:'Delete the experimental save? Your main profile will not change.',recover:'Retry recovery',export:'Export save',error:'Action not completed. No new commands until recovery succeeds.',manual:'Choose gravity',up:'Up',down:'Down',left:'Left',right:'Right',shield:'Emergency recovery',auto:'Mandatory extraction',clearReward:'Extraction reward',skip:'No purchase required.',limit:'Prototype limit: boss ends the sector; rewards remain local.',lane:'Lane',wall:'Wall',cell:'Cell',selectLaser:'Select a block to destroy',cancel:'Cancel',select:'Select',transit:'Transit',shelter:'Shelter',overload:'Overload',drift:'Drift',kinetic:'Kinetic',photonic:'Photonic',parallax:'Parallax',gatekeeper:'Gatekeeper',entropic:'Entropic',petrifying:'Petrifying',event_horizon:'Event Horizon',seismic:'Seismic',mutant:'Mutant',routeDetail:'Target / energy / base gold'}
};
const relicNames={wormhole:['Wormhole','Wormhole'],big_bang:['Big Bang','Big Bang'],time_stasis:['Stasi Temporale','Time Stasis'],supernova:['Evolutore','Evolver'],ritual_sacrifice:['Sacrificio Rituale','Ritual Sacrifice'],unstable_core:['Detonatore','Detonator'],controlled_paradox:['Paradosso Controllato','Controlled Paradox'],phase_tuner:['Sintonizzatore di Fase','Phase Tuner'],modular_interface:['Interfaccia Modulare','Modular Interface'],quantum_infuser:['Infusore Quantico','Quantum Infuser'],phoenix:['Fenice','Phoenix'],apocalypse:['Apocalisse','Apocalypse'],eclipse:['Eclissi','Eclipse'],time_warp:['Dilatazione','Time Warp'],quake:['Terremoto','Quake'],entanglement:['Entanglement','Entanglement'],ballast:['Zavorra','Ballast'],sniper:['Cecchino','Sniper'],magnet:['Calamita','Magnet'],mirror:['Riflesso','Mirror'],superconduttore:['Superconduttore','Superconductor'],sbriciolatore:['Sbriciolatore','Wall Crusher'],overdrive:['Overdrive','Overdrive'],capitalist:['Capitalismo','Capitalism'],last_breath:['Ultimo Respiro','Last Breath'],architect:['Architetto','Architect'],resonance:['Risonanza','Resonance'],condensatore:['Condensatore','Capacitor'],metronomo:['Metronomo','Metronome'],cascade_amp:['Ampli Cascata','Cascade Amplifier'],thermal_core:['Cuore Termico','Thermal Core'],extreme_pressure:['Pressione Estrema','Extreme Pressure'],golden_contract:['Contratto Aureo','Golden Contract'],scavenger:['Cercatore','Scavenger'],bulldozer:['Schiacciasassi','Bulldozer'],assimilation:['Legge dell’Assimilazione','Law of Assimilation'],sequencer:['Sequenziatore','Sequencer'],diagonal:['Asse Diagonale','Diagonal Axis'],mobius_strip:['Nastro di Möbius','Möbius Strip'],discount:['Micro-Gravità','Micro-Gravity'],critical_mass:['Massa critica','Critical Mass'],permafrost:['Gelo perenne','Permafrost'],survey_coil:['Bobina di ricognizione','Survey Coil'],survey_tracker:['Tracciante','Survey Tracker'],parallax_recall:['Richiamo Parallax','Parallax Recall'],breach_bit:['Punta perforante','Breach Bit'],twin_drop:['Lancio gemello','Twin Drop'],precision_chuck:['Mandrino di precisione','Precision Chuck'],multiplier:['Catalizzatore','Catalyst'],recycler:['Riciclatore','Recycler'],gravity_bounce:['Rimbalzo gravitazionale','Gravity bounce'],combustion_engine:['Motore a combustione','Combustion engine'],temporal_echo:['Eco temporale','Temporal echo'],entropic_shield:['Scudo cinetico','Entropic shield'],giroscopio:['Giroscopio','Gyroscope'],slingshot:['Effetto fionda','Slingshot'],counterweight:['Contrappeso','Counterweight'],dimensional_pocket:['Tasca Dimensionale','Dimensional Pocket']};
const names=(id,lang)=>relicNames[id]?.[lang==='it'?0:1]??id;
function effect(id,lv,lang){
    const it=lang==='it';
    if(id==='temporal_echo')return it?'Ogni quarto lancio: rimborso del costo, max 4/fase ed entro il budget.':'Every fourth launch: refund its cost, max 4/phase and within budget.';
    if(id==='entropic_shield')return it?'Una volta per spedizione: recupero di emergenza e riapertura di una corsia, se possibile.':'Once per expedition: emergency recovery and reopen an entry if possible.';
    if(id==='twin_drop')return (it?'Secondo pezzo in corsia adiacente utile ogni ':'Second piece in a legal adjacent lane every ')+(lv===1?5:3)+(it?' lanci, un solo costo':' launches, one cost')+(lv===3?(it?' · +1 valore numerico':' · numeric value +1'):'');
    if(id==='precision_chuck')return (it?'Coppia dal pezzo richiamato: limite base ':'Recalled-piece pair: base limit ')+(1+lv)+(it?' · Calibro: +':' · Caliber: +')+lv+(it?' al limite del nucleo; cooldown del nucleo':' to core limit; core cooldown');
    if(id==='giroscopio')return lv===3?(it?'Scegli la direzione alla rotazione, anche invariata.':'Choose gravity direction on rotation, including unchanged.'):(it?'Previsione della rotazione.':'Rotation prediction.');
    if(id==='slingshot')return (it?'Fusioni in rotazione ×':'Rotation fusions ×')+(lv===1?3:5)+(lv===3?(it?' · gruppo 4+: rimborso 1, max 2/fase':' · group 4+: refund 1, max 2/phase'):'');
    if(id==='survey_coil')return it?'Promuove il pezzo del Faro fino al valore '+(lv+1)+' di un livello.':'Beacon piece +1 if value ≤ '+(lv+1)+'.';
    if(id==='survey_tracker')return '+'+(1+2*lv)+' G · '+(it?'cap per fase ':'phase cap ')+4*(1+2*lv);
    if(id==='parallax_recall')return it?'Copia in riserva il pezzo del Faro e scongela i vicini.':'Copy beacon piece to reserve and thaw neighbors.';
    if(id==='breach_bit')return it?'Un contatto primario con un muro ogni 3 lanci: −1 strato.':'One primary wall contact per 3 launches: −1 layer.';
    if(id==='discount')return it?'Fusioni con un cubo in meno per valori 1–'+lv+'.':'One fewer cube for fusions of values 1–'+lv+'.';
    if(id==='critical_mass')return (it?'Un cubo in più per fusione · ×':'One extra cube per fusion · ×')+(lv===1?2:3)+(lv===3?(it?' · promozione +2':' · +2 promotion'):'');
    if(id==='permafrost')return (it?'Fusioni con cubi congelati':'Frozen cubes can fuse')+(lv>=2?' · ×2':'')+(lv===3?(it?' · ricongela max 1 cubo/azione':' · refreeze max 1 cube/action'):'');
    if(id==='diagonal')return (it?'Connette i cubi in diagonale':'Connects diagonal cubes')+(lv>=2?(it?' · ×2 punteggio · oro extra max 20/fase':' · ×2 score · extra gold max 20/phase'):'')+(lv===3?(it?' · Calamita: raggio +2 su diagonale':' · Magnet: +2 range on diagonal'):'');
    if(id==='mobius_strip')return (it?'Connette i bordi opposti ':'Connects opposite edges ')+(lv===1?'X':'X/Y')+(lv===3?(it?' · fusione paradossale ×3 e danno muri':' · paradox fusion ×3 and wall damage'):'');
    if(id==='assimilation')return (it?'Fusioni miste con valore massimo 6–9, scarto ≤ ':'Mixed fusion max value 6–9, gap ≤ ')+(lv===1?1:2)+(it?' · ×0,5 punti':' · ×0.5 score')+(lv===3?(it?' · cubi 8+ schiacciano 1–2':' · 8+ crush 1–2'):'');
    if(id==='sequencer')return (it?'Scale consecutive fino a ':'Consecutive runs up to ')+(lv+2)+(it?' cubi · ×1,5/3/5 per lunghezza':' cubes · ×1.5/3/5 by length');
    if(id==='golden_contract')return '+'+[0,12,25,45][lv]+(it?' oro all’estrazione':' gold at extraction')+(lv===3?(it?' · +1 frammento':' · +1 fragment'):'');
    if(id==='scavenger')return (lv===1?'20%':'40%')+' · +'+(lv===3?15:5)+' G · '+(it?'cap per fase ':'phase cap ')+[0,20,35,45][lv]+(lv===3?(it?' · 10% frammento su successo':' · 10% fragment on success'):'');
    if(id==='bulldozer')return (it?'Muro distrutto +15 G':'Destroyed wall +15 G')+(lv>=2?' · +5 G/'+(it?'strato':'layer'):'')+' · '+(it?'cap ':'cap ')+[0,45,60,75][lv]+(lv===3?(it?' · genera cubo 1/2':' · spawn 1/2 cube'):'');
    if(id==='thermal_core')return (it?'Hotzone permanenti: ':'Permanent hotzones: ')+(lv===3?(it?'centro + angoli':'center + corners'):(it?'centro':'center'))+' · '+(it?'oro max ':'gold cap ')+[0,30,50,70][lv]+(lv>=2?' · 20 G '+(it?'al centro':'at center'):'');
    if(id==='extreme_pressure')return (it?'Oltre ':'Above ')+(lv===1?15:12)+(it?' celle: +':' cells: +')+[0,.5,.75,1][lv]+'×/'+(it?'cella':'cell')+' · max +'+[0,5,7.5,10][lv]+'×'+(lv===3?(it?' · 23+ celle: rimborso fino a 3/fase':' · 23+ cells: refund up to 3/phase'):'');
    if(id==='condensatore')return (it?'Fusione 4+: ':'Merge 4+: ')+(lv===1?'15%':'30%')+(it?' ricarica Joker, max ':' Joker recharge, max ')+(lv===1?1:2)+(it?'/fase':'/phase')+(lv===3?(it?' · 6+ garantito':' · 6+ guaranteed'):'');
    if(id==='metronomo')return (it?'Serie per lancio produttivo +':'Streak per productive launch +')+(lv===1?'0.4':'0.6')+'×'+(lv===3?(it?' · 1 protezione/fase':' · 1 shield/phase'):'');
    if(id==='cascade_amp')return (it?'Combo +':'Combo +')+(lv===1?2:3)+(it?' per ondata':' per wave')+(lv===3?(it?' · emette cubo 3 alla quinta ondata':' · emits value 3 on wave five'):'');
    if(id==='capitalist')return '+'+[0,.1,.2,.3][lv]+'×/'+(it?'40 oro iniziale':'40 starting gold')+' · max +'+[0,2,4,6][lv]+'×';
    if(id==='last_breath')return (it?'Energia iniziale ≤5: ×':'Starting energy ≤5: ×')+(lv===1?'1.5':'2')+(lv>=2?' · ≤3: ×'+(lv===2?'2.5':'3'):'')+(lv===3?' · E=1: ×4':'')+(it?' · solo lanci preportale':' · preportal launches only');
    if(id==='architect')return (it?'Angoli ×3':'Corners ×3')+(lv>=2?(it?' · bordi ×':' · edges ×')+(lv===2?'1.5':'2'):'')+(lv===3?(it?' · promozione angoli +3 totale':' · corner promotion +3 total'):'');
    if(id==='resonance')return (it?'Dalla terza ondata reale +':'From third actual wave +')+(lv===1?10:25)+' G · '+(it?'cap ':'cap ')+(lv===1?30:50)+(lv===3?(it?' · frammento in Hotzone':' · hotzone fragment'):'');
    if(id==='sbriciolatore')return (it?'Muri distrutti prima del portale: +':'Walls destroyed before portal: +')+[0,.1,.2,.3][lv]+'× · max +'+3*lv+'×'+(lv===3?(it?' · +500 punti, max 2/azione':' · +500 points, max 2/action'):'');
    if(id==='overdrive')return '×'+(lv===3?3:2)+(it?' per ':' for ')+(lv===1?3:5)+(it?' lanci dopo rotazione':' launches after rotation');
    if(id==='superconduttore')return (it?'Cap serie ×':'Streak cap ×')+(lv===1?5:8)+(lv===3?(it?' · 3 lanci produttivi al cap: cubo 10, max 1/fase':' · 3 productive launches at cap: value 10, max 1/phase'):'');
    if(id==='magnet')return (it?'Attrae cubi allineati: raggio ':'Pulls aligned cubes: range ')+(lv===1?2:3)+(lv===3?(it?' · danno adiacente ai muri':' · adjacent wall damage'):'');
    if(id==='mirror')return (it?'Fusione 4+: ':'Merge 4+: ')+(lv===1?1:2)+(it?' copie, max ':' clones, max ')+(lv===1?2:3)+(it?'/fase':'/phase')+(lv===3?(it?' · copia +1 livello extra':' · clone +1 extra level'):'');
    if(id==='ballast')return (it?'Cubi ≥':'Cubes ≥')+(lv===1?6:5)+(it?' scambiano con 1–2':' swap with 1–2')+(lv===3?(it?' · schiaccia 1, +1 valore (max10)':' · crush 1, +1 value (max10)'):'');
    if(id==='sniper')return (it?'Lancio 4+ celle e centro fusione: promuove 1–4':'4+ cell shot and fusion center: promotes 1–4')+(lv>=2?' · 3×3':'')+(lv===3?(it?' · ×3 su promossi, sigilla campi temporanei':' · ×3 promoted, seals temporary fields'):'');
    if(id==='quake')return (it?'Dopo rotazione reale: ':'After real rotation: ')+(lv===1?(it?'rimuove un cubo 1 sul fondo':'removes one bottom value 1'):lv===2?(it?'rimuove tutti i cubi 1 sul fondo':'removes all bottom value 1 cubes'):(it?'converte un muro sul fondo in 1':'converts one bottom wall to 1'));
    if(id==='entanglement')return (it?'Scambio portale: +1 valore (max10)':'Portal swap: +1 value (max10)')+(lv>=2?(it?' · fusione reale coppia uguale ×2':' · real equal-pair fusion ×2'):'')+(lv===3?(it?' · fino a due coppie':' · up to two pairs'):'');
    if(id==='time_warp')return (it?'Rotazione ogni ':'Rotation every ')+[5,6,8,8][lv]+(it?' lanci':' launches')+(lv===3?(it?' · Cinetica: 5':' · Kinetic: 5'):'');
    if(id==='eclipse')return (it?'Ogni ':'Every ')+eclipseInterval(lv)+(it?' lanci: ':' launches: ')+(lv===3?(it?'promuove il cubo minimo a 3':'promotes lowest cube to 3'):(it?'distrugge il cubo minimo, +500 punti':'destroys lowest cube, +500 points'));
    if(id==='phoenix')return [0,30,60,100][lv]+'% '+(it?'rinascita dei cubi fusi':'rebirth of consumed cubes')+' · '+(it?'cap ':'cap ')+[0,2,3,4][lv]+(it?'/fase':'/phase')+(lv===3?(it?' · 8+ intatti':' · 8+ unchanged'):'');
    if(id==='apocalypse')return (it?'Combo 6+: rimuove 1–2, max 2/fase':'Combo 6+: removes 1–2, max 2/phase')+(lv>=2?' · +2500 pt':'')+(lv===3?(it?' · scongela e sigilla campi temporanei':' · thaws and seals temporary fields'):'');
    if(id==='phase_tuner')return '+'+(lv===1?1:2)+(it?' cariche Laser/fase':' Laser charges/phase')+(lv===3?(it?' · 3 fusioni valore 4+: ricarica, max 2/fase':' · 3 value 4+ merges: recharge, max 2/phase'):'');
    if(id==='modular_interface')return '+'+[0,2,3,4][lv]+(it?' slot normali (incluso sé), cap 10':' normal slots (including itself), cap 10');
    if(id==='quantum_infuser')return lv===1?'8% [5]':lv===2?'6% [5] · 4% [6]':'6% [5] · 4% [6] · 2% [7]';
    if(id==='unstable_core')return it?'Area 3×3: distrugge 1–4, danno 1 strato ai muri. 2 usi/fase, cooldown 2 rotazioni reali.':'3×3 blast: removes 1–4, damages one wall layer. 2 uses/phase, cooldown 2 real rotations.';
    if(id==='controlled_paradox')return it?'Nebulosa +1 (max 10), buchi neri assorbono solo muri.':'Nebula +1 (max 10), black holes absorb walls only.';
    if(id==='supernova')return it?'Una volta per run: +1 a tutti i cubi numerati, max 10.':'Once per run: +1 to all numbered cubes, max 10.';
    if(id==='ritual_sacrifice')return it?'Dopo ogni rotazione reale: sacrifica il cubo minimo, promuove adiacenti 1–6.':'After each real rotation: sacrifice lowest cube, promote adjacent 1–6.';
    if(id==='wormhole')return it?'Scambia due blocchi occupati, una volta per fase.':'Swap two occupied blocks, once per phase.';
    if(id==='big_bang')return it?'Rimescola le posizioni occupate, una volta per fase.':'Shuffle occupied positions, once per phase.';
    if(id==='time_stasis')return it?'Sospende il timer di rotazione per 5 lanci, una volta per fase.':'Pause rotation timer for 5 launches, once per phase.';
    if(id==='multiplier')return (it?'Moltiplicatore base ':'Base multiplier ')+'×'+(1+.5*lv)+(lv===3?(it?' · +500 punti per muro distrutto da fusione':' · +500 points per wall destroyed by fusion'):'');
    if(id==='recycler')return [0,25,50,100][lv]+'% '+(it?'rimborso da fusione al bordo':'edge fusion refund')+' · '+[0,3,4,5][lv]+' / '+(it?'fase':'phase');
    if(id==='gravity_bounce')return [0,30,60,100][lv]+'% '+(it?'rimborso con caduta ≥4 celle':'refund on drop ≥4 cells')+' · '+[0,2,3,4][lv]+' / '+(it?'fase':'phase')+(lv===3?' · +10 '+(it?'oro max 2 volte':'gold max twice'):'');
    if(id==='combustion_engine')return (lv===3?'+2':'+1')+' '+(it?'energia da fusione di almeno 3 cubi':'energy on fusion of at least 3 cubes')+' ['+(lv===1?'1':'1–2')+'] · '+[0,3,4,5][lv]+' / '+(it?'fase':'phase')+(lv===3?(it?' · distruzione muro limitata':' · bounded wall destruction'):'');
    if(id==='counterweight')return it?'Fusione immediata del pezzo richiamato: copia in riserva fino a ['+(2+lv)+'].':'Immediate recalled-piece fusion copies to reserve up to ['+(2+lv)+'].';
    if(id==='dimensional_pocket')return [0,30,60,100][lv]+'% '+(it?'crescita della riserva per lancio':'reserve growth per launch')+' · '+(it?'cap':'cap')+' ['+[0,6,8,10][lv]+']'+(lv===3?' · +15 G ×2 / '+(it?'fase':'phase'):'');
    return '';
}
const routeNotes={
    transit:['Percorso neutro. Conserva la flessibilità della build.','Neutral route. Preserve build flexibility.'],
    shelter:['Obiettivo −5%, +3 energia entro il cap; premio base 65%.','Target −5%, +3 energy within cap; 65% base reward.'],
    overload:['Obiettivo +12%. Bonus rischio +45% dell’oro base (max 45); +15 per una fusione da almeno 4.','Target +12%. Risk bonus +45% base gold (max 45); +15 for a fusion of at least 4.'],
    drift:['Prima rotazione naturale: scegli +90° o −90° se non sovrascritta da nucleo/reliquia. Due rotazioni produttive per il bonus.','First natural turn: choose +90° or −90° unless overridden by core/relic. Two productive turns for the bonus.'],
    event_horizon:['Buco nero centrale permanente; assorbe i pezzi non protetti.','Permanent central black hole; absorbs unprotected pieces.'],
    seismic:['Ogni tre lanci un cubo mobile può spostarsi in una cella adiacente libera.','Every three launches a movable cube may shift to a free adjacent cell.'],
    mutant:['A ogni rotazione effettiva un cubo di valore massimo perde un livello.','On each real rotation a highest-value cube loses one level.'],
    entropic:['Il prossimo pezzo è nascosto; riserva bloccata.','Next piece hidden; reserve locked.'],
    petrifying:['Un muro si forma a ogni rotazione effettiva, se esiste una cella sicura. Nessun muro aggiunto all’ingresso.','A wall forms on each real rotation when a safe cell exists. No new entry wall.'],
    parallax:['Cattura il faro ogni ciclo di tre lanci; un ultimo lancio mancato congela il pezzo (max 2).','Capture the beacon each three-launch cycle; a final missed launch freezes its piece (max 2).'],
    gatekeeper:['Una serranda cambia corsia ogni due lanci, senza chiudere l’ultimo ingresso utile.','A shutter changes lane every two launches, without closing the last usable entry.'],
    kinetic:['Rotazione ogni 2 lanci; +10 oro per due rotazioni produttive.','Rotation every 2 launches; +10 gold for two productive rotations.'],
    photonic:['Fusioni ×3, budget ridotto; +10 oro estraendo con almeno 2 energia.','Fusions ×3, reduced energy; +10 gold for extracting with at least 2 energy.']
};
const art={transit:transitArt,shelter:shelterArt,overload:overloadArt,drift:driftArt};
const routeKey=r=>r?.anomalyId??r?.type;
const routePosition=(n,i)=>n>4?{x:20+i%3*30,y:n>6?34+Math.floor(i/3)*27:49+Math.floor(i/3)*36}:{x:n===2?30+i*46:n===4?13+i*25:20+i*32,y:72};
const number=(n,lang='it')=>Number(n).toLocaleString(lang==='it'?'it-IT':'en-US');
function Piece({value,frozen=false,field}){
    return <BlockVisual value={value} frozen={frozen} field={field}/>;
}
function Metric({label,value,detail,id}){
    return <div className="rx-metric"><span>{label}</span><strong data-rx={id}>{value}</strong>{detail&&<div className="rx-metric-detail">{detail}</div>}</div>;
}
function Meter({value,max}){
    return <div className="rx-meter" aria-hidden="true"><i style={{width:Math.min(100,100*value/max)+'%'}}/></div>;
}
function Board({snapshot,mode,wormSource,disabled,onLane,onCell,t,feedback,motion,onMotionEnd}){
    const b=snapshot.board,targeting=mode==='laser'||mode==='blast'||mode==='wormhole';
    const [aim,setAim]=useState(null),[target,setTarget]=useState(null);
    const phase=snapshot.encounter.contract.phase,plan=reactorLanePlan(b,snapshot.seed,phase,snapshot.relics);
    const blockedLane=i=>!legalReactorLane(b,snapshot.seed,phase,i,snapshot.relics);
    const beaconHit=plan.beacon!==null&&!plan.claimed?predictLandingCell(b.blocks,b.angle,plan.beacon,absorbingHoles(b.fields,snapshot.relics,1)):null;
    const pad=beaconHit?mapBoardToVisualCoords(beaconHit.r,beaconHit.c,b.angle):null;
    const gateName=t.cell==='Cella'?'Saracinesca':'Gate',beaconName=t.cell==='Cella'?'Faro':'Beacon';
    const planned=aim!==null&&!disabled&&!targeting&&!blockedLane(aim)&&(reserveAvailable(snapshot.encounter.contract.anomalyId)||mode==='joker')?planSpecialLaunch(snapshot,aim,mode==='joker'):null;
    const landings=(planned?.shots??[]).map(q=>mapBoardToVisualCoords(q.path.r,q.path.c,b.angle));
    const landing=landings[0];
    const displayed=new Map(b.blocks.map(x=>{const p=mapBoardToVisualCoords(x.r,x.c,b.angle);return [p.r*5+p.c,x];}));
    return <div className="rx-board-wrap qdrop-board game-interaction-zone">
        <div className="rx-lanes qdrop-launch-rail">{Array.from({length:5},(_,i)=><button key={i} className="rx-lane qdrop-launch-key" data-aimed={aim===i} data-blocked={blockedLane(i)} data-rx-lane={i} data-rx-gated={plan.gate===i||undefined} data-rx-beacon={plan.beacon===i&&!plan.claimed||undefined} disabled={disabled||targeting||blockedLane(i)} onPointerEnter={()=>setAim(i)} onPointerLeave={()=>setAim(null)} onFocus={()=>setAim(i)} onBlur={()=>setAim(null)} onClick={()=>{setAim(null);onLane(i);}} aria-label={t.lane+' '+(i+1)+(plan.gate===i?' · '+gateName:plan.beacon===i&&!plan.claimed?' · '+beaconName:'')}><span className="qdrop-launch-mark"><span>{i+1}</span>{blockedLane(i)?<LockKeyhole size={12}/>:<ChevronDown size={15}/>}</span></button>)}</div>
        <div className="rx-bezel qdrop-board-bezel" data-imminent={b.rotationRemaining<=1} data-anomaly={snapshot.encounter.contract.anomalyId??undefined} data-targeting={targeting}><div className="qdrop-board-window"><div className="rx-grid qdrop-wells" data-rx-board data-angle={b.angle} data-motion-active={Boolean(motion)||undefined}>{Array.from({length:25},(_,i)=>{
            const x=displayed.get(i),p=mapVisualToBoardCoords(i%5,Math.floor(i/5),b.angle);
            const shutter=i<5&&plan.gate===i,beacon=pad&&pad.r*5+pad.c===i;
            const field=b.fields.find(f=>f.r===p.r&&f.c===p.c)?.type;
            const fieldLabel=({hotzone:['Cella termica ×5','Thermal cell ×5'],stasis:['Stasi: fusione bloccata','Stasis: fusion blocked'],nebula:['Nebulosa: mutazione','Nebula: mutation'],corrosive:['Corrosione','Corrosion'],blackhole:['Buco nero: assorbimento','Black hole: absorption'],prism:['Prisma: scissione','Prism: split'],repulsor:['Repulsore: deviazione','Repulsor: deflection'],whitehole:['Buco bianco: emissione alla rotazione','White hole: emission on rotation']}[field]??['',''])[t.cell==='Cella'?0:1];
            return <button key={i} type="button" className="rx-cell qdrop-well" data-field={field} data-impact={x&&feedback?.changedIds.includes(x.id)?"fusion":x&&feedback?.launchId===x.id?"launch":undefined} data-landing={landing&&landing.r*5+landing.c===i?true:undefined} data-rx-cell={i} aria-pressed={mode==='wormhole'?x?.id===wormSource:undefined} data-value={x?.val??''} disabled={disabled||(targeting?(mode==='blast'?!blastTargets(b.blocks,p.r,p.c).length:!x||mode==='wormhole'&&wormSource!==null&&x.id!==wormSource&&!wormholePair(b.blocks,b.fields,wormSource,x.id)):blockedLane(i%5))} tabIndex={targeting?0:-1} onPointerEnter={()=>{if(targeting)setTarget(i);else setAim(i%5);}} onFocus={()=>{if(targeting)setTarget(i);}} onPointerLeave={()=>{setAim(null);setTarget(null);}} onClick={()=>{setAim(null);if(targeting)onCell(p);else onLane(i%5);}} aria-label={t.cell+' '+(i+1)+(x?' · '+(x.val<0?t.wall:x.val):'')+(fieldLabel?' · '+fieldLabel:'')+(shutter?' · '+gateName:beacon?' · '+beaconName:'')}>{!motion&&shutter&&<span className="qdrop-gate-shutter"/>}{!motion&&beacon&&<span className="qdrop-beacon-pad"/>}{field&&!motion&&<HazardVisual type={field} covered={Boolean(x)} contactId={x?.id}/>}{x?<span className="rx-piece-wrap" key={x.id+(feedback?.changedIds.includes(x.id)?':'+feedback.revision:'')}><Piece value={x.val} frozen={x.isFrozen} field={field}/></span>:null}</button>;
        })}{!motion&&!disabled&&<div className="rx-original-aim qdrop-board-input" data-joker={mode==='joker'} data-targeting={targeting} aria-hidden="true">{landings.map((cell,i)=><div key={i} data-rx-shot-preview={i}><div className="qdrop-launch-trace" style={{'--aim-col':cell.c,'--aim-row':cell.r}}/><div className="qdrop-landing-cell" style={{'--aim-col':cell.c,'--aim-row':cell.r}}><span className="qdrop-aim-frame"><b>{mode==='joker'?'◇':predictedSignalValue(snapshot,planned.shots[i],planned.value,i)}</b></span></div></div>)}{mode==='wormhole'&&wormSource!==null&&[...displayed].filter(([,x])=>x.id===wormSource).map(([i])=><div key={'worm-'+i} className="qdrop-target-cell" data-rx-worm-source style={{'--aim-col':i%5,'--aim-row':Math.floor(i/5)}}/>)}{targeting&&target!==null&&Array.from({length:25},(_,i)=>i).filter(i=>mode==='blast'?Math.abs(i%5-target%5)<=1&&Math.abs(Math.floor(i/5)-Math.floor(target/5))<=1:i===target).map(i=><div key={i} className="qdrop-target-cell" style={{'--aim-col':i%5,'--aim-row':Math.floor(i/5)}}/>)}</div>}{motion&&<ReactorMotionLayer key={motion.revision} steps={motion.steps} onFinish={onMotionEnd}/>}</div></div></div>
    </div>;
}
export default function ReactorPreview(){
    const [rt]=useState(()=>createReactorRuntime(window.localStorage));
    const [saved,setSaved]=useState(()=>readDraft(window.localStorage));
    const [profileRead,setProfileRead]=useState(()=>readReactorProfile(window.localStorage));
    const [configuration,setConfiguration]=useState(()=>profileRead.profile?.selectedConfiguration??'core_standard:equilibrium');
    const [profileNotice,setProfileNotice]=useState(null);
    const [progress,setProgress]=useState(()=>readReactorProgress(window.localStorage));
    const [receiptError,setReceiptError]=useState(null);
    const [researchOpen,setResearchOpen]=useState(false);
    const [metaResearch,setMetaResearch]=useState(()=>readMetaResearch(window.localStorage));
    const [preparation,setPreparation]=useState('none');
    const [snapshot,setSnapshot]=useState(null),[lang,setLang]=useState('it'),[seed,setSeed]=useState(''),[mode,setMode]=useState(null);
    const [wormSource,setWormSource]=useState(null);
    const [error,setError]=useState(null),[selected,setSelected]=useState(null),[maintenance,setMaintenance]=useState([]);
    const [feedback,setFeedback]=useState(null);
    const [motion,setMotion]=useState(null),[motionMode,setMotionMode]=useState('standard'),[sound,setSound]=useState(false);
    const endMotion=useCallback(()=>setMotion(null),[]);
    const reducedMotion=useReducedMotion();
    const [pageHidden,setPageHidden]=useState(()=>document.hidden);
    const showEffects=motionMode!=='off'&&!reducedMotion&&!pageHidden;
    const [exhibit,setExhibit]=useState(null);
    const [atlasOpen,setAtlasOpen]=useState(false);
    const guard=useRef(false);
    const t=strings[lang];
    const project=snapshot?rt.project():null;
    const e=snapshot?.encounter,b=snapshot?.board,p=e?.portal,holdAvailable=reserveAvailable(e?.contract.anomalyId);
    const home=import.meta.env.BASE_URL;
    function refresh(result,silent){
        let final=result,frames=rt.readFeedback()?[rt.readFeedback()]:[];
        // Domain status requests mandatory administrative actions; they use
        // their own staged journal command and no extra launch.
        for(let i=0;i<2&&final.ok;i++){
            const s=rt.read(),status=s?.encounter.status;
            if(!['shield','extract'].includes(status))break;
            final=rt.dispatch({kind:status==='shield'?'shield':'extract'},s.revision);
            if(rt.readFeedback())frames.push(rt.readFeedback());
        }
        const committed=final.ok&&frames.length?{...frames[0],revision:frames.at(-1).revision,
            extracted:frames.some(f=>f.extracted),reward:frames.reduce((n,f)=>n+f.reward,0),shield:frames.some(f=>f.shield)}:null;
        setFeedback(committed);
        const status=rt.read()?.encounter.status;
        const steps=!silent&&committed&&['playing','portal'].includes(status)&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches?
            motionPlan(committed.motion,motionMode):[];
        setMotion(steps.length?{steps,revision:committed.revision}:null);
        if(!silent&&sound&&committed&&!document.hidden){
            try{
                if(committed.kind==='enter')sfx.playAtlasJump(rt.read().encounter.contract.type,400);
                else sfx.atlasCue(reactorCue(committed));
            }catch{/* Audio is optional; never affect the committed game. */}
        }
        if(final.ok&&rt.read()?.encounter.status!=='shop')setAtlasOpen(false);
        setSnapshot(rt.read());
        setSaved(readDraft(window.localStorage));
        setError(final.ok||final.error==='rotation-required'?null:final.error);
        setMode(null);setWormSource(null);
    }
    function run(fn,silent=false){
        if(guard.current||motion)return;
        guard.current=true;
        if(sound&&!silent){try{sfx.init();}catch{/* optional */}}
        try{refresh(fn(),silent);}catch{setError('runtime-error');}
        finally{guard.current=false;}
    }
    function toggleMode(next){setWormSource(null);setMode(mode===next?null:next);}
    function dispatch(command){if(!snapshot||error)return;run(()=>rt.dispatch(command,snapshot.revision));}
    function start(curated=false){
        const actualSeed=seed.trim()||generateRandomSeed();
        if(!curated){run(()=>rt.initialize({runId:'rx-'+crypto.randomUUID(),seed:actualSeed}));return;}
        const prepared=prepareProfileRun(window.localStorage,{seed:actualSeed,configurationId:configuration,preparation});
        setProfileRead(prepared.read);setProfileNotice(prepared.ok?null:prepared.error);
        if(!prepared.ok)return;
        run(()=>rt.initialize({runId:'rx-'+crypto.randomUUID(),seed:actualSeed,...prepared.options,atlasMode:'seeded-v1',progressionMode:seed.trim()?'practice':'random'}));
    }
    function discard(){
        const discardReceipt=receipt??(saved.ok?terminalReceipt(saved.snapshot):null);
        const unclaimed=discardReceipt&&receiptClaimState(readReactorProgress(window.localStorage),discardReceipt)!=='claimed';
        if(!window.confirm(unclaimed?(lang==='it'?'Abbandonare il salvataggio senza riscuotere la ricompensa V2?':'Discard this save without claiming the V2 reward?'):t.discard))return;
        try{
            const raw=window.localStorage.getItem(DRAFT_KEY);
            if(raw!==saved.raw){setError('stale-draft');return;}
            window.localStorage.removeItem(DRAFT_KEY);window.location.reload();
        }catch{setError('storage-write');}
    }
    function exportSave(){
        const raw=window.localStorage.getItem(DRAFT_KEY);
        if(raw===null)return;
        const href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
        const a=document.createElement('a');a.href=href;a.download='qdrop-reactor-draft.json';a.click();URL.revokeObjectURL(href);
    }
    const profile=profileRead.profile,profileWords=lang==='it'?profileIt:profileEn,selectedConfig=profile?.configurations.find(c=>c.id===configuration);
    const configLabel=c=>(profileWords['core.'+c.coreId+'.name']??c.coreId)+' · '+(profileWords['config.'+c.name+'.name']??c.name);
    const masteryRecord=selectedConfig&&profile?.masteryV2?.records[selectedConfig.coreId];
    const metricName=key=>({fusions:lang==='it'?'Fusioni':'Fusions',precisionFusions:lang==='it'?'Fusioni di precisione':'Precision fusions',beaconCaptures:lang==='it'?'Fari catturati':'Beacon captures',wallsDestroyed:lang==='it'?'Muri distrutti':'Walls destroyed',productiveRotations:lang==='it'?'Rotazioni produttive':'Productive rotations',validPurchases:lang==='it'?'Acquisti distinti':'Distinct purchases'}[key]??key);
    const blocked=Boolean(error||snapshot?.pending||motion);
    const terminal=project?.sliceComplete||e?.status==='gameover';
    const rareDraft=project?.rareDraft,choosingRare=Boolean(rareDraft?.offers.length);
    const receipt=terminal&&!choosingRare&&snapshot?terminalReceipt(snapshot):null;
    const receiptState=receiptClaimState(progress,receipt),claimed=receiptState==='claimed';
    const newMasteryRewards=receiptState==='pending'&&progress.ok?previewMasteryRewards(progress.receipts,receipt):[];
    const [claimCelebration,setClaimCelebration]=useState([]);
    function claimProgress(){
        if(!receipt||claimed||receiptState==='conflict')return;
        const result=claimTerminalReceipt(window.localStorage,{runId:receipt.runId,revision:receipt.revision});
        if(result.ok&&!result.replayed)setClaimCelebration(newMasteryRewards);
        setReceiptError(result.ok?null:result.error);setProgress(readReactorProgress(window.localStorage));setProfileRead(readReactorProfile(window.localStorage));setMetaResearch(readMetaResearch(window.localStorage));
    }
    useEffect(()=>{
        function refreshArchive(ev){if(!ev||ev.key===null||ev.key?.startsWith(RECEIPT_PREFIX)||ev.key==='qdrop_reactor_research_v1'||ev.key==='qdrop_meta_save'){setProgress(readReactorProgress(window.localStorage));setMetaResearch(readMetaResearch(window.localStorage));setProfileRead(readReactorProfile(window.localStorage));}}
        window.addEventListener('storage',refreshArchive);
        const focus=()=>refreshArchive();window.addEventListener('focus',focus);
        return ()=>{window.removeEventListener('storage',refreshArchive);window.removeEventListener('focus',focus);};
    },[]);
    const shop=project?.shop;
    const displayedOffer=shop?.offers.find(o=>o.id===exhibit)??shop?.offers.find(o=>o.available)??shop?.offers[0];
    const routes=project?.routeOffers??[];
    const chosen=routes.find(r=>routeKey(r)===selected)??routes[0];
    const selectedMaintenance=chosen?.type==='shelter'?maintenance:[];
    function toggleMaintenance(x){
        if(selectedMaintenance.includes(x.id)){setMaintenance(selectedMaintenance.filter(id=>id!==x.id));return;}
        if(x.val<0)setMaintenance([x.id]);
        else setMaintenance([...selectedMaintenance.filter(id=>b.blocks.find(z=>z.id===id)?.val>0),x.id].slice(-2));
    }
    useEffect(()=>{
        function keydown(ev){
            if(ev.repeat||ev.ctrlKey||ev.altKey||ev.metaKey||ev.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;
            if(ev.key==='Escape'){
                setMode(null);setWormSource(null);return;
            }
            if(/^[1-5]$/.test(ev.key)){
                const lane=document.querySelector('[data-rx-lane="'+(Number(ev.key)-1)+'"]');
                if(lane&&!lane.disabled){ev.preventDefault();lane.click();}
            }
            if(ev.key.toLowerCase()==='r'){
                const control=document.querySelector('[data-rx-reserve]');
                if(control&&!control.disabled){ev.preventDefault();control.click();}
            }
        }
        window.addEventListener('keydown',keydown);
        return ()=>window.removeEventListener('keydown',keydown);
    },[]);
    useEffect(()=>{
        const stop=()=>{setPageHidden(document.hidden);if(document.hidden){sfx.stopAtlasCue();endMotion();}};
        document.addEventListener('visibilitychange',stop);
        return ()=>{document.removeEventListener('visibilitychange',stop);sfx.stopAtlasCue();};
    },[endMotion]);
    return <main className="rx-app qdrop-app" data-rx-motion={motionMode} data-sector-theme="fracture" data-scene={snapshot&& !terminal&&!shop?"playing":undefined} data-vfx={showEffects?"on":"off"} data-page-hidden={pageHidden} lang={lang} data-rx-phase={project?.phase??0} data-rx-revision={snapshot?.revision??0} data-rx-status={e?.status??"start"} data-rx-theme={e?.contract.anomalyId??e?.contract.type??"transit"} data-rx-screen={!snapshot?'start':choosingRare?'draft':terminal?'recap':shop?(atlasOpen?'atlas':'shop'):'playing'}>
        <div className="qdrop-room" aria-hidden="true"/>{showEffects&&snapshot&&!terminal&&!shop&&e.contract.anomalyId&&<Suspense fallback={null}><AmbientParticles/></Suspense>}<div className="rx-shell">
            <header className="rx-header"><GameBrand className="rx-brand"/><div><h1>{t.title}</h1><p>{t.prototype}</p></div><div className="rx-header-actions"><button onClick={()=>setLang(lang==='it'?'en':'it')} aria-label="Language">{lang.toUpperCase()}</button><a href={home}>{t.home}</a></div></header>
            {error&&<aside className="rx-alert" role="alert">{t.error} <code>{error}</code><button onClick={()=>run(()=>rt.restore(),true)}>{t.recover}</button><button onClick={exportSave}>{t.export}</button></aside>}
            {!snapshot&&researchOpen?<ResearchObservatory lang={lang} names={names} effect={effect} close={()=>{setResearchOpen(false);setMetaResearch(readMetaResearch(window.localStorage));setProgress(readReactorProgress(window.localStorage));}}/>:!snapshot?<section className="rx-panel rx-start">
                <div className="rx-emblem" aria-hidden="true"><img src={transitArt} alt=""/></div><h2>{t.intro}</h2><p>{t.isolated}</p>
                {saved.error==='missing'?<><label htmlFor="rx-seed">{t.seed}</label><input id="rx-seed" value={seed} onChange={ev=>setSeed(ev.target.value)} maxLength={120}/><button className="rx-primary" data-rx-start onClick={()=>start()}>{t.start}</button><div className="rx-profile-preparation" data-rx-profile-status={profileRead.status}><h3>{lang==='it'?'Preparazione · Ricerca':'Preparation · Research'}</h3>{profile?<><div className="rx-profile-summary"><span>{profileRead.status==='ready'?(lang==='it'?'Profilo V1 riconosciuto':'V1 profile recognized'):(lang==='it'?'Nuovo profilo':'New profile')}</span><strong data-rx-research-count={metaResearch.ok?metaResearch.owned.filter(id=>!preparationFor(id)).length:profile.unlockedRelics.length}>{metaResearch.ok?metaResearch.owned.filter(id=>!preparationFor(id)).length:profile.unlockedRelics.length} {lang==='it'?'ricerche':'research unlocks'}</strong></div><label htmlFor="rx-configuration">{lang==='it'?'Nucleo e specializzazione':'Core and specialization'}</label><select id="rx-configuration" data-rx-configuration value={configuration} onChange={ev=>{setConfiguration(ev.target.value);setProfileNotice(null);}}>{profile.configurations.map(c=><option key={c.id} value={c.id} disabled={!c.available}>{configLabel(c)}{!c.available?(c.lockedCore?(lang==='it'?' · Nucleo bloccato':' · Core locked'):' · '+(lang==='it'?'Maestria ':'Mastery ')+['','I','II','III'][c.requiredMastery]):''}</option>)}</select>{selectedConfig&&<div className="rx-profile-core"><EntityVisual id={selectedConfig.artKey}/><div><strong>{configLabel(selectedConfig)}</strong><small>{profileWords['mastery.rank_'+selectedConfig.rank]} · {profile.fragments} {lang==='it'?'frammenti V1':'V1 fragments'}</small></div></div>}{masteryRecord&&<section className="rx-mastery-deck" data-rx-mastery><header><small>{lang==='it'?'ARCHIVIO / MAESTRIA V2':'ARCHIVE / V2 MASTERY'}</small><strong>{lang==='it'?'Rango V2':'V2 rank'} · {['—','I','II'][masteryRecord.rank]}</strong></header><div className="rx-mastery-ranks">{[1,2,3].map(tier=><div key={tier} data-earned={selectedConfig.rank>=tier}><MasteryBadge level={selectedConfig.rank>=tier?tier:0}/><b>{['','I','II','III'][tier]}</b><small>{tier===3?(selectedConfig.rank===3?(lang==='it'?'Ereditato':'Inherited'):(lang==='it'?'Fase 6':'Phase 6')):masteryRecord.rewardRank>=tier?(lang==='it'?'Premio acquisito':'Reward earned'):'+'+(tier===1?5:10)+' ◇'}</small></div>)}</div><div className="rx-mastery-track"><span>{lang==='it'?'Concludi il primo settore':'Clear the first sector'}</span><b>{masteryRecord.bestPhase}/3</b><i style={{'--mastery-progress':Math.min(100,masteryRecord.bestPhase/3*100)+'%'}}/></div><div className="rx-mastery-track"><span>{metricName(masteryRecord.metric)}</span><b>{masteryRecord.lifetime}/{masteryRecord.target}</b><i style={{'--mastery-progress':Math.min(100,masteryRecord.lifetime/masteryRecord.target*100)+'%'}}/></div><small>{lang==='it'?'Il rango II apre una specializzazione. Rango III V2: prova alla fase 6, non ancora disponibile.':'Rank II unlocks a specialization. V2 rank III: phase 6 proof, not yet available.'}</small><div className="rx-mastery-cores"><span>{lang==='it'?'Nuclei distinti con settore concluso':'Distinct cores with sector clear'} · {profile.masteryV2.clearedCoreCount}/3</span>{Object.entries(CORE_CLEAR_REQUIREMENTS).map(([id,n])=><div key={id} data-owned={profile.unlockedCores.includes(id)}><EntityVisual id={id}/><small>{profileWords['core.'+id+'.name']??id}</small><b>{profile.unlockedCores.includes(id)?(lang==='it'?'Sbloccato':'Unlocked'):n+' '+(lang==='it'?'nuclei':'cores')}</b></div>)}</div></section>}<p>{lang==='it'?'Sblocchi V1 in sola lettura; vecchi potenziamenti non ancora convertiti.':'V1 unlocks read-only; legacy upgrades not yet converted.'}</p><fieldset className="rx-preparation-choice"><legend>{lang==='it'?'Protocollo di partenza · uno solo':'Starting protocol · choose one'}</legend><select data-rx-preparation aria-label={lang==='it'?'Protocollo di partenza':'Starting protocol'} value={preparation} onChange={ev=>setPreparation(ev.target.value)}><option value="none">{lang==='it'?'Nessun protocollo':'No protocol'}</option>{PREPARATIONS.map(p=><option key={p.id} value={p.id} disabled={!metaResearch.ok||!metaResearch.protocols.includes(p.id)}>{p[lang]} · {p.energy?'+'+p.energy+' E':'+'+p.gold+' G'}{!metaResearch.ok||!metaResearch.protocols.includes(p.id)?(lang==='it'?' · Bloccato':' · Locked'):''}</option>)}</select><small>{lang==='it'?'Effetto soltanto all’avvio della spedizione.':'Effect only at expedition start.'}</small></fieldset><div className="rx-profile-summary"><span>{lang==='it'?'Archivio V2 sperimentale':'Experimental V2 archive'}</span><strong data-rx-meta-fragments>{metaResearch.ok?metaResearch.balance:'—'} {lang==='it'?'frammenti disponibili':'available fragments'}</strong></div><p>{lang==='it'?'Seed vuoto: progressione V2. Seed manuale: allenamento senza premi permanenti.':'Empty seed: V2 progression. Manual seed: practice, no permanent rewards.'}</p>{progress.ok&&selectedConfig&&progress.records[selectedConfig.id]&&<div className="rx-profile-summary" data-rx-config-record><span>{progress.records[selectedConfig.id].runs} {lang==='it'?'spedizioni':'runs'} · {progress.records[selectedConfig.id].sectorClears} {lang==='it'?'settori conclusi':'sector clears'}</span><strong>{lang==='it'?'Record':'Best'}: {number(progress.records[selectedConfig.id].bestScore,lang)}</strong></div>}</>:<p role="status">{lang==='it'?'Profilo non leggibile: il gioco classico resta intatto.':'Profile unreadable: Classic remains untouched.'}</p>}{profileNotice&&<p role="status">{lang==='it'?'Profilo cambiato o configurazione non disponibile. Rivedi la selezione.':'Profile changed or configuration unavailable. Review selection.'}</p>}<button type="button" className="rx-observatory-entry qdrop-button" data-rx-research-open onClick={()=>setResearchOpen(true)}><img src={researchEmblem} alt=""/><span>{lang==='it'?'Osservatorio quantico':'Quantum observatory'}<small>{lang==='it'?'Costellazioni e ricerca permanente':'Constellations and permanent research'}</small></span><ChevronDown size={16}/></button><button type="button" className="qdrop-button" data-rx-research-start disabled={!selectedConfig?.available} onClick={()=>start(true)}>{lang==='it'?'Prototipo · Catalogo ricerca':'Prototype · Research catalog'}</button></div></>:
                <>{saved.ok?<button className="rx-primary" data-rx-resume onClick={()=>run(()=>rt.restore(),true)}>{t.resume}</button>:<p role="alert">{saved.error}</p>}<button onClick={discard}>{t.newRun}</button><button onClick={exportSave}>{t.export}</button></>}
            </section>:<>
            <nav className="rx-progress" aria-label="Expedition progress">{[1,2,3].map(i=><span key={i} data-state={i<project.phase||terminal&&project.sliceComplete?'done':i===project.phase?'current':'future'}>0{i}<i/></span>)}</nav>
            <div className="rx-metrics"><Metric label={t.energy} value={e.energy.current+' / '+e.energy.start} id="energy" detail={<Meter value={e.energy.current} max={e.energy.start}/>}/><Metric label={t.score} value={number(e.score,lang)} id="score" detail={<><span className="rx-target">/ {number(e.contract.target,lang)}</span><Meter value={e.score} max={e.contract.target}/></>}/><Metric label={t.gold} value={number(project.wallet,lang)} id="gold"/></div>
            {feedback&&(feedback.extracted||feedback.shield||feedback.kind==='enter')&&<div className="rx-event-strip" data-rx-event={feedback.kind} data-rx-feedback={feedback.revision} key={feedback.revision} role="status">{feedback.extracted?<><strong>{lang==='it'?'ESTRAZIONE CONFERMATA':'EXTRACTION CONFIRMED'}</strong><span>+{feedback.reward} G</span></>:feedback.shield?<strong>{t.shield}</strong>:<strong>{lang==='it'?'SALTO COMPLETATO':'JUMP COMPLETE'}</strong>}</div>}
            {choosingRare?<section className="rx-panel rx-rare-draft" data-rx-rare-draft>
                <div className="rx-draft-heading"><span>{lang==='it'?'ANOMALIA NEUTRALIZZATA':'ANOMALY NEUTRALIZED'}</span><h2>{lang==='it'?'Sigillo del reattore':'Reactor seal'}</h2><p>{lang==='it'?'Scegli una reliquia rara. La scelta resta nel salvataggio della spedizione; la prossima fase non è ancora disponibile.':'Choose one rare relic. Your choice stays in the expedition save; the next phase is not yet available.'}</p></div>
                <div className="rx-rare-options">{rareDraft.offers.map(id=><button key={id} className="rx-rare-option" data-rx-rare={id} disabled={blocked} onClick={()=>dispatch({kind:'claim-rare',id})}>
                    <span className="rx-rare-art"><RelicIcon id={id} unframed/></span><strong>{names(id,lang)}</strong>
                    <span>{effect(id,1,lang)}</span>
                    <em>{lang==='it'?'RELIQUIA RARA · SELEZIONA':'RARE RELIC · SELECT'}</em></button>)}</div>
            </section>:terminal?<section className="rx-panel rx-recap"><h2>{project.sliceComplete?t.complete:t.lost}</h2><p>{t.limit}</p>{rareDraft?.selected&&<div className="rx-rare-receipt"><RelicIcon id={rareDraft.selected} unframed className="rx-receipt-art"/><div><small>{lang==='it'?'SIGILLO OTTENUTO':'SEAL ACQUIRED'}</small><strong>{names(rareDraft.selected,lang)}</strong></div></div>}<div className="rx-recap-metrics"><Metric label={t.total} value={number(project.totalScore,lang)}/><Metric label={t.fragments} value={project.fragments}/><Metric label={t.gross} value={project.grossGold}/><Metric label={t.spent} value={project.spentGold}/>{project.salesGold>0&&<Metric label={lang==='it'?'Oro da vendite':'Sale proceeds'} value={project.salesGold}/>}</div>{receipt&&<div className="rx-terminal-receipt" data-rx-receipt={receiptState}><h3>{lang==='it'?'Progressione permanente · V2':'Permanent progression · V2'}</h3><div className="rx-receipt-total"><strong>+{receipt.fragments}</strong> {lang==='it'?'frammenti':'fragments'}</div>{(newMasteryRewards.length>0||claimCelebration.length>0)&&<div className="rx-rank-celebration" data-rx-rank-rewards={claimed?'earned':'preview'}>{(claimed?claimCelebration:newMasteryRewards).map(r=><div key={r.id}><MasteryBadge level={r.tier}/><span><strong>{lang==='it'?'Maestria':'Mastery'} {['','I','II'][r.tier]}</strong><small>{profileWords['core.'+r.coreId+'.name']??r.coreId}</small></span><b>+{r.fragments} ◇</b></div>)}</div>}{claimed&&progress.ok&&<p data-rx-earned-fragments>{lang==='it'?'Frammenti V2 complessivamente conquistati':'Total V2 fragments earned'}: {progress.earnedFragments}</p>}<p>{receipt.paidLaunches} {lang==='it'?'lanci utili':'eligible launches'} · {receipt.cleared} {lang==='it'?'fasi concluse':'cleared encounters'}</p>{receipt.mastery&&<div className="rx-receipt-mastery"><small>{lang==='it'?'Progressi di maestria della spedizione':'Expedition mastery progress'}</small>{Object.entries(receipt.mastery).filter(([,n])=>n>0).map(([key,n])=><span key={key}>{metricName(key)} <b>+{n}</b></span>)}</div>}{receipt.discoveries.length>0&&<div className="rx-receipt-discoveries">{receipt.discoveries.map(id=><span key={id}><RelicIcon id={id} unframed className="rx-owned-art"/>{names(id,lang)}</span>)}</div>}<button type="button" className="qdrop-button" data-rx-claim-progress disabled={claimed||receiptState==='conflict'} onClick={claimProgress}>{claimed?(lang==='it'?'Registrato nell’archivio V2':'Recorded in V2 archive'):(lang==='it'?'Riscuoti e registra':'Claim and record')}</button>{receiptState==='conflict'?<p role="status">{lang==='it'?'Ricevuta in conflitto. Conserva ed esporta il salvataggio; nessun accredito automatico.':'Conflicting receipt. Keep and export the save; no automatic credit.'}</p>:(receiptError||!progress.ok)&&<p role="status">{lang==='it'?'Archivio non disponibile. Conserva il salvataggio e riprova.':'Archive unavailable. Keep the save and retry.'}</p>}</div>}{snapshot.progressionMode==='practice'&&<p>{lang==='it'?'Allenamento: nessun premio permanente.':'Practice: no permanent rewards.'}</p>}<button className="rx-primary" onClick={discard}>{t.newRun}</button><button onClick={exportSave}>{t.export}</button></section>
            :shop?<div className="rx-shop" data-rx-atlas-open={atlasOpen}>
                <section className="rx-panel rx-workshop" hidden={atlasOpen}>
                    <div className="qdrop-shop-header rx-workshop-header"><div><p className="qdrop-shop-phase">{t.clearReward} +{e.reward.breakdown.gold}{e.reward.breakdown.interest>0&&<small> · {lang==='it'?'Interesse':'Interest'} +{e.reward.breakdown.interest}</small>}</p><h2>{t.shop}</h2></div><div className="qdrop-shop-balance"><span>{t.gold}</span><strong><Coins size={16}/> {number(shop.wallet,lang)}</strong></div></div>
                    <div className="rx-stock qdrop-shop-offers" style={{'--offer-count':Math.max(1,shop.offers.length)}}>{shop.offers.map(o=><button type="button" key={o.id} className="qdrop-offer rx-stock-option" data-tier={researchTier(o.id)} data-rx-offer={o.id} aria-pressed={displayedOffer?.id===o.id} onClick={()=>setExhibit(o.id)} disabled={blocked}><RelicIcon id={o.id} unframed className="qdrop-stock-art"/><strong className="qdrop-stock-name">{names(o.id,lang)}</strong><small className="qdrop-level-mark">L{o.level}</small><span className="qdrop-price"><Coins size={13}/>{o.price}</span></button>)}</div>
                    {displayedOffer?<article className="qdrop-showcase rx-showcase" data-tier={researchTier(displayedOffer.id)}><div className="qdrop-showcase-stage"><div className="qdrop-exhibit-model" key={displayedOffer.id}><RelicIcon id={displayedOffer.id} unframed/></div></div><div className="qdrop-exhibit-panel"><div className="qdrop-exhibit-caption">{lang==='it'?'RELIQUIA':'RELIC'} · TIER {['','I','II','III'][researchTier(displayedOffer.id)]} · L{displayedOffer.level}</div><h2>{names(displayedOffer.id,lang)}</h2><div className="qdrop-exhibit-effects">{displayedOffer.level>1&&<p className="qdrop-previous-effect"><b>L{displayedOffer.id==='giroscopio'?1:displayedOffer.level-1}</b>{effect(displayedOffer.id,displayedOffer.id==='giroscopio'?1:displayedOffer.level-1,lang)}</p>}<p><b>L{displayedOffer.level}</b>{effect(displayedOffer.id,displayedOffer.level,lang)}</p></div><button className="qdrop-button qdrop-buy-button" data-rx-buy={displayedOffer.id} disabled={blocked||!displayedOffer.available} onClick={()=>{dispatch({kind:'buy',id:displayedOffer.id});setExhibit(null);}}>{displayedOffer.level===1?t.buy:t.upgrade}<span className="qdrop-price"><Coins size={16}/>{displayedOffer.price}</span></button></div></article>:<p>{lang==='it'?'Nessuna offerta disponibile':'No available offers'}</p>}
                    <button className="qdrop-button reroll-button" data-rx-reroll disabled={blocked||shop.rerollPrice===null||shop.wallet<shop.rerollPrice} onClick={()=>{dispatch({kind:'reroll'});setExhibit(null);}}><RotateCw size={15}/>{t.reroll} {shop.rerollPrice??'—'}</button><p>{t.skip} · {t.carry}: {e.reward.breakdown.carry}</p>{shop.saleOffers.length>0&&<div className="rx-sale-offers"><h3>{lang==='it'?'Rivendi reliquie':'Sell relics'}</h3>{shop.saleOffers.map(o=><button type="button" className="qdrop-button" key={o.id} data-rx-sell={o.id} disabled={blocked||o.available===false} onClick={()=>{dispatch({kind:'sell',id:o.id});setExhibit(null);}} aria-label={(lang==='it'?'Vendi ':'Sell ')+names(o.id,lang)+' L'+o.level+' · '+o.price+' G'}><RelicIcon id={o.id} unframed className="rx-owned-art"/>{names(o.id,lang)} L{o.level} · +{o.price} G</button>)}</div>}
                <button className="rx-primary" data-rx-open-atlas onClick={()=>setAtlasOpen(true)} disabled={blocked}>{lang==='it'?'Apri Quantum Atlas':'Open Quantum Atlas'} →</button>
                </section>
                <section className="rx-panel rx-route-panel" hidden={!atlasOpen}><h2>{t.route}</h2><p>{t.routeDetail}</p><div className="atlas-chart rx-chart"><div className="atlas-chart-heading"><div><p>Quantum Atlas</p><h2>{lang==='it'?'Settore Frattura':'Fracture sector'}</h2></div><span className="atlas-sector-index">01</span></div>{project.atlas&&<div className="rx-atlas-history" data-rx-atlas-fingerprint={project.atlas.fingerprint}><span>{lang==='it'?'TRACCIA DI NAVIGAZIONE':'NAVIGATION TRACE'}</span><div>{project.atlas.visited.map(node=><div key={node.phase} className="rx-atlas-trace-node" data-clear={node.cleared}><small>{String(node.phase).padStart(2,'0')}</small>{node.anomalyId?<EntityVisual id={node.anomalyId}/>:<img src={art[node.type]} alt=""/>}<b>{t[node.anomalyId??node.type]}</b></div>)}<div className="rx-atlas-trace-node rx-atlas-frontier"><small>{String(project.phase+1).padStart(2,'0')}</small><span>{routes.length}</span><b>{lang==='it'?'Destinazioni':'Destinations'}</b></div>{project.atlas.unknown.map(node=><div key={node.phase} className="rx-atlas-trace-node rx-atlas-unknown"><small>{String(node.phase).padStart(2,'0')}</small><LockKeyhole size={22}/><b>{lang==='it'?'Boss ignoto':'Unknown boss'}</b></div>)}</div></div>}<div className="atlas-map rx-map" data-rx-atlas-mode={snapshot.atlasMode} data-expanded={routes.length>4||undefined} data-full-boss={routes.length>6||undefined}><div className="atlas-coordinate-grid" aria-hidden="true"/><svg viewBox="0 0 100 100" preserveAspectRatio="none" className="atlas-connections" aria-hidden="true">{routes.map((r,i)=>{const {x,y}=routePosition(routes.length,i);return <path key={routeKey(r)} d={'M50 '+(routes.length>4?13:20)+' C50 34 '+x+' 34 '+x+' '+y} data-edge="available" data-selected={routeKey(chosen)===routeKey(r)} vectorEffect="non-scaling-stroke"/>;})}</svg><div className="atlas-node" data-status="current" style={{left:'50%',top:routes.length>4?'13%':'20%'}}><span className="atlas-node-frame"><img src={art[e.contract.type]??transitArt} className="atlas-node-art" alt=""/><Check className="atlas-node-mark" size={13}/></span><span className="atlas-node-name">0{project.phase} · {t[e.contract.type]??t.transit}</span></div>{routes.map((r,i)=><button type="button" key={routeKey(r)} className="atlas-node" data-status="available" style={{left:routePosition(routes.length,i).x+'%',top:routePosition(routes.length,i).y+'%'}} data-rx-route={routeKey(r)} data-rx-node-id={r.nodeId} data-rx-node-lane={r.lane} aria-pressed={routeKey(chosen)===routeKey(r)} onClick={()=>{setSelected(routeKey(r));setMaintenance([]);}} disabled={blocked}><span className="atlas-node-frame">{r.anomalyId?<EntityVisual id={r.anomalyId} className="atlas-node-art"/>:<img className="atlas-node-art" src={art[r.type]} alt=""/>}</span><span className="atlas-node-name">{t[routeKey(r)]}</span>{project.atlas&&<span className="rx-atlas-node-energy">{r.startEnergy} E · {number(r.target,lang)}</span>}</button>)}</div></div>
                {chosen&&<dl className="atlas-metrics rx-route-metrics"><div><dt>{t.score}</dt><dd>{number(chosen.target,lang)}</dd></div><div><dt>{t.energy}</dt><dd>{chosen.startEnergy}</dd></div><div><dt>{t.gold}</dt><dd>{chosen.baseGold}</dd></div></dl>}
                {chosen&&<p className="rx-route-note">{routeNotes[routeKey(chosen)][lang==='it'?0:1]} · {t.carry}: {chosen.carryUsed}</p>}{chosen?.mission&&<p className="rx-boss-objective-preview">{chosen.mission[lang]} · {chosen.mission.target} · +{chosen.mission.gold} G</p>}{chosen?.pointsPerEnergy&&<p className="rx-route-efficiency">{lang==='it'?'Punti richiesti per energia iniziale':'Target points per starting energy'}: {number(chosen.pointsPerEnergy,lang)} · {lang==='it'?'non è una probabilità di vittoria':'not a win probability'}</p>}{chosen?.anomalyId&&<p className="rx-boss-objective-preview">{lang==='it'?'Missione opzionale':'Optional mission'}: {bossMission(chosen.anomalyId)[lang==='it'?'it':'en']} · {bossMission(chosen.anomalyId).target} · +10 G</p>}
                {chosen?.type==='shelter'&&<div className="rx-maintenance"><p>{t.maintenance}</p><div>{b.blocks.filter(x=>x.val===1||x.val===2||x.val<0).map(x=><button key={x.id} aria-pressed={selectedMaintenance.includes(x.id)} onClick={()=>toggleMaintenance(x)} disabled={blocked}>{x.val} · {x.r+1},{x.c+1}</button>)}</div></div>}
                <button className="qdrop-button" data-rx-back-shop onClick={()=>setAtlasOpen(false)} disabled={blocked}>{lang==='it'?'Torna all’officina':'Back to workshop'}</button>
                {chosen&&<button className="rx-primary" data-rx-enter disabled={blocked} onClick={()=>{const command={kind:'enter',type:chosen.type,maintenance:selectedMaintenance,...(chosen.anomalyId?{anomalyId:chosen.anomalyId}:{})};dispatch(command);setSelected(null);setMaintenance([]);setAtlasOpen(false);}}>{t.enter} · {t[routeKey(chosen)]}</button>}</section>
            </div>:<div className="rx-arena">
                <div className="rx-instruments"><div className="qdrop-piece-pair rx-piece-pair"><div className="qdrop-piece-slot next-piece-indicator"><span className="qdrop-label">{t.next}</span><div className={'rx-next qdrop-hud-piece'+(!holdAvailable&&mode!=='joker'?' rx-concealed-piece':'')} data-rx-next={!holdAvailable&&mode!=='joker'?'hidden':launchPreview(snapshot,mode==='joker').value}>{!holdAvailable&&mode!=='joker'?<span aria-label={lang==='it'?'Prossimo pezzo nascosto':'Next piece hidden'}>?</span>:<Piece value={launchPreview(snapshot,mode==='joker').value}/>}</div>{launchPreview(snapshot,mode==='joker').threshold>0&&<span className="qdrop-piece-tag" data-rx-twin-charge>{launchPreview(snapshot,mode==='joker').ready?'×2':(b.twinDropCounter+1)+'/'+launchPreview(snapshot,mode==='joker').threshold}</span>}</div><button type="button" className={"qdrop-piece-slot reserve-indicator"+(holdAvailable&&b.reservePromoted?" qdrop-reserve-promoted":"")} data-recalled={holdAvailable&&b.reserveRecalled||undefined} data-rx-reserve={holdAvailable?(b.reservedPiece??''):'locked'} aria-label={holdAvailable?t.swap:lang==='it'?'Riserva bloccata':'Reserve locked'} aria-keyshortcuts="R" title={holdAvailable?t.swap+' (R)':lang==='it'?'Riserva bloccata':'Reserve locked'} disabled={!holdAvailable||blocked||mode!==null||!['playing','portal'].includes(e.status)} onClick={()=>dispatch({kind:'reserve'})}><span className="qdrop-label">{t.reserve}</span><span className={'rx-next qdrop-hud-piece'+(b.reservedPiece===null?' qdrop-empty-piece':'')}>{!holdAvailable?<LockKeyhole size={18}/>:b.reservedPiece===null?'–':<Piece value={b.reservedPiece}/>}</span></button></div><div className="rx-turn-instrument"><span className="qdrop-rotation-dial" style={{'--turn-charge':100*(1-b.rotationRemaining/rotationInterval(snapshot.relics,e.contract.anomalyId,snapshot.configurationId,b.intervalIndex))+'%'}} aria-hidden="true"><RotateCw size={17}/></span><div><span>{t.rotation}</span><strong data-rx="rotation">{b.rotationRemaining}</strong>{e.contract.type==='drift'&&!b.driftUsed&&<small data-rx-drift>{lang==='it'?'Deriva · primo turno':'Drift · first turn'}</small>}{b.stasisLaunches>0&&<small data-rx-stasis>{t.cell==='Cella'?'Stasi':'Stasis'} · {b.stasisLaunches}</small>}</div></div><div><span>{t.refunds}</span><strong>{e.energy.used}/{e.energy.budget}</strong></div>{e.contract.anomalyId&&<div className="rx-anomaly"><EntityVisual id={e.contract.anomalyId}/><div className="rx-boss-info"><strong>{t[e.contract.anomalyId]}</strong>{project.bossMission&&<div className="rx-boss-mission" data-rx-mission={project.bossMission.id} data-complete={project.bossMission.complete} data-locked={project.bossMission.locked}><span>{project.bossMission[lang==='it'?'it':'en']}</span><b>{project.bossMission.progress}/{project.bossMission.target} · +10 G</b></div>}</div></div>}</div>
                {project.routeMission&&<div className="rx-route-objective" data-rx-route-mission={project.routeMission.id} data-complete={project.routeMission.complete} data-locked={project.routeMission.locked}><span>{project.routeMission[lang]}</span><b>{project.routeMission.progress}/{project.routeMission.target} · +{project.routeMission.gold} G</b></div>}
                <Board snapshot={snapshot} feedback={feedback} motion={motion} onMotionEnd={endMotion} mode={mode} wormSource={wormSource} disabled={blocked||!['playing','portal'].includes(e.status)} t={t} onLane={lane=>dispatch({kind:'launch',lane,rotation:null,...(mode==='joker'?{joker:true}:{})})} onCell={({r,c})=>{if(mode==='wormhole'){const x=b.blocks.find(q=>q.r===r&&q.c===c);if(!x)return;if(wormSource===null||wormSource===x.id){setWormSource(wormSource===x.id?null:x.id);return;}dispatch({kind:'gadget',id:'wormhole',first:wormSource,second:x.id});}else dispatch({kind:'gadget',id:mode==='blast'?'unstable_core':'disruptor',r,c});}}/>
                <div className="rx-action-readout" role="status" aria-live="polite">
                    {feedback&&['launch','gadget'].includes(feedback.kind)?<div key={feedback.revision} className="rx-action-pulse" data-rx-feedback={feedback.revision}>
                        {feedback.scoreDelta>0?<strong>+{number(feedback.scoreDelta,lang)} PT</strong>:<span>{lang==='it'?'Lancio risolto':'Action resolved'}</span>}
                        {feedback.fusionCount>0&&<span>{feedback.maxMerge}× {lang==='it'?'FUSIONE':'MERGE'}{feedback.waveCount>1?' · '+feedback.waveCount+' '+(lang==='it'?'ONDE':'WAVES'):''}</span>}
                        {feedback.refunds>0&&<span className="rx-refund">+{feedback.refunds} E</span>}
                        {feedback.rotation!==null&&feedback.rotation!==0&&<span>↻ {Math.abs(feedback.rotation)}°</span>}
                    </div>:<span>{feedback?.kind==='reserve'?(lang==='it'?'RISERVA AGGIORNATA':'RESERVE UPDATED'):feedback?.kind==='enter'?(lang==='it'?'SALTO COMPLETATO':'JUMP COMPLETE'):(lang==='it'?'Scegli una corsia per lanciare':'Choose a lane to launch')}</span>}
                </div>
                <div className="rx-dock-group" data-rx-dock-group><div className="rx-dock qdrop-dock"><button className="qdrop-button gadget-disruptor" data-rx-laser aria-pressed={mode==='laser'} disabled={blocked||!snapshot.gadgets.charges.disruptor||Boolean(p&&p.gadgetsUsed>=2)} onClick={()=>toggleMode('laser')}><RelicIcon id="disruptor" unframed className="qdrop-gadget-art"/><span>{t.laser}</span><strong className="qdrop-gadget-count">{snapshot.gadgets.charges.disruptor}</strong></button><button className="qdrop-button gadget-dark_matter" data-rx-joker aria-pressed={mode==='joker'} disabled={blocked||!snapshot.gadgets.charges.dark_matter} onClick={()=>toggleMode('joker')}><RelicIcon id="dark_matter" unframed className="qdrop-gadget-art"/><span>{t.joker}</span><strong className="qdrop-gadget-count">{snapshot.gadgets.charges.dark_matter}</strong></button></div>
                {snapshot.gadgets.rareOwned.length>0&&<div className="rx-dock qdrop-dock rx-rare-controls" data-rx-rare-controls>{snapshot.gadgets.rareOwned.includes('unstable_core')&&<button className="qdrop-button gadget-disruptor" data-rx-blast aria-pressed={mode==='blast'} disabled={blocked||!['playing','portal'].includes(e.status)||!canActivate(snapshot.gadgets,'unstable_core','gadget')||!b.blocks.some(x=>x.val<0||x.val>=1&&x.val<=4)||Boolean(p&&p.gadgetsUsed>=2)} onClick={()=>toggleMode('blast')}><RelicIcon id="unstable_core" unframed className="qdrop-gadget-art"/><span>{names('unstable_core',lang)}</span><strong className="qdrop-gadget-count">{snapshot.gadgets.unstableCooldown?'↻ '+snapshot.gadgets.unstableCooldown:2-snapshot.gadgets.rareUses.unstable_core}</strong></button>}
                {snapshot.gadgets.rareOwned.includes('supernova')&&<button className="qdrop-button gadget-disruptor" data-rx-evolver disabled={blocked||!['playing','portal'].includes(e.status)||!canActivate(snapshot.gadgets,'supernova','gadget')||!supernovaTargets(b.blocks).length||Boolean(p&&p.gadgetsUsed>=2)} onClick={()=>dispatch({kind:'gadget',id:'supernova'})}><RelicIcon id="supernova" unframed className="qdrop-gadget-art"/><span>{names('supernova',lang)}</span><strong className="qdrop-gadget-count">{snapshot.gadgets.supernovaUsed?0:1}</strong></button>}
                {['wormhole','big_bang','time_stasis'].filter(id=>snapshot.gadgets.rareOwned.includes(id)).map(id=><button key={id} className="qdrop-button gadget-disruptor" data-rx-rare={id} aria-pressed={id==='wormhole'?mode==='wormhole':undefined} disabled={blocked||!['playing','portal'].includes(e.status)||!canActivate(snapshot.gadgets,id,'gadget')||id!=='time_stasis'&&b.blocks.length<2||id==='wormhole'&&!b.blocks.some(a=>b.blocks.some(z=>wormholePair(b.blocks,b.fields,a.id,z.id)))||Boolean(p&&p.gadgetsUsed>=2)} onClick={()=>{if(id==='wormhole'){toggleMode('wormhole');}else dispatch({kind:'gadget',id});}}><RelicIcon id={id} unframed className="qdrop-gadget-art"/><span>{names(id,lang)}</span><strong className="qdrop-gadget-count">{1-snapshot.gadgets.rareUses[id]}</strong></button>)} </div>}</div>
                {mode==='wormhole'&&<p className="rx-hint" role="status">{t.cell==='Cella'?(wormSource===null?'Seleziona il primo blocco':'Seleziona il secondo blocco (ripremi il primo per annullare)'):(wormSource===null?'Select the first block':'Select the second block (select first again to cancel)')}</p>}
                {mode==='blast'&&<p className="rx-hint" role="status">{t.cell==='Cella'?'Seleziona il centro dell’area 3×3':'Select the center of the 3×3 area'}</p>}
                {mode==='laser'&&<p className="rx-hint" role="status">{t.selectLaser}</p>}
                {snapshot.pending?.command.kind==='launch'&&snapshot.pending.command.rotation===null&&!error&&<section className="rx-panel rx-manual"><h2>{driftChoice(snapshot)?(lang==='it'?'Deriva · scegli il verso':'Drift · choose direction'):t.manual}</h2><div>{rotationOptions(snapshot).map(direction=><button data-rx-direction={direction} key={direction} onClick={()=>run(()=>rt.chooseRotation(direction,snapshot.revision))}>{t[direction]}</button>)}</div></section>}
                {p&&<section className="rx-portal" data-rx-portal data-opened={feedback?.portalOpened?true:undefined}><div className="rx-portal-ring" aria-hidden="true"><i/><b/></div><div><h2>{t.portal}</h2><p>{t.overrun}: {number(e.score,lang)} / {number(p.extraTarget,lang)} · {t.bonus} {p.bonusEarned?'✓':'+15 G'}</p><small>{t.actions}: {4-p.launchesUsed} / {2-p.gadgetsUsed} · {t.carry}: {exitCarry(e.energy.current,e.contract.modifiers)}</small></div><button className="rx-primary" data-rx-extract disabled={blocked} onClick={()=>dispatch({kind:'extract'})}>{t.extract}</button></section>}
            </div>}
            <section className="rx-loadout"><h2>{t.owned}{snapshot.research?<small data-rx-capacity> · {researchNormalCount(snapshot.relics)}/{researchNormalLimit(snapshot.relics)} {lang==='it'?'normali':'normal'} · {snapshot.relics.filter(r=>MARKET_RARE_IDS.includes(r.id)).length}/4 {lang==='it'?'rare':'rare'}</small>:snapshot.relics.some(r=>r.id==='modular_interface')&&<small> · {normalRelicCount(snapshot.relics)}/{normalSlotLimit(snapshot.relics)}</small>}</h2>{snapshot.relics.length?<div>{snapshot.relics.map(r=><span key={r.id} title={effect(r.id,r.level,lang)}><RelicIcon id={r.id} unframed className="rx-owned-art"/>{names(r.id,lang)} L{r.level}</span>)}</div>:<p>{t.empty}</p>}</section>
            </>}
            <footer><div className="rx-presentation-settings" aria-label={lang==='it'?'Impostazioni audiovisive':'Audio and motion settings'}>
                <button type="button" data-rx-sound aria-pressed={sound} onClick={()=>{if(sound)sfx.stopAtlasCue();else{try{sfx.init();}catch{/* optional */}}setSound(!sound);}}>{lang==='it'?'Audio':'Sound'} {sound?'ON':'OFF'}</button>
                <button type="button" data-rx-motion-mode onClick={()=>{endMotion();setMotionMode(motionMode==='standard'?'turbo':motionMode==='turbo'?'off':'standard');}}>{lang==='it'?'Movimento':'Motion'} · {motionMode==='off'?'OFF':motionMode==='turbo'?'TURBO':lang==='it'?'NORMALE':'STANDARD'}</button>
            </div>{t.isolated}</footer>
        </div>
    </main>;
}
