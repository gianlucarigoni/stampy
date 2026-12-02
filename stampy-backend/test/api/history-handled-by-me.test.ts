/**
 * B50: filtro `handledByMe=true` sullo storico dello staff (GET /venues/:venueId/requests/history) =
 * richieste con `resolved_by` = utente autenticato (approvate e rifiutate; le scadute e le in attesa non hanno
 * operatore). Solo il valore `true` è ammesso; il cliente (GET /requests/mine) riceve 400 per il parametro.
 * E `memberCount` in GET /venues/mine: numero di membri attuali (owner e staff) del locale, nessun dato personale.
 *
 * Tocca il DB del worktree: crea propri locali e utenti `handled-by-me-test-*` e li elimina in afterAll.
 * L'aggiornamento del pass Google è sostituito da un finto. Le richieste si chiudono con conferme e rifiuti veri.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { pool } from "../../src/db";
import walletSrv from "../../src/api/wallet/wallet.service";
import { request, startServer, type Res } from "../helpers/server";
import { makeFixtures } from "../helpers/fixtures";

const fx = makeFixtures("handled-by-me-test");
vi.spyOn(walletSrv, "updateCard").mockResolvedValue(undefined as any);
let baseUrl: string;
let stop: () => Promise<void>;
type U = Awaited<ReturnType<typeof fx.newUserWithSession>>;
let venueA: string;
let venueB: string;
let owner: U; // owner di A
let s1: U;
let s2: U;
let s3: U; // ex membro di A: ha confermato una richiesta, poi è stato rimosso
let sb: U; // staff di B
let c1: U;
let c2: U;
let c3: U;
let c4: U;
let ids: Record<string, string>;

// memberCount
let v1: string; // owner p + staff q, r
let v2: string; // solo q (owner)
let v3: string; // archiviato, q è membro
let p: U;
let q: U;
let r: U;

// `cookie: null` = nessun cookie (undefined prenderebbe il valore di default)
const hist = (venue: string, qs = "", cookie: string | null = s1.token) =>
  request(baseUrl, `/api/venues/${venue}/requests/history${qs ? "?" + qs : ""}`, { cookie: cookie ?? undefined });
const mine = (cookie: string | undefined, qs = "") =>
  request(baseUrl, `/api/requests/mine${qs ? "?" + qs : ""}`, { cookie });
const myVenues = (cookie: string) => request(baseUrl, `/api/venues/mine`, { cookie });
const idsOf = (res: Res): string[] => res.body.requests.map((x: any) => x.requestId);
const sorted = (a: string[]) => [...a].sort();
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
const setCreatedAt = (id: string, ts: string) =>
  pool.query(`UPDATE stamp_requests SET created_at = $2::timestamptz WHERE id = $1`, [id, ts]);
const removeMember = (userId: string, venueId: string) =>
  pool.query(`DELETE FROM venue_members WHERE user_id = $1 AND venue_id = $2`, [userId, venueId]);

beforeAll(async () => {
  ({ baseUrl, close: stop } = await startServer());
  venueA = await fx.newVenue("a");
  venueB = await fx.newVenue("b");
  [owner, s1, s2, s3, sb, c1, c2, c3, c4] = await Promise.all(
    ["owner", "s1", "s2", "s3", "sb", "c1", "c2", "c3", "c4"].map((t) => fx.newUserWithSession(t)),
  );
  await fx.addMember(owner.id, venueA, "owner");
  await fx.addMember(s1.id, venueA, "staff");
  await fx.addMember(s2.id, venueA, "staff");
  await fx.addMember(s3.id, venueA, "staff");
  await fx.addMember(sb.id, venueB, "staff");
  ids = {};

  // c1 in A: tre approvate e una rifiutata da S1 (s1a e s1b nel 2020, 5 timbri; s1c adesso, 2 timbri)
  ids.s1a = await newPending(venueA, c1.token);
  await confirm(venueA, ids.s1a, s1.token, 5);
  ids.s1b = await nextPending(venueA, c1.token);
  await confirm(venueA, ids.s1b, s1.token, 5);
  ids.s1c = await nextPending(venueA, c1.token);
  await confirm(venueA, ids.s1c, s1.token, 2);
  ids.s1r = await nextPending(venueA, c1.token);
  await reject(venueA, ids.s1r, s1.token);
  await setCreatedAt(ids.s1a, "2020-01-10T09:00:00Z");
  await setCreatedAt(ids.s1b, "2020-01-10T10:00:00Z");

  // c2 in A: approvata da S2, rifiutata dall'owner, approvata da S3 (poi rimosso)
  ids.s2a = await newPending(venueA, c2.token);
  await confirm(venueA, ids.s2a, s2.token, 3);
  ids.or = await nextPending(venueA, c2.token);
  await reject(venueA, ids.or, owner.token);
  ids.s3a = await nextPending(venueA, c2.token);
  await confirm(venueA, ids.s3a, s3.token, 1);
  await removeMember(s3.id, venueA);

  // c3 in A: scaduta (scadenza lazy); c4 in A: in attesa
  ids.exp = await newPending(venueA, c3.token);
  await pool.query(`UPDATE stamp_requests SET expires_at = now() - interval '1 minute' WHERE id = $1`, [ids.exp]);
  ids.pend = await newPending(venueA, c4.token);

  // c1 in B: approvata da SB
  ids.sbA = await newPending(venueB, c1.token);
  await confirm(venueB, ids.sbA, sb.token, 2);

  // memberCount
  v1 = await fx.newVenue("v1");
  v2 = await fx.newVenue("v2");
  v3 = await fx.newVenue("v3");
  p = await fx.newUserWithSession("p", { displayName: "Persona Riservata" });
  q = await fx.newUserWithSession("q");
  r = await fx.newUserWithSession("r", { displayName: "Altra Riservata" });
  await fx.addMember(p.id, v1, "owner");
  await fx.addMember(q.id, v1, "staff");
  await fx.addMember(r.id, v1, "staff");
  await fx.addMember(q.id, v2, "owner");
  await fx.addMember(q.id, v3, "owner");
  await fx.addMember(p.id, v3, "staff");
  await pool.query(`UPDATE venues SET archived_at = now() WHERE id = $1`, [v3]);
});
afterAll(async () => {
  await fx.cleanup();
  await stop();
  await pool.end();
});

describe("GET /venues/:venueId/requests/history — handledByMe", () => {
  it("restituisce solo le richieste approvate e rifiutate gestite dall'utente autenticato", async () => {
    const res = await hist(venueA, "handledByMe=true");
    expect(res.status).toBe(200);
    expect(sorted(idsOf(res))).toEqual(sorted([ids.s1a, ids.s1b, ids.s1c, ids.s1r]));
    expect(res.body.total).toBe(4);
  });

  it("non include le richieste gestite da un altro membro dello stesso locale", async () => {
    const r1 = await hist(venueA, "handledByMe=true");
    expect(idsOf(r1)).not.toContain(ids.s2a);
    expect(idsOf(r1)).not.toContain(ids.or);
    expect(idsOf(r1)).not.toContain(ids.s3a);

    const r2 = await hist(venueA, "handledByMe=true", s2.token);
    expect(r2.status).toBe(200);
    expect(idsOf(r2)).toEqual([ids.s2a]);
    expect(r2.body.total).toBe(1);

    const ro = await hist(venueA, "handledByMe=true", owner.token);
    expect(ro.status).toBe(200);
    expect(idsOf(ro)).toEqual([ids.or]);
    expect(ro.body.total).toBe(1);
  });

  it("non include le scadute né le in attesa", async () => {
    for (const tok of [s1.token, s2.token, owner.token]) {
      const res = await hist(venueA, "handledByMe=true", tok);
      expect(idsOf(res)).not.toContain(ids.exp);
      expect(idsOf(res)).not.toContain(ids.pend);
    }
    for (const status of ["expired", "pending"]) {
      const res = await hist(venueA, `handledByMe=true&status=${status}`);
      expect(res.status).toBe(200);
      expect(res.body.requests).toEqual([]);
      expect(res.body.total).toBe(0);
    }
  });

  it("si combina in AND con esito, date, timbri e restituisce total e cursori coerenti", async () => {
    const approved = await hist(venueA, "handledByMe=true&status=approved");
    expect(sorted(idsOf(approved))).toEqual(sorted([ids.s1a, ids.s1b, ids.s1c]));
    expect(approved.body.total).toBe(3);

    const min5 = await hist(venueA, "handledByMe=true&minStamps=5");
    expect(sorted(idsOf(min5))).toEqual(sorted([ids.s1a, ids.s1b]));
    expect(min5.body.total).toBe(2);

    const day = await hist(venueA, "handledByMe=true&from=2020-01-10&to=2020-01-10");
    expect(sorted(idsOf(day))).toEqual(sorted([ids.s1a, ids.s1b]));
    expect(day.body.total).toBe(2);

    const rejected = await hist(venueA, "handledByMe=true&status=rejected");
    expect(idsOf(rejected)).toEqual([ids.s1r]);
    expect(rejected.body.total).toBe(1);

    // paginazione: limit=1 seguendo nextCursor
    const seen: string[] = [];
    const pages: Res[] = [];
    let cursor: string | null = null;
    do {
      const res = await hist(venueA, `handledByMe=true&limit=1${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(4);
      expect(res.body.pageStart).toBe(pages.length + 1);
      expect(res.body.pageEnd).toBe(pages.length + 1);
      pages.push(res);
      seen.push(...idsOf(res));
      cursor = res.body.nextCursor;
    } while (cursor && pages.length < 10);
    expect(pages).toHaveLength(4);
    expect(sorted(seen)).toEqual(sorted([ids.s1a, ids.s1b, ids.s1c, ids.s1r]));
    expect(pages[0].body.prevCursor).toBeNull();
    expect(pages[3].body.nextCursor).toBeNull();

    // indietro dall'ultima pagina: torna alla terza
    const back = await hist(venueA, `handledByMe=true&limit=1&cursor=${encodeURIComponent(pages[3].body.prevCursor)}`);
    expect(back.status).toBe(200);
    expect(idsOf(back)).toEqual(idsOf(pages[2]));
    expect(back.body.pageStart).toBe(3);
    expect(back.body.total).toBe(4);
  });

  it("senza handledByMe restituisce tutte le richieste del locale come prima", async () => {
    const res = await hist(venueA, "limit=100");
    expect(res.status).toBe(200);
    const all = [ids.s1a, ids.s1b, ids.s1c, ids.s1r, ids.s2a, ids.or, ids.s3a, ids.exp, ids.pend];
    expect(sorted(idsOf(res))).toEqual(sorted(all));
    expect(res.body.total).toBe(all.length);
    expect(idsOf(res)).not.toContain(ids.sbA);
  });

  it("un valore non booleano risponde 400", async () => {
    for (const qs of [
      "handledByMe=false",
      "handledByMe=1",
      "handledByMe=TRUE",
      "handledByMe=abc",
      "handledByMe=",
      "handledByMe=true&handledByMe=true",
    ]) {
      const res = await hist(venueA, qs);
      expect(res.status, qs).toBe(400);
    }
  });

  it("un utente non membro o un ex membro riceve 403", async () => {
    const missing = await hist(randomUUID(), "handledByMe=true");
    expect(missing.status).toBe(403);

    const outsider = await hist(venueA, "handledByMe=true", sb.token);
    expect(outsider.status).toBe(403);
    expect(outsider.body).toEqual(missing.body);

    const former = await hist(venueA, "handledByMe=true", s3.token);
    expect(former.status).toBe(403);
    expect(former.body).toEqual(missing.body);
  });

  it("isola i locali: in B si vede solo ciò che è stato gestito in B", async () => {
    const res = await hist(venueB, "handledByMe=true", sb.token);
    expect(res.status).toBe(200);
    expect(idsOf(res)).toEqual([ids.sbA]);
    expect(res.body.total).toBe(1);
  });

  it("senza cookie risponde 401", async () => {
    const res = await hist(venueA, "handledByMe=true", null);
    expect(res.status).toBe(401);
  });
});

describe("GET /requests/mine — handledByMe", () => {
  it("risponde 400 al parametro handledByMe", async () => {
    expect((await mine(c1.token, "handledByMe=true")).status).toBe(400);
    expect((await mine(c1.token, "handledByMe=false")).status).toBe(400);
    const ok = await mine(c1.token);
    expect(ok.status).toBe(200);
    expect(idsOf(ok)).toContain(ids.s1a);
  });
});

describe("GET /venues/mine — memberCount", () => {
  const entry = (res: Res, venueId: string) => res.body.venues.find((v: any) => v.venueId === venueId);

  it("conta i membri attuali del locale (owner e staff)", async () => {
    const before = await myVenues(p.token);
    expect(before.status).toBe(200);
    expect(entry(before, v1).memberCount).toBe(3);

    await removeMember(r.id, v1);
    try {
      const after = await myVenues(p.token);
      expect(entry(after, v1).memberCount).toBe(2);
    } finally {
      await fx.addMember(r.id, v1, "staff");
    }
  });

  it("non conta i membri di altri locali", async () => {
    const res = await myVenues(q.token);
    expect(res.status).toBe(200);
    expect(entry(res, v1).memberCount).toBe(3);
    expect(entry(res, v2).memberCount).toBe(1);
  });

  it("un locale con un solo membro ha memberCount 1", async () => {
    const res = await myVenues(q.token);
    expect(entry(res, v2).memberCount).toBe(1);
  });

  it("non espone nomi, email o id degli altri membri", async () => {
    const res = await myVenues(q.token);
    expect(res.status).toBe(200);
    for (const v of res.body.venues) {
      expect(Object.keys(v).sort()).toEqual(["memberCount", "name", "role", "slug", "venueId"]);
    }
    const json = JSON.stringify(res.body);
    expect(json).not.toContain("@test.it");
    expect(json).not.toContain(p.id);
    expect(json).not.toContain(r.id);
    expect(json).not.toContain("Persona Riservata");
    expect(json).not.toContain("Altra Riservata");
  });

  it("non include i locali archiviati", async () => {
    const res = await myVenues(q.token);
    expect(res.body.venues.map((v: any) => v.venueId)).not.toContain(v3);
    const resP = await myVenues(p.token);
    expect(resP.body.venues.map((v: any) => v.venueId)).not.toContain(v3);
  });
});
