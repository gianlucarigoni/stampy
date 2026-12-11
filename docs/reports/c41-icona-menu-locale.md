# Report: c41 — Menu del locale: con un nome lungo l'icona della voce si rimpicciolisce

- **Issue:** #156 (creata in questa task: la voce C41 non aveva una issue)
- **Branch:** fix/c41-icona-menu-locale
- **Data:** 2026-12-11

## Obiettivo

Voce C41 (P4, solo frontend): nel menu del locale l'icona della voce non deve rimpicciolirsi con un nome lungo.

## Decisioni e motivazioni

- Aggiunto `.venue-menu .app-icon { flex: none; }` nello stile di `VenueSwitcher.vue`, come le altre liste
  (`#app-menu`, `.app-select-option`). La regola copre tutte le icone del menu, anche «Tutti i locali».
- La freccia del chip (`.venue-chip .app-icon`) ha lo stesso difetto ma non è una voce di menu e la task vieta altre
  modifiche a `VenueSwitcher`: non toccata (vedi sotto).

## Assunzioni e cose da validare

- Verificato solo con Chromium di Playwright; non su un telefono vero.

## File toccati e test

- File: `stampy-frontend/src/components/VenueSwitcher.vue`.
- Test: nessuno aggiunto o tolto (frontend, escluso dal TDD); suite backend 580 → 580.
- Riproduzione con uno script usa e getta (fuori dal repository), nome di 85 caratteri, larghezza dell'icona della voce:

  | Larghezza (chiaro e scuro) | Prima | Dopo |
  |---|---|---|
  | 360 | 8 px su 22 | 22 px |
  | 1280 | 9,9 px su 22 | 22 px |

- Screenshot in `stampy-frontend/e2e/shots/` del worktree (cancellati con il worktree):
  `c41-{prima,dopo}-{360,1280}-{light,dark}.png`. Guardati a vista: prima 360 chiaro, dopo 360 chiaro, dopo 1280 scuro;
  per gli altri valgono le misure.
- `npm run type-check` e `npm run build`: puliti.
- `npm run e2e` con `E2E_APP_URL=http://localhost:5176`: exit 0 al primo giro (27, 105, 21, 16, 125, 93 ✔; 0 ✘).

## Modifiche proposte ai documenti

### CODEBASE.md

Nessuna.

### BACKLOG.md

- Spostare C41 in §8: «2026-12-11 — C41 chiusa: `flex: none` sulle icone del menu del locale (#156)».
- Nuova voce proposta (ID da assegnare), `TODO`, P4, solo frontend: «**Chip del locale: con un nome lungo la freccia si
  rimpicciolisce**: a `.venue-chip .app-icon` manca `flex: none` (misurato 7,6 px su 18 a 360, 7 px a 1280)».

## Lacune emerse e task suggerite

- La freccia del chip, sopra. Nelle altre voci di menu non ho trovato il difetto: `#app-menu` e le opzioni di
  `AppSelect` hanno già `flex: none`.

## Problemi di ambiente

- Il primo lancio dello script di riproduzione era senza `E2E_APP_URL`: ha puntato a `localhost:5173` (default di
  `e2e/lib.mjs`), che non è la porta del worktree, ed è arrivato solo alla pagina di login. Le fixture sono state
  scritte e ripulite nel database del worktree. Risolto impostando la variabile. Il default 5173 è un trabocchetto per
  gli script e2e lanciati da un worktree.

## Cosa ho capito e cosa no

Nessun dubbio rimasto.
