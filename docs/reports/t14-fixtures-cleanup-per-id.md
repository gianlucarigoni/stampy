# Report: t14 — T14 — I test account-* lasciano utenti anonimizzati nel DB

- **Issue:** #146
- **Branch:** fix/t14-fixtures-cleanup-per-id
- **Data:** 2026-12-04

## Obiettivo

`fx.cleanup()` cercava gli utenti solo per email, che dopo l'anonimizzazione è `NULL`: `account-anonymize.test.ts` e
`account-delete.test.ts` lasciavano utenti anonimizzati (con sessioni e `auth_events`) nel DB del worktree a ogni esecuzione.
Solo test e helper dei test; nessun codice di produzione, nessuna migrazione, `anonymizeUser` invariato.

## Decisioni e motivazioni

- **Misura prima della correzione** (DB `stampy_wt_t14` appena creato, due giri di `account-anonymize` + `account-delete`):
  utenti 0 → 9 → 18, tutti con email NULL; dopo due giri restavano anche 16 `sessions` e 16 `auth_events`.
  Card, richieste, timbri, locali e promozioni invece si pulivano già (passano da `venueIds`).
- **Correzione in `test/helpers/fixtures.ts`:** `makeFixtures` tiene un array `userIds` riempito da `newUser`; `cleanup()`
  cancella l'unione di `userIds` e degli utenti trovati per email. La ricerca per email resta perché copre gli utenti creati
  dalle API (login OTP/Google) con `fx.email(...)`, che non passano da `newUser`. Ordine dei DELETE invariato (FK RESTRICT).
- **`member-admin.test.ts`:** tolto il blocco di pulizia manuale per id dall'`afterAll` (ora lo fa `fx.cleanup()`), come
  approvato. L'array `userIds` del file **resta**: serve anche a generare il `public_code` delle card in `addCardWithHistory`,
  toglierlo avrebbe cambiato il setup dei test. Nessun `it`/`expect` toccato.
- Alternativa scartata: pulire per prefisso con `LIKE` sull'email — inutile, l'email anonimizzata è NULL.

## Assunzioni e cose da validare

- Gli utenti anonimizzati creati **dalle API** (non da `newUser`) non sarebbero ancora trovati. Oggi nessun test fa così
  (`account-delete` crea l'utente con `newUser` e lo anonimizza via API): verificato col conteggio a 0 dopo la suite completa.

## File toccati e test

- File: `stampy-backend/test/helpers/fixtures.ts`, `stampy-backend/test/api/member-admin.test.ts` (solo `afterAll`),
  `stampy-backend/test/api/fixtures-cleanup.test.ts` (nuovo).
- Test: +3 in `fixtures-cleanup.test.ts` (`describe("makeFixtures().cleanup")`):
  1. elimina l'utente anonimizzato creato con `newUser`, con le sue sessioni e i suoi `auth_events` — rosso prima della correzione (`expected 1 to be +0`);
  2. elimina ancora l'utente non anonimizzato, trovato per email, e gli `auth_events` con il solo `subject_hash` — regressione,
     verde già prima: **verifica per mutazione** (tolta per un momento la pulizia per email/hash in `fixtures.ts` → rosso; ripristinata → verde);
  3. non tocca gli utenti di un altro `makeFixtures` — rosso prima della correzione, perché contiene anche l'asserzione che l'utente
     anonimizzato della fixture pulita sparisca (aggiunta rispetto alla proposta, stesso intento).
- Nota sul test 2: alla prima esecuzione falliva per un mio errore di scrittura del setup (tipo di evento `otp_requested`,
  inesistente nell'enum `auth_event_type`); corretto in `otp_sent`, intento invariato.
- Totale della suite: prima 570 → dopo 573 (✘ 0), typecheck pulito.
- Conteggio utenti dopo la correzione: 0 → 0 → 0 su due giri di `account-*` + `member-admin`; 0 → 0 dopo la suite completa.

## Modifiche proposte ai documenti

### CODEBASE.md
§7 (test), descrizione di `test/helpers/fixtures.ts`: «`cleanup()` cancella gli utenti creati con `newUser` per id
(anche anonimizzati, email NULL) e quelli creati dalle API per email.» Aggiungere `fixtures-cleanup.test.ts` all'elenco dei test `api/`.

### BACKLOG.md
Spostare T14 nel §8 con data 2026-12-04.

## Lacune emerse e task suggerite

- **1 `auth_event` orfano per esecuzione di `account-anonymize.test.ts`:** il test «azzera subject_hash» inserisce un
  `otp_sent` con `user_id` NULL e l'hash dell'email; `anonymizeUser` azzera l'hash (comportamento voluto), quindi la riga non è
  più rintracciabile né per utente né per email. Non è un utente e non blocca FK. Proposta: nel test, salvare l'id della riga
  inserita e cancellarla nell'`afterAll` (o un `fx.trackAuthEvent(id)`). Fuori scopo: tocca il setup di un test approvato.

## Problemi di ambiente

- `git rev-parse origin/main` fallisce: nel clone non c'è il ref di tracking `origin/main`. Verificato con
  `git ls-remote origin refs/heads/main`: `main` remoto = `main` locale = base del branch (`23fd888`), rebase non necessario.
- La verifica per mutazione ha lasciato 3 utenti anonimizzati nel DB del worktree (attesi); rimossi a mano su `stampy_wt_t14`
  prima del conteggio finale.

## Cosa ho capito e cosa no

Istruzioni chiare. Unica scelta fatta da me: tenere `userIds` in `member-admin.test.ts` perché serve al `public_code`.
