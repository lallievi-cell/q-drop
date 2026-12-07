# Q-DROP: Game Design & Mechanics Document

Questo documento funge da **Game Design Document (GDD)** vivo per Q-Drop. Contiene tutte le regole logiche, le formule matematiche e le specifiche di bilanciamento (economia, punteggi, reliquie e gadget) per facilitare lo sviluppo futuro.

---

## 🎲 1. Core Loop e Regole di Base

**Obiettivo:** Raggiungere il punteggio Target della Fase unendo blocchi dello stesso valore, prima di esaurire le mosse disponibili. Se le mosse finiscono o la griglia si riempie completamente senza possibilità di lanciare nuovi blocchi, è Game Over.

### 1.1 La Griglia (5x5) e i Lanci
- La griglia è un quadrato 5x5.
- I blocchi vengono sparati dai lati verso l'interno, seguendo la gravità attuale (es. se la gravità è "in basso", i blocchi vengono lanciati dall'alto e cadono in basso).
- Ad ogni turno, il giocatore usa **1 Mossa**.

### 1.2 Le Fusioni (Match-3+)
- Quando **3 o più blocchi identici** sono adiacenti (orizzontale o verticale), si fondono nel blocco posizionato più in "profondità" rispetto alla gravità attuale.
- Il nuovo blocco generato ha valore `N + 1` (es. tre blocchi "2" si fondono in un blocco "3").
- I blocchi in eccesso della fusione vengono distrutti.
- La gravità viene riapplicata: i blocchi "sospesi" cadono, innescando potenzialmente reazioni a catena (Combo).

### 1.3 Gravità e Rotazione
- Ogni `X` mosse (di default 5), la griglia ruota di 90° in senso orario.
- La rotazione fa cadere tutti i blocchi secondo il nuovo vettore di gravità, ricalcolando eventuali nuove fusioni casuali o preparate.

### 1.4 Blocchi Speciali e Difese Statiche: I Muri
- A partire dalla **Fase 3**, iniziano ad apparire blocchi Muro grigi. Man mano che si avanza, diventano più resistenti:
  - **Muro Lv. 1 (Pietra)**: Valore interno `[-1]`. Richiede 1 colpo per essere distrutto. (Da Fase 3, o Fase 1 con Nucleo Pesante)
  - **Muro Lv. 2 (Metallo)**: Valore interno `[-2]`. Richiede 2 colpi. (Da Fase 5: 40% di chance sostituendo Pietra)
  - **Muro Lv. 3 (Ossidiana)**: Valore interno `[-3]`. Richiede 3 colpi. (Da Fase 7: 30% di chance Ossidiana, 40% Metallo)
- I muri non si possono unire in nessun modo.
- Subiscono "colpi" (il loro valore interno sale di `+1` verso lo `0`) in due modi:
  1. Essendo **adiacenti** a una fusione normale di blocchi numerici (vengono colpiti dall'onda d'urto).
  2. Tramite l'esplosione della reliquia **Detonatore** (Nucleo Instabile).
- Il gadget **Laser (Disruptor)** distrugge *istantaneamente* qualsiasi muro al primo colpo, a prescindere dai suoi Punti Vita rimanenti.

---

## 🧮 2. Formule di Punteggio e Progressione

### 2.1 Punteggio e Moltiplicatore Esponenziale
Il calcolo dei punti è stato potenziato per favorire i grandi match ("High Risk, High Reward"):
1. **Punteggio Base per Valore (Jackpot Curve)**:
   - Blocchi [1-3]: `valore * 25`
   - Blocchi [4-6]: `valore * 60`
   - Blocchi [7-9]: `valore * 150`
   - Blocco [10]: `valore * 300`
2. **Moltiplicatore per Numero di Blocchi (Merge Type)**:
   - **3 Blocchi**: x1.0 (Standard)
   - **4 Blocchi**: x1.5 (Mega-Merge)
   - **5 Blocchi**: x2.0 (Giga-Merge)
   - **6+ Blocchi**: x3.0 (God-Merge) + Drop garantito di 1 Frammento Quantico 💠.
- **Catalizzatore (Multiplier):** Passivo. Aggiunge un bonus fisso al moltiplicatore di punteggio di ogni fusione:
    - Livello 1: +0.5x al moltiplicatore base.
    - Livello 2: +1.0x al moltiplicatore base.
    - Livello 3: +1.5x al moltiplicatore base e +500pt per ogni Muro distrutto.
- **Ampli Cascata (Cascade Amp):** Passivo. Aumenta la velocità di accumulo del moltiplicatore combo per ogni fusione successiva nella stessa mossa.
    - Livello 1: Crescita combo accelerata (+2 per ogni reazione).
    - Livello 2: Crescita combo massima (+3 per ogni reazione).
    - Livello 3: Combo +3 e al 5° step genera un Buco Bianco (Pezzo [3] bonus).
### 3.4 Moltiplicatori Combo e Streak
- **Combo xN**: Ogni fusione consecutiva nello stesso turno aumenta il punteggio. Il moltiplicatore combo **non si resetta** durante i cambi di gravità automatici, permettendo di accumulare punteggi enormi tra il lancio del pezzo e la rotazione della griglia.
- **Streak 🔥**: Se avviene almeno una fusione durante l'intero arco del turno (sia essa nel lancio iniziale o dopo la rotazione), lo Streak aumenta di 1. Se non avviene alcuna fusione in nessuna fase del turno, lo Streak si resetta (fatto salvo per l'effetto di alcune reliquie come *Metronomo*).
### 2.1.1 Streak di Lancio (Nuova Meccanica)
Premia la precisione e il mantenimento del ritmo:
- **Base**: Ogni **singola fusione o cascata** (combo) aumenta lo Streak multiplier di **+0.25x** (fino a un CAP di 3.0x). 
- **Crescita in Tempo Reale**: Lo Streak aumenta *durante* le cascate dello stesso turno. Se un lancio innesca 3 fusioni, la terza fusione beneficerà già di un moltiplicatore più alto rispetto alla prima (+0.75x rispetto al valore iniziale del turno).
- **Decadimento**: Se il pezzo atterra senza provocare fusioni, lo Streak si **dimezza** (`Math.floor(streak / 2)`) invece di azzerarsi. Si azzera solo se lo streak è 1.

### Prevenzione Loop Infiniti (Safety Cap)
A causa delle potenti sinergie tra reliquie di distruzione (es. *Supernova*, *Apocalisse*) e reliquie di generazione (es. *Fenice*, *Riflesso Cosmico*), il motore di gioco implementa una sicurezza anti-loop:
- **Hardcap Fusioni**: Un singolo round di calcolo della gravità/fusione può iterare al massimo **50 volte**. Raggiunto il limite, il turno si conclude forzatamente prevenendo crash.
- **Protezione Rinascite**: I blocchi generati istantaneamente da reliquie (come la rinascita della *Fenice*) ottengono un'immunità provvisoria durante quello stesso step di calcolo in modo da non innescare immediatamente e ripetutamente la *Supernova*.

**Reliquie in Sinapsi (Combo-Build)**:
- **Metronomo**: Aumenta vertiginosamente la velocità di crescita dello Streak (+0.40x al Lv1, +0.60x al Lv2) e a livello 3 offre uno "Scudo" che **mantiene lo Streak intatto** al primo errore (invece di dimezzarlo).
- **Superconduttore**: Innalza il tetto massimo dello Streak a livelli assurdi (5.0x al Lv1, 8.0x al Lv2). A livello 3 ricompensa il mantenimento della combo perfetta al CAP erogando un blocco **[10]** bonus sul campo!

### 2.2 Scala del Target Score (Rampa AAA)
La progressione è stata resa più ripida per sfidare le Build di reliquie avanzate:
- **Fase 1**: 1.000 pt
- **Fase 2**: 2.000 pt
- **Fase 3**: 3.000 pt
- **Fase 4**: 4.000 pt
- **Fase 5**: 7.500 pt
- **Fase 6**: 14.000 pt
- **Fase 7**: 26.000 pt (Tier 3 Unlock)
- **Fase 8**: 55.000 pt
- **Fase 9**: 100.000 pt
- **Fase 10**: 175.000 pt
- **Fase 11+**: Scala progressivamente (x1.6 + 50k offset)

Nel negozio dopo il boss della fase 3 si sceglie il percorso della fase 4. La **Via ordinaria** è preselezionata. La **Cava instabile** aggiunge due muri di pietra da un colpo e paga 30 monete extra alla vittoria. Entrambe richiedono 4.000 punti in 28 mosse e proseguono alla fase 5. La Cava è disponibile quando la plancia può accogliere i muri lasciando almeno un ingresso libero.

### 2.3 Nuclei Calibro e Cartografo

Entrambi i nuclei si possono equipaggiare dal primo avvio. Ciascuno include nel catalogo della nuova run le proprie reliquie affini già sbloccate nel Terminal Sincro. Anche gli altri nuclei possono pescarle dopo lo sblocco. Le offerte di ciascun negozio vengono estratte dal catalogo della run.

| Nucleo | Decisione sulla plancia | Equipaggiamento |
| --- | --- | --- |
| **Calibro** | Lancia il cubo della riserva accanto a uno dello stesso valore già sulla plancia. Con cubi fino al [3], i due possono fondersi. Dopo una fusione di precisione puoi usarla di nuovo al terzo lancio successivo. | Inizia la run con un [2] in riserva e rinuncia al Laser di base. |
| **Cartografo** | Il faro segnala una corsia e il punto di atterraggio. Puoi centrarlo una volta in ogni finestra di tre lanci. Ogni secondo centro ricarica un Laser già consumato. | Inizia con il Laser e rinuncia al Joker di base. |

| Reliquia | Tier | Effetto ai livelli 1, 2 e 3 |
| --- | --- | --- |
| **Mandrino** | T1 | Lancia il cubo della riserva accanto a uno uguale già sulla plancia per fonderli. Ai tre livelli funziona con cubi fino al [2], [3] o [4]. Con Calibro i limiti salgono al [4], [5] e [6]. Ricarica di tre lanci. |
| **Contrappeso** | T2 | Se il cubo lanciato dalla riserva si fonde appena atterra, quello messo al suo posto sale al valore della fusione, fino al [3], [4] o [5]. Un cubo in riserva già più alto mantiene il suo valore. |
| **Tracciante** | T1 | Attiva il faro. Ogni centro paga 3, 5 o 7 monete. |
| **Bobina di rilevamento** | T2 | Attiva il faro. Sul centro promuove di un grado il cubo prima di verificare le fusioni. Il massimo valore in ingresso è [2], [3] o [4]. |

La riserva ha un solo posto. Se hai un [1] pronto al lancio e un [2] in riserva, tocca **Riserva** per scambiarli. Con Calibro o Mandrino pronti, lancia quel [2] accanto a un [2] già sulla plancia. I due [2] si fondono in un [3]. Se hai anche Contrappeso, il cubo [1] che hai messo in riserva sale a [3].

### 2.4 Scelta del boss e ricompense esclusive

Nel negozio prima di ogni fase boss puoi confrontare l'anomalia estratta con uno sfidante. Il punteggio da raggiungere è lo stesso. Se vinci contro lo sfidante, la sua reliquia esclusiva è la prima offerta del draft finché devi ancora ottenerla.

| Sfidante | Regola | Reliquia esclusiva |
| --- | --- | --- |
| **Il Doganiere**, fasi 3, 9, 15… | Una serranda chiude una corsia per due lanci. L'ultimo ingresso utilizzabile resta aperto, anche se le altre corsie terminano in buchi neri. | **Punta di varco**. In ogni finestra di tre lanci, il primo cubo numerato che atterra contro un muro gli toglie uno strato. La distruzione attiva anche le reliquie da demolizione. |
| **Parallasse**, fasi 6, 12, 18… | Centra il faro entro tre lanci. Mancandolo, il terzo lancio congela il cubo numerato appena piazzato. Al terzo congelamento del boss si libera il suo cubo gelato più vecchio. | **Richiamo**. Centrare il faro copia il valore di atterraggio in riserva e scongela i cubi che toccano un lato del pezzo. Con la Bobina viene copiato il valore già promosso. |

### 2.5 Prova di bilanciamento riproducibile

Il test usa gli stessi semi in dieci scenari delle fasi 1, 3 e 6. La strategia conosce la plancia, il prossimo cubo e la riserva. Cerca fusioni immediate e può usare Laser e Joker. I confronti delle fasi avanzate partono da una plancia e da un equipaggiamento prestabiliti per isolare l'effetto del boss o del nucleo.

```sh
QDROP_BALANCE_SEEDS=128 npm test -- src/engine/__tests__/navigationReplay.test.js --reporter=verbose --silent=false
```

Il report include vittorie, lanci medi e punteggio medio. I contatori persistenti delle reliquie vengono mantenuti tra i render simulati. Il modulo `src/engine/turnRules.js` contiene le regole deterministiche di estrazione cubi/muri, priorità delle fusioni, streak, Superconduttore e costo del lancio, condivise con il motore reale. Questa prova misura scenari di singola fase; non è ancora una simulazione end-to-end delle run, del negozio e della meta-progressione.

---

## 💰 3. Economia (Monete d'Oro)

L'oro si guadagna completando le Fasi e serve per acquistare Reliquie e Gadget nello Shopping di metà fase.

### 3.1 Calcolo Ricompensa Fase
Quando si raggiunge il Target Score, si calcola la ricompensa:
1. **Bonus Base:** `25 + (Fase * 5)` (Tranne la Fase 1 che dà **45💰** garantite).
2. **Bonus Mosse Avanzate**: `Mosse Rimanenti * Moltiplicatore`. Il moltiplicatore è **1.0** per le Fasi 1-2 e sale a **2.0** dalla Fase 3 in poi.
3. **Conversione Bancaria (Excess Rollover)**: Ogni 1.000 punti ottenuti oltre il Target a fine fase vengono convertiti in **+5 monete** bonus (fino a un massimo di **1000💰** per fase).
4. **Bonus Coraggio**: `+15 oro` se completi la fase senza gadget (dalla Fase 3).
5. **Bonus Reliquie**: Inclusi i bonus di *Contratto Aureo* e *Risonanza*.

## 🛡️ 4. Reliquie e Negozio
Le reliquie si acquistano nello Shop e forniscono bonus permanenti per tutta la run. Costano oro. Sono divise in **3 Tier** e appaiono solo se il giocatore ha raggiunto la fase minima richiesta.

### 4.1 Costo Reroll Progressivo
Per bilanciare la quantità estrema di oro accumulabile dalle reazioni a catena e dalle reliquie di late-game, il **costo del Reroll dello Shop è dinamico**:
- **Costo Base:** Parte da 10 Monete all'inizio di ogni Fase.
- **Escalation:** Ogni volta che si utilizza il Reroll all'interno della stessa Fase, il suo costo **raddoppia** (10, 20, 40, 80, ecc.).
- **Reset:** Al completamento della Fase e passaggio alla successiva, il costo del Reroll si resetta e torna a 10 Monete.

### 4.2 Slot e Scaling
- Il numero di slot disponibili per le reliquie standard è limitato per favorire scelte strategiche.
    - **Progressione Meta**: Il giocatore inizia con **4 slot** iniziali.
    - **Sblocchi Permanenti**: Il 5° e il 6° slot possono essere sbloccati permanentemente nel Meta-Shop spendendo Frammenti Quantici.
    - **Cap Massimo**: 6 reliquie standard totali.
    - Le reliquie Rare (Boss) non occupano questi slot.
    - **Costi di Potenziamento**: Acquistare un upgrade per una reliquia esistente costa più dell'acquisto base:
        - **Livello 2**: +50% del costo base.
        - **Livello 3**: +120% del costo base.
    - **Disponibilità Scaglionata (Staggering)**: I potenziamenti di livello superiore non compaiono subito, ma richiedono il raggiungimento di determinate Fasi:
        - **Tier 1**: L1 (Fase 1), L2 (Fase 3), L3 (Fase 6).
        - **Tier 2**: L1 (Fase 4), L2 (Fase 7), L3 (Fase 10).
        - **Tier 3**: L1 (Fase 7), L2 (Fase 10), L3 (Fase 13).
    - **Progressione Temporale (Tiers)**: Le reliquie di Tier superiore appaiono solo quando si raggiunge la fase corrispondente (T1: P1, T2: P4, T3: P7).
    - **Sistema di Tagging**: Ogni reliquia è classificata tramite tag per facilitare sinergie e la gestione dei pool in futuro:
        - `economy`: Generazione oro, frammenti o sconti shop.
        - `scoring`: Aumento punti, moltiplicatori e combo.
        - `gravity`: Gestione mosse, rotazione e orientamento.
        - `destruction`: Distruzione blocchi, muri o anomalie.
        - `utility`: Movimento speciale, cloni, sopravvivenza o utility pura.

### 4.3 Matrice delle Costellazioni (Meta-Progression)
Il catalogo standard comprende **18 reliquie di base** e **29 progetti permanenti** acquistabili con Frammenti Quantici nel Terminal Sincro. All'inizio di una run vengono selezionate otto reliquie T1, sei T2 e quattro T3 fra quelle disponibili. Durante la run ogni acquisto o potenziamento costa oro e richiede la fase prevista per il suo tier.

Le cinque Costellazioni hanno cinque progetti principali in sequenza ciascuna. Architettura Spaziale e Fisica Cinetica offrono anche un percorso facoltativo di due progetti, accessibile dal primo acquisto indipendentemente dal ramo principale e dal nucleo equipaggiato.

| Costellazione | Specializzazione | Primo progetto | Secondo progetto |
| --- | --- | --- | --- |
| Architettura Spaziale | Calibro, fusioni dalla riserva | Mandrino · T1 · 80 frammenti | Contrappeso · T2 · 180 frammenti, richiede Mandrino |
| Fisica Cinetica | Cartografo, lanci sul faro | Tracciante · T1 · 80 frammenti | Bobina di rilevamento · T2 · 180 frammenti, richiede Tracciante |

Una run salvata prima di questa modifica conserva il proprio catalogo, le offerte già esposte e la possibilità di potenziare le reliquie acquistate. Lo sblocco permanente per le run successive passa dal Terminal. **Punta di varco** e **Richiamo** si ottengono sconfiggendo rispettivamente il Doganiere e Parallasse.

**Le 5 Costellazioni da decodificare:**
1. **Architettura Spaziale**: Manipolazione della griglia e dei cloni.
2. **Caos & Distruzione**: Esplosioni ad alto impatto e pulizia del tabellone.
3. **Fisica Cinetica**: Padroneggiare i salti spaziali e i rimbalzi.
4. **Dominio Assoluto**: Meccaniche ad alto rischio per massimi punteggi.
5. **Radiazioni & Anomalie**: Sfruttare le minacce del campo (ghiacci, black holes) a proprio vantaggio.

### 🟢 Tier 1 — Comuni (Da Fase 1)
| Reliquia | Tag | Livello 1 (Base) | Livello 2 | Livello 3 (Max) |
| :--- | :--- | :--- | :--- | :--- |
| **Catalizzatore** | `scoring` | Moltiplicatore fisso +0.5x. | Moltiplicatore sale a +1.0x. | +1.5x e Muri danno +500pt. |
| **Contratto Aureo** | `economy` | +20 Monete a fine Fase. | +40 Monete a fine Fase. | +75 Monete e 1 Frammento. |
| **Schiacciasassi** | `destruction`, `economy` | Distruggere Muro = +15 monete. | Danneggiare Muro = +5 monete. | Distruggere genera blocco [1/2]. |
| **Micro-Gravità** | `utility` | Blocchi [1] si fondono in 2. | Blocchi [2] si fondono in 2. | Blocchi [3] si fondono in 2. |
| **Cercatore** | `economy` | 20% drop +5 Monete. | 40% drop +5 Monete. | +15 Monete e chance Oro extra. |
| **Doppio Lancio** | `utility` | Trigger ogni 5 lanci. | Trigger ogni 3 lanci. | Blocchi sdoppiati a +1 valore. |
| **Riciclatore** | `gravity`, `utility` | Bordo = 25% chance +1 mossa. | Bordo = 50% chance +1 mossa. | 100% + pulizia Hazard. |
| **Gelo Perenne** | `utility` | Fonde blocchi congelati. | Scongelati valgono x2 pt. | Gelo a catena (Loop). |
| **Condensatore** | `utility` | Mega-Merge (4+): 15% chance ricarica Joker. | Chance sale al 30%. | God-Merge (6+): ricarica istantanea Joker. |
| **Metronomo** | `score`, `combo` | Streak sale di +0.20x a mossa. | Streak sale di +0.25x a mossa. | Scudo Streak: il primo errore non azzera lo streak ma lo dimezza. |
| **Tasca Dimensionale** | `tactics`, `utility` | Pezzo in Riserva ha il 30% di probabilità di crescere (+1) per mossa (Cap 6). | Probabilità di crescita 60% (Cap 8). | Crescita garantita ogni mossa (Cap 10). Se il pezzo in hold viene lanciato e fonde istantaneamente: **+15 Oro** bonus. |
| **Cuore Termico** | `economy`, `scoring` | Cella centrale (2,2) è una Hotzone permanente (+10 Oro, x5 Punti). | Oro della Hotzone centrale raddoppia (+20). | Hotzone permanenti anche ai 4 angoli della griglia. |
| **Rimbalzo Gravitazionale** | `gravity`, `utility` | Caduta 4+ celle: 30% chance di recuperare la mossa. | Chance sale al 60%. | 100% chance mossa e +10 Oro bonus ogni volta. |
| **Architetto** | `scoring`, `logic` | Fusioni negli angoli valgono x3 punti. | Angoli x3 e Bordi x1.5 punti. | Bordi x2. Angoli x3 e **Promozione +2** (Pezzo finale fino a [10]). |
| **Massa Critica** | `scoring`, `logic` | Fusioni richiedono 4 pezzi, ma valgono x2 Punteggio. | Punteggio x3. | Punteggio x3. Promozione +2 livello (es: tre [3] -> [5]). |

### 🔵 Tier 2 — Avanzate (Da Fase 4)
| Reliquia | Tag | Livello 1 (Base) | Livello 2 | Livello 3 (Max) |
| :--- | :--- | :--- | :--- | :--- |
| **Terremoto** | `destruction`, `scoring` | Distrugge un [1] a rotazione. | Distrugge [1] riga bassa. | Muta Muri in pezzi [1]. |
| **Dilatazione** | `gravity` | Rotazione ogni 6 mosse. | Rotazione ogni 8 mosse. | Rotazione ogni 8 mosse, ogni 5 durante l’Anomalia Cinetica. |
| **Capitalismo** | `economy`, `scoring` | +0.1x / 40 monete (Max +10.0x). | +0.2x / 40 monete (Max +20.0x). | +0.3x / 40 monete (Max +35.0x). |
| **Fionda** | `gravity`, `scoring` | Fusioni da rotazione x3. | Fusioni da rotazione x5. | Mega-Merge rotazione = +1 mossa. |
| **Cecchino** | `utility` | Se cade 4+ celle, promuove (+1) i blocchi [1-4] adiacenti. | Onda d'urto 3x3 di promozione [1-4]. | Punti x3 per blocchi promossi. Sigilla Anomalie. |
| **Calamita** | `utility` | Attira da 2 celle. | Attira da 3 celle. | Esplosioni magnetiche sicure. |
| **Riflesso** | `utility` | Merge 4+ = 1 clone. | Merge 4+ = 2 cloni. | Clone nasce a livello +1. |
| **Ampli-Cascata** | `scoring` | Combo sale di +2. | Combo sale di +3. | Step 5 = Buco Bianco (blocco [3]).|
| **Risonanza** | `economy` | Cascade multiple = +10 monete. | Cascate = +25 monete. | Hotzone generano Frammenti. |
| **Sbriciolatore** | `scoring`, `destruction` | +0.1x permanente per Muro distrutto (Cap 10x). | +0.2x permanente per Muro (Cap 20x). | +0.3x (Cap 30x) e +500pt a muro distrutto. |
| **Ultimo Respiro** | `scoring` | 5 Mosse = x5.0. | 5 Mosse = x5.0 / 3 Mosse = x10.0. | Bonus scalare: x30.0 quando resta 1 Mossa! |
| **Zavorra** | `gravity`, `logic` | Blocchi [6+] scambiano con [1-2]. | Blocchi [5+] scambiano con [1-2]. | Schiacciamento: Se scambia con [1], lo distrugge (+1 Val). |
| **Infusore Quantico** | `utility` | Chance rara (8%) di blocco [5] al lancio. | Sblocca anche blocchi [6]. | Sblocca anche blocchi [7]. |
| **Giroscopio** | `gravity`, `utility` | Previsione: Mostra nell'HUD la prossima rotazione. | Toggle per ignorare l'RNG e forzare CW o CCW. | Scelta manuale dell'asse di Gravità (Su, Giù, Dx, Sx). Consuma 1 mossa. |
| **Sintonizzatore di Fase** | `utility`, `arsenal` | +1 Carica Laser/Fase (2 totali). | +2 Cariche Laser/Fase (3 totali). | Ogni 3 fusi [4+] ricaricano +1 Laser (se scarico). |
| **Sequenziatore** | `logic`, `scoring` | Fonde 3 pezzi in sequenza (es: 1-2-3). Punti x1.5. | Scala fino a 4 pezzi (es: 1-2-3-4). Moltiplicatore x3. | Scala fino a 5 pezzi (es: 1-2-3-4-5). Moltiplicatore x10! |
| **Interfaccia Modulare** | `utility`, `gravity` | +2 slot extra per le reliquie (il primo occupato da questa). | +3 slot extra totali. | +4 slot extra totali. |

### 🟣 Tier 3 — Epiche (Da Fase 7)
| Reliquia | Tag | Livello 1 (Base) | Livello 2 | Livello 3 (Max) |
| :--- | :--- | :--- | :--- | :--- |
| **Diagonale** | `utility`, `scoring` | Sblocca fusioni diagonali. | Diagonali valgono x2 pti. | Diagonali caricano Calamita. |
| **Nastro di Möbius** | `logic`, `utility` | Bordi Sinistro/Destro connessi. | Bordi Alto/Basso connessi (Toroide). | Fusioni "Paradosso" = Punti x3 e Danno Muri globale. |
| **Pressione Estrema** | `scoring`, `utility` | >15 celle = +1x/cella (Max +10x). | >10 celle = +1.5x/cella (Max +22.5x). | >10 celle = +2x/cella (Max +30.x). 23+ pezzi = +1 Mossa. |
| **SINERGIA ✨** | `logic` | **Möbius + Diagonale**: Sblocca il wrap-around diagonale (es: riga 4 col 0 tocca riga 3 col 4). | | |
| **Assimilazione** | `logic`, `destruction` | Alfa [6+] fonde mangiando [Liv - 1]. | Alfa [6+] mangia pezzi fino a [Liv - 2]. | A fine lancio, Alfa [8+] disintegra gli [1] o [2] sottostanti. |
| **Fenice** | `utility` | 30% rinascita [1]. | 60% rinascita [2]. | 100% rinascita. [8+] intatti. |
| **Overdrive** | `scoring`, `gravity` | 3 turni post-rotazione x2 pt. | 5 turni post-rotazione x2 pt. | Merge raddoppiano refill Target. |
| **Eclissi** | `destruction`, `utility` | 10 mosse = distrugge [min]. | Ogni 7 mosse. | Muta blocco peggiore in [3]. |
| **Apocalisse** | `destruction`, `utility` | God-Merge = pulizia [1/2]. | +2500 pti e +50 monete. | Pulisce Muri, Ghiaccio e Anomalie. |
| **Entanglement** | `utility`, `combo` | Portale 🌀: blocchi scambiati +1 valore. | Se uguali, si fondono istantaneamente. | Scambia ora 2 coppie (4 pezzi). |
| **Superconduttore** | `score`, `combo` | CAP dello Streak sale a **5.0x** al livello 1, a **8.0x** al livello 2 (punteggi immensi) e genera un **[10]** al livello 3 dopo tre turni al limite! |

---

## ⚡ 5. Strumenti Base e Artefatti Attivi

Il sistema è stato semplificato per garantire profondità tattica immediata. I Gadget non sono più acquistabili nello Shop, ma integrati come meccaniche di base o Artefatti Boss.

### 5.1 Strumenti Base (Sempre Disponibili)
Questi strumenti sono situati sotto la griglia di gioco. Il loro utilizzo è limitato a **1 volta per Fase** e si ricaricano automaticamente all'inizio di ogni nuova fase.

| Strumento | Descrizione |
| :--- | :--- |
| **Laser (Disruptor)** | Modalità puntamento: distrugge istantaneamente qualsiasi blocco numerico o Muro selezionato. |
| **Joker (Materia Oscura)** | Trasforma il prossimo pezzo in una cella [0] (Joker) che fonde con qualsiasi valore adiacente. |

*(Nota: Il gadget Rewind è stato rimosso per bilanciamento).*

### 5.2 Artefatti Attivi (Rare Boss)
Ottenibili tramite il Draft dopo le fasi Boss. Compaiono **sopra la griglia** come pulsanti rapidi quando pronti all'uso.

| Artefatto | Tag | Meccanica | Effetto |
| :--- | :--- | :---: | :--- |
| :--- | :---: | :---: | :--- |
| **Wormhole** | `utility` | Attivo | Scambia di posto due blocchi scelti sulla plancia (1/Fase). |
| **Detonatore** | `destruction` | Attivo | Provoca un'esplosione 3x3 manuale su un bersaglio selezionato. Distrugge i cubi [1-4] e toglie uno strato ai muri. (CD: 2 Rotazioni). |
| **Evolutore (Supernova)** | `utility` | Attivo | Promuove TUTTI i pezzi presenti sulla griglia (fino al grado 10) di +1 al loro grado attuale. Utilizzabile una sola volta per intera partita (Once per Run). |
| **Big Bang** | `gravity` | Attivo | Mescola completamente la posizione di tutti i blocchi sulla griglia (1/Fase). |
| **Stasi Temporale** | `gravity` | Attivo | Blocca il contatore rotazione per le prossime 5 mosse (1/Fase). |
| **Paradosso Controllato** | `utility` | Passivo | Inverte gli effetti delle Hazards (Nebulose: +1 valore, Buchi Neri: solo Muri). |
| **Sacrificio Rituale** | `destruction` | Passivo | A ogni rotazione sacrifica il cubo di valore più basso. I cubi da 1 a 6 che ne toccano un lato salgono di un livello. |
| **Eco Temporale** | `gravity` | Passivo | Ogni 4ª mossa effettuata è gratuita (non scala il contatore mosse). |
| **Scudo Cinetico** | `utility` | Passivo | Una volta per partita recuperi metà delle mosse iniziali della fase, almeno 5, quando le esaurisci o resti bloccato. Se la plancia è bloccata, elimina anche i cubi da 1 a 3. |
 
---
 
## 👾 6. Fasi Boss (Anomalie)

Ogni **3 Fasi** (Fase 3, 6, 9...), il giocatore affronta una **Fase Boss**. Queste fasi sono caratterizzate da una difficoltà maggiore ma offrono le ricompense più ambite del gioco.

### 6.1 Funzionamento delle Anomalie
-   La scelta effettuata nel negozio determina l'**Anomalia** della fase. Lasciando la selezione iniziale si affronta l'anomalia estratta dal seme della run.
-   L'anomalia resta attiva per l'intera durata della fase.
-   Superare il Target Score "sconfigge" l'anomalia, che sparisce nella fase successiva.

### 6.2 Ricompense Boss
1.  **Ricompense rare.** La prima offerta è una reliquia legata al boss sconfitto, se ne resta una da ottenere. La seconda è estratta fra le rare generiche disponibili. Una volta ottenute tutte le rare affini, entrambe le offerte provengono dal catalogo generico. Si sceglie una sola ricompensa. Le rare hanno slot separati.
2.  **Frammenti Quantici (💠)**:
    -   **Fase 3**: +10 💠 (Bonus primo boss).
    -   **Fase 6+**: +5 💠 per ogni Boss successivo sconfitto.

### 6.3 Catalogo delle Anomalie
| Anomalia | Icona | Effetto di Gioco | Descrizione Tattica |
| :--- | :---: | :--- | :--- |
| **Cinetica** | 🌪️ | Rotazione ogni 2 mosse. | Dilatazione al livello 3 estende l’intervallo a 5 mosse. |
| **Entropica** | 🌑 | No Anteprima / No Hold. | Il "buio" totale. Non puoi vedere il prossimo pezzo né usare la Riserva. |
| **Pietrificante** | 🪨 | Pioggia di Muri. | Non ci sono muri all'inizio, ma ne cade 1 ad ogni rotazione della griglia. |
| **Fotonica** | ⚡ | Mosse ridotte / Punti Scalati. | Fase brevissima ed esplosiva. **Mosse e Moltiplicatore aumentano con le fasi**: P3 (10m, x3), P6 (15m, x5), P9+ (20m, x8). |
| **Orizzonte degli Eventi** | ⭕ | Buco Nero centrale fisso. | Un Buco Nero perenne al centro (2,2) consuma ogni pezzo. L'interfaccia si oscura con un **alone indaco e distorsioni radiali**. Strategia obbligata sui bordi e angoli. |
| **Sismica** | 🌋 | La terra trema (ogni 3 mosse). | Ogni 3 mosse, un blocco casuale scivola lateralmente. Richiede adattabilità costante al cambio di posizione dei pezzi. |
| **Mutante** | 🦠 | Decadimento cellulare (ad ogni rotazione). | Ad ogni rotazione, il blocco di valore più alto sulla plancia viene infettato e declassato di 1 punto valore. Costringe a fusioni rapide prima di perdere pezzi preziosi. |

---

## ⚫ 8. Singolarità (Evento Cataclismatico)

L'evento più raro e spettacolare del gioco. Si attiva quando **tre blocchi di valore 10** si fondono.

### 8.1 Trigger
- Fusione di 3 blocchi `[10]` → il centro diventa `val = 11` → **intercetto Singolarità**

### 8.2 Effetti Meccanici
1. **Distruzione 3×3** attorno al punto di fusione
2. **Distruzione di TUTTI i Muri** presenti sulla griglia (qualsiasi posizione)
3. **Il blocco 11 non resta**: viene anch'esso rimosso dalla griglia
4. **+5.000 punti** bonus istantanei
5. **+1 Moltiplicatore Permanente** (es: da x1 a x2, da x2 a x3) a tutti i punti per il resto della Fase (visibile nel HUD)

### 8.3 Effetti Visivi
- Schermo nero (0.2s fade)
- Sfera nera con alone gravitazionale viola/bianco pulsante
- Anello di accrescimento rotante
- Testo "SINGOLARITÀ" con gradient bianco→viola
- Confetti dorato/viola all'uscita
- Pausa drammatica di 1.8s

### 8.4 Reset
Il moltiplicatore accumulato si resetta a 1x all'inizio di ogni nuova fase e all'inizio di una nuova run.

---

## 🧬 9. Laboratorio e Meta-Progressione

Il Laboratorio funge da Menu Principale (Hub) ed è il fulcro della rigiocabilità a lungo termine, basato sulla valuta persistente: i **Frammenti Quantici (💠)**.

### 9.1 Valuta: I Frammenti Quantici
I frammenti si guadagnano durante ogni run e vengono salvati in locale (`localStorage`).
- **Raggiungere Fase 3**: +10 💠 (Base fissa per aver dimostrato competenza)
- **Superare ogni Fase dopo la 3ª**: +5 💠
- **Contratto Aureo (Lv3)**: +1 💠 a fine fase.
- (Nota: Le reliquie Capitalismo e Assimilazione non generano più frammenti per bilanciamento).

### 9.2 Il Negozio Meta (Meta-Shop)
Nel menu principale, i frammenti spesi sbloccano contenuti permanenti:
- Sbloccare Reliquie potenti che finiscono nel normale pool dello Shop in-game (es. *Riciclatore*, *Risonanza*, *Apocalisse*).
- **Espansione Slot Reliquie**: Sblocca il 5° slot (500💠) e il 6° slot (1000💠).
- Espandere gli slot merceologici dello shop (3 -> 4).
- Sbloccare i **Nuclei Iniziali**.

### 9.3 I Nuclei Iniziali (Le Classi)
All'avvio della partita il giocatore seleziona un "Nucleo" (Core), un modificatore globale che funge da "Classe", stravolgendo le regole base per quella run.

| Nucleo | Descrizione Meccanica |
|--------|-----------------------|
| **Standard** | `core_standard`: Bilanciamento perfetto, nessuna regola alterata. |
| **Pesante** | `core_heavy`: I Muri spawnano fin dalla Fase 1. Prevede l'attivazione anticipata della logica ostacoli. Inizia con la reliquia "Schiacciasassi". |
| **Caotico** | `core_chaotic`: Plancia ruota ogni **3 mosse** invence di 5. Multiplicatore combo di partenza alzato a **x2**. |
| **Avaro** | `core_greedy`: Costi dello shop scontati del 30%, MA bonus oro a fine fase per "mosse avanzate" completamente disattivato. |

---

## ⚠️ 10. Elementi Dinamici della Griglia (Hazards)

La griglia non è uno sfondo passivo. Ad ogni **Cambio di Gravità (Rotazione)**, il gioco calcola la probabilità di far spawnare "Punti Speciali" temporanei sulle celle vuote, creando opportunità tattiche o letali ostacoli.
- **Densità Dinamica**: Il numero di Hazards contemporanei scala con la Fase (fino a 4+ Hotzone e 3 blocchi di Ghiaccio).

### 10.1 Rate di Spawn e Fasi (Calibrazione V3 - Decoupled)
Il sistema di spawn è ora **dissociato**: le Hotzone (positive) e i Malus (negativi) hanno flussi di generazione indipendenti. Questo garantisce che la comparsa di ostacoli non "mangi" le possibilità di ottenere una zona bonus, fondamentale per il recupero nel mid-game (Fasi 6-8).

- **Spawn Hotzone (Positivo)**:
    - Indipendente, controllato ad ogni rotazione.
    - **Chance**: Fase 2-5 (60%), Fase 6-9 (80%), Fase 10+ (95%).
    - **Quantità**: Fase 2-5 (1-2), Fase 6-8 (3), Fase 9+ (4).

- **Spawn Malus (Negativo)**:
    - Indipendente, controllato ad ogni rotazione.
    - **Chance**: Fase 4-5 (40%), Fase 6-9 (60%), Fase 10+ (80%).
    - **Pool**: Scala con le fasi (Ghiaccio, Nebulose, Buchi Neri, Portali, ecc.).

- **Coesistenza e Stacking**: È ora possibile avere sia una Hotzone che un Hazard negativo nella stessa mossa. Inoltre, se una fusione coinvolge più celle Hotzone contemporaneamente, i bonus si sommano (Stacking):
    - 1 Hz: `x5` Punti + `+10/20` Oro.
    - 2 Hz: `x9` Punti + `+20/40` Oro.
    - 3 Hz: `x13` Punti + `+30/60` Oro.

**Scaling Quantitativo**:
- **Hotzone**: Phase 3+ (2), Phase 6+ (3), Phase 9+ (4).
- **Ghiaccio**: Phase 6+ (2 blocchi), Phase 10+ (3 blocchi).

### 10.2 Catalogo Elementi Dinamici
Tutti gli Elementi Dinamici **si resettano (vengono eliminati) immediatamente dopo la rotazione** e prima che la gravità faccia cadere i blocchi. Questo garantisce che i vecchi pericoli (come i Buchi Neri) non consumino i pezzi durante il cambio di gravità. Nuovi pericoli spawnano solo dopo che la griglia si è stabilizzata.

| Id | Nome | Effetto Meccanico | Aspetto Visivo (AAA) |
|---|---|---|---|
| `hotzone` | **Cella Energetica** | Area tattica: Fusioni x5 punti e +10💰 bonus. Se un pezzo della fusione è nella Hotzone, il nuovo blocco nasce lì. | Pavimento pulsante. **Smart Placement**: Compaiono dopo la rotazione/gravità adiacenti a blocchi esistenti. |
| `ice` | **Congelamento Indotto** | Invece di spawnare su una cella vuota, **seleziona casualmente un blocco esistente e lo congela**. Il blocco ghiacciato perde il suo valore, non subisce la gravità e non fonde finché la rotazione non "scongelando" la plancia lo riporta al suo stato originario. | Strato di ghiaccio CSS/Glow cristallino o frost overlay applicato al blocco bersaglio. |
| `nebula` | **Nebulosa Cosmica** | Al termine del movimento gravitazionale, trasforma casualmente il blocco atterrato lì in un `[1]` o `[2]`. | Particelle nebulari viola rotanti e campo di forze. |
| `blackhole` | **Singolarità Ristretta** | Distrugge istantaneamente qualsiasi blocco numerico o Muro che ci cada dentro durante la spinta gravitazionale o per drop volontario. | Buco nero assoluto in puro CSS con anello di accrescimento a rotazione rapida. Effetto distorsione ai confini. |
| `portal` | **Strappo Spaziale** | **Evento Immediato**: Alla generazione (rotazione), seleziona **due blocchi casuali** sulla plancia e **scambia le loro posizioni**. | Particelle luminose in risucchio sui due blocchi scambiati; scia di connessione. |
| `whitehole` | **Buco Bianco** | Generatore di massa: Ogni rotazione "sputa" un blocco [1] o [2] in una cella vuota adiacente. Rischio di intasamento. | Sfera di luce bianca pulsante con onde d'urto azzurre. |
| `corrosive` | **Pozza Corrosiva** | Danno posizionale: I blocchi che si fermano qui perdono -1 al valore. I Muri subiscono +1 danno (si sciolgono). | Liquido verde acido ribollente con vapori tossici. |
| `stasis` | **Campo di Stasi** | Parcheggio tattico: I blocchi su questa cella non possono fondersi, permettendo di "salvarli" per turni successivi. | Griglia esagonale dorata olografica. |
| `prism` | **Prisma di Rifrazione** | Sdoppiamento aritmetico: Se un blocco [3+] atterra qui, si spacca in due blocchi di valore inferiore. | Cristallo rotante cangiante con rifrazione arcobaleno. |
| `repulsor` | **Repulsore Magnetico** | Deviazione cinetica: Non permette ai blocchi di fermarsi sopra. Devia la caduta gravitazionale nelle celle adiacenti. | Disco rosso con scudo energetico ad impulsi. |

### 10.3 Evoluzione Visiva dei Muri 
I muri di pietra, metallo e ossidiana non sono più resi come semplici emoji testuali `(🪨, ⚙️, 💎)`, bensì come **Casse Fisiche 3D/AAA Gradient**:
- Muro Livello 1 (Pietra): Struttura solida marrone polvere / grigio grezzo.
- Muro Livello 2 (Metallo): Box metallico o pannellatura sci-fi grigio-azzurra con riflessi led.
- Muro Livello 3 (Ossidiana): Monolite nero void / alieno con striature o riflessi pulsanti.

---

## 🛠️ Note di Sviluppo & File Chiave
- **`useGameEngine.js`**: Contiene tutta la logica di calcolo fusioni (`findFusions`, `processFusionsAndGravity`), il motore di gravità e i trigger di strumenti/reliquie.
- **`GameContext.jsx`**: Gestisce lo stato globale del gioco, inclusi inventario dei gadget base (`gadgets`) e stati delle anomalie.
- **`constants.js`**: Database delle Reliquie, configurazione palette colori, grandezza griglia (`GRID_SIZE = 5`) e pool degli Hazards.
- **`GadgetDock.jsx`**: UI per l'utilizzo degli strumenti base (Laser e Joker), posizionata in basso.
- **`GameHUD.jsx`**: Gestisce le statistiche vitali e la toolbar superiore per le Reliquie Rare Attive.
- **`GameShop.jsx`**: Gestisce l'interfaccia del negozio e l'acquisto delle reliquie.
- **`TutorialOverlay.jsx`**: Sistema interattivo di onboarding per nuovi giocatori.


### Simulazione di spedizioni multi-fase (Foundations)

`QDROP_RUN_SEEDS=20 npm test -- src/engine/__tests__/runBalance.test.js --reporter=verbose --silent=false`

Il banco di prova parte da startRun, usa le azioni effettive del motore, acquista offerte accessibili, reclama le ricompense dei boss e passa alle fasi successive mantenendo griglia, reliquie, seed e contatori. Riporta il numero di run che completano ciascuna fase 1–6, lanci medi, acquisti e premi boss. La policy è euristica, non rappresenta un giocatore umano; la simulazione è limitata a sei fasi e non copre tutte le strategie, tutte le reliquie o i percorsi opzionali. Non sostituisce test UI o playtest reali. Nessun parametro di bilanciamento viene modificato da questo test.


### Registro delle scoperte — prima versione

Dodici obiettivi persistenti in tre categorie (esplorazione, fisica, ricerca), con premi una tantum in frammenti. Il progresso deriva dai record già salvati e riconosce i traguardi storici; i record di combo, blocchi e muri si aggiornano alla fine della run. I premi sono riscossi manualmente nel menu Scoperte e conservati nel backup del profilo. Le soglie e le ricompense sono iniziali, da calibrare dopo i playtest. Non sono ancora implementate maestria dei nuclei, missioni specifiche delle run o nuove risorse.


### Core Mastery V1

Persistent per-core rank 0–III; I requires phase 3, II cumulative characteristic events, III same-run proof at phase 6 or later. Earn 5/10/15 one-time fragments, 180 total across six cores. Standard random runs only; legacy run saves remain playable without mastery. See [Core Mastery implementation contract](docs/CORE_MASTERY.md) for precise rules, threshold study and persistence semantics. No core configuration modifiers in V1.
