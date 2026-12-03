/**
 * Operazioni del team Stampy su owner, staff e admin (B40): solo da script, mai da HTTP.
 * Ogni operazione è una transazione unica e idempotente. Output e messaggi d'errore portano solo id, mai email.
 */
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "../../../db";
import { Tx } from "../../../db/tx";
import { users, venueMembers, venues } from "../../../db/schema";
import accountSrv from "./account.service";

export type RemoveMembershipResult = {
  kind: "remove";
  userId: string;
  venueId: string;
  removed: boolean;
  role: "owner" | "staff" | null;
  venueLeftWithoutOwner: boolean;
};

export type AnonymizeMemberResult = {
  kind: "anonymize";
  userId: string;
  removedVenueIds: string[];
  wasPlatformAdmin: boolean;
  anonymized: boolean;
  venuesLeftWithoutOwner: string[];
};

export type MemberAdminResult = RemoveMembershipResult | AnonymizeMemberResult;

export type MemberAdminOptions = { allowLastOwner?: boolean };

export class UserNotFoundError extends Error {
  constructor(public readonly userId: string) {
    super(`Nessun utente con id ${userId}.`);
    this.name = "UserNotFoundError";
  }
}

export class VenueNotFoundError extends Error {
  constructor(public readonly venueId: string) {
    super(`Nessun locale con id ${venueId}.`);
    this.name = "VenueNotFoundError";
  }
}

export class LastOwnerError extends Error {
  constructor(public readonly venueIds: string[]) {
    super(`Ultimo owner dei locali: ${venueIds.join(", ")}.`);
    this.name = "LastOwnerError";
  }
}

export class MemberAdminService {
  /**
   * Toglie la membership dell'utente dal locale. Rifiuta l'ultimo owner salvo `allowLastOwner`.
   * Non membro → `removed: false` senza scritture (idempotente).
   */
  async removeMembership(userId: string, venueId: string, opts: MemberAdminOptions = {}): Promise<RemoveMembershipResult> {
    return db.transaction(async (tx) => {
      await this.lockUser(userId, tx);
      const [venue] = await tx.select({ id: venues.id }).from(venues).where(eq(venues.id, venueId)).for("update");
      if (!venue) throw new VenueNotFoundError(venueId);

      const [member] = await tx
        .select({ role: venueMembers.role })
        .from(venueMembers)
        .where(and(eq(venueMembers.userId, userId), eq(venueMembers.venueId, venueId)));
      if (!member) return { kind: "remove", userId, venueId, removed: false, role: null, venueLeftWithoutOwner: false };

      const leftWithoutOwner = member.role === "owner" && (await this.isLastOwner(userId, venueId, tx));
      if (leftWithoutOwner && !opts.allowLastOwner) throw new LastOwnerError([venueId]);

      await tx.delete(venueMembers).where(and(eq(venueMembers.userId, userId), eq(venueMembers.venueId, venueId)));
      return { kind: "remove", userId, venueId, removed: true, role: member.role, venueLeftWithoutOwner: leftWithoutOwner };
    });
  }

  /**
   * Toglie tutte le membership, poi `is_platform_admin`, poi anonimizza con `accountSrv.anonymizeUser`
   * (stessa transazione: tutto o niente). Rifiuta se l'utente è l'ultimo owner di un locale salvo `allowLastOwner`.
   */
  async anonymizeMember(userId: string, opts: MemberAdminOptions = {}): Promise<AnonymizeMemberResult> {
    return db.transaction(async (tx) => {
      const user = await this.lockUser(userId, tx);

      const memberships = await tx
        .select({ venueId: venueMembers.venueId, role: venueMembers.role })
        .from(venueMembers)
        .where(eq(venueMembers.userId, userId))
        .orderBy(venueMembers.venueId);

      const ownedVenueIds = memberships.filter((m) => m.role === "owner").map((m) => m.venueId);
      if (ownedVenueIds.length) {
        // locali in ordine di id: due esecuzioni parallele non vanno in deadlock e non tolgono entrambi gli owner
        await tx.select({ id: venues.id }).from(venues).where(inArray(venues.id, ownedVenueIds)).orderBy(venues.id).for("update");
      }
      const venuesLeftWithoutOwner: string[] = [];
      for (const venueId of ownedVenueIds) {
        if (await this.isLastOwner(userId, venueId, tx)) venuesLeftWithoutOwner.push(venueId);
      }
      if (venuesLeftWithoutOwner.length && !opts.allowLastOwner) throw new LastOwnerError(venuesLeftWithoutOwner);

      if (memberships.length) await tx.delete(venueMembers).where(eq(venueMembers.userId, userId));
      if (user.isPlatformAdmin) {
        await tx
          .update(users)
          .set({ isPlatformAdmin: false })
          .where(and(eq(users.id, userId), eq(users.isPlatformAdmin, true)));
      }
      const anonymized = await accountSrv.anonymizeUser(userId, tx);

      return {
        kind: "anonymize",
        userId,
        removedVenueIds: memberships.map((m) => m.venueId),
        wasPlatformAdmin: user.isPlatformAdmin,
        anonymized,
        venuesLeftWithoutOwner,
      };
    });
  }

  private async lockUser(userId: string, tx: Tx) {
    const [user] = await tx
      .select({ isPlatformAdmin: users.isPlatformAdmin })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (!user) throw new UserNotFoundError(userId);
    return user;
  }

  /** Vero se nel locale non c'è nessun altro owner. Il chiamante tiene il lock sulla riga del locale. */
  private async isLastOwner(userId: string, venueId: string, tx: Tx): Promise<boolean> {
    const [other] = await tx
      .select({ one: sql<number>`1` })
      .from(venueMembers)
      .where(and(eq(venueMembers.venueId, venueId), eq(venueMembers.role, "owner"), ne(venueMembers.userId, userId)))
      .limit(1);
    return !other;
  }
}

/** Testo per il terminale: solo id, mai email. */
export function formatResult(r: MemberAdminResult): string {
  const lines: string[] = [];
  if (r.kind === "remove") {
    lines.push(
      r.removed
        ? `Membership tolta: utente ${r.userId}, locale ${r.venueId} (ruolo ${r.role}).`
        : `Nessuna modifica: l'utente ${r.userId} non è membro del locale ${r.venueId}.`,
    );
    if (r.venueLeftWithoutOwner) lines.push(`ATTENZIONE: il locale ${r.venueId} è rimasto senza owner.`);
    return lines.join("\n");
  }

  if (!r.anonymized && !r.removedVenueIds.length && !r.wasPlatformAdmin) {
    return `Nessuna modifica: l'utente ${r.userId} era già anonimizzato.`;
  }
  lines.push(`Utente ${r.userId}${r.anonymized ? " anonimizzato." : ": era già anonimizzato."}`);
  lines.push(`Membership tolte: ${r.removedVenueIds.length ? r.removedVenueIds.join(", ") : "nessuna"}.`);
  lines.push(`is_platform_admin tolto: ${r.wasPlatformAdmin ? "sì" : "no"}.`);
  for (const venueId of r.venuesLeftWithoutOwner) lines.push(`ATTENZIONE: il locale ${venueId} è rimasto senza owner.`);
  return lines.join("\n");
}

export default new MemberAdminService();
