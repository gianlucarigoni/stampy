# Report: b51 — Elenco di chi ha gestito richieste e filtro `operatorId` (solo owner)

- **Issue:** #112
- **Branch:** feat/b51-elenco-membri-filtro-operatore
- **Data:** 2026-12-11

## Obiettivo

L'owner deve poter filtrare lo storico del locale per chi ha gestito le richieste: un elenco di quelle persone
(nome ed email) e il filtro `operatorId` sullo storico. Solo backend, nessuna migrazione. Il frontend è F26 (#114).

## Decisioni e motivazioni

- **Seguita la issue #112 (aggiornata il 2026-12-11), non il titolo della task né `BACKLOG.md`.** Questi parlano di
  «elenco membri», `GET /venues/:venueId/members`, `operatorIds` multiplo (max 20). La issue chiede
  `GET /venues/:venueId/operators` (solo chi ha gestito) e `operatorId` singolo.
- **Il proprietario ha approvato i test, e con essi l'email visibile al solo owner e la differenza di poteri tra
  owner e staff** (2026-12-11). `CONTEXT.md` va aggiornato: vedi sotto.
- Risposta `{operators:[{userId, displayName, email, isMember}]}`.
- `404 {"error":"OperatorNotFound","message":"Operatore non trovato"}`, identico per un uuid inesistente, un membro
  che non ha gestito nulla, chi ha gestito solo altrove e un cliente.
- Lo staff che invia `operatorId` riceve `403` anche con un valore malformato: middleware `requireOwnerForQuery`,
  dopo `requireRole` e prima di `validate(query)`. Il ruolo si rilegge da `venue_members` (una query in più, solo
  quando il parametro c'è). Scartato il controllo nel controller: verrebbe dopo la validazione.
- La regola «ha gestito» (`resolved_by` + stato `approved`/`rejected`, nel locale) sta in un solo punto
  (`operators.service.ts`), usato sia dall'elenco sia dal `404` del filtro.

## Assunzioni e cose da validare

- Un utente con `email: null` nell'elenco è anonimizzato (tutti i metodi di accesso di oggi danno un'email).
- L'elenco non è paginato: le persone che hanno gestito richieste in un locale sono poche.
- Nessun indice su `resolved_by` (escluso dalla issue): le due query scorrono le richieste del locale. Da
  ricontrollare se lo storico cresce molto.
- I locali archiviati si comportano come per lo storico (`requireRole` non li esclude).

## File toccati e test

- Nuovi: `api/venues/operators/operators.{controller,service}.ts`, `errors/operator-not-found.error.ts`,
  `test/api/venue-operators.test.ts`.
- Modificati: `api/venues/venues.router.ts`, `api/venues/staff/staff.dto.ts`, `api/requests/requests.service.ts`,
  `utils/middlewares/membership.middleware.ts`, `errors/index.ts`.
- Test: 22 aggiunti, nessun test esistente modificato; totale della suite **580 → 602** (`verify.sh`, 0 ✘).
- Rosso: 19 falliti e 3 verdi (i `400` su un parametro allora sconosciuto). Verificati per mutazione: senza
  `@IsUUID`, senza l'esclusione con `handledByMe`, con `operatorId` ammesso al cliente e con l'email nelle righe
  fallisce ogni volta il test corrispondente.

## Esempio di risposta (dati finti, per F26)

`GET /api/venues/11111111-1111-4111-8111-111111111111/operators`

```json
{
  "operators": [
    { "userId": "22222222-2222-4222-8222-222222222222", "displayName": "Anna Verdi", "email": "anna@example.com", "isMember": true },
    { "userId": "33333333-3333-4333-8333-333333333333", "displayName": "Bruno Neri", "email": "bruno@example.com", "isMember": false },
    { "userId": "44444444-4444-4444-8444-444444444444", "displayName": null, "email": "nuovo@example.com", "isMember": true },
    { "userId": "55555555-5555-4555-8555-555555555555", "displayName": null, "email": null, "isMember": false }
  ]
}
```

In ordine: membro, ex membro, membro senza nome, utente anonimizzato. Poi:
`GET /api/venues/{venueId}/requests/history?operatorId=22222222-2222-4222-8222-222222222222` (righe di sempre).

Per F26: `userId` non compare nelle righe dello storico, solo nell'elenco; `displayName: null` con `email` è una
persona senza nome (mostrare l'email), entrambi `null` è un utente rimosso; `operatorId` e `handledByMe` insieme
danno `400`; l'elenco è vuoto se nessuno ha gestito; il filtro va tolto al cambio di locale (darebbe `404`).

## Modifiche proposte ai documenti

### CONTEXT.md (solo il proprietario)

§5.5, dopo «Per ora owner e staff hanno gli stessi poteri.»:

> **Eccezione (B51, 2026-12-11):** solo l'`owner` vede nome **ed email** di chi ha gestito richieste del suo locale
> (membri ed ex membri) e filtra lo storico per quella persona. È l'unico caso in cui un utente vede l'email di un
> altro; l'owner non vede nulla degli altri locali di quelle persone.

### CODEBASE.md

§3, nuova riga:

> | `GET /api/venues/:venueId/operators` | sì + **solo owner** (staff → `403`) | `200 {operators:[{userId,displayName,email,isMember}]}`: chi ha approvato o rifiutato almeno una richiesta del locale, ex membri compresi; ordine `displayName`, `email`, `userId` (nulli in fondo); utente anonimizzato con `displayName` ed `email` a `null` (B51). Unica risposta con l'email di altri utenti |

§3, riga di `…/requests/history`, in coda:

> `operatorId` (uuid, B51, **solo owner**: lo staff riceve `403` qualunque sia il valore): richieste con `resolved_by` = quell'utente, in AND con gli altri filtri; insieme a `handledByMe` → `400`; chi non ha gestito richieste del locale → `404 {error:"OperatorNotFound", message:"Operatore non trovato"}`.

§2: `venues/operators/` (`operators.controller.ts`, `operators.service.ts`). §4: `requireOwnerForQuery` in
`membership.middleware.ts`. §7: `test/api/venue-operators.test.ts`, 602.

### BACKLOG.md

- Spostare B51 (#112) nel §8, 2026-12-11: «`GET /venues/:venueId/operators` e `operatorId` sullo storico, solo
  owner; nessuna migrazione; suite 580 → 602».
- Riga F26 (#114): non più bloccata; riscriverla su `operatorId` **singolo** (come «Esito»), elenco da
  `GET /venues/:venueId/operators`.

## Lacune emerse e task suggerite

Nessuna oltre a quanto sopra.

## Problemi di ambiente

- La catena delle verifiche per mutazione ha superato i 120 s ed è finita in background; è terminata con exit 0.
  Il primo tentativo sulla mutazione `@IsUUID` non aveva modificato il file (comando mio errato): rifatta a parte.
- `worktree-start.sh` senza avvisi.

## Cosa ho capito e cosa no

- Titolo della task e `BACKLOG.md` descrivono la versione precedente della issue (vedi «Decisioni»).
