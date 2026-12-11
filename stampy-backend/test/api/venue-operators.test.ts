/**
 * B51: `GET /venues/:venueId/operators` (chi ha gestito almeno una richiesta del locale, solo owner: è l'unico punto
 * in cui un utente vede l'email di un altro) e filtro `operatorId` sullo storico dello staff (solo owner).
 *
 * Tocca il DB del worktree: crea propri locali e utenti `operators-test-*` e li elimina in afterAll.
 * Conferme, rifiuti e anonimizzazione passano dal codice vero; l'aggiornamento del pass Google è sostituito da un finto.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { pool } from "../../src/db";
import walletSrv from "../../src/api/wallet/wallet.service";
import memberAdminSrv from "../../src/api/auth/account/member-admin.service";
import { request, startServer, type Res } from "../helpers/server";
import { makeFixtures } from "../helpers/fixtures";

const fx = makeFixtures("operators-test");
vi.spyOn(walletSrv, "updateCard").mockResolvedValue(undefined as any);
let baseUrl: string;
let stop: () => Promise<void>;
type U = Awaited<ReturnType<typeof fx.newUserWithSession>>;
let venueA: string;
let venueB: string;
let venueEmpty: string;
let owner: U; // owner di A (e del locale vuoto), ha solo rifiutato
let s1: U; // staff "Anna"
let s2: U; // staff "Anna" (stesso nome), ha solo rifiutato
let s3: U; // ex membro di A, ha confermato
let n: U; // staff senza nome, ha confermato
let m: U; // membro che non ha gestito nulla
let x: U; // ha confermato, poi è stato anonimizzato
let ob: U; // owner di B
let sb: U; // staff di B
let c1: U;
let c2: U;
let c3: U;
let c4: U;
const ids: Record<string, string> = {};

// `cookie: null` = nessun cookie
const operators = (venue: string, cookie: string | null = owner.token) =>
  request(baseUrl, `/api/venues/${venue}/operators`, { cookie: cookie ?? undefined });
const hist = (venue: string, qs = "", cookie: string = owner.token) =>
  request(baseUrl, `/api/venues/${venue}/requests/history${qs ? "?" + qs : ""}`, { cookie });
const mine = (cookie: string, qs = "") => request(baseUrl, `/api/requests/mine${qs ? "?" + qs : ""}`, { cookie });
const idsOf = (res: Res): string[] => res.body.requests.map((r: any) => r.requestId);
const sorted = (a: string[]) => [...a].sort();
const entry = (res: Res, userId: string) => res.body.operators.find((o: any) => o.userId === userId);
const operatorIdsOf = (res: Res): string[] => res.body.operators.map((o: any) => o.userId);
const confirm = (venue: string, id: string, cookie: string, stamps: number) =>
  request(baseUrl, `/api/venues/${venue}/requests/${id}/confirm`, { method: "POST", cookie, body: { stamps } });
const reject = (venue: string, id: string, cookie: string) =>
  request(baseUrl, `/api/venues/${venue}/requests/${id}/reject`, { method: "POST", cookie });

/** Primo tocco (crea la card) + richiesta di timbro: restituisce l'id della richiesta pending. */
async function newPending(venue: string, cookie: string): Promise<string> {
  await request(baseUrl, `/api/venues/${venue}/visit`, { method: "POST", cookie });
  const v = await request(baseUrl, `/api/venues/${venue}/visit?requestStamp=1`, { method: "POST", cookie });
  return v.body.requestId as string;
}
const nextPending = async (venue: string, cookie: string) =>
  (await request(baseUrl, `/api/venues/${venue}/visit?requestStamp=1`, { method: "POST", cookie })).body.requestId as string;

beforeAll(async () => {
  ({ baseUrl, close: stop } = await startServer());
  venueA = await fx.newVenue("a");
  venueB = await fx.newVenue("b");
  venueEmpty = await fx.newVenue("empty");
  const named = (tag: string, displayName: string | null) => fx.newUserWithSession(tag, { displayName });
  owner = await named("owner", "Olga");
  s1 = await named("s1", "Anna");
  s2 = await named("s2", "Anna");
  s3 = await named("s3", "Bruno");
  n = await named("n", null);
  m = await named("m", "Mario");
  x = await named("x", "Xenia Segreta");
  ob = await named("ob", "Omar");
  sb = await named("sb", "Sara");
  [c1, c2, c3, c4] = await Promise.all(["c1", "c2", "c3", "c4"].map((t) => fx.newUserWithSession(t)));
  await fx.addMember(owner.id, venueA, "owner");
  await fx.addMember(owner.id, venueEmpty, "owner");
  for (const u of [s1, s2, s3, n, m, x]) await fx.addMember(u.id, venueA, "staff");
  await fx.addMember(ob.id, venueB, "owner");
  await fx.addMember(sb.id, venueB, "staff");

  // c1 in A: s1 approva due volte (nel 2020, 5 timbri, la seconda con premio) e rifiuta una volta
  ids.s1a = await newPending(venueA, c1.token);
  await confirm(venueA, ids.s1a, s1.token, 5);
  ids.s1b = await nextPending(venueA, c1.token);
  await confirm(venueA, ids.s1b, s1.token, 6);
  ids.s1r = await nextPending(venueA, c1.token);
  await reject(venueA, ids.s1r, s1.token);
  await pool.query(`UPDATE stamp_requests SET created_at = '2020-01-10T09:00:00Z' WHERE id = $1`, [ids.s1a]);
  await pool.query(`UPDATE stamp_requests SET created_at = '2020-01-10T10:00:00Z' WHERE id = $1`, [ids.s1b]);

  // c2 in A: s2 rifiuta, owner rifiuta, s3 approva (poi rimosso), n approva, x approva (poi anonimizzato)
  ids.s2r = await newPending(venueA, c2.token);
  await reject(venueA, ids.s2r, s2.token);
  ids.or = await nextPending(venueA, c2.token);
  await reject(venueA, ids.or, owner.token);
  ids.s3a = await nextPending(venueA, c2.token);
  await confirm(venueA, ids.s3a, s3.token, 1);
  ids.na = await nextPending(venueA, c2.token);
  await confirm(venueA, ids.na, n.token, 1);
  ids.xa = await nextPending(venueA, c2.token);
  await confirm(venueA, ids.xa, x.token, 1);
  await pool.query(`DELETE FROM venue_members WHERE user_id = $1 AND venue_id = $2`, [s3.id, venueA]);
  await memberAdminSrv.anonymizeMember(x.id);

  // c3 in A: scaduta (scadenza lazy); c4 in A: in attesa
  ids.exp = await newPending(venueA, c3.token);
  await pool.query(`UPDATE stamp_requests SET expires_at = now() - interval '1 minute' WHERE id = $1`, [ids.exp]);
  ids.pend = await newPending(venueA, c4.token);

  // c1 in B: approvata da sb
  ids.sbA = await newPending(venueB, c1.token);
  await confirm(venueB, ids.sbA, sb.token, 2);
});
afterAll(async () => {
  await fx.cleanup();
  await stop();
  await pool.end();
});

describe("GET /venues/:venueId/operators", () => {
  it("l'owner riceve chi ha gestito con userId, displayName, email e isMember", async () => {
    const res = await operators(venueA);
    expect(res.status).toBe(200);
    expect(entry(res, s1.id)).toEqual({ userId: s1.id, displayName: "Anna", email: s1.email, isMember: true });
    expect(entry(res, s2.id)).toEqual({ userId: s2.id, displayName: "Anna", email: s2.email, isMember: true });
    for (const o of res.body.operators) expect(Object.keys(o).sort()).toEqual(["displayName", "email", "isMember", "userId"]);
    expect(Object.keys(res.body)).toEqual(["operators"]);
  });

  it("include chi ha solo rifiutato e l'owner che ha gestito", async () => {
    const found = operatorIdsOf(await operators(venueA));
    expect(found.filter((id) => id === s2.id)).toHaveLength(1);
    expect(found.filter((id) => id === owner.id)).toHaveLength(1);
    expect(found.filter((id) => id === s1.id)).toHaveLength(1);
  });

  it("non include un membro che non ha gestito richieste", async () => {
    const res = await operators(venueA);
    expect(res.status).toBe(200);
    expect(operatorIdsOf(res)).not.toContain(m.id);
  });

  it("include un ex membro che ha gestito richieste", async () => {
    expect(entry(await operators(venueA), s3.id)).toEqual({ userId: s3.id, displayName: "Bruno", email: s3.email, isMember: false });
  });

  it("non include chi ha gestito solo in un altro locale", async () => {
    const res = await operators(venueA);
    expect(res.status).toBe(200);
    expect(operatorIdsOf(res)).not.toContain(sb.id);
  });

  it("un utente anonimizzato non rivela nome né email originali", async () => {
    const res = await operators(venueA);
    expect(entry(res, x.id)).toEqual({ userId: x.id, displayName: null, email: null, isMember: false });
    const json = JSON.stringify(res.body);
    expect(json).not.toContain("Xenia Segreta");
    expect(json).not.toContain(x.email);
  });

  it("un locale senza richieste gestite restituisce un elenco vuoto", async () => {
    const res = await operators(venueEmpty);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ operators: [] });
  });

  it("l'ordine è stabile", async () => {
    // per displayName, email, userId; i nulli in fondo
    const expected = [s1.id, s2.id, s3.id, owner.id, n.id, x.id];
    expect(operatorIdsOf(await operators(venueA))).toEqual(expected);
    expect(operatorIdsOf(await operators(venueA))).toEqual(expected);
  });

  it("lo staff riceve 403", async () => {
    const res = await operators(venueA, s1.token);
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).not.toContain("@test.it");
  });

  it("un owner di un altro locale e un locale inesistente ricevono 403", async () => {
    const other = await operators(venueA, ob.token);
    const missing = await operators(randomUUID());
    expect(other.status).toBe(403);
    expect(missing.status).toBe(403);
    expect(other.body).toEqual(missing.body);
  });

  it("senza cookie risponde 401", async () => {
    expect((await operators(venueA, null)).status).toBe(401);
  });
});

describe("GET /venues/:venueId/requests/history — operatorId", () => {
  it("filtra per operatore, approvate e rifiutate", async () => {
    const res = await hist(venueA, `operatorId=${s1.id}`);
    expect(res.status).toBe(200);
    expect(sorted(idsOf(res))).toEqual(sorted([ids.s1a, ids.s1b, ids.s1r]));
    expect(res.body.total).toBe(3);
  });

  it("filtra anche per un ex membro e per un anonimizzato", async () => {
    const former = await hist(venueA, `operatorId=${s3.id}`);
    expect(former.status).toBe(200);
    expect(idsOf(former)).toEqual([ids.s3a]);
    const anon = await hist(venueA, `operatorId=${x.id}`);
    expect(anon.status).toBe(200);
    expect(idsOf(anon)).toEqual([ids.xa]);
  });

  it("si combina in AND con gli altri filtri", async () => {
    const of = async (qs: string) => {
      const res = await hist(venueA, `operatorId=${s1.id}&${qs}`);
      expect(res.status, qs).toBe(200);
      expect(res.body.total, qs).toBe(res.body.requests.length);
      return sorted(idsOf(res));
    };
    expect(await of("status=approved")).toEqual(sorted([ids.s1a, ids.s1b]));
    expect(await of("status=rejected")).toEqual([ids.s1r]);
    expect(await of("from=2020-01-10&to=2020-01-10")).toEqual(sorted([ids.s1a, ids.s1b]));
    expect(await of("minStamps=6")).toEqual([ids.s1b]);
    expect(await of("reward=true")).toEqual([ids.s1b]);
  });

  it("total e cursori sono coerenti con il filtro", async () => {
    const seen: string[] = [];
    const pages: Res[] = [];
    let cursor: string | null = null;
    do {
      const res = await hist(venueA, `operatorId=${s1.id}&limit=1${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(3);
      expect(res.body.pageStart).toBe(pages.length + 1);
      expect(res.body.pageEnd).toBe(pages.length + 1);
      pages.push(res);
      seen.push(...idsOf(res));
      cursor = res.body.nextCursor;
    } while (cursor && pages.length < 10);
    expect(pages).toHaveLength(3);
    expect(sorted(seen)).toEqual(sorted([ids.s1a, ids.s1b, ids.s1r]));
    const back = await hist(venueA, `operatorId=${s1.id}&limit=1&cursor=${encodeURIComponent(pages[2].body.prevCursor)}`);
    expect(idsOf(back)).toEqual(idsOf(pages[1]));
    expect(back.body.pageStart).toBe(2);
    expect(back.body.total).toBe(3);
  });

  it("le scadute e le in attesa non compaiono", async () => {
    for (const status of ["expired", "pending"]) {
      const res = await hist(venueA, `operatorId=${s1.id}&status=${status}`);
      expect(res.status).toBe(200);
      expect(res.body.requests).toEqual([]);
      expect(res.body.total).toBe(0);
    }
  });

  it("un utente che non ha gestito richieste del locale risponde 404 come un inesistente", async () => {
    const missing = await hist(venueA, `operatorId=${randomUUID()}`);
    expect(missing.status).toBe(404);
    expect(missing.body.message ?? missing.body.error).toContain("Operatore non trovato");
    for (const id of [m.id, sb.id, c1.id]) {
      const res = await hist(venueA, `operatorId=${id}`);
      expect(res.status).toBe(404);
      expect(res.body).toEqual(missing.body);
    }
  });

  it("lo staff che invia operatorId riceve 403", async () => {
    for (const value of [s1.id, s2.id, "abc", ""]) {
      const res = await hist(venueA, `operatorId=${value}`, s1.token);
      expect(res.status, value).toBe(403);
    }
  });

  it("un uuid malformato risponde 400", async () => {
    for (const qs of ["operatorId=abc", "operatorId=", `operatorId=${s1.id}&operatorId=${s2.id}`]) {
      expect((await hist(venueA, qs)).status, qs).toBe(400);
    }
  });

  it("operatorId insieme a handledByMe risponde 400", async () => {
    expect((await hist(venueA, `operatorId=${s1.id}&handledByMe=true`)).status).toBe(400);
  });

  it("le righe dello storico non contengono email né id dell'operatore", async () => {
    for (const qs of ["limit=100", `operatorId=${s1.id}`]) {
      const res = await hist(venueA, qs);
      expect(res.status).toBe(200);
      const json = JSON.stringify(res.body);
      for (const u of [owner, s1, s2, s3, n, m, x]) {
        expect(json).not.toContain(u.email);
        expect(json).not.toContain(u.id);
      }
    }
  });
});

describe("GET /requests/mine — operatorId", () => {
  it("risponde 400 al parametro operatorId", async () => {
    expect((await mine(c1.token, `operatorId=${s1.id}`)).status).toBe(400);
    const ok = await mine(c1.token);
    expect(ok.status).toBe(200);
    expect(idsOf(ok)).toContain(ids.s1a);
  });
});
