# Report: b50 — B50 — Storico dello staff: filtro handledByMe e memberCount in /venues/mine

- **Issue:** #111
- **Branch:** feat/b50-history-handled-by-me
- **Data:** 2026-12-02

## Obiettivo

Dare allo staff (owner e staff) il filtro `handledByMe=true` sullo storico del locale (`GET /venues/:venueId/requests/history`):
solo le richieste chiuse dall'utente autenticato (`stamp_requests.resolved_by`). Aggiungere `memberCount` (membri attuali
del locale) a ogni voce di `GET /venues/mine`, che serve a F25 per mostrare il flag solo se il locale ha più membri.
Backend, TDD, nessuna migrazione.

## Decisioni e motivazioni

- **DTO separati.** Nuovo `staffHistoryQueryDTO extends historyQueryDTO` con `handledByMe?: "true"` (`@IsOptional @IsIn(["true"])`,
  stesso meccanismo di `reward`). Lo usa solo la route dello staff (`venues.router.ts`, `staff.controller.ts`).
  `mineQueryDTO` continua a estendere `historyQueryDTO`, quindi per il cliente `handledByMe` è un campo sconosciuto →
  `400` dal `forbidNonWhitelisted` (lo stesso caso di `venueId` sulla route dello staff).
  Scartata: mettere il campo nel DTO base e ignorarlo per il cliente nel service, perché il cliente lo erediterebbe in silenzio
  invece di ricevere `400` (verificato per mutazione: con il campo nel DTO base il test del cliente diventa rosso).
- **L'operatore non arriva dal client.** Il controller dello staff toglie `handledByMe` dai filtri e, se vale `"true"`, passa
  `handledBy = requireAuth(req).user.id` in `HistoryFilters`. In `getHistory` la condizione è
  `eq(stampRequests.resolvedBy, f.handledBy)`, solo per lo scope del locale, aggiunta alle `conds`: le stesse `conds` servono
  alla pagina, a `total`/posizioni e ai cursori, quindi totali e cursori sono coerenti senza codice in più.
  Le scadute (la scadenza lazy non scrive `resolved_by`) e le in attesa restano fuori da sole.
- **`memberCount`** in `MembershipService.listVenuesOfUser`: sottoquery
  `(select count(*)::int from venue_members m where m.venue_id = venues.id)`. "Membri attuali" = righe di `venue_members`
  (non esiste `revoked_at`: la revoca cancella la riga). Usa l'indice esistente `venue_members_venue_idx`: nessun indice nuovo.
- **`handledByMe=false` → `400`** (l'issue diceva «valore non booleano → 400»): come per `reward` (B49) esiste solo `true`;
  «non filtrare» si esprime omettendo il parametro. Concordato nella proposta dei test approvata; correzione proposta al testo
  della voce: «qualsiasi valore diverso da `true` → `400`».
- **403, non 404, sulla route dello staff** (l'issue diceva «non membro o ex membro → 403», confermato): un non membro, un ex
  membro e un locale inesistente ricevono lo stesso `403` (`requireRole` viene prima di `validate`). Il test lo confronta col
  corpo del 403 di un `venueId` casuale.
- Ordine dei middleware invariato (`isAuthenticated → requireRole → validate(params) → validate(query) → controller`).
  La route dello storico non aveva un rate limit nemmeno prima di questa task: non l'ho aggiunto (fuori scopo).

## Assunzioni e cose da validare

- Un membro con l'utente anonimizzato conterebbe in `memberCount`. Non dovrebbe esistere (l'eliminazione dell'account è bloccata
  ai membri), quindi non l'ho filtrato.
- La richiesta a mano «con due staff dello stesso locale» della sezione Verifica dell'issue è coperta dal test api, che usa
  HTTP vero sull'app in-process e sul DB `stampy_wt_b50` (S1, S2 e owner dello stesso locale). Non l'ho ripetuta con
  `npm run dev` e curl.
- Le prestazioni del filtro su `resolved_by` senza indice non sono misurate (un indice è una voce a parte, decisione del proprietario).

Esempio di risposta (valori inventati, nessun dato personale):

```
GET /api/venues/mine
200 {"venues":[{"venueId":"8c1e…","name":"Bar Centrale","slug":"bar-centrale","role":"staff","memberCount":3}]}

GET /api/venues/8c1e…/requests/history?handledByMe=true&limit=2
200 {"requests":[{"requestId":"…","publicCode":"K7Q2M9XA","displayName":"Marta","status":"rejected","createdAt":"…",
      "resolvedAt":"…","stamps":null,"stampsAdded":null,"rewardsRedeemed":null,"reward":null}, {…"status":"approved"…}],
     "total":4,"pageStart":1,"pageEnd":2,"prevCursor":null,"nextCursor":"n.…"}

GET /api/requests/mine?handledByMe=true   → 400
GET /api/venues/<locale altrui o inesistente>/requests/history?handledByMe=true → 403
```

## File toccati e test

- File:
  - `stampy-backend/src/api/venues/staff/staff.dto.ts` (`staffHistoryQueryDTO`)
  - `stampy-backend/src/api/venues/venues.router.ts` (la route dello storico valida con `staffHistoryQueryDTO`)
  - `stampy-backend/src/api/venues/staff/staff.controller.ts` (`handledByMe` → `handledBy` dall'utente di sessione)
  - `stampy-backend/src/api/requests/requests.service.ts` (`HistoryFilters.handledBy`, condizione in `getHistory`)
  - `stampy-backend/src/api/venues/membership/membership.service.ts` (`memberCount`)
  - `stampy-backend/test/api/history-handled-by-me.test.ts` (nuovo)
- Test: 15 aggiunti in `api/history-handled-by-me.test.ts`; totale della suite prima 528 → dopo 543 (`/verify`: ✔ 543, ✘ 0).
- Rosso: 9 test rossi per il motivo giusto (`400` perché `handledByMe` era un campo sconosciuto; `memberCount` assente).
  6 già verdi per comportamento esistente (regressione senza filtro, `400` per valori diversi da `true`, `403`, `401`,
  `400` del cliente, locali archiviati); per i due che proteggono il nuovo codice ho fatto la verifica per mutazione:
  `handledByMe` spostato nel DTO base → rosso «risponde 400 al parametro handledByMe»; tolto `isNull(archivedAt)` da
  `listVenuesOfUser` → rosso «non include i locali archiviati»; ripristinato, 15/15 verdi.
- **Correzione di setup dichiarata:** nella prima esecuzione il test «senza cookie risponde 401» mandava il cookie di S1,
  perché l'helper `hist` riceveva `undefined` e scattava il parametro di default. Ho cambiato l'helper in `cookie: string | null`
  (`null` = nessun cookie). Stesso intento del test approvato; nessuna asserzione toccata.

## Modifiche proposte ai documenti

### CODEBASE.md

§3, riga `GET /api/venues/mine` → sostituire la risposta con:
`200 {venues:[{venueId,name,slug,role,memberCount}]}` (`memberCount`, B50, 2026-12-02: numero di membri attuali del locale,
owner e staff, righe di `venue_members`; mai nomi, email o id; locali archiviati esclusi come prima)

§3, riga `GET /api/venues/:venueId/requests/history` → dopo la frase su `reward` aggiungere:
`handledByMe` (B50, 2026-12-02: solo il valore `true`, qualsiasi altro → `400`; DTO `staffHistoryQueryDTO`, che estende
`historyQueryDTO`, quindi `GET /requests/mine` lo rifiuta con `400`; il controller lo trasforma in `handledBy` = utente di sessione
e `getHistory` aggiunge `resolved_by = <utente>` nelle `conds`: approvate e rifiutate chiuse da lui, mai scadute né in attesa;
totali e cursori lo ereditano; vale per owner e staff)

§7, tabella dei test: nuova riga
`| api/history-handled-by-me.test.ts | 15 | filtro handledByMe=true (B50) sullo storico dello staff: solo approvate e rifiutate dell'utente autenticato (owner compreso), niente scadute né in attesa, AND con status/minStamps/from/to, total e cursori avanti e indietro, 400 per false/1/TRUE/abc/vuoto/ripetuto, 403 identico per non membro, ex membro e locale inesistente, isolamento tra locali, 401; 400 su GET /requests/mine; memberCount in GET /venues/mine (membri attuali, rimozione, altri locali, 1 membro, nessun dato personale, locali archiviati) |`
e totale della suite 528 → 543.

### BACKLOG.md

- B50 → §8 (fatte), 2026-12-02: «Storico dello staff: filtro `handledByMe` e `memberCount` in `/venues/mine` (backend, 15 test)».
- F25 (#113) non è più bloccata da B50.

## Lacune emerse e task suggerite

- Nessuna route di storico ha un rate limit (né staff né cliente), mentre l'ordine dei middleware di `AGENTS.md` lo prevede
  sulle route protette: da valutare come voce a parte.
- Indice su `stamp_requests (venue_id, resolved_by)`: solo se il filtro diventa lento su locali grandi (già fuori scopo nell'issue).

## Problemi di ambiente

- `worktree-start.sh` ha superato i 120 s del comando in primo piano ed è proseguito in background; è terminato con exit 0,
  senza avvisi (slot 6, api 3006, web 5179, db `stampy_wt_b50`).

## Cosa ho capito e cosa no

- Le istruzioni erano chiare, compresa la nota su `mineQueryDTO` che estende `historyQueryDTO` e su 403 e 404.
- Dall'issue non era chiaro se `handledByMe=false` fosse un valore valido; ho seguito `reward` (solo `true`), come scritto
  nella proposta dei test approvata.
