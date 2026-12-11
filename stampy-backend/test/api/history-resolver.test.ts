/**
 * B53: nome di chi ha gestito la richiesta (`resolverDisplayName`) nello storico dello staff
 * (GET /venues/:venueId/requests/history). `null` se in attesa o scaduta, o se la persona non ha un nome
 * (anche perché anonimizzata). Mai l'email né l'id. Lo storico del cliente (GET /requests/mine) non ha il campo.
 *
 * Tocca il DB del worktree: crea propri locali e utenti `resolver-test-*` e li elimina in afterAll.
 * L'aggiornamento del pass Google è sostituito da un finto.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db, pool } from "../../src/db";
import accountSrv from "../../src/api/auth/account/account.service";
import walletSrv from "../../src/api/wallet/wallet.service";
import { request, startServer, type Res } from "../helpers/server";
import { makeFixtures } from "../helpers/fixtures";

const fx = makeFixtures("resolver-test");
vi.spyOn(walletSrv, "updateCard").mockResolvedValue(undefined as any);
let baseUrl: string;
let stop: () => Promise<void>;
type U = Awaited<ReturnType<typeof fx.newUserWithSession>>;
let venue: string;
let owner: U;
let staff: U;
let nameless: U;
let former: U; // ha approvato, poi è stato tolto dal locale
let erased: U; // ha approvato, poi è stato tolto dal locale e anonimizzato
let client: U;
let waiting: U; // cliente con la richiesta ancora in attesa
let ids: Record<"approved" | "rejected" | "nameless" | "former" | "erased" | "expired" | "pending", string>;

const history = () => request(baseUrl, `/api/venues/${venue}/requests/history`, { cookie: owner.token });
const rowOf = (res: Res, id: string) => res.body.requests.find((x: any) => x.requestId === id);
const requestStamp = async (cookie: string): Promise<string> => {
  await request(baseUrl, `/api/venues/${venue}/visit`, { method: "POST", cookie });
  const v = await request(baseUrl, `/api/venues/${venue}/visit?requestStamp=1`, { method: "POST", cookie });
  return v.body.requestId as string;
};
const confirm = (id: string, cookie: string) =>
  request(baseUrl, `/api/venues/${venue}/requests/${id}/confirm`, { method: "POST", cookie, body: { stamps: 1 } });
const reject = (id: string, cookie: string) =>
  request(baseUrl, `/api/venues/${venue}/requests/${id}/reject`, { method: "POST", cookie });
const removeMember = (userId: string) =>
  pool.query(`DELETE FROM venue_members WHERE user_id = $1 AND venue_id = $2`, [userId, venue]);

beforeAll(async () => {
  ({ baseUrl, close: stop } = await startServer());
  venue = await fx.newVenue("a");
  owner = await fx.newUserWithSession("owner", { displayName: "Piero Blu" });
  staff = await fx.newUserWithSession("staff", { displayName: "Anna Neri" });
  nameless = await fx.newUserWithSession("nameless", { displayName: null });
  former = await fx.newUserWithSession("former", { displayName: "Carla Gialli" });
  erased = await fx.newUserWithSession("erased", { displayName: "Dario Viola" });
  client = await fx.newUserWithSession("client", { displayName: "Luisa Verdi" });
  waiting = await fx.newUserWithSession("waiting");
  await fx.addMember(owner.id, venue, "owner");
  for (const s of [staff, nameless, former, erased]) await fx.addMember(s.id, venue, "staff");

  const resolved = async (action: typeof confirm, by: U) => {
    const id = await requestStamp(client.token);
    expect((await action(id, by.token)).status).toBe(200);
    return id;
  };
  const approved = await resolved(confirm, staff);
  const rejected = await resolved(reject, owner);
  const byNameless = await resolved(confirm, nameless);
  const byFormer = await resolved(confirm, former);
  const byErased = await resolved(confirm, erased);
  const expired = await requestStamp(client.token);
  await pool.query(`UPDATE stamp_requests SET expires_at = now() - interval '1 minute' WHERE id = $1`, [expired]);
  const pending = await requestStamp(waiting.token);
  ids = { approved, rejected, nameless: byNameless, former: byFormer, erased: byErased, expired, pending };

  await removeMember(former.id);
  await removeMember(erased.id);
  expect(await db.transaction((tx) => accountSrv.anonymizeUser(erased.id, tx))).toBe(true);
});
afterAll(async () => {
  await fx.cleanup();
  await stop();
  await pool.end();
});

describe("GET /venues/:venueId/requests/history — chi ha gestito", () => {
  it("restituisce il nome di chi ha approvato o rifiutato", async () => {
    const r = await history();
    expect(r.status).toBe(200);
    expect(rowOf(r, ids.approved)).toMatchObject({ status: "approved", resolverDisplayName: "Anna Neri", displayName: "Luisa Verdi" });
    expect(rowOf(r, ids.rejected)).toMatchObject({ status: "rejected", resolverDisplayName: "Piero Blu", displayName: "Luisa Verdi" });
  });

  it("restituisce null per le richieste scadute e in attesa", async () => {
    const r = await history();
    expect(rowOf(r, ids.expired)).toMatchObject({ status: "expired", resolverDisplayName: null });
    expect(rowOf(r, ids.expired).resolvedAt).toEqual(expect.any(String));
    expect(rowOf(r, ids.pending)).toMatchObject({ status: "pending", resolverDisplayName: null });
  });

  it("restituisce null se chi ha gestito non ha un nome", async () => {
    expect(rowOf(await history(), ids.nameless)).toMatchObject({ status: "approved", resolverDisplayName: null });
  });

  it("restituisce il nome anche di un ex membro", async () => {
    expect(rowOf(await history(), ids.former).resolverDisplayName).toBe("Carla Gialli");
  });

  it("un utente anonimizzato non rivela il nome originale", async () => {
    const r = await history();
    expect(rowOf(r, ids.erased)).toMatchObject({ status: "approved", resolverDisplayName: null });
    expect(JSON.stringify(r.body)).not.toContain("Dario Viola");
  });

  it("non espone email né id di chi ha gestito", async () => {
    const r = await history();
    expect(Object.keys(rowOf(r, ids.approved)).sort()).toEqual(
      ["createdAt", "displayName", "publicCode", "requestId", "resolvedAt", "resolverDisplayName", "reward", "rewardsRedeemed", "stamps", "stampsAdded", "status"],
    );
    const body = JSON.stringify(r.body);
    expect(body).not.toContain("@test.it");
    for (const u of [owner, staff, nameless, former, erased]) expect(body).not.toContain(u.id);
  });

  it("lo storico del cliente non contiene il campo", async () => {
    const r = await request(baseUrl, `/api/requests/mine`, { cookie: client.token });
    expect(r.status).toBe(200);
    expect(rowOf(r, ids.approved)).toBeDefined();
    expect(rowOf(r, ids.approved)).not.toHaveProperty("resolverDisplayName");
    expect(JSON.stringify(r.body)).not.toContain("Anna Neri");
  });
});
