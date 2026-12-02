# Report: c30 — C30 — e2e/lib.mjs, finish() nasconde le eccezioni

- **Issue:** #125 (creata da questa task: su GitHub non esisteva un'issue C30; controllato con `gh issue list --state all`)
- **Branch:** chore/c30-finish-eccezioni
- **Data:** 2026-12-02

## Obiettivo

Voce C30 di `BACKLOG.md` §3: un'eccezione non gestita in qualunque script e2e deve dare uscita ≠ 0 e almeno un ✘ con il
messaggio. Prima `finish()` (`stampy-frontend/e2e/lib.mjs`) chiamava subito `process.exit(ko === 0 ? 0 : 1)`. Solo script
e2e, nessun codice dell'app.

## Decisioni e motivazioni

**Diagnosi.** I casi in cui un'eccezione finiva verde erano due:
1. `try { … } finally { await finish(browser) }` senza `catch`: `finish()` usciva con 0 mentre l'eccezione era ancora in volo
   (era il caso di `profile-cards.mjs` prima di F18; oggi nessuno script è scritto così, ma il modello resta pericoloso).
2. **Trovato in questa task:** `customer-area.mjs` e `display-name.mjs` nel `catch` impostano solo `process.exitCode = 1`;
   il `process.exit(0)` di `finish()` lo sovrascriveva. In questi due script un'eccezione finiva **verde** con «✘ 0»
   (stampavano l'errore, ma uscivano con 0: `npm run e2e` proseguiva come se nulla fosse).

Gli altri script non erano colpiti: `account-delete.mjs` ed `email-request.mjs` contano l'eccezione con `check(false, …)`;
`feedback.mjs`, `history.mjs`, `staff-input.mjs`, `t6d.mjs` fanno `process.exit(1)` nel `catch`.

**Correzione, solo in `lib.mjs`:**
- `finish()` chiude il browser e pulisce le fixture come prima, ma il totale e l'uscita li fa `report()` con
  `setTimeout(report, 0)`, cioè dopo il turno corrente: un'eccezione ancora in volo nel `finally` arriva prima.
- `process.on('uncaughtException', …)` in `lib.mjs`: aggiunge il ✘ «script ran without exceptions (messaggio)», stampa lo
  stack, pulisce le fixture se `finish()` non è ancora stata chiamata, stampa il totale ed esce con 1. Copre anche le
  eccezioni fuori dal `try`, quelle lanciate dopo `finish()` e le promesse rifiutate senza `await` (in Node 24 un rifiuto
  non gestito diventa `uncaughtException`).
- `report()`: se lo script ha impostato `process.exitCode` e non c'è nessun ✘, aggiunge il ✘
  «script ran without exceptions (process.exitCode = 1, error above)»; l'uscita è 1 se c'è almeno un ✘.

**`profile-cards.mjs`:** tolto il `catch` speciale di F18, diventato ridondante (verificato sotto con un'eccezione temporanea).

Alternative scartate:
- aggiungere un `catch` a ogni script, come in F18: ritocchi in tutti i file e il problema si ripresenta nel prossimo script;
- `finish()` senza `process.exit`, lasciando uscire Node da solo: un handle rimasto aperto (socket, timer) farebbe restare
  appeso lo script; con `setTimeout(report, 0)` l'uscita resta esplicita;
- uniformare i `catch` con `process.exit(1)` (feedback, history, staff-input, t6d): escono già con 1, solo senza riga
  `TOTAL`; non serve per C30 (proposta sotto).

## Dimostrazione: prima verde (eccezione nascosta), dopo rosso

Script di prova nello scratchpad (fuori dal repository), che importano il `lib.mjs` del worktree:

| Prova | Prima | Dopo |
|---|---|---|
| `try { check ✔; await Promise.reject(…) } finally { await finish() }` | **uscita 0**, «✔ 1 ✘ 0» | uscita 1, ✘ «script ran without exceptions (boom in the middle)», «✔ 1 ✘ 1» |
| `catch` con solo `process.exitCode = 1` (come customer-area, display-name) | **uscita 0**, «✔ 1 ✘ 0» | uscita 1, ✘ «… (process.exitCode = 1, error above)», «✔ 1 ✘ 1» |
| eccezione fuori dal `try` | uscita 1, ma niente ✘, niente totale, fixture non pulite | uscita 1, ✘ col messaggio, totale, fixture pulite (verificato: 0 utenti `c30probe` rimasti nel DB) |
| eccezione dopo `finish()` | non provato | uscita 1, ✘ col messaggio |
| promessa rifiutata senza `await` | non provato | uscita 1, ✘ col messaggio |
| script verde | uscita 0 | uscita 0 (invariato) |

Su uno script vero: eccezione temporanea in `profile-cards.mjs` (prima del primo `check`), **senza** il suo `catch` →
uscita 1, «✘ script ran without exceptions (C30 eccezione temporanea)», «✔ 72 ✘ 1». File ripristinato subito dopo.

## Assunzioni e cose da validare

- Assunto che l'eccezione in volo nel `finally` arrivi a `uncaughtException` prima di un `setTimeout(…, 0)`: verificato
  con Node v24.18.0 (le prove sopra). Su un Node molto diverso l'ordine andrebbe riprovato.
- Il browser non viene chiuso esplicitamente quando l'eccezione arriva prima di `finish()`: `process.exit` termina Node e
  Playwright chiude il Chromium figlio. Nei giri non sono rimasti processi appesi.

## File toccati e test

- `stampy-frontend/e2e/lib.mjs`: `finish()`, `report()`, handler `uncaughtException`.
- `stampy-frontend/e2e/profile-cards.mjs`: tolto il `catch` di F18 (3 righe).
- Suite backend non toccata: 543 → 543 (nessun file del backend modificato).
- `npm run type-check`: pulito.
- e2e, slot 6 (web 5179), Chromium headless, `E2E_SHOTS` nello scratchpad, `OTP_PROVIDER=console`. Nessuno script passava
  solo perché un'eccezione veniva nascosta: numeri identici prima e dopo.

| Script | Prima | Dopo | Dopo il rebase su `main` |
|---|---|---|---|
| `staff-input.mjs` | 17 ✔ / 0 ✘ | 17 ✔ / 0 ✘ | 17 ✔ / 0 ✘ |
| `feedback.mjs` | 61 ✔ / 0 ✘ | 61 ✔ / 0 ✘ | 61 ✔ / 0 ✘ |
| `account-delete.mjs` | 21 ✔ / 0 ✘ | 21 ✔ / 0 ✘ | 21 ✔ / 0 ✘ |
| `display-name.mjs` | 16 ✔ / 0 ✘ | 16 ✔ / 0 ✘ | 16 ✔ / 0 ✘ |
| `profile-cards.mjs` | 74 ✔ / 0 ✘ | 74 ✔ / 0 ✘ | 125 ✔ / 0 ✘ |
| `customer-area.mjs` | 79 ✔ / 0 ✘ | 79 ✔ / 0 ✘ | 81 ✔ / 0 ✘ |
| `history.mjs` (da solo) | 149 ✔ / 0 ✘ | 149 ✔ / 0 ✘ | 149 ✔ / 0 ✘ |

Dopo il rebase su `main` (`2a8d720`, F27 aggiunge check a `profile-cards.mjs` e `customer-area.mjs`; nessun
conflitto): type-check pulito, giro di riscaldamento verde e giro che conta verde, con i numeri dell'ultima colonna.

**Giri rossi:** giro di riscaldamento (prima della correzione, Vite appena avviato): `customer-area.mjs` 78 ✔ / 1 ✘,
«profile: tap targets >= 44 px (Aggiungi a Google Wallet)»; non conta per le regole di `e2e.md`, verde al giro successivo.

Avvisi degli script: nessuno (nessuna riga di warning o di errore nei log, oltre ai titoli di sezione).

`t6d.mjs` ed `email-request.mjs` non lanciati (non richiesti dalla task); entrambi gestiscono già l'eccezione da soli
(`process.exit(1)` e `check(false, …)`).

## Modifiche proposte ai documenti

### CODEBASE.md
§7, paragrafo «Test nel browser», nella descrizione di `profile-cards.mjs`: togliere «un `catch` conta un'eccezione come
check fallito;». Dopo «Richiedono `npm run dev` e il container `stampy-db`.» aggiungere:

> Un'eccezione non gestita in uno script e2e (anche solo in un `try … finally`, fuori dal `try` o in una promessa senza
> `await`) diventa il check ✘ «script ran without exceptions» col messaggio e l'uscita 1: `e2e/lib.mjs` registra un handler
> `uncaughtException` e `finish()` esce solo dopo il turno corrente; un `process.exitCode` ≠ 0 impostato dallo script conta
> come ✘ (C30).

### BACKLOG.md
Spostare C30 nel §8 con la data 2026-12-02: «**C30 (#125) chiusa: gli e2e non nascondono più le eccezioni (solo script
e2e)**. `e2e/lib.mjs`: `finish()` esce dopo il turno corrente e un handler `uncaughtException` conta l'eccezione come ✘ col
messaggio, pulisce le fixture ed esce con 1; un `process.exitCode` impostato dallo script conta come ✘. Trovato che
`customer-area.mjs` e `display-name.mjs` (catch con solo `process.exitCode = 1`) finivano verdi con un'eccezione. Tolto il
`catch` di F18 da `profile-cards.mjs`. Numeri e2e invariati dalla correzione; dopo il rebase su F27: 17, 61, 21, 16, `profile-cards` 125, `customer-area` 81, `history` 149.»

## Lacune emerse e task suggerite

- Proposta (piccola, non fatta): i `catch` con `process.exit(1)` di `feedback.mjs`, `history.mjs`, `staff-input.mjs`,
  `t6d.mjs` e quelli con `process.exitCode` di `customer-area.mjs`/`display-name.mjs` si potrebbero togliere: ora l'handler
  fa lo stesso, con il totale e la chiusura del browser. Oggi i quattro con `process.exit(1)` non stampano la riga `TOTAL`
  e non chiudono il browser. Ritocco meccanico, da fare se il proprietario lo vuole.

## Problemi di ambiente

- Il primo Edit di `profile-cards.mjs` è fallito (file non ancora letto dallo strumento) e la prima prova di mutazione ha
  girato con il vecchio `catch`: ripetuta dopo la modifica vera, risultato riportato sopra.
- Nient'altro.

## Cosa ho capito e cosa no

- La task descriveva solo il caso `try … finally`; il caso `process.exitCode` di `customer-area.mjs` e `display-name.mjs`
  è emerso leggendo gli script ed è lo stesso difetto (il `process.exit(0)` di `finish()`), quindi l'ho incluso.
