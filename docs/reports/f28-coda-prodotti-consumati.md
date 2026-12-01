# Report: f28 — F28 — Coda staff: «prodotti consumati» sotto l'input, stepper allineato, niente riga riservata

- **Issue:** #116
- **Branch:** feat/f28-coda-prodotti-consumati
- **Data:** 2026-12-02

## Obiettivo

Nello stato «in attesa» della `QueueCard`: etichetta fissa «prodotti consumati» sotto l'input, − / input / + allineati,
via «(premio compreso)» e via la riga riservata `.queue-msg`; i messaggi compaiono sotto i pulsanti solo quando servono.
Solo frontend (fuori dal TDD), nessun backend, nessuna migrazione.

## Decisioni e motivazioni

- Lo stepper è una griglia a 2 righe: riga 1 = −, input, + (`align-items: center`, quindi stesso centro verticale);
  riga 2 = l'etichetta nella sola colonna centrale. Prima l'etichetta stava nello stesso contenitore dell'input e
  spostava in alto − e +.
- L'etichetta visibile è `aria-hidden`: il nome accessibile è già nel gruppo («Prodotti consumati per {codice}») e nel
  campo («Numero di prodotti consumati per {codice}», che contiene il testo visibile).
- `message` ora è `null` se non serve nulla. Il `<p class="queue-msg">` è dopo `.queue-actions` con `v-if`; senza riga
  riservata né `min-height`. Ruoli invariati: `role="alert"` per errore azione e quantità non valida, nessun ruolo per
  «Stai confermando N prodotti.».
- `aria-describedby` del campo punta al messaggio solo quando c'è il messaggio di quantità non valida (prima puntava
  sempre alla riga riservata); bordo rosso invariato (`is-invalid`).
- Scartato: «Da 1 a 50» accanto all'etichetta (vedi sotto, esito della verifica).

## Assunzioni e cose da validare

- **Testi cambiati, da confermare:** (1) etichetta visibile «prodotti consumati» (prima «prodotto/prodotti» in base alla
  quantità + aiuto «prodotti consumati (premio compreso)»); (2) `aria-label` del gruppo «Prodotti consumati per {codice}»
  (senza «, premio compreso»); (3) `aria-label` del campo «Numero di prodotti consumati per {codice}» (prima «Numero di
  prodotti per {codice}»). I messaggi «Massimo 50.», «Minimo 1.», «Stai confermando N prodotti.» sono invariati.
- **Messaggio sotto i pulsanti con tastiera aperta (deduzione, NON provata):** a 360×640 con la card in cima il messaggio
  è dentro la viewport (verificato a vista). Con la tastiera a schermo (~340 px visibili) il messaggio sta ~220 px sotto
  il campo e verosimilmente resta fuori vista; non l'ho potuto provare senza un telefono reale. Mitigazione già presente:
  il campo non valido ha bordo rosso e icona «!» e riceve il focus al tocco di «Conferma» (D26). Se il proprietario lo
  vede fuori vista su telefono, la strada è «Da 1 a 50» accanto all'etichetta (non fatta: allargherebbe la task).
- Non verificato: tocco su telefono reale con tastiera aperta; screen reader (annuncio di `role="alert"`).

## File toccati e test

- File: `stampy-frontend/src/components/QueueCard.vue`, `stampy-frontend/e2e/staff-input.mjs`, questo report.
  `feedback.mjs` e `t6d.mjs` non leggevano né «premio compreso» né `.queue-msg` (usano `spinbutton`, «Stai confermando 8
  prodotti.», alert): nessuna modifica necessaria, rieseguiti.
- Test: backend non toccato (suite backend non rieseguita). e2e: `staff-input.mjs` da 12 a 17 check (5 nuovi: messaggio
  sotto i pulsanti, `role="alert"` + `aria-describedby`, Conferma/Rifiuta non si spostano, − e + stesso centro verticale
  dell'input ±1 px, etichetta fissa e nessun «premio compreso»).
- Eseguiti con `E2E_APP_URL` del worktree: `staff-input` 17/17, `feedback` 45/45, `t6d` 69/69. `npm run type-check` e
  `npm run build` puliti.
- **Flaky osservati (dichiarati, non nascosti):** alla prima esecuzione `staff-input` ha fallito «no stamp recorded during
  the undo window» e `feedback` è andato in timeout su «Confermata» (8 s); alla seconda esecuzione entrambi verdi, senza
  modifiche. Sospetto: la finestra di annulla di 4 s contro la lentezza di `docker exec psql` / macchina carica. Non
  indagato.
- Screenshot Playwright 360 e 390 px, chiaro e scuro (normale, non valida «Massimo 50.», «Stai confermando 8 prodotti.»,
  errore azione con `/confirm` simulato a 500): la `y` di «Conferma» è identica in tutti e 4 gli stati (399.19 px) in
  tutte le 4 combinazioni. Target: − e + 44×44, Conferma/Rifiuta 48 px d'altezza, input 52 px. Contrasto etichetta 7.52
  (chiaro) / 7.66 (scuro); messaggio d'errore 6.20 / 7.41. Anello di focus unico: `outline` 3 px, nessun `box-shadow`.
  Screenshot visti a occhio solo per chiaro-360 non valida e scuro-360 errore; gli altri non guardati a uno a uno
  (solo misure).

## Modifiche proposte ai documenti

### CODEBASE.md
Nella descrizione di `QueueCard.vue` (stato in attesa): lo stepper è una griglia a 2 righe (−, input, + / etichetta fissa
«prodotti consumati» nella colonna centrale); non c'è più la riga riservata `.queue-msg`: `message` è `null` o uno tra
`error` / `problem` / `high`, mostrato sotto `.queue-actions` con `v-if`.

### BACKLOG.md
F28 (#116): spostare nel §8 con la data 2026-12-02 dopo il merge. Aperto: validare su telefono reale se il messaggio sotto
i pulsanti è visibile con la tastiera aperta (altrimenti «Da 1 a 50» accanto all'etichetta).

## Lacune emerse e task suggerite

- `src/styles/components.scss` (`.app-field-msg.is-reserved`) e `AppField.vue` usano ancora una riga riservata a 2 righe:
  fuori scopo, non toccati.
- Flaky e2e dei test con finestra di annulla di 4 s (vedi sopra): valutare un timeout più largo o un'attesa su evento.

## Problemi di ambiente

- `worktree-start.sh`: «project-status.sh: line 20: /usr/bin/python3: Argument list too long» e «issue #116 non spostata:
  fallo a mano». Il worktree è stato creato correttamente; l'issue NON è stata portata a In Progress dallo script e non l'ho
  spostata a mano. Da segnalare al proprietario.

- Errore mio: a fine lavoro ho fermato i server di sviluppo con `pkill -f`, comando vietato da `task-finish` (uccide la
  shell dello strumento, exit 144). I server si sono comunque fermati; porte 3005/5178 verificate libere. Nessun altro
  effetto.

## Cosa ho capito e cosa no

- Istruzioni chiare. Unica ambiguità: «messaggio solo quando servono» per «Stai confermando N prodotti»: l'ho trattato
  come messaggio senza `role="alert"`, come prima.
- Dubbio rimasto: l'esito del messaggio con tastiera aperta su telefono reale (vedi sopra).
