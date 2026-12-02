# Report: c32 — C32 — Gli e2e scrivono screenshot in file tracciati o nella cartella corrente

- **Issue:** #123 (creata in questa task: per C32 non esisteva un'issue; controllato con `gh issue list --state all`)
- **Branch:** chore/c32-e2e-screenshot-default
- **Data:** 2026-12-02

## Obiettivo

Dare a tutti gli script e2e un default unico e sicuro per gli screenshot (una cartella ignorata da git, ricavata da un
solo helper in `lib.mjs`), con `E2E_SHOTS` che continua a vincere sul default. Assorbe il punto (3) di T8 sui PNG.
Solo script e2e e `.gitignore`, nessun codice dell'app.

## Decisioni e motivazioni

- **Helper `shotsDir()` in `stampy-frontend/e2e/lib.mjs`**: restituisce `E2E_SHOTS` se impostato, altrimenti
  `stampy-frontend/e2e/shots/`, e crea la cartella (`mkdirSync` ricorsivo). Il default è risolto con `import.meta.url`,
  cioè rispetto al file e **non** alla cartella corrente: lanciando gli script da qualunque cartella i PNG finiscono
  sempre lì. Scartati: `os.tmpdir()` (era il default di `t6d.mjs`: sicuro ma i PNG si perdono tra i file di sistema
  e non è nel worktree) e una regola `*.png` in `.gitignore` (nasconderebbe anche immagini vere dell'app).
- **Regola in `stampy-frontend/.gitignore`**: `/e2e/shots/`, accanto alle altre cartelle di screenshot (Cypress,
  Vitest). Scelto il `.gitignore` del frontend e non quello della radice perché la cartella è del frontend e la regola
  ancorata (`/e2e/shots/`) non tocca altro.
- **Tutti e quattro i punti passano dall'helper**:
  - `email-request.mjs`: non scrive più in `docs/reports/t2-screenshots/` (tolti `mkdirSync`/`resolve` locali);
  - `profile-cards.mjs`: niente più `'.'` (cartella corrente);
  - `t6d.mjs`: niente più `tmpdir()`;
  - `queueAnchorScenario` in `lib.mjs` (usata da `feedback.mjs` e `t6d.mjs`): prima salvava lo screenshot **solo** con
    `E2E_SHOTS` impostato; ora lo salva sempre in `shotsDir()`. È l'unico cambio di comportamento: uno screenshot in
    più per giro di `feedback.mjs`, in una cartella ignorata. Scelto per avere un default davvero unico.
- **Non toccati**: `finish()` di `lib.mjs` (lo fa C30 in parallelo), timeout e attese, `docs/` (salvo questo report),
  codice dell'app.
- `E2E_SHOTS` relativo: prima `email-request.mjs` lo risolveva con `resolve()`; ora un percorso relativo vale
  rispetto alla cartella corrente, come negli altri script (Playwright accetta percorsi relativi).

## Assunzioni e cose da validare

- Assunto che nessuno usi i PNG di `docs/reports/t2-screenshots/` come riferimento vivo: nessun documento li linka
  uno per uno (le uniche citazioni della cartella sono `BACKLOG.md` C32 e `docs/agents/e2e.md`, entrambe sul problema).
- Non verificato a vista: il contenuto dei PNG (resa e tema scuro), come da `docs/agents/e2e.md`.
- `t6d.mjs` non eseguito (fuori da `npm run e2e`, T8 punto (1)): il cambio è di tre righe e usa la stessa
  `shotsDir()` coperta dagli altri script.

## File toccati e test

- File: `stampy-frontend/e2e/lib.mjs`, `stampy-frontend/e2e/email-request.mjs`, `stampy-frontend/e2e/profile-cards.mjs`,
  `stampy-frontend/e2e/t6d.mjs`, `stampy-frontend/.gitignore`, questo report.
- Test: nessun test aggiunto o tolto; suite backend invariata (543 → 543): nessun file del backend toccato.
- Verifica (worktree c32, web 5178, `OTP_PROVIDER=console`, **senza** `E2E_SHOTS`):
  - `node e2e/email-request.mjs`: ✔ 20 ✘ 0; `node e2e/profile-cards.mjs`: ✔ 74 ✘ 0.
  - Dopo l'esecuzione `git status`: solo i file modificati dalla task, **nessun `.png`** nuovo o modificato;
    `e2e/shots/` contiene i 15 PNG attesi (11 di `email-request`, 4 di `profile-cards`); `git check-ignore -v`
    conferma la regola `stampy-frontend/.gitignore:36:/e2e/shots/`.
  - `npm run e2e`, giro di **riscaldamento**: rosso, `staff-input.mjs` →
    `✘ unexpected error: locator.waitFor: Timeout 8000ms exceeded.` (il timeout noto alla prima compilazione di Vite).
  - `npm run e2e`, **primo giro che conta**: rosso. `staff-input` 17 ✔, `feedback` 61 ✔, `account-delete` 21 ✔,
    `display-name` 16 ✔, `profile-cards` 74 ✔, `customer-area` ✔ 78 ✘ 1:
    `✘ profile: tap targets >= 44 px  (Aggiungi a Google Wallet)`.
  - `npm run e2e`, **rilancio**: verde. 17 + 61 + 21 + 16 + 74 + 79 ✔, 0 ✘.
  - Dopo tutti i giri `git status` ancora senza PNG.
- **Dopo il rebase su `main`** (entrati F27/F36 e F23; conflitto solo sulla riga degli `import` di
  `profile-cards.mjs`, risolto con il proprietario unendo `createVenue`, `seedRequests` di F27 e `shotsDir`; i nuovi
  screenshot di F27 usano già la variabile `shots`, quindi vanno in `e2e/shots/`), dev server riavviato,
  `e2e/shots/` svuotata, senza `E2E_SHOTS`:
  - `npm run e2e` riscaldamento: verde (17 + 61 + 21 + 16 + 125 + 93 ✔, 0 ✘);
  - `npm run e2e` giro che conta: verde (17 + 61 + 21 + 16 + 125 + 93 ✔, 0 ✘);
  - `node e2e/email-request.mjs`: ✔ 20 ✘ 0;
  - `git status` pulito; 36 PNG in `e2e/shots/` (11 `email-request`, 4 `profile-cards-*`, 16 `profile-f27-*`,
    4 `profile-skeleton-*`, 1 `queue-anchor-*` da `feedback.mjs`).
  - `/verify`: ✔ 543 ✘ 0 (base 543).

## Modifiche proposte ai documenti

### CODEBASE.md
Nella sezione sugli e2e del frontend (§7), aggiungere:

> Screenshot degli e2e: tutti gli script li salvano in `shotsDir()` di `e2e/lib.mjs`, cioè `E2E_SHOTS` se impostato,
> altrimenti `stampy-frontend/e2e/shots/` (risolta rispetto al file, non alla cartella corrente; ignorata da
> `stampy-frontend/.gitignore`). `queueAnchorScenario` salva sempre il suo screenshot (`queue-anchor-<larghezza>-<tema>.png`).

### BACKLOG.md
- **C32** → §8 con data 2026-12-02: «C32 (#123) chiusa: default unico `e2e/shots/` (ignorata da git) tramite
  `shotsDir()` in `e2e/lib.mjs`; `E2E_SHOTS` vince sul default; `email-request.mjs` non sovrascrive più
  `docs/reports/t2-screenshots/`».
- **T8**: dal punto (3) togliere la parte sui PNG («e i PNG degli e2e finiscono in file tracciati o nella cartella
  corrente (ora C32)»).
- **`docs/agents/e2e.md`** (solo su comando del proprietario): la regola «`E2E_SHOTS` sempre impostato» può diventare
  facoltativa, perché il default ora è sicuro: «`E2E_SHOTS` è facoltativo: senza, i PNG vanno in
  `stampy-frontend/e2e/shots/`, ignorata da git. Prima del commit controlla comunque `git status`: nessun `.png` nuovo o
  modificato.»
- **PNG tracciati di `docs/reports/t2-screenshots/`** (11 file, 344 KB): lo script non li sovrascrive più. Proposta:
  eliminarli con `git rm -r docs/reports/t2-screenshots` nel prossimo `/docs-sync`. Il report T2 è integrato da tempo,
  nessun documento li linka e `docs/reports/` dovrebbe contenere solo report in attesa di integrazione; lanciando
  `email-request.mjs` si ottengono screenshot aggiornati in `e2e/shots/`. Alternativa, se servono come testimonianza
  storica: spostarli in `docs/archive/`.

## Lacune emerse e task suggerite

- **`customer-area.mjs`, check «profile: tap targets >= 44 px (Aggiungi a Google Wallet)» instabile**: rosso nel primo
  giro che conta, verde al rilancio, senza cambi all'app. Ipotesi da verificare: la misura cade durante la rotazione
  della card (F18) o prima che il bottone abbia l'altezza finale. Proposta: nuova voce `T…` per renderlo stabile
  (aspettare la fine dell'animazione prima di misurare), distinta da F15 (bottone Google del login).

## Problemi di ambiente

- `gh project item-add` dopo `gh issue create`: `GraphQL: Content already exists in this project`: l'issue entra già
  nel Project in automatico; nessun effetto, `worktree-start.sh` l'ha poi spostata in `In Progress`.
- Per il resto nessuno.

## Cosa ho capito e cosa no

- Chiaro: il perimetro (script e2e e `.gitignore`), il divieto su `docs/` e su `finish()`.
- Interpretato: «un default unico per tutti gli script» l'ho applicato anche a `queueAnchorScenario`, che prima
  saltava lo screenshot senza `E2E_SHOTS` (vedi Decisioni). Se il proprietario preferisce il vecchio comportamento è
  una riga da ripristinare.
- Rebase: al `git fetch` prima della chiusura `main` era avanzato con F27/F36 e F23 (C30 non ancora mergiato). Il
  rebase ha dato un conflitto sugli `import` di `profile-cards.mjs`: mi sono fermato (regola «il merge ha conflitti»),
  ho annullato il rebase e l'ho risolto dopo l'ok del proprietario. Se C30 entra dopo, il suo cambio a `finish()` non
  dovrebbe sovrapporsi a `shotsDir()` (righe diverse di `lib.mjs`).
