# Report: f20 — F20 — Filtri dello storico: chip, menu personalizzato e preset del periodo

- **Issue:** #103
- **Branch:** feat/f20-filtri-storico
- **Data:** 2026-12-02

## Obiettivo

Sostituire i controlli nativi del pannello filtri dello storico (`RequestHistory.vue`): Esito a chip (gruppo a scelta
singola), Locale con un menu personalizzato (`AppSelect`), preset del periodo («Oggi», «Ultimi 7 giorni», «Questo mese»)
sopra le date native, più `color-scheme` e `accent-color`. Solo frontend: le query inviate al backend sono identiche.

## Decisioni e motivazioni

- **`AppChoiceGroup.vue`** (nuovo, `components/ui/`): `fieldset` + `legend`, radio nativi con `name` comune stesi sopra il
  chip e invisibili (`opacity: 0`, non `display: none`: restano controlli veri, frecce e Tab nativi). Selezionato =
  riempimento `surface-2` + bordo 2 px del colore del testo + icona di spunta (mai solo colore). L'anello di focus è
  disegnato sul chip, uno solo. Le opzioni sono una prop `options`: «Premio» (F22) o la regola dei Timbri (F21) sono
  una voce in più in `statusOptions`/`STATUSES`, senza altre modifiche.
- **`AppSelect.vue`** (nuovo): pulsante a tutta larghezza (min 52 px) + `listbox`. Il focus passa all'elenco mentre è
  aperto (`aria-activedescendant`); Esc, scelta e clic sul pulsante riportano il focus al pulsante; Tab (senza Maiusc)
  sposta il focus sul pulsante e lascia proseguire il Tab nativo, Maiusc+Tab chiude e resta sul pulsante. Elenco con
  `max-height: 16rem` e scorrimento, voci min 48 px, opzione corrente con barra a sinistra **e** spunta a destra.
  `aria-labelledby` punta all'etichetta e al pulsante stesso, così il lettore di schermo dice anche il valore.
  Alternativa scartata: `appearance: base-select` (vietato dall'issue).
- **Preset**: nessun nuovo stato. Un preset è «attivo» finché `form.from`/`form.to` valgono esattamente il suo intervallo,
  quindi modificare a mano una data lo disattiva da solo. Usano `today` già presente (giorno locale del dispositivo), le
  stesse date che il filtro già converte in istanti locali: la richiesta è identica a quella ottenuta digitando le date
  (verificato nell'e2e). «Ultimi 7 giorni» = oggi − 6 … oggi (7 giorni compreso oggi); «Questo mese» = 1° del mese … oggi.
- **`color-scheme` / `accent-color`** in `stampy.scss`: `color-scheme: light` nel blocco chiaro, e **`color-scheme: dark`
  nel blocco scuro**. Quest'ultimo è necessario: la regola su `:root` ha la stessa specificità di quella di Bootstrap e
  vinceva su di essa, lasciando `light` anche nel tema scuro (me ne sono accorto misurando, non a vista).
- Il testo del filtro resta «Approvate» (`STATUS_FILTER_TEXT`): la nota del 2026-12-01 dice di usare «Confermate» dove
  questa issue scrive «Approvate», ma l'issue non scrive testi nuovi per quella voce e il cambio è di F31 (#120, e
  tocca anche i chip di riga e l'e2e). Non l'ho anticipato.

## Assunzioni e cose da validare

- **Testi nuovi, tutti da confermare:** «Oggi», «Ultimi 7 giorni», «Questo mese» (preset), legend «Esito» (era l'etichetta
  del `select`, stesso testo). «Tutti» e «Tutti i locali» sono quelli di prima.
- **Tocco su un preset già attivo = lo toglie** (svuota Dal e Al), perché è un pulsante con `aria-pressed`. L'issue non lo
  dice: è una mia assunzione; se non lo si vuole, basta togliere il ramo in `applyPreset`.
- Il 1° del mese «Oggi» e «Questo mese» coincidono e risultano premuti insieme (è vero: lo stesso intervallo).
- Dopo mezzanotte con la pagina aperta `today` resta quello di apertura (comportamento già esistente della validazione).
- Un `venueId` nell'URL non presente tra le opzioni mostra il pulsante senza testo finché i locali non arrivano; il
  filtro compare solo con ≥ 2 card, quindi in pratica a elenco già caricato.

## File toccati e test

- Nuovi: `components/ui/AppChoiceGroup.vue`, `components/ui/AppSelect.vue`.
- Modificati: `components/RequestHistory.vue` (due `select` → componenti, riga di preset, `statusOptions`/`venueOptions`/
  `presets`), `styles/components.scss` (sezione «F20», additiva), `styles/stampy.scss` (`color-scheme`, `accent-color`),
  `views/dev/ComponentsDemo.vue` (sezione «Scelta a chip e menu», con voci lunghe), `e2e/history.mjs`.
  Non toccati: `VenueSwitcher`, `AppMenu`, `AppLayout`, `ProfileView`, router, `icons.ts` (la spunta `check` c'era già), backend.
- Test: backend invariato (nessuna modifica): `/verify` 521 ✔ → 521 ✔ (base 488; i +33 vengono da B49, già in `main`). `e2e/history.mjs`: **65 ✔ → 105 ✔** (`select` sostituiti da chip e
  `AppSelect`; nuove sezioni chip, `AppSelect` con Invio/↓/↑/Home/End/lettera/Esc/Tab/clic fuori/focus di ritorno, preset,
  `color-scheme` chiaro e scuro, richiesta del preset identica a quella con date digitate).
- `npm run type-check` e `npm run build` puliti.

## Verifica

- Playwright (Chromium headless) a 360 e 390 px, chiaro e scuro: pannello chiuso/aperto, chip selezionato, `AppSelect`
  aperto (anche con un nome di locale lungo 100 caratteri, a capo, elenco con scorrimento), preset attivo, errore di
  periodo; nessuno scroll orizzontale. Screenshot guardati: 360 chiaro (pannello + preset), 360 scuro (`AppSelect` aperto),
  390 chiaro (errore di periodo), voce lunga a 360.
- Contrasti misurati (WCAG, stessi token in tutti e 4 i casi): testo chip 12,3–15,2:1; testo selezionato 12,3–12,5:1;
  bordo chip e pulsante `AppSelect` contro il pannello 4,9:1 (chiaro e scuro); bordo del chip selezionato 13,8–15,2:1.
  Il preset attivo usa gli stessi token del chip selezionato (non misurato a parte).
- Target: chip ≥ 44 px, preset compatti ≥ 44 px, pulsante `AppSelect` ≥ 52 px, voci ≥ 48 px (asserzioni nell'e2e).
- Anello di focus: uno solo, 3 px (chip: sul chip; `AppSelect`: sull'opzione attiva; il resto: regola globale). Il movimento
  usa le durate `--app-dur-*`, azzerate da `prefers-reduced-motion`; non ho aggiunto animazioni.

**NON verificato:** telefono reale (il picker nativo delle date e l'aspetto di `color-scheme` su Android/iOS), VoiceOver e
TalkBack (i ruoli ARIA sono quelli dell'issue ma l'annuncio vero non è stato ascoltato), Safari/iOS e Firefox (solo
Chromium), `prefers-reduced-motion` provato solo per lettura del CSS, non emulato, tablet e desktop (pannello a 3
colonne: non guardato), il tema scuro del selettore nativo delle date.

## Modifiche proposte ai documenti

### CODEBASE.md
In «Frontend / components» (dopo `components/RequestHistory.vue`):

```
components/ui/AppChoiceGroup.vue  gruppo a scelta singola a chip (F20): `fieldset`+`legend`, radio nativi invisibili sopra il chip, `v-model` stringa, `options: {value,label}[]`; selezionato = riempimento + spunta. Usato per l'Esito dello storico
components/ui/AppSelect.vue      menu personalizzato (F20): pulsante `aria-haspopup="listbox"` + `role="listbox"`; `v-model` stringa, `options`, `label`, `id`; Invio/Spazio/↑/↓ aprono, Home/End/lettera, Esc riporta il focus al pulsante, Tab e clic fuori chiudono. Usato per il Locale dello storico del cliente
```
In «Storico»: il pannello filtri non ha più `<select>`; Esito = `AppChoiceGroup` (`statusOptions`), Locale = `AppSelect`
(`venueOptions`), sopra Dal/Al la riga di preset «Oggi / Ultimi 7 giorni / Questo mese» (derivati da `form.from/to`, giorno
locale del dispositivo). In `stampy.scss`: `color-scheme` chiaro e scuro e `accent-color: var(--app-action)`.
`e2e/history.mjs`: 105 ✔.

Da aggiornare **(proposta, non fatta)**: i mockup tablet/desktop (H01–H05, SH01–SH03) e
`design-review/context/50-responsive-spec.md`, che mostrano ancora Esito e Locale come campi nativi, per chip e menu.

### BACKLOG.md
F20 → `Done` (lo fa `worktree-finish.sh`). I preset del periodo escono da F14 (F14 resta per «Carica altri» vs frecce).

## Lacune emerse e task suggerite

- Nel campo data invalido (`.is-invalid`) il testo della data viene tagliato dall'icona di errore a 360–390 px (es.
  «01/01/2020» → «01/01/202…»): è nel padding di `AppField` e c'era già; proposta: ridurre il padding o nascondere l'icona dei campi `date`.
- Il pannello a 3 colonne su tablet/desktop (F13) non è stato guardato: da vedere quando F13 sarà fatta.
- «Confermate» al posto di «Approvate» nel filtro e nei chip: resta in F31 (#120).

## Problemi di ambiente

- `worktree-start.sh`: `.claude/scripts/project-status.sh: line 20: /usr/bin/python3: Argument list too long`, quindi
  «issue #103 non spostata: fallo a mano». Il worktree è comunque nato correttamente; **l'issue non è stata portata in
  `In Progress`** (non l'ho fatto a mano).
- Il primo avvio di `e2e/history.mjs` è andato in timeout (30 s) sul pulsante «Menu»: era la compilazione a freddo di Vite;
  al secondo avvio la pagina si carica. Un secondo errore dell'e2e era mio (clic sull'etichetta intercettato dal radio
  invisibile: ora i test cliccano il radio).

## Cosa ho capito e cosa no

- Chiaro. L'unica ambiguità è il comportamento del tocco su un preset già attivo (vedi Assunzioni).
- `AGENTS.md` dice di non usare `gh issue close` né impostare `Done`: rispettato. Non ho spostato l'issue in `In Progress`
  perché lo script ha fallito e non so se farlo a mano sia ammesso.
