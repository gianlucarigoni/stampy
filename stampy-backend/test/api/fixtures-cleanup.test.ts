/**
 * Pulizia delle fixture dei test `api/` (T14): `makeFixtures().cleanup()` deve togliere anche gli utenti
 * anonimizzati (email NULL), cercandoli per id.
 *
 * Tocca il DB del worktree. Dati `fx-cleanup-*@test.it` e `fx-cleanup-other-*@test.it`, eliminati dai test stessi.
 */
import { afterAll, describe, expect, it } from "vitest";
import { db, pool } from "../../src/db";
import accountSrv from "../../src/api/auth/account/account.service";
import authEventsSrv from "../../src/api/auth/auth-events/auth-events.service";
import { makeFixtures } from "../helpers/fixtures";

const count = async (sql: string, params: unknown[]) => (await pool.query(sql, params)).rows[0].n as number;
const users = (id: string) => count(`SELECT count(*)::int AS n FROM users WHERE id = $1`, [id]);
const sessions = (id: string) => count(`SELECT count(*)::int AS n FROM sessions WHERE user_id = $1`, [id]);
const authEvents = (id: string) => count(`SELECT count(*)::int AS n FROM auth_events WHERE user_id = $1`, [id]);
const anonymize = (userId: string) => db.transaction((tx) => accountSrv.anonymizeUser(userId, tx));

afterAll(async () => {
  await pool.end();
});

describe("makeFixtures().cleanup", () => {
  it("elimina l'utente anonimizzato creato con newUser, con le sue sessioni e i suoi auth_events", async () => {
    const fx = makeFixtures("fx-cleanup");
    const u = await fx.newUser("anon");
    await fx.newSession(u.id);
    expect(await anonymize(u.id)).toBe(true);
    expect(await authEvents(u.id)).toBe(1); // session_revoked

    await fx.cleanup();

    expect(await users(u.id)).toBe(0);
    expect(await sessions(u.id)).toBe(0);
    expect(await authEvents(u.id)).toBe(0);
  });

  it("elimina ancora l'utente non anonimizzato, trovato per email, e gli auth_events con il solo subject_hash", async () => {
    const fx = makeFixtures("fx-cleanup");
    const u = await fx.newUser("plain");
    await fx.newSession(u.id);
    const hash = authEventsSrv.hashSubject(u.email);
    await pool.query(`INSERT INTO auth_events (type, subject_hash) VALUES ('otp_sent', $1)`, [hash]);

    await fx.cleanup();

    expect(await users(u.id)).toBe(0);
    expect(await sessions(u.id)).toBe(0);
    expect(await count(`SELECT count(*)::int AS n FROM auth_events WHERE subject_hash = $1`, [hash])).toBe(0);
  });

  it("non tocca gli utenti di un altro makeFixtures", async () => {
    const fx = makeFixtures("fx-cleanup");
    const other = makeFixtures("fx-cleanup-other");
    const mine = await fx.newUser("mine");
    const theirs = await other.newUser("theirs");
    await anonymize(mine.id);
    await anonymize(theirs.id);

    await fx.cleanup();

    expect(await users(mine.id)).toBe(0);
    expect(await users(theirs.id)).toBe(1);

    await other.cleanup();
    expect(await users(theirs.id)).toBe(0);
  });
});
