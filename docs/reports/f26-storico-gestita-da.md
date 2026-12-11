# Report: f26 — Storico: filtro «Gestita da» a scelta singola (owner)

- **Issue:** #114
- **Branch:** feat/f26-storico-gestita-da
- **Data:** 2026-12-11

## Obiettivo

Dare all'owner, nello storico del locale, un filtro «Gestita da» a scelta singola sopra `GET /venues/:venueId/operators`
e `operatorId` (B51). Solo frontend. Issue e riga F26 di `BACKLOG.md` coincidono (la riga aggiunge `404` e `400`).

## Decisioni e motivazioni

Schizzo, voci e testi approvati dal proprietario prima del codice.

- `AppSelect` come «Esito», sulla prima riga accanto a «Esito»; con meno di 2 persone non è nel DOM e «Esito» prende
  tutta la riga.
- Voci: nome; `nome · email` solo se il nome è doppio (confronto senza maiuscole); email se il nome manca;
  «(ex)» per chi non è più membro; «Utente rimosso» senza «(ex)», numerato («1», «2») se sono più di uno.
- **Caricamento:** «Carico…» al posto del campo. Non si sa prima se le persone sono almeno 2: con una sola il campo
  compare per un attimo e poi sparisce. Scartata l'alternativa «nulla finché l'elenco non arriva».
- **Errore:** «Elenco non disponibile.» con «Riprova»; lo storico resta filtrato e il chip dice «Gestita da: scelto».
- `operatorId` non valido (non owner, meno di 2 persone, persona non in elenco, `403`/`404` dello storico): tolto
  dall'URL senza messaggi. Un `403` vero (non membro) ritorna alla seconda richiesta e mostra «Non sei autorizzato».
- `operatorId` + `handledByMe` nell'URL: non partono mai insieme; resta `operatorId`, salvo staff con l'interruttore.
- Cambio di locale: la pagina viene già rimontata (`RouterView :key="route.path"`) e il link del selettore non porta la query.
- I due «togli dall'URL» (F25 e F26) sono un solo `watch`: due `router.replace` insieme si annullerebbero.

## Assunzioni e cose da validare

- **Telefono vero non verificato**; tablet e desktop solo in Chromium emulato, nessun altro browser.
- L'elenco si carica a ogni apertura dello storico: chi gestisce la prima richiesta mentre la pagina è aperta
  compare dopo un ricaricamento.
- Se `GET /venues/mine` fallisce il campo non c'è (ruolo ignoto) e un `operatorId` nell'URL resta.

## File toccati e test

- File: `src/utils/operators.ts` (nuovo), `src/api/endpoints.ts`, `src/components/RequestHistory.vue`,
  `src/views/StaffHistoryView.vue`, `src/styles/components.scss`, `e2e/history.mjs` (tutti in `stampy-frontend/`).
- Test: sezione F26 in `history.mjs`; aggiornato il controllo preesistente «owner 1024 (nothing beside Esito)»: l'owner
  di quella fixture ha gestito richieste, quindi ora accanto a «Esito» c'è «Gestita da» (il caso senza campo è coperto
  dal controllo sul cambio di locale). Suite backend 602 → 602.
- Esiti sulla base dopo il rebase su `724f3db`: `type-check` e `build` puliti, `npm run e2e` verde
  (27, 105, 21, 16, 125, 93), `history.mjs` 337 ✔ 0 ✘, `verify.sh` 602 ✔ 0 ✘.
- **Giri rossi (prima del rebase):** `history.mjs` 335 ✔ 2 ✘ sia nel riscaldamento sia nel primo giro valido:
  (1) il controllo «owner 1024» superato dalla funzione; (2) errore nel mio controllo nuovo, che contava il modulo
  `utils/operators.ts` servito da Vite come richiesta API. Corretti i due controlli, non il codice dell'app.
- Verifica visiva: script Playwright usa e getta (non il server MCP), 360/390/768/1280, chiaro e scuro, owner, staff e
  cliente, 32 ✔. PNG in `stampy-frontend/e2e/shots/` del worktree (`f26-<ruolo>-<larghezza>-<tema>[-menu|-chosen|-error].png`),
  cancellati con il worktree.

## Modifiche proposte ai documenti

### CODEBASE.md

Albero del frontend, `utils/`:
> `utils/operators.ts` (F26): `OperatorFilter` (stato del filtro «Gestita da») e `operatorOptions` (testo delle voci).

Sezione «Storico»:
> **«Gestita da» (F26, 2026-12-11), solo owner:** `AppSelect` accanto a «Esito», elenco da
> `GET /venues/:venueId/operators` caricato da `StaffHistoryView`, `operatorId` in URL e query, chip «Gestita da: …».
> Con meno di 2 persone il campo non è nel DOM e `operatorId` viene tolto dall'URL, come in ogni caso non valido
> (non owner, persona non in elenco, `403`/`404`). «Carico…» e «Elenco non disponibile.» + «Riprova».

§8, riga «toccare lo storico»: aggiungere `utils/operators.ts`.

### BACKLOG.md

Spostare F26 (#114) nelle voci chiuse:
> | 2026-12-11 | **F26 (#114) chiusa: filtro «Gestita da» nello storico del locale, solo owner** (solo frontend). Suite 602 invariata. |

## Lacune emerse e task suggerite

Nessuna.

## Problemi di ambiente

- Primo `worktree-start.sh f26 storico-gestita-da feat 114` fallito: `fatal: Cannot fast-forward to multiple branches.` /
  `✘ git pull non è un fast-forward`. Nulla creato, `main` allineata; il secondo tentativo è riuscito. Causa non accertata.

## Cosa ho capito e cosa no

La issue chiede caricamento ed errore ma anche «niente campo nel DOM con meno di 2 persone»: durante il caricamento
non si possono avere entrambe. Scelta concordata col proprietario (sopra).
