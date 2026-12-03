# Report: f13-1 — F13-1 — Responsive: fondamenta (layout, header con voci, breakpoint, tipografia, login)

- **Issue:** #126
- **Branch:** feat/f13-1-responsive-fondamenta
- **Data:** 2026-12-03

## Obiettivo

Fondamenta del responsive tablet/desktop (sotto-task 1 di 4 di F13, #84): header 64 con le voci al posto del ☰ da 768,
breakpoint in `em`, colonne della pagina, gradini tipografici (D41), «Vai al contenuto» (D42), login centrato (D37 a),
con le scelte F39-4, F39-5, F39-6. Solo frontend, fuori dal TDD. Sotto 768 header e menu identici a oggi.

## Decisioni e motivazioni

1. **Sotto 48em non cambia niente.** L'header del telefono (griglia a tre colonne, ☰ con `AppMenu`) è lo stesso template
   di prima. Da 48em (`useMediaQuery('(min-width: 48em)')`) `AppLayout` disegna un **secondo header** (`AppHeader wide`)
   con le voci; cambia **solo l'header**: `<main>` e la pagina restano montati alla rotazione (verificato: 390 → 1024 → 390
   senza rimontare la pagina). Scartato: due header nel DOM, uno nascosto col CSS (link doppi per gli e2e).
2. **Header largo (D34 A, mockup `tablet/lib-t.mjs`, `headerW`).**
   - Cliente, e staff fuori da un locale: wordmark · … · `Profilo` · `Impostazioni` │ `Esci` (tutte con testo, F39-6).
   - Staff dentro un locale: chip del locale · `Coda` · `Storico locale` · … · `Profilo` · `Impostazioni` │ `Esci`; le ultime
     tre **solo icona sotto 62em** (992), col testo nascosto ma presente per gli screen reader (è il nome del link);
     con testo da 62em (F39-6, D34).
   - Voce attiva: `aria-current="page"` (quello di `RouterLink`), fondo `surface-2` e **barra 4 px `action`** sul bordo
     basso dell'header. Hover `surface-2` solo con `(hover: hover) and (pointer: fine)`. `Esci` è ultima, più quieta
     (600, `text-2`), dopo un separatore, e apre la **stessa conferma** del telefono (D32).
   - Su `/name` restano wordmark ed `Esci`, come il menu di oggi (B28 4).
   - Mentre i ruoli non sono noti (pagine staff): scheletro del chip e scheletro al posto di Coda/Storico locale.
   - Icona `bell` per «Coda» (Phosphor regular, dal mockup) aggiunta a `ui/icons.ts`.
3. **Contatore «Coda N» (F39-4).** Il numero ce l'ha solo `StaffQueueView`, che **non** potevo toccare (F13-2). Ho fatto
   il lato dell'header: un piccolo stato condiviso `composables/useQueueCount.ts` (`queueCount` in sola lettura,
   `setQueueCount(n | null)`), letto da `AppLayout` **solo** su `staff-queue`. Finché la coda non lo imposta, l'header
   mostra «Coda» senza numero ovunque. Verificato simulando `setQueueCount(4)` dal browser: chip scuro «4» sulla voce,
   per lo screen reader «Coda, 4 richieste in coda»; nello storico niente numero. **Requisito per F13-2** sotto.
   Scartato: leggere `document.title`, che la coda scrive già come «(N) Stampy» (dipendenza da una stringa).
4. **Freccia «Indietro» da 48em (F39-5):** solo storico cliente → Profilo, Elimina account → Impostazioni, richiesta
   aperta dallo storico (`router.back()`); **tolta** su Profilo e Impostazioni (sono voci dell'header) e su tutte le
   pagine staff (anche lo storico del locale: c'è «Coda»). Stessa funzione `goBack` del telefono.
5. **Header sticky da 48em**, alto `4rem` (64), fondo `surface` con bordo `border`, contenuto allineato alla colonna più
   larga (1100 di contenuto: `padding-inline: max(margine, (100% − 68.75rem) / 2)`). Non sticky con `max-height: 31em`
   (zoom 400%, poca altezza: §6). Sul telefono l'header **non** diventa sticky (oggi non lo è: criterio 1).
6. **`--app-sticky-top`** (0 sul telefono, `4rem` da 48em, 0 sotto 31em di altezza): dove si fermano le altre barre
   sticky. `scroll-padding-top: calc(var(--app-sticky-top) + 1rem)` = **80 px** da 48em (WCAG 2.4.11). Già applicato
   all'intestazione del giorno dello storico (`.hist-day-title`, in `components.scss`): sul telefono resta `top: 0`.
7. **Breakpoint in `em`** (`$bp-tablet: 48em`, `$bp-desktop: 62em`, `$bp-desktop-max: 61.98em` in `stampy.scss`; lo
   stesso `48em` in `useMediaQuery.ts`). Margine di pagina `--app-page-m`: 16 · 32 · 40.
8. **Colonne della pagina** con `meta.width` della route (tipo in `RouteMeta`), lette da `AppLayout` come classe di
   `<main>`: `col` 32rem (predefinita: pagine cliente, form, Impostazioni), `list` 720 (`history`, `staff-history`, D39 a),
   `venues` 560 (`staff-venues`), `wide` 1100 di contenuto (pronta per la coda). **La coda resta `col` (512)** finché
   F13-2 non porta le due colonne: con `wide` oggi le card della coda e lo stato vuoto si stirerebbero a 1100 (la
   spec vuole lo stato vuoto «card piccola, max 480»). Padding di `<main>`: 32 sopra e 48 sotto da 48em.
9. **Login (D37 a):** card centrata in orizzontale e in verticale nello spazio sotto l'header, larga 480 con padding 32.
   Il bottone Google calcola già `min(400, larghezza dello slot)` (F19): nella card 480/32 lo slot è 413 → **400**,
   centrato dallo slot (`justify-content: center`). Sotto 48em il login è quello di oggi.
10. **Popover del locale** da 48em: ancorato sotto il chip (allineato a sinistra), largo almeno 280, al massimo
    `min(24rem, 100vw − 2rem)`; il chip (max 20rem) è il primo a restringersi se l'header è stretto (nome con «…»).
    Sul telefono il menu resta centrato sull'header come oggi.
11. **Tipografia (D41):** da 48em `h1`/`.h1` 28 → 32 e `.t-big` 38 → 44. Nota: oggi nessuna pagina usa un `h1` senza
    classe (i titoli usano `.h4`, `.h2`, `.page-title`, `.profile-name`, `.scan-title`): il gradino di `t-title` vale per
    chi userà il token; `.t-big` (numero dei timbri) cresce davvero. `.reward-title` (38, dialog del premio) **non**
    l'ho toccato: la spec parla solo del numero dei timbri.
12. **«Vai al contenuto» (D42):** primo elemento di `AppHeader` (quindi anche login, 404 ed errore di sessione),
    nascosto finché non ha il focus, poi card in alto a sinistra sopra l'header. Al clic/Invio **sposta il focus su
    `<main>`** invece di seguire `#main` (un hash nell'URL farebbe partire una navigazione del router); l'URL non cambia.

**Scostamento dalla spec da segnalare:** `50-responsive-spec.md` §6 dice che a zoom 200% su 1440 (= 720 px CSS) «vale il
tablet». Con il breakpoint a 768/48em (§1) 720 è sotto: vale il **telefono** (header col ☰, colonna 28rem). Ho seguito
§1 (breakpoint 768, che regge anche il criterio 1); verificato nessuno scroll orizzontale a 200%. Correzione proposta al
§6: «a 200% su 1440 (= 720) vale il telefono».

## Assunzioni e cose da validare

- **Testi nuovi, da confermare:** «Vai al contenuto» (dalla spec, D42); per lo screen reader «, 1 richiesta in coda» /
  «, N richieste in coda» sulla voce Coda (la spec dava `aria-label="3 richieste in coda"`); `aria-label="Principale"`
  della `<nav>` dell'header.
- **Non verificati:** telefono e tablet veri, Safari/iPadOS, screen reader, zoom reale del browser (lo zoom 200% è
  emulato con viewport 720×450 e `deviceScaleFactor` 2), testo ingrandito di sistema.
- **Bottone Google non visto:** nel worktree non c'è `VITE_GOOGLE_CLIENT_ID`, quindi il bottone non compare; la
  larghezza 400 è dedotta dal codice di F19 (decisione 9).
- **`pointer: coarse` a 1180:** emulato con `hasTouch` (Chromium); i target dell'header sono tutti ≥ 44.
- Tema scuro guardato solo sugli screenshot (Chromium headless), non su uno schermo vero.

## File toccati e test

- File (`stampy-frontend/src/`):
  - `components/AppLayout.vue`: header largo, voci, contatore, freccia F39-5, classe della colonna su `<main>`, guscio `app-shell`.
  - `components/AppHeader.vue`: «Vai al contenuto», variante `wide`.
  - `components/VenueSwitcher.vue`: popover ancorato da 48em.
  - `components/EmailLogin.vue`: guscio e `<main>` del login centrato (solo classi).
  - `router/index.ts`: `RouteMeta.width` e i valori di `history`, `staff-history`, `staff-venues`.
  - `styles/stampy.scss`: breakpoint, `--app-page-m`, `--app-sticky-top`, `scroll-padding-top`, gradini `h1` e `.t-big`.
  - `styles/components.scss`: `.skip-link`, `.app-shell`, header sticky, `.app-main-*`, `.app-nav*`; `top` di `.hist-day-title`.
  - **Fuori dall'elenco della issue** (nuovi o minimi, necessari): `composables/useMediaQuery.ts`,
    `composables/useQueueCount.ts`, `components/ui/icons.ts` (icona `bell`).
  - `AppMenu.vue` **non** è cambiato (resta sotto 768, come chiede la issue).
- Test: nessun file di backend cambiato, suite backend non eseguita; totale 543 → 543. Nessuno script e2e nuovo o modificato.
- Verifica:
  - `npm run type-check` pulito, `npm run build` pulita (nessun avviso, come in main).
  - **e2e** con `E2E_APP_URL=http://localhost:5174` (porta del worktree): giro di riscaldamento verde
    (`staff-input` 17, `feedback` 61, `account-delete` 21, `display-name` 16, `profile-cards` 125, `customer-area` 93,
    tutti ✘ 0); giro valido identico, tutto verde; `history.mjs` da solo **204 ✔ 0 ✘**. Nessun giro rosso.
    Dopo `git fetch` + rebase su `origin/main` (entrato solo F41, mockup; nessun conflitto): `verify.sh` 543 ✔ 0 ✘
    (base 543), `type-check` e `build` puliti, `npm run e2e` di nuovo tutto verde con gli stessi numeri, `history.mjs`
    204 ✔ 0 ✘.
  - Controlli mirati (script fuori dal repository, non committato) a 768, 1024 e 1440: **79 ✔ 0 ✘** — niente ☰; voci e
    ordine (Coda, Storico locale, Profilo, Impostazioni, Esci ultima); `aria-current` sulla voce giusta; Profilo dello
    staff solo icona sotto 992 e con testo da 992; primo Tab = «Vai al contenuto» visibile, Invio → focus su `<main>`
    senza hash; un controllo raggiunto con Maiusc+Tab dopo aver scorso in fondo resta **sotto** l'header sticky; giorno
    sticky dello storico sotto l'header; popover del locale ≥ 280, allineato al chip, dentro lo schermo; «Coda» senza
    numero nello storico e «Coda 4» sulla coda (simulato); conferma di «Esci»; freccia Indietro come F39-5
    (storico → Profilo, Elimina account → Impostazioni, nessuna su Profilo, Impostazioni e pagine staff); rotazione
    390 ↔ 1024 senza rimontare la pagina; 1180 col tocco: target ≥ 44; header non sticky a 1024×480.
  - **Nessuno scroll orizzontale** e primo Tab su «Vai al contenuto» su login, Profilo, Impostazioni, storico cliente,
    coda vuota, storico del locale e Profilo dello staff a 360, 390, 768, 1024, 1180, 1440 e zoom 200% su 1440, in chiaro
    e scuro (7 pagine × 7 formati × 2 temi = 98 schermate).
  - **Criterio 1 (sotto 768 identico):** confronto pixel per pixel (ImageMagick, `fuzz` 2%) degli screenshot di main e
    del branch a 360 e 390, chiaro e scuro, con e senza menu aperto: fascia dell'header e menu aperto **uguali**; le sole
    differenze sono i dati casuali delle fixture (email, codici, nome del locale nel chip).
- Screenshot in `stampy-frontend/e2e/shots/` del worktree (ignorata da git):
  `f13-1-main-<pagina>[-menu]-<360|390|768|1440>-<light|dark>.png` (main, prima delle modifiche),
  `f13-1-f13-<pagina>[-menu]-<360|390|768|1024|1180|1440|1440z200>-<light|dark>.png` (branch), `f13-1-check-*.png`
  (skip link, popover del locale, contatore, 1180 col tocco). Pagine: `login`, `profilo`, `impostazioni`,
  `storico-cliente`, `coda`, `storico`, `staff-profilo`. Nessuno screenshot col server MCP di Playwright (niente nella
  cartella principale).

## Requisiti per le altre sotto-task (cambi nei file che F13-1 non poteva toccare)

- **F13-2 (coda, `StaffQueueView.vue`):**
  - pubblicare il numero: `setQueueCount(live.length)` nel `watch(live, …)` che già scrive il titolo, e
    `setQueueCount(null)` in `onUnmounted` (import da `@/composables/useQueueCount`);
  - `.queue-bar` (sticky): `top: var(--app-sticky-top)` al posto di `top: 0`. **Oggi, da 768, quando la barra si ferma
    finisce sotto l'header** (z-index 30 contro 10: resta coperta, non si sovrappone);
  - nella route `staff-queue` di `router/index.ts` aggiungere `meta: { width: 'wide' }` insieme alle due colonne;
  - con la barra della coda sticky lo `scroll-padding-top` di quella pagina dovrebbe contare anche la sua altezza
    (oggi conta solo l'header).
- **F13-3 (cliente):** colonna 512 e margine di pagina li dà già il layout; `.t-big` è già 44 da 48em (controllare
  `StampCard`/`BrandCard` col numero più grande); padding 24 delle card cliente e spazio 48 tra sezioni su desktop non
  sono fatti.
- **F13-4 (storico):** colonna 720 e giorno sticky sotto l'header già pronti; resta il resto (barra dei filtri, righe,
  hover F39-8).
- **404 ed errore di sessione** (`NotFoundView.vue`, `SessionErrorView.vue`, fuori dall'elenco di F13-1 e di ogni
  sotto-task): da 768 restano nella colonna del telefono (28rem, header col solo wordmark). La spec (§3.1, A07–A12) li
  vuole come il login: basta `class="container narrow app-shell"` sul contenitore e `class="app-main app-main-login"`
  su `<main>`. Proposta: farlo in F13-3.

## Modifiche proposte ai documenti

### CODEBASE.md

§8, nuova riga dopo «toccare il login del frontend»:

> | toccare l'header, la navigazione o la larghezza delle pagine (tablet/desktop) | `components/AppLayout.vue` (sotto 48em header col ☰ e `AppMenu`; da 48em `AppHeader wide` con le voci, scelta con `useMediaQuery(TABLET_UP)`; freccia Indietro F39-5; contatore «Coda N» da `composables/useQueueCount.ts`, solo su `staff-queue`) + `components/AppHeader.vue` («Vai al contenuto») + `router/index.ts` (`meta.width`: `col` 512, `list` 720, `venues` 560, `wide` 1100) + `styles/stampy.scss` (breakpoint `$bp-tablet` 48em / `$bp-desktop` 62em, `--app-page-m`, `--app-sticky-top`, `scroll-padding-top`, gradini D41) + `styles/components.scss` (`.app-shell`, `.app-main-*`, `.app-nav*`, `.skip-link`) |

Nella descrizione del frontend (dove si parla di `AppLayout` e dell'header): «Da 48em (768) l'header è una barra sticky
di 64 px con le voci al posto del ☰ (D34 A, F39-4/5/6); sotto 48em è quello del telefono, invariato. Ogni barra sticky
usa `top: var(--app-sticky-top)` (0 sul telefono).»

### BACKLOG.md

- §8 (chiuse), 2026-12-03: **F13-1 (#126) chiusa: fondamenta del responsive** (solo frontend). Header sticky 64 con le
  voci da 768 (cliente con testo; staff con chip, Coda, Storico locale e Profilo/Impostazioni/Esci solo icona sotto 992),
  `aria-current` e barra 4 px, «Esci» con conferma; contatore «Coda N» pronto, acceso da F13-2; freccia Indietro F39-5;
  breakpoint in `em`, colonne per route (`meta.width`), `scroll-padding-top` 80, gradini `h1` 32 e `.t-big` 44,
  «Vai al contenuto», login centrato 480; popover del locale ≥ 280. Sotto 768 header e menu identici (confronto pixel).
  e2e verdi, `history.mjs` 204 ✔. Testi da confermare: «Vai al contenuto», «N richieste in coda» (screen reader).
  Non verificati: dispositivi veri, Safari/iPadOS, screen reader, bottone Google (manca il client ID nel worktree).
- F13 (#84): togliere «la colonna dello storico resta `narrow` di 28 rem» (ora 720 da 768) e segnare F13-1 chiusa.
- F13-2 (#127): aggiungere i requisiti sopra (`setQueueCount`, `top` della `.queue-bar`, `meta.width: 'wide'`).
- C34 (#133): vedi sotto.

## Lacune emerse e task suggerite

- **C34 — doppia `GET /venues/mine` sullo storico dello staff (non risolta qui, come da istruzioni).** Il layout ha già
  il dato giusto: `AppLayout` carica le membership (con `role` e `memberCount`) su `staff-queue` e `staff-history`.
  Proposta: spostare `memberships` e `loadMemberships()` di `AppLayout` in un composable condiviso (es.
  `composables/useMemberships.ts`, una sola richiesta, `null` finché non risponde) e far leggere a `StaffHistoryView`
  `role === 'staff' && memberCount > 1` da lì. Stesso schema di `useQueueCount`. Tocca `StaffHistoryView.vue`
  (F13-4 o C34 stessa).
- **404 ed errore di sessione** con la card centrata da 768: vedi i requisiti sopra (proposta in F13-3).
- **`.reward-title`** (38, dialog del premio): se anche lui conta come «t-big», va deciso se sale a 44 (F13-3).
- Il server di sviluppo mostra la barra di Vue DevTools in basso negli screenshot: è solo dev.

## Problemi di ambiente

Nessuno. `worktree-start.sh` senza avvisi (slot 1: api 3001, web 5174, db `stampy_wt_f13_1`), Docker su, e2e partiti
su un DB vuoto.

## Cosa ho capito e cosa no

- Chiaro: criterio 1 vincolante, scelte F39-4/5/6, divisione per file tra le sotto-task.
- Il criterio 2 («contatore Coda N solo sulla pagina della coda») non si chiude del tutto senza toccare
  `StaffQueueView.vue` (F13-2): ho fatto il lato dell'header e scritto il requisito (decisione 3).
- La issue cita `router/index.ts` per un «eventuale `meta` con la larghezza»: usato; la coda resta a 512 fino a F13-2
  (decisione 8). Se la vuoi `wide` subito, è una riga.
- Spec §6 contro §1 sullo zoom 200% a 1440: seguito §1 (vedi «Scostamento»).
- Tre file fuori dall'elenco (due composable minimi e un'icona): necessari, non cambiano altro.
