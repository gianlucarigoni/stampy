// F26: the «Gestita da» filter of the venue history (owner only). Menu texts for the people B51 returns.
import type { Operator } from '@/api/endpoints'
import type { SelectOption } from '@/components/ui/AppSelect.vue'

export type OperatorFilter =
  | { status: 'unknown' } // the role is not known yet: an `operatorId` in the URL is kept meanwhile
  | { status: 'none' } // not an owner, or fewer than 2 people: no field, `operatorId` leaves the URL
  | { status: 'loading' }
  | { status: 'error'; retrying: boolean }
  | { status: 'ready'; options: SelectOption[] }

/**
 * One option per person, in the backend's order: the name; the email only when the name is missing or shared; «(ex)» for
 * who is not a member any more; «Utente rimosso» for an anonymised user (numbered when more than one, or they would be
 * identical).
 */
export function operatorOptions(operators: Operator[]): SelectOption[] {
  const nameOf = (o: Operator) => o.displayName?.trim() || null
  const key = (name: string) => name.toLocaleLowerCase('it-IT')
  const names = new Map<string, number>()
  let removed = 0
  for (const o of operators) {
    const name = nameOf(o)
    if (name) names.set(key(name), (names.get(key(name)) ?? 0) + 1)
    else if (!o.email) removed++
  }
  let n = 0
  return operators.map((o) => {
    const name = nameOf(o)
    if (!name && !o.email) return { value: o.userId, label: removed > 1 ? `Utente rimosso ${++n}` : 'Utente rimosso' }
    const shared = name !== null && names.get(key(name))! > 1
    const text = name === null ? o.email! : shared && o.email ? `${name} · ${o.email}` : name
    return { value: o.userId, label: o.isMember ? text : `${text} (ex)` }
  })
}
