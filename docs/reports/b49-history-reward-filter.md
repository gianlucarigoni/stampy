# Report: b49 — B49 — Storico: filtro reward=true (richieste con premio)

- **Issue:** #105
- **Branch:** feat/b49-history-reward-filter
- **Data:** 2026-12-02

## Obiettivo

Aggiungere ai due storici (cliente `GET /api/requests/mine`, staff `GET /api/venues/:venueId/requests/history`) il
parametro di query `reward=true`: restituisce solo le richieste con almeno un evento `redeem`. Backend, TDD, nessuna
migrazione, nessun campo nuovo nella risposta.

## Decisioni e motivazioni

- **Validazione:** `reward?: "true"` con `@IsOptional() @IsIn(["true"])` in `historyQueryDTO` (ereditato da
  `mineQueryDTO`), come `visitQueryDTO.requestStamp`. Il 400 è quello esistente (`ValidationError`,
  `details[].property = "reward"`). `reward=false`, `abc`, vuoto e ripetuto (array) danno 400. Alternativa scartata:
  `@IsBoolean` con trasformazione, perché ammetterebbe `false`.
- **Filtro:** un `exists` su `stamp_events` (`request_id`, `venue_id`, `type='redeem'`) nelle `conds` di `getHistory`.
  Righe, `total`, `pageStart/pageEnd` e cursori lo ereditano. `exists` e non join: una richiesta con più `redeem` compare una volta.
- **Contraddizione con l'issue (test «locale altrui»):** l'issue indica `404` per lo staff su un locale altrui. In realtà
  la route staff passa da `requireRole` prima di `validate`: un non membro, o un locale inesistente, riceve `403`
  identico (già coperto da `history.test.ts:79-82`). Il `404` vale solo per il `venueId` del cliente. Ho seguito il
  codice. Test corretto dopo conferma del proprietario. Correzione proposta al testo dell'issue: «403 identico».
- **Test approvato corretto (setup):** l'helper `hist` aveva `cookie = staffA.token` come default, quindi passare
  `undefined` per «senza sessione» autenticava comunque. Ora accetta `null`. Stesso intento.
- **Test aggiunti oltre l'elenco approvato:** `reward=true con status=approved` e `senza reward lo storico è invariato`.

## Assunzioni e cose da validare

- Nessun indice: la subquery usa `request_id`/`venue_id` di `stamp_events`. Non misurato su volumi reali.
- Il test dei più premi usa un locale con soglia 2 e una conferma da 7 prodotti (2 eventi `redeem`): verificato verde.

## File toccati e test

- File: `stampy-backend/src/api/venues/staff/staff.dto.ts`, `stampy-backend/src/api/requests/requests.service.ts`
  (+11 righe in totale), `stampy-backend/test/api/history-reward-filter.test.ts` (nuovo).
- Test: 18 aggiunti (11 rossi per il 400 sul parametro sconosciuto, 7 già verdi: i 4 casi 400, 403, 401 e regressione);
  totale della suite prima 503 → dopo 521 (base `verify.sh` 488). Typecheck pulito, 0 fallimenti.
- Esempio di risposta `GET /api/venues/:venueId/requests/history?reward=true&limit=2` (identificativi abbreviati,
  nessun dato personale):

```json
{
  "requests": [
    { "requestId": "…", "publicCode": "ABCD1234", "displayName": "Test Utente", "status": "approved",
      "createdAt": "…", "resolvedAt": "…", "stamps": 11, "stampsAdded": 10, "rewardsRedeemed": 1, "reward": "Pizza margherita" }
  ],
  "total": 4, "pageStart": 1, "pageEnd": 2, "prevCursor": null, "nextCursor": "…"
}
```

## Modifiche proposte ai documenti

### CODEBASE.md
Storico (cliente e staff): filtro opzionale `reward=true` (solo il valore `true`, altro → 400) = richieste con almeno un
evento `redeem`; `exists` nelle `conds` di `RequestsService.getHistory`; test `test/api/history-reward-filter.test.ts` (18).

### BACKLOG.md
B49 → §8 (2026-12-02). Sblocca F22.

## Lacune emerse e task suggerite

- Nel testo dell'issue B49 correggere «404» in «403» per lo staff su un locale altrui.

## Problemi di ambiente

- `worktree-start.sh`: `project-status.sh: line 20: /usr/bin/python3: Argument list too long`, quindi «issue #105 non
  spostata». Non risolto da me: l'issue non risulta `In Progress`.

## Cosa ho capito e cosa no

- Chiaro: contratto e meccanismo del 400. Sbagliato nell'issue: il 404 staff (vedi sopra).
- Non verificato: prestazioni con molti eventi, frontend (F22), e2e.
