# Report: f49 — F49 — Navbar uguale su tutte le pagine, logo sempre, ritorno indietro

- **Issue:** #148
- **Branch:** feat/f49-navbar-unica
- **Data:** 2026-12-11

## Obiettivo

Dal giro di test manuale del proprietario: navbar che non cambia comportamento tra coda, storico, Profilo e Impostazioni,
logo sempre visibile, larghezza piena, un modo di tornare indietro su tablet e desktop. Solo frontend.

## Decisioni e motivazioni (schizzo approvato dal proprietario)

- Logo «Stampy» sempre, anche accanto al chip del locale (telefono compreso); porta alla coda del locale corrente,
  altrimenti a `/` (selezione dei locali, o `/scan` per un cliente).
- Chip, «Coda» e «Storico locale» anche su Profilo, Impostazioni ed Elimina account: l'ultimo locale aperto sta in
  `sessionStorage` (`stampy.venue`, svuotato al logout), vale solo se l'account ne è membro. Il login non lo usa (D33).
- Da 768 «Indietro» sotto la barra (Profilo, Impostazioni, Storico cliente, Elimina account, richiesta aperta dallo
  storico); non sullo storico del locale, dove c'è «Coda».
- Via «Cambia locale» (annulla F44): resta «Tutti i locali» nel chip.
- Barra a tutta larghezza (via l'allineamento a 1100).

## Assunzioni e cose da validare

- A 320 il nome del locale è molto troncato (circa 8 caratteri).
- Staff che apre Profilo senza aver aperto un locale in questa scheda: niente chip né «Coda» (c'è logo e «Indietro»).
- Non verificati: telefono vero, Safari/iPadOS, screen reader.

## File toccati e test

- File: `components/AppHeader.vue`, `components/AppLayout.vue`, `styles/components.scss`, `e2e/t6d.mjs`.
- `t6d.mjs`: i due check di F44 sostituiti (requisito cambiato dal proprietario) con voci del menu senza «Cambia
  locale», chip su Profilo, logo → coda, barra larga su Impostazioni, «Indietro» → coda.
- Backend non toccato, suite 573 → 573. `type-check` e `build` puliti.
- e2e: `staff-input` 27, `feedback` 105, `account-delete` 21, `display-name` 16, `profile-cards` 125,
  `customer-area` 93, `email-request` 20, `history` 305, `t6d` 449, tutti ✘ 0.
- Giro rosso: `t6d` nel riscaldamento, interrotto da un mio `timeout 250` troppo breve («Target page, context or
  browser has been closed»), non un difetto; nel giro valido verde.
- Controllo temporaneo non committato a 320/390/768/1024/1920 in scuro: nessuno scroll orizzontale, target ≥ 44.

## Modifiche proposte ai documenti

### CODEBASE.md
Righe `AppLayout.vue` / `AppHeader.vue` e §8 «toccare l'header»: logo sempre (link), chip e voci del locale anche sulle
pagine account (`stampy.venue`), niente «Cambia locale», barra a tutta larghezza, «Indietro» da 48em sotto la barra.
Togliere «sotto 48em invariato» per l'header e «mai sulle pagine staff» di F39-5.

### BACKLOG.md
§8: «F49 (#148) chiusa». C39: aggiornare anche `50-responsive-spec.md` (F39-5, larghezza della barra) e i mockup.

### Fuori da F49: logger di Drizzle
Il 2026-12-11, su richiesta del proprietario, `db/index.ts` ha `logger: false` (commit a parte in `main`). In
`CODEBASE.md` (§2 `db/index.ts`, §7) e nella voce C1 di `BACKLOG.md` il logger risulta ancora acceso in sviluppo;
anche B52 (4) è superata.

## Lacune emerse e task suggerite

- Pulsante Google del login tagliato in Brave con DevTools: non riprodotto in Chromium headless.

## Problemi di ambiente

Nessuno.

## Cosa ho capito e cosa no

Alla domanda con i bottoni «Sì, procedi» / «Solo desktop/tablet» il proprietario ha risposto «Sì, procedi»: applicato
anche al telefono.
