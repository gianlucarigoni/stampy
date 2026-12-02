# Report: f33 — history-filters

- **Issue:** nessuna (la crea il proprietario). `f33` verificato libero: l'ultimo id in `BACKLOG.md` è F32 e `gh issue list --state all` arriva a F31 (#120).
- **Branch:** feat/f33-history-filters (ricreato sullo slot 2: il primo worktree, branch `feat/f33-history-filters-restyle`, stava sullo slot 1, dove `cors-origin.test.ts` fallisce sempre per C27; il branch vecchio resta, da cancellare)
- **Data:** 2026-12-02

## Obiettivo

Follow-up di F20 (#103): restyling del pannello filtri dello storico (`RequestHistory.vue`), solo frontend, fuori dal TDD.
L'Esito diventa un menu a tendina come il Locale, i preset del periodo smettono di sembrare chip di filtro, il campo
data non è più coperto dall'icona (F32), tutti i controlli del pannello hanno lo stesso bordo, il pannello è più basso.

## Decisioni e motivazioni

1. **Esito = `AppSelect`** (`id="h-status"`, etichetta «Esito»): «Tutti» + `STATUSES` con `STATUS_FILTER_TEXT` (resta «Approvate»,
   il cambio in «Confermate» è di F31). Stessi valori, stesse query, stesso chip rimovibile «Esito: …». `statusOptions` è
   ancora un array: l'esito «Premio» (F22) sarà una riga in `STATUSES` + `STATUS_FILTER_TEXT`.
   **`AppChoiceGroup.vue` non ha più usi** (né in `src` né negli e2e; resta solo nella `ComponentsDemo`): non l'ho cancellato.
   **Proposta:** cancellarlo con le sue regole `.app-choice-*` di `components.scss` e la sezione «Scelta a chip» della demo.
2. **Preset del periodo: tenuti, ma ridisegnati.** Escono dal gruppo dei filtri e stanno in coda al Periodo: link di testo
   sottolineati sotto Dal/Al (`AppButton variant="link"`), senza bordo né fondo, allineati a sinistra con i campi, 44 px di altezza.
   Quello che corrisponde alle date è nero, grassetto, senza sottolineatura e con la spunta (mai solo colore); `aria-pressed` come prima.
   Il gruppo ha `role="group"` e `aria-label="Scorciatoie per il periodo"`. Nessun nuovo stato: derivano ancora da `form.from/form.to`.
   **Raccomandazione: tenerli.** Non si leggono più come un secondo filtro e costano una riga da 44 px; senza, per «Oggi» servono due
   selezioni di data native. Se il proprietario li vuole togliere: si cancellano `presets`/`applyPreset`/`dayBefore`, il blocco nel template,
   `.hist-presets`/`.hist-preset` in `components.scss` e la sezione «period presets» di `history.mjs`.
   Screenshot: `docs/reports/f33-screens/light-390-4preset.png`.
3. **Bordo unico: 2 px.** Il design system (`21-design-system.md` righe 297 e 360) dà ai campi 2 px `field`; i bottoni 1,5 px. Dentro il pannello
   i controlli sono campi (select, input), quindi 2 px. Nuova variabile `--app-field-bw` (= `$input-border-width`) in `stampy.scss`,
   usata da `.app-select-btn`. Da aperto il bottone cambia solo colore del bordo (`--app-text`), non spessore: niente scatti. L'e2e controlla che
   select, Min e Dal abbiano la stessa larghezza (2px). La lista della tendina e il bottone «Filtri» restano a 1,5 px come da DS (menu e bottoni).
4. **F32 incluso:** `AppField` con `type="date"` non mostra più l'icona d'errore (copriva il testo) e riduce il padding destro; restano bordo
   rosso, barra a sinistra e messaggio con icona sotto (non è solo colore). Vale per ogni campo data, non solo lo storico.
5. **Compattezza:** a 390×844 con Locale il pannello finisce a 633 px (Dal/Al sopra la piega). L'e2e verifica ≤ 800 px a 360×800 (staff) e a 390×800 (cliente).
6. **ComponentsDemo:** non toccata (non aveva i preset; usa ancora `AppChoiceGroup`, vedi punto 1).

## Assunzioni e cose da validare

- Il bordo da 2 px sul select è una mia lettura del DS («campi 2 px»); se si preferisce 1,5 px per tutti è un valore solo (`--app-field-bw` / `$input-border-width`).
- Contrasti calcolati sui token (non misurati a vista): link dei preset chiaro `#b43a0a` su card 5,61:1; scuro `#f4813f` su card 6,36:1; bordo campo 4,89:1 (chiaro) / 4,87:1 (scuro).
- In Chromium headless la data è `mm/dd/yyyy`; sul telefono italiano sarà `gg/mm/aaaa` (stessa lunghezza). A 360 px `01/01/2020` entra per intero con margine. Non verificato su telefono.
- **Testo nuovo da confermare:** `aria-label` del gruppo dei preset «Scorciatoie per il periodo» (non visibile). Nessun altro testo visibile è cambiato.

## File toccati e test

- File: `stampy-frontend/src/components/RequestHistory.vue`, `src/components/ui/AppField.vue`, `src/styles/components.scss`, `src/styles/stampy.scss`,
  `e2e/history.mjs`, questo report e `docs/reports/f33-screens/` (5 PNG: chiaro e scuro, 360/390 px: pannello aperto, Esito aperto, errore di data, preset attivo).
- Backend invariato: nessun test backend toccato. `/verify` sullo slot 2: **528 → 528 ✔, 0 ✘** (sullo slot 1 dava 527 ✔ e 1 ✘ per C27, vedi «Problemi di ambiente»).
- `npm run type-check` e `npm run build` puliti.
- `e2e/history.mjs`: 105 → **118 ✔, 0 ✘** (tre esecuzioni, l'ultima sullo slot 2 dopo la ricreazione; nessun timeout al primo avvio). I passi sui chip dell'Esito sono ora passi su `AppSelect`
  (apertura, Invio/↑/↓/Home/End/lettera/Esc, focus di ritorno, clic fuori, scelta); nuovi controlli: nessun radio nel pannello, bordo uguale, preset
  senza bordo/fondo e sottolineati, allineati ai campi, spunta e nessuna sottolineatura da attivo, nessuna icona sul campo data non valido, pannello sopra la piega.
- Altri e2e che citano storico/`AppField`: `customer-area.mjs` 79 ✔, `account-delete.mjs` 21 ✔, `display-name.mjs` 16 ✔ (0 ✘ ovunque).
- Playwright (screenshot): 360, 390, 768, 1280 px, chiaro e scuro (emulazione `prefers-color-scheme`); chiuso, aperto, Esito aperto, Locale aperto, preset, errore «data nel futuro», «Al prima di Dal». Nessun overflow orizzontale.

## Modifiche proposte ai documenti

### CODEBASE.md
- §«components/ui»: `AppSelect` — «usato per l'Esito (`id="h-status"`) e per il Locale dello storico; bordo = `--app-field-bw` (2 px, come i campi)». `AppField` — «con `type="date"` non mostra l'icona d'errore».
- §Storico: «Esito = `AppSelect`; i preset del periodo sono link di testo (`.hist-preset`, `aria-pressed`) sotto Dal/Al».
- Se `AppChoiceGroup` viene cancellato: togliere la voce da §components/ui.
- §7 e2e: `history.mjs` 118 ✔.

### BACKLOG.md
- F32 fatta (icona del campo data), da chiudere con F33.
- Nuova voce se si accetta: «Cancellare `AppChoiceGroup` e le regole `.app-choice-*` (nessun uso)».
- F33 (restyling del pannello filtri) in §8 con la data.

## Lacune emerse e task suggerite

- Cancellare `AppChoiceGroup` (punto 1).
- Con la spunta il preset attivo si allarga di ~20 px: a 360 px la riga entra ancora, sotto i 340 px potrebbe andare a capo (non provato).

## Problemi di ambiente

- **C27 si è ripresentato.** Il primo worktree ha preso lo slot 1 (web 5174) e `/verify` ha dato 527 ✔ e 1 ✘
  (`cors-origin.test.ts` › «l'origin extra è davvero configurata e diversa da APP_ORIGIN»: `expected 'http://localhost:5174' not to be 'http://localhost:5174'`).
  Su indicazione del proprietario («Rifai sullo slot 2») ho fatto il commit sul branch `feat/f33-history-filters-restyle`, fermato i server per porta e
  rimosso worktree, database `stampy_wt_f33` e file di slot (gli stessi passi del punto 6 di `worktree-finish.sh`; il branch resta). Poi ho tenuto occupata la porta 5174
  con un server temporaneo, così `worktree-start.sh f33 history-filters feat` ha preso lo slot 2 (3002/5175). Infine ho portato il commit sul nuovo branch con un fast-forward.
  Lo slug è diverso perché il branch vecchio esiste ancora e lo script lo rifiuta. **Proposta:** risolvere C27 (ricavare `EXTRA` da una porta diversa da `APP_ORIGIN`), così nessun agente deve rifare il worktree.
- `worktree-start.sh` senza numero di issue: nessun avviso.

## Cosa ho capito e cosa no

- Il tema scuro e la resa su telefono reale NON sono verificati a vista su dispositivo: solo emulazione Chromium (colore e viewport) e screenshot.
- Safari/iOS (picker nativo, `color-scheme`), VoiceOver/TalkBack: non verificati.
- `prefers-reduced-motion`: `AppSelect` e i link dei preset non hanno animazioni nuove (solo le transizioni di stato esistenti); non l'ho emulato.
- Anello di focus: l'e2e conferma 3 px solido sul bottone del select; il resto usa l'anello globale.
