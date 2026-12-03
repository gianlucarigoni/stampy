# Report: f43 — F43 — Design system della coda e header mobile staff riallineati (seguito di F41)

- **Issue:** #138 (nuova; F43 era il primo numero libero sia in `BACKLOG.md` sia su GitHub)
- **Branch:** docs/f43-header-mobile-staff
- **Data:** 2026-12-03

## Obiettivo

Seguito di F41 (#137), con le risposte del proprietario del 2026-12-03 al report di F41. Lavoro solo in `design-review/`, nessun codice:

1. **D29 va bene così.** Il nome del premio compare nell'esito dopo la conferma, non nella card in attesa. Nessuna modifica.
2. **`21-design-system.md` §4.11 superata: «correggilo tu».** Corretta.
3. **Figma non si aggiorna più.** Non va toccato: fanno fede i docs della repo, perché Figma non serve alle indicazioni per gli agenti ed è troppo difficile tenerlo aggiornato con le chiamate limitate.
4. **Header e menu dei mockup mobile staff: un mix tra codice e mockup.** La freccia «Indietro» è obbligatoria; vanno bene il menu e il chip per capire in che locale si è e cambiarlo con un tocco.

## Decisioni e motivazioni

- **§4.11 riscritta per intero** su `QueueCard.vue` / `StaffQueueView.vue` di oggi:
  - struttura della card in attesa;
  - tabella degli stati: nuova, quantità non valida/alta, invio ritardato, invio, confermata, rifiutata, scaduta/già gestita, errore, focus;
  - geometria stabile con `useScrollAnchor`;
  - barra sticky.

  Ho tolto il testo vecchio invece di marcarlo «superato»: è la specifica viva del design system, e il vecchio testo resta nella storia di git (lo dice la prima riga della sezione). I testi per l'utente sono citati alla lettera dal codice.
- **§4.9 Header e menu.** Ho aggiunto la decisione del punto 4 come regola per lo staff su mobile: [«Indietro»] · chip del locale · burger.
  - «Indietro» è obbligatoria dove l'app la mostra (elenco preso da `showBack` in `AppLayout.vue`).
  - Le voci del menu sono quelle del codice: Profilo · [Storico locale] · Impostazioni · Esci separato.
  - «Cambia locale» non è più una voce, perché lo fa il chip (P6).
  - Interpretazione del «mix»: dal mockup prendo lo stile (menu ≥ 220 con icone, «Esci» separato, chip), dal codice le voci e i punti in cui compare la freccia. Correggetemi se per «il menù va bene» intendevate anche le voci del mockup.
- **§4.9:** «D32 aperta» → «con conferma, D32», perché D32 è decisa in `11-decisions.md`.
- **Mockup mobile staff (`staff/staff.mjs`):**
  - **Q10:** voci del codice, con le icone `user`, `clock-counter-clockwise` e `gear`.
  - **Q11:** «I tuoi locali» e icona `warning-circle`, come nel codice.
  - **SH01–SH03:** titolo «Storico locale» (F24). La freccia c'era già; ora l'indice dice che porta alla coda.

  Validazione 32/32, contrasto minimo 5,05.
- **Figma.** Le note di F41 «vanno reimportati» sono diventate «Figma non si aggiorna più, fanno fede i sorgenti in repo», sia in `MOCKUP-INDEX.md` (nota in cima, vale anche per tablet e desktop) sia in `40-mockup-staff.md` §0. Non ho toccato `figma.json` né le colonne dei link: sono generate.
- **`MOCKUP-INDEX.md`.** Rigenerato con `gen-plan.mjs` per controllo: le righe della tabella mobile sono identiche a quelle in repo. Ho tenuto il file in repo (con le sezioni tablet/desktop) e cambiato solo la nota. `context/40-mockup-plan.md` è rigenerato: cambiano solo le righe Q10, Q11 e SH01–SH03.

## Assunzioni e cose da validare

- Il «mix» del punto 4 come l'ho descritto sopra: da confermare.
- Le righe dello storico nei mockup SH01–SH03 restano quelle del 2026-11-26: niente nome del cliente né «Gestita da me» (F25). Non fanno parte di header e menu: vedi «Lacune emerse».

## File toccati e test

- **File (tutti in `design-review/`):**
  - `context/21-design-system.md` (§4.9, §4.11), `context/40-mockup-staff.md`, `context/40-mockup-plan.md` (generato), `MOCKUP-INDEX.md` (nota);
  - `mockup/staff/staff.mjs`, `mockup/staff/staff.html`, `mockup/staff/validate.json`, `mockup/plan-data.mjs`.
- **Test:** nessuno (nessun codice). Totale della suite 543 → 543.
- **Screenshot** (non nel commit) in `stampy-frontend/e2e/shots/f43/prima/` e `dopo/`, 12 PNG ciascuna:
  - nomi `<360|390>-<Q10|Q11|SH01>-<chiaro|scuro>.png`;
  - generati con `node design-review/mockup/staff/shots.mjs <cartella> 360,390 Q10,Q11,SH01`;
  - i «prima» vengono dal `staff.mjs` di `main` (rimesso al suo posto subito dopo).

## Modifiche proposte ai documenti

### CODEBASE.md
Nessuna.

### BACKLOG.md
- **F43 → §8**, 2026-12-03:

  > F43 (#138) chiusa: `21-design-system.md` §4.11 riscritta sulla coda di oggi (F28, F29), §4.9 con la regola dell'header mobile staff ([«Indietro»] · chip del locale · burger; voci Profilo · Storico locale · Impostazioni · Esci; «Indietro» obbligatoria dove l'app la mostra, decisione del proprietario 2026-12-03). Mockup mobile Q10, Q11, SH01–SH03 allineati. Figma non si aggiorna più: fanno fede i sorgenti in repo.
- **Nel report di F41** (`docs/reports/f41-mockup-coda-mobile.md`, già in `main`) la lacuna «Reimport in Figma» va **ignorata** in `/docs-sync`, per decisione del proprietario. La proposta per §4.11 è applicata qui.

### CONTEXT.md (proposta per il proprietario)
Una riga sulle fonti di design: «Figma non si aggiorna più (2026-12-03): fanno fede `design-review/mockup/*.mjs` e `design-review/context/`».

## Lacune emerse e task suggerite

- **Righe dello storico** nei mockup mobile SH01–SH03: senza nome del cliente né «Gestita da me» (F25), mentre il tablet di F39 li ha. Possibile voce nuova.
- **Accessibilità della `QueueCard`, già segnalata in F41 e ancora aperta:** «Confermata» e «Rifiutata» hanno «Chiudi avviso» invece di «Chiudi {codice}».

## Problemi di ambiente

- Subito dopo `gh issue create`, `gh issue view 138 --json projectItems` non stampava niente. Lo script `worktree-start.sh` ha però spostato l'issue in `In Progress`, quindi era già nel Project: è stato solo un ritardo di GitHub, e `item-add` non è servito.
- Durante un controllo ho riscritto per errore `MOCKUP-INDEX.md` con la sola parte generata. L'ho ripristinato con `git checkout` e ho rimesso la nota: il diff finale è di una riga.

## Cosa ho capito e cosa no

- **Punto 2, «va corretto. correggilo tu»:** l'ho collegato alla §4.11 superata (seconda cosa elencata nel messaggio finale di F41).
- **Punto 4:** il codice di oggi (`AppLayout.vue`) ha già freccia, chip e burger su mobile. Il «mix» quindi cambia soprattutto i mockup (voci del menu, Q11, titolo dello storico) e scrive la regola nel design system. Nessuna modifica al codice serve.
