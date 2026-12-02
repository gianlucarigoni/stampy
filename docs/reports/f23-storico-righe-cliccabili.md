# Report: f23 — F23 — Storico cliente: righe cliccabili verso /r/:id (senza «Richiedi di nuovo»)

- **Issue:** #107
- **Branch:** feat/f23-storico-righe-cliccabili
- **Data:** 2026-12-02

## Obiettivo

Rendere cliccabili verso `/r/:id` le righe dello storico **cliente** (staff/owner invariati) e far comparire «Richiedi di nuovo»
in `/r/:id` **solo** quando si arriva dal flusso della visita, distinguendo l'ingresso con lo `state` del router invece del
`sessionStorage`. Da storico: niente animazione `fresh`, niente `RewardDialog`, niente `markRewardSeen`, niente card con il saldo
attuale per le approvate. Solo frontend, fuori dal TDD.

## Decisioni e motivazioni

1. **Ingresso nello `state` del router** (`utils/requestOrigin.ts`, nuovo): `{ from: 'visit', venueId }` dalla pagina Visita
   (`router.replace`), `{ from: 'history' }` dalle righe dello storico (`RouterLink`). Lo `state` appartiene alla voce della
   cronologia: sopravvive al ricaricamento, una scheda nuova o un URL digitato non lo hanno → default senza pulsante.
   - Il `venueId` per «Richiedi di nuovo» viaggia nello stesso `state` (prima stava nel `sessionStorage` con
     `writeTab('stampy.request.<id>')`, ora **rimosso**: era la causa del difetto). `GET /requests/:id` continua a non dare il
     `venueId` (B15).
   - Scartato: query string (`?from=history`): visibile, copiabile e condivisibile, sporca l'URL. Scartato: variabile in memoria
     a livello di modulo: non sopravvive al ricaricamento (criterio 2).
   - Non è un controllo di sicurezza: commento nel codice con il rimando a CONTEXT §4.3 e §5.6, nessun controllo backend.
2. **Freccia «Indietro»**: riuso quella dell'header (`AppLayout.vue`, stesso posto di storico/profilo) invece di aggiungerne una
   nella pagina; compare su `/r/:id` solo con `from === 'history'` e chiama `router.back()` (stessi filtri, perché lo storico tiene
   i filtri nella query). La pagina Visita e la scheda nuova non la mostrano (verificato negli e2e).
3. **Focus restituito alla riga**: vue-router salva nello `state` della voce dello storico il percorso a cui si è andati avanti
   (`history.state.forward = '/r/<id>'`). `RequestHistory` lo legge al montaggio (solo audience cliente) e, alla prima pagina
   caricata, porta il focus sul link di quella riga. Niente storage aggiuntivo.
   - Limite: se la riga stava in una pagina caricata con «Carica altri», al ritorno si ricarica solo la prima pagina e il focus
     non viene spostato (la riga non c'è). Vedi lacune.
4. **Riga come link «stirato»**: il nome del locale è il `RouterLink`, con un `::after` assoluto che copre tutta la riga
   (`.hist-row` è già `position: relative`). Così markup della riga, gruppi per giorno e stile `is-prize` restano uguali e l'area
   tappabile è la riga intera (minimo 56 px; misurate 69–90 px). L'anello di focus unico (`--app-ring`, 3 px) è disegnato sul
   `::after`, con `outline-offset: -3px` perché `.hist-list` ha `overflow: hidden`. Hover: sottolineatura del nome.
   Scartato: avvolgere tutta la riga in `<a>`: con i `:last-child` e il `li[data-row]` usato da «Carica altri» per il focus
   avrebbe richiesto di toccare più stile e logica.
5. **Nome accessibile** (`aria-label` del link): esito, poi le stesse parti della seconda riga («2 timbri» letto «+2 timbri», come
   nella pagina della richiesta; «Premio riscattato: nome»; «Nessun timbro»), poi locale e data completa. Esempi reali:
   «Richiesta approvata, +2 timbri, E2E mx69yfgu, 02 dicembre 2026 alle ore 16:21»,
   «Richiesta approvata, Premio riscattato: Caffè E2E, …». Esiti: «Richiesta approvata», «Richiesta non confermata»,
   «Richiesta scaduta», «Richiesta in attesa». Il testo visibile (nome del locale) è contenuto nel nome (label-in-name).
6. **Approvata da storico**: card con il nome del locale (prima lo dava la `StampCard`, che qui non c'è più), avviso
   «Premio riscattato: nome» **senza** il corpo «Lo staff lo sa già: ti consegna il premio.» (fuori luogo per una richiesta vecchia)
   e «Richiesta approvata» con «+N timbri». Gli avvisi hanno `mb-0` per non sommare il margine di Bootstrap al `gap`.
7. **Rifiutata/scaduta da storico**: avviso e codice card di oggi + testo nuovo «Per una nuova richiesta avvicina il telefono al tag
   o inquadra il QR.». Senza `state` (scheda nuova) resta il testo di prima «Avvicina di nuovo il telefono al tag del locale per fare
   una nuova richiesta.».
8. **In attesa da storico**: schermata di attesa di oggi con polling (con la card del saldo, come oggi). Se durante l'attesa la
   richiesta viene approvata, la pagina passa alla vista «da storico» (senza animazione né dialog): applico alla lettera
   «da storico: nessuna animazione `fresh`, nessun `RewardDialog`». Da validare (vedi sotto).
9. `fresh` e il dialog del premio del flusso normale (visita → attesa → approvata) **non** sono cambiati: la condizione aggiunge solo
   `!fromHistory`.

## Assunzioni e cose da validare

- **Testi da confermare** dal proprietario: «Per una nuova richiesta avvicina il telefono al tag o inquadra il QR.» e il formato del
  nome accessibile delle righe (punto 5; la data esce da `toLocaleString('it-IT')` come «02 dicembre 2026 alle ore 16:21»).
- Da validare: il caso del punto 8 (richiesta in attesa aperta dallo storico e approvata mentre la si guarda: niente dialog del
  premio su quel dispositivo; il premio resta «non visto» e il dialog comparirebbe solo aprendo `/r/:id` senza `state`).
- Da validare a mano su dispositivo reale: lettura del link con lo screen reader (TalkBack/VoiceOver) e prova in due schede con il
  browser vero (fatta solo in Playwright, con contesti separati).
- Duplicare la scheda (funzione del browser) copia anche cronologia e `state`: in quel caso il pulsante resta. È coerente con
  «sopravvive al ricaricamento» e non è sicurezza.

## File toccati e test

- File:
  - `stampy-frontend/src/utils/requestOrigin.ts` (nuovo): lettura tipizzata dello `state` di ingresso.
  - `stampy-frontend/src/views/CustomerVisitView.vue`: naviga con `state: { from: 'visit', venueId }`; tolto `writeTab`.
  - `stampy-frontend/src/views/CustomerRequestView.vue`: tolto `readTab`; `venueId` dallo `state`; ramo «da storico».
  - `stampy-frontend/src/components/AppLayout.vue`: freccia «Indietro» su `/r/:id` da storico → `router.back()`.
  - `stampy-frontend/src/components/RequestHistory.vue`: righe cliente come `RouterLink` con `aria-label`; focus restituito.
  - `stampy-frontend/src/styles/components.scss`: `.hist-link` (link stirato, anello di focus sulla riga).
  - `stampy-frontend/e2e/history.mjs`, `stampy-frontend/e2e/customer-area.mjs`: casi F23.
- Test backend: nessuno aggiunto o tolto; backend non toccato. Totale della suite 543 → 543.
- e2e (dal worktree, `E2E_APP_URL=http://localhost:5175`, `E2E_SHOTS` nello scratchpad, `OTP_PROVIDER=console`):
  - `history.mjs`: 171 ✔ (+22 F23: righe staff senza link; ogni riga cliente è un link a `/r/:id`; riga intera tappabile ≥ 44 px;
    nome accessibile; approvata con premio da storico senza dialog, card, «Premio disponibile» né pulsante, premio non segnato
    come visto, anche dopo ricarica; «Indietro» → storico con focus sulla riga e anello visibile da tastiera; rifiutata e scaduta
    filtrate, testo nuovo, «Indietro» che mantiene il filtro e il focus; in attesa con «Indietro»; scheda nuova: il dialog del
    premio si apre ancora, niente «Indietro», rifiutata senza pulsante e col testo vecchio).
  - `customer-area.mjs`: 93 ✔ dopo il rebase (+6 per tema, con un cliente a parte: da visita «Richiedi di nuovo» presente e niente
    «Indietro»; dopo ricarica ancora presente; scheda nuova senza pulsante; il pulsante riporta a `/v/:venueId`; audit 44 px e
    niente scroll orizzontale).
  - `npm run e2e` completo dopo `git fetch` + rebase su `main` (con F27): tutti verdi (17, 61, 21, 16, 125, 93); `history.mjs` 171 ✔.
- **Giri rossi** (e2e.md):
  - Riscaldamento di `history.mjs`: 2 ✘ di check nuovi miei, non del prodotto: (a) «accessible name: outcome, stamps, venue, full
    date» — la regex non prevedeva «alle ore» nel formato italiano della data; corretta la regex. (b) «the whole row is the tap
    area…» — `scrollIntoView` con lo `scroll-behavior: smooth` dell'app non spostava subito la pagina ed `elementFromPoint` cadeva
    fuori dalla viewport (`undefined`); nel test ora `behavior: 'instant'`. Il giro successivo aveva ancora rosso (b), prima della
    correzione. Poi due giri verdi consecutivi e la suite completa verde.
  - Dopo il rebase su `main` (F27 appena entrato): `customer-area.mjs` 2 ✘ (uno per tema) su «profile: a card but no requests, so
    no «Storico richieste» (F27)». Causa: il mio blocco F23 creava una richiesta con lo **stesso** utente del check di F27, prima del
    check. Il check di F27 non è stato toccato: ho spostato il blocco F23 su un cliente a parte (`area-f23-<tema>`). Poi
    `customer-area.mjs`, `npm run e2e` e `history.mjs` verdi.
- `npm run type-check` e `npm run build` puliti.
- Screenshot Playwright (fuori dal repo, nello scratchpad della sessione): storico + approvata/rifiutata/scaduta/in attesa aperte
  dallo storico, 360 e 390 px, chiaro e scuro (20 PNG), guardati a vista.

**Non verificato:** tablet/desktop (`50-responsive-spec.md`, F13); screen reader reale; dispositivo fisico; `t6d.mjs` ed
`email-request.mjs` (fuori da `npm run e2e`, non toccano queste pagine) non rilanciati.

## Modifiche proposte ai documenti

### CODEBASE.md

§8, riga «toccare la Richiesta del cliente…», aggiungere: «ingresso letto da `utils/requestOrigin.ts` (`state` del router:
`from: 'visit'` con `venueId` dalla Visita → «Richiedi di nuovo»; `from: 'history'` dallo storico → niente `fresh`, dialog del
premio e saldo; senza `state` nessun pulsante) + freccia «Indietro» in `components/AppLayout.vue` (`router.back()`)».

§8, riga «toccare lo storico», aggiungere: «righe del cliente = `RouterLink` a `/r/:id` con `state: { from: 'history' }` (link
stirato `.hist-link`, `aria-label` da `rowLabel`); al ritorno il focus va alla riga letta da `history.state.forward`; righe staff
non cliccabili».

Dove si descrivono Visita/Richiesta: togliere il riferimento al `sessionStorage` `stampy.request.<id>` (non esiste più;
`utils/tabStorage.ts` resta per il login e l'eliminazione dell'account).

### BACKLOG.md

- F23 → §8 (fatta, 2026-12-02), con i due testi da confermare.
- La parte backend opzionale (`createdAt`/`resolvedAt` in `GET /requests/:id`) **non** è stata fatta. Non la ritengo necessaria
  per F23: lo storico mostra già data e ora nella riga e il nome accessibile la ripete. Se il proprietario vuole la data anche in
  `/r/:id`, resta valida come voce a parte con i test dell'issue: `describe('GET /requests/:id')` →
  `it('restituisce createdAt e resolvedAt per una richiesta chiusa')`, `it('restituisce resolvedAt nullo se in attesa')`,
  `it('restituisce 404 per una richiesta di un altro cliente')`.

## Lacune emerse e task suggerite

- Focus non restituito se la riga aperta stava oltre la prima pagina («Carica altri»): lo storico ricarica solo la prima pagina.
  Possibile voce: ricordare quante pagine erano caricate (o il cursore) nello `state` della voce dello storico.
- Nessun indizio visivo che la riga sia cliccabile oltre alla sottolineatura in hover (che sul telefono non c'è). Il mockup
  `cliente-b` non prevede chevron: eventuale decisione di design (es. chevron a destra o tinta al tocco).
- I rami esistenti di `/r/:id` (rifiutata/scaduta e approvata del flusso normale) hanno lo stesso doppio spazio (margine
  dell'`.alert` di Bootstrap + `gap` di `.page-stack`) che ho tolto nel ramo nuovo: rifinitura di stile da una voce a parte.
- `history.mjs` non è nello script `npm run e2e`: valutare se aggiungerlo.

## Problemi di ambiente

Nessuno. `worktree-start.sh` uscito con 0, `OTP_PROVIDER=console`, server avviati con `npm run dev` dal worktree (api 3002,
web 5175).

## Cosa ho capito e cosa no

- Chiaro: comportamento atteso e «Cosa NON fare» dell'issue; il prompt della task chiedeva di non fare la parte backend.
- Ambiguo: «freccia Indietro» — l'ho interpretata come la freccia dell'header già usata da storico/profilo (stesso posto, «un solo
  modo di fare ogni cosa»), non come un pulsante dentro la pagina. Ambiguo anche il caso «in attesa da storico poi approvata»
  (punto 8).
