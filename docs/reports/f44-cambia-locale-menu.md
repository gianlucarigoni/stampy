# Report: f44 — F44 — «Cambia locale» anche nel menu ☰ dello staff

- **Issue:** #139 (nuova; F44 era il primo numero libero in `BACKLOG.md` e su GitHub)
- **Branch:** feat/f44-cambia-locale-menu
- **Data:** 2026-12-03

## Obiettivo

Decisione del proprietario del 2026-12-03, dopo F43: «Cambia locale» resta anche nel menu ☰ dello staff e porta alla pagina di scelta del locale (`/staff`, «I tuoi locali»). Così il cambio di locale ha due punti di ingresso: questa voce e il chip del locale nell'header (P6).

## Decisioni e motivazioni

- **Contraddice una scelta precedente, non una decisione chiusa.** F11 aveva tolto «Cambia locale» dal menu: lo dicono il commento in `AppLayout.vue` («Switching venue is the job of the header chip») e il check e2e `t6d.mjs` «burger menu no longer has "Cambia locale"». In `CONTEXT.md` non c'è niente su questo (P6 in `11-decisions.md` conferma il chip e dice che la pagina con tutti i locali resta). Ho seguito il proprietario.
- **Solo con 2 o più locali.** Con un solo locale `StaffVenuesView` rimanda subito alla coda (`router.replace`), quindi la voce riporterebbe dove si è già. Alternativa scartata: mostrarla sempre dentro un locale.
- **Ordine delle voci:** Profilo · Storico locale · Cambia locale · Impostazioni · Esci. «Impostazioni» resta l'ultima prima di «Esci», come dice il commento esistente. L'icona è `swap`, come nel mockup del 2026-11-26.
- **Check e2e modificato, non ammorbidito.** In `t6d.mjs` il vecchio check (approvato, «non c'è più») è stato sostituito perché il requisito è cambiato per decisione del proprietario. Al suo posto ci sono due check: l'elenco esatto delle voci con 2 locali, e il clic su «Cambia locale» che porta a `/staff`. Il caso con un solo locale resta coperto da `customer-area.mjs` («staff menu: Profilo, Storico locale, Impostazioni, Esci»), invariato.
- **Design:** aggiornati `21-design-system.md` §4.9 (due punti di ingresso), `40-mockup-staff.md`, il mockup mobile Q10 (voce «Cambia locale») e `plan-data.mjs` / `40-mockup-plan.md`. `MOCKUP-INDEX.md` è invariato: la colonna dello stato di Q10 non cambia.

## Assunzioni e cose da validare

- La condizione «2 o più locali» è mia (vedi sopra): da confermare.
- Non verificato su telefono vero.

## File toccati e test

- **Codice:** `stampy-frontend/src/components/AppLayout.vue` (`menuItems` e il commento), `stampy-frontend/e2e/t6d.mjs`.
- **Design:** `design-review/context/21-design-system.md`, `design-review/context/40-mockup-staff.md`, `design-review/context/40-mockup-plan.md` (generato), `design-review/mockup/plan-data.mjs`, `design-review/mockup/staff/staff.{mjs,html}`, `design-review/mockup/staff/validate.json`. Validazione dei mockup: 32/32.
- **Verifiche:**
  - `npm run type-check` pulito.
  - e2e con `npm run dev` del worktree (porte 3001/5174, `OTP_PROVIDER=console`):
    - `t6d.mjs`: riscaldamento 135 ✔ 0 ✘, giro valido 135 ✔ 0 ✘ (prima 134: 1 check sostituito da 2);
    - `customer-area.mjs`: 93 ✔ 0 ✘.

    Nessun giro rosso.
  - Suite del backend: nessun file del backend toccato; `/verify` 570 ✔ 0 ✘ (base 543: i 27 test in più vengono da merge di altre task, non da F44; 570 → 570).
- **Screenshot** (non nel commit): quelli degli e2e sono in `stampy-frontend/e2e/shots/` del worktree; quelli del mockup Q10 a 360/390, chiaro e scuro, sono fuori dalla repo, nello scratchpad della sessione (`anteprima-f44/`).

## Modifiche proposte ai documenti

### CODEBASE.md
Nella riga di `components/AppLayout.vue`, nel menu:

> «Profilo» · dentro un locale «Storico locale» e, con 2 o più locali, «Cambia locale» (→ `/staff`, F44, 2026-12-03: secondo punto di ingresso accanto al chip `VenueSwitcher`) · «Impostazioni» · «Esci».

Nell'elenco degli e2e: `t6d.mjs` 134 → 135 check.

### BACKLOG.md
- **F44 → §8**, 2026-12-03:

  > F44 (#139) chiusa: «Cambia locale» di nuovo nel menu ☰ dello staff dentro un locale, solo con 2 o più locali, verso «I tuoi locali»; secondo punto di ingresso accanto al chip (decisione del proprietario). e2e `t6d` 135 ✔, `customer-area` 93 ✔; §4.9 e mockup Q10 aggiornati.
- **Riga del §5/§6 a riga 173 di `BACKLOG.md`** («2 locali, `/staff` | selettore, e "Cambia locale" nel menu burger»): torna vera.

## Lacune emerse e task suggerite

Nessuna nuova. Restano quelle di F41/F43, che il proprietario ha visto: le righe dello storico nei mockup mobile e «Chiudi avviso» negli esiti della `QueueCard`.

## Problemi di ambiente

- `npm run dev` lanciato in background e fermato per porta (`lsof -ti:3001,5174 | xargs -r kill`): l'«exit 1» della notifica è lo spegnimento voluto.
- Nessun altro problema.

## Cosa ho capito e cosa no

- Ho letto «teniamo "Cambia locale" anche nel burger menu» come una modifica dell'app, oltre che dei mockup.
