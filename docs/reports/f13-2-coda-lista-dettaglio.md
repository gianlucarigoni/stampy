# Report: f13-2 — F13-2 — Responsive: coda staff lista + dettaglio

- **Issue:** #127 (F13-2); nella stessa task **F45 (#144)** «“Chiudi avviso” uguale per tutti gli esiti della QueueCard» (la chiude `/docs-sync`, non io)
- **Branch:** feat/f13-2-coda-lista-dettaglio
- **Data:** 2026-12-04

## Obiettivo

Coda dello staff su due colonne da 768 (D35 A): lista a sinistra (264 sul tablet, 360 da 992) e dettaglio della richiesta
selezionata a destra, con le scelte F39-1, F39-2, F39-3, F39-7 decise il 2026-12-03 e i requisiti lasciati da F13-1.
Sotto 768 la coda resta identica. In più F45: `dismiss-label` con il codice anche negli esiti «Confermata» e «Rifiutata».

## Decisioni e motivazioni

- **Una card per richiesta resta montata anche da 768** (`StaffQueueView`): la colonna del dettaglio contiene le stesse
  `QueueCard` del telefono, tutte, e mostra (`v-show`) solo quella selezionata, con la prop nuova `detail`. Così la
  quantità digitata in una richiesta sopravvive al cambio di selezione e alla rotazione telefono ↔ tablet (la quantità
  vive nella card, come da F11/F28). Scartato: un solo `QueueCard` del selezionato con `:key` (perderebbe la quantità a
  ogni cambio) o spostare la quantità nella vista (refactor di F28, rischioso per il polling).
- **Esito condiviso tra riga e dettaglio**: l'alert di esito/chiusura della `QueueCard` è ora `components/QueueOutcome.vue`,
  usato dalla card e dalla riga della lista (50 §0.3: «esito e chiusa = gli stessi `AppAlert` della `QueueCard` con
  «Chiudi»»). Lì sta anche **F45**: tutti e cinque gli alert hanno `dismiss-label` «Chiudi {codice}».
- **Riga nuova** `components/QueueRow.vue` (`<li>` con un `<button>` che seleziona, `aria-current="true"`,
  `aria-controls="queue-detail"`): codice 17, nome o «Nome non indicato» in corsivo, «da X · scade tra Y», chip «Nuova» o
  «Premio»; selezionata = bordo 2 px `text` + barra 4 px `action` a sinistra; invio ritardato = riga `info`
  «Confermo N prodotti · invio tra N s»; esito/chiusa = `QueueOutcome`. Hover `surface-2` + `pointer` solo con puntatore
  preciso (50 §5). Il testo «scade tra…» è la funzione `expiryText` esportata da `QueueCard.vue` (una sola regola).
- **Dettaglio** (`QueueCard` con `detail`): bordo 2 px `text`, padding 24, codice 36 (`nowrap`), nome 19, stepper 56,
  Conferma 64, Rifiuta 48, 16 tra i due, messaggi sotto i pulsanti. Sotto 768 i due gruppi nuovi del template
  (`.queue-info`, `.queue-act`) sono `display: contents`: la card del telefono non cambia.
- **F39-7**: colonna azioni a destra (280, `column-gap` 32) con `@container queue-detail (min-width: 600px)`; il container è
  la colonna del dettaglio. Misurato: a 768 (dettaglio 416) e 1024 (560) sotto; a 1180 e 1440 a destra.
  **Scostamento dal mockup**: nel mockup la colonna azioni è allineata in basso (`justify-content: flex-end`); l'ho
  allineata **in alto**, perché in basso un messaggio sotto «Rifiuta» (quantità non valida, errore) farebbe salire
  «Conferma», contro la regola di F28 («i messaggi non spostano mai Conferma / Rifiuta»).
- **F39-1** (scroll unico + dettaglio sticky): `useScrollAnchor` accetta ora `container` e selettore letti a ogni
  aggiornamento (card sul telefono, righe da 768) e un terzo parametro `preferred` (la riga selezionata). Ordine:
  riga premuta → riga selezionata → focus → centro. **Precisazione mia**: la riga selezionata vale come ancora solo se è
  a schermo (come il focus): se lo staff ha fatto scorrere la lista lontano dalla selezionata, l'ancora è la riga che sta
  guardando. Il dettaglio è `sticky` sotto la barra (`top`: header + barra + 12).
- **«↑ N nuove» e «Chiudi tutti» nella barra da 768**, sulla riga del titolo (alta 48 come i pulsanti), come nel mockup
  Q05/Q12. Motivo trovato dall'e2e: con «↑ 1 nuova» sotto il titolo la barra cresceva di 60 px e il dettaglio sticky
  scendeva di 60 px (criterio 3 violato). Ora né l'uno né l'altro cambiano l'altezza della barra. Sotto 768 restano dove
  erano. Da 768 «↑ N nuove» compare già da `scrollY > 8` (una riga, 88, è più bassa della soglia di 120 del telefono).
- **F39-2 / F39-3**: all'apertura è selezionata la prima della lista; da lì la selezione cambia solo con un tocco su una
  riga. Dopo «Chiudi» della selezionata (dalla riga o dal dettaglio) nessuna selezione e il dettaglio mostra
  «Nessuna richiesta selezionata» / «Tocca una richiesta nella lista.» (testo dei mockup, **da confermare**); il focus va
  sul segnaposto (`tabindex="-1"`), non in cima alla pagina. Se scade la selezionata resta selezionata: alert nella riga
  e nel dettaglio; lo annuncia solo il dettaglio (l'alert della riga ha `announce=false` quando è selezionata).
- **Tocco sulle righe**: anche la selezione ignora i tocchi nei 300 ms dopo l'arrivo di richieste nuove (`TAP_GUARD_MS`,
  invariato): una riga spostata sotto il dito non deve diventare la selezionata e poi essere confermata.
- **Requisiti di F13-1** fatti tutti: `setQueueCount(live.length)` nel `watch(live, …)` del titolo e `setQueueCount(null)`
  in `onUnmounted`; `.queue-bar` con `top: var(--app-sticky-top)`; `meta: { width: 'wide' }` su `staff-queue`;
  `scroll-padding-top` che conta la barra: la vista scrive l'altezza della barra in `--queue-bar-h` (ResizeObserver) e una
  regola nuova in `components.scss` (`html:has(.queue-bar)`, da 48em) la somma a header + 16.
- Coda vuota da 768: card piccola (max 480) centrata (Q02). Scheletro da 768: 3 righe + un blocco di dettaglio (Q09).
  Sotto `max-height: 31em` (zoom 400%) da 768 barra e dettaglio non sono sticky (50 §6).
- Non toccati: polling 3 s, D26–D28, stepper di F28, «Annulla» (D27), backend, file di F13-3/F13-4/C34.

## Assunzioni e cose da validare

- **F39-2, coda aperta vuota**: ho letto «all'apertura» come «la prima volta che la lista ha richieste»: se la coda è
  vuota quando la si apre, la prima richiesta che arriva viene selezionata; dopo la prima selezione non succede più (F39-3).
  Alternativa: nessuna selezione se la coda era vuota all'apertura. Da confermare.
- Testi da confermare: «Nessuna richiesta selezionata», «Tocca una richiesta nella lista.» (con il punto, come nel
  mockup), `aria-label` «Richieste in coda» della lista e «Richiesta selezionata» del dettaglio.
- Limite noto (uguale al telefono): se la pagina non può scorrere abbastanza (poche richieste, pagina più corta dello
  schermo), il browser non può compensare e una richiesta nuova in cima sposta le righe. L'e2e da 768 usa 12 richieste.
- Con la riga e il dettaglio della stessa richiesta chiusa ci sono due «Chiudi {codice}» (lista e dettaglio), come nei
  mockup Q05/Q07.
- **Non verificati**: dispositivi veri (tablet, iPad, T5 su tablet vero), Safari/iPadOS (`:has()` e container query
  richiedono Safari ≥ 16), screen reader, zoom reale del browser, prova a mano «due richieste che scadono durante un
  tocco» (coperta solo dall'e2e, con una scadenza alla volta). Sotto 768 nessun confronto pixel per pixel con `main`:
  la non regressione è data dagli e2e a 360/390 (altezze, distanze, ancora) e dagli screenshot.

## File toccati e test

- File:
  - `stampy-frontend/src/views/StaffQueueView.vue` (selezione, lista + dettaglio da 768, barra, `setQueueCount`, `--queue-bar-h`)
  - `stampy-frontend/src/components/QueueCard.vue` (prop `detail`, `expiryText` esportata, esiti in `QueueOutcome`)
  - `stampy-frontend/src/components/QueueRow.vue` (nuovo), `stampy-frontend/src/components/QueueOutcome.vue` (nuovo, F45)
  - `stampy-frontend/src/composables/useScrollAnchor.ts` (`preferred`, container e selettore dinamici)
  - `stampy-frontend/src/router/index.ts` (`meta.width: 'wide'` su `staff-queue`)
  - `stampy-frontend/src/styles/components.scss` (solo una regola nuova in fondo: `scroll-padding-top` con la barra)
  - `stampy-frontend/e2e/lib.mjs` (`queueAnchorScenario` a due colonne, opzione `touch`), `e2e/t6d.mjs`, `e2e/feedback.mjs`, `e2e/staff-input.mjs`
- Test: backend non toccato, suite Vitest invariata (570 → 570). E2E, tutti verdi:
  - `t6d.mjs` ✔ 446 ✘ 0: F45 su «Confermata» e «Rifiutata»; sezione 10c `queueAnchorScenario` a 768, 1024 chiaro e scuro,
    1180 con `pointer: coarse` (`hasTouch`), 1440 chiaro e scuro (oltre a 360/390 di prima); sezione 14b a 768, 1024, 1180
    touch, 1440, chiaro e scuro: colonna 264/360, prima riga selezionata, codice 36 su una riga, Conferma 64 / Rifiuta 48 /
    16 / stepper 56, F39-7, «Coda N» nell'header, quantità tenuta cambiando selezione.
  - `feedback.mjs` ✔ 105 ✘ 0: esiti nella riga e nel dettaglio a 1024, annuncio una volta sola, F45, F39-3 dalla riga;
    scenario a 390 e 1440 scuro.
  - `staff-input.mjs` ✔ 27 ✘ 0: quantità nel dettaglio a 1024 e 1440 (resiste al polling, messaggio sotto i pulsanti che
    non sposta Conferma/Rifiuta, body `{stamps: 2}`).
  - `queueAnchorScenario` da 768 controlla in più: barra sticky sotto l'header (top 64), dettaglio sticky sotto la barra,
    `scroll-padding-top` = header + barra + 16, dettaglio fermo (±1 px) a ogni cambio della lista, riga selezionata ferma
    anche col tocco tenuto su Conferma nel dettaglio, selezione che non cambia da sola, F39-3 dopo «Chiudi», focus sul segnaposto.
- `npm run type-check` e `npm run build` puliti.
- **Giri rossi** (come chiede `e2e.md`): nessun giro rosso degli script completi. Durante lo sviluppo uno script mio
  d'appoggio (solo lo scenario a 1024) ha dato ✘ «a new request arrives on top: the detail does not move (124.0 → 184.0)»:
  era un difetto vero (la barra cresceva con «↑ 1 nuova»), corretto come scritto sopra.
- Riscaldamento: il primo giro dopo `npm run dev` è stato uno script di screenshot (nello scratchpad), verde.
- Screenshot in `stampy-frontend/e2e/shots/` del worktree (ignorata da git): `f13-2/f13-2-queue-{360,390,768,1024,1180,1440}-{light,dark}.png`
  (1180 con touch), `queue-wide-{768,1024,1180,1440}-{light,dark}[-touch].png`, `queue-anchor-{360,390,768,1024,1180,1440}-{light,dark}[-touch].png`.
  Ho usato la libreria Playwright da script, non il server MCP: nessun file in `.playwright-mcp/`.

## Modifiche proposte ai documenti

### CODEBASE.md

§8, riga «toccare la coda dello staff», sostituire con:

> | toccare la coda dello staff | `views/StaffQueueView.vue` (sotto 48em la colonna di card; da 48em lista + dettaglio, D35 A: selezione, all'apertura la prima della lista, mai cambiata da sola, nessuna dopo «Chiudi» con il segnaposto «Nessuna richiesta selezionata»; tutte le `QueueCard` restano montate e si mostra solo la selezionata; «↑ N nuove» e «Chiudi tutti» nella barra; `--queue-bar-h`; `setQueueCount`) + `components/QueueCard.vue` (stati, «Annulla» a 4 s, prop `detail` per il dettaglio: codice 36, stepper 56, Conferma 64, azioni a destra con `@container queue-detail` ≥ 600 px) + `components/QueueRow.vue` (riga della lista) + `components/QueueOutcome.vue` (alert di esito/chiusura comune a card e riga, «Chiudi {codice}») + `composables/useScrollAnchor.ts` (ancora: premuta → `preferred` = riga selezionata → focus → centro) + `components/VenueSwitcher.vue` + `e2e/feedback.mjs`, `e2e/t6d.mjs`, `e2e/staff-input.mjs` (`queueAnchorScenario` in `e2e/lib.mjs`, da 768 sulle righe e sul dettaglio, opzione `touch`) |

§8, riga «toccare l'header, la navigazione o la larghezza delle pagine»: dopo `composables/useQueueCount.ts` aggiungere
«(scritto da `StaffQueueView`)»; in `styles/components.scss` aggiungere «regola `html:has(.queue-bar)` per lo
`scroll-padding-top` della coda».

### BACKLOG.md

- Riga F13 (#84): «**F13-2 (#127) chiusa il 2026-12-04** (§8)»; togliere da «Requisiti lasciati da F13-1» la parte *F13-2* (fatta).
- Riga F45 (#144): spostare nel §8 come chiusa il 2026-12-04 con F13-2 («Chiudi {codice}» su tutti gli esiti, in `QueueOutcome.vue`).
- §8, voce nuova: «F13-2 (#127), 2026-12-04: coda dello staff su lista + dettaglio da 768 (D35 A, F39-1/2/3/7); F45 (#144)
  nella stessa task. Testi da confermare: segnaposto «Nessuna richiesta selezionata · Tocca una richiesta nella lista.».
  Non verificati: dispositivi veri, Safari/iPadOS, screen reader, zoom reale.»
- Riga F37: nota «da 768 «↑ N nuove» compare da `scrollY > 8` (una riga è più bassa dei 120 px del telefono)».

## Lacune emerse e task suggerite

- **Mockup ↔ codice**: colonna azioni del dettaglio allineata in alto nel codice (in basso nel mockup Q01h, `.det2 .acts`):
  da riportare nei mockup tablet/desktop (`design-review/mockup/tablet/lib-t.mjs`, `lib/components.css`).
- `QueueOutcome` mostra il codice senza trattino (es. «Y3CFM5Q9»), come prima nella card; nelle righe e nel dettaglio in
  attesa il codice ha il trattino visivo. Era già così sul telefono; valutare se uniformare (P4).
- Coda aperta vuota (F39-2): vedi «Assunzioni».
- Se in prova la richiesta nuova che resta sopra lo schermo con la pagina quasi in cima disturba, è la stessa domanda di F37.

## Problemi di ambiente

Nessuno. `worktree-start.sh` senza avvisi (slot 1: api 3001, web 5174, DB `stampy_wt_f13_2`); `OTP_PROVIDER=console`.

## Cosa ho capito e cosa no

- Le istruzioni erano chiare. Il criterio «nuova richiesta in cima senza spostare il dettaglio» non dice nulla della barra:
  l'e2e ha mostrato che era la barra a muovere il dettaglio, da qui lo spostamento dei pulsanti (coerente con i mockup).
- L'issue chiede `queueAnchorScenario` anche a 1180 coarse: fatto con `hasTouch: true` (Chromium allora risponde
  `pointer: coarse`, verificato con `matchMedia`); il tocco tenuto resta simulato col mouse.
- F39-1 dice «riga selezionata» come secondo livello senza dire «se a schermo»: ho aggiunto la condizione (vedi Decisioni).
