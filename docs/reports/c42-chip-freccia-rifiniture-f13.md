# Report: c42 — chip-freccia-rifiniture-f13

- **Issue:** nessuna (controllato con `gh issue list --state all`)
- **Branch:** fix/c42-chip-freccia-rifiniture-f13
- **Data:** 2026-12-11

## Obiettivo

C42 (freccia del chip del locale che si rimpicciolisce) e tre dei quattro punti di C40 (rifiniture UI emerse con F13). Solo frontend.

## Decisioni e motivazioni

Tutti i difetti sono stati riprodotti prima della correzione (Chromium, 360 e 1280, chiaro e scuro).

| Punto | Prima | Correzione | Dopo |
|---|---|---|---|
| C42 | freccia larga 12,8 px (360) e 11,8 px (1280) su 18 | `flex: none` a `.venue-chip .app-icon` | 18 × 18 |
| C40, ramo d'errore di `/r/:id` | 32 px tra avviso e «Riprova» | `mb-0` sull'avviso (il `gap` di `.page-stack` basta) | 16 px |
| C40, `.app-chip` | altezza fissa 32 px anche quando il contenuto cresce | `min-height: 2rem` | cresce a 45 px (testo 200% + interlinea 1,5) |
| C40, `QueueOutcome` | codice `XFB6HRD7` | componente `CodeText` | `XFB6-HRD7` |

- **«Doppio spazio tra gli avvisi»:** nel ramo d'errore c'è un solo avviso; il doppio spazio è tra l'avviso e il bottone «Riprova».
- **`.app-chip`:** con il **solo** testo al 200% (interlinea 1) l'altezza resta 32 px prima e dopo: il testo da 26 px sta esattamente nei 26 px interni, e lo scarto `scroll=29/26` (metriche dei glifi) c'è in entrambi i casi senza taglio visibile. La differenza si vede quando cresce anche l'interlinea (spaziatura del testo, WCAG 1.4.12): prima il contenuto usciva (`33/26`, misurato sul primo chip), dopo il chip cresce. In vista normale tutti i chip misurati restano 32 px.
- **`QueueOutcome`:** il trattino è disegnato dal CSS, quindi il testo copiato e letto resta senza trattino. `CodeText` è reso `inline` e col colore dell'avviso (come `flex`, `innerText` spezzerebbe il codice, che l'e2e di ancoraggio cerca intero). Le etichette «Chiudi {codice}» non cambiano.
- A 360 la riga «Rifiutata … · nessun timbro» ora può andare a capo prima di «timbro» (il codice col trattino è un po' più largo). Il codice non si spezza.

## Assunzioni e cose da validare

- Verificato solo con Chromium, non su un telefono vero né con lettore di schermo.
- «Testo ingrandito al 200%» simulato raddoppiando il `font-size` calcolato di ogni elemento (non lo zoom del browser, che scala anche le altezze).
- Il ramo d'errore è stato provocato intercettando la richiesta con una risposta 403.

## File toccati e test

- File: `VenueSwitcher.vue`, `CustomerRequestView.vue`, `styles/components.scss`, `QueueOutcome.vue`.
- Test: nessuno aggiunto (il frontend è escluso dal TDD); suite backend non toccata.
- `npm run type-check` e `npm run build`: puliti.
- `npm run e2e` (`E2E_APP_URL` del worktree): riscaldamento e giro valido entrambi verdi, 387 ✔ 0 ✘ ciascuno.
- Screenshot in `stampy-frontend/e2e/shots/` (ignorata da git): `c42-chip-{prima,dopo}-{360,1280}-{light,dark}.png`, `c40-{errore,esiti,coda-chip,chip,chip200,galleria200,interlinea}-{prima,dopo}-{360,1280}-{light,dark}.png`.
- `RequestHistory.vue` e i suoi stili non toccati (F26 in parallelo).

## Modifiche proposte ai documenti

### CODEBASE.md
Nessuna.

### BACKLOG.md
- C42 → §8 con data 2026-12-11: «**C42 chiusa: la freccia del chip del locale non si rimpicciolisce più** (solo frontend). Verificata con Chromium.»
- C40 resta `TODO`, riscritta così: «**Rifinitura UI emersa con F13** (P4): righe cliente a 360 con chevron, nomi di locale lunghi su 2-3 righe.» Gli altri tre punti (errore di `/r/:id`, `.app-chip`, trattino in `QueueOutcome`) sono fatti.

## Lacune emerse e task suggerite

- In `QueueCard.vue` il codice è ancora senza trattino negli stati «annulla» (`Confermo… · invio tra N s`) e «Invio…» (non provati a schermo, letti nel codice). Fuori dallo scopo: da aggiungere a C40 se lo si vuole uniforme.

## Problemi di ambiente

- Primo `npm run dev`: l'API è caduta con «Connection terminated due to connection timeout» mentre il database era su e rispondeva; al riavvio è partita. Causa non indagata.

## Cosa ho capito e cosa no

Istruzioni chiare. L'unica ambiguità è la formulazione «doppio spazio tra gli avvisi» (vedi Decisioni).
