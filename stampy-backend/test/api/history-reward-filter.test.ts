/**
 * B49: filtro `reward=true` sui due storici (staff: GET /venues/:venueId/requests/history;
 * cliente: GET /requests/mine) = richieste con almeno un evento `redeem`. Solo il valore `true` è ammesso;
 * qualsiasi altro → 400 (stesso meccanismo dei DTO: `ValidationError`). Nessun campo nuovo nella risposta.
 *
 * Tocca il DB del worktree: crea propri locali e utenti `reward-filter-test-*` e li elimina in afterAll.
 * L'aggiornamento del pass Google è sostituito da un finto. I premi nascono da conferme vere.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { pool } from "../../src/db";
import walletSrv from "../../src/api/wallet/wallet.service";
import { request, startServer, type Res } from "../helpers/server";
import { makeFixtures } from "../helpers/fixtures";

const fx = makeFixtures("reward-filter-test");
vi.spyOn(walletSrv, "updateCard").mockResolvedValue(undefined as any);
let baseUrl: string;
let stop: () => Promise<void>;
type U = Awaited<ReturnType<typeof fx.newUserWithSession>>;
let venueA: string; // locale principale
let venueB: string; // altro locale (c1 vi ha un premio)
let venueM: string; // soglia 2: una conferma può dare più premi
let venueN: string; // c1 non vi ha una card
let staffA: U;
let staffB: U;
let staffM: U;
let c1: U; // in A: 3 premi, senza premio, rejected, expired; in B: 1 premio
let c2: U; // in A: 1 premio
let c3: U; // in A: solo una richiesta pending
let cm: U; // in M: una conferma con 2 premi
let ids: Record<string, string>;

const hist = (venue: string, qs = "", cookie: string | null = staffA.token) =>
  request(baseUrl, `/api/venues/${venue}/requests/history${qs ? "?" + qs : ""}`, { cookie: cookie ?? undefined });
const mine = (cookie: string | undefined, qs = "") =>
  request(baseUrl, `/api/requests/mine${qs ? "?" + qs : ""}`, { cookie });
const idsOf = (r: Res): string[] => r.body.requests.map((x: any) => x.requestId);
const sorted = (a: string[]) => [...a].sort();
const confirm = (venue: string, id: string, cookie: string, stamps: number) =>
  request(baseUrl, `/api/venues/${venue}/requests/${id}/confirm`, { method: "POST", cookie, body: { stamps } });

/** Primo tocco (crea la card) + richiesta di timbro: restituisce l'id della richiesta pending. */
async function newPending(venue: string, cookie: string): Promise<string> {
  await request(baseUrl, `/api/venues/${venue}/visit`, { method: "POST", cookie });
  const v = await request(baseUrl, `/api/venues/${venue}/visit?requestStamp=1`, { method: "POST", cookie });
  return v.body.requestId as string;
}
/** Nuova richiesta su una card già esistente. */
const nextPending = async (venue: string, cookie: string) =>
  (await request(baseUrl, `/api/venues/${venue}/visit?requestStamp=1`, { method: "POST", cookie })).body.requestId as string;
const setCreatedAt = (id: string, ts: string) =>
  pool.query(`UPDATE stamp_requests SET created_at = $2::timestamptz WHERE id = $1`, [id, ts]);

beforeAll(async () => {
  ({ baseUrl, close: stop } = await startServer());
  venueA = await fx.newVenue("a", { reward: "Pizza margherita" });
  venueB = await fx.newVenue("b");
  venueM = await fx.newVenue("m", { stampsRequired: 2 });
  venueN = await fx.newVenue("n");
  staffA = await fx.newUserWithSession("staff-a");
  staffB = await fx.newUserWithSession("staff-b");
  staffM = await fx.newUserWithSession("staff-m");
  await fx.addMember(staffA.id, venueA, "staff");
  await fx.addMember(staffB.id, venueB, "staff");
  await fx.addMember(staffM.id, venueM, "staff");
  [c1, c2, c3, cm] = await Promise.all(["c1", "c2", "c3", "cm"].map((t) => fx.newUserWithSession(t)));
  ids = {};

  // c1 in A: tre premi (11 prodotti = 9-10 timbri + 1 premio), poi senza premio, rejected, expired
  ids.p1 = await newPending(venueA, c1.token);
  await confirm(venueA, ids.p1, staffA.token, 11);
  ids.p2 = await nextPending(venueA, c1.token);
  await confirm(venueA, ids.p2, staffA.token, 11);
  ids.p3 = await nextPending(venueA, c1.token);
  await confirm(venueA, ids.p3, staffA.token, 11);
  ids.noPrize = await nextPending(venueA, c1.token);
  await confirm(venueA, ids.noPrize, staffA.token, 3);
  ids.rejected = await nextPending(venueA, c1.token);
  await request(baseUrl, `/api/venues/${venueA}/requests/${ids.rejected}/reject`, { method: "POST", cookie: staffA.token });
  ids.expired = await nextPending(venueA, c1.token);
  await pool.query(`UPDATE stamp_requests SET expires_at = now() - interval '1 minute' WHERE id = $1`, [ids.expired]);
  // date controllate per i test su from/to (le altre restano a "adesso")
  await setCreatedAt(ids.p1, "2020-01-10T10:00:00Z");
  await setCreatedAt(ids.p2, "2020-02-10T10:00:00Z");

  // c1 in B: un premio
  ids.pB = await newPending(venueB, c1.token);
  await confirm(venueB, ids.pB, staffB.token, 11);

  // c2 in A: un premio (altro cliente, stesso locale)
  ids.c2p = await newPending(venueA, c2.token);
  await confirm(venueA, ids.c2p, staffA.token, 11);

  // c3 in A: richiesta ancora pending
  ids.pending = await newPending(venueA, c3.token);

  // cm in M (soglia 2): 7 prodotti = 2 timbri, premio, 2 timbri, premio, 1 timbro → due eventi redeem
  ids.multi = await newPending(venueM, cm.token);
  await confirm(venueM, ids.multi, staffM.token, 7);
});
afterAll(async () => {
  await fx.cleanup();
  await stop();
  await pool.end();
});

describe("GET storico — filtro reward", () => {
  it("reward=true restituisce solo richieste approvate con almeno un evento redeem", async () => {
    const r = await hist(venueA, "reward=true");
    expect(r.status).toBe(200);
    expect(sorted(idsOf(r))).toEqual(sorted([ids.p1, ids.p2, ids.p3, ids.c2p]));
    expect(idsOf(r)).not.toContain(ids.noPrize);
    expect(idsOf(r)).not.toContain(ids.rejected);
    for (const row of r.body.requests) {
      expect(row.status).toBe("approved");
      expect(row.rewardsRedeemed).toBeGreaterThanOrEqual(1);
    }
  });

  it("reward=true senza status ignora le richieste non approvate", async () => {
    const r = await hist(venueA, "reward=true");
    expect(idsOf(r)).not.toContain(ids.expired);
    expect(idsOf(r)).not.toContain(ids.pending);
  });

  it.each([["expired"], ["pending"], ["rejected"]])("reward=true con status=%s restituisce 200 e zero righe", async (status) => {
    for (const r of [await hist(venueA, `reward=true&status=${status}`), await mine(c1.token, `reward=true&status=${status}`)]) {
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ requests: [], total: 0, pageStart: 0, pageEnd: 0, prevCursor: null, nextCursor: null });
    }
  });

  it("reward=true con status=approved restituisce le richieste con premio", async () => {
    const r = await hist(venueA, "reward=true&status=approved");
    expect(sorted(idsOf(r))).toEqual(sorted([ids.p1, ids.p2, ids.p3, ids.c2p]));
  });

  it.each([["reward=false"], ["reward=abc"], ["reward="], ["reward=true&reward=true"]])(
    "%s → 400 su staff e cliente",
    async (qs) => {
      for (const r of [await hist(venueA, qs), await mine(c1.token, qs)]) {
        expect(r.status).toBe(400);
        expect(r.body.error).toBe("ValidationError");
        expect(r.body.details.map((d: any) => d.property)).toContain("reward");
      }
    },
  );

  it("cliente: vede solo le proprie richieste con premio", async () => {
    const r = await mine(c1.token, "reward=true");
    expect(r.status).toBe(200);
    expect(sorted(idsOf(r))).toEqual(sorted([ids.p1, ids.p2, ids.p3, ids.pB]));
    expect(idsOf(r)).not.toContain(ids.c2p); // premio di un altro utente nello stesso locale
    expect(r.body.total).toBe(4);
  });

  it("staff: solo le richieste con premio del proprio locale", async () => {
    const r = await hist(venueA, "reward=true");
    expect(r.body.total).toBe(4);
    expect(idsOf(r)).not.toContain(ids.pB); // premio di un altro locale
    expect(idsOf(r)).not.toContain(ids.multi);
  });

  it("staff: un locale altrui risponde 403 come un locale inesistente", async () => {
    const other = await hist(venueB, "reward=true", staffA.token);
    const missing = await hist("00000000-0000-4000-8000-000000000000", "reward=true", staffA.token);
    expect(other.status).toBe(403);
    expect(missing.status).toBe(403);
    expect(other.body).toEqual(missing.body);
  });

  it("total, pageEnd e nextCursor contano solo le righe con premio", async () => {
    const p1 = await hist(venueA, "reward=true&limit=2");
    expect(p1.body).toMatchObject({ total: 4, pageStart: 1, pageEnd: 2, prevCursor: null });
    expect(p1.body.requests).toHaveLength(2);
    expect(p1.body.nextCursor).toEqual(expect.any(String));

    const p2 = await hist(venueA, `reward=true&limit=2&cursor=${p1.body.nextCursor}`);
    expect(p2.body).toMatchObject({ total: 4, pageStart: 3, pageEnd: 4, nextCursor: null });
    expect(p2.body.requests).toHaveLength(2);
    expect(p2.body.prevCursor).toEqual(expect.any(String));

    expect(sorted([...idsOf(p1), ...idsOf(p2)])).toEqual(sorted([ids.p1, ids.p2, ids.p3, ids.c2p]));

    // lo stesso per il cliente (4 premi in due locali)
    const m1 = await mine(c1.token, "reward=true&limit=3");
    expect(m1.body).toMatchObject({ total: 4, pageStart: 1, pageEnd: 3 });
    const m2 = await mine(c1.token, `reward=true&limit=3&cursor=${m1.body.nextCursor}`);
    expect(m2.body).toMatchObject({ total: 4, pageStart: 4, pageEnd: 4, nextCursor: null });
  });

  it("si combina con from, to e venueId (cliente)", async () => {
    const window = await hist(venueA, "reward=true&from=2020-02-01&to=2020-02-28");
    expect(idsOf(window)).toEqual([ids.p2]);
    expect(window.body.total).toBe(1);

    const from = await mine(c1.token, "reward=true&from=2020-01-01&to=2020-01-31");
    expect(idsOf(from)).toEqual([ids.p1]);

    const byVenue = await mine(c1.token, `reward=true&venueId=${venueB}`);
    expect(idsOf(byVenue)).toEqual([ids.pB]);
    expect(byVenue.body.total).toBe(1);

    // locale senza card del cliente: 404 anche con il filtro
    expect((await mine(c1.token, `reward=true&venueId=${venueN}`)).status).toBe(404);
  });

  it("la richiesta con più eventi redeem compare una sola volta", async () => {
    const r = await hist(venueM, "reward=true", staffM.token);
    expect(r.status).toBe(200);
    expect(idsOf(r)).toEqual([ids.multi]);
    expect(r.body.total).toBe(1);
    expect(r.body.requests[0].rewardsRedeemed).toBe(2);
  });

  it("senza reward lo storico è invariato", async () => {
    const r = await hist(venueA);
    expect(r.body.total).toBe(8); // p1 p2 p3 noPrize rejected expired c2p pending
    expect(idsOf(r)).toEqual(expect.arrayContaining([ids.noPrize, ids.rejected, ids.expired, ids.pending]));
  });

  it("senza sessione risponde 401", async () => {
    expect((await hist(venueA, "reward=true", null)).status).toBe(401);
    expect((await mine(undefined, "reward=true")).status).toBe(401);
    expect((await mine(undefined, "reward=abc")).status).toBe(401);
  });
});
