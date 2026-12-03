# Report: f25 — F25 — Storico: flag «Gestita da me» (staff)

- **Issue:** #113 (F25); nella stessa task **F34** (`aria-describedby` orfano su Dal/Al, riga F34 di `BACKLOG.md`, nessuna issue)
- **Branch:** feat/f25-flag-gestita-da-me
- **Data:** 2026-12-03

## Obiettivo

Nello storico del locale, per il ruolo `staff` di un locale con più di un membro (`memberCount > 1`, B50), un interruttore
«Gestita da me» che invia `handledByMe=true`, con chip, URL, conteggio dei filtri, «Correggi i filtri», reset al cambio di
locale e stato vuoto dedicato. Mai per owner e cliente. In più F34: `aria-describedby` di `h-from`/`h-to` solo quando il
messaggio del Periodo esiste. Solo frontend, fuori dal TDD.

## Decisioni e motivazioni

1. **Componente nuovo `AppSwitch`** (`components/ui/AppSwitch.vue`, stili in coda a `components.scss`, sezione nuova in
   `ComponentsDemo`). Nessun componente esistente bastava: `AppChip` è uno `span` non interattivo, `AppChoiceGroup` era a scelta
   singola tra radio (e C28 l'ha poi eliminato). È un `<input type="checkbox" role="switch">` nativo, invisibile e steso su tutta la riga (≥ 48 px, la
   stessa tecnica del vecchio `.app-choice-input`), con `<label for>`: si tocca ovunque sulla riga, Spazio funziona da tastiera, lo stato lo annuncia il
   lettore di schermo. Spento = binario `surface` con bordo `field` 2 px (≥ 3:1, 21 §3); acceso = binario `action` **e** una
   spunta nel pomello (mai solo colore); anello di focus `ring` 3 px sul binario; hover solo con puntatore preciso.
   Scartati: chip selezionabile (`aria-pressed`), perché l'issue chiede un interruttore; `.form-switch` di Bootstrap, perché
   piccolo (≈ 2 em) e fuori dallo stile Stampy.
2. **Chi lo vede**: lo decide `StaffHistoryView` con `GET /venues/mine` (ruolo e `memberCount` del locale del path) e lo passa a
   `RequestHistory` come prop `handledByMeAllowed` (`true` / `false` / `undefined` finché non si sa). `AppLayout` non è stato
   toccato (F13-1 in corso), quindi c'è **una chiamata in più** a `/venues/mine` sullo storico dello staff.
   Mentre il valore non è noto, un `handledByMe=true` nell'URL resta valido (chip e richiesta): niente attesa prima della prima
   pagina. Se poi risulta `false` (owner, membro unico) il parametro viene tolto con `router.replace`, che ricarica senza filtro.
   Se `/venues/mine` fallisce l'interruttore non compare e il resto funziona (un `handledByMe` già nell'URL resta col suo chip,
   rimovibile).
3. **Il flag è un campo dei filtri come gli altri** (`Filters.handledByMe`, `''` o `'true'`): così URL (`?handledByMe=true`),
   chip «Gestita da me», «Filtri · N», «Azzera», «Azzera filtri», avanti/indietro, «Carica altri» e «Correggi i filtri» lo
   trattano senza codice a parte. Solo il valore `true` viene letto dall'URL (`handledByMe=false` è scartato, come `reward`);
   il cliente non lo legge mai (B50 gli risponderebbe `400`).
4. **Cambio di locale**: il link del `VenueSwitcher` porta allo storico dell'altro locale senza query e `RouterView` è
   `:key="route.path"`: il componente si rimonta e il flag è spento. Nessun codice in più.
5. **Stato vuoto**: con il flag acceso il testo è «Nessuna richiesta gestita da te con questi filtri.» (ha la precedenza su
   quello di «Premio»), titolo «Nessun risultato» e «Azzera filtri» come gli altri. Ho aggiunto il punto finale, come gli altri
   testi dello stato vuoto.
6. **F34**: `h-from`/`h-to` hanno `:aria-describedby="errors.period ? 'h-period-msg' : undefined"`, come i Timbri in F21.
   La parte facoltativa della voce (riscrivere con `router.replace` un URL normalizzato) **non** l'ho fatta: fuori dallo scopo.
7. **F39-9, posto del flag: scelta del proprietario (2026-12-03) = variante A**, mostrata con la variante B a 360/390 px:
   - **A (raccomandata e scelta)**: subito sotto Esito, prima di Timbri e Periodo. Ordine Esito → Gestita da me → (Timbri) → Periodo,
     lo stesso dei mockup: nel pannello tablet a 2 colonne occupa la cella accanto a Esito (dove il cliente ha «Locale»: i
     due non coesistono mai, il cliente non ha il flag e lo staff non ha Locale), nella barra da 992 viene subito dopo Esito.
     Sta sopra la piega anche col pannello aperto e Timbri visibili.
   - **B**: in fondo al pannello, dopo Periodo, separato da una linea. Tiene insieme «cosa/quando» e mette a parte «chi»;
     però sul tablet finirebbe in una riga intera da solo e nella barra da 992 in coda dopo Periodo/Azzera (fuori dai mockup),
     e al telefono con Timbri aperti scende sotto la piega.

## Assunzioni e cose da validare

- **Testi da confermare**: «Gestita da me» (interruttore e chip), «Nessuna richiesta gestita da te con questi filtri.».
- Il pomello spento usa il colore `field` (non `text-2`): contrasto con il fondo `surface` del binario come il bordo dei campi;
  da confermare a vista su un telefono vero.
- Le scadute non compaiono col flag (B50): nessun avviso con «Scadute» + flag (0 righe), come dice l'issue.
- Non verificati: tablet e desktop (F13-4), telefono vero, Safari/iOS, screen reader reale. Il tema scuro è verificato solo
  sugli screenshot Playwright (forzando `data-bs-theme`).

## File toccati e test

- File: `stampy-frontend/src/components/ui/AppSwitch.vue` (nuovo), `src/components/RequestHistory.vue`,
  `src/views/StaffHistoryView.vue`, `src/api/endpoints.ts` (`MemberVenue.memberCount`, `HistoryFilters.handledByMe`),
  `src/styles/components.scss` (solo aggiunte in coda: `.app-switch*`), `src/views/dev/ComponentsDemo.vue`, `e2e/history.mjs`.
- Backend non toccato: suite Vitest invariata (543, nessun test aggiunto o tolto).
- `npm run type-check` pulito, `npm run build` pulito.
- `e2e/history.mjs`: **171 → 204 ✔** (33 check nuovi: 1 a «membro unico», 3 F34, 25 F25 staff con 2 membri, 4 owner/membro
  unico a 390/cliente). Lanciato da solo con `E2E_APP_URL=http://localhost:5174`: riscaldamento 204 ✔ 0 ✘, giro che conta
  204 ✔ 0 ✘. Copre: flag assente con 1 membro, presente con 2, assente per l'owner e per il cliente; query esatta
  `?handledByMe=true`, AND con Esito e Timbri, «Carica altri» col cursore; chip, «Filtri · N», «Azzera filtri», avanti/indietro,
  ricarica; «Correggi i filtri» col flag acceso; reset al cambio di locale dall'header; `handledByMe=false` ignorato;
  `handledByMe=true` tolto dall'URL per owner e membro unico; target ≥ 44 px, Spazio da tastiera, anello 3 px; nessun 4xx/5xx.
- `npm run e2e`: staff-input 17, feedback 61, account-delete 21, display-name 16, profile-cards 125, customer-area 93 ✔, 0 ✘
  al primo giro.
- **Dopo il rebase** su `origin/main` (C33, C28): `npm run type-check` e `npm run build` puliti; `history.mjs` 204 ✔ 0 ✘;
  `npm run e2e` 17 / 61 / 21 / 16 / 125 / 93 ✔, 0 ✘. Nessun giro rosso in tutta la task, riscaldamento compreso.
- Screenshot in `stampy-frontend/e2e/shots/` (ignorata da git): `f25-m1-360-light.png`, `f25-m1-390-dark.png` (1 membro,
  niente flag), `f25-var-{a,b}-{360,390}-{light,dark}-on.png` (2 membri, flag acceso), `f25-var-{a,b}-390-light.png` (spento).
- Richiesta di rete verificata nell'e2e: `GET /venues/:id/requests/history?handledByMe=true` (e `?status=approved&handledByMe=true`).

## Modifiche proposte ai documenti

### CODEBASE.md

In §3 frontend, riga di `views/StaffHistoryView.vue`, aggiungere:
> ; chiama anche `GET /venues/mine` per sapere se offrire «Gestita da me» (F25: ruolo `staff` e `memberCount > 1`) e lo passa a `RequestHistory` come `handledByMeAllowed`

Elenco di `components/ui/`: aggiungere
> `AppSwitch.vue` interruttore (F25): checkbox nativa `role="switch"` stesa su tutta la riga (≥ 48 px), acceso = binario `action` + spunta nel pomello; stili `.app-switch*` in `components.scss`; in `ComponentsDemo`

Nel paragrafo «Storico», sostituire la frase su B50 con:
> **F25 (#113, 2026-12-03):** per lo **staff** di un locale con più di un membro (`memberCount > 1` da `GET /venues/mine`, letto da `StaffHistoryView`; mai per l'owner, che avrà F26, né per il cliente) il pannello ha, subito sotto Esito, l'interruttore «Gestita da me» (`AppSwitch`, `id="h-mine"`). È il campo `handledByMe` dei filtri (`''`/`'true'`): acceso → `?handledByMe=true` in URL e richiesta (B50), chip «Gestita da me», conta in «Filtri · N», si azzera con «Azzera»; dall'URL si legge solo `true` e solo per lo staff; se il flag non è offerto (owner, membro unico) un `handledByMe` nell'URL è tolto con `router.replace`. Cambiando locale dall'header il flag si spegne (rimontaggio). Stato vuoto col flag: «Nessuna richiesta gestita da te con questi filtri.». **F34:** anche Dal/Al hanno `aria-describedby="h-period-msg"` solo quando il messaggio esiste.

E togliere «(Dal/Al puntano ancora sempre a `h-period-msg`)» dalla frase di F21.

Riga «toccare lo storico» del §8: aggiungere `views/StaffHistoryView.vue` (`handledByMeAllowed`) e `components/ui/AppSwitch.vue`.

### BACKLOG.md

- F25 (#113) e F34 nel §8 con la data 2026-12-03:
  > **F25 (#113) chiusa: flag «Gestita da me» nello storico dello staff** (solo frontend). Interruttore nuovo `AppSwitch` subito sotto Esito (F39-9 decisa: variante A, sotto Esito; nel pannello tablet nella cella accanto a Esito, nella barra da 992 subito dopo Esito), solo per `staff` con `memberCount > 1`; `handledByMe=true` in URL e richiesta, chip, conteggio, «Azzera», avanti/indietro, spento al cambio di locale; stato vuoto «Nessuna richiesta gestita da te con questi filtri.» (testi da confermare). **F34 chiusa** insieme (`aria-describedby` di Dal/Al solo col messaggio; la riscrittura facoltativa dell'URL normalizzato non è stata fatta). `history.mjs` 171 → 204 ✔. Non verificati: tablet/desktop (F13-4), telefono vero, screen reader.
- In F13: F39-9 decisa, variante A (togliere dalla lista dei `TO-DECIDE`; in `50-responsive-spec.md` §0.4 il segnaposto diventa la posizione definitiva, da riportare in F13-4).

## Lacune emerse e task suggerite

- **Una chiamata in più a `/venues/mine`** sullo storico dello staff (la fa già `AppLayout`). Proposta per F13-1 o dopo: esporre
  le membership caricate dall'header (provide/inject o un piccolo composable condiviso) e riusarle qui.
- **Fixture e2e**: `seedRequests` scrive `resolved_by` anche sulle `expired`, mentre la scadenza lazy reale non lo scrive mai;
  col flag una «scaduta» di fixture risulta «gestita». Nei check ho usato il conteggio dal DB e «In attesa» per lo stato vuoto.
  Proposta: `resolved_by` `NULL` per `expired` in `seedRequests` (verificare che nessun altro e2e ne dipenda).
- A 360 px il codice della card (11 caratteri) a volte va a capo nella riga dello storico quando il chip è largo (visto negli
  screenshot, preesistente): da guardare con F13-4.

## Problemi di ambiente

- `worktree-start.sh` ha creato worktree, DB `stampy_wt_f25` e porte 3001/5174 senza avvisi; #113 → In Progress.
- `git rebase --autostash origin/main`: il rebase è riuscito, ma rimettendo lo stash c'è stato un conflitto in
  `src/views/dev/ComponentsDemo.vue`. C28 aveva tolto `choice` e `choiceOptions` della demo di `AppChoiceGroup`, e io avevo
  aggiunto `const mine = ref(false)` lì accanto. Mi sono fermato e l'ho detto al proprietario, che ha autorizzato la
  risoluzione: tenuta la versione di `main` più la sola riga `mine`, poi `git stash drop`. Rifatte tutte le verifiche (sopra).

## Cosa ho capito e cosa no

- «Incluso nelle "Correggi i filtri"» l'ho letto come: con filtri non validi il flag mantiene il suo stato e torna nella
  richiesta appena i filtri sono corretti (verificato nell'e2e).
- Il pannello tablet a 2 colonne e la barra da 992 sono di F13-4: qui ho solo scelto una posizione che vi si adatta.
