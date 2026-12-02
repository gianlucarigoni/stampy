# Report: f18 — F18 — Card del Profilo con fronte e retro (flip)

- **Issue:** #99
- **Branch:** feat/f18-profile-card-flip
- **Data:** 2026-12-02

## Obiettivo

Rendere più bassa la card di ogni locale nel Profilo (`BrandCard`): **fronte** con logo a cerchio, nome, «Premio: …», lo stato dei timbri e i timbri, senza il contatore «N su M»; **retro** con il bottone ufficiale di Google Wallet; un controllo 44×44 in alto a destra che gira la card con un'animazione solo CSS. Verificare che logo, colore, nome e premio coincidano con quelli inviati a Google. Solo frontend, fuori dal TDD.

## Decisioni e motivazioni

### Cambi chiesti dal proprietario in revisione (2026-12-02), in contrasto col testo dell'issue

Il proprietario ha visto la prima versione (retro bianco, pallini bianchi o neri secondo il colore, «ne mancano N») e ha chiesto:

1. **Il retro mantiene il colore del locale** (l'issue diceva «sfondo chiaro neutro in entrambi i temi»). Seguita la richiesta del proprietario. Il bottone ufficiale sta direttamente sulla sfumatura, senza lastrina (vedi punto 6). Correzione proposta al testo di F18: «Retro: colore del locale, stessa intestazione e sfumatura del fronte; il bottone ufficiale sulla sfumatura, senza lastra».
2. **Lo swipe laterale gira la card**, in entrambe le direzioni (l'issue diceva «nessun gesto obbligatorio» e «non girare con uno swipe come unico modo»: resta vero, il controllo c'è sempre).
3. **Testo dello stato**: «Hai N timbri» quando ne mancano molti, «Mancano N timbri» quando ne mancano pochi, «Il prossimo è in omaggio» a card piena, con un richiamo al rosa del premio (al posto di «ne mancano N» / «card piena»). Il proprietario dice di averlo già deciso, ma la regola non è scritta in `docs/` né in `design-review/` (cercato).
4. **I timbri non devono cambiare colore** (bianchi su un locale, neri su un altro).
5. (seconda revisione) **Niente riquadro bianco**: la prima risposta (un riquadro interno con la tinta sbiadita del locale) non era quella voluta. Decisione finale del proprietario: **sopra, l'intestazione nel colore pieno del locale; sotto, fino ai bordi della card, lo stesso colore che sfuma gradualmente verso il basso, senza arrivare al bianco, e senza riquadri interni.** È un gradiente, che l'issue escludeva («si valuta in V10»): seguita la decisione esplicita del proprietario; correzione proposta al testo di F18.
6. (terza revisione) **Niente lastra dietro il bottone Wallet**, in entrambi i temi. Prima di decidere il proprietario ha visto la prova su quattro colori scuri, con e senza lastra, e i contrasti: senza lastra il corpo del bottone (`#1F1F1F`) e il suo bordo ufficiale (`#747775`) scendono sotto 3:1 sulla sfumatura dei colori scuri (es. bordeaux: corpo 1,8–4,1, bordo 1,1–2,1; nero: corpo 1,0–2,8), mentre la scritta bianca e il logo restano leggibili. **Contrasta con la regola di Google riportata nell'issue** («bottone primary su sfondi bianchi/chiari, mai alterato», pagine lette il 2026-12-01): seguita la decisione esplicita del proprietario. Non ho verificato se Google prevede una variante per sfondi scuri: da controllare sulla documentazione ufficiale.

### Design (skill `frontend-design` e `ui-ux-pro-max`)

- **Header e sfumatura**: ogni faccia ha l'intestazione (`.brand-card-head`: logo, nome, premio, controllo) su `--brand-bg` pieno e, sotto, `.brand-card-body` a tutta larghezza con `linear-gradient(to bottom, var(--brand-bg), color-mix(in srgb, var(--brand-bg) 55%, #fff))`: parte dal colore pieno sulla linea dell'intestazione (nessuno stacco) e scende fino al 55% del colore su bianco. Nessun bordo né riquadro interno. Senza promozione attiva la parte sfumata non c'è (resterebbe una fascia vuota). Due versioni precedenti scartate in revisione: striscia `surface` quasi bianca; striscia con la tinta sbiadita al 30%.
- **Elementi sulla sfumatura**: su un fondo che cambia tono nessun colore fisso si legge ovunque, quindi ogni elemento porta un suo piccolo fondo nella tinta chiara del locale (`--brand-tint` = `color-mix(in srgb, var(--brand-bg) 30%, #fff)`, sempre chiaro: caso peggiore, un locale nero, testo `#2a1f18` 7,66:1, anello `#1d4ed8` 3,20:1; al 35% l'anello scenderebbe a 2,75:1). Lo stato è una pillola, ogni timbro sta in un tondo (`.brand-card-slot`, come il foro della tessera).
- **Timbri**: `StampMark`, gli stessi della schermata Richiesta (disco arancione con stella, il prossimo con anello punteggiato arancione, i vuoti tratteggiati), ognuno nel suo tondo in tinta: **identici su ogni colore di locale**. Sulla tinta il solo disco arancione scende sotto 3:1 (1,5–2,3), quindi **solo dentro la card** (`.brand-card-stamps`, senza toccare `StampMark`): un bordo inchiostro da 2,5 su 64 sul disco pieno (`--app-stamp-ink` `#2b1408`, ≥ 8,30:1, effetto timbro di gomma) e il tratteggio dei vuoti in `#5f4e40` (`--app-field` ridefinito nello scope, ≥ 3,78:1). L'anello punteggiato arancione del «prossimo» resta un accento sotto 3:1 (l'informazione è nel conteggio e nell'`aria-label`). Scartati: pallini nel colore del testo del locale (bianchi o neri, rifiutati dal proprietario) e pallini bianchi con bordo (illeggibili su fondi chiari come il crema).
- **Stato**: pillola Figtree 700 in tinta, testo `#2a1f18`. A card piena la pillola diventa il **badge rosa premio** (`#ff5fa2` con testo e bordo 2 px `#2b1408`, icona `gift-fill`): il rosa solo come fondo con testo inchiostro, come prescrive il DS (testo 6,14:1).
- **Soglia** (`FEW_MISSING = 3` in `BrandCard.vue`): con 3 o meno timbri mancanti «Mancano N timbri» («Manca 1 timbro»), altrimenti «Hai N timbri» («Hai 1 timbro»); con 0 timbri «Ancora nessun timbro» (al posto di «Hai 0 timbri»). **Da confermare**: la soglia e il testo per 0.
- **Retro**: stesso colore, stessa intestazione e stessa sfumatura del fronte (il nome come `<p>` per non duplicare l'`h3`), con «Salva la card nel tuo Wallet» come seconda riga al posto del premio; sotto, il bottone ufficiale direttamente sulla sfumatura, **senza lastra** in nessuno dei due temi (`.brand-card-wallet .wallet-button`: sfondo trasparente, quindi dentro la card sparisce anche la lastra bianca che `GoogleWalletButton` ha nel tema scuro; asset e proporzioni non cambiano, gli 8 px di spazio libero restano, trasparenti). Prima versione con una lastrina in tinta chiara: tolta su richiesta del proprietario (punto 6). L'anello di focus del link è a due toni (contorno bianco 2 px dentro, ombra blu `#1d4ed8` 3 px fuori), così si vede su qualsiasi colore della sfumatura.
- **Logo**: 44 px, a cerchio, con un anello sottile nel colore del testo al 35% che lo stacca dallo sfondo (provato con foto vere: separa le foto chiare dai fondi chiari).
- **Swipe** (`touchstart`/`touchend` passivi sulla `section`, solo se c'è `saveUrl`): gira se lo spostamento orizzontale è ≥ 48 px, almeno 1,5 volte quello verticale, entro 800 ms; altrimenti niente. `touch-action: pan-y` sulla card: lo scroll verticale resta del browser. La rotazione **segue il dito**: verso sinistra −180°, verso destra +180° (l'angolo è una variabile CSS `--turn`, la faccia visibile si deduce dall'angolo). Il focus si sposta al controllo visibile solo se era già dentro la card. Non c'è inseguimento del dito durante il trascinamento (servirebbe animare in JS: la regola globale vuole animazioni solo CSS).
- **Struttura e accessibilità** (invariate dalla prima versione): due facce nella stessa cella di griglia (altezza = la maggiore), `backface-visibility: hidden` anche `-webkit-`, 500 ms `cubic-bezier(.2,0,0,1)`, nessuna rotazione con `prefers-reduced-motion`; faccia nascosta `inert` + `aria-hidden`; controllo `AppIconButton` 44×44 con icona `swap` (aggiunta a `icons.ts` dal set Phosphor del progetto), `aria-label` «Gira la card per aggiungerla al Wallet» / «Torna alla card», `aria-expanded` e `aria-controls` (= retro) su entrambi i controlli; focus al controllo della faccia visibile; il tocco sul resto della card non gira. Il controllo usa il colore del testo del locale per icona, bordo e anello di focus (come `ring-on-prize`), perché il blu `ring` può scendere sotto 3:1 su colori di marca. Senza `saveUrl` niente retro, controllo né swipe.
- **ProfileView non toccata.** Il banner non si mostra.

### Verifica di corrispondenza col Wallet

Metodo: fixture nel DB del worktree con `logoUrl` e colore espliciti, poi `GET /api/cards/mine` e decodifica del JWT del `saveUrl` (la class e l'object che arrivano davvero a Google), campo per campo. La card usa i campi della risposta senza trasformarli né sostituirli.

| Voce | Card del Profilo | Wallet (`buildLoyaltyClass` / `buildLoyaltyObject`) | Esito |
|---|---|---|---|
| Logo | `branding.logoUrl` (cerchio, nessun placeholder) | `programLogo.sourceUri.uri` = `branding.logoUrl` | **fatto** (stesso URL nel JWT). Che l'URL dei locali di prova sia «davvero il logo» (dato) è **non verificabile** da qui (DB del worktree senza locali reali, `stampy_dev` vietato). Resa con foto vere controllata sui locali demo |
| Colore | `branding.backgroundColor` come sfondo di **entrambe** le facce | `hexBackgroundColor` = `branding.backgroundColor` | **fatto**. Il **colore del testo** sul pass lo sceglie Google: **non verificabile** senza un pass vero; il nostro è un'inferenza dalla luminanza (`textColorOn`) |
| Nome | `venueName` | `programName` = `venue.name` | **fatto** |
| Premio | «Premio: {rewardName}» | text module `PREMIO` = `config.reward` | **fatto** (`null` → «Carta fedeltà», e in quel caso non c'è pass) |

Differenza nota, non un errore: il pass mostra anche `issuerName` e l'eventuale `heroImage` (banner), che la card non mostra per scelta dell'issue.

## Assunzioni e cose da validare

- **Testi nuovi da confermare**: «Premio: …», «Gira la card per aggiungerla al Wallet», «Torna alla card», «Salva la card nel tuo Wallet», «Hai N timbri» / «Hai 1 timbro», «Mancano N timbri» / «Manca 1 timbro», «Ancora nessun timbro», «Il prossimo è in omaggio».
- **Da confermare**: la soglia di «pochi» (≤ 3 mancanti) e il testo con 0 timbri; l'icona `swap`; l'intensità della sfumatura (fino al 55%) e della tinta di pillola e tondi (30%); il bordo inchiostro dei timbri pieni nella card; il bottone Wallet senza lastra sui colori scuri (decisione del proprietario, contro la regola di Google riportata nell'issue: verificare sulla documentazione ufficiale se esiste una variante per sfondi scuri).
- `aria-expanded`/`aria-controls` su **entrambi** i controlli (lettura di «sul retro» come «riferiti al retro»).
- **Non verificato**: telefono reale (lo swipe è provato con eventi touch emulati in Chromium); Safari/iOS (`-webkit-backface-visibility`, `inert` da Safari 15.5, conflitto con lo swipe «indietro» di iOS dal bordo: la card non arriva al bordo dello schermo, ma va provato); screen reader reale; un pass vero nel Wallet; tablet/desktop (F13) a vista.

## File toccati e test

- File:
  - `stampy-frontend/src/components/BrandCard.vue` (riscritto: due facce colorate, intestazione piena e sfumatura, `StampMark` in tondi, stato e badge del premio, flip col controllo e con lo swipe, focus)
  - `stampy-frontend/src/styles/customer.scss` (sezione `.brand-card*` sostituita; una regola nel blocco `prefers-reduced-motion`)
  - `stampy-frontend/src/components/ui/icons.ts` (una riga: icona `swap`)
  - `stampy-frontend/e2e/profile-cards.mjs` (riscritto)
- Test backend: nessun file backend toccato, nessun test aggiunto o tolto. `/verify` dopo il rebase su `main` (`cb805d0`): **542 ✔, 1 ✘** (base 528: i 14 in più vengono dalle task già unite in `main`, non da questa). Il fallimento è `test/api/cors-origin.test.ts` › «l'origin extra è davvero configurata e diversa da APP_ORIGIN», causato dalla porta dello slot del worktree, non dal diff: vedi «Problemi di ambiente».
- E2E `profile-cards.mjs`: da 16 a **74** check. Coperti: una card per locale; «Premio: …»; nessun «N su M»; «Ancora nessun timbro», «Mancano 2 timbri», badge «Il prossimo è in omaggio»; i timbri sono `StampMark` nei tondi e hanno lo stesso colore su ogni locale; sotto l'intestazione c'è un gradiente e senza promozione la parte sfumata non c'è; retro dello stesso colore del fronte; link Wallet solo sul retro; nessun `<button>` per il Wallet; testo scuro su fondo chiaro e bianco su fondo scuro; senza promozione «Carta fedeltà», niente controllo, retro, link né swipe; controllo ≥ 44×44 con `aria-expanded`/`aria-controls`; retro inerte e `aria-hidden`; stessa altezza delle facce; nessuno scroll orizzontale; tocco sul corpo che non gira; Invio gira e porta il focus su «Torna alla card»; fronte inerte; Tab raggiunge il link Wallet; Spazio torna indietro col focus al controllo del fronte; tocco sul controllo; durata 0,5 s; swipe a sinistra (−180°) e a destra (+180°), swipe corto e movimento quasi verticale ignorati; reduced motion (durata 0 s, cambio immediato). Chiaro e scuro a 360 px, swipe e reduced motion a 390 px. Un `catch` conta un'eccezione come check fallito (vedi lacune).
- Esiti dopo il rebase su `main`: `npm run type-check` e `npm run build` puliti; `npm run e2e` completo (con `E2E_APP_URL=http://localhost:5174`) **verde al secondo tentativo**: 17 + 61 + 21 + 16 + 74 + 79 = 268 ✔, 0 ✘ (`profile-cards.mjs` 74). Il primo tentativo è andato in timeout in `staff-input.mjs` subito dopo il riavvio di Vite (a freddo, come previsto dalla task).
- Screenshot (Playwright, API mockate con `page.route` solo su `/api/(auth|venues|cards|requests)`), 360 e 390 px, chiaro e scuro: fronte, retro, frame dell'animazione, card vuota, con qualche timbro, a 2 dalla fine, piena, locale senza promozione, nome e premio lunghi, 20 timbri, loghi con foto vere.
- Contrasti (WCAG 2.x): intestazione = colore del testo del locale (es. `#7a1f2b` 10,20; `#F5E6A8`/`#1a1a1a` 13,90; `#14633b` 7,30; `#1e3a5f` 11,50). Sulla tinta al 30% (pillola, tondi), per `#7a1f2b`, `#1e3a5f`, `#14633b`, `#F5E6A8`, `#f16417`, `#AA0000`, `#000000`, `#6b21a8`: testo `#2a1f18` 7,66–15,06; bordo inchiostro dei timbri e del badge 8,30–16,33; tratteggio vuoti `#5f4e40` 3,78–7,43; anello `#1d4ed8` 3,20–6,29. Badge premio: testo 6,14 sul rosa.

## Modifiche proposte ai documenti

### CODEBASE.md

Nella riga di `views/ProfileView.vue`, sostituire da «tra le due, **una card per locale** …» fino a «… ma `BrandCard` non lo mostra ancora (F18)» con:

> tra le due, **una card per locale** da `GET /cards/mine` (B30, `BrandCard.vue`), **a due facce** (F18, 2026-12-02), entrambe col `backgroundColor` del locale e la stessa intestazione (logo vero a cerchio, nome; colore del testo bianco o quasi nero secondo la luminanza WCAG, `utils/color.ts`, `textColorOn`, soglia 0,179). **Fronte**: «Premio: {rewardName}» («Carta fedeltà» se `null`) e, sotto l'intestazione a colore pieno, il colore che sfuma verso il basso (fino al 55% su bianco) con lo stato in una pillola in tinta chiara («Hai N timbri»; con 3 o meno mancanti «Mancano N timbri»; con 0 «Ancora nessun timbro»; piena: badge rosa premio «Il prossimo è in omaggio») e i timbri `StampMark` (una riga fino a 10, due sopra, nessuno oltre 20; ognuno in un tondo in tinta, con bordo inchiostro e tratteggio più scuro), uguali su ogni colore; niente contatore `n/N`. **Retro**: «Salva la card nel tuo Wallet» e, direttamente sulla sfumatura (senza lastra), il bottone ufficiale `GoogleWalletButton.vue` come `<a>` verso il `saveUrl` (`target="_blank"`), anche per una card `active`. Si gira col controllo `AppIconButton` 44×44 (icona `swap`, «Gira la card per aggiungerla al Wallet» / «Torna alla card», `aria-expanded`, `aria-controls` = retro) o con uno swipe orizzontale in entrambe le direzioni (≥ 48 px, nettamente orizzontale, la rotazione segue il dito; `touch-action: pan-y`); rotazione solo CSS 500 ms, nessuna con `prefers-reduced-motion`; facce nella stessa cella di griglia (stessa altezza); faccia nascosta `inert` + `aria-hidden`, focus al controllo della faccia visibile. Senza `saveUrl` niente retro, controllo né swipe; per chi non ha card (owner e staff compresi) lo stato vuoto «Non hai ancora card», se la chiamata fallisce «Non siamo riusciti a caricare le tue card» e il resto del Profilo funziona; non cambia `wallet_status`; gli SVG italiani stanno in `public/google-wallet/` (primary da 380 px, sotto il condensed)

Riga dei componenti: `components/BrandCard.vue    card per locale del Profilo a due facce (F18): colore del locale, intestazione piena, sfumatura, StampMark in tondi e pillola di stato, retro col bottone Wallet, flip con controllo e swipe`.

§8 «Da dove iniziare», riga nuova:

> | toccare la card del Profilo | `components/BrandCard.vue` (soglia `FEW_MISSING`) + `styles/customer.scss` (`.brand-card*`) + `components/StampMark.vue` + `components/GoogleWalletButton.vue` (invariato) + `e2e/profile-cards.mjs` |

### BACKLOG.md

- Spostare **F18** nel §8 (fatte) con data 2026-12-02: «Card del Profilo a due facce col colore del locale (fronte: logo a cerchio, nome, premio, stato dei timbri con badge rosa a card piena, `StampMark` in tondi chiari; retro: bottone ufficiale Wallet direttamente sulla sfumatura, senza lastra; intestazione piena e colore che sfuma verso il basso); flip col controllo o con swipe; corrispondenza col Wallet verificata sul JWT del `saveUrl` per logo, colore, nome, premio; testi, soglia «pochi» (≤ 3) e testo con 0 timbri da confermare».
- Aggiornare il testo di F18 (o annotarlo nella voce chiusa): il retro **non** è più chiaro neutro ma col colore del locale; lo swipe è un modo in più (decisione del proprietario in revisione).
- Annotare la regola dei testi di stato («Hai N timbri» / «Mancano N timbri» / «Il prossimo è in omaggio») dove il proprietario preferisce (`CONTEXT.md` o `design-review/context/11-decisions.md`): oggi non è scritta da nessuna parte.
- Restano da verificare: iOS/Safari e telefono reale (anche lo swipe); colore del testo sul pass vero.

## Problemi incontrati che non spetta a questa task risolvere

Elenco per il proprietario (dettagli nelle sezioni sotto). Nessuno è stato corretto qui.

1. **`test/api/cors-origin.test.ts` rosso in ogni worktree dello slot 1**: il test fissa l'origin extra a `http://localhost:5174`, che è anche la porta web dello slot 1, quindi `APP_ORIGIN` = origin extra e l'asserzione «diversa da APP_ORIGIN» fallisce qualunque sia il diff. Blocca `/verify` e quindi `worktree-finish.sh` (uscita 4). Da correggere su `main` (test approvato + `vitest.config.mts`, oppure le porte degli slot).
2. **`e2e/lib.mjs`, `finish()` nasconde le eccezioni**: uno script che lancia a metà esce verde («✘ 0»). Corretto solo in `profile-cards.mjs` con un `catch`.
3. **E2E intermittenti con timeout da 8–30 s** (`staff-input.mjs` a Vite freddo, `feedback.mjs` in attesa di «Richiesta approvata»): rossi al primo giro, verdi al successivo.
4. **`profile-cards.mjs` salva gli screenshot nella cartella corrente** se `E2E_SHOTS` non è impostato (comportamento precedente a F18): rischio di PNG nel repository.
5. **`utils/color.ts`, `textColorOn`**: con il quasi-nero `#1a1a1a` alcuni colori di locale danno testo a 3,8:1 (< 4,5). Serve una decisione (`#000` o validazione del colore alla creazione del locale).
6. **Scheletro delle card in `ProfileView.vue`** non più alto quanto la card (F27 o voce piccola).
7. **Linee guida di Google Wallet**: il bottone senza lastra su colori scuri (decisione del proprietario) va confrontato con la documentazione ufficiale (esiste una variante per sfondi scuri?).
8. **La regola dei testi di stato** («Hai N timbri» / «Mancano N timbri» / «Il prossimo è in omaggio») non è scritta in `docs/` né in `design-review/`; soglia «pochi» (≤ 3) e testo per 0 timbri scelti qui, da confermare.
9. **Testo dell'issue F18 superato** dalle decisioni in revisione (retro colorato, sfumatura, swipe, niente lastra): da aggiornare.
10. **Dati demo nel DB del worktree** (`stampy_wt_f18`: 3 locali `demo-*` e 3 card per l'utente di prova del proprietario): restano finché il DB del worktree esiste.

## Lacune emerse e task suggerite

0. **`cors-origin.test.ts` fallisce in ogni worktree dello slot 1** (proposta, test approvato: non l'ho toccato). Il test fissa l'origin «extra» a `http://localhost:5174` (lo stesso valore che `vitest.config.mts` mette in `ALLOWED_ORIGINS`) e verifica che sia diversa da `APP_ORIGIN`; ma `worktree-start.sh` dà allo slot 1 la porta web 5174, quindi lì `APP_ORIGIN` = `http://localhost:5174` e il test è rosso qualunque sia il diff. Correzione proposta: in `vitest.config.mts` e nel test usare un'origin extra che nessuno slot può avere (es. `http://localhost:5999` o `http://192.0.2.1:5173`, indirizzo di documentazione), oppure escludere 5174 dalle porte degli slot.
1. **`e2e/lib.mjs`, `finish()` nasconde le eccezioni** (proposta): negli script con solo `try { … } finally { await finish(browser) }` un `await` che lancia a metà fa uscire lo script con `process.exit(0)` e «✘ 0», perché `finish()` esce prima che l'eccezione risalga. Al primo giro di questa task metà dello script (tema scuro) è stata saltata e il totale diceva «✔ 25 ✘ 0». In `profile-cards.mjs` c'è ora un `catch`; la correzione generale è in `finish()` o negli altri script.
2. **`textColorOn` può scendere sotto 4,5:1** (lacuna di `utils/color.ts`, non toccato): con soglia 0,179 e quasi-nero `#1a1a1a`, uno sfondo con luminanza appena sopra la soglia dà testo scuro a 3,8:1 (es. `#777777` → 3,89; `#808080` → 4,41). Ora riguarda solo l'intestazione (nome, premio, controllo), non più i timbri. Opzioni: `#000` per il testo scuro (minimo 4,58) oppure validare il colore alla creazione del locale. Serve una decisione.
3. **Scheletro del Profilo** (`ProfileView.vue`, non toccata): l'altezza dello scheletro non corrisponde più alla card (~170 px con 10 timbri). Proposta per F27 o voce piccola.
4. Mockup tablet/desktop e `50-responsive-spec.md` da aggiornare per la card a due facce.
5. Swipe con inseguimento del dito (la card ruota mentre si trascina): più «fisico», ma richiede di animare in JS; da valutare contro la regola «animazioni solo CSS».

## Problemi di ambiente

- **Prima versione, e2e**: al primo lancio di `profile-cards.mjs` la sezione del tema scuro si è interrotta su un'eccezione (probabile Vite a freddo) e lo script è uscito verde con «✔ 25 ✘ 0» (lacuna 1). Suite completa `npm run e2e`: 1ª esecuzione `staff-input.mjs` in timeout («locator.waitFor: Timeout 8000ms exceeded», Vite a freddo); 2ª esecuzione `feedback.mjs` in timeout in attesa di «Richiesta approvata» nella vista Richiesta del cliente (codice non toccato; lanciato da solo subito dopo: 45 ✔); 3ª esecuzione tutta verde (232 ✔). Instabilità intermittente con timeout da 8 s, non risolta.
- Una cancellazione di file temporanei nello scratchpad (`rm -f demo/*`) è stata bloccata dal controllo di sicurezza dell'harness; non serviva (i file si sovrascrivono).
- Il controllo del browser (Claude in Chrome) non era collegato: le card demo le ho mostrate al proprietario con screenshot Playwright a API mockate, non dalla sua sessione.
- Dati demo nel DB del worktree, per la revisione del proprietario: 3 locali `demo-*` (promozione da 10 timbri, loghi da `picsum.photos`) e 3 card per l'utente di prova del proprietario, con `stamps_count` scritto direttamente (0, 4, 10; nessuna richiesta né evento). Restano solo in `stampy_wt_f18`.
- **`/verify` rosso dopo il rebase, per la porta dello slot**: `cors-origin.test.ts` › «l'origin extra è davvero configurata e diversa da APP_ORIGIN» → «AssertionError: expected 'http://localhost:5174' not to be 'http://localhost:5174'». Il `.env` del backend del worktree ha `APP_ORIGIN=http://localhost:5174` (slot 1, web 5174) e il test fissa l'origin extra allo stesso valore (lacuna 0). Non ho cambiato né il test (approvato) né `.env` (porte assegnate dallo script); **merge non eseguito**, issue lasciata `In Progress`, in attesa del proprietario.
- Rebase: `main` era avanti di molti commit (F29, F19, B50, F24, F22); nessuno toccava i file di questa task (solo aggiunte a `e2e/lib.mjs`, `finish()` invariata), nessuna migrazione. Modifiche messe da parte con `git stash`, `git rebase origin/main` senza conflitti, `git stash pop`. Server del worktree fermati per porta e riavviati sul codice aggiornato.
- Alcune esecuzioni di `profile-cards.mjs` senza `E2E_SHOTS` hanno salvato 4 PNG in `stampy-frontend/` (comportamento predefinito dello script, già prima di F18): spostati fuori dal repository prima del commit.
- Nessun altro problema di worktree, Docker o hook. `psql` non è installato sull'host (gli e2e lo usano via `docker exec`).

## Cosa ho capito e cosa no

- Chiaro: comportamento atteso dell'issue, vincoli sul bottone Wallet, divieti su ProfileView/backend; le richieste del proprietario in revisione.
- Ambiguo: «`aria-expanded` e `aria-controls` sul retro» (messi su entrambi i controlli); la soglia di «pochi timbri» e il testo con 0 timbri (scelti e dichiarati, da confermare); «quando mancano pochi timbri la scritta deve essere "hai tot timbri"» l'ho letto come «quando se ne hanno pochi».
- La verifica «per un locale vero» non è fattibile da un worktree: l'ho fatta sul percorso del dato reale (risposta API ↔ JWT inviato a Google).
- AGENTS.md dice di fermarsi se un test fallisce anche dopo un secondo tentativo: la suite della prima versione è fallita due volte (script diversi, non toccati) ed è passata alla terza; mi sono fermato prima del merge e ho chiesto al proprietario.
