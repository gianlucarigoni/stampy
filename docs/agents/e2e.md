# Test e2e del frontend

Riferimento da leggere quando tocchi il frontend o lanci gli e2e.

## Come si lanciano

Da `stampy-frontend/`, con `E2E_APP_URL` impostato alla porta del **tuo** frontend (la leggi da `stampy-frontend/.env.local`):

```bash
E2E_APP_URL=http://localhost:<porta frontend> E2E_SHOTS=<scratchpad o una cartella fuori dal repository> npm run e2e
```

### Prima di lanciarli

- **`OTP_PROVIDER=console`** nel `stampy-backend/.env` del worktree (lo scrive `worktree-start.sh`; controlla con
  `grep '^OTP_PROVIDER=' stampy-backend/.env`, senza stampare il resto del file, che contiene segreti). Con `gmail` o `both`
  gli e2e mandano **email vere** agli indirizzi `@test.it`: se il valore è diverso, fermati e dillo al proprietario.
  Vale soprattutto per `email-request.mjs`.
- **`E2E_SHOTS` sempre impostato** su una cartella fuori dal repository (lo scratchpad della sessione). Senza,
  `profile-cards.mjs` salva i PNG nella cartella corrente ed `email-request.mjs` sovrascrive i file tracciati di
  `docs/reports/t2-screenshots/`. Prima del commit controlla `git status`: nessun `.png` nuovo o modificato.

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
