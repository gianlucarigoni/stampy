# Report: c27 — C27 — cors-origin.test.ts fallisce sempre nello slot 1

- **Issue:** #121 (creata in questa task: per C27 non esisteva un'issue, verificato con `gh issue list --state all`)
- **Branch:** fix/c27-cors-slot1
- **Data:** 2026-12-02

## Obiettivo

Far passare `stampy-backend/test/api/cors-origin.test.ts` in qualsiasi slot dei worktree: l'origin extra dei test era
`http://localhost:5174`, la porta web dello slot 1, quindi nello slot 1 coincideva con `APP_ORIGIN` e il test
«l'origin extra è davvero configurata e diversa da APP_ORIGIN» falliva sempre. Solo test e configurazione dei test.

## Decisioni e motivazioni

- Correzione approvata dal proprietario (è una modifica a un test approvato, autorizzata solo in questa forma):
  - `EXTRA` nel test e `ALLOWED_ORIGINS` in `vitest.config.mts` → `http://localhost:4999`, fuori da tutti gli intervalli
    degli slot (`lib-worktree.sh`: web 5174–5193, api 3001–3020) e diversa da 5173 della cartella principale; commento aggiornato.
  - Test «una variante non elencata (porta diversa o https) → 403»: `"https://localhost:5174"` → `"https://localhost:4999"`
    (la variante https dell'origin extra, come prima).
- **Scelta dichiarata:** `"http://localhost:5199"` → `"http://localhost:4998"`. 5199 era già fuori dagli slot (oggi
  `MAX_SLOTS=20`), ma 4998 resta fuori anche se il numero di slot crescesse, e tiene tutte le origin del test nello stesso
  blocco vicino a 4999 (variante «porta diversa» dell'origin extra).
- Nessuna asserzione tolta o indebolita, nessun cambio in `src/`.
- Alternativa scartata (testo di C27 nel BACKLOG: «ricavare l'origin extra da una porta diversa da `APP_ORIGIN`»): calcolarla
  a runtime renderebbe dinamica la configurazione di `vitest.config.mts`; una costante fuori dagli slot è più semplice e
  deterministica. Si è seguita l'istruzione del proprietario.

## Assunzioni e cose da validare

- Nessun processo dei test ascolta su 4998/4999: le origin sono solo valori dell'header `Origin`, non porte aperte, quindi
  non serve che siano libere.
- Il valore di `ALLOWED_ORIGINS` in `vitest.config.mts` vince sul `.env` (stesso meccanismo già usato per `OTP_PROVIDER`).

## File toccati e test

- File: `stampy-backend/test/api/cors-origin.test.ts`, `stampy-backend/vitest.config.mts`, questo report.
- Test: nessuno aggiunto o tolto.
- Rosso prima della correzione (worktree sullo slot 2, slot 1 simulato):
  `APP_ORIGIN=http://localhost:5174 npx vitest run test/api/cors-origin.test.ts` → 1 failed | 21 passed,
  `AssertionError: expected 'http://localhost:5174' not to be 'http://localhost:5174'`.
- Verde dopo: lo stesso comando → 22 passed; anche con `APP_ORIGIN=http://localhost:5175` (slot 2) → 22 passed.
- `/verify`: typecheck ok, vitest ✔ 543 ✘ 0. Totale della suite prima 543 → dopo 543 (la `BASELINE` in `verify.sh` è
  ancora 528: i 15 in più vengono da task già integrate, la riallinea `/docs-sync`).

## Modifiche proposte ai documenti

### CODEBASE.md
- §7, riga di `api/cors-origin.test.ts`: il conteggio dichiarato è 13, ma il file ha **22** test (comprende il blocco
  «più origin ammesse (ALLOWED_ORIGINS)»). Testo proposto per la descrizione, in coda: «… più origin ammesse
  (`ALLOWED_ORIGINS=http://localhost:4999` da `vitest.config.mts`, porta fuori dagli slot dei worktree: C27)».

### BACKLOG.md
- Spostare C27 nel §8: «C27 — `cors-origin.test.ts` non fallisce più nello slot 1: origin extra dei test
  `http://localhost:4999` (fuori dagli slot), varianti 403 `http://localhost:4998` e `https://localhost:4999`. #121, 2026-12-02.»

## Lacune emerse e task suggerite

- Nessuna nuova. Gli agenti che evitavano lo slot 1 (F21: porta 5174 occupata a mano) non ne hanno più bisogno.

## Problemi di ambiente

Nessuno. `worktree-start.sh c27 cors-slot1 fix 121` → slot 2 (lo slot 1 è del worktree f18), issue #121 portata a
`In Progress` dallo script. L'issue #121 è entrata nel Project «Stampy» da sola (auto-add), con Status vuoto prima dello script.

## Cosa ho capito e cosa no

Istruzioni chiare. Unica scelta lasciata a me: `5199` → `4998` (motivata sopra). Etichette dell'issue scelte come le altre
voci C (`TODO`, `debito`).
