# Report: f50 — F50 Storico del locale: riga che si espande con chi ha gestito e orari

- **Issue:** #150
- **Branch:** feat/f50-storico-riga-espandibile
- **Data:** 2026-12-11

## Obiettivo

Nello storico del locale (staff e owner) la riga si apre sul posto e mostra chi ha gestito la richiesta e gli orari. Solo frontend.

## Decisioni e motivazioni

Schizzo approvato dal proprietario prima del codice.

- Si aprono solo le righe **approvate e rifiutate**. In attesa e scadute non sono interattive: non hanno un gestore, l'ora
  della richiesta è già sulla riga e per le scadute `resolvedAt` è il momento della scadenza lazy, non una gestione. Al
  posto della freccia resta uno spazio largo uguale, così i chip restano allineati.
- Testi: «Richiesta» + ora; «Gestita da» + nome e ora; senza nome «Nome non indicato» (come in coda). Se la gestione cade
  in un giorno diverso dalla richiesta compare anche la data («11 dic, 14:59»).
- **Più righe possono restare aperte**; un cambio di filtri o un nuovo caricamento le chiude, «Carica altri» no.
- Si tocca la parte alta della riga (pulsante esteso, come il link delle righe cliente); il dettaglio sta sopra e non
  richiude, così il testo si può selezionare. Freccia giù/su (le righe cliente hanno quella a destra).
- Telefono: le due coppie una sotto l'altra; da 48em affiancate, a capo se non ci stanno.
- **Scostamento dallo schizzo (390–430 px):** nello schizzo a 390 il chip stava sulla riga del codice. Con la freccia il
  codice di 11 caratteri finiva sotto «Non confermata». La disposizione già usata a 360 (codice e freccia sopra, chip
  accanto al dettaglio) ora vale fino a una lista larga 26rem (telefono da 430 px), per tutte le righe dello staff.
- Righe del cliente, filtri, paginazione e backend invariati.

## Assunzioni e cose da validare

- **Telefono vero non verificato.** Verificato solo in Chromium (Playwright) a 360, 390, 768, 1280 px, chiaro e scuro, con
  staff, owner e cliente; l'e2e controlla anche 412, 430 e 440 px. Lettore di schermo non provato.
- Il nome accessibile del pulsante è codice + esito, dettagli e data; in modalità lettura i testi della riga si sentono
  due volte (nome del pulsante e testo visibile).

## File toccati e test

- File (in `stampy-frontend/`): `src/components/RequestHistory.vue`, `src/styles/components.scss`,
  `src/api/endpoints.ts` (`resolverDisplayName`), `e2e/history.mjs`.
- Test: frontend fuori dal TDD. `history.mjs`: 18 check netti in più; aggiornati quelli che davano le righe dello staff
  per non cliccabili (niente freccia, niente hover). Suite backend: 602 ✔ → 602 ✔ (nessun test aggiunto da questa task; lo script confronta con la base 580, i 22 in più sono già in `main`). Dopo il rebase: type-check e build puliti, `npm run e2e` verde (27, 105, 21, 16, 125, 93), `history.mjs` 323 ✔.
- Screenshot (ignorati da git, eliminati col worktree): `stampy-frontend/e2e/shots/f50-<ruolo>-<larghezza>-<tema>-<stato>.png`.

## Modifiche proposte ai documenti

### CODEBASE.md

- §8, riga «toccare lo storico»: sostituire «righe staff non cliccabili» con «righe staff approvate e rifiutate
  espandibili (F50: `.hist-expand`, `.hist-extra`, più righe aperte, chiuse a ogni nuova prima pagina); in attesa e
  scadute non interattive».
- Sezione «Storico»: aggiungere «F50: la riga staff si apre con «Richiesta» e «Gestita da» (`resolverDisplayName`, senza
  nome «Nome non indicato»); fino a una lista di 26rem il codice sta sopra con la freccia e il chip accanto al dettaglio».

### BACKLOG.md

- F50 → §8 (fatto, 2026-12-11).

## Lacune emerse e task suggerite

- `design-review/context/50-responsive-spec.md` §0 dice che le righe dello staff non sono cliccabili: superato da F50.

## Problemi di ambiente

- Giro di riscaldamento di `history.mjs`: 317 ✔, 1 ✘ («1440: no hover on a staff row», atteso: il comportamento è cambiato).
- Primo giro dopo il riscaldamento: **rosso**, `locator.waitFor: Timeout 1000ms exceeded` (scheletro di caricamento,
  `history.mjs:408`), con carico della macchina ~12. Non si è ripetuto nei giri successivi.
- Secondo giro: **rosso**, `locator.evaluate: Timeout 30000ms exceeded` nel check hover riscritto, che girava con un
  filtro attivo (errore del test nuovo, corretto; poi 319 ✔, 0 ✘).
- Lo script temporaneo degli screenshot è partito una volta senza `E2E_APP_URL`, quindi contro `localhost:5173` (non del
  worktree), con una sessione valida solo nel DB del worktree: la pagina non ha mostrato righe, lo script è fallito e ha
  ripulito le fixture. Nessuna azione oltre al caricamento della pagina.
- Screenshot fatti con la libreria Playwright, non col server MCP: nulla scritto nella cartella principale.

## Cosa ho capito e cosa no

Nessun dubbio rimasto aperto.
