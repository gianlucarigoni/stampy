# Report: f53 — F53 — Badge Google Wallet grande come gli altri pulsanti

- **Issue:** #153
- **Branch:** feat/f53-badge-wallet-grande
- **Data:** 2026-12-11

## Obiettivo

Il badge «Aggiungi a Google Wallet» segue la larghezza della colonna dei pulsanti (Visita e card del Profilo), non è più fisso a 306×48. Solo frontend, fuori dal TDD.

## Decisioni e motivazioni

- Larghezza 100% della colonna, altezza in proporzione (319/50), tetto 64 px di altezza (408,3 di larghezza), centrato quando la colonna è più larga. Tetto approvato dal proprietario sugli screenshot (2026-12-11).
- Card del Profilo: margine laterale del retro ridotto da 16 a 8 px (restano gli 8 px liberi del link). A 360 px il badge era alto 46,4 px (anche con F48, non 48 come scritto in BACKLOG), sotto il minimo di 48 dp; ora 48,9. Scartato: togliere il padding del link (sono gli 8 px liberi richiesti da Google).
- Spazio riservato prima dell'SVG (F42): `width: 100%` + `aspect-ratio`.

Linee guida lette il 2026-12-11 (https://developers.google.com/wallet/retail/loyalty-cards/resources/brand-guidelines): minimo 48 dp, 8 dp liberi, non più piccolo degli altri pulsanti, proporzioni fisse, non ricolorare né modificare; nessun massimo indicato. La data di ultimo aggiornamento della pagina non è stata rilevata.

## Misure (px, Chromium; chiaro e scuro identici)

| Larghezza | Visita: badge | Visita: «Richiedi il timbro» | Card Profilo: badge |
|---|---|---|---|
| 360 | 310×48,6 | 310×52 | 312×48,9 |
| 390 | 340×53,3 | 340×52 | 342×53,6 |
| 768 | 408,3×64 | 462×52 | 408,3×64 |
| 1280 | 408,3×64 | 462×52 | 408,3×64 |

Con l'SVG bloccato le misure del badge nella Visita sono identiche (nessuno spostamento).

## Assunzioni e cose da validare

- Telefono vero **non verificato**.
- Sotto 332 px di colonna (a 360 px) il badge è più basso del pulsante (48,6 contro 52) ma largo uguale. Sotto circa 355 px di schermo scende anche sotto i 48 px (non misurato, calcolato).
- Da 768 il badge è più stretto del pulsante (408 contro 462) e più alto (64 contro 52).
- Eventuale esito della revisione di Google (V13).
- Lo scheletro della Visita ha ancora righe da 52 px: non modificato.

## File toccati e test

- File: `stampy-frontend/src/styles/customer.scss`, `components/GoogleWalletButton.vue`, `components/BrandCard.vue` (classe `wallet-button-center` rimossa), `e2e/customer-area.mjs` (solo un commento).
- Test: nessuno aggiunto o tolto da F53; suite 580 ✔ → 580 ✔ (all'avvio la base era 573: i 7 in più arrivano da `main`, B53; ora la base è 580).
- `type-check` e `build` puliti. `npm run e2e`: riscaldamento verde, giro successivo verde (27, 105, 21, 16, 125, 93 ✔, 0 ✘). Dopo il margine della card rilanciati `profile-cards` (125 ✔) e `customer-area` (93 ✔) e `type-check`.
- Screenshot in `stampy-frontend/e2e/shots/`: `f53-{visit,profile}-{360,390,768,1280}-{light,dark}.png`.

## Dopo il rebase su `main` (T15, F51/F52, B53)

Conflitto nella riapplicazione dell'autostash in `e2e/customer-area.mjs` (riga `TARGETS` di T15 e commento di F53): risolto con l'ok del proprietario tenendo la riga di `main` e il commento nuovo. Rilanciati `/verify` (580 ✔, 0 ✘), `type-check`, `build`, `npm run e2e` (riscaldamento e giro contato verdi), `customer-area` con `E2E_WIDTH=768` (93 ✔) e le misure (identiche alla tabella).

Secondo rebase (docs-sync e T16, nessun codice dell'app cambiato): `/verify` e `type-check` rifatti, e2e non ripetuti.

## Modifiche proposte ai documenti

### CODEBASE.md
§8, riga «toccare la card del Profilo»: sostituire «il badge Wallet è 306×48 a ogni larghezza (F48; F53 lo cambierà)» con «il badge Wallet è largo quanto la colonna, altezza in proporzione, tetto 408×64 (F53), senza riquadro; regole in `.wallet-button` e `.brand-card-wallet`».

### BACKLOG.md
F53 nel §8 con la data. V13: «Dal 2026-12-11 (F53) badge largo quanto la colonna, tetto 408×64; resta l'eventuale esito della revisione di Google».

## Lacune emerse e task suggerite

Nessuna.

## Problemi di ambiente

Il primo comando con due giri di e2e ha superato i 600 s ed è finito in background; entrambi i giri sono terminati con exit 0. Il conflitto sull'autostash è descritto sopra.

## Cosa ho capito e cosa no

Nessun punto ambiguo.
