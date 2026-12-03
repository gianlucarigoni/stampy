/**
 * Parti comuni di `remove-member.ts` e `anonymize-member.ts` (B40).
 * Le ricerche per email e slug usano `pool.query` e non Drizzle: con NODE_ENV=development il logger
 * di Drizzle stampa i parametri delle query, e l'email non deve mai finire nel terminale.
 */
import { pool } from "../src/db";
import { LastOwnerError } from "../src/api/auth/account/member-admin.service";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class CliError extends Error {}

/** Opzioni `--…` separate dagli argomenti posizionali. */
export function parseArgs(argv: string[]) {
  return {
    allowLastOwner: argv.includes("--allow-last-owner"),
    args: argv.filter((a) => !a.startsWith("--")),
    unknown: argv.filter((a) => a.startsWith("--") && a !== "--allow-last-owner"),
  };
}

/** `<email|userId>` → id. Un utente anonimizzato non ha più email: si indica col suo id. */
export async function resolveUserId(arg: string): Promise<string> {
  if (UUID.test(arg)) return arg;
  const r = await pool.query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [arg.trim().toLowerCase()]);
  if (!r.rows[0]) throw new CliError("Nessun utente con questa email. Se è già anonimizzato, indica il suo id.");
  return r.rows[0].id;
}

/** `<slug|venueId>` → id. */
export async function resolveVenueId(arg: string): Promise<string> {
  if (UUID.test(arg)) return arg;
  const r = await pool.query<{ id: string }>(`SELECT id FROM venues WHERE slug = $1`, [arg.trim()]);
  if (!r.rows[0]) throw new CliError(`Nessun locale con slug "${arg}".`);
  return r.rows[0].id;
}

/** Esegue `main`, stampa solo il messaggio degli errori (mai oggetti o dettagli del DB) e chiude il pool. */
export function runCli(usage: string, main: () => Promise<void>) {
  main()
    .catch((e: unknown) => {
      console.error(e instanceof Error ? e.message : "Errore sconosciuto.");
      if (e instanceof LastOwnerError) console.error("Nessuna modifica. Usa --allow-last-owner per procedere comunque.");
      if (e instanceof CliError) console.error(usage);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
