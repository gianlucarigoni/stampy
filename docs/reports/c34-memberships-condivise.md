# Report: c34 — C34 — Doppia chiamata a GET /venues/mine sullo storico dello staff

- **Issue:** #133
- **Branch:** fix/c34-memberships-condivise
- **Data:** 2026-12-04

## Obiettivo

Aprendo lo storico dello staff partivano due `GET /venues/mine` (una di `AppLayout` per l'header, una di
`StaffHistoryView` per «Gestita da me»). Ora le membership stanno in un composable condiviso e la richiesta è una sola.
Solo frontend, fuori dal TDD.

## Decisioni e motivazioni

- **`composables/useMemberships.ts`** (stato a livello di modulo, come `useQueueCount`): `memberships` (`null` finché
  `/venues/mine` non risponde), `membershipsFailed`, `loadMemberships()`. Una richiesta in volo è condivisa: se header
  e storico la chiedono insieme parte una sola chiamata.
- **Il dato appartiene all'account che l'ha chiesto**: lo stato conserva lo `userId` e `memberships` restituisce il dato
  solo se coincide con `useAuth().user.id`. Logout, 401 a metà sessione, account eliminato, login con un altro account:
  `memberships` torna `null` e la schermata staff successiva lo richiede; una risposta arrivata tardi per il vecchio
  account viene scartata. Scartata l'alternativa di azzerare lo stato con un `watch` sull'utente o da `useAuth.logout()`:
  dipende dall'ordine dei flush (rischio di leggere il dato vecchio tra `setUser` e il reset) e lega `useAuth` alle
  membership; la chiave per utente non ha finestre.
- **Quando si ricarica**: solo al cambio di account (sopra), dopo un errore (il chiamante successivo riprova: schermata
  staff seguente o storico) e al ricaricamento della pagina. **Non** al cambio di locale (la lista non dipende dal locale)
  né al ritorno sulla pagina: è lo stesso comportamento che l'header aveva già (una volta per montaggio di `AppLayout`,
  che resta montato per tutta la navigazione autenticata).
- **Conseguenza da sapere**: prima `StaffHistoryView` rileggeva `memberCount` a ogni apertura dello storico; ora un
  membro aggiunto o tolto nel frattempo cambia «Gestita da me» solo dopo un reload (o un nuovo login). Il backend
  controlla comunque il ruolo a ogni richiesta; il rischio è solo mostrare/nascondere l'interruttore con un dato vecchio
  fino al reload.
- **F25 invariato**: `handledByMeAllowed` è un `computed` — `undefined` finché il dato non c'è o se la chiamata è fallita
  (un `handledByMe=true` in URL resta valido e l'interruttore non compare, come prima), altrimenti
  `role === 'staff' && memberCount > 1`. Se il dato è già in memoria il valore è noto subito; il `watch` `immediate` di
  `RequestHistory` toglie comunque `handledByMe` con `router.replace` quando risulta `false` (verificato con owner e
  membro unico).
- **`AppLayout`**: perso solo lo stato locale; su errore `memberships` è `[]` come prima (niente link staff, «Esci»
  funziona). Aspetto di header e menu non toccato. `RequestHistory.vue`, `StaffQueueView` e viste cliente non toccati.

## Assunzioni e cose da validare

- Le schermate staff richiedono sempre la sessione (guard del router): quando `AppLayout`/`StaffHistoryView` chiamano
  `loadMemberships()` `user` c'è già. Senza utente `loadMemberships()` non fa nulla.
- Da validare dal proprietario: va bene che `memberCount` non si aggiorni più a ogni apertura dello storico (vedi sopra)?
  Se no, l'alternativa minima è un rinfresco del composable da `StaffVenuesView` (che già rilegge `/venues/mine` per
  conto suo): non l'ho fatto per non allargare la task.
- Non verificati: telefono vero, Safari/iOS, tema scuro a vista (nessun cambiamento visivo atteso).

## File toccati e test

- File: `stampy-frontend/src/composables/useMemberships.ts` (nuovo), `stampy-frontend/src/components/AppLayout.vue`,
  `stampy-frontend/src/views/StaffHistoryView.vue`.
- Test: nessun test backend (solo frontend, fuori dal TDD); suite backend non toccata, totale invariato (570 → 570).
- `npm run type-check` pulito; `npm run build` exit 0.
- **Rete (Playwright, script di misura nello scratchpad, non nel repo)**, staff di due locali con 2 membri ciascuno,
  viewport 1280×800:

  | Percorso | Prima | Dopo |
  |---|---|---|
  | apertura di `/staff/:id/history` (reload) | 2 | **1** |
  | coda → «Storico locale» (SPA) | +1 | **0** |
  | cambio di locale V → V2 sullo storico (SPA) | +1 | **0** |
  | logout → login con un altro account (SPA, senza reload) → storico | 3 | 2 |

  Dopo il login la seconda chiamata è di `destinationAfterLogin` (`utils/redirect.ts`), fuori dallo scopo (vedi
  lacune). Dopo logout → login con un altro account (staff unico di un terzo locale) nessun dato del precedente: niente
  nomi dei suoi locali, niente «Cambia locale», niente «Gestita da me», `handledByMe=true` tolto dall'URL.
- **e2e** con `E2E_APP_URL=http://localhost:5177` (porta del worktree): giro di riscaldamento di `npm run e2e` verde
  (17/61/21/16/125/93 ✔), giro valido `npm run e2e` verde (stessi numeri), `history.mjs` da solo **204 ✔ / 0 ✘**
  (flag con 1 e 2 membri, owner, cambio di locale). Nessun giro rosso.
- Screenshot: nessuno.

## Modifiche proposte ai documenti

### CODEBASE.md

Elenco `composables/`, dopo `useQueueCount.ts`:

```
composables/useMemberships.ts (C34, 2026-12-04) membership dell'utente (`GET /venues/mine`) condivise da `AppLayout` (header) e `StaffHistoryView` («Gestita da me»): `memberships` (`null` finché non risponde, `[]` anche su errore), `membershipsFailed`, `loadMemberships()` (una sola richiesta in volo). Il dato è legato allo `userId` che l'ha chiesto: dopo logout/401/account eliminato/login di un altro account torna `null` e si richiede; dopo un errore riprova il chiamante successivo; altrimenti non si ricarica (né al cambio di locale né al ritorno sulla pagina) fino al reload
```

Riga `components/AppLayout.vue`: sostituire «`getMyVenues()`, chiesto una volta, solo lì» con «`memberships` di
`useMemberships`, chieste solo lì (C34)».

Riga `views/StaffHistoryView.vue`: sostituire da «chiama anche `GET /venues/mine` …» fino alla fine con «legge le
membership da `useMemberships` (C34: nessuna seconda `GET /venues/mine`) per sapere se offrire «Gestita da me» (F25:
ruolo `staff` e `memberCount > 1`) e lo passa a `RequestHistory` come `handledByMeAllowed` (`undefined` finché non si sa
o se la chiamata è fallita)».

Nota: il testo attuale di `CODEBASE.md` per `StaffHistoryView` dice «`false` se la chiamata fallisce», ma il codice
(già prima di C34) lasciava `undefined`: vince il codice, il testo proposto è allineato.

§ Storico, paragrafo F25: «(`memberCount > 1` da `GET /venues/mine`, letto da `StaffHistoryView`» →
«(`memberCount > 1` da `GET /venues/mine` tramite `useMemberships`, C34».

### BACKLOG.md

Spostare C34 nel §8:

```
| 2026-12-04 | **C34 (#133) chiusa: una sola `GET /venues/mine` sullo storico dello staff** (solo frontend). `composables/useMemberships.ts` condiviso da `AppLayout` e `StaffHistoryView`; dato legato all'account (logout/login di un altro account → nuova richiesta, nessun dato del precedente), riprova dopo un errore, nessun ricaricamento al cambio di locale o al ritorno sulla pagina. Rete: apertura dello storico 2 → 1, coda → storico e cambio di locale +1 → 0. F25 invariato. `npm run e2e` e `history.mjs` (204 ✔) verdi. Da validare: `memberCount` ora si aggiorna solo al reload. Nuova voce proposta C38. |
```

## Lacune emerse e task suggerite

- **C38 (proposta; numero libero in `BACKLOG.md` e nelle issue al 2026-12-04)**: le altre chiamate a `GET /venues/mine`
  non usano il composable: `utils/redirect.ts` (`destinationAfterLogin`, una in più subito dopo il login),
  `StaffVenuesView`, `CustomerHistoryView`, `SettingsView`, `DeleteAccountView`. Alcune potrebbero leggere
  `useMemberships` (`StaffVenuesView` potrebbe anche rinfrescarlo); `DeleteAccountView` invece vuole un dato fresco
  prima di un'azione irreversibile. Da valutare caso per caso.
- `e2e/lib.mjs` `cleanup()` non cancella `auth_identities`: un e2e futuro che faccia un login vero via OTP lascerebbe
  righe nel DB (vedi sotto).

## Problemi di ambiente

- Lo script di misura (scratchpad) faceva un login vero via OTP, che crea una riga in `auth_identities`; `cleanup()` di
  `e2e/lib.mjs` non la cancella e i primi due giri lasciavano utenti e locali e2e nel DB **del worktree**
  (`update or delete on table "users" violates foreign key constraint "auth_identities_user_id_users_id_fk"`). Ripulito a
  mano nel solo `stampy_wt_c34` e corretto lo script. Gli e2e del repo non ne sono toccati (non fanno login vero).
- Gli stessi due giri sono falliti anche per un mio errore nello script (cliccavo «Accedi» dopo che le 6 cifre avevano
  già inviato il codice), non per l'app.
- `worktree-start.sh` senza avvisi.

## Cosa ho capito e cosa no

- Istruzioni chiare. Unica scelta lasciata a me: quando ricaricare il dato; dichiarata sopra, con la conseguenza su
  `memberCount` da validare.
