import { readonly, ref } from 'vue'

// «Coda N» in the tablet/desktop header (F39-4): the number exists only on the queue page, where the queue view already
// knows it; nowhere else is there a second polling. The queue view sets it (`setQueueCount(n)`) and clears it when it
// leaves (`setQueueCount(null)`); the layout only reads it. `null` = «Coda» without a number.
const count = ref<number | null>(null)

export const queueCount = readonly(count)
export function setQueueCount(n: number | null) {
  count.value = n
}
