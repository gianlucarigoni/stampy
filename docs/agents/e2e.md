# Test e2e del frontend

Riferimento da leggere quando tocchi il frontend o lanci gli e2e.

## Come si lanciano

Da un worktree **imposta sempre `E2E_APP_URL`** alla porta del **tuo** frontend (`WEB_PORT` in `stampy-frontend/.env.local`).
Vale per `npm run e2e`, per un singolo script e per gli script usa e getta che importano `e2e/lib.mjs`: senza, il default è
`http://localhost:5173`, che non è il tuo frontend, mentre le fixture vengono comunque scritte nel database del tuo worktree.

Da `stampy-frontend/`:

```bash
E2E_APP_URL=http://localhost:<WEB_PORT> npm run e2e
```

### Prima di lanciarli

- **`OTP_PROVIDER=console`** nel `stampy-backend/.env` del worktree (lo scrive `worktree-start.sh`; controlla con
  `grep '^OTP_PROVIDER=' stampy-backend/.env`, senza stampare il resto del file, che contiene segreti). Con `gmail` o `both`
  gli e2e mandano **email vere** agli indirizzi `@test.it`: se il valore è diverso, fermati e dillo al proprietario.
  Vale soprattutto per `email-request.mjs`.
- **`E2E_SHOTS` è facoltativo**: senza, tutti gli script salvano i PNG in `stampy-frontend/e2e/shots/` (`shotsDir()` di
  `e2e/lib.mjs`), ignorata da git. Impostalo solo se ti serve un'altra cartella, sempre fuori dal repository.
  Prima del commit controlla comunque `git status`: nessun `.png` nuovo o modificato.
- **Screenshot con il server MCP di Playwright** (`browser_take_screenshot`): scrive solo sotto la cartella principale
  (`/home/rigoni_g/Personal/stampy/.playwright-mcp/`, ignorata da git) e rifiuta i percorsi nel worktree o nello scratchpad
  («outside allowed roots»). Salva lì con un nome che inizia con l'ID della task e **spostalo subito** (`mv`) in
  `stampy-frontend/e2e/shots/` del tuo worktree. È l'unica scrittura ammessa nella cartella principale: non toccare
  altro lì (gli snapshot `.yml` e i log di console che il server crea da solo restano, sono ignorati da git).

- **Script lunghi in background**: un comando in primo piano viene interrotto al massimo dopo 10 minuti. Un giro che può
  superarli (confronti di screenshot prima/dopo, `npm run e2e` insieme a `history.mjs`) va lanciato in background.

### Giro di riscaldamento

Dopo ogni avvio (o riavvio) di `npm run dev`, Vite compila le pagine alla prima richiesta e il primo giro va spesso in
timeout (`staff-input.mjs` a 8 s, `feedback.mjs`, `history.mjs`). Quindi:

1. Lancia un **giro di riscaldamento** (`npm run e2e`, o lo script che ti serve): il suo esito **non conta**.
2. I giri successivi contano. Un rosso dopo il riscaldamento è un rosso vero: rilancia **una** volta; se fallisce
   di nuovo (anche in uno script diverso), **fermati e dillo** al proprietario, come per qualsiasi test (`AGENTS.md`).
3. **Dichiara nel report ogni giro rosso**, riscaldamento compreso: script, check e messaggio d'errore. Un verde al
   secondo tentativo non cancella il primo rosso.

## Database e fixture

- Le fixture usano il DB di `DATABASE_URL` in `stampy-backend/.env` del worktree (o `E2E_DB`).
- Rifiutano `stampy_dev`, salvo `E2E_ALLOW_MAIN_DB=1`, che **un agente non imposta**.
- Se il DB è vuoto creano un locale con branding di ripiego: su un worktree appena creato gli e2e partono senza altro.

## Cosa riportare

- Uno script e2e che fallisce, o che non puoi eseguire, va **dichiarato nel report**: non darlo per verde.
- Il tema scuro e la resa a schermo non si verificano da terminale: annotali nel report come "non verificato a vista".
