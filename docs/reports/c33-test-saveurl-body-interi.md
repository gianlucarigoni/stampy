# Report: c33 — C33 — Altri test che confrontano risposte intere con un link di salvataggio

- **Issue:** #132 (creata in questa task: su GitHub non esisteva un'issue per C33; aggiunta a mano al Project "Stampy")
- **Branch:** fix/c33-test-saveurl-body-interi
- **Data:** 2026-12-03

## Obiettivo

Cercare in modo sistematico in `stampy-backend/test/` i test che confrontano body o oggetti interi contenenti un link
di salvataggio o altri valori firmati o dipendenti dall'orologio (la causa di C31: `iat` in secondi nel JWT del
`saveUrl`, firmato a ogni chiamata), dimostrare per ciascuno se può fallire e correggere solo quelli che possono fallire,
previa approvazione del proprietario.

## Decisioni e motivazioni

**Esito: nessun test da correggere.** L'unico confronto di body interi con un link di salvataggio era quello di
`cards-mine.test.ts` («restituisce solo le card dell'utente autenticato»), già corretto da C31. Il proprietario ha
approvato di chiudere C33 con il solo report, senza modifiche ai test né a `src/`.

**Valori instabili cercati in `src/`:**

- link di salvataggio: unico valore firmato con `Date.now` (`GoogleWalletService.createSaveUrl`, `jwt.sign` senza
  `noTimestamp`); compare solo in `GET /api/cards/mine` e in `POST /api/venues/:venueId/visit` (201 e 200
  `card_not_added`);
- `retryAfterSeconds` / header `Retry-After`: dipendono da `now()` del DB, ma i test li verificano con intervalli
  (`toBeGreaterThan`, `toBeLessThanOrEqual`) o contro l'header della stessa risposta (`otp-request.test.ts:120`), mai
  confrontando due risposte;
- body di errore: sempre `{ error, message }` (più `reason` / `attemptsRemaining` / `retryAfterSeconds` dove previsti),
  nessun timestamp né id di richiesta.

**Censimento dei confronti di oggetti interi** (`toEqual` / `toStrictEqual` / `toMatchObject` tra due risposte o righe):

| Dove | Cosa confronta | Può fallire? | Perché |
|---|---|---|---|
| `api/cards-mine.test.ts:306` | due `GET /cards/mine` | no (più) | corretto da C31: claim del JWT senza `iat` |
| `api/visit-polling.test.ts:84`, `:180` | `saveUrl` | no | solo `expect.any(String)`, nessun confronto tra due risposte |
| `api/promotion-rollover.test.ts:446` | claim del `saveUrl` | no | legge `loyaltyPoints` e `textModulesData` dal payload, non `iat` |
| `api/customer-names.test.ts:220`, `api/visit-polling.test.ts:136`, `api/resolve-reason.test.ts:137`, `api/history-reward-filter.test.ts:169`, `api/history-venue-filter.test.ts:96-97`, `api/history-handled-by-me.test.ts:246,250`, `api/public-venue.test.ts:65`, `api/account-delete.test.ts:78` | body di errore 404 / 403 | no | body costanti |
| `api/public-venue.test.ts:46` | `{ name }` anonimo vs con sessione | no | nessun valore legato all'orologio |
| `api/session.test.ts:70`, `api/account-anonymize.test.ts:104,169`, `api/display-name.test.ts:182` | righe lette due volte dal DB | no | valori salvati nel DB e non riscritti tra le due letture (tocco della sessione solo oltre 5 minuti; seconda anonimizzazione senza `UPDATE`) |
| `api/history-pagination.test.ts:180,187,263`, `api/history-handled-by-me.test.ts:212` | liste di id | no | solo id |
| `test/unit/` | — | — | nessun test usa `saveUrl` o il JWT |

Fuori da `stampy-backend/test/`: `stampy-frontend/e2e/profile-cards.mjs` cita `saveUrl` solo in un commento.

**Dimostrazione.** Setup temporaneo di Vitest (non committato, poi rimosso) che fa avanzare `Date.now` di 1 s a ogni
lettura: due chiamate qualsiasi cadono sempre in secondi diversi, quindi con `iat` diverso.

- controllo positivo: la versione di `cards-mine.test.ts` prima di C31 (`git show b9226f2^:…`) con questo orologio →
  **1 ✘ / 31 ✔**, diff solo sui due `saveUrl` (`iat` 1796285669 → 1796285674 e 1796285670 → 1796285675);
- suite attuale completa con lo stesso orologio → **37 file, 543 ✔, 0 ✘**.

Scartato: un fake timer per ogni test candidato (più lavoro, stessa copertura dell'orologio globale sull'intera suite).

## Assunzioni e cose da validare

- L'orologio del DB (`now()`) non è stato falsato: non serve, perché nessun valore calcolato da `now()` viene confrontato
  tra due risposte, ma la prova copre solo `Date.now` dell'app.
- L'orologio di prova accelera tutto ciò che legge `Date.now` (anche i limiter in memoria): la suite è passata lo
  stesso, quindi nessun test dipende da `Date.now` in modo nascosto.

## File toccati e test

- File: solo questo report. Nessuna modifica a `stampy-backend/` (né test né `src/`).
- Test: nessuno aggiunto o tolto; totale della suite prima 543 → dopo 543.

## Modifiche proposte ai documenti

### CODEBASE.md

Nessuna.

### BACKLOG.md

- §3: togliere la voce C33.
- §8, nuova riga:
  `| 2026-12-03 | **C33 (#132) chiusa: nessun altro test confronta risposte intere con un link di salvataggio.** Censiti in \`stampy-backend/test/\` tutti i confronti di body o oggetti interi: l'unico con un \`saveUrl\` era quello di \`cards-mine.test.ts\`, già corretto da C31; gli altri confrontano body di errore costanti, liste di id o righe del DB non riscritte. Prova: con \`Date.now\` che avanza di 1 s a ogni lettura la versione di \`cards-mine\` prima di C31 fallisce, la suite attuale passa (543 ✔). Nessun cambio a test o \`src/\`. L'ordine di \`getUserCards\` a parità di \`created_at\` resta senza azione. Suite 543 → 543. |`

## Lacune emerse e task suggerite

- Nessuna nuova. Resta valida l'osservazione di C31 sull'ordine di `CardsService.getUserCards` a parità di `created_at`
  (oggi irraggiungibile, nessuna azione).
- Possibile strumento per il futuro, non proposto come voce: l'orologio che salta di 1 s (un file di setup di Vitest)
  scopre in un solo giro ogni nuovo confronto fragile di questo tipo.

## Problemi di ambiente

- `worktree-start.sh` senza avvisi.
- L'issue appena creata con `gh issue create` non compariva nel Project (`projectItems` vuoto dopo qualche secondo):
  aggiunta con `gh project item-add 1 --owner gianlucarigoni --url …`.
- Una configurazione di Vitest messa nello scratchpad non trova il pacchetto `vitest` (`ERR_MODULE_NOT_FOUND`):
  la configurazione temporanea è stata messa in `stampy-backend/` del worktree (non tracciata) e rimossa subito dopo.

## Cosa ho capito e cosa no

- Chiaro: la task chiedeva il censimento, la prova e uno stop prima di ogni modifica; l'esito «nessuna correzione»
  è stato approvato dal proprietario.
- La skill `task-start` spiega come creare l'issue e dice di ricontrollare `projectItems`: è servito, perché l'aggiunta
  automatica al Project non è avvenuta.
