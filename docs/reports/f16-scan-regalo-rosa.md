# Report: f16 — F16 — /scan: regalo del premio rosa su disco

- **Issue:** #94
- **Branch:** feat/f16-scan-regalo-rosa
- **Data:** 2026-12-02

## Obiettivo

Nell'hero di `/scan` (`ScanHero.vue`), dentro l'anello tratteggiato crema del premio finale, aggiungere un disco pieno
`--app-prize` con il regalo `#2b1408` sopra (decisione del proprietario del 2026-12-01). Solo frontend, fuori dal TDD.

## Decisioni e motivazioni

- **Disco `<circle cx="238" cy="100" r="27">` con `style="fill: var(--app-prize)"`**, disegnato prima del regalo.
  Il colore viene dal token, nessun esadecimale rosa nuovo. Inline `style` e non attributo `fill`, perché `var()` non è
  affidabile negli attributi di presentazione SVG. Alternativa scartata: una classe in `customer.scss` (la task vieta di toccarlo
  oltre il necessario; un solo `<circle>` non lo giustifica).
- **r = 27, regolato a vista**: lascia ~8 unità tra disco e anello tratteggiato (r 35) e il regalo (36×36) ci sta dentro con margine.
- **Eliminato il vecchio SVG commentato** in testa al file (codice morto, come permesso dalla issue).
- Il resto del disegno, il chip «oppure inquadra il QR», i testi, D11 e D14 non sono toccati.
- Nessuna contraddizione con la issue o con `BACKLOG.md`.

## Contrasti (ricalcolati, formula WCAG)

| Coppia | Rapporto | Nota |
|---|---|---|
| regalo `#2b1408` su rosa `#ff5fa2` | **6,14:1** | la issue dichiarava ≈ 6,1:1: confermato |
| rosa `#ff5fa2` su crema `#fbf9f1` | **2,69:1** | la issue dichiarava ≈ 2,7:1: confermato; sotto 3:1, ma è un elemento decorativo (`aria-hidden`) e l'informazione resta nel regalo nero |

## Verifica

- `npm run type-check` (frontend): pulito. `npm run build`: exit 0.
- Screenshot di `/scan`, prima e dopo, a 360 e 390 px, chiaro e scuro (Playwright, utente fittizio nel DB del worktree
  `stampy_wt_f16`, stessa tecnica degli e2e). Il disco è intero, non tagliato, identico nei due temi.
  File (fuori dal repo, non committati), in `/tmp/claude-1000/-home-rigoni-g-Personal-stampy/ea235de1-ed25-4886-a4ef-d7062e235e0d/scratchpad/`:
  `before-{360,390}-{light,dark}-{hero,page}.png` e `after-…`.
- Grep: `scan-hero` compare solo in `ScanHero.vue` e `customer.scss`; nessun e2e lo referenzia, quindi nessun e2e da aggiornare e non li ho eseguiti.
- Backend non toccato: nessun test backend lanciato (nessun test aggiunto; totale della suite invariato).

## Assunzioni e cose da validare

- **Non verificato:** telefono reale (resa del colore su schermo vero, in particolare lo scuro); tablet/desktop (vanno con F13, #84).
- Il tema scuro è stato emulato con `prefers-color-scheme`, non su un dispositivo.
- Mockup tablet/desktop in `design-review/mockup/tablet|desktop`: non controllati se mostrano l'hero (la issue chiedeva solo di guardare, da aggiornare a parte).

## File toccati e test

- File: `stampy-frontend/src/components/ScanHero.vue` (+3 −32: disco aggiunto, SVG commentato rimosso).
- Test: nessuno aggiunto/tolto; totale della suite invariato.

## Modifiche proposte ai documenti

### CODEBASE.md
Nella descrizione di `ScanHero.vue`: il premio finale è un disco `--app-prize` (r 27) con il regalo nero dentro l'anello tratteggiato.

### BACKLOG.md
F16 → spostare nel §8 con la data 2026-12-02. Se il token cambia, aggiornare `21-design-system.md`.

## Lacune emerse e task suggerite

- Proposta: se F13 porta l'hero su tablet/desktop, controllare i mockup `design-review/mockup/tablet|desktop`.

## Problemi di ambiente

- `worktree-start.sh` ha impiegato più di 120 s (finito con exit 0) e ha stampato
  `project-status.sh: line 20: /usr/bin/python3: Argument list too long` → «issue #94 non spostata: fallo a mano».
  L'issue **non** è stata portata in `In Progress` dallo script; non l'ho spostata a mano.
- Il primo giro di screenshot "dopo" è fallito per un timeout transitorio (HMR di Vite in corso); riuscito al secondo tentativo, senza modifiche.
- Il browser Playwright scrive solo in `.playwright-mcp/` della cartella principale; per questo ho usato uno script Node nello scratchpad.

## Cosa ho capito e cosa no

- Istruzioni chiare. Ho assunto che «dentro l'anello» significhi disco concentrico al cerchio (238,100), come dalla issue.
