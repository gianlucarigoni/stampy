/** Groups of 4 for a card code shown to people ("44EE7A5B" -> ["44EE", "7A5B"]). Only for display: the value stays whole. */
export function codeGroups(code: string): string[] {
  return code.match(/.{1,4}/g) ?? []
}

/**
 * The stamps of a confirmed request that are "new": the last `added` filled ones (B18). The backend sends `stampsAdded`;
 * the split of stamps and rewards is never recomputed here (`splitStamps` lives in the backend), this only decides
 * which circles of the card to animate. Clamped so a strange pair of numbers never animates more than what is filled.
 */
export function newStampCount(count: number, added: number): number {
  return Math.max(0, Math.min(added, count))
}
