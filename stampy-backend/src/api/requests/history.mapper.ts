import { HistoryItem, HistoryPage } from "./requests.service";

type HistoryRowOpts = { withVenueName?: boolean; withResolverName?: boolean };

/**
 * Riga dello storico come esce dall'API: sempre mappata a mano, mai la riga del DB, mai l'email (solo il nome del cliente, `displayName`, B39).
 * Lo stesso formato serve staff e cliente; il nome del locale lo vede solo il cliente
 * (lo staff è già dentro un locale) e il nome di chi ha gestito la richiesta solo lo staff (B53):
 * i due campi vanno chiesti esplicitamente da chi chiama.
 */
export function historyRow(r: HistoryItem, opts: HistoryRowOpts = {}) {
  return {
    requestId: r.requestId,
    publicCode: r.publicCode,
    displayName: r.displayName,
    ...(opts.withVenueName ? { venueName: r.venueName } : {}),
    ...(opts.withResolverName ? { resolverDisplayName: r.resolverDisplayName } : {}),
    status: r.status,
    createdAt: r.createdAt,
    resolvedAt: r.resolvedAt,
    stamps: r.stamps,
    stampsAdded: r.stampsAdded,
    rewardsRedeemed: r.rewardsRedeemed,
    reward: r.reward,
  };
}

/** Pagina dello storico: righe mappate più totale, posizione («1–50 su 122») e cursori (null agli estremi). */
export function historyPage(p: HistoryPage, opts: HistoryRowOpts = {}) {
  return {
    requests: p.items.map((r) => historyRow(r, opts)),
    total: p.total,
    pageStart: p.pageStart,
    pageEnd: p.pageEnd,
    prevCursor: p.prevCursor,
    nextCursor: p.nextCursor,
  };
}
