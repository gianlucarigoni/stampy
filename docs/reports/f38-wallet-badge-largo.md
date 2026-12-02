# Report: f38 — wallet-badge-largo

- **Issue:** nessuna (richiesta diretta del proprietario; ID F38 scelto come primo libero in `BACKLOG.md` e tra le issue)
- **Branch:** fix/f38-wallet-badge-largo
- **Data:** 2026-12-02

## Obiettivo

Su mobile il badge ufficiale «Aggiungi a Google Wallet» (retro della card del Profilo e passo del Wallet in Visita) usciva
molto più stretto che su tablet/desktop: sotto i 380 px di viewport `GoogleWalletButton.vue` passava all'SVG condensed
(199×55, rapporto ≈3,6) invece di quello largo (319×50, rapporto ≈6,4). Il proprietario vuole le stesse proporzioni su
ogni dispositivo.

## Decisioni e motivazioni

- **Sempre il badge largo**: tolto il `<picture>` con la `<source media="(min-width: 380px)">`; resta un solo `<img>` con
  `add-to-google-wallet-it.svg`. Scartato: tenere il condensed sotto una soglia più bassa (il proprietario vuole la stessa
  forma ovunque).
- **Ridimensionamento proporzionale**: in `.wallet-button img` `height: 48px` fisso diventa `height: auto; max-height: 48px`
  (con `width: auto; max-width: 100%`). Con un'altezza fissa e `max-width: 100%` il badge, su schermi molto stretti, si
  sarebbe schiacciato; così si rimpicciolisce intero e non si deforma mai.
- Il cambio vale per entrambi gli usi del componente (`BrandCard` e `CustomerVisitView`): coerente con la richiesta.

## Assunzioni e cose da validare

- Misurato con una pagina di prova con le stesse regole CSS (Playwright, iframe di varie larghezze): 280 px → 240×37,6;
  320 px → 280×43,9; da 360 px in su → 306×48; rapporto sempre 6,38. Il proprietario ha guardato l'app nel worktree
  (Profilo con 3 card di prova) e ha approvato.
- Assunto che le linee guida del brand Google Wallet ammettano il badge largo anche su mobile (il condensed era
  un'opzione, non un obbligo) e che un badge sotto i 48 px su schermi ≤ 340 px sia accettabile: da verificare sulla
  documentazione ufficiale delle linee guida (altezza minima del badge).

## File toccati e test

- File: `stampy-frontend/src/components/GoogleWalletButton.vue`, `stampy-frontend/src/styles/customer.scss`.
- Test: nessuno aggiunto/tolto (solo frontend, escluso dal TDD); totale della suite prima 543 → dopo 543. `vue-tsc` pulito.

## Modifiche proposte ai documenti

### CODEBASE.md
Nella sezione del frontend dove si descrive `GoogleWalletButton`: «Badge ufficiale "Aggiungi a Google Wallet" (it), sempre
nella versione larga su ogni dispositivo; alto al massimo 48 px, si rimpicciolisce in proporzione se lo spazio non basta.
L'SVG condensed in `public/google-wallet/` non è più usato.»

### BACKLOG.md
Voce F38 da registrare in §8 (fatta il 2026-12-02): «Badge Google Wallet largo anche su mobile, ridimensionato in
proporzione.»

## Lacune emerse e task suggerite

- `public/google-wallet/add-to-google-wallet-it-condensed.svg` ora è inutilizzato: rimuoverlo o tenerlo come asset.

## Problemi di ambiente

- Playwright non è una dipendenza del frontend (`Cannot find module '@playwright/test'`): per la misura ho usato il
  browser MCP con una pagina servita da un `http.server` temporaneo nello scratchpad (il browser MCP blocca `file:`).
- Fermare quel server con `pkill -f` ha chiuso la shell dello strumento (exit 144), come avverte la skill `task-finish`.
- Il database del worktree nasce vuoto: per far vedere le card ho creato 3 locali con `scripts/create-venue.ts` e
  l'utente/card via SQL solo su `stampy_wt_f38`.

## Cosa ho capito e cosa no

Istruzioni chiare. Unico dubbio: se una piccola modifica di solo CSS senza issue debba avere un ID del backlog; ho scelto
F38 seguendo la regola degli ID univoci.
