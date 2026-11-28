# Report: f10 — F10 — Area cliente: /scan, Visita, Richiesta, card timbri, dialog del premio

- **Issue:** #81 (assorbe B18, #15)
- **Branch:** feat/f10-area-cliente
- **Data:** 2026-11-27

## Obiettivo

Ridisegnare l'area del cliente sul design system dir-i: `/scan` come casa (D14), Visita (D15), Richiesta con card timbri, timbro «nuovo» animato (B18), dialog del premio audace/sobrio (D10–D12, D23), traccia del premio; più il Profilo (card col branding, «Modifica nome», zona pericolosa) e la conferma di «Esci» (D32). Solo frontend, nessun backend, nessuna dipendenza nuova.

## Decisioni e motivazioni

**Scelte dichiarate (P1–P3, da confermare in dev)**
- **P1 stella nera:** tenuta (`#000` sul timbro), come confermato da F6. Alternativa non fatta: `stamp-ink`.
- **P2 codice col trattino:** `44EE-7A5B`. Il trattino è disegnato dal CSS (`::before`, contenuto alternativo vuoto): il testo selezionato/copiato resta `44EE7A5B` e lo screen reader non legge il simbolo. Componente `CodeText.vue`, gruppi da 4 in `utils/code.ts`.
- **P3 animazione «nuovo»:** per ogni timbro confermato, in sequenza a 110 ms l'uno (massimo 10 passi di ritardo), un «tonfo» (scala 0,4→1,15→1) e un anello che si espande una volta in 0,9 s (`--app-dur-new`). Con `prefers-reduced-motion`: nessun movimento, anello fisso più spesso (4,5). Scartata la variante «solo anello» (la B18 chiede un timbro per ogni timbro).
- **B18, quando anima:** solo se la pagina **vede** la richiesta passare da `pending` ad `approved` con `stampsAdded > 0`. Aperta già approvata (ricarica) mostra la card finale senza animazione: i timbri non sono «nuovi» per chi li ha già visti. Quali cerchi: gli ultimi `stampsAdded` pieni (`newStampCount`; il conteggio arriva dal backend, la regola `splitStamps` non si ricalcola).
- **Dialog del premio:** si apre dopo che i timbri nuovi hanno finito di riempirsi (700 ms + 110 ms × timbri), per muovere una cosa alla volta; con reduced motion subito.
- **Card timbri della richiesta senza branding** (D16), con `venueName` da B31 (nessuna riga se manca). Il branding sta solo nelle card del Profilo (`BrandCard.vue`).
- **Frase «mostra questa schermata al personale»:** tolta dal dialog (D12). **Resta** nell'alert «Premio disponibile» della richiesta in attesa con card piena, come da nota del proprietario in `11-decisions.md` («Conflitti da risolvere»): lo staff deve essere avvisato. Nel caso «approvata e piena» uso «Il prossimo timbro dà il premio.» (mockup R07).
- **Codice grande:** sulla richiesta in attesa il codice è 24 px (`t-code`), nei casi chiusi 15 px come nel mockup.
- **Traccia del premio:** alert rosa «Premio riscattato: <nome>» sopra l'esito, persistente (anche dopo una ricarica), come R06.
- **Profilo:** «Modifica nome» sotto il nome quando non c'è spazio (B28 p. 2: la larghezza naturale di nome/email decide, un nome lungo spinge il bottone sotto); conferma «Nome aggiornato.» con `AppStatusLine` (resta finché non si interagisce, il focus torna al bottone); «Annulla» è un secondario a tutta larghezza. Con il nome in modifica la pagina mostra solo il form (P02) e un `h1` nascosto alla vista.
- **Ruoli non noti:** storico e zona pericolosa sono scheletri finché `GET /venues/mine` non risponde (P06); se la richiesta dei ruoli fallisce si tratta come non-membro (il 403 del server resta il controllo vero).
- **«Esci» con conferma (D32):** F11 l'ha già fatto su `main` (`SignOutDialog`, «Resta connesso» / «Esci»). Al rebase ho preso la sua versione di `AppLayout.vue` e tolto il mio `ConfirmDialog.vue` (e i suoi stili e la demo): niente duplicati. I testi «Vuoi uscire?» / «Per rientrare dovrai accedere di nuovo.» di questo report non esistono più; valgono quelli di F11.
- **Stile:** nuovo `styles/customer.scss` (importato con una riga da `stampy.scss`) invece di allargare `components.scss`, per ridurre i conflitti con le altre task.
- **Rimossi** `VenueReward.vue` e `StampProgress.vue` (non più usati). `PromotionNotice.vue`: cambiata solo la variante `customer` (ora `AppAlert` info); la variante `staff` è intatta (F11).

**Testi nuovi o cambiati da confermare in dev** (proposti dai mockup/design system salvo dove indicato)
- /scan: «Avvicina il telefono al tag o inquadra il QR»; passi «Avvicina il telefono al tag del locale» / «Entra con la tua email» / «Chiedi il timbro e salvalo in Google Wallet»; chip «oppure inquadra il QR».
- Visita: «La tua card è pronta», «Salvala in Google Wallet: è qui che vedrai i tuoi timbri.», «Poi chiedi il timbro allo staff.», «Card salvata in Google Wallet?», «Chiedi il timbro allo staff.», «Fatto? Ora chiedi il timbro» + «Non possiamo sapere se la card è stata aggiunta: controlla in Google Wallet.», «Questo link non è valido.» + «Avvicina di nuovo il telefono al tag del locale.», «Nessuna offerta attiva» + «Questo locale non ha un'offerta attiva al momento.», 429 «Hai fatto troppe richieste» + «Riprova tra N min» (nel bottone secondario, che resta pieno; un tocco prima della fine dice «Aspetta ancora N min»), errore generico «Qualcosa non ha funzionato» + «Riprova tra un attimo.».
- Richiesta: «Aspettiamo la conferma dello staff», chip «In attesa» e «Scade tra N minuti/N s», «In scadenza» (calcolato dal client su `expiresAt`), «La tua card riparte da zero dopo la conferma.» (il «dopo la conferma» è marcato [V] nel design), «Richiesta approvata» + «+N timbri», «Richiesta non confermata/scaduta» + «Nessun timbro aggiunto.», «Richiesta non trovata», «Richiedi di nuovo», «card piena», «Al prossimo timbro», «ne mancano N».
- Dialog: chip «Premio riscattato» (con N: «N premi riscattati»), titolo «PREMIO!», «Lo staff lo sa già: ti consegna il premio.», bottone «Perfetto».
- Profilo: «Le tue card», «Non hai ancora card» + «Avvicina il telefono al tag di un locale per avere la tua prima card.», «Non siamo riusciti a caricare le tue card» + «Controlla la connessione e riprova.», titolo della sezione «Elimina l'account» (al posto di «Zona pericolosa»), «Nome aggiornato.».
- **Non ho scritto** la frase del mockup «Cancella il tuo account e i tuoi dati.» sotto «Elimina l'account»: D18 dice di non inventare testi sull'eliminazione finché non li valida chi segue la privacy (il sistema anonimizza).
- **Non ho mostrato** «Al decimo, un caffè in regalo.» nelle card del Profilo: `GET /api/cards/mine` (B30) non porta il nome del premio.

**Contraddizioni tra mockup/documenti e decisioni (seguita la decisione)**
- Il mockup R02 «Premio disponibile» ha ancora «mostra questa schermata al personale»: tenuta lì per la nota del proprietario, tolta solo dal dialog (vedi sopra).
- Il design system §4.5 dice «nessun prossimo evidenziato»; P4 (confermata da F6) dice l'opposto: evidenziato il prossimo da riempire (anello tratteggiato arancione).

## Assunzioni e cose da validare

- **«Scade tra N minuti»** = `expiresAt` − orologio del telefono: con un orologio sbagliato il chip mente (il backend decide comunque, il polling cambia schermata). Da validare su telefono.
- Con `stampsAdded` maggiore di `stampsCount` (non dovrebbe succedere) i «nuovi» sono limitati ai cerchi pieni.
- Oltre 20 posti la griglia dei timbri non si disegna (resta numero e «ne mancano N»), come nel design §4.5 [V].
- Il salto di layout al momento dell'approvazione (il blocco titolo+chip lascia il posto all'alert) resta: è l'evento stesso. Non c'è salto sotto il dito né tra scheletro e contenuto.
- La stella resta `#000` (P1) anche in scuro; contrasto sul timbro arancione 6,58:1.

**Non verificato** (dichiarato): telefono reale (tocco, NFC, Wallet vero: il link `pay.google.com` è stato bloccato nei test), screen reader (VoiceOver/TalkBack: ho solo controllato nomi accessibili, ruoli e focus con Playwright), vibrazione (non implementata, è solo un extra), font su rete lenta, Safari/iOS e Firefox (solo Chromium), le animazioni a occhio (ho guardato solo fotogrammi a 250–350 ms e a fine corsa), resa del tema scuro e dei colori dei dialog su un dispositivo (guardati solo negli screenshot). Il caricamento della Richiesta (R09, scheletro) dura un attimo e non l'ho fotografato.

## File toccati e test

- Nuovi: `components/StampMark.vue`, `StampCard.vue`, `CodeText.vue`, `GoogleWalletButton.vue`, `ScanHero.vue`, `BrandCard.vue`; `utils/code.ts`; `styles/customer.scss`; `e2e/customer-area.mjs`.
- Riscritti: `views/NoVenueView.vue`, `CustomerVisitView.vue`, `CustomerRequestView.vue`, `ProfileView.vue`, `components/RewardDialog.vue`; `e2e/feedback.mjs` (parte staff di F11 + parte cliente riscritta), `e2e/profile-cards.mjs` (testo e selettori nuovi, sfondo scuro esplicito: senza, la fixture copiava un locale chiaro lasciato nel DB).
- Modifiche additive a file condivisi: `styles/stampy.scss` (una riga `@import "customer"`), `components/ui/icons.ts` (`star-fill`, `qr-code-fill`), `components/PromotionNotice.vue` (solo la variante cliente), `views/dev/ComponentsDemo.vue` (sezione F10), `package.json` (`customer-area.mjs` nello script `e2e`).
- Rimossi: `VenueReward.vue`, `StampProgress.vue`.
- Test backend: nessuno toccato, suite non rilanciata (nessuna modifica al backend, quindi niente `/verify`); totale prima → dopo: invariato (488).
- Frontend: `npm run type-check` e `npm run build-only` puliti. e2e (dopo il secondo rebase, Chromium): `customer-area` 44 ✔, `feedback` 33 ✔, `profile-cards` 14 ✔ `display-name` 15 ✔, `account-delete` 16 ✔ (dopo la correzione di un selettore), `staff-input` 8 ✔, `history` 65 ✔, `email-request` 20 ✔.
- Playwright a 360 e 390 px, chiaro e scuro: nessuno scroll orizzontale, target ≥ 44 px, contrasto AA calcolato su ogni testo visibile di /scan, Visita, Richiesta (attesa, attesa con premio, approvata, dopo il dialog) e Profilo; stati V01–V05, R01–R08, P01–P07; dialog con animazione e con `reduced-motion`.

## Modifiche proposte ai documenti

### CODEBASE.md
Nel §6 (frontend), area cliente: «`/scan` = `NoVenueView` (gesto + 3 passi); `/v/:venueId` = `CustomerVisitView` (due passi Wallet/richiesta, ritorno da Wallet, errori con uscita); `/r/:requestId` = `CustomerRequestView` (polling 2 s, chip di scadenza, `StampCard` senza branding, timbri «nuovi» animati per `stampsAdded` solo se la pagina vede il passaggio `pending → approved`, `RewardDialog` audace con coriandoli CSS 1,5 s o sobrio con `prefers-reduced-motion`, traccia del premio); `/profile` = card per locale col branding (`BrandCard`, bottone ufficiale `GoogleWalletButton`), «Modifica nome», ruoli a scheletro. Stili del cliente: `styles/customer.scss`. Utility: `utils/code.ts` (`codeGroups`, `newStampCount`). e2e: `customer-area.mjs`, `feedback.mjs` (solo cliente), `profile-cards.mjs`.»

### BACKLOG.md
- F10 (#81) → fatta; B18 (#15) → fatta (si chiude con F10).
- B28 punto 2 («Modifica nome» sotto il nome) → fatto.
- T8 (`feedback.mjs` rotto): risolto per la parte cliente; la parte staff (conferma/rifiuto, notifica del premio) non esiste più nella coda nuova: va riscritta in F11.
- Proposta backend: il nome del premio in `GET /cards/mine` permetterebbe «Al decimo, un caffè in regalo.» nelle card del Profilo.

## Lacune emerse e task suggerite

- Eliminazione di una card dal Profilo (P5 «si valuta in dev»): non fatta, nessun endpoint.
- Testi di «Elimina account» (D18): invariati, da validare con chi segue la privacy.
- Il chip di scadenza dipende dall'orologio del client: se serve esattezza, il backend potrebbe mandare i secondi rimasti.
- Il menu del cliente non ha «Storico» (resta nel Profilo, come prima).

## Problemi di ambiente

- Un e2e interrotto (`profile-cards.mjs` con il testo vecchio) ha lasciato due locali «E2E Chiaro» nel DB del worktree (il cleanup non è stato raggiunto) e le fixture ne copiavano il branding. Ripulito a mano nel mio DB; il test ora imposta il suo branding.
- `e2e/profile-cards.mjs` scrive due PNG nella cartella corrente: cancellati a mano, non committati.
- `history.mjs` dura più di 120 s: eseguito in background.
- **`e2e/account-delete.mjs` fallisce** (0 ✔, 2 ✘): parte da `/history`, apre il menu e cerca `getByRole('link', { name: 'Profilo' })` (corrispondenza per sottostringa) e ne trova due, perché lo stato vuoto di F12 ha il link «Torna al profilo». Non è causato da F10 (non tocco lo storico né l'eliminazione): è un'interazione tra F12 e F9 già su `main`. Su conferma del proprietario l'ho corretto con `{ name: 'Profilo', exact: true }` (3 punti); dopo il rebase su F11 c'era anche una gara (controllo del testo «Non si può annullare.» mentre la pagina mostra lo scheletro di F9): aggiunto un `waitFor`. Ora 16 ✔ (due esecuzioni).
- `main` è avanzata tre volte durante il lavoro (F12, F9, F11). Il terzo rebase ha avuto conflitti: `AppLayout.vue` (F11 aveva già la conferma di «Esci»: presa la sua) e `e2e/feedback.mjs` (unita: parte staff di F11 + mia parte cliente, che pilota lo staff via API).

## Cosa ho capito e cosa no

- Chiaro: elenco delle cose da fare, vincoli, file condivisi (solo modifiche additive). «Committa per schermata»: 4 commit (scan+visita, richiesta+dialog, profilo+esci, e2e+demo).
- «feedback.mjs … riscrivilo se rientra nelle tue viste» → riscritto solo per le viste del cliente, lo staff passa dall'API. «P1–P3 si decidono in dev» → scelte sopra, da confermare.
- `/verify` non eseguito: è la verifica del backend e il backend non è stato toccato.
