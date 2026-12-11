# Report: t16 — Un auth_event orfano a ogni giro di account-anonymize.test.ts

- **Issue:** #154 (creata in questa task: T16 non ne aveva una)
- **Branch:** chore/t16-auth-event-orfano
- **Data:** 2026-12-11

## Obiettivo

Fare in modo che `account-anonymize.test.ts` non lasci righe in `auth_events` (BACKLOG §4, T16; origine: report T14).

## Decisioni e motivazioni

- Il test `subject_hash` salva con `RETURNING` l'id dell'`otp_sent` senza `user_id` e `afterAll` lo cancella:
  l'anonimizzazione ne azzera l'hash (comportamento voluto), quindi `fx.cleanup()` non può ritrovarlo.
  Modifica al setup di un test approvato, **approvata dal proprietario** prima di applicarla.
- Scartato: toccare `test/helpers/fixtures.ts` (la riga orfana nasce da un solo file).
- Asserzioni e codice di produzione invariati.

## Assunzioni e cose da validare

Nessuna.

## File toccati e test

- File: `stampy-backend/test/api/account-anonymize.test.ts`.
- Prima della correzione, `auth_events` su `stampy_wt_t16`: 0 → 1 → 2 in due giri del file (1 orfano a giro).
- Dopo: 2 → 2 → 2 in due giri del file; 2 → 2 anche sull'intera suite (le 2 righe sono quelle della misura iniziale).
- Test: nessuno aggiunto o tolto. `/verify` dopo il rebase su `main`: 580 ✔, 0 ✘, typecheck pulito
  (base 573; i 7 in più arrivano da `main`, non da T16).

## Modifiche proposte ai documenti

### CODEBASE.md
Nessuna.

### BACKLOG.md
Spostare T16 dal §4 al §8 con data 2026-12-11.

## Lacune emerse e task suggerite

Le righe orfane già accumulate nei DB dai giri precedenti non si cancellano da sole (non toccato `stampy_dev`).

## Problemi di ambiente

Nessuno.

## Cosa ho capito e cosa no

Task chiara, nessun punto ambiguo.
