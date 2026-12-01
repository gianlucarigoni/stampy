# Report: f17 — F17 — Profilo: matita, modal del nome e pagina Impostazioni

- **Issue:** #95
- **Branch:** feat/f17-profilo-impostazioni
- **Data:** 2026-12-02

## Obiettivo

Separare il Profilo (sola informazione) dalle funzioni dell'account: matita 44×44 nel Profilo, modal «Modifica nome» condiviso
(`EditNameDialog.vue`), nuova pagina `/settings` con «Nome visualizzato» ed «Elimina account», voce «Impostazioni» nel menu. Solo frontend, fuori dal TDD.

## Decisioni e motivazioni

- **Modal nativo `<dialog>`** come `SignOutDialog`; `DisplayNameForm` è invariato. Il form non espone lo stato «in salvataggio», quindi il modal lo legge
  da `aria-busy` sul pulsante di invio per non chiudersi durante il salvataggio (Esc, sfondo e «Annulla» ignorati). Alternativa scartata: far esporre `busy`
  al form (la task lo vuole invariato).
- **Focus di ritorno** gestito dentro `EditNameDialog` (ricorda l'elemento attivo all'apertura e lo ristabilisce alla chiusura): il genitore non deve
  conoscere il trigger; vale per matita e «Cambia nome».
- **«Indietro»**: `settings` entra nell'area Profilo di `profileOrigin` (la pagina d'ingresso si memorizza una volta sola per l'area). Da `settings` si torna
  alla pagina da cui si è entrati nell'area (anche se si è passati dal Profilo con il menu); da `delete-account` si torna a `settings`. `history` torna ancora al Profilo.
- **Icone**: aggiunte `gear` e `pencil-simple` (Phosphor regular, path ufficiali del pacchetto `@phosphor-icons/core`) a `components/ui/icons.ts`;
  copiato anche `gear.svg` in `design-review/mockup/lib/icons/regular/` perché il commento di `icons.ts` indica quella cartella come sorgente
  (`pencil-simple.svg` c'era già).
- **`/dev/components`**: `EditNameDialog` non aggiunto. Dipende da `useAuth` e dalla rete (salva davvero il nome): una demo con dati finti non direbbe nulla di vero.
- **Menu**: «Impostazioni» è sempre l'ultima voce prima di «Esci» (cliente: Profilo · Impostazioni · Esci; membro in un locale: Profilo · «Storico richieste» · Impostazioni · Esci); su `/name` solo «Esci» (invariato).
- **e2e già rotto, non per colpa mia**: in `display-name.mjs` l'ultima sezione cercava il titolo «Le tue richieste», ma la pagina storico dice «Storico richieste» (F12).
  Ho reso l'asserzione indipendente dall'etichetta (`heading level 1`), perché l'etichetta la rivede F24. Nessun cambiamento di comportamento.

## Assunzioni e cose da validare

- **Testi nuovi, da confermare:** «Modifica nome» (aria-label della matita e titolo del modal), «Impostazioni», «Nome visualizzato», «Cambia nome», «Non impostato»
  (oggi irraggiungibile: la guardia impone il nome; resta come ripiego), «Torna alle impostazioni» (sostituisce «Torna al profilo» nei tre punti di `DeleteAccountView`).
- «Annulla» e «Salva» nel modal sono i testi già in uso.
- Il modal chiuso con Esc/sfondo/«Annulla» perde il testo digitato (come da issue); alla riapertura il campo riparte dal nome salvato (verificato in e2e).
- **Non verificato:** telefono reale, screen reader (VoiceOver/TalkBack/NVDA), Safari/iOS (comportamento di `<dialog>`, `100dvh` e tastiera virtuale),
  tablet/desktop (la colonna `narrow` è quella delle altre pagine ma non l'ho aperta a quelle larghezze), contrasti con uno strumento (solo a vista sugli
  screenshot; i token sono quelli del design system). Screenshot guardati a vista: 360 chiaro (Profilo), 360 scuro (modal con errore), 390 scuro (Impostazioni), 360 chiaro (menu staff); gli altri non aperti uno per uno, solo misurati.

## File toccati e test

- Nuovi: `stampy-frontend/src/components/EditNameDialog.vue`, `stampy-frontend/src/views/SettingsView.vue`, `design-review/mockup/lib/icons/regular/gear.svg`.
- Modificati: `src/views/ProfileView.vue` (via form inline, `editingName`/`startEditingName`/`stopEditingName` e sezione di eliminazione), `src/components/AppLayout.vue`,
  `src/router/index.ts`, `src/views/DeleteAccountView.vue` (solo destinazione e testo dei bottoni), `src/styles/customer.scss` (`.profile-head` e `.settings-name`; tolto `.profile-head .btn-link`),
  `src/components/ui/icons.ts`; e2e `customer-area.mjs`, `display-name.mjs`, `account-delete.mjs`.
- e2e nuovi casi: matita 44×44 e Profilo senza form/eliminazione; modal (apri, errore, Esc, «Annulla», sfondo, salva, focus di ritorno, riapertura col nome salvato);
  menu cliente e staff; Impostazioni (cliente e membro); «Indietro» e «Torna alle impostazioni» da `delete-account`.
- Backend non toccato; `/verify`: typecheck pulito, vitest 488 (base) → 521 ✔ / 0 ✘ (i +33 vengono dalle task già in main).
- `npm run type-check` e `npm run build`: puliti. `npm run e2e` (6 script, DB e porte del worktree 5177/3004): 0 ✘ — staff-input 17, feedback 45,
  account-delete 21, display-name 16, profile-cards 14, customer-area 79 (rieseguiti dopo il rebase su main; conteggi di staff-input e profile-cards cambiati per le task entrate in main).
- Playwright a 360 e 390 px, chiaro e scuro, `prefers-reduced-motion: reduce`: 16 controlli ✔ (matita 44×44 a destra sulla stessa riga con nome da 60 caratteri ed email lunga,
  nessuno scroll orizzontale, modal senza animazione, Tab non esce dal modal, Esc ignorato in salvataggio) e screenshot di modal normale/errore/salvataggio,
  Impostazioni cliente e membro, menu cliente e staff.

## Modifiche proposte ai documenti

### CODEBASE.md
- §8 «nome visualizzato»: la modifica avviene dal modal `EditNameDialog` (apribile dalla matita del Profilo e da «Cambia nome» in `/settings`); il Profilo non ha più il form inline.
- §8 «eliminazione dell'account»: il punto d'ingresso è `/settings` («Elimina account»), non il Profilo; «Indietro» e «Torna alle impostazioni» da `delete-account` tornano a `settings`.
- Nuova route `settings` (`SettingsView.vue`, guardie di `profile`); menu: cliente Profilo · Impostazioni · Esci; membro in un locale Profilo · «Storico richieste» · Impostazioni · Esci; su `/name` solo «Esci».
- Icone aggiunte: `gear`, `pencil-simple`.

### BACKLOG.md
- F17 (#95): implementata, in attesa di conferma dei testi nuovi (elenco sopra). Resta a F13 il disegno tablet/desktop di Impostazioni e modal.
- **Proposta, NON fatta:** i mockup `design-review/mockup/tablet|desktop` e `design-review/context/50-responsive-spec.md` non hanno Impostazioni né il modal «Modifica nome»: da aggiungere (F13).

## Lacune emerse e task suggerite

- `display-name.mjs` aveva già l'asserzione obsoleta sul titolo dello storico: quando F24 fissa l'etichetta, gli e2e che la citano vanno allineati.
- `DisplayNameForm` non espone `busy`: il modal lo deduce dal DOM (`aria-busy`). Se serve più robustezza, esporlo con `defineExpose` in una task che possa toccare il form.
- «Non impostato» nelle Impostazioni non è raggiungibile finché la guardia del router impone il nome.

## Problemi di ambiente

- `worktree-start.sh f17 profilo-impostazioni feat 95`: worktree, DB e porte creati, ma lo spostamento della issue su In Progress è fallito:
  `.claude/scripts/project-status.sh: line 20: /usr/bin/python3: Argument list too long` → «⚠ issue #95 non spostata: fallo a mano». Non l'ho spostata a mano:
  la #95 va portata su In Progress dal proprietario, o va corretto lo script (argomento troppo lungo passato a python).
- Un `find /` lanciato per cercare l'icona è andato in timeout e l'ho fermato; l'icona l'ho presa dal pacchetto npm `@phosphor-icons/core` in una cartella temporanea fuori dal repo.

## Cosa ho capito e cosa no

- Istruzioni chiare. Ambiguo solo «Indietro» dalle Impostazioni (alla pagina d'ingresso dell'area, non per forza al Profilo): ho esteso `profileOrigin` come da issue.
- Non ho toccato le card del Profilo, `RequestHistory`, `QueueCard`, `ScanHero`, l'etichetta «Storico richieste», D24, backend.
