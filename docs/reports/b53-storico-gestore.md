# Report: b53 — Storico del locale: nome di chi ha gestito la richiesta

- **Issue:** #149
- **Branch:** feat/b53-storico-gestore
- **Data:** 2026-12-11

## Obiettivo

Lo storico del locale (`GET /venues/:venueId/requests/history`) restituisce il nome di chi ha approvato o rifiutato
ogni richiesta; lo storico del cliente (`GET /requests/mine`) resta invariato. Solo backend (il frontend è F50, #150).

## Decisioni e motivazioni

- **Campo `resolverDisplayName`** (approvato dal proprietario): segue `resolved_by` e `resolvedAt`.
- **`left join` su `users` (alias `resolver`)** nella query che legge la pagina: nessuna query per riga; le richieste
  in attesa e scadute (senza `resolved_by`) restano. La `count` di totale e posizione, i filtri e i cursori non cambiano.
- **Nessun filtro sulla membership:** un ex membro resta chi ha gestito.
- **Nessun filtro su `anonymized_at`:** stessa regola del nome del cliente, l'anonimizzazione azzera `display_name`.
- **Il mapper aggiunge il campo solo se richiesto** (`withResolverName`, passato dal solo controller dello staff):
  per il cliente la proprietà è assente, non `null`.

## Esempio di risposta (per F50)

`GET /venues/:venueId/requests/history`, nomi e valori finti:

```json
{
  "requests": [
    { "requestId": "00000000-0000-4000-8000-000000000003", "publicCode": "ABC123", "displayName": "Luisa Verdi",
      "resolverDisplayName": null, "status": "pending", "createdAt": "2026-12-11T12:05:00.000Z", "resolvedAt": null,
      "stamps": null, "stampsAdded": null, "rewardsRedeemed": null, "reward": null },
    { "requestId": "00000000-0000-4000-8000-000000000002", "publicCode": "DEF456", "displayName": "Marco Bruni",
      "resolverDisplayName": "Anna Neri", "status": "approved", "createdAt": "2026-12-11T12:00:00.000Z",
      "resolvedAt": "2026-12-11T12:00:40.000Z", "stamps": 2, "stampsAdded": 2, "rewardsRedeemed": 0, "reward": null },
    { "requestId": "00000000-0000-4000-8000-000000000001", "publicCode": "GHI789", "displayName": null,
      "resolverDisplayName": null, "status": "expired", "createdAt": "2026-12-11T11:00:00.000Z",
      "resolvedAt": "2026-12-11T11:03:10.000Z", "stamps": null, "stampsAdded": null, "rewardsRedeemed": null, "reward": null }
  ],
  "total": 3, "pageStart": 1, "pageEnd": 3, "prevCursor": null, "nextCursor": null
}
```

`resolverDisplayName` è `null` per `pending` ed `expired`, e anche per `approved`/`rejected` se chi ha gestito non ha
un nome o è stato anonimizzato: la UI deve reggere il `null` in tutti gli stati.

## Assunzioni e cose da validare

- Nessuna.

## File toccati e test

- `stampy-backend/src/api/requests/requests.service.ts`, `requests/history.mapper.ts`,
  `venues/staff/staff.controller.ts`.
- Nuovo `stampy-backend/test/api/history-resolver.test.ts` (7 test).
- Aggiornati, con conferma del proprietario, gli elenchi esatti dei campi in `test/api/history.test.ts` e
  `test/api/staff-customer-name.test.ts` (aggiunto `resolverDisplayName`).
- Totale della suite: **573 → 580**, nessun fallimento; typecheck pulito.
- Rosso mostrato prima del codice: 6 test nuovi su 7 e i 2 aggiornati. Il settimo (storico del cliente senza il campo)
  passava già: protegge un comportamento che non doveva cambiare.

## Modifiche proposte ai documenti

### CODEBASE.md

- §3, riga di `history.mapper.ts`, aggiungere: «`resolverDisplayName` (B53) solo per lo staff (`withResolverName`)».
- §5, riga di `GET /api/venues/:venueId/requests/history`: nella risposta, dopo `displayName`, aggiungere
  `resolverDisplayName`; e il testo: «`resolverDisplayName` (B53, `string | null`): `users.display_name` di
  `resolved_by` (`left join`), anche se non è più membro; `null` se `pending`/`expired`, senza nome o anonimizzato;
  mai email né id. Assente in `GET /requests/mine`.» Nella riga di `GET /api/requests/mine`, «stessa riga dello storico
  staff, più `venueName`» → «più `venueName` e senza `resolverDisplayName`».
- §7, tabella dei test: `| api/history-resolver.test.ts | 7 | resolverDisplayName (B53): approvata e rifiutata, null per in attesa, scaduta e senza nome, ex membro, anonimizzato, nessuna email né id, assente nello storico del cliente |`

### BACKLOG.md

- B53 nel §8 (fatto il 2026-12-11). F50 (#150) non è più bloccata.

## Lacune emerse e task suggerite

Nessuna. B51 (#112) tocca la stessa `getHistory`: va fatta partire da `main` con B53 già dentro.

## Problemi di ambiente

Un comando di shell di servizio ha stampato `permission denied: /b53.py` (variabile `TMPDIR` vuota): nessun effetto
sul repository. Per il resto nessuno.

## Cosa ho capito e cosa no

Istruzioni chiare.
