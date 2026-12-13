// Player-facing explanations of V2 configuration and terrain rules.
// Do not use the V1 economy descriptions: the values are different.
import {reactorCoreRules,reactorEconomy} from '../../engine/reactor/coreLoadout.js';
const specs={
    'core_standard:equilibrium':['Nessun bonus o penalità speciale. Ideale per imparare le regole.','No special bonus or penalty. Ideal for learning the rules.'],
    'core_standard:synthesis':['Premia grandi gruppi di cubi uguali: 4 cubi +20% punti, 5 +30%, 6 o più +40%. I gruppi ordinari da 3 valgono il 5% in meno.','Rewards large matching groups: 4 cubes +20% points, 5 +30%, 6 or more +40%. Ordinary groups of 3 earn 5% less.'],
    'core_standard:resonance':['Premia le cascate: prima ondata di fusioni −5% punti, seconda ondata +30%, dalla terza +50%.','Rewards chain merges: first wave −5% points, second +30%, third onward +50%.'],
    'core_caliber:mandrel':['Parti con un 2 in riserva e senza Laser. Lancia il cubo della riserva accanto a uno dello stesso valore sulla plancia per fonderli. Vale per cubi fino al 3, una volta ogni 3 lanci.','Start with a 2 in reserve and no Laser. Drop the reserve cube beside a matching cube on the board to merge them. Works on cubes up to 3, once every 3 launches.'],
    'core_caliber:frequency':['Parti con un 2 in riserva e senza Laser. Lancia il cubo della riserva accanto a uno dello stesso valore sulla plancia per fonderli. Vale per cubi fino al 2, una volta ogni 2 lanci.','Start with a 2 in reserve and no Laser. Drop the reserve cube beside a matching cube on the board to merge them. Works on cubes up to 2, once every 2 launches.'],
    'core_caliber:compression':['Parti con un 2 in riserva e senza Laser. Lancia il cubo della riserva accanto a uno dello stesso valore sulla plancia per fonderli. Vale per cubi fino al 4, una volta ogni 4 lanci.','Start with a 2 in reserve and no Laser. Drop the reserve cube beside a matching cube on the board to merge them. Works on cubes up to 4, once every 4 launches.'],
    'core_cartographer:tracker':['Il Faro indica una corsia da centrare. Ogni 2 centri puoi ricaricare un Laser esaurito, massimo 2 volte per fase. Parti senza Joker.','The Beacon marks a lane to hit. Every 2 hits can refill an empty Laser, up to twice per encounter. Start without a Joker.'],
    'core_cartographer:geometer':['Ogni 3 centri del Faro recuperi 1 energia, massimo una volta per fase. Parti senza Joker.','Every 3 Beacon hits restore 1 energy, once per encounter. Start without a Joker.'],
    'core_cartographer:explorer':['Centrando il Faro al primo lancio di ogni ciclo di tre puoi aumentare di 1 il valore di un cubo 1 o 2, se non è già stato potenziato dal Faro. Parti senza Joker.','Hit the Beacon on the first launch of each three-launch cycle to raise a 1 or 2 by one if the Beacon has not already boosted it. Start without a Joker.'],
    'core_heavy:demolisher':['Inizi con Schiacciasassi. I muri possono comparire già dalla fase 2.','Start with Bulldozer. Walls can appear as early as encounter 2.'],
    'core_heavy:recycler':['Inizi con un muro. Distruggi muri per ottenere 12 oro ciascuno, fino a 36 per fase. Niente Schiacciasassi iniziale.','Start with one wall. Destroy walls for 12 gold each, up to 36 per encounter. No starting Bulldozer.'],
    'core_heavy:titan':['Inizi con due muri. Una volta ogni tre lanci, un cubo che atterra contro un muro gli toglie uno strato. Niente Schiacciasassi iniziale.','Start with two walls. Once every three launches, a cube landing against a wall removes one layer. No starting Wall Crusher.'],
    'core_chaotic:vortex':['La plancia ruota ogni 3 lanci. La combo parte da ×2 anziché ×1.','The board turns every 3 launches. Combos start at ×2 rather than ×1.'],
    'core_chaotic:inversion':['La plancia ruota di 180° ogni 3 lanci. Le fusioni fuori rotazione valgono il 5% in meno. La combo parte da ×2.','The board turns 180° every 3 launches. Merges outside rotation earn 5% less. Combos start at ×2.'],
    'core_chaotic:pendulum':['Alterna rotazioni dopo 2 e 5 lanci. Combo iniziale ×2, ×3 durante la rotazione. Una rotazione breve con fusioni recupera 1 energia, massimo 2 per fase.','Alternates turns after 2 and 5 launches. Starting combo ×2, ×3 during turns. A short turn with merges restores 1 energy, up to twice per encounter.'],
    'core_greedy:merchant':['Acquisti e potenziamenti costano il 20% in meno. Puoi trasferire al massimo 7 energie alla prossima fase invece di 8.','Purchases and upgrades cost 20% less. Carry up to 7 energy into the next encounter instead of 8.'],
    'core_greedy:investor':['Acquisti e potenziamenti costano il 15% in meno. A fine fase guadagni il 10% dell’oro che possedevi prima del premio, massimo 25 oro.','Purchases and upgrades cost 15% less. At encounter end earn 10% of your gold before the reward, up to 25 gold.'],
    'core_greedy:transmuter':['Le reliquie nuove costano il prezzo normale. I potenziamenti costano il 35% in meno.','New relics cost their normal price. Upgrades cost 35% less.'],
};
export const configurationCopy=(id,lang)=>{reactorCoreRules(id);reactorEconomy(id);return specs[id]?.[lang==='it'?0:1]??'';};
export const fieldCopy={
    hotzone:['Zona calda','Una fusione che coinvolge una zona calda vale ×5 con una sola zona e dà 10 oro.','Hot zone','A merge touching one hot zone earns ×5 points and 10 gold.'],
    stasis:['Stasi','Blocca la fusione del cubo che si trova su questa casella.','Stasis','Prevents the cube on this tile from merging.'],
    nebula:['Nebulosa','Quando un cubo numerato si ferma qui, diventa un 1 o un 2 a caso, una volta per cubo.','Nebula','A numbered cube landing here becomes a random 1 or 2, once per cube.'],
    corrosive:['Corrosione','Riduce di 1 il valore del cubo o toglie uno strato al muro, una volta per blocco. Un cubo 1 viene distrutto.','Corrosion','Reduces a cube by one or removes a wall layer, once per block. A value 1 is destroyed.'],
    blackhole:['Buco nero','Assorbe i blocchi non protetti che vi entrano.','Black hole','Absorbs unprotected blocks entering it.'],
    prism:['Prisma','Un cubo da 3 in su si divide in due cubi di valore inferiore di 1, se c’è una casella vicina libera. Una sola volta per cubo e copia.','Prism','A cube of 3 or higher splits into two cubes one value lower if a neighboring tile is free. Once per cube and its copy.'],
    repulsor:['Repulsore','Devia un cubo in caduta verso una casella laterale libera. Se non c’è spazio, lo ferma.','Repulsor','Deflects a falling cube into a free sideways tile. Stops it if there is no room.'],
    whitehole:['Buco bianco','Alla rotazione genera un cubo 1 o 2 in una casella vicina libera, se possibile.','White hole','On rotation, spawns a 1 or 2 in a free adjacent tile, if possible.'],
    ice:['Ghiaccio','I cubi congelati restano fermi e normalmente non possono fondersi.','Ice','Frozen cubes stay still and normally cannot merge.'],
    portal:['Scambio dimensionale','Scambia di posto due cubi numerati durante la rotazione.','Dimensional swap','Swaps two numbered cubes during rotation.'],
};

const missions={
    'fracture-turn':['Prova d’assetto · Fai fondere dei cubi durante una rotazione per trovare la Cinetica al prossimo bivio.','Turn trial · Merge cubes during a rotation to reveal Kinetic at the next fork.'],
    parallax:['Centra il Faro 3 volte.','Hit the Beacon 3 times.'],
    gatekeeper:['Lancia in 4 corsie diverse.','Launch in 4 different lanes.'],
    kinetic:['Fai fusioni durante 2 rotazioni.','Merge during 2 board turns.'],
    entropic:['Completa 2 fusioni senza poter usare la riserva.','Complete 2 merges while reserve is locked.'],
    petrifying:['Distruggi 2 muri diversi.','Destroy 2 distinct walls.'],
    photonic:['Concludi la fase con almeno 2 energie rimaste.','Finish the encounter with at least 2 energy left.'],
    event_horizon:['Fai 2 fusioni che coinvolgano un cubo al centro o a contatto con un lato della casella centrale.','Make 2 merges involving a cube in the center or touching one side of the center tile.'],
    seismic:['Fai 2 lanci che producano almeno 2 ondate di fusioni ciascuno.','Make 2 launches that each produce at least 2 merge waves.'],
    mutant:['Crea un cubo di valore 4 o superiore con una fusione.','Create a cube of value 4 or higher through a merge.'],
    'forge-anneal':['Fai 2 lanci con una fusione in una zona calda.','Make 2 launches with a hot-zone merge.'],
    'probability-interference':['Fai 2 lanci con uno scambio di cubi o una scissione nel Prisma.','Make 2 launches with a cube swap or Prism split.'],
    'entropy-distortion':['Fai 2 lanci con assorbimento, deviazione o emissione di un cubo.','Make 2 launches with a cube absorption, deflection or emission.'],
};
export function turnTrialBrief(configurationId,lang){
    const it=lang==='it';
    if(configurationId.startsWith('core_caliber:'))return it?'Primo giro entro due lanci. Tieni in riserva il valore che ti serve per preparare il gruppo.':'First turn within two launches. Hold the value you need in reserve to set up the group.';
    if(configurationId.startsWith('core_cartographer:'))return it?'Primo giro entro due lanci. Controlla se la corsia del Faro lascia vicini i cubi dopo il giro.':'First turn within two launches. Check whether the beacon lane leaves your cubes together after the turn.';
    return it?'Primo giro entro due lanci. Lascia spazio tra cubi uguali perché la nuova gravità li riunisca.':'First turn within two launches. Leave space between equal cubes so the new gravity can bring them together.';
}
export function missionCopy(mission,lang){
    if(!mission)return '';
    return missions[mission.id]?.[lang==='it'?0:1]??mission[lang]??'';
}
