# Report: f41 — F41 — Mockup mobile della coda superati

- **Issue:** #137 (creata in questa task: F41 non aveva un'issue; `gh issue list --state all` non mostrava né F41 né il #137, l'ultimo numero era il #136. L'issue è entrata da sola nel Project «Stampy», `gh project item-add` non è servito)
- **Branch:** docs/f41-mockup-coda-mobile
- **Data:** 2026-12-03

## Obiettivo

Allineare al comportamento di oggi di `QueueCard.vue` e `StaffQueueView.vue` (F11, F28, F29) i mockup mobile della coda staff in `design-review/mockup/staff/`. Q07 e la card mostravano ancora preset 1·2·5, «Conferma N timbri» e l'altezza bloccata. Riferimento: voce F41 di `BACKLOG.md` (report F39). Tutto il lavoro è in `design-review/`: nessun codice.

## Decisioni e motivazioni

1. **Rifatti, non segnati come storici.** Ogni schermata della coda ha ancora senso con il codice di oggi, quindi Q01–Q10 sono stati ridisegnati e nessuna è stata archiviata come storica. Q07 resta col suo id, come al tablet: nell'indice ha «sì (sostituisce Q07 del 2026-11-26)».
2. **Perimetro: tutti gli stati della card, non solo Q07.** La «card mobile della coda» è un solo componente con tutti i suoi stati (in attesa, invio ritardato, invio, esito, chiusa). Tenere Q04/Q05 col vecchio esito («Annulla entro 4 s» *dopo* l'invio, riga quieta «Gestita») accanto alla card nuova avrebbe lasciato frame in contraddizione con D27 e col codice. Per lo stesso motivo ho aggiornato la **barra sticky** della vista (titolo «Richieste», chip «N in coda · la più vecchia da X», avviso di connessione dentro la barra, «↑ 1 nuova», «Chiudi tutti»), che compare in tutti i frame della coda. Schermata per schermata:
   - **Q01:** più nuova in alto, nessun «1°», nome del cliente, «Consegna: premio».
   - **Q03:** tavola: staff sceso con «↑ 1 nuova» nella barra; in cima la nuova con chip «Nuova», alone e «Nuova promozione».
   - **Q04:** alert info «Confermo 2 prodotti · invio tra 3 s» con barra e «Annulla (3 s)».
   - **Q05:** tavola: «Confermata» con premio, card piena con «Premio disponibile alla prossima visita», «Rifiutata», «Invio…».
   - **Q06:** messaggi sotto i pulsanti.
   - **Q07:** alert giallo piccolo «Scaduta» / «Già gestita» con «Chiudi {codice}», sopra una card in attesa che non si sposta.
   - **Q08:** avviso nella barra ed errore dell'azione sotto i pulsanti.
   - **Q09:** titolo senza contatore.
   - **Q10:** solo le card.

   Alternativa scartata: rifare solo Q07 e la card in attesa, lasciando Q04/Q05 superati.
3. **Classi nuove, `lib.mjs` intatto.** `req()` e `stepper()` di `lib/lib.mjs` li usano ancora `pilota/build.mjs` e `tablet/lib-t.mjs`: se li avessi modificati sarebbero cambiati i mockup tablet/desktop, che sono esclusi. La card nuova è una funzione locale `qcard()` in `staff/staff.mjs`. Le classi nuove (`.qbm`, `.qlist`, `.qcm`, `.stm`) sono in coda a `lib/components.css`, nella sezione «F41», e nessun frame tablet/desktop le usa.
4. **Fedeltà al codice anche nei dettagli piccoli.** Il chip «scade tra 45 s» resta accanto a «da 4 min» e non va a destra, perché nel codice non ha `ms-auto`. «Nome non indicato» è in grigio e non in corsivo. Il codice ha il trattino. Lo stepper è una griglia 44 / campo largo / 44 con «prodotti consumati» sotto il campo. «Conferma» e «Rifiuta» sono da 48 px, a 16 px di distanza.
5. **Q08: ordine corretto.** La prima versione metteva la richiesta più vecchia sopra la più nuova, contro D28. L'errore ora sta sulla più nuova (9Q23-TSZG).
6. **Indice.** `MOCKUP-INDEX.md` è stato rigenerato con `gen-plan.mjs` da `plan-data.mjs` aggiornato. Lo script riscrive solo la parte mobile: le sezioni tablet e desktop di F39 le ho rimesse identiche (diff solo sulle righe Q). In cima c'è una nota: i link Figma di Q01–Q10 puntano alla versione del 2026-11-26 e vanno reimportati. `context/40-mockup-plan.md` è stato rigenerato dallo stesso script: cambiano le righe Q e la data.
7. **`40-mockup-staff.md`**: nuova §0 «Riallineamento della coda al codice (F41)», che vince sul resto del file, con la tabella prima/oggi/frame. È lo stesso schema della §0 di `50-responsive-spec.md`. I punti superati più sotto sono marcati «*(superato da F41, vedi §0)*», senza cancellarli.

## Assunzioni e cose da validare

- **Rese dal codice letto, non dall'app in esecuzione.** Testi, misure e ordine li ho presi da `QueueCard.vue`, `StaffQueueView.vue`, `AppAlert.vue` e `components.scss`. Non ho avviato l'app per confrontare i pixel: gli e2e `t6d`/`feedback` di F29 hanno già i loro screenshot.
- **Esempi inventati.** Gli orari («14:28», «14:31») e i nomi di esempio sono miei.
- **Figma non toccato.** I frame Q01–Q10 in Figma sono ancora la versione vecchia: il reimport (2 file `--import`) lo decide il proprietario.

## Differenze tra codice e decisioni (segnalate, non scelte)

- **D29 («il nome del premio non va nella coda»).** La card in attesa rispetta la decisione («Consegna: premio»). Dopo la conferma, però, la stessa card in coda mostra «Consegna: {nome del premio}», preso dalla risposta del confirm (`CODEBASE.md` lo descrive così). Il mockup segue il codice (Q05). Da confermare che D29 vale solo per la richiesta in attesa.
- **`21-design-system.md` §4.11 «Card della coda staff» è superata** da F28/F29: chip «1°», preset, «Da 1 a 50.» al posto dell'etichetta, «↓ 1 nuova», card «Scaduta» con la stessa altezza, «spazio riservato» per l'errore. Non l'ho modificata: è la specifica del design system e non un indice, e la task chiedeva di aggiornare solo gli indici. Testo pronto sotto, se il proprietario vuole aggiornarla.

## File toccati e test

- File (tutti in `design-review/`):
  - `mockup/staff/staff.mjs`: coda riscritta (`qcard`, `bar`, `stepperM`), rimossi `outcome`, `quiet`, `miniReq`, `dead`, `head`.
  - `mockup/staff/staff.html` e `mockup/staff/validate.json`: rigenerati da `run.mjs`.
  - `mockup/staff/shots.mjs`: nuovo, screenshot a larghezze libere (gemello di `tablet/shots.mjs`).
  - `mockup/lib/components.css`: sezione F41 in coda.
  - `mockup/plan-data.mjs`: righe Q01–Q10.
  - `MOCKUP-INDEX.md`, `context/40-mockup-plan.md`, `context/40-mockup-staff.md`.
- **Validazione:** `node mockup/run.mjs staff` dà 32/32 frame ok, contrasto minimo 5,05, 268 target, 0 URL esterni (prima: 32/32, contrasto minimo 5,05).
- **Test:** nessuno aggiunto (nessun codice). Totale della suite invariato: 543 → 543 (`/verify` non serve, nessun file del backend toccato).
- **Screenshot** (non nel commit) in `stampy-frontend/e2e/shots/f41/`:
  - `prima/` e `dopo/`: 32 PNG ciascuna, `<larghezza>-<id>-<chiaro|scuro>.png`.
  - Larghezze: 360 e 390. Frame: Q01, Q03, Q04, Q05, Q06, Q07, Q08, Q10.
  - Generati con `node design-review/mockup/staff/shots.mjs <cartella>`. Ho usato il Playwright del frontend da Node e non il Playwright MCP, quindi non c'è niente in `.playwright-mcp/`.
  - Nei «prima» a 360 px i preset 1·2·5 escono dal bordo della card (Q01).

## Modifiche proposte ai documenti

### CODEBASE.md
Nessuna (il codice non cambia).

### BACKLOG.md
- **F41 → §8 (chiuse)**, 2026-12-03:

  > F41 (#137) chiusa: mockup mobile della coda staff (Q01–Q10) riallineati a `QueueCard`/`StaffQueueView` di oggi (F11, F28, F29). Nessun preset né «1°», «Conferma» senza numero, nome del cliente, messaggi sotto i pulsanti, «Annulla» prima dell'invio, esiti e «Scaduta»/«Già gestita» come alert piccoli con «Chiudi», barra sticky con «↑ 1 nuova». Q07 sostituita. Solo `design-review/`, validazione 32/32. Figma Q01–Q10 da reimportare.
- **Riga F13:** togliere «Il mockup mobile Q07 resta superato (F41).»

### design-review/context/21-design-system.md §4.11 (proposta, non applicata)
Aggiungere in testa alla §4.11:

> **Superata in parte da F28/F29 (vedi `40-mockup-staff.md` §0, F41):** niente chip «1°» né preset; ordine più nuova in alto; stepper a griglia con «prodotti consumati» sotto il campo; «Conferma» senza numero; messaggi sotto i pulsanti solo quando servono; «Annulla» prima dell'invio; «Scaduta» / «Già gestita» / «Non più in coda» = alert `warning` piccolo con «Chiudi {codice}», senza altezza bloccata; «↑ N nuove» nella barra sticky.

## Lacune emerse e task suggerite

- **Header e menu dei mockup mobile staff** (Q10, L01, SH01–SH03) non riallineati a F17/F24 (Profilo · Storico locale · Impostazioni · Esci). Anche Q11 è diverso: «Vai ai tuoi locali» nel mockup, «I tuoi locali» nel codice. Possibile voce nuova, se il proprietario vuole i mockup mobile completi.
- **Reimport in Figma** dei frame mobile Q01–Q10: `node mockup/run.mjs staff --import`, poi `html_to_figma` e aggiornamento di `figma.json`.
- **Codice, accessibilità:** gli alert «Confermata» e «Rifiutata» della `QueueCard` hanno «Chiudi avviso», l'etichetta predefinita di `AppAlert`. Quelli «Scaduta» / «Già gestita» hanno invece «Chiudi {codice}». Con più esiti in coda, chi usa uno screen reader sente lo stesso nome per ogni «Chiudi». Proposta: `dismiss-label` con il codice anche lì.
- **`run.mjs` scrive `mockup/<flusso>/png/`**, che non è in nessun `.gitignore`, anche se il commento dice «ignorati da git». L'ho cancellata a mano prima del commit. Proposta: aggiungere `design-review/mockup/*/png/` a `.gitignore`.

## Problemi di ambiente

Nessuno. Avvisi degli script: nessuno da `worktree-start.sh` (slot 3, api 3003, web 5176, db `stampy_wt_f41`). Python non ha PIL, quindi niente foglio unico: ho guardato i PNG uno per uno.

## Cosa ho capito e cosa no

- **«La card mobile della coda»:** l'ho letta come tutto il componente con i suoi stati, non solo la card in attesa (vedi Decisioni 2). Se il proprietario intendeva solo Q07 e Q06, le modifiche a Q04/Q05/Q08 e alla barra si possono tenere o togliere senza toccare il resto.
- **Screenshot del Playwright MCP:** non li ho usati, quindi la regola di spostarli da `.playwright-mcp/` non si è applicata.
- **`MOCKUP-INDEX.md`:** è in parte generato (`gen-plan.mjs`) e in parte incollato (tablet/desktop da `index-rows.md`). Chi rilancia `gen-plan.mjs` perde le sezioni tablet e desktop se non le rimette a mano. Proposta: far unire a `gen-plan.mjs` i due `index-rows.md`.
