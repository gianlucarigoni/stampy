# Report: t11 — T11 — Check instabile «profile: tap targets >= 44 px (Aggiungi a Google Wallet)» di customer-area.mjs

- **Issue:** #131 (creata da questa task: T11 non aveva un'issue; nessun conflitto con `gh issue list --state all`)
- **Branch:** fix/t11-tap-target-wallet-stabile
- **Data:** 2026-12-03

## Obiettivo

Rendere stabile il check `profile: tap targets >= 44 px` di `stampy-frontend/e2e/customer-area.mjs`. Nei report C30 e C32
era rosso al primo giro e verde al rilancio, con il dettaglio «Aggiungi a Google Wallet». Solo script e2e, nessun
codice dell'app.

## Causa trovata

**Fatto (riprodotto).** Il check misura il link del badge Wallet (`a.wallet-button`, sul retro della card del Profilo,
`BrandCard.vue`) prima che l'SVG del badge (`/google-wallet/add-to-google-wallet-it.svg`) sia caricato. L'`<img>` ha
`width: auto; height: auto; max-height: 48px` (F38) e non ha attributi `width`/`height`. Finché l'immagine non c'è, il link
misura solo il suo padding: **16×16 px** (`img.complete === false`, `naturalWidth === 0`). A immagine caricata misura
**312×62,4 px** a 360 px. È uno stato di caricamento, non uno stato stabile dell'app: a regime il bottone supera i 44 px.

Le due ipotesi della voce non reggono:
- **Rotazione della card (F18): esclusa.** Nel tratto «profile» `customer-area.mjs` non gira mai la card. All'apertura
  `--turn` vale `0deg` e non parte nessuna transizione.
- **Altezza proporzionale (F38): solo in parte.** Il ridimensionamento non c'entra. Conta che l'altezza dipende
  dall'immagine (`height: auto`), quindi è 0 finché l'immagine non è caricata.

Perché solo al primo giro: a Vite freddo il file statico arriva più tardi. Nei giri successivi il dev server risponde
subito e l'immagine è già decodificata quando arriva la misura.

### Riproduzione

Script di prova fuori dal repository e copie temporanee non tracciate di `customer-area.mjs`, eliminate dopo l'uso.
- **Ritardo di 1,5 s sull'SVG del badge** (`page.route('**/google-wallet/**', …)`): rosso a ogni esecuzione. Script
  vecchio: `✔ 85 ✘ 8`, tutti `tap targets >= 44 px (Aggiungi a Google Wallet)` (visit, visit after Wallet, profile, modal,
  menu). **Script nuovo, stesso ritardo: `✔ 93 ✘ 0`.**
- **CPU rallentata** (`Emulation.setCPUThrottlingRate` 20×), **cache disabilitata** (`Network.setCacheDisabled`) e
  **misura appena il link entra nel DOM**: sempre 312×62,4, verde. La CPU lenta non riproduce il problema, perché conta
  il tempo di rete o del server del file, non quello di calcolo.

## Decisioni e motivazioni

- **Correzione dell'attesa in `audit()`** di `customer-area.mjs` (nuovo helper `settled`). Prima di misurare aspetta che:
  1. ogni `<img>` dentro i target misurati abbia `complete === true` (caricata **o fallita**: un'immagine rotta viene
     comunque misurata);
  2. i box (larghezza × altezza) dei target siano uguali su due frame consecutivi.

  Usa `page.waitForFunction` con `polling: 'raf'` e un predicato **sincrono**, che tiene il box del frame precedente in
  `window.__e2eBoxes`, azzerato prima di ogni attesa. Una prima versione restituiva una Promise e l'attesa finiva
  subito, perché una Promise è sempre «vera» per `waitForFunction`: il test rallentato restava rosso. È documentato nel
  commento.
- **Timeout di 10 s senza eccezione.** Se la pagina non si stabilizza, la misura si fa comunque e il dettaglio del
  check aggiunge `[not settled after 10 s]`. Così un problema reale resta rosso e leggibile, senza un'eccezione generica.
- **Scartate:** sleep fisso; soglia abbassata; attendere `transitionend` (non c'è nessuna transizione in gioco);
  attendere solo il badge Wallet (l'attesa generica copre ogni target con immagini e ogni cambio di dimensione, con lo
  stesso costo).
- Nessun check aggiunto o tolto: `customer-area.mjs` resta a 93 check.

## Assunzioni e cose da validare

- **Assunzione:** il rosso storico di C30/C32 è questo. Il dettaglio dell'errore coincide («Aggiungi a Google Wallet» è
  l'`aria-label` del link, che non ha testo) e anche il momento (primo giro, Vite freddo). Non ho riprodotto il rosso
  «spontaneo» senza ritardo artificiale: a server caldo l'SVG arriva sempre in tempo.
- Da tenere d'occhio nei prossimi giri a freddo: se `customer-area` torna rosso su questo check, il dettaglio dirà se
  la pagina non si era stabilizzata.

## File toccati e test

- File: `stampy-frontend/e2e/customer-area.mjs` (solo l'attesa prima di `audit()`, +28 −4).
- Test backend: nessuno aggiunto o tolto; `/verify` ✔ 543 ✘ 0 (base 543), prima 543 → dopo 543.
- e2e, tutti con `E2E_APP_URL=http://localhost:5176` (frontend di questo worktree):
  - SVG rallentato: vecchio `✘ 8`, nuovo `✔ 93 ✘ 0` (vedi sopra).
  - `customer-area.mjs` 5 volte di fila: `✔ 93 ✘ 0` ogni volta.
  - `npm run e2e` prima del rebase: riscaldamento (Vite già caldo, quindi non un vero giro a freddo) e giro che conta,
    tutti verdi: `staff-input` 17, `feedback` 61, `account-delete` 21, `display-name` 16, `profile-cards` 125,
    `customer-area` 93.
  - Dopo `git fetch` e `git rebase --autostash origin/main` (C28, C33): dev server riavviato **a freddo**, con
    `node_modules/.vite` cancellata. Riscaldamento verde, con gli stessi numeri; giro che conta verde, con gli stessi
    numeri.
  - **Nessun giro rosso** in `npm run e2e`, riscaldamento compreso.
- Screenshot: quelli soliti degli script in `stampy-frontend/e2e/shots/` (ignorata da git); nessun PNG nel commit.

## Modifiche proposte ai documenti

### CODEBASE.md

§7, paragrafo «Test nel browser»: nella frase «Intermittenti, verdi al secondo giro: …» togliere
`customer-area` «profile: tap targets >= 44 px (Aggiungi a Google Wallet)» (C30, C32; T11). Dopo la frase su C30
aggiungere:

> `customer-area.mjs` misura i target (≥ 44 px, niente scroll orizzontale) solo a pagina stabile: ogni `<img>` dentro i
> target caricata o fallita e box uguali su due frame (`settled`, predicato sincrono con `polling: 'raf'`); se non si
> stabilizza in 10 s misura comunque e lo scrive nel dettaglio del check (T11, 2026-12-03). La causa del vecchio rosso
> era il badge Wallet: senza l'SVG caricato il link misura 16×16 (solo padding).

### BACKLOG.md

- §4: togliere la riga T11; in §8 «T11 — chiusa il 2026-12-03: causa = misura prima del caricamento dell'SVG del badge
  Wallet (non la rotazione F18); `audit()` di `customer-area.mjs` aspetta immagini caricate e box stabili».
- Eventuali voci nuove: vedi la sezione successiva (proposte, a giudizio del proprietario).

## Lacune emerse e task suggerite

**Lo stesso schema negli altri script** («misura o controlla subito dopo un'azione asincrona/animata», oppure dopo uno
sleep fisso). Elencati, non corretti:

1. `profile-cards.mjs:86-93`: misura il controllo di rotazione (`boundingBox`) e l'altezza delle due facce subito dopo
   `dark.waitFor()`. Il retro contiene lo stesso badge con l'SVG forse non ancora caricato. Rischio basso: le facce
   condividono una cella della griglia e quindi hanno la stessa altezza comunque, e il controllo 44×44 non dipende da
   immagini.
2. `profile-cards.mjs:113`: `waitForTimeout(600)` fisso dopo la rotazione (500 ms) prima dello screenshot del retro.
   Nessun check, ma è lo sleep che si potrebbe sostituire con `transitionend`.
3. `lib.mjs` `queueAnchorScenario` (righe 246, 284, 291, 300): `waitForTimeout(450)` fissi prima di misurare le
   posizioni. Le righe 252 (posizione dopo «Già gestita») e 254 (`closedHeight`) misurano subito dopo la comparsa del
   testo, mentre l'app sblocca un'altezza congelata (`min-height`, vedi il check «no frozen height»).
4. `t6d.mjs:27` (`appear` = `waitFor` + 450 ms fissi) e `t6d.mjs:115-118` (`h4b` misurata subito dopo la comparsa di
   «Già gestita»): stesso schema del punto 3.
5. `history.mjs:49` `settle()` = 700 ms fissi (debounce 250 ms + fetch) prima di check e `boundingBox`; righe 245, 249,
   287, 291, 298, 299, 393, 396, 414, 450, 460 con sleep fissi da 450 a 2500 ms. Possibile origine dell'intermittente
   «`fill` in timeout dopo un giro completo».
6. `customer-area.mjs:122,130,150,168`: `waitForTimeout(250)` fisso dopo Esc o un clic sullo sfondo, prima di
   controllare che il dialog sia chiuso (stato, non misura).
7. `feedback.mjs:32,124,134,139,150,154` e `staff-input.mjs:25,33`: sleep fissi prima di controlli di stato; alcuni
   sono voluti (finestra di annullamento, polling di 3 s, «tap guard» di 300 ms) e lo dicono nel commento.

**Altre osservazioni (proposte, non fatte):**
- **App, da decidere (non toccata):** l'`<img>` del badge in `GoogleWalletButton.vue` non ha `width`/`height` né
  `aspect-ratio`. Al caricamento il link passa da 16×16 a 312×62 (layout shift). Con l'SVG non caricabile resta 16×16
  nel tema scuro e nel retro della card, e 0×0 nella Visita in tema chiaro. Con `width="…" height="…"`, o un
  `aspect-ratio` nel CSS, lo spazio sarebbe riservato da subito. È una scelta di UI, e quindi del proprietario.
- **Audit:** il filtro `b.width > 0` di `audit()` (già esistente) salta i target 0×0. Con l'SVG bloccato il badge della
  Visita in tema chiaro misura 0×0 e il check dei target resta verde: lo script va rosso dopo, sul clic. Non l'ho
  cambiato (fuori scopo): se si vuole, il filtro potrebbe escludere solo gli elementi nascosti (`display: none` o fuori
  dal flusso) e non quelli a dimensione zero.
- L'audit misura anche il link Wallet sul **retro nascosto** (`inert`, `aria-hidden`) della card del Profilo: è nel DOM
  e ha dimensioni. Ha senso (il retro diventa visibile), ma vale la pena saperlo.

## Problemi di ambiente

- Nessun errore di worktree, Docker, database o porte. `worktree-start.sh` senza avvisi (slot 3: api 3003, web 5176,
  db `stampy_wt_t11`).
- T11 non aveva un'issue: creata #131 con le etichette `TODO` e `test`, come le altre `T…`. Era già nel Project
  «Stampy»; `gh project item-add` non ha dato errori.
- Il primo `npm run dev`, avviato in background, risulta «failed, exit 1»: l'ho fermato io per porta
  (`lsof -ti:3003,5176 | xargs -r kill`) prima del riavvio a freddo. È atteso.
- Nessun avviso degli script e2e (nessuna riga `⚠` o warning in output).

## Cosa ho capito e cosa no

- Istruzioni chiare. L'ipotesi della voce (rotazione o altezza F38) era indicata come da verificare: la causa vera è il
  caricamento dell'immagine, quindi l'attesa giusta è «immagini caricate e box stabili» e non «fine della transizione».
- La task chiedeva di riprodurre il problema con la CPU rallentata: non basta. La riproduzione affidabile è il ritardo
  di rete sull'SVG (`page.route`). Ho usato quella e lo dico qui.
- Lezione per gli altri script: in `page.waitForFunction` un predicato `async` o che restituisce una Promise termina
  subito l'attesa. Va scritto sincrono, con `polling: 'raf'` se serve confrontare due frame.
