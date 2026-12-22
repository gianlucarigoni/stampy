# Report: c35 — Pulizie C35, C36, C37, F46

- **Issue:** #141 (C35), #142 (C36), #143 (C37), #145 (F46)
- **Branch:** chore/c35-pulizie-c35-c37-f46
- **Data:** 2026-12-22
- **Stato issue:** solo #141 è gestita da questa task; #142, #143 e #145 le chiude il proprietario.

## Obiettivo

Quattro pulizie senza codice dell'app: uso di `create-owner.ts` senza `npx` (C35), PNG dei mockup ignorati da git (C36),
`MOCKUP-INDEX.md` rigenerabile per intero (C37), righe dello storico nei mockup mobile SH01–SH03 allineate all'app (F46).

## Decisioni e motivazioni

- **C35:** commento e messaggio d'uso come `remove-member.ts` (`./node_modules/.bin/tsx …`), con la nota sul perché.
  Nessun cambio di comportamento.
- **C36:** aggiunta `design-review/mockup/*/png/` a `.gitignore`.
- **C37:** `gen-plan.mjs` accoda a `MOCKUP-INDEX.md` le righe di `tablet/index-rows.md` e `desktop/index-rows.md`.
  Le intestazioni e le note scritte a mano (anche la nota «Staff Q01–Q10 …» in testa, che si perdeva) ora stanno nello
  script, copiate alla lettera. Scartato: conservare i pezzi a mano rileggendo il vecchio indice (fragile).
- **F46:** fa fede `RequestHistory.vue`, anche dove il tablet di F39 è diverso.
  Righe: «nome · dettaglio» (senza nome solo il dettaglio), «Premio riscattato: Caffè gratis», griglia del telefono
  (codice e chevron sopra, chip accanto al dettaglio), chevron solo su Approvate e Non confermate (F50).
  Pannello SH02/SH03: interruttore «Gestita da me» spento; in SH03 Esito «Non confermate» al posto di «Rifiutate».
  Figma non toccato.

## Assunzioni e cose da validare

- «Gestita da me» in SH02/SH03 presuppone un utente `staff` in un locale con più membri (la regola dell'app).
- I mockup sono stati confrontati con il codice e il CSS del frontend, non con l'app in esecuzione (e2e fuori dalla task).

## File toccati e test

- File: `stampy-backend/scripts/create-owner.ts`, `.gitignore`, `design-review/mockup/gen-plan.mjs`,
  `design-review/mockup/staff/{staff.mjs,staff.html,validate.json}`, `design-review/context/40-mockup-staff.md`, questo report.
- Test: nessuno aggiunto o tolto (nessun cambio di comportamento); suite prima 602 → dopo 602 (`/verify`: typecheck ok, 602 ✔, 0 ✘).
- C35: script lanciato senza argomenti, stampa il nuovo messaggio d'uso.
- C36: dopo `node run.mjs staff`, `git status` non mostra `staff/png/`.
- C37: `node mockup/gen-plan.mjs` due volte: `MOCKUP-INDEX.md` identico byte per byte a quello in repo e fra i due giri.
  L'unica differenza è la data «Ultimo aggiornamento» di `context/40-mockup-plan.md`, non inclusa nel commit.
- F46: `node run.mjs staff` → 32/32 frame validi; screenshot prima/dopo di SH01–SH03 mostrati in chat (non in git).

## Modifiche proposte ai documenti

### CODEBASE.md

§5, riferimento a `create-owner.ts`:
`./node_modules/.bin/tsx --env-file=.env scripts/create-owner.ts <email> <slug> [--force]` (dalla cartella `stampy-backend`).

### BACKLOG.md

Spostare nel §8 con data 2026-12-22: C35 (#141), C36 (#142), C37 (#143), F46 (#145).

## Lacune emerse e task suggerite

- Le intestazioni tablet/desktop di `MOCKUP-INDEX.md` hanno conteggi superati («56 frame» per 64 righe, «86 frame» per 94):
  copiati com'erano per non cambiare l'indice; ora si correggono in `gen-plan.mjs`.
- Mockup SH mobile ancora senza le scorciatoie di periodo (F33) e il campo «Gestita da» del titolare (F26).
- Mockup tablet/desktop dello storico: mostrano «Nome non indicato» (l'app omette il nome) e non hanno i chevron di F50.

## Problemi di ambiente

Nessuno.

## Cosa ho capito e cosa no

«Righe SH01–SH03»: SH02 e SH03 non hanno righe in elenco; per loro ho allineato il pannello filtri («Gestita da me», citata
dalla voce).
