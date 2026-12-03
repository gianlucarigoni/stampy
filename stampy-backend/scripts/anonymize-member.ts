/**
 * Anonimizza un owner, uno staff o un admin di piattaforma (B40). Solo il team Stampy, mai da HTTP.
 *
 * Esecuzione (DB raggiungibile, dalla cartella stampy-backend):
 *   ./node_modules/.bin/tsx --env-file=.env scripts/anonymize-member.ts <email|userId> [--allow-last-owner]
 *
 * Comportamento (transazione unica, tutto o niente):
 *  - utente inesistente                     -> errore, nessuna scrittura;
 *  - ultimo owner di almeno un locale       -> rifiuto con gli id dei locali, salvo `--allow-last-owner`;
 *  - altrimenti                             -> toglie tutte le membership, `is_platform_admin`, poi
 *                                              `AccountService.anonymizeUser` (email e nome svuotati,
 *                                              identità cancellate, sessioni revocate);
 *  - già anonimizzato                       -> nessuna modifica (idempotente; si indica col suo id).
 * Card, richieste e timbri restano. Stampa solo id, mai email. Niente `npx`: con loglevel notice ristampa
 * la riga di comando (email compresa); meglio ancora passare l'id dell'utente quando lo si conosce.
 */
import memberAdminSrv, { formatResult } from "../src/api/auth/account/member-admin.service";
import { CliError, parseArgs, resolveUserId, runCli } from "./member-cli";

const USAGE = "Uso: ./node_modules/.bin/tsx --env-file=.env scripts/anonymize-member.ts <email|userId> [--allow-last-owner]";

runCli(USAGE, async () => {
  const { allowLastOwner, args, unknown } = parseArgs(process.argv.slice(2));
  if (unknown.length) throw new CliError(`Opzione sconosciuta: ${unknown.join(" ")}.`);
  if (args.length !== 1) throw new CliError("Serve esattamente un argomento: l'utente.");

  const userId = await resolveUserId(args[0]);
  console.log(formatResult(await memberAdminSrv.anonymizeMember(userId, { allowLastOwner })));
});
