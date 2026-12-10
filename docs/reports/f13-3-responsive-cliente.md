# Report: f13-3 — F13-3 — Responsive: pagine cliente (Richiesta, premio, Visita, /scan, /name, Profilo, Impostazioni)

- **Issue:** #128 (chiude anche le decisioni di F42, #134)
- **Branch:** feat/f13-3-responsive-cliente
- **Data:** 2026-12-04, chiusa il 2026-12-10

## Obiettivo

Portare su tablet e desktop le pagine del cliente (solo frontend) e riservare lo spazio del badge Google Wallet (F42).

## Decisioni e motivazioni

**Decise dal proprietario in questa sessione**

- **Dialog del premio, testi (sul telefono e sugli schermi larghi).** La parola «premio» compariva tre volte (chip «Premio riscattato», titolo «PREMIO!», nota). Ora il titolo è **«[Nome premio] Sbloccato!»**, il chip porta il **nome del locale** (prima era una riga a parte) e resta la sola nota «Lo staff lo sa già: ti consegna il premio.».
- **Titolo del premio** a 44 da 768 (38 sul telefono), come `.t-big`.
- **Badge Google Wallet a tutta la colonna** (da 768). Contraddice in parte la riga F13/F38 («partendo da F38, max 48 px»): vince la scelta del proprietario. Misure: Visita 462×72, retro della card 464×73. Sotto 768 resta il badge di F38 (306×48), per il criterio «telefono identico».

**Mie**

- **F42:** `width="319" height="50"` sull'`<img>` e `aspect-ratio` nel CSS: lo spazio è riservato prima del caricamento e anche se l'SVG non arriva. In `.step-action` aggiunto `min-width: 0` (a 360 in scuro, senza SVG, il badge superava la colonna di 12 px).
- **Retro della card del Profilo:** col badge a tutta colonna il retro superava il fronte di 6,7 px e la card saltava rispetto allo scheletro (trovato da `profile-cards` a 768/1024/1440). Dentro la card il margine verticale del link è 4 px invece di 8; gli 8 px di rispetto sopra restano (4 del corpo + 4 del link).
- **Richiesta approvata da 992 (D38 b):** card 512 + colonna 360 con esito e codice. L'esito resta primo nel DOM. Il codice è scritto due volte nel markup (dentro la card e nella colonna), una sola visibile (`display: none`). La colonna della pagina si allarga con `.app-main:has(> .request-done)`: non ho toccato `router/index.ts` perché lo stava modificando F13-2.
- **Padding 24 delle card:** regola `.app-main-col .card-body`. Dopo F13-2 la coda è `wide`, quindi tocca solo le pagine cliente (compresa Elimina account).
- **Timbri** ≈ 83 (colonne fino a 5,25rem, gap 12). **`/scan`:** pannello 260 e titolo 28 (mockup tablet S01; `50-responsive-spec.md` §3.2 dice 240 sul desktop: ho seguito il mockup di F39).
- **Spazio tra sezioni:** l'unico confine di sezione nelle pagine cliente è «Le tue card»: 36 da 768, 48 da 992. Sul telefono resta com'è (24, non i 36 della spec).
- **`/name`:** padding 24 come le altre card cliente; il mockup N01 ha 32 e il titolo a 32 (non fatto).
- **404 ed errore di sessione:** stessa struttura del login (`app-shell`, `app-main-login`).
- **BrandCard:** nessuna modifica al componente; flip, swipe e colori invariati.

## Assunzioni e cose da validare

**Testi nuovi, da confermare**

- «{premio} Sbloccato!» (maiuscola come scritta dal proprietario). **Genere:** con un premio femminile viene «Pizza gratis Sbloccato!»; alternativa possibile «Sbloccato: {premio}!».
- Più premi insieme: «{n} × {premio} Sbloccati!».
- Senza nome del premio: «Premio Sbloccato!» / «{n} premi Sbloccati!».

L'avviso sulla pagina e lo storico dicono ancora «Premio riscattato: …» (non toccati).

**Non verificati:** dispositivi veri, Safari/iPadOS, screen reader, zoom reale del browser, linee guida del brand Google Wallet per un badge alto oltre 48 px (**da controllare** sulla documentazione ufficiale: non l'ho fatto).

## File toccati e test

- File: `components/GoogleWalletButton.vue`, `components/RewardDialog.vue`, `styles/customer.scss`, `views/CustomerRequestView.vue`, `views/NotFoundView.vue`, `views/SessionErrorView.vue`, `e2e/feedback.mjs`.
- **Due check e2e modificati** perché il testo è cambiato su richiesta del proprietario: in `feedback.mjs` «dialog names the real reward and says "riscattato"» è ora «… says "Sbloccato"», e «no confetti, same prize block» cerca «Caffè E2E Sbloccato!» invece di «PREMIO».
- `/verify` dopo il rebase: typecheck pulito, Vitest **573 ✔ 0 ✘** (base 570; i 3 in più vengono da T14, già in main).
- Frontend: `type-check` e `build` puliti.
- e2e dopo il rebase, giro valido: `staff-input` 27, `feedback` 105, `account-delete` 21, `display-name` 16, `profile-cards` 125, `customer-area` 93, `email-request` 20, `history` 204, `t6d` 446, tutti ✘ 0. Non esiste uno script `visita` (citato nella task): la Visita è coperta da `customer-area`.
- A 768/1024/1440 (copie temporanee con la larghezza cambiata, in `e2e/shots/`): `profile-cards` 101 ✔ 0 ✘; `customer-area` 33 ✔ 1 ✘: lo script cerca il bottone «Menu», che da 768 non esiste. I check dopo quel punto non girano a quelle larghezze.
- **Giri rossi:**
  - prima del rebase, `feedback`: «dialog names the real reward and says "riscattato"» (atteso, testo cambiato);
  - prima del rebase, `t6d`: `locator.waitFor: Timeout 8000ms exceeded` (non rilanciato prima dell'interruzione della sessione; dopo il rebase 446 ✔);
  - riscaldamento dopo il rebase, `feedback`: `locator.waitFor: Timeout 30000ms exceeded` (verde al giro valido).
- Badge Wallet con SVG rallentato e bloccato (360/768/1440, chiaro e scuro, Visita e retro card): 24/24 senza spostamenti.
- Nessuno scroll orizzontale a 360, 390, 768, 1024, 1180, 1440; a 1180 `pointer: coarse` attivo, focus del dialog su «Perfetto».
- 360/390 confrontati con `main` prima del cambio testi: differenze solo nei dati casuali.
- Screenshot in `stampy-frontend/e2e/shots/` (`main/`, `after/`, `new/`, `final/`, `reward/`), ignorata da git.

## Modifiche proposte ai documenti

### CODEBASE.md

§8, riga «toccare la Richiesta del cliente…», da aggiungere:

> Da 768 le regole stanno nel blocco «Tablet and desktop (F13-3)» di `styles/customer.scss`; da 992 la Richiesta approvata è su due colonne (`.request-done`, `.request-side`; il codice è nel markup due volte). `RewardDialog`: titolo «{premio} Sbloccato!», chip col locale.

§8, riga «toccare la card del Profilo», da aggiungere:

> Da 768 il badge Wallet è a tutta colonna; il retro non deve superare il fronte (check «card skeleton = height of a 10-stamp card»).

§8 (decisioni):

> **F13-3 (#128) chiusa: responsive delle pagine cliente** (solo frontend). Card cliente con padding 24, timbri ≈ 83, due colonne per la Richiesta approvata da 992, premio in modale 440 col titolo a 44, 404 ed errore di sessione come il login, badge Google Wallet a tutta colonna da 768. Nuovi testi del dialog del premio (da confermare). F42 (#134) chiusa insieme. Non verificati: dispositivi veri, Safari/iPadOS, screen reader.

### BACKLOG.md

- F13: segnare F13-3 chiusa.
- F42 (#134): da `TO-DECIDE` al §8 (implementata con questa task; l'issue su GitHub va portata a `Done` dal proprietario).

## Lacune emerse e task suggerite

- Verificare sulle linee guida di Google Wallet il badge largo e alto ~73 px.
- `customer-area.mjs` a larghezze ≥ 768: parametrizzare la larghezza e usare l'header al posto di «Menu».
- Decidere i testi «Premio riscattato» di avviso e storico, per coerenza col dialog.

## Problemi di ambiente

- La sessione è stata interrotta durante gli e2e; al rientro il dev server era spento e un `curl` su `localhost:5179` è rimasto appeso (comando fermato, server riavviato).
- In dev Vite importa l'SVG del badge anche come modulo JS: bloccare quell'URL in Playwright senza filtrare `resourceType() === 'image'` impedisce all'app di montarsi.
- `worktree-start.sh`: nessun avviso.

## Cosa ho capito e cosa no

La task diceva «testi esistenti: non toccare (F31)»; il proprietario ha poi chiesto di cambiare quelli del dialog, e ho seguito la richiesta più recente. Per il badge «tutta la colonna» ho inteso «da 768», perché la task chiede il telefono identico a oggi.
