# Report: c28 — C28 — Cancellare AppChoiceGroup

- **Issue:** #130 (creata per questa task: su GitHub C28 non aveva un'issue)
- **Branch:** chore/c28-cancella-app-choice-group
- **Data:** 2026-12-03

## Obiettivo

Togliere il componente `AppChoiceGroup`, rimasto senza usi dopo F33 (l'Esito dello storico è un `AppSelect`): il file
`components/ui/AppChoiceGroup.vue`, le regole `.app-choice-*` di `styles/components.scss` e la sezione «Scelta a chip»
di `ComponentsDemo`. Solo frontend, pulizia.

## Decisioni e motivazioni

1. **Verifica prima di togliere.** `grep -rnEi "ChoiceGroup|app-choice" src e2e` prima della modifica trovava solo:
   il componente stesso, le sue regole in `components.scss`, l'import e l'uso in `views/dev/ComponentsDemo.vue` e un
   controllo **di assenza** in `e2e/history.mjs:119` (`.app-choice-group, #h-panel input[type=radio]` deve contare 0).
   Nessun uso vivo: si procede.
2. **La sezione della demo non è sparita del tutto.** La sezione «Scelta a chip e menu (F20)» conteneva anche l'unico
   esempio di `AppSelect` nella demo. Ho tolto solo `AppChoiceGroup` (con `choice` e `choiceOptions`) e tenuto
   `AppSelect`: la sezione ora si chiama «Menu a tendina (F20)» (`id="d-select"`, prima `d-choice`) e la riga sotto
   mostra solo «Scelto: «…»». Alternativa scartata: togliere la sezione intera, che avrebbe lasciato `AppSelect`
   (componente vivo) fuori dalla demo.
3. **`components.scss`: solo il blocco `.app-choice-*`** (righe 482–546 del `main` di partenza) più il commento di
   intestazione, che nominava `AppChoiceGroup`: ora è `// --- F20: custom select (AppSelect), period presets ---…`.
   Nient'altro è stato toccato né riformattato (F13-1 lavora sullo stesso file in parallelo).
4. **`e2e/history.mjs:119`**: il selettore `.app-choice-group` era morto (la classe non esiste più); il check ora è
   `no radio chips left in the panel (no radios)` e conta solo `#h-panel input[type=radio]`. La guardia contro il
   ritorno dei radio resta; il numero di check di `history.mjs` non cambia. È l'unico ritocco fuori dai tre punti
   della voce: serve al criterio «grep finale senza riferimenti».

## Assunzioni e cose da validare

- Nessuna assunzione sul comportamento: il componente non era montato in nessuna pagina reale.
- Non verificato a vista: tema scuro della demo (nessuna regola di colore toccata oltre quelle tolte).

## File toccati e test

- File:
  - `stampy-frontend/src/components/ui/AppChoiceGroup.vue` — eliminato
  - `stampy-frontend/src/styles/components.scss` — tolto il blocco `.app-choice-*` (−65 righe), commento d'intestazione
  - `stampy-frontend/src/views/dev/ComponentsDemo.vue` — tolti import, `choice`, `choiceOptions`, il gruppo a chip; sezione rinominata
  - `stampy-frontend/e2e/history.mjs` — selettore del check di assenza senza `.app-choice-group`
- Test: nessuno aggiunto o tolto. Backend non toccato (suite Vitest invariata, baseline 543 → 543).
- Verifiche (frontend, worktree slot 2, web 5175 / api 3002, `OTP_PROVIDER=console`):
  - `npm run type-check` pulito; `npm run build` pulito.
  - Grep finale `ChoiceGroup|app-choice|choiceOptions|d-choice` in `src/` ed `e2e/`: nessun risultato.
  - `npm run e2e`, giro di riscaldamento: verde (staff-input 17, feedback 61, account-delete 21, display-name 16,
    profile-cards 125, customer-area 93 ✔, tutti ✘ 0).
  - `npm run e2e`, giro che conta: stessi numeri, ✘ 0 ovunque, uscita 0. Nessun giro rosso.
  - `node e2e/history.mjs` (non è in `npm run e2e`, ma ha il check modificato): ✔ 171 ✘ 0, uscita 0.
- Screenshot (Playwright MCP, 390×844, ambiente dev, route `/dev/components`), in `stampy-frontend/e2e/shots/`
  del worktree (ignorata da git): `c28-components-demo.png` (pagina intera) e `c28-select-section.png` (la sezione
  «Menu a tendina (F20)»). Nella pagina: 0 elementi `.app-choice-group` / radio; le `h2` sono Bottoni, Campo, Menu a
  tendina (F20), Avvisi, Chip, Card/scheletro/stato vuoto, Pagina non trovata, Card timbri e dialog (F10).
  Unico errore in console: il 401 di `/api/auth/me` (demo aperta senza login), atteso.

## Modifiche proposte ai documenti

### CODEBASE.md

Riga di `components/ui/` (riga 178): togliere l'intera voce
`` `AppChoiceGroup` (F20: gruppo a scelta singola a chip, `fieldset` + `legend`, radio nativi invisibili sopra il chip, `v-model` stringa, `options: {value,label}[]`; selezionato = riempimento + spunta, mai solo colore; dal 2026-12-02 (F33) non ha più usi, resta solo in `ComponentsDemo`), ``
lasciando `AppMenu (…)` seguito direttamente da `` `AppSelect` (F20: …) ``.

Riga 248 (Storico): la frase «**F20 (2026-12-02):** … Esito = `AppChoiceGroup` …» è storia già superata dalla frase
«F33 (2026-12-02): Esito = `AppSelect` …»; facoltativo aggiungere «(`AppChoiceGroup` eliminato in C28, 2026-12-03)».

### BACKLOG.md

Togliere C28 dal §3 e aggiungere nel §8:

`| 2026-12-03 | **C28 (#130) chiusa: eliminato `AppChoiceGroup`** (solo frontend): via il componente, le regole `.app-choice-*` di `components.scss` e il gruppo a chip di `ComponentsDemo` (la sezione resta come «Menu a tendina (F20)» con `AppSelect`); in `history.mjs` il check di assenza non usa più la classe. `npm run e2e` e `history.mjs` (171 ✔) verdi. |`

## Lacune emerse e task suggerite

Nessuna.

## Problemi di ambiente

- Il server MCP di Playwright scrive solo sotto la cartella principale (`/home/rigoni_g/Personal/stampy/.playwright-mcp/`,
  ignorata da git): rifiuta percorsi nello scratchpad o nel worktree («outside allowed roots»). Ho salvato lì gli
  screenshot e li ho subito **spostati** in `e2e/shots/` del worktree; nella cartella principale restano il file di
  snapshot `.yml` e il log di console creati dalla navigazione (ignorati da git, nessun file tracciato toccato).
  Proposta: dirlo in `docs/agents/e2e.md` o `report.md`, visto che la regola è non toccare la cartella principale.
- `worktree-start.sh`: nessun avviso.

## Cosa ho capito e cosa no

- La voce C28 dice «togliere la sezione «Scelta a chip»», ma la sezione conteneva anche `AppSelect`: ho tolto solo la
  parte a chip (decisione 2). Correzione proposta al testo della voce: «togliere il gruppo a chip dalla sezione
  «Scelta a chip e menu» di `ComponentsDemo`».
- Il controllo di assenza in `history.mjs` non era nominato nella voce: l'ho semplificato (decisione 4).
