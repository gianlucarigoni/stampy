# Report: t15 — `customer-area.mjs` a larghezze ≥ 768

- **Issue:** #155
- **Branch:** chore/t15-customer-area-768
- **Data:** 2026-12-11

## Obiettivo

Far girare tutti i check di `customer-area.mjs` anche da 768 px, dove il bottone «Menu» non esiste (riga T15, report F13-3).

## Decisioni e motivazioni

- Larghezza da `E2E_WIDTH`, default 360 (quello di prima); altezza 800 invariata. Un valore non intero ferma lo script.
- Da 768 le voci si leggono e si usano nella barra (`header nav`), sotto 768 nel «Menu», come prima.
- Menu staff da 768: l'elenco atteso è «Coda, Storico locale, Profilo, Impostazioni, Esci» (la barra ha anche «Coda» e mette «Storico locale» a sinistra). Sotto 768 è invariato.
- Etichette da 768 lette con `textContent` (tra 768 e 992 quelle dello staff sono nascoste a vista) e contate solo le voci renderizzate.
- Ai bersagli del controllo ≥ 44 px ho aggiunto `header nav a`: senza, da 768 le voci della barra non sarebbero state misurate. Sotto 768 il selettore non trova nulla.
- Nessun check tolto o indebolito: 93 prima, 93 dopo, a ogni larghezza.

## Assunzioni e cose da validare

- Soglia 768 px = `TABLET_UP` (48em) con carattere di base di 16 px.
- `npm run e2e` lancia lo script solo a 360 (default): le larghezze ≥ 768 vanno chieste a mano.
- Non verificati: tema scuro a vista, dispositivi veri. Nessun difetto dell'app trovato.

## File toccati e test

- File: `stampy-frontend/e2e/customer-area.mjs`, questo report.
- `customer-area.mjs`: 360 (default), 390, 768, 1180: 93 ✔ 0 ✘ ciascuna (più il riscaldamento, 93 ✔ 0 ✘).
- Vitest: nessun test aggiunto o tolto; `verify.sh` 573 ✔ 0 ✘ (base 573 → 573), typecheck pulito.
- `npm run e2e`: giro valido tutto verde, `staff-input` 27, `feedback` 105, `account-delete` 21, `display-name` 16, `profile-cards` 125, `customer-area` 93. **Riscaldamento rosso** (non conta): `profile-cards` «script ran without exceptions», `locator.waitFor: Timeout 30000ms exceeded.` (106 ✔ 1 ✘, la catena si è fermata lì).
- Screenshot (fuori dal repository, nello scratchpad della sessione, `shots/`): `t15-{customer,staff}-{390,1180}.png`, più quelli degli e2e.

## Modifiche proposte ai documenti

### CODEBASE.md
§7, frase su `customer-area.mjs`: aggiungere «Larghezza da `E2E_WIDTH` (default 360); da 768 usa le voci dell'header al posto del «Menu» (T15). Verificato a 360, 390, 768, 1180: 93 ✔».

### BACKLOG.md
Spostare T15 (#155) nel §8 con data 2026-12-11.

## Lacune emerse e task suggerite

Nessuna.

## Problemi di ambiente

- `worktree-start.sh t15 …`: primo tentativo fallito con «✘ un altro avvio è in corso da troppo tempo» (lock tenuto più di 120 s dall'avvio di T16, con altri avvii in parallelo). Atteso il lock e rilanciato: riuscito.
- `gh issue create`: la issue #155 non è entrata da sola nel Project; aggiunta con `gh project item-add`.

## Cosa ho capito e cosa no

Istruzioni chiare. La task parla di «default di oggi» e di «stessi check a 390 e 1180»: il default dello script era 360, non 390; l'ho lasciato 360 e verificato anche 390.
