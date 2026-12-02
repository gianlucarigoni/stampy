# Report: f39 — F39 — F13: specifica responsive e mockup aggiornati, divisione in sotto-task

- **Issue:** #124 (rimanda a #84, F13, che resta aperta per l'implementazione)
- **Branch:** docs/f39-responsive-spec
- **Data:** 2026-12-02

## Obiettivo

Portare `design-review/context/50-responsive-spec.md` e i mockup tablet/desktop al codice di oggi (F17–F24, F28, F29, F33;
F23, F25, F27 solo previste) e proporre la divisione di F13 in sotto-task implementabili da agenti diversi. Solo
`design-review/` e questo report: nessun codice, nessun altro file in `docs/`.

## Censimento: spec/mockup del 2026-11-26 ↔ codice di oggi

| Area | Spec / mockup (2026-11-26) | Codice di oggi (fatto verificato nel sorgente) | Fonte |
|---|---|---|---|
| Navigazione | Cliente `Profilo · Storico richieste · Esci`; staff `Coda · Storico · Profilo · Esci` | `AppLayout.vue` `menuItems`: cliente Profilo · Impostazioni · Esci; membro di un locale Profilo · «Storico locale» · Impostazioni · Esci; un solo header da 56 col burger a ogni larghezza; contenitore `.narrow` 28 rem per tutte le pagine | F17, F24 |
| Freccia Indietro | non prevista su tablet/desktop | `showBack` su storico, Profilo, Impostazioni, Elimina account, richiesta aperta dallo storico (F23) | F17, F23 |
| Login | bottone Google nostro (52) | `GoogleSignInButton.vue`: solo `renderButton` ufficiale, max 400, ridisegnato al resize e al cambio tema; 40 px in un iframe di 44 (misure in BACKLOG F15) | F19 |
| Profilo | card «Wallet» a una faccia, «Modifica nome» link, form del nome in riga (P02 desktop) | `BrandCard.vue` a due facce (fronte: pillola di stato, timbri in tondi; retro: bottone Wallet), flip col controllo `swap` 44 o swipe solo touch; matita 44 → modal `EditNameDialog`; riga «Storico richieste» solo con richieste da cliente; scheletro alto come la card | F17, F18, F27, F36 |
| Impostazioni | non esisteva | `SettingsView.vue`: «Nome visualizzato» + «Cambia nome», «Elimina account» (danger-outline) | F17 |
| Storico: filtri | `<select>` Esito, Timbri sempre, preset assenti | Esito = `AppSelect` con «Premio» dopo «Approvate»; Timbri solo con Approvate/Premio; preset «Oggi / Ultimi 7 giorni / Questo mese» come link sotto Dal/Al; Locale solo cliente con ≥ 2 card; chip «Esito: Premio» rosa | F20, F21, F22, F33 |
| Storico: righe | nessun hover (non cliccabili) | cliente: link esteso a tutta la riga verso `/r/:id`; staff: invariato (codice + «nome · dettaglio») | F23 |
| Storico: titoli | «Le tue richieste», «Storico richieste» (staff) | «Storico richieste» (cliente), «Storico locale» (staff) | F24 |
| Coda: ordine | FIFO, «1°» sulla più vecchia | più nuova **in alto** (`order` con `fresh` davanti) | D28 |
| Coda: card | codice, «N / 10 timbri», stepper con preset 1·2·5, «Conferma N timbri», «Premio · Consegna: Caffè gratis» | nome del cliente («Nome non indicato»), stepper a **griglia** −/campo/+ con «prodotti consumati» sotto, niente preset, «Conferma», solo «Consegna: premio» in coda, messaggi sotto i pulsanti solo quando servono | F11, F28, D29, D30 |
| Coda: Annulla | esito con «Annulla» dopo la conferma | invio **ritardato** di 4 s con «Annulla (N s)» prima della chiamata; poi alert `success` «Confermata HH:MM» o `warning` «Rifiutata HH:MM» con «Chiudi» | F11, D27 |
| Coda: Scaduta / Già gestita | card alta come prima («la cella conserva l'altezza», mockup Q07 tablet/desktop e mobile) | **alert giallo piccolo** con «Chiudi {codice}»; niente altezza bloccata; `useScrollAnchor` tiene ferma la card guardata | F29 |
| Coda: due colonne | D35 A: lista 264/360 + dettaglio (mockup); nessuna regola di scroll | **una sola colonna** di `QueueCard` (F11); nessuna selezione, nessun pannello di dettaglio; `useScrollAnchor` lavora su `window` | F11, F29 |
| Dialog | premio 440, standard max 480 | `RewardDialog` invariato nei testi; `SignOutDialog`, `EditNameDialog` nativi | — |

In corso o appena chiuse, **solo previste** (nessun dettaglio fissato): F23 (#107) e F27 (#115) risultano **chiuse** e in `main`
quando ho avviato il worktree (`3028880`), quindi le ho disegnate come sono; F25 (#113, «Gestita da me») è aperta: nei mockup
è un segnaposto con etichetta «forma e posto da definire».

## Decisioni e motivazioni

- **Mockup rifatti dai sorgenti** (`mockup/tablet/*.mjs`, `mockup/desktop/*.mjs`, `lib-t.mjs`), non a mano sugli HTML: gli
  HTML sono generati da `run.mjs`. Classi nuove in coda a `lib/components.css` (sezione «F39»), nessuna classe esistente
  cambiata: i mockup mobile non cambiano.
- **Coda A ricostruita sulla logica di oggi**: lista con la più nuova in alto, dettaglio = contenuti della `QueueCard`, stati
  di oggi (invio ritardato, esito, alert piccolo). Q07 sostituita da tre casi (scade sopra / scade la selezionata / dopo
  «Chiudi»); nuova Q12 (lista lunga, scroll unico, «↑ 1 nuova»).
- **Scroll su due colonne**: due opzioni scritte in `50-responsive-spec.md` §0.2. Con lo **scroll unico** e il dettaglio
  `sticky`, `useScrollAnchor` funziona com'è (misura la riga guardata, `window.scrollBy`), con un solo ritocco: ancora sulla
  **riga selezionata** quando il tocco avviene nel dettaglio. Con lo **scroll per colonna** il composable va riscritto per un
  contenitore (scroll, rettangoli, «↑ N nuove»). Raccomando lo scroll unico; resta **da decidere** (F39-1).
- **Tutto ciò che D31–D43 non coprono è «da decidere»** (spec §0.4, F39-1…F39-9) con la mia raccomandazione: selezione
  all'apertura e dopo «Chiudi», contatore fuori dalla coda, freccia Indietro, Impostazioni nell'header, colonna azioni del
  dettaglio (container query ≥ 600 px: a 1024 il codice da 36 andava a capo, l'ho visto negli screenshot), hover delle righe
  cliente, posto di «Gestita da me».
- **Bottone Google**: disegnato come resa indicativa del bottone ufficiale (40 in 44, max 400) con una nota nel frame; non
  invento la grafica di Google oltre i colori già nei token dei mockup (`--gbtn-*`).
- Rigenerati anche `52-tablet-plan.md`, `53-desktop-plan.md` e le righe tablet/desktop di `MOCKUP-INDEX.md` con `plan.mjs`
  (altrimenti descrivevano i frame vecchi). Lo «stato lavoro» «importato» (Figma) si riferisce alla versione precedente: annotato.
- **Correzione al testo di BACKLOG F13**: la voce cita «mockup Q07 (`design-review/mockup/staff/staff.html`)», cioè il
  **mobile**. Ho aggiornato Q07 tablet/desktop; il Q07 mobile resta superato e non toccato (la task era tablet/desktop).

## Proposta: F13 in 4 sotto-task

Ordine: **1 → (2 ∥ 3) → 4**. ID provvisori: le issue le crea il proprietario. Verifica comune a tutte: Playwright a **768,
1024, 1180, 1440** px e **360/390** per la non regressione, **chiaro e scuro**, `npm run type-check` pulito, e2e toccati verdi;
screenshot nella cartella del report; `pointer: coarse` emulato a 1180 (D40/D43).

### F13-1 · Fondamenta: layout, header con voci, breakpoint, tipografia, login

- **Decisioni**: D34 (header con voci), D36 (colonna cliente 32 rem), D37 (login card 480 centrata), D40 (desktop da 992 anche
  col tocco), D41 (`t-title` 32, `t-big` 44 da 768), D42 («Vai al contenuto», nessuna scorciatoia), D43 (target), più F39-4,
  F39-5, F39-6 una volta decise.
- **File**: `components/AppLayout.vue`, `components/AppHeader.vue`, `components/ui/AppMenu.vue` (resta sotto 768),
  `components/VenueSwitcher.vue` (popover ancorato ≥ 280), `components/EmailLogin.vue` (centratura), `router/index.ts` (eventuale
  `meta` con la larghezza della pagina), `styles/stampy.scss` (breakpoint in `em`, contenitori, gradini tipografici,
  `scroll-padding-top`, header 64), `styles/components.scss` (`.app-header*`, voci). **Non** tocca `RequestHistory.vue`,
  `ProfileView.vue`, `CustomerRequestView.vue`, `CustomerVisitView.vue`.
- **Accettazione**: sotto 768 header e menu identici a oggi (screenshot 360/390 uguali); da 768 niente burger, voci con
  `aria-current` e barra 4 px, «Esci» ultima con conferma (D32); contatore «Coda N» come da F39-4; link «Vai al contenuto» al
  primo Tab; login centrato in orizzontale e verticale, bottone Google max 400; nessuno scroll orizzontale a 768–1440 e a
  zoom 200% su 1440; focus mai sotto l'header sticky.
- **Verifica**: screenshot di login, Profilo, Impostazioni, coda (vuota) e storico a ogni larghezza; e2e `account-delete`,
  `display-name` (selettori del menu) verdi.
- **Dipendenze**: nessuna. Va prima delle altre (header e contenitori condivisi).

### F13-2 · Coda staff: lista + dettaglio

- **Decisioni**: D31, D35 A, D40, D43 (Conferma 64, Rifiuta 48, stepper 56 nel dettaglio), D28 (ordine), D25/F29 (alert
  piccolo), F39-1, F39-2, F39-3, F39-7.
- **File**: `views/StaffQueueView.vue` (selezione, lista + dettaglio da 768), `components/QueueCard.vue` (dettaglio) e una
  riga nuova (es. `components/QueueRow.vue`), `composables/useScrollAnchor.ts` (ancora sulla selezionata), `e2e/t6d.mjs`,
  `e2e/feedback.mjs`, `e2e/lib.mjs` (`queueAnchorScenario` a più larghezze).
- **Accettazione**: sotto 768 la coda è quella di oggi; da 768 lista + dettaglio, prima della lista selezionata all'apertura
  (o come deciso in F39-2), la selezione non cambia mai da sola; nuova richiesta in cima senza spostare riga guardata né
  dettaglio (±1 px); scadenza sopra la selezionata: riga guardata ferma (±1 px); scadenza della selezionata: alert nel dettaglio
  e nella riga; dopo «Chiudi» come F39-3; nessun tocco su Conferma/Rifiuta finisce su un'altra richiesta (`TAP_GUARD_MS` resta);
  «↑ N nuove» e «Chiudi tutti» funzionano; a 1024 il codice da 36 non va a capo.
- **Verifica**: `queueAnchorScenario` a 768, 1024, 1180 (coarse), 1440 e 390; screenshot Q01–Q12; prova a mano con due
  richieste che scadono durante un tocco; T5 su tablet vero.
- **Dipendenze**: F13-1. In parallelo a F13-3 (file disgiunti).

### F13-3 · Cliente: Richiesta, premio, Visita, `/scan`, `/name`, Profilo, Impostazioni

- **Decisioni**: D36 (premio modale 440, colonna 512), D38 b (Richiesta a due colonne da 992), D41 (`t-big` 44, timbri ≈ 83),
  regola «colonna 512» per le altre (§3.2).
- **File**: `views/CustomerRequestView.vue`, `components/StampCard.vue`, `components/RewardDialog.vue`,
  `views/CustomerVisitView.vue`, `views/NoVenueView.vue` / `components/ScanHero.vue`, `views/ProfileView.vue`,
  `components/BrandCard.vue` (solo misure), `views/SettingsView.vue`, `views/DisplayNameView.vue`, `styles/customer.scss`.
- **Accettazione**: colonna 512 centrata; da 992 Richiesta con card 512 + colonna 360 (esito e codice); dialog del premio 440
  centrato col focus su «Perfetto», coriandoli in percentuale; card del Profilo impilate, flip col controllo con puntatore
  preciso, swipe col tocco; nessun salto tra scheletro e card.
- **Verifica**: e2e `customer-area`, `profile-cards` a 768/1024/1440 + 390; screenshot R01, R04, R05, V02, S01, P01, I01.
- **Dipendenze**: F13-1. `ProfileView.vue` dopo F27 (**già chiusa**); `CustomerRequestView.vue` e `CustomerVisitView.vue`
  solo quando le lavorazioni in corso su quei file sono in `main`.

### F13-4 · Storico a righe (cliente e staff)

- **Decisioni**: D39 a (righe per giorno, colonna 720), D43 (campi filtro 48 con puntatore), barra filtri sempre visibile da
  992 (§4.4), F39-8, F39-9.
- **File**: `components/RequestHistory.vue`, `styles/components.scss` (`.hist-*`), `e2e/history.mjs`.
- **Accettazione**: colonna 720 (oggi `narrow` 28 rem); tablet: «Filtri» + pannello a 2 colonne; da 992: barra sempre
  visibile senza toggle, Timbri solo con Approvate/Premio, preset come link; righe cliente cliccabili con hover solo da
  puntatore, staff senza hover; «Carica altri» invariato; CLS 0 al cambio filtri.
- **Verifica**: `history.mjs` a 768/1024/1440 + 390; screenshot H01, H02, SH01–SH04.
- **Dipendenze**: F13-1, F23 (**chiusa**), **F25 (#113, aperta)**. Le frecce di F14 restano fuori (`TO-DECIDE`).

### Approvazione e correzioni rimandate al codice

Il proprietario ha approvato censimento, mockup e divisione il 2026-12-02, con due correzioni da fare **durante
l'implementazione**, non nei mockup:

- **Griglia dei filtri dello storico** (pannello tablet e barra da 992): va sistemata in **F13-4**; i mockup H01/SH01–SH04
  non sono il riferimento definitivo per la disposizione dei campi.
- **Grandezza del pulsante Google Wallet**: va sistemata in **F13-3**, partendo da quanto già in `main` con F38
  (`GoogleWalletButton.vue`: badge largo anche su mobile, max 48 px), arrivato dopo l'apertura di questo branch.

## Screenshot

44 PNG dei mockup aggiornati a **1024×768** e **1440×900**, chiaro e scuro (A01, P01, P02, H01, R04, Q01, Q03, Q07, Q12, SH02,
SH04), **fuori dal repository**:
`/tmp/claude-1000/-home-rigoni-g-Personal-stampy/fc1e901d-88f8-4cda-b1b9-2744940b7962/scratchpad/f39-screenshots/`
(cartella temporanea della sessione). Si rigenerano con `node design-review/mockup/tablet/shots.mjs <cartella>`; tutti validi
(44/44: contrasto, target ≥ 44, testo ≥ 13, niente scroll orizzontale).

## Assunzioni e cose da validare

- Le «due colonne» di D31 per la coda sono la lista + dettaglio di D35 A (non due colonne di card): unica lettura coerente con
  entrambe le decisioni confermate.
- La resa del bottone Google è indicativa: la grafica vera la decide Google (iframe).
- `color-mix` nei mockup è sostituito da colori precalcolati (il validatore non lo legge): resa uguale alla `BrandCard`.
- Non verificato: tablet e monitor veri, hover reale (forzato con classi), zoom/reflow reali, screen reader.

## File toccati e test

- File: `design-review/context/50-responsive-spec.md` (§0 nuova, rimandi nei §2, §3.1, §3.3, §4.2, §5),
  `52-tablet-plan.md`, `53-desktop-plan.md`, `MOCKUP-INDEX.md` (rigenerati); `design-review/mockup/lib/components.css`,
  `tablet/lib-t.mjs`, `tablet/{accesso,cliente,staff}.mjs`, `desktop/{accesso,cliente,staff}.mjs`, gli HTML e `validate.json`
  generati, `desktop/index-rows.md`, `tablet/index-rows.md`, nuovo `tablet/shots.mjs`.
- Validazione mockup: tablet 64/64, desktop 94/94 (contrasto minimo 4,64:1), 0 URL esterni.
- Test: nessuno aggiunto o tolto (niente codice); suite backend invariata, 543 → 543 (`/verify` verde dopo il rebase su `main` 83e2467: typecheck pulito, ✔ 543 ✘ 0).
- Dati di prova caricati a mano **solo** in `stampy_wt_f39` (5 locali, owner/staff `@example.com`, card e richieste generate
  con `splitStamps`): non sono nel diff e spariscono con il database del worktree.

## Modifiche proposte ai documenti

### CODEBASE.md
Nessuna (il codice non cambia).

### BACKLOG.md
- **F13 (#84)**: sostituire la frase «Da rifare con F13 (2026-12-02): …» con: «Specifica e mockup tablet/desktop riallineati
  al codice da F39 (#124, 2026-12-02, `50-responsive-spec.md` §0). Divisione proposta in 4 sotto-task (F13-1 fondamenta, F13-2
  coda lista + dettaglio, F13-3 cliente, F13-4 storico; ordine 1 → 2 ∥ 3 → 4; F13-4 dopo F25). Scelte da decidere F39-1…F39-9
  (§0.4).»
- **Nuova voce `TO-DECIDE`** (o dentro F13): le scelte F39-1…F39-9 di `50-responsive-spec.md` §0.4.
- **Nuova voce `TODO`** piccola: mockup **mobile** Q07 (`design-review/mockup/staff/`) e card della coda mobile superati da
  F28/F29 (preset, «Conferma N timbri», altezza bloccata): aggiornarli o segnarli come storici.
- §8: F39 chiusa, 2026-12-02.

## Lacune emerse e task suggerite

- `useScrollAnchor` non conosce la «riga selezionata»: serve in F13-2 (parametro di priorità).
- Il contatore della coda vive in `StaffQueueView`: mostrarlo nell'header richiede uno stato condiviso (F39-4).
- Figma: i frame tablet già importati (16) sono della versione precedente.

## Problemi di ambiente

- **ID F38 occupato senza traccia**: il primo libero da `BACKLOG.md` e da `gh issue list` era F38, ma
  `worktree-start.sh f38 …` ha risposto `✘ esiste già /home/rigoni_g/Personal/stampy-wt/f38 (task già avviata?)`: un altro
  agente lavorava a «F38 wallet-badge-largo» senza issue (modifiche non committate). Avevo già creato la issue #124 come F38;
  su indicazione del proprietario l'ho rinominata **F39** e il worktree f38 è rimasto intatto. Suggerimento: `worktree-start.sh`
  o la regola degli ID dovrebbero guardare anche `../stampy-wt/` (proposta per C-qualcosa).
- Il primo lancio di `worktree-start.sh` era in una pipe con `tail`: il codice d'uscita mostrato era quello di `tail` (0).
  Rilanciato con l'output su file e il codice vero.
- I PNG generati da `run.mjs` (`png/` in ogni flusso) non sono in `.gitignore`: li ho cancellati prima del commit, come erano.

## Cosa ho capito e cosa no

- Chiaro: D31–D43 chiuse; solo `design-review/` e il report.
- Ambiguo: «screenshot … come dice `docs/agents/report.md`»: quel file non parla di screenshot; ho scelto «fuori dal repository»
  (scratchpad della sessione), che la task permetteva.
- Ambiguo: «mockup Q07 superato» in BACKLOG F13 indica il mobile; la task chiedeva tablet/desktop (vedi sopra).
- F23 e F27 erano descritte «in corso» ma risultano chiuse in `main`: le ho trattate come fatti.
