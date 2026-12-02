# Report: c31 — C31 — cards-mine.test.ts instabile

- **Issue:** #122 (creata in questa task: su GitHub non esisteva un'issue per C31; aggiunta al Project "Stampy")
- **Branch:** fix/c31-cards-mine-instabile
- **Data:** 2026-12-02

## Obiettivo

Trovare e correggere la causa dell'instabilità di «restituisce solo le card dell'utente autenticato» (B44) in
`stampy-backend/test/api/cards-mine.test.ts`, fallito una volta nel report F19 (542 ✔ / 1 ✘) e verde al giro dopo.
Il test confrontava con `toEqual` due risposte intere di `GET /api/cards/mine` di A, fatte prima e dopo quella di B.

## Decisioni e motivazioni

**Causa vera: ipotesi (a), il campo `iat` del link di salvataggio.** `GoogleWalletService.createSaveUrl` chiama
`jwt.sign(claims, …, { algorithm: "RS256" })` senza `noTimestamp`: ogni risposta porta `iat = floor(Date.now()/1000)`
e quindi una firma diversa se le due chiamate cadono in secondi diversi. Riproduzione con un test temporaneo (non committato):

- deterministica: stesse tre chiamate del test, `vi.spyOn(Date, "now")` avanzato di 1 s prima della terza → `toEqual`
  fallisce sempre; `iat` 1796224869 → 1796224870; nel diff cambiano **solo** i due `saveUrl`; tolto `iat` dal JWT
  decodificato, i due body sono identici (ordine compreso);
- senza mock, chiamate lanciate ~15 ms prima del cambio di secondo: body diversi **5/5**.

Le tre chiamate del test durano poche decine di ms: la probabilità di scavalcare un secondo è di qualche punto
percentuale, coerente con un solo fallimento osservato.

**Ipotesi (b) scartata (ordine per `created_at` a parità).** Le due card di A nascono da due `POST /visit` separate:
`created_at` reali diversi di ~23 ms (`…09.782549+00` e `…09.805451+00`), quindi nessuna parità in questo test. Anche
forzando lo stesso `created_at` su entrambe, 300 chiamate (con `UPDATE` delle righe in mezzo) hanno dato sempre lo
stesso ordine. Nessuna chiave secondaria aggiunta: il codice di produzione non è cambiato.

**Correzione approvata dal proprietario** (test approvato, solo il test, nessun cambio a `src/` né al formato della risposta):

- il test sposta di proposito `Date.now` di +1 s prima della seconda chiamata di A (`vi.spyOn`, ripristinato in `finally`):
  il caso che prima capitava per caso ora si esercita a ogni giro;
- l'asserzione finale confronta tutti i campi di ogni card con `toEqual`, e del `saveUrl` i claim decodificati del JWT
  (`iss`, `aud`, `origins`, `typ`, `payload` con class e object) **senza `iat`**. Si perde solo il confronto della firma,
  che dipende da `iat`. Scartata l'alternativa più debole (solo la presenza del `saveUrl`).

TDD: **rosso** con il solo spostamento del secondo e l'asserzione vecchia (1 ✘ / 31 ✔ nel file, diff solo sui due
`saveUrl`); **verde** con l'asserzione nuova (32 ✔).

## Assunzioni e cose da validare

- `iat` nel link di salvataggio non ha effetti funzionali per Google Wallet: non è stato toccato (fuori scopo) e non è
  stato verificato sulla documentazione ufficiale.

## File toccati e test

- File: `stampy-backend/test/api/cards-mine.test.ts` (solo il test «restituisce solo le card dell'utente autenticato»).
- Test: nessuno aggiunto o tolto; totale della suite prima 543 → dopo 543 (`/verify`: typecheck ok, 543 ✔, 0 ✘,
  anche dopo il rebase su `main` a `3028880`).
- Test approvato modificato con conferma del proprietario (`docs/agents/tdd.md`, «Un test approvato ha il setup sbagliato»):
  stesso intento (A vede le stesse card prima e dopo la chiamata di B), confronto senza `iat` e secondo spostato di proposito.

## Modifiche proposte ai documenti

### CODEBASE.md

§7, riga di `api/cards-mine.test.ts`: aggiungere in fondo alla descrizione:
«; il confronto tra due risposte di A ignora `iat` del link di salvataggio (firmato a ogni chiamata) e sposta di
proposito `Date.now` di 1 s (C31)».

### BACKLOG.md

- §3: togliere la voce C31.
- §8, nuova riga:
  `| 2026-12-02 | **C31 (#122) chiusa: cards-mine.test.ts instabile.** Causa: il link di salvataggio è un JWT con \`iat\` in secondi, firmato a ogni chiamata; il test confrontava con \`toEqual\` due risposte a cavallo di un secondo. Ipotesi dell'ordine per \`created_at\` scartata (card create da richieste separate, ~23 ms di distanza). Corretto solo il test: claim del JWT confrontati senza \`iat\`, \`Date.now\` spostato di 1 s per esercitare sempre il caso. Nessun cambio a \`src/\`. |`

## Lacune emerse e task suggerite

- Altri test che confrontano due risposte intere con un link di salvataggio (es. `visit`) potrebbero avere la stessa
  fragilità: non cercati sistematicamente (fuori scopo). Proposta: una ricerca di `toEqual(before)` / confronti di body
  interi nei test `api/` che contengono `saveUrl`.
- In `CardsService.getUserCards` l'ordine a parità di `created_at` resta non garantito da Postgres; oggi non è
  raggiungibile (una card per locale, creata da richieste separate). Nessuna azione proposta finché non serve.

## Problemi di ambiente

- I `console.log` nei test sono silenziati dalla configurazione di Vitest: per la diagnostica del test temporaneo ho
  scritto su un file nello scratchpad.
- Per creare l'issue: `gh issue create` (etichette `TODO`, `debito`, come #121) e `gh project item-add 1`, necessario
  perché `project-status.sh` trovi l'issue nel Project. `worktree-start.sh` senza avvisi.
- Il rebase su `main` (8 commit nuovi, nessuno sul backend) è stato fatto con `git rebase --autostash` perché le
  modifiche non erano ancora committate (il commit lo fa `worktree-finish.sh`).

## Cosa ho capito e cosa no

- La task chiedeva «skill task-start per crearla/collegarla», ma la skill non dice come creare un'issue nuova né che va
  aggiunta al Project: ho seguito il formato delle issue esistenti. Proposta: una riga in `task-start` su come creare
  l'issue (`gh issue create` + `gh project item-add`).
- «Prima di task-finish git fetch + rebase su main» con modifiche non committate: la skill non dice se committare prima;
  ho usato `--autostash` per lasciare il commit a `worktree-finish.sh`.
