/**
 * Toglie la membership (owner o staff) di un utente da un locale (B40). Solo il team Stampy, mai da HTTP.
 *
 * Esecuzione (DB raggiungibile, dalla cartella stampy-backend):
 *   ./node_modules/.bin/tsx --env-file=.env scripts/remove-member.ts <email|userId> <slug|venueId> [--allow-last-owner]
 *
 * Comportamento (transazione unica):
 *  - utente o locale inesistente    -> errore, nessuna scrittura;
 *  - non membro                     -> nessuna modifica (idempotente);
 *  - ultimo owner del locale        -> rifiuto, salvo `--allow-last-owner` (il locale resta senza owner);
 *  - altrimenti                     -> riga di venue_members cancellata; utente, card e storico restano.
 * Stampa solo id, mai email. Niente `npx`: con loglevel notice ristampa la riga di comando (email compresa);
 * meglio ancora passare l'id dell'utente quando lo si conosce.
 */
import memberAdminSrv, { formatResult } from "../src/api/auth/account/member-admin.service";
import { CliError, parseArgs, resolveUserId, resolveVenueId, runCli } from "./member-cli";

const USAGE = "Uso: ./node_modules/.bin/tsx --env-file=.env scripts/remove-member.ts <email|userId> <slug|venueId> [--allow-last-owner]";

runCli(USAGE, async () => {
  const { allowLastOwner, args, unknown } = parseArgs(process.argv.slice(2));
  if (unknown.length) throw new CliError(`Opzione sconosciuta: ${unknown.join(" ")}.`);
  if (args.length !== 2) throw new CliError("Servono esattamente due argomenti: utente e locale.");

  const userId = await resolveUserId(args[0]);
  const venueId = await resolveVenueId(args[1]);
  console.log(formatResult(await memberAdminSrv.removeMembership(userId, venueId, { allowLastOwner })));
});
