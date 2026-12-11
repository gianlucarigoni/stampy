# Report: f51 — F51 (navbar su due righe su telefono) e F52 (navbar a tutta larghezza)

- **Issue:** #151 (F51). **Chiude anche F52 (#152)**: la chiude il proprietario, l'agente non l'ha spostata.
- **Branch:** feat/f51-navbar-telefono
- **Data:** 2026-12-11

## Obiettivo

Sotto 48em: con il chip del locale, riga 1 freccia · «Stampy» · menu e riga 2 il chip centrato (schizzo A della #151);
la navbar occupa tutta la larghezza dello schermo (#152), il contenuto resta nella colonna di prima.

## Decisioni e motivazioni

- `AppHeader.vue`: il chip esce dal blocco del wordmark e va in una seconda riga della griglia (`.app-header-chip`).
  La riga 1 è fissata a 56 px come senza chip, quindi il wordmark non si sposta tra pagine; con il chip l'header è alto 100 px.
  Rimosse `.app-header-title` e `.app-header-brand`.
- `.app-shell` sotto 48em non ha più il tetto di 28rem; il tetto è passato a `<main>`, con lo stesso margine laterale di
  `.container`. Scartato il margine negativo con `100vw` sull'header (scorrimento orizzontale se c'è la barra di scorrimento).
- La navbar a tutta larghezza vale per **tutte** le pagine con `.app-shell`, anche login, 404 ed errore di sessione
  (solo wordmark, quindi va al bordo sinistro tra 448 e 767 px), come già fa il tablet (F49).
- Menu, voci e comportamento del `VenueSwitcher` (F44) invariati; header sempre non sticky su telefono.

## Assunzioni e cose da validare

- **Telefono vero non verificato** (solo Chromium con Playwright, viewport emulate).
- Il chip è a tutta larghezza solo quando il nome è lungo; con nome corto è largo quanto il testo, centrato.

## File toccati e test

- File: `stampy-frontend/src/components/AppHeader.vue`, `stampy-frontend/src/styles/components.scss`.
- Test: nessuno aggiunto (frontend, fuori dal TDD); totale della suite backend prima 573 → dopo 573 (`/verify` verde).
- `npm run type-check` e `npm run build` puliti.
- Controllo Playwright usa e getta (`e2e/shots/f51-shoot.mjs`, ignorato da git), prima (`git stash`) e dopo con le stesse
  fixture, a 320/360/390/500/600/767/768/1280, chiaro e scuro, staff (2 pagine di locale + Profilo), owner (coda e
  Impostazioni), cliente, login e 404, nome del locale lungo: ✔ 20 ✘ 0 (nessuno scorrimento orizzontale; header a tutta
  larghezza; contenuto invariato; 768 e 1280 identici a main; senza chip fino a 448 identiche a main; nessun salto con lo
  scheletro; menu del locale e ☰ dentro lo schermo).
- Screenshot in `stampy-frontend/e2e/shots/`: `f51-{prima,dopo}-<ruolo>-<pagina>-<larghezza>-<tema>.png`,
  `f51-scheletro-<larghezza>.png`, `f51-menu-{locali,burger}-<larghezza>.png`.
- E2E (`npm run e2e` + `history.mjs`, `E2E_APP_URL` del worktree): riscaldamento verde, giro valido ✘ 0 (✔ 305, 27,
  105, 21, 16, 125, 93, uno per script); ripetuti dopo il rebase su `main` (T15), ancora ✘ 0.

## Modifiche proposte ai documenti

### CODEBASE.md
Riga di `components/AppHeader.vue`, aggiungere: «Sotto 48em il chip del locale sta in una seconda riga centrata, a tutta
larghezza (F51): header 100 px con chip, 56 senza. Sotto 48em la navbar occupa tutta la larghezza; il tetto di 28rem è su
`.app-shell > .app-main`, non più sulla pagina (F52).»

### BACKLOG.md
F51 (#151) e F52 (#152): spostare in §8 con data 2026-12-11.

## Lacune emerse e task suggerite

- Nel menu del locale aperto, con un nome lungo l'icona della voce si rimpicciolisce (`.venue-menu .app-icon` senza
  `flex: none`). CSS del menu non toccato da questa task.
- `design-review/context/21-design-system.md` §4.9 descrive l'header su telefono su una sola riga: da aggiornare.

## Problemi di ambiente

- Il primo giro dello script di confronto è stato interrotto dal `timeout` di 590 s (lo script impiegava più tempo):
  rilanciato in background. Lo stash era già stato ripristinato.

## Cosa ho capito e cosa no

Task chiara; lo schizzo copriva tutti i casi trovati.
