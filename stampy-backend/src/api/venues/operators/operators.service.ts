import { and, asc, eq, exists, inArray, isNotNull } from "drizzle-orm";
import { db } from "../../../db";
import { stampRequests, users, venueMembers } from "../../../db/schema";
import { RequestStatus } from "../../../db/types";

export type Operator = {
  userId: string;
  displayName: string | null;
  email: string | null;
  isMember: boolean;
};

/** Richieste del locale approvate o rifiutate da `userId` (un id, o la colonna da correlare). */
const handledIn = (venueId: string, userId: string | typeof users.id) =>
  db
    .select({ id: stampRequests.id })
    .from(stampRequests)
    .where(
      and(
        eq(stampRequests.venueId, venueId),
        eq(stampRequests.resolvedBy, userId),
        inArray(stampRequests.status, [RequestStatus.approved, RequestStatus.rejected]),
      ),
    );

export class OperatorsService {
  async hasHandled(venueId: string, userId: string): Promise<boolean> {
    const [handled] = await handledIn(venueId, userId).limit(1);
    return !!handled;
  }

  /**
   * Chi ha approvato o rifiutato almeno una richiesta del locale, membro o no. Niente sugli altri locali:
   * sia le richieste sia la membership sono filtrate per `venueId`. Un utente anonimizzato ha già
   * nome ed email a NULL. Ordine: nome, email, id (i NULL in fondo).
   */
  async listByVenue(venueId: string): Promise<Operator[]> {
    return db
      .select({
        userId: users.id,
        displayName: users.displayName,
        email: users.email,
        isMember: isNotNull(venueMembers.userId).mapWith(Boolean),
      })
      .from(users)
      .leftJoin(venueMembers, and(eq(venueMembers.userId, users.id), eq(venueMembers.venueId, venueId)))
      .where(exists(handledIn(venueId, users.id)))
      .orderBy(asc(users.displayName), asc(users.email), asc(users.id));
  }
}

export default new OperatorsService();
