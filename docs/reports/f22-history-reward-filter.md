# Report: f22 — F22 — Storico: esito «Premio» (cliente e staff)

- **Issue:** #106
- **Branch:** feat/f22-history-reward-filter
- **Data:** 2026-12-02

## Obiettivo

Aggiungere allo storico (cliente e staff, `RequestHistory.vue`) l'esito «Premio», che filtra le richieste con premio
usando il contratto di B49 (`status=approved&reward=true`). Solo frontend, fuori dal TDD.

## Decisioni e motivazioni

- **Opzione del menu, non chip (differenza dall'issue).** L'issue parla di un «chip Premio nel gruppo di chip dell'Esito»
  (F20). Dopo F33 l'Esito è un `AppSelect`: per istruzione del proprietario «Premio» è un'**opzione del menu Esito, subito
  dopo «Approvate»** (ordine: Tutti, Approvate, Premio, Non confermate, Scadute, In attesa). Correzione proposta al testo
  dell'issue/BACKLOG: «opzione «Premio» nel menu Esito (`AppSelect`), dopo «Approvate»». `AppSelect` non è stato toccato
  (l'opzione è solo testo, come le altre).
- **Modello: un valore di esito solo della UI, non un campo `reward: boolean`.** Nel form `status` vale `'reward'`
  (tipo `Outcome = RequestStatus | 'reward'`, lista `OUTCOMES`, testo in `STATUS_FILTER_TEXT`). Così «Approvate» e «Premio»
  sono alternative per costruzione (un solo valore del menu: scegliere «Approvate» toglie `reward`), e la regola dei
  Timbri cambia di **una riga**: `statusHasStamps = status === 'approved' || status === 'reward'`. La traduzione avviene
  ai bordi: `toQuery` (URL) e `toApi` (richiesta) scrivono `status=approved&reward=true`, `parseQuery` rilegge
  `status=approved&reward=true` come «Premio». Alternativa scartata: `reward: boolean` separato nei `Filters` (suggerito
  dall'issue): richiedeva di sincronizzare due campi a ogni cambio di esito e di toccare la regola dei Timbri in più punti.
- **URL incoerenti:** `reward=true` vale solo con `status=approved`; con un altro `status` (`?status=expired&reward=true`)
  o senza `status` viene scartato in silenzio come gli altri valori malformati (il menu non potrebbe mostrarlo; B49
  risponderebbe comunque 0 righe). `reward=false` o altri valori: ignorati, mai inviati.
- **Chip dei filtri attivi:** «Esito: Premio» con l'icona `gift-fill` (`AppIcon`, già `aria-hidden`) + testo, classe
  `.hist-chip.is-prize` (fondo `--app-prize-tint`, bordo `--app-prize`, testo `--app-prize-tt`): D11 rispettata, il
  significato è nel testo. Rimuoverlo riporta a «Tutti».
- **Stato vuoto:** con «Premio» applicato il testo diventa «Nessuna richiesta con premio per questi filtri.» (titolo
  «Nessun risultato» e «Azzera filtri» invariati; il punto finale è coerente con «Nessun risultato con questi filtri.»).
- **Fix collegato (una riga, `removeChip`):** rimuovendo il chip dell'Esito con un filtro Timbri attivo, la richiesta era
  già pulita ma l'URL conservava `?minStamps=2` (il watcher del form non riscriveva l'URL perché `parseQuery` lo
  normalizza). Succedeva anche con «Esito: Approvate» (comportamento di F21). Ora `removeChip` applica `normalize()`
  prima del `router.push`. Emerso dal nuovo caso e2e.
- **Testi:** «Approvate» resta (il passaggio a «Confermate» è di F31), come in F21.

## Assunzioni e cose da validare

- Testi **da confermare** dal proprietario: l'opzione «Premio» (alternativa nell'issue: «Premio riscattato») e lo stato
  vuoto «Nessuna richiesta con premio per questi filtri.».
- Il contrasto del chip «Esito: Premio» è stato controllato solo a vista sugli screenshot (chiaro: `#6b0c37` su `#ffd1e5`;
  scuro: `#ffc7e0` su `#4d1634`), non misurato con uno strumento.

## File toccati e test

- File: `stampy-frontend/src/components/RequestHistory.vue`, `stampy-frontend/src/api/endpoints.ts`
  (`HistoryFilters.reward?: true`), `stampy-frontend/src/styles/components.scss` (`.hist-chip.is-prize`, `.hist-chip-icon`),
  `stampy-frontend/e2e/history.mjs`.
- Test backend: nessuno aggiunto (task solo frontend); `/verify` nel worktree: suite **528 → 528 ✔, 0 ✘**, typecheck pulito.
- e2e `history.mjs`: **132 → 149 ✔, 0 ✘**, lanciato da solo con `E2E_APP_URL=http://localhost:5178` (slot 5 del
  worktree), nessun fallimento a freddo al primo avvio. Il primo giro completo aveva 1 ✘ (l'URL con `minStamps` dopo la
  rimozione del chip, vedi sopra), corretto e rilanciato verde. Casi nuovi: sezioni «F22: Esito "Premio" (staff)» e
  «(customer)» — scegliere «Premio» invia esattamente `?status=approved&reward=true`; solo righe con premio (25, totale
  «31 richieste»); Timbri presente; chip con icona `aria-hidden` e classe premio, rimovibile (→ «Tutti», niente Timbri,
  query vuota); «Carica altri» porta `status=approved&reward=true&…&cursor=`; ricarica dell'URL → «Premio»; «Approvate»
  toglie `reward`; Premio + Min 2 → `?status=approved&reward=true&minStamps=2`; `reward=true` con `status=expired` e
  `reward=false` scartati; cliente: `/requests/mine?status=approved&reward=true`; cliente senza premi → stato vuoto con il
  testo nuovo.
- Ritocchi a righe esistenti di `history.mjs`: il seed (le richieste approvate dalla seconda pagina in poi hanno anche un
  premio: 31 righe con premio, 2 pagine; la prima pagina e i totali non cambiano) e il controllo delle opzioni dell'Esito
  (6 voci con «Premio»). Le righe dei selettori di navigazione dello staff (menu → «Storico richieste») non sono state
  toccate (F24).
- `npm run type-check` e `npm run build` puliti.
- Screenshot Playwright (non nel repo) a 360 e 390 px, chiaro e scuro, staff e cliente: menu Esito aperto con «Premio»,
  lista filtrata con chip «Esito: Premio» e Timbri visibile, stato vuoto del cliente senza premi. Richieste di rete
  catturate: `GET /api/venues/<venueId>/requests/history?status=approved&reward=true` e
  `GET /api/requests/mine?status=approved&reward=true`.

## Modifiche proposte ai documenti

### CODEBASE.md
In fondo al paragrafo **Storico** (§ frontend, dopo il blocco F21), aggiungere:

> **F22 (#106, 2026-12-02):** esito «Premio» come opzione del menu Esito dopo «Approvate» (`OUTCOMES`, tipo
> `Outcome = RequestStatus | 'reward'`): nel form è `status='reward'`, in URL e richiesta diventa
> `status=approved&reward=true` (`toQuery`, `toApi`; `HistoryFilters.reward?: true`); `parseQuery` lo rilegge solo con
> `status=approved` (altrimenti `reward` è scartato). `statusHasStamps` vale per `approved` e `reward`. Chip dei filtri
> attivi «Esito: Premio» con icona del regalo e accento `--app-prize*` (`.hist-chip.is-prize`); stato vuoto «Nessuna
> richiesta con premio per questi filtri.». `removeChip` normalizza anche l'URL (niente Timbri rimasti dopo aver tolto
> l'Esito).

Nella riga di `history.mjs` (§7): «… e F21 (…), F22 (esito «Premio»: query, chip, Carica altri, URL, stato vuoto)»;
conteggio `history` 132 → 149 ✔ (2026-12-02, task F22, slot 5).

### BACKLOG.md
Voce per il §8:

> | 2026-12-02 | **F22 (#106) chiusa: storico, esito «Premio» (cliente e staff, solo frontend)**. Opzione «Premio» nel
> menu Esito (non chip: dopo F33 l'Esito è un `AppSelect`) → `status=approved&reward=true` (B49); alternativa ad
> «Approvate»; Timbri visibile; chip «Esito: Premio» con icona; URL, ricarica e «Carica altri» portano `reward`; stato
> vuoto dedicato. Fix: togliere il chip dell'Esito ora pulisce anche `minStamps`/`maxStamps` dall'URL. `history.mjs`
> 132 → 149 ✔. Testi «Premio» e stato vuoto da confermare. Non verificato: telefono, screen reader, Safari, tablet/desktop. |

## Lacune emerse e task suggerite

- Non verificati: tablet/desktop (F13, pannello a 3 colonne), telefono reale, VoiceOver/TalkBack, Safari/Firefox; mockup
  tablet/desktop e `50-responsive-spec.md` da aggiornare con l'opzione «Premio» (richiesto dall'issue, è in `docs/`:
  non toccato).
- Quando F31 cambierà «Approvate» → «Confermate», l'e2e `history.mjs` controlla l'elenco delle opzioni per testo
  (`Tutti|Approvate|Premio|…`): andrà aggiornato insieme.
- I campi data mostrano `mm/dd/yyyy` nel Chromium di Playwright (locale del browser, non dell'app): preesistente.

## Problemi di ambiente

Nessuno: `worktree-start.sh` senza avvisi, `npm run dev` (api 3005, web 5178) partito al primo colpo, e2e senza
fallimenti a freddo.

## Cosa ho capito e cosa no

- Chiaro: l'istruzione del proprietario supera l'issue sul punto chip → opzione del menu.
- L'issue suggeriva `reward: boolean` nel modello; ho scelto un valore di esito della UI (motivo sopra): il contratto
  verso il backend e l'URL sono identici a quelli richiesti.
- Dubbio: `?reward=true` senza `status` (URL scritto a mano) oggi è scartato; il backend lo interpreterebbe come
  «Premio». Se il proprietario preferisce, basta accettare anche `status` vuoto in `parseQuery`.
