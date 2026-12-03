# Report: b40 — B40 — Script per togliere membership e anonimizzare owner, staff e admin

- **Issue:** #89
- **Branch:** feat/b40-script-anonimizza-membri
- **Data:** 2026-12-03

## Obiettivo

Dare al team Stampy due script (niente HTTP, niente UI) per togliere la membership di un utente da un locale e per
anonimizzare un owner, uno staff o un admin di piattaforma, riusando `AccountService.anonymizeUser`: transazione unica,
idempotenti, rifiuto sull'ultimo owner salvo opzione esplicita, output solo con id. Conseguenza della decisione B4b.

## Decisioni e motivazioni

- **Logica in un servizio, CLI sottili.** `src/api/auth/account/member-admin.service.ts` (`MemberAdminService`:
  `removeMembership(userId, venueId, { allowLastOwner })`, `anonymizeMember(userId, { allowLastOwner })`, più la funzione
  pura `formatResult`) è chiamato direttamente dai test; `scripts/remove-member.ts` e `scripts/anonymize-member.ts` leggono
  gli argomenti, risolvono email/slug in id e stampano `formatResult`. Parti comuni in `scripts/member-cli.ts`.
  Scartato: logica dentro gli script (testabile solo con lo spawn, lento e meno preciso).
- **«Togliere la membership» = `DELETE` della riga di `venue_members`.** La tabella non ha `revoked_at`, nessuna FK la
  referenzia e una colonna nuova richiederebbe una migrazione. Lo storico resta (`resolved_by`, `operator_id`, card e
  timbri puntano a `users`). È l'unica riga cancellata dagli script (più quelle di `auth_identities` che già cancella
  `anonymizeUser`); gli utenti non si cancellano.
- **Ultimo owner.** Rifiuto con `LastOwnerError` (porta solo gli id dei locali) se nel locale non resta un altro owner;
  lo staff non conta. `--allow-last-owner` procede e l'output segnala «il locale … è rimasto senza owner». La regola vale
  anche per i locali archiviati (assunzione, vedi sotto).
- **Race sull'ultimo owner.** Ogni operazione blocca con `SELECT … FOR UPDATE` la riga dell'utente e le righe `venues`
  coinvolte (in ordine di id in `anonymizeMember`): due rimozioni parallele dei due owner di un locale non possono
  riuscire entrambe (test con `Promise.allSettled`, race vera sul DB).
- **Anonimizzazione.** Nella stessa transazione: lock dell'utente → controllo ultimo owner → `DELETE` di tutte le
  membership → `is_platform_admin = false` (con filtro di stato `is_platform_admin = true` nel `WHERE`) →
  `accountSrv.anonymizeUser(userId, tx)`. Nessuna regola di anonimizzazione riscritta. Funziona su qualsiasi utente
  (anche un cliente senza ruoli), ma il flusso del cliente resta quello HTTP.
- **Idempotenza.** Seconda esecuzione: `removed: false` / `anonymized: false`, nessun errore, nessuna scrittura
  (`anonymized_at` invariato). Utente o locale inesistente → errore (`UserNotFoundError`, `VenueNotFoundError`) e
  nessuna scrittura.
- **Niente email nell'output.** Messaggi ed errori portano solo id. Le ricerche per email e per slug nel CLI usano
  `pool.query` e non Drizzle: con `NODE_ENV=development` il logger di Drizzle stampa i parametri delle query. Gli errori
  sconosciuti stampano solo `message`, mai l'oggetto.
- **Niente `npx` nel comando documentato.** Con il `loglevel` di npm a `notice` (così sulla macchina dello sviluppatore)
  `npx` ristampa su stderr la riga di comando, email compresa (`npm notice run 'tsx' … <email>`). Il comando documentato
  è quindi `./node_modules/.bin/tsx --env-file=.env scripts/…`, e conviene passare l'id quando lo si conosce.
- **Commento di `isDeletionBlocked`** («decisione aperta, BACKLOG B4b») aggiornato: rimanda a `scripts/anonymize-member.ts`
  (richiesto dalla voce B4b del backlog). Il `403` resta com'è.
- **Nessun evento di audit nuovo** (es. `member_removed`): servirebbe un valore nuovo nell'enum `auth_event_type`, cioè
  una migrazione. Restano gli eventi `session_revoked` scritti da `anonymizeUser`.

## Assunzioni e cose da validare

- La regola dell'ultimo owner vale anche per i locali archiviati (si aggira con `--allow-last-owner`). Da confermare.
- `anonymizeMember` non rifiuta un utente senza ruoli (cliente): lo anonimizza come farebbe il flusso HTTP. Da confermare
  se va invece rifiutato.
- Non ho verificato se npm scrive la riga di comando anche nei log di debug in `~/.npm/_logs`: probabile, motivo in più
  per non usare `npx`/`npm run` con un'email come argomento (vale anche per `create-owner.ts`).
- Con `NODE_ENV=development` il logger di Drizzle stampa nel terminale gli id e il `subject_hash` (HMAC dell'email) usato
  da `anonymizeUser` per azzerare gli eventi: non è l'email in chiaro, ma è un suo derivato. Sul server di produzione
  (`NODE_ENV=production`) il logger è spento.

## File toccati e test

- File nuovi: `stampy-backend/src/api/auth/account/member-admin.service.ts`, `stampy-backend/scripts/remove-member.ts`,
  `stampy-backend/scripts/anonymize-member.ts`, `stampy-backend/scripts/member-cli.ts`,
  `stampy-backend/test/api/member-admin.test.ts`.
- File modificati: `stampy-backend/src/api/auth/account/account.service.ts` (solo il commento di `isDeletionBlocked`).
- Test: **27 aggiunti** in `test/api/member-admin.test.ts`; totale della suite prima **543** → dopo **570** (`verify.sh`
  570 ✔ 0 ✘, typecheck pulito, anche dopo il rebase su `main` a `40e89c4`).
- TDD: rosso con le firme che lanciavano «non implementato» (26 rossi per il motivo giusto; il test del messaggio di
  `LastOwnerError` era già verde perché la classe stava nello scheletro).
- **Setup di 2 test approvati corretto, con conferma del proprietario**: i due test `CLI` lanciavano `npx tsx …` e
  fallivano perché `npx` ristampa la riga di comando con l'email (vedi sopra), non per un difetto degli script. Ora
  lanciano `node_modules/.bin/tsx` direttamente; le asserzioni (exit code, id presente, email assente con
  `NODE_ENV=development`) sono identiche.
- Il file pulisce per id anche gli utenti anonimizzati (che `fx.cleanup()` non trova, perché cerca per email): verificato,
  nessun utente lasciato nel DB del worktree.

Struttura dei test (`member-admin.test.ts`):

| describe | test |
|---|---|
| `removeMembership` › staff | riga tolta, `{ removed: true, role: 'staff' }`; membership in B e altri membri di A intatti; utente, sessioni, card e `is_platform_admin` intatti |
| `removeMembership` › ultimo owner | rifiuto `LastOwner` (anche con uno staff nel locale) senza scritture; due owner → procede; `allowLastOwner` → `venueLeftWithoutOwner: true`; race fra due owner → uno riesce, l'altro `LastOwner` |
| `removeMembership` › idempotenza ed errori | seconda esecuzione `removed: false`; non membro senza scritture; utente/locale inesistente |
| `anonymizeMember` › staff e owner | membership in A e B tolte e utente anonimizzato; `anonymizeUser` chiamata una volta con la `tx`; owner con altro owner; ultimo owner → `LastOwner` senza scritture; `allowLastOwner` |
| `anonymizeMember` › admin | flag tolto senza membership; admin owner con altro owner |
| `anonymizeMember` › isolamento | altri membri, altri admin, clienti invariati; card, richieste e `stamp_events` restano |
| `anonymizeMember` › atomicità | `anonymizeUser` che fallisce (`vi.spyOn`) → membership, flag ed email intatti |
| `anonymizeMember` › idempotenza | seconda esecuzione senza modifiche; utente inesistente |
| `formatResult` | solo id, nessuna `@`; messaggio di `LastOwnerError` con soli id |
| `CLI` | `anonymize-member.ts <email>` exit 0 con id e senza email; `remove-member.ts` sull'ultimo owner exit ≠ 0 senza email né scritture |

### Esempio di output (DB del worktree, dati finti poi eliminati; righe `Query:` del logger di Drizzle omesse)

```text
$ ./node_modules/.bin/tsx --env-file=.env scripts/remove-member.ts <email-owner> b40-prova-manuale
Ultimo owner dei locali: cc1cc3ce-af60-40ea-ad7a-2bce626890e0.
Nessuna modifica. Usa --allow-last-owner per procedere comunque.          (exit 1)

$ … scripts/remove-member.ts f1bc71d2-dea4-4bd2-b2d6-53fec61cf77c b40-prova-manuale
Membership tolta: utente f1bc71d2-dea4-4bd2-b2d6-53fec61cf77c, locale cc1cc3ce-af60-40ea-ad7a-2bce626890e0 (ruolo staff).

$ … scripts/remove-member.ts f1bc71d2-… cc1cc3ce-…          (di nuovo)
Nessuna modifica: l'utente f1bc71d2-dea4-4bd2-b2d6-53fec61cf77c non è membro del locale cc1cc3ce-af60-40ea-ad7a-2bce626890e0.

$ … scripts/anonymize-member.ts <email-admin>
Utente f1bc71d2-dea4-4bd2-b2d6-53fec61cf77c anonimizzato.
Membership tolte: nessuna.
is_platform_admin tolto: sì.

$ … scripts/anonymize-member.ts f1bc71d2-…                  (di nuovo, per id)
Nessuna modifica: l'utente f1bc71d2-dea4-4bd2-b2d6-53fec61cf77c era già anonimizzato.

$ … scripts/anonymize-member.ts f893780b-… --allow-last-owner
Utente f893780b-8785-4077-9150-a88e304cc134 anonimizzato.
Membership tolte: cc1cc3ce-af60-40ea-ad7a-2bce626890e0.
is_platform_admin tolto: no.
ATTENZIONE: il locale cc1cc3ce-af60-40ea-ad7a-2bce626890e0 è rimasto senza owner.

$ … scripts/anonymize-member.ts
Serve esattamente un argomento: l'utente.
Uso: ./node_modules/.bin/tsx --env-file=.env scripts/anonymize-member.ts <email|userId> [--allow-last-owner]   (exit 1)
```

## Modifiche proposte ai documenti

### CODEBASE.md

§7, tabella dei test, riga nuova:

> | `api/member-admin.test.ts` | 27 | script del team (B40): `removeMembership` (staff, isolamento tra locali, ultimo owner rifiutato salvo `allowLastOwner`, race fra due owner, idempotenza, utente/locale inesistente), `anonymizeMember` (membership tolte, `is_platform_admin` tolto, riuso di `anonymizeUser` nella stessa `tx`, ultimo owner, isolamento, atomicità con `vi.spyOn`, idempotenza), `formatResult` solo id, CLI con `NODE_ENV=development` senza email in output |

§7, paragrafo «Utility (non test)»: aggiungere

> `remove-member.ts` e `anonymize-member.ts` (B40, solo il team Stampy: togliere la membership di un utente da un locale;
> anonimizzare owner/staff/admin togliendo membership e `is_platform_admin` e chiamando `AccountService.anonymizeUser`;
> transazione unica, idempotenti, ultimo owner rifiutato salvo `--allow-last-owner`, output solo con id; logica in
> `api/auth/account/member-admin.service.ts`, parti comuni in `scripts/member-cli.ts`). Si lanciano con
> `./node_modules/.bin/tsx --env-file=.env scripts/<nome>.ts …` e **non** con `npx`/`npm run`, che con `loglevel=notice`
> ristampano la riga di comando (email compresa); meglio passare l'id dell'utente.

§8, riga «toccare l'eliminazione dell'account o la retention»: aggiungere `auth/account/member-admin.service.ts`,
`scripts/remove-member.ts`, `scripts/anonymize-member.ts`, `test/api/member-admin.test.ts`.

### BACKLOG.md

- B40 (#89) → §8, data 2026-12-03:

  > **B40 (#89) chiusa**: script `remove-member.ts` e `anonymize-member.ts` (logica in `MemberAdminService`): membership
  > tolta con `DELETE` della riga di `venue_members` (nessuna migrazione), ultimo owner rifiutato salvo
  > `--allow-last-owner` con lock sulle righe dei locali, `is_platform_admin` tolto, `anonymizeUser` riusata nella stessa
  > transazione, idempotenti, output solo id. 27 test, base a 570. Procedura per il team proposta nel report B40.

- `CONTEXT.md` §5.7 dice ancora «La procedura non è ancora implementata (vedi `BACKLOG.md`)»: superato da B4 e B40
  (proposta per il proprietario, il file è suo).

### Procedura proposta (da mettere in `docs/`, dove decide il proprietario)

> **Eliminazione di un owner, staff o admin (richiesta ricevuta → script → conferma)**
>
> 1. **Richiesta ricevuta.** Arriva per email dall'indirizzo dell'account. Se arriva da un altro canale o da un altro
>    indirizzo, si chiede di riscrivere dall'indirizzo dell'account (prova di possesso). Se chi chiede è l'owner di un
>    locale, si chiede chi gestirà il locale: va creato prima il nuovo owner con `create-owner.ts`.
> 2. **Trovare l'id.** `SELECT id FROM users WHERE email = '<email>'` dal client SQL (o lo script accetta l'email:
>    in quel caso usare `./node_modules/.bin/tsx`, mai `npx`/`npm run`). Annotare nel registro interno solo l'id.
> 3. **Solo un locale?** `remove-member.ts <userId> <slug>`: toglie l'accesso a quel locale, l'account resta.
> 4. **Eliminare l'account.** `anonymize-member.ts <userId>`. Se risponde «Ultimo owner dei locali: …», fermarsi:
>    serve prima un nuovo owner (punto 1); `--allow-last-owner` solo se il locale chiude davvero.
> 5. **Controllo.** Rilanciare lo stesso comando: deve rispondere «Nessuna modifica».
> 6. **Conferma all'utente**, rispondendo alla sua email: account eliminato, i suoi dati personali (email, nome,
>    accessi) sono stati rimossi; restano in forma anonima i timbri e le richieste gestite, perché fanno parte dello
>    storico del locale. Entro un mese dalla richiesta (art. 12 GDPR; termine da confermare con chi segue la privacy).

## Lacune emerse e task suggerite

- **I test `account-anonymize` e `account-delete` lasciano nel DB del worktree 9 utenti anonimizzati a ogni
  esecuzione**: `fx.cleanup()` cerca gli utenti per email, che dopo l'anonimizzazione è `NULL`. Misurato: 18 → 18 dopo
  `member-admin.test.ts`, 18 → 27 dopo `account-*`. Proposta: `makeFixtures` tiene anche gli id creati da `newUser` e
  pulisce per id (task di test, piccola).
- Evento di audit per le operazioni del team (`member_removed`, `account_anonymized`): richiede una migrazione
  dell'enum; va insieme a B24 (2).
- `create-owner.ts` documenta `npx tsx … <email>`: stesso problema di `npx` che ristampa l'email. Proposta: allinearlo
  a `./node_modules/.bin/tsx` (fuori scopo, non toccato).

## Problemi di ambiente

- `npx` con `loglevel=notice` ristampa la riga di comando completa su stderr (`npm notice run 'tsx' --env-file=.env
  scripts/remove-member.ts <email> …`): ha fatto fallire i due test CLI con le email dei fixture. Risolto lanciando
  `node_modules/.bin/tsx` (correzione approvata dal proprietario).
- Altrimenti nessuno: `worktree-start.sh` ok (slot 2, `stampy_wt_b40`), rebase su `main` senza conflitti.

## Cosa ho capito e cosa no

- Chiaro: niente HTTP/UI, niente migrazioni, riuso di `anonymizeUser`, invarianti da testare.
- Ambiguo: «non cancellare righe» della task e «togliere la membership» della issue. L'ho letto come «non cancellare
  utenti né log», e la membership si toglie con un `DELETE` (unica via senza migrazione). Dichiarato nella proposta dei
  test, approvata.
- Aperto: ultimo owner di un locale archiviato e anonimizzazione di un utente senza ruoli (vedi «Assunzioni»).
