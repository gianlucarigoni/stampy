/**
 * Script del team per owner, staff e admin (B40): `memberAdminSrv.removeMembership` e `anonymizeMember`,
 * `formatResult` e i due CLI (`scripts/remove-member.ts`, `scripts/anonymize-member.ts`).
 *
 * Tocca il DB del worktree. Dati `member-admin-*@test.it`, eliminati in afterAll
 * (gli utenti anonimizzati, senza email, si eliminano per id).
 */
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { db, pool } from "../../src/db";
import accountSrv from "../../src/api/auth/account/account.service";
import memberAdminSrv, {
  LastOwnerError,
  UserNotFoundError,
  VenueNotFoundError,
  formatResult,
} from "../../src/api/auth/account/member-admin.service";
import { makeFixtures } from "../helpers/fixtures";

const fx = makeFixtures("member-admin");
const userIds: string[] = [];
const MISSING = "00000000-0000-4000-8000-000000000000";
const BACKEND = path.resolve(__dirname, "../..");
const run = promisify(execFile);

async function newUser(tag: string, o: { admin?: boolean } = {}) {
  const u = await fx.newUser(tag);
  userIds.push(u.id);
  if (o.admin) await pool.query(`UPDATE users SET is_platform_admin = true WHERE id = $1`, [u.id]);
  return u;
}

const one = async (sql: string, params: unknown[]) => (await pool.query(sql, params)).rows[0];
const count = async (sql: string, params: unknown[]) => (await pool.query(sql, params)).rows[0].n as number;
const membership = (userId: string, venueId: string) =>
  one(`SELECT role FROM venue_members WHERE user_id = $1 AND venue_id = $2`, [userId, venueId]);
const owners = (venueId: string) =>
  count(`SELECT count(*)::int AS n FROM venue_members WHERE venue_id = $1 AND role = 'owner'`, [venueId]);
const userRow = (id: string) =>
  one(`SELECT email, display_name, is_platform_admin, anonymized_at FROM users WHERE id = $1`, [id]);
const liveSessions = (userId: string) =>
  count(`SELECT count(*)::int AS n FROM sessions WHERE user_id = $1 AND revoked_at IS NULL`, [userId]);

/** Card + richiesta approvata + evento timbro, nel locale dato. */
async function addCardWithHistory(userId: string, venueId: string, operatorId: string) {
  const promo = (await one(`SELECT id FROM promotions WHERE venue_id = $1`, [venueId])).id as string;
  const card = (
    await one(
      `INSERT INTO cards (user_id, venue_id, promotion_id, stamps_count, public_code, wallet_provider, wallet_object_id)
       VALUES ($1, $2, $3, 3, $4, 'google', $5) RETURNING id`,
      [userId, venueId, promo, `M${userIds.length}${Date.now().toString(36)}`.slice(0, 8).toUpperCase(), `obj-ma-${userId}`],
    )
  ).id as string;
  const req = (
    await one(
      `INSERT INTO stamp_requests (card_id, venue_id, status, expires_at, resolved_at, resolved_by)
       VALUES ($1, $2, 'approved', now() + interval '1 day', now(), $3) RETURNING id`,
      [card, venueId, operatorId],
    )
  ).id as string;
  await pool.query(
    `INSERT INTO stamp_events (card_id, venue_id, promotion_id, operator_id, request_id, type, quantity, idempotency_key)
     VALUES ($1, $2, $3, $4, $5, 'stamp', 3, $6)`,
    [card, venueId, promo, operatorId, req, `${req}:0`],
  );
  return { card, req };
}

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await fx.cleanup();
  // fx.cleanup trova gli utenti per email: quelli anonimizzati (email NULL) restano, si tolgono per id
  if (userIds.length) {
    await pool.query(`DELETE FROM stamp_events WHERE operator_id = ANY($1)`, [userIds]);
    await pool.query(`DELETE FROM venue_members WHERE user_id = ANY($1)`, [userIds]);
    await pool.query(`DELETE FROM sessions WHERE user_id = ANY($1)`, [userIds]);
    await pool.query(`DELETE FROM auth_events WHERE user_id = ANY($1)`, [userIds]);
    await pool.query(`DELETE FROM auth_identities WHERE user_id = ANY($1)`, [userIds]);
    await pool.query(`DELETE FROM users WHERE id = ANY($1)`, [userIds]);
  }
  await pool.end();
});

describe("memberAdminSrv.removeMembership", () => {
  describe("staff", () => {
    it("toglie la riga dello staff dal locale A; restituisce { removed: true, role: 'staff' }", async () => {
      const a = await fx.newVenue("rm-a");
      const s = await newUser("rm-s");
      await fx.addMember(s.id, a, "staff");

      const r = await memberAdminSrv.removeMembership(s.id, a);

      expect(r).toMatchObject({ kind: "remove", userId: s.id, venueId: a, removed: true, role: "staff" });
      expect(await membership(s.id, a)).toBeUndefined();
    });

    it("non tocca la membership dello stesso utente nel locale B né gli altri membri di A", async () => {
      const a = await fx.newVenue("iso-a");
      const b = await fx.newVenue("iso-b");
      const s = await newUser("iso-s");
      const o = await newUser("iso-o");
      await fx.addMember(s.id, a, "staff");
      await fx.addMember(s.id, b, "staff");
      await fx.addMember(o.id, a, "owner");

      await memberAdminSrv.removeMembership(s.id, a);

      expect(await membership(s.id, b)).toEqual({ role: "staff" });
      expect(await membership(o.id, a)).toEqual({ role: "owner" });
    });

    it("non tocca utente, sessioni, card né is_platform_admin", async () => {
      const a = await fx.newVenue("keep-a");
      const s = await newUser("keep-s", { admin: true });
      await fx.addMember(s.id, a, "staff");
      await fx.newSession(s.id);
      const { card } = await addCardWithHistory(s.id, a, s.id);
      const before = await userRow(s.id);

      await memberAdminSrv.removeMembership(s.id, a);

      expect(await userRow(s.id)).toEqual(before);
      expect(before.is_platform_admin).toBe(true);
      expect(await liveSessions(s.id)).toBe(1);
      expect(await one(`SELECT stamps_count FROM cards WHERE id = $1`, [card])).toEqual({ stamps_count: 3 });
    });
  });

  describe("ultimo owner", () => {
    it("rifiuta con LastOwner se è l'unico owner (anche con uno staff nel locale) e non c'è allowLastOwner; nessuna scrittura", async () => {
      const a = await fx.newVenue("last-a");
      const o = await newUser("last-o");
      const s = await newUser("last-s");
      await fx.addMember(o.id, a, "owner");
      await fx.addMember(s.id, a, "staff");

      const err = await memberAdminSrv.removeMembership(o.id, a).catch((e: unknown) => e);

      expect(err).toBeInstanceOf(LastOwnerError);
      expect((err as LastOwnerError).venueIds).toEqual([a]);
      expect(await membership(o.id, a)).toEqual({ role: "owner" });
      expect(await membership(s.id, a)).toEqual({ role: "staff" });
    });

    it("con due owner toglie quello indicato senza opzione", async () => {
      const a = await fx.newVenue("two-a");
      const o1 = await newUser("two-o1");
      const o2 = await newUser("two-o2");
      await fx.addMember(o1.id, a, "owner");
      await fx.addMember(o2.id, a, "owner");

      const r = await memberAdminSrv.removeMembership(o1.id, a);

      expect(r).toMatchObject({ removed: true, role: "owner", venueLeftWithoutOwner: false });
      expect(await membership(o1.id, a)).toBeUndefined();
      expect(await owners(a)).toBe(1);
    });

    it("con allowLastOwner toglie l'ultimo owner; il risultato segnala il locale rimasto senza owner", async () => {
      const a = await fx.newVenue("allow-a");
      const o = await newUser("allow-o");
      await fx.addMember(o.id, a, "owner");

      const r = await memberAdminSrv.removeMembership(o.id, a, { allowLastOwner: true });

      expect(r).toMatchObject({ removed: true, role: "owner", venueLeftWithoutOwner: true });
      expect(await owners(a)).toBe(0);
    });

    it("race: due owner di A tolti in parallelo senza opzione → uno riesce, l'altro LastOwner, A ha ancora un owner", async () => {
      const a = await fx.newVenue("race-a");
      const o1 = await newUser("race-o1");
      const o2 = await newUser("race-o2");
      await fx.addMember(o1.id, a, "owner");
      await fx.addMember(o2.id, a, "owner");

      const res = await Promise.allSettled([
        memberAdminSrv.removeMembership(o1.id, a),
        memberAdminSrv.removeMembership(o2.id, a),
      ]);

      expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      const rejected = res.filter((r): r is PromiseRejectedResult => r.status === "rejected");
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason).toBeInstanceOf(LastOwnerError);
      expect(await owners(a)).toBe(1);
    });
  });

  describe("idempotenza ed errori", () => {
    it("seconda esecuzione: { removed: false }, nessun errore, stato identico", async () => {
      const a = await fx.newVenue("idem-a");
      const s = await newUser("idem-s");
      const o = await newUser("idem-o");
      await fx.addMember(s.id, a, "staff");
      await fx.addMember(o.id, a, "owner");
      await memberAdminSrv.removeMembership(s.id, a);

      const r = await memberAdminSrv.removeMembership(s.id, a);

      expect(r).toMatchObject({ removed: false, role: null });
      expect(await membership(s.id, a)).toBeUndefined();
      expect(await membership(o.id, a)).toEqual({ role: "owner" });
    });

    it("utente non membro di A: { removed: false }, nessuna scrittura", async () => {
      const a = await fx.newVenue("nm-a");
      const u = await newUser("nm-u");
      const o = await newUser("nm-o");
      await fx.addMember(o.id, a, "owner");

      const r = await memberAdminSrv.removeMembership(u.id, a);

      expect(r).toMatchObject({ removed: false, role: null, venueLeftWithoutOwner: false });
      expect(await owners(a)).toBe(1);
    });

    it("utente inesistente → UserNotFound; locale inesistente → VenueNotFound; nessuna scrittura", async () => {
      const a = await fx.newVenue("err-a");
      const s = await newUser("err-s");
      await fx.addMember(s.id, a, "staff");

      await expect(memberAdminSrv.removeMembership(MISSING, a)).rejects.toBeInstanceOf(UserNotFoundError);
      await expect(memberAdminSrv.removeMembership(s.id, MISSING)).rejects.toBeInstanceOf(VenueNotFoundError);
      expect(await membership(s.id, a)).toEqual({ role: "staff" });
    });
  });
});

describe("memberAdminSrv.anonymizeMember", () => {
  describe("staff e owner", () => {
    it("staff in A e B: toglie entrambe le membership, poi anonimizza (email e nome null, anonymized_at, sessioni revocate)", async () => {
      const a = await fx.newVenue("an-a");
      const b = await fx.newVenue("an-b");
      const s = await newUser("an-s");
      await fx.addMember(s.id, a, "staff");
      await fx.addMember(s.id, b, "staff");
      await fx.newSession(s.id);

      const r = await memberAdminSrv.anonymizeMember(s.id);

      expect(r).toMatchObject({ kind: "anonymize", userId: s.id, wasPlatformAdmin: false, anonymized: true, venuesLeftWithoutOwner: [] });
      expect([...r.removedVenueIds].sort()).toEqual([a, b].sort());
      expect(await count(`SELECT count(*)::int AS n FROM venue_members WHERE user_id = $1`, [s.id])).toBe(0);
      const row = await userRow(s.id);
      expect(row.email).toBeNull();
      expect(row.display_name).toBeNull();
      expect(row.anonymized_at).not.toBeNull();
      expect(await liveSessions(s.id)).toBe(0);
    });

    it("chiama accountSrv.anonymizeUser una volta con (userId, tx) della transazione", async () => {
      const a = await fx.newVenue("spy-a");
      const s = await newUser("spy-s");
      await fx.addMember(s.id, a, "staff");
      const spy = vi.spyOn(accountSrv, "anonymizeUser");

      await memberAdminSrv.anonymizeMember(s.id);

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toBe(s.id);
      expect(spy.mock.calls[0][1]).toBeDefined();
      expect(spy.mock.calls[0][1]).not.toBe(db);
    });

    it("owner con un altro owner in A: procede", async () => {
      const a = await fx.newVenue("an2-a");
      const o1 = await newUser("an2-o1");
      const o2 = await newUser("an2-o2");
      await fx.addMember(o1.id, a, "owner");
      await fx.addMember(o2.id, a, "owner");

      const r = await memberAdminSrv.anonymizeMember(o1.id);

      expect(r).toMatchObject({ removedVenueIds: [a], anonymized: true, venuesLeftWithoutOwner: [] });
      expect(await owners(a)).toBe(1);
    });

    it("ultimo owner di A (e staff in B) senza opzione → LastOwner con [A]; nulla cambia: membership A e B, email, sessioni", async () => {
      const a = await fx.newVenue("anl-a");
      const b = await fx.newVenue("anl-b");
      const o = await newUser("anl-o");
      await fx.addMember(o.id, a, "owner");
      await fx.addMember(o.id, b, "staff");
      await fx.newSession(o.id);

      const err = await memberAdminSrv.anonymizeMember(o.id).catch((e: unknown) => e);

      expect(err).toBeInstanceOf(LastOwnerError);
      expect((err as LastOwnerError).venueIds).toEqual([a]);
      expect(await membership(o.id, a)).toEqual({ role: "owner" });
      expect(await membership(o.id, b)).toEqual({ role: "staff" });
      expect((await userRow(o.id)).email).toBe(o.email);
      expect(await liveSessions(o.id)).toBe(1);
    });

    it("ultimo owner con allowLastOwner: procede e il risultato elenca A tra i locali rimasti senza owner", async () => {
      const a = await fx.newVenue("anla-a");
      const o = await newUser("anla-o");
      await fx.addMember(o.id, a, "owner");

      const r = await memberAdminSrv.anonymizeMember(o.id, { allowLastOwner: true });

      expect(r).toMatchObject({ removedVenueIds: [a], anonymized: true, venuesLeftWithoutOwner: [a] });
      expect(await owners(a)).toBe(0);
      expect((await userRow(o.id)).email).toBeNull();
    });
  });

  describe("admin di piattaforma", () => {
    it("admin senza membership: is_platform_admin → false e utente anonimizzato", async () => {
      const adm = await newUser("adm", { admin: true });

      const r = await memberAdminSrv.anonymizeMember(adm.id);

      expect(r).toMatchObject({ removedVenueIds: [], wasPlatformAdmin: true, anonymized: true });
      const row = await userRow(adm.id);
      expect(row.is_platform_admin).toBe(false);
      expect(row.email).toBeNull();
    });

    it("admin owner di A con un altro owner: membership tolta, flag false, anonimizzato", async () => {
      const a = await fx.newVenue("adm-a");
      const adm = await newUser("adm-o", { admin: true });
      const o2 = await newUser("adm-o2");
      await fx.addMember(adm.id, a, "owner");
      await fx.addMember(o2.id, a, "owner");

      const r = await memberAdminSrv.anonymizeMember(adm.id);

      expect(r).toMatchObject({ removedVenueIds: [a], wasPlatformAdmin: true, anonymized: true });
      expect(await membership(adm.id, a)).toBeUndefined();
      expect((await userRow(adm.id)).is_platform_admin).toBe(false);
    });
  });

  describe("isolamento", () => {
    it("altri membri, altri admin e altri utenti invariati", async () => {
      const a = await fx.newVenue("oth-a");
      const s = await newUser("oth-s");
      const s2 = await newUser("oth-s2");
      const o = await newUser("oth-o");
      const adm2 = await newUser("oth-adm2", { admin: true });
      const cust = await newUser("oth-cust");
      await fx.addMember(s.id, a, "staff");
      await fx.addMember(s2.id, a, "staff");
      await fx.addMember(o.id, a, "owner");
      await fx.newSession(s2.id);
      await fx.newSession(adm2.id);
      await fx.newSession(cust.id);
      const { card } = await addCardWithHistory(cust.id, a, o.id);
      const before = await Promise.all([s2, o, adm2, cust].map((u) => userRow(u.id)));

      await memberAdminSrv.anonymizeMember(s.id);

      expect(await Promise.all([s2, o, adm2, cust].map((u) => userRow(u.id)))).toEqual(before);
      expect(await membership(s2.id, a)).toEqual({ role: "staff" });
      expect(await membership(o.id, a)).toEqual({ role: "owner" });
      for (const u of [s2, adm2, cust]) expect(await liveSessions(u.id)).toBe(1);
      expect(await one(`SELECT user_id, stamps_count FROM cards WHERE id = $1`, [card])).toEqual({
        user_id: cust.id,
        stamps_count: 3,
      });
    });

    it("card, richieste e stamp_events dell'utente restano", async () => {
      const a = await fx.newVenue("own-a");
      const s = await newUser("own-s");
      const o = await newUser("own-o");
      await fx.addMember(s.id, a, "staff");
      await fx.addMember(o.id, a, "owner");
      const { card, req } = await addCardWithHistory(s.id, a, s.id);

      await memberAdminSrv.anonymizeMember(s.id);

      expect(await one(`SELECT user_id, stamps_count FROM cards WHERE id = $1`, [card])).toEqual({
        user_id: s.id,
        stamps_count: 3,
      });
      expect(await one(`SELECT status, resolved_by FROM stamp_requests WHERE id = $1`, [req])).toEqual({
        status: "approved",
        resolved_by: s.id,
      });
      expect(await count(`SELECT count(*)::int AS n FROM stamp_events WHERE request_id = $1`, [req])).toBe(1);
    });
  });

  describe("atomicità", () => {
    it("se anonymizeUser fallisce non resta nulla di parziale: membership presenti, is_platform_admin true, email intatta", async () => {
      const a = await fx.newVenue("atom-a");
      const adm = await newUser("atom", { admin: true });
      const o2 = await newUser("atom-o2");
      await fx.addMember(adm.id, a, "owner");
      await fx.addMember(o2.id, a, "owner");
      vi.spyOn(accountSrv, "anonymizeUser").mockRejectedValueOnce(new Error("boom"));

      await expect(memberAdminSrv.anonymizeMember(adm.id)).rejects.toThrow("boom");

      expect(await membership(adm.id, a)).toEqual({ role: "owner" });
      const row = await userRow(adm.id);
      expect(row.is_platform_admin).toBe(true);
      expect(row.email).toBe(adm.email);
    });
  });

  describe("idempotenza", () => {
    it("seconda esecuzione: nessun errore, niente da fare, anonymized_at invariato", async () => {
      const a = await fx.newVenue("anid-a");
      const adm = await newUser("anid", { admin: true });
      await fx.addMember(adm.id, a, "staff");
      await memberAdminSrv.anonymizeMember(adm.id);
      const first = (await userRow(adm.id)).anonymized_at;

      const r = await memberAdminSrv.anonymizeMember(adm.id);

      expect(r).toEqual({
        kind: "anonymize",
        userId: adm.id,
        removedVenueIds: [],
        wasPlatformAdmin: false,
        anonymized: false,
        venuesLeftWithoutOwner: [],
      });
      expect((await userRow(adm.id)).anonymized_at).toEqual(first);
    });

    it("utente inesistente → UserNotFound, nessuna scrittura", async () => {
      await expect(memberAdminSrv.anonymizeMember(MISSING)).rejects.toBeInstanceOf(UserNotFoundError);
    });
  });
});

describe("formatResult", () => {
  const userId = "11111111-1111-4111-8111-111111111111";
  const venueId = "22222222-2222-4222-8222-222222222222";

  it("removeMembership: contiene userId e venueId, nessuna '@'", () => {
    const out = formatResult({ kind: "remove", userId, venueId, removed: true, role: "owner", venueLeftWithoutOwner: true });
    expect(out).toContain(userId);
    expect(out).toContain(venueId);
    expect(out).not.toContain("@");
  });

  it("anonymizeMember: contiene userId e i venueId, nessuna '@'", () => {
    const out = formatResult({
      kind: "anonymize",
      userId,
      removedVenueIds: [venueId],
      wasPlatformAdmin: true,
      anonymized: true,
      venuesLeftWithoutOwner: [venueId],
    });
    expect(out).toContain(userId);
    expect(out).toContain(venueId);
    expect(out).not.toContain("@");
  });

  it("il messaggio di LastOwner contiene solo id", () => {
    const msg = new LastOwnerError([venueId]).message;
    expect(msg).toContain(venueId);
    expect(msg).not.toContain("@");
  });
});

describe("CLI", () => {
  // NODE_ENV=development accende il logger di Drizzle (query e parametri): l'email non deve comparire comunque.
  // tsx diretto e non `npx`: con loglevel notice npx ristampa la riga di comando, email compresa.
  const cli = (script: string, args: string[]) =>
    run(path.join(BACKEND, "node_modules/.bin/tsx"), ["--env-file=.env", `scripts/${script}`, ...args], {
      cwd: BACKEND,
      env: { ...process.env, NODE_ENV: "development" },
    }).then(
      (r) => ({ code: 0, stdout: r.stdout, stderr: r.stderr }),
      (e: { code?: number; stdout: string; stderr: string }) => ({ code: e.code ?? 1, stdout: e.stdout, stderr: e.stderr }),
    );

  it("anonymize-member.ts <email>: exit 0, stdout con userId, senza l'email", async () => {
    const a = await fx.newVenue("cli-a");
    const s = await newUser("cli-s");
    await fx.addMember(s.id, a, "staff");

    const r = await cli("anonymize-member.ts", [s.email]);

    expect(r.code).toBe(0);
    expect(r.stdout).toContain(s.id);
    expect(r.stdout + r.stderr).not.toContain(s.email);
    expect((await userRow(s.id)).email).toBeNull();
  }, 60_000);

  it("remove-member.ts sull'ultimo owner senza --allow-last-owner: exit ≠ 0, nessuna email in output, nessuna scrittura", async () => {
    const a = await fx.newVenue("cli-last");
    const slug = (await one(`SELECT slug FROM venues WHERE id = $1`, [a])).slug as string;
    const o = await newUser("cli-o");
    await fx.addMember(o.id, a, "owner");

    const r = await cli("remove-member.ts", [o.email, slug]);

    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain(a);
    expect(r.stdout + r.stderr).not.toContain(o.email);
    expect(await membership(o.id, a)).toEqual({ role: "owner" });
  }, 60_000);
});
