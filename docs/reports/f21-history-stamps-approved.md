# Report: f21 — F21 — Storico: il filtro Timbri solo con esito Approvate

- **Issue:** #104
- **Branch:** feat/f21-history-stamps-approved (slot 2, per evitare C27 sullo slot 1)
- **Data:** 2026-12-02

## Obiettivo

Nel pannello filtri dello storico (`RequestHistory.vue`) il fieldset «Timbri» (Min/Max) esiste solo con esito «Approvate».
Cambiando esito spariscono valori, chip ed errore dei Timbri, e la query non contiene mai `minStamps`/`maxStamps` con un esito diverso da `approved`.
Solo frontend, nessuna modifica backend.

## Decisioni e motivazioni

1. **Una condizione sola:** `statusHasStamps(status)` (oggi `status === 'approved'`). Con F22 l'esito «Premio» sarà un `|| status === '…'` su quella riga.
2. **`normalize(f)`** toglie `minStamps`/`maxStamps` se l'esito non ha timbri. La usano tre punti:
   - `parseQuery`: i filtri applicati e i chip, quindi anche un URL ricaricato come `?status=expired&minStamps=2`.
   - `toApi`: l'ultima difesa prima della richiesta, così la query non porta mai i Timbri con un esito incompatibile.
   - indirettamente il form, che si riempie da `parseQuery`.
3. **Watcher su `form.status`:** lasciando «Approvate» azzera `form.minStamps`/`form.maxStamps` ed `errors.stamps`/`minStamps`/`maxStamps`.
   Non mostra nessun messaggio. Tornando ad «Approvate» Min e Max sono vuoti.
4. **`v-if`** sul fieldset: con «Tutti», «Non confermate», «Scadute» e «In attesa» non è nel DOM (niente focus né lettura).
5. **`aria-describedby` dei campi Min/Max** punta a `h-stamps-msg` solo quando il messaggio esiste. Prima puntava sempre lì, anche senza messaggio: era un riferimento orfano.
6. **URL non riscritto:** con `?status=expired&minStamps=2` la richiesta e i chip sono normalizzati, ma l'URL resta com'è fino al prossimo cambio di filtro.
   È lo stesso trattamento già riservato ai valori malformati (scartati in silenzio, senza `replace`), e non c'è effetto visibile: il chip «Timbri» non compare e «Filtri · 1» conta solo l'Esito.
   **Alternativa scartata:** un `router.replace` nel watcher della route. Aggiunge una voce di logica di navigazione per un caso raro.
7. **Testi:** resta «Approvate». La nota del 2026-12-01 nella issue chiede di usare già «Confermate» se F21 arriva prima di F31.
   Ho seguito l'istruzione del proprietario per questo giro: «resta Approvate: il cambio è di F31». **Correzione proposta alla issue:** togliere la nota o spostarla in F31.
8. **Test di caratterizzazione backend** (opzionali nella issue): non scritti, perché il proprietario ha deciso nessuna modifica backend in questa task. Restano disponibili come proposta.

## Assunzioni e cose da validare

- Il pannello cresce o cala di una riga (il fieldset Timbri) senza animazione, quindi non serve gestire `prefers-reduced-motion`.
- Tablet/desktop (pannello a 3 colonne, F13): oggi il pannello è a una colonna anche a 768/1280. Verificato solo che non si rompe e che non c'è overflow.
- **Testi nuovi:** nessuno.

## File toccati e test

- `stampy-frontend/src/components/RequestHistory.vue`, `stampy-frontend/e2e/history.mjs`, questo report.
- `docs/reports/f21-screens/`: 6 PNG, Tutti / Approvate con Min 2 / Scadute, a 390 px chiaro e 360 px scuro.
- Backend invariato. `/verify`: 528 → 528 ✔, 0 ✘ (slot 2).
- `npm run type-check` e `npm run build` puliti.
- `e2e/history.mjs`: 118 → **132 ✔, 0 ✘**. Il primo giro si è fermato su due passi dello script stesso, che corretti hanno dato il verde:
  - all'apertura del pannello si aspettava il legend «Timbri» con «Tutti»;
  - dopo un `goto` il pannello è chiuso e serviva riaprirlo.

  Nuova sezione «F21», con questi controlli:
  - con Tutti, Non confermate, Scadute e In attesa il campo non c'è;
  - con Approvate c'è, e senza messaggio non ha `aria-describedby`;
  - Min 2 → `?status=approved&minStamps=2` e chip «Timbri: almeno 2»;
  - → Scadute: campo, chip e valore spariscono, e URL e richiesta non hanno `minStamps`, senza messaggi;
  - → Approvate: Min vuoto;
  - con Min > Max, il passaggio a In attesa toglie l'errore e la lista torna;
  - un URL `?status=expired&minStamps=2&maxStamps=4` produce una richiesta senza Timbri e «Filtri · 1»;
  - un URL `?minStamps=2` senza esito produce una richiesta senza Timbri e nessun chip.

  I passi esistenti che usavano i Timbri con «Tutti» ora scelgono prima «Approvate».
- Altri e2e: `customer-area.mjs` 79 ✔, `account-delete.mjs` 21 ✔, `display-name.mjs` 16 ✔.
- Query di rete osservate a 390 px: `?status=approved` → `?status=approved&minStamps=2` → `?status=expired`.
- Playwright 360/390/768/1280, chiaro e scuro (emulazione): nessun overflow orizzontale.

## Modifiche proposte ai documenti

### CODEBASE.md
- §Storico: «Il fieldset Timbri esiste solo se `statusHasStamps(form.status)` (oggi solo `approved`). `normalize()` toglie i Timbri da form, filtri applicati e query quando l'esito non li ha. Con F22 si aggiunge «Premio» in `statusHasStamps`».
- §7 e2e: `history.mjs` 132 ✔.

### BACKLOG.md
- F21 (#104) in §8, 2026-12-02.
- F22: ricordare di estendere `statusHasStamps`.

## Lacune emerse e task suggerite

- Lo stesso `aria-describedby` sempre presente c'è anche su Dal/Al (`h-period-msg`), fuori scopo. **Proposta:** stessa correzione (`errors.period ? 'h-period-msg' : undefined`).
- Opzionale: riscrivere l'URL normalizzato con `router.replace` (punto 6).

## Problemi di ambiente

- C27 è ancora aperta. Per non finire sullo slot 1 ho tenuto occupata la porta 5174 con un server temporaneo durante `worktree-start.sh`, che ha così assegnato lo slot 2.
  Il server temporaneo è stato fermato subito dopo.
- `worktree-start.sh f21 … 104`: «#104 → In Progress», nessun avviso.

## Cosa ho capito e cosa no

- Tema scuro e telefono reale NON verificati a vista su dispositivo: solo emulazione Chromium e screenshot. Safari/iOS, VoiceOver e TalkBack non verificati.
- La nota sui testi nella issue contraddice l'istruzione del proprietario: ho seguito il proprietario (punto 7).
