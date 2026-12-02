# Report: f24 — F24 — Menu: voce «Storico locale»

- **Issue:** #110
- **Branch:** feat/f24-storico-locale
- **Data:** 2026-12-02

## Obiettivo

Rinominare la voce del menu burger dello staff/owner dentro un locale da «Storico richieste» a **«Storico locale»** e
allineare il titolo h1 della pagina storico dello staff (decisione del proprietario del 2026-12-01 nella issue #110).
Solo frontend, fuori dal TDD.

## Decisioni e motivazioni

- **Testo «Storico locale»** per la voce e per l'h1 di `StaffHistoryView`: è il testo della issue («da confermare»).
  La issue non ha commenti con un testo diverso. Se il proprietario sceglie un altro testo, il cambio è in due punti di
  produzione e quattro righe di e2e.
- **Stessa icona (`clock-counter-clockwise`), posizione (dopo «Profilo»), route e condizione di visibilità**: non
  toccati; il chip `VenueSwitcher` è invariato.
- **Lo storico del cliente resta «Storico richieste»** (`CustomerHistoryView.vue:32`, `ProfileView.vue:68`,
  `e2e/history.mjs:300-301`): lo cambia F31, come da istruzioni.
- **`src/views/dev/ComponentsDemo.vue:73`** (pagina demo di sviluppo, voce `hist` con «Storico richieste») **non toccato**:
  è un esempio generico del componente menu, non il menu reale; fuori scopo.
- `RequestHistory.vue` non toccato (ci lavora F22): il titolo arriva già come prop `title` da `StaffHistoryView`.
- Nessun titolo della route (`document.title`/`meta`) da allineare: il router non ne definisce.

## Assunzioni e cose da validare

- Testo definitivo «Storico locale»: da confermare dal proprietario.
- Tablet/desktop non verificati (la issue li rimanda a F13 #84).

## File toccati e test

- File:
  - `stampy-frontend/src/components/AppLayout.vue` (etichetta in `menuItems` e commento)
  - `stampy-frontend/src/views/StaffHistoryView.vue` (`title="Storico locale"`)
  - `stampy-frontend/e2e/customer-area.mjs:124-125` (voce e ordine del menu dello staff)
  - `stampy-frontend/e2e/history.mjs:40-41` (solo i selettori dello staff: link del menu e h1)
- Test backend: nessuno aggiunto/tolto (nessun codice backend toccato); suite backend non rieseguita, totale invariato 528 → 528.
- Verifiche eseguite (worktree f24, web 5177 / api 3004, DB `stampy_wt_f24`):
  - `npm run type-check` pulito; `npm run build` pulito. Dopo il rebase (vuoto: `main` non era cambiato) type-check di nuovo pulito.
  - `npm run e2e`: **primo giro a freddo fallito** in `staff-input.mjs` (`locator.waitFor: Timeout 8000ms exceeded` su
    `getByText(/^Confermata/)`, script non toccato da questa task); **secondo giro verde**: 17 + 45 + 21 + 16 + 14 + 79 = 192 ✔, 0 ✘.
    Dopo il rebase: di nuovo 192 ✔, 0 ✘.
  - `e2e/history.mjs` (da solo): primo giro 132 ✔ 0 ✘. Dopo il rebase: un giro **fallito** con
    `✘ unexpected error: locator.fill: Timeout 30000ms exceeded` (lanciato subito dopo `npm run e2e`; non ho salvato
    l'output completo, quindi non so in quale sezione), il giro successivo 132 ✔ 0 ✘. Le righe 40-41 che ho cambiato
    usano `click`/`waitFor`, non `fill`: lo considero intermittente, ma va segnalato.
  - Playwright (script ad hoc nello scratchpad, fixture di `e2e/lib.mjs`, utente staff): 360 e 390 px × chiaro e scuro ×
    menu aperto in coda del locale e in `/profile` (senza locale) = 8 screenshot guardati a vista. Con il locale: Profilo ·
    Storico locale · Impostazioni · Esci; senza locale: Profilo · Impostazioni · Esci. «Storico locale» su una riga,
    nessun troncamento (`scrollWidth ≤ clientWidth`), leggibile in entrambi i temi.

## Modifiche proposte ai documenti

### CODEBASE.md

Riga di `components/AppLayout.vue` (oggi riga 177): sostituire
`anche "Storico richieste" del locale` → `anche «Storico locale» (F24)` e
`membro in un locale Profilo · «Storico richieste» · Impostazioni · Esci` → `membro in un locale Profilo · «Storico locale» · Impostazioni · Esci`.

Riga di `views/CustomerHistoryView.vue` (oggi riga 190): `titolo «Storico richieste» (come lo staff)` →
`titolo «Storico richieste» (lo staff ha «Storico locale», F24)`.

Se c'è una riga per `views/StaffHistoryView.vue`, aggiungere: `titolo «Storico locale» (F24)`.

### BACKLOG.md

Spostare F24 (#110) nel §8:

| 2026-12-02 | **F24 (#110) chiusa: menu dello staff, voce «Storico locale»**. Dentro un locale di cui l'utente è membro la voce del menu e l'h1 della pagina storico dello staff dicono «Storico locale» (prima «Storico richieste»); icona, posizione, comportamento e chip `VenueSwitcher` invariati. Lo storico del cliente resta «Storico richieste» (F31). Solo frontend; e2e `customer-area.mjs` e `history.mjs` aggiornati e verdi; screenshot 360/390 px chiaro/scuro. | #110 |

## Lacune emerse e task suggerite

- `e2e/profile-cards.mjs:35` scrive `profile-cards-light.png` e `profile-cards-dark.png` nella cartella corrente se
  `E2E_SHOTS` non è impostato, e i `.png` non sono in `.gitignore`: con `git add -A` finiscono nel commit (mi è successo,
  li ho tolti prima del merge). Proposta: default in una cartella ignorata o una regola in `.gitignore`.
- Intermittenze degli e2e (`staff-input.mjs` al primo avvio a freddo, `history.mjs` con un `fill` in timeout dopo un
  giro completo di `npm run e2e`): da indagare se si ripetono.
- `ComponentsDemo.vue` usa ancora «Storico richieste» come esempio di voce di menu: allinearlo se si vuole che la demo
  rispecchi il menu reale.

## Problemi di ambiente

- `worktree-start.sh`: nessun avviso.
- Avvio a freddo del dev server: il primo `npm run e2e` è fallito in `staff-input.mjs` (vedi sopra); il secondo è passato.
- I due PNG di `profile-cards.mjs` creati nella cartella del frontend (vedi Lacune).

## Cosa ho capito e cosa no

- Istruzioni chiare. Unica ambiguità: «testo da confermare» per «Storico locale»; ho usato quel testo.
- Non verificati: tablet/desktop (rimandati a F13), lettori di schermo reali (l'h1 e il nome accessibile del link sono
  coperti dai selettori `getByRole` degli e2e), suite backend (non toccata).
