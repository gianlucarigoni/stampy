# Report: f29 — F29 — Coda staff: card scaduta come alert giallo e focus sulla richiesta guardata

- **Issue:** #117
- **Branch:** feat/f29-scaduta-alert-scroll-anchor
- **Data:** 2026-12-02

## Obiettivo

Nella coda dello staff la card chiusa («Scaduta» / «Già gestita») non resta più una card grande quanto una in attesa
(altezza bloccata di D25): diventa un alert giallo piccolo con «Chiudi». Al posto dell'altezza bloccata, una
compensazione dello scroll tiene ferma sullo schermo la card che lo staff sta guardando quando le card sopra cambiano
altezza (issue #117, decisione del proprietario del 2026-12-01; riapre la parte «stessa altezza» di D25).

## Decisioni e motivazioni

1. **Card chiusa = `AppAlert` `warning` dismissible**, come l'esito «Rifiutata»: titolo «Scaduta» / «Già gestita» /
   «Non più in coda», riga `codice · HH:MM · nome` (nome solo se c'è), testo invariato («Il cliente può rifare la
   richiesta.», «Un collega l'ha già confermata.», «Un collega l'ha già rifiutata.», «Un collega l'ha già gestita.»,
   «La richiesta non è più disponibile.»; testi da confermare). «Chiudi» è la X di `AppAlert` (44×44 px, verificata
   negli e2e), con etichetta accessibile «Chiudi {codice}». Resta finché non si chiude (D25, solo UI).
   - `AppAlert` ha una prop opzionale nuova, `dismissLabel` (default «Chiudi avviso»): gli altri usi non cambiano.
     Serve perché con più alert chiusi in coda «Chiudi avviso» non direbbe quale.
   - Scartato: un pulsante «Chiudi» testuale sotto il testo (alert più alto, diverso dall'esito «Confermata/Rifiutata»
     che l'issue prende a modello).
   - Il mockup `design-review/mockup/staff/staff.html` (Q07) mostra ancora la card ad altezza bloccata: è superato dalla
     decisione dell'issue.
2. **Compensazione dello scroll: `composables/useScrollAnchor.ts`**, chiamato da `StaffQueueView` sulla lista.
   - **Ancora**, in quest'ordine: la card sotto un dito che sta premendo (fino a 0,5 s dopo il rilascio), la card col
     focus se è sullo schermo, la card più vicina al centro dello schermo.
     La prima regola **aggiunge** qualcosa all'issue (che dice «focus, altrimenti centro»): su iPhone/Safari toccare un
     pulsante non gli dà il focus, quindi senza questa regola un tocco su una card lontana dal centro non la terrebbe
     ferma. Copre il punto «un tocco già iniziato non deve cadere su un altro pulsante» (verificato negli e2e: senza
     compensazione il tocco tenuto finisce su un'altra card).
   - **Quando**: `onBeforeUpdate` misura il `top` dell'ancora, `onUpdated` lo rimisura e fa `scrollBy` della
     differenza con `behavior: 'instant'` (l'app ha `scroll-behavior: smooth` globale da Bootstrap). Tutto nello stesso
     task, prima che il browser disegni: nessuna animazione, niente da fare per `prefers-reduced-motion`. Ogni cambio di
     una card della coda passa dalla vista (stati, ordine, errori, orologio), quindi gli hook della vista bastano.
   - **Ancora che cambia altezza** (la card guardata scade): il suo `top` non cambia, quindi nessuna compensazione; si
     trasforma al suo posto e le card sotto salgono. **Ancora rimossa** («Chiudi» sulla card guardata): niente da tenere.
   - **`overflow-anchor: none`** su lista e card (prima `auto`): decide un solo meccanismo, uguale su tutti i browser.
     Scartato: affidarsi a `overflow-anchor` (Chromium sceglie come ancora la prima card visibile, non quella guardata;
     su Safari il supporto non l'ho verificato e non lo affermo).
   - Scartata un'alternativa con `ResizeObserver`: più codice, e nella coda non ci sono cambi d'altezza che non passino
     dalla vista.
3. **Via l'altezza bloccata**: tolti `heights` e `heightOf` da `StaffQueueView.vue` e la prop `frozenHeight` da
   `QueueCard.vue`. Nessun ritardo aggiunto. Polling 3 s, Conferma/Rifiuta/Annulla (D27), «Nuova» (D28), stepper F28,
   D26 e `TAP_GUARD_MS` invariati.
4. **«↑ N nuove»**: prima contava le richieste nuove solo se lo staff era già sceso (`scrolled`). Con la compensazione
   una nuova in cima può finire sopra lo schermo anche partendo da poco sotto l'inizio: ora, dopo il disegno, si contano
   le card nuove il cui inizio è finito sotto la barra fissa. Senza questa correzione una richiesta nuova poteva restare
   nascosta senza avviso.
5. **Nuova richiesta in cima con la pagina in alto**: seguo l'issue alla lettera, la card guardata non si sposta anche a
   scroll 0; la nuova resta sopra e compare «↑ 1 nuova». **Da confermare in prova**: se lo staff preferisce vedere
   arrivare le richieste quando è in cima, basta non compensare a `scrollY = 0` (una riga nel composable).
6. **Frecce su/giù (tondino)**: non fatte, come da issue.

## Assunzioni e cose da validare

- **Non verificato su dispositivo**: iPhone/Safari, Android, screen reader. Procedura per il proprietario:
  1. Avviare l'app (`npm run dev`) e aprire la coda `/staff/<venueId>` sul telefono nella stessa rete (Vite con
     `--host`, se serve) o con un tunnel.
  2. Creare 5 richieste di timbro con 5 clienti diversi (es. da 5 schede in incognito, o con le fixture di
     `e2e/lib.mjs`).
  3. Sul telefono scorrere finché la terza card è a metà schermo; da un altro dispositivo (o con l'API) far confermare
     la prima e la seconda da un collega: la terza non deve muoversi. Poi «Chiudi» su un alert sopra (scorrendo):
     idem.
  4. Creare una nuova richiesta: la card guardata resta ferma, in alto compare «↑ 1 nuova».
  5. Tenere il dito su «Conferma» di una card mentre un collega gestisce una card sopra; rilasciare: deve partire
     «Confermo …» sulla card toccata (poi «Annulla»).
  6. Lasciar scadere la card guardata (o accorciare `expires_at` nel DB di prova): diventa l'alert al suo posto,
     le card sotto salgono.
  7. Ripetere in tema scuro e su Android (Chrome). Annotare l'esito in T5 (#39) o nel commento dell'issue.
- Il tema scuro è verificato solo dagli e2e (attributo del tema, assenza di overflow) e da uno screenshot a 360 px che
  ho guardato: l'alert è leggibile. Il resto della resa a occhio non è verificato.
- Testi degli alert: invariati, da confermare.
- La stima «Scaduta / Già gestita» senza `409` usa ancora l'orologio del dispositivo (com'era): non toccata.

## File toccati e test

- File:
  - `stampy-frontend/src/composables/useScrollAnchor.ts` (nuovo)
  - `stampy-frontend/src/components/QueueCard.vue` (ramo `closed` come `AppAlert`, via `frozenHeight`, `overflow-anchor: none`)
  - `stampy-frontend/src/components/ui/AppAlert.vue` (prop `dismissLabel`)
  - `stampy-frontend/src/views/StaffQueueView.vue` (via `heights`, `useScrollAnchor`, conteggio di «↑ N nuove»)
  - `stampy-frontend/e2e/lib.mjs` (helper `queueAnchorScenario`), `e2e/t6d.mjs`, `e2e/feedback.mjs`
- Test: backend non toccato, nessun test Vitest aggiunto da F29 (frontend fuori dal TDD). `/verify` sul branch
  ribasato: 543 ✔, 0 ✘ (BASELINE 528); i 15 in più vengono da `main` (B50, già integrato prima del rebase), non da F29.
- E2e (Chromium headless, `E2E_APP_URL=http://localhost:5175`, slot 2, dopo il rebase su `main` a `f13aac0`):
  - `staff-input` 17 ✔ (invariato)
  - `feedback` 45 → 61 ✔ (+16: scenario F29 a 390 px chiaro)
  - `t6d` 69 → 134 ✔ (+64: scenario F29 a 360 e 390 px, chiaro e scuro; +1 in §10; §7 riscritta per l'alert piccolo)
  - Scenario F29 (`queueAnchorScenario`): 5 card, la terza a metà schermo; la prima e la seconda diventano
    «Già gestita», «Chiudi» sulla prima, una nuova in cima: il `top` della terza non cambia (±1 px, misurato 0–0,5 px);
    «↑ 1 nuova» compare; un tocco tenuto su «Conferma» della quarta mentre la lista cambia finisce sulla quarta; la terza
    scade: resta al suo posto e le successive salgono; alert piccolo (380 → 121 px a 390), codice, ora, nome, testo,
    «Chiudi» 44×44, niente `min-height` residuo. La quinta card serve solo a lasciare pagina sotto lo schermo, così il
    browser non deve limitare lo scroll.
  - Eseguito 12 volte di fila (3 × 4 combinazioni): 192 ✔, 0 ✘.
  - **Prova di mutazione**: con lo `scrollBy` disattivato lo scenario dà 7 ✘ (la terza si sposta di 260–430 px, il tocco
    tenuto finisce su un'altra card).
- `npm run type-check` e `npm run build` puliti, anche dopo il rebase.

### Esecuzioni fallite (dichiarate)

- `staff-input`, primo giro: timeout in attesa del campo quantità al primo caricamento, con Vite appena avviato
  (compilazione a freddo). Secondo giro e successivi 17 ✔.
- `t6d`, primo giro prima del rebase: timeout di 30 s su un `boundingBox` all'inizio dello scenario F29, non più
  riprodotto (le 12 esecuzioni sopra e tutti i giri seguenti verdi). Causa non trovata; probabilmente un rallentamento
  della macchina.
- `t6d` dopo il primo rebase: fallito **due volte** nella §6 («Confermata» non compare). Mi sono fermato e l'ho detto al
  proprietario, che mi ha chiesto di indagare. **Causa (riprodotta e tracciata)**: il test cliccava «Conferma» 50–80 ms
  dopo l'arrivo delle card, dentro il ritardo voluto di 300 ms sui tocchi (`TAP_GUARD_MS`), quindi il tocco veniva
  ignorato. Era una corsa del test già presente prima di F29: le altre sezioni usano `appear()` (attesa di 450 ms), la §6
  no. Corretto il test (`appear(code2); appear(code3)`), nessun cambio al codice dell'app.
- Nei giri di verifica dopo la correzione sono emerse altre due corse dei test, una per giro, ciascuna passata al
  secondo tentativo:
  - §12 «picker with 2 venues»: il titolo «I tuoi locali» compare prima che la lista sia caricata (`onMounted(load)`) e
    il test contava i link subito. Corsa già presente: ora il test aspetta il secondo link.
  - Scenario F29, 360/chiaro, spostamento di 1,5 px: la prima misura cadeva ancora dentro lo scroll animato del test
    (`scroll-behavior: smooth`). Ora il test scorre con `behavior: 'instant'`.

  Dopo le correzioni: `t6d` 134 ✔ due volte di fila, poi di nuovo dopo il secondo rebase.

## Modifiche proposte ai documenti

### CODEBASE.md

§ struttura, riga di `components/QueueCard.vue`: sostituire «…invio, esito, «Scaduta» / «Già gestita»;…» con:
«…invio, esito, «Scaduta» / «Già gestita» come alert giallo piccolo (`AppAlert` `warning`, titolo, `codice · HH:MM ·
nome`, testo, «Chiudi {codice}» 44 px; F29, niente più altezza bloccata);…».

§ struttura, aggiungere in `composables/`:
«`useScrollAnchor.ts`   (F29) tiene ferma sullo schermo la card guardata quando cambiano altezza le card sopra: ancora =
card premuta (fino a 0,5 s dopo il rilascio), poi card col focus se visibile, poi card più vicina al centro; `top`
misurato in `onBeforeUpdate` e in `onUpdated`, `scrollBy` istantaneo della differenza, prima del disegno.
`overflow-anchor: none` su lista e card.»

§ «Coda dello staff», sostituire la frase **Geometria stabile (D25)** con:
«**Geometria stabile (D25, rivista in F29)**: una richiesta che sparisce dalla coda o dà `409` resta come alert giallo
piccolo «Scaduta» / «Già gestita» finché non si preme «Chiudi»; la card guardata non si sposta quando cambiano altezza
le card sopra (`useScrollAnchor`, compensazione dello scroll, nessuna animazione; se scade la card guardata si trasforma
al suo posto); messaggi sotto i pulsanti solo quando servono (F28); tocchi ignorati per 300 ms dopo un cambio della
lista (`TAP_GUARD_MS`). «↑ N nuove» conta le richieste nuove finite sopra lo schermo dopo la compensazione.»

§7 e2e: `feedback.mjs` 61 check, `t6d.mjs` 134 check (scenario F29 `queueAnchorScenario` in `e2e/lib.mjs`, a 360 e
390 px, chiaro e scuro); aggiungere alla cronologia «(2026-12-02, task F29, slot 2): `staff-input` 17, `feedback` 61,
`t6d` 134 ✔».

### BACKLOG.md

- §8 (fatto, 2026-12-02): «F29 (#117) Coda staff: card scaduta come alert giallo piccolo e compensazione dello scroll
  sulla card guardata (`useScrollAnchor`, via altezza bloccata). Prova su iPhone/Safari e Android da fare (procedura nel
  report F29, voce T5 #39).»
- D25 nel testo della coda: «stessa altezza» non vale più.
- Proposta (resta `TO-DECIDE`, P4, come dice l'issue): tondino con freccia su/giù che riusi «↑ N nuove» e conti anche
  gli alert chiusi fuori vista, solo se in prova le card chiuse sfuggono.

## Lacune emerse e task suggerite

- **Comportamento in cima alla pagina** (decisione 5): da confermare nella prova con lo staff.
- **Due colonne (D31/F13)**: la compensazione lavora sullo scroll del documento; con F13 andrà riverificata (stesso
  composable, ancora per colonna se le colonne scorrono separate).
- **Mockup Q07** (`design-review/mockup/staff/staff.html`) mostra ancora la card ad altezza bloccata: da aggiornare
  nella fase di design, se serve.
- **e2e: attese dopo il caricamento** in altri script: il pattern «titolo visibile → conta subito» della §12 di t6d può
  esserci altrove (non ho controllato gli altri script).

## Problemi di ambiente

- Nessun errore di worktree, Docker, database o porte. `worktree-start.sh` regolare (slot 2: api 3002, web 5175, DB
  `stampy_wt_f29`).
- `main` è avanzato due volte durante la task (F22/F24, poi F19/B50): due rebase senza conflitti, nessuna migrazione o
  dipendenza nuova; type-check, build ed e2e rieseguiti dopo ciascuno.

## Cosa ho capito e cosa no

- Chiaro: il comportamento atteso dell'issue e i vincoli (niente altezza bloccata, niente ritardi, D26–D28 e F28
  invariati).
- Aggiunta mia, da confermare: l'ancora «card premuta» oltre a focus e centro (decisione 2).
- L'issue chiede di verificare se `overflow-anchor` basta: ho scelto di non affidarmici (decisione 2) invece di
  misurarne il comportamento su Safari, che da qui non posso provare.
