<script setup lang="ts">
// The customer's card of one venue, with the venue's real branding as in Google Wallet (D16, P5, B30, F18). Branding
// only here, in the Profile: the card shown during a request stays the same for everyone.
// Two faces (F18), both in the venue's color with the same header (logo, name, prize) in the full color; below it the
// color fades gradually towards the bottom. On that changing background every element brings its own small light base
// in the venue's tint: the status is a pill (the prize pink when full), each stamp (`StampMark`, the same on any venue
// color) sits in a light round slot, the official Wallet button on a light plate (Google wants it on light).
// The card flips with the 44x44 control in the top-right corner or with a horizontal swipe (either direction, the turn
// follows the finger); CSS-only rotation, none with reduced motion. The hidden face is `inert` and `aria-hidden`.
// Without `saveUrl` there is no back, no control and no swipe.
import { computed, nextTick, ref } from 'vue'
import GoogleWalletButton from '@/components/GoogleWalletButton.vue'
import StampMark from '@/components/StampMark.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import AppIconButton from '@/components/ui/AppIconButton.vue'
import type { MyCard } from '@/api/endpoints'
import { textColorOn } from '@/utils/color'

const props = defineProps<{ card: MyCard }>()

/** At or below this many missing stamps the status counts down ("Mancano N timbri") instead of up ("Hai N timbri"). */
const FEW_MISSING = 3

const hasPromotion = computed(() => props.card.stampsRequired > 0)
const showStamps = computed(() => hasPromotion.value && props.card.stampsRequired <= 20)
const isFull = computed(() => hasPromotion.value && props.card.stampsCount >= props.card.stampsRequired)
// One row up to 10 stamps, otherwise two rows.
const cols = computed(() => (props.card.stampsRequired <= 10 ? props.card.stampsRequired : Math.ceil(props.card.stampsRequired / 2)))
const status = computed(() => {
  const { stampsCount: have, stampsRequired: need } = props.card
  const missing = need - have
  if (missing <= FEW_MISSING) return missing === 1 ? 'Manca 1 timbro' : `Mancano ${missing} timbri`
  if (have === 0) return 'Ancora nessun timbro'
  return have === 1 ? 'Hai 1 timbro' : `Hai ${have} timbri`
})
const stampState = (n: number) => (n <= props.card.stampsCount ? 'filled' : n === props.card.stampsCount + 1 ? 'next' : 'empty')

const titleId = computed(() => `wallet-card-${props.card.venueId}`)
const backId = computed(() => `wallet-card-back-${props.card.venueId}`)

// The turn is an angle, so a swipe to the left turns one way and a swipe to the right the other.
const angle = ref(0)
const flipped = computed(() => Math.abs(angle.value / 180) % 2 === 1)
const style = computed(() => ({
  '--brand-bg': props.card.branding.backgroundColor,
  '--brand-ink': textColorOn(props.card.branding.backgroundColor),
  '--cols': cols.value,
  '--turn': `${angle.value}deg`,
}))
const root = ref<HTMLElement | null>(null)
const frontControl = ref<InstanceType<typeof AppIconButton> | null>(null)
const backControl = ref<InstanceType<typeof AppIconButton> | null>(null)

async function turn(direction: 1 | -1, moveFocus: boolean) {
  angle.value += 180 * direction
  if (!moveFocus) return
  await nextTick() // the face just hidden is now inert: its control has lost focus
  const control = flipped.value ? backControl.value : frontControl.value
  ;(control?.$el as HTMLElement | undefined)?.focus()
}
// The control turns forward to the back and back again, like a page.
const onControl = () => turn(flipped.value ? 1 : -1, true)

// Swipe: only a clearly horizontal, quick move flips, so vertical scrolling never does.
let start: { x: number; y: number; t: number } | null = null
function onTouchStart(e: TouchEvent) {
  const t = e.touches[0]
  start = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY, t: e.timeStamp } : null
}
function onTouchEnd(e: TouchEvent) {
  const t = e.changedTouches[0]
  if (!start || !t || !props.card.saveUrl) return
  const dx = t.clientX - start.x
  const dy = t.clientY - start.y
  const quick = e.timeStamp - start.t < 800
  start = null
  if (!quick || Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return
  // Focus moves only if it was already inside the card (it would be left on an inert face).
  turn(dx > 0 ? 1 : -1, !!root.value?.contains(document.activeElement))
}
</script>

<template>
  <section
    ref="root"
    class="brand-card"
    :class="{ 'is-flipped': flipped, 'can-flip': !!card.saveUrl }"
    :style="style"
    :aria-labelledby="titleId"
    @touchstart.passive="onTouchStart"
    @touchend.passive="onTouchEnd"
    @touchcancel.passive="start = null"
  >
    <div class="brand-card-inner">
      <div class="brand-card-face brand-card-front" :inert="flipped || undefined" :aria-hidden="flipped ? 'true' : undefined">
        <div class="brand-card-id brand-card-head">
          <img :src="card.branding.logoUrl" alt="" />
          <div class="brand-card-names">
            <h3 :id="titleId">{{ card.venueName }}</h3>
            <p>{{ card.rewardName ? `Premio: ${card.rewardName}` : 'Carta fedeltà' }}</p>
          </div>
          <AppIconButton
            v-if="card.saveUrl"
            ref="frontControl"
            class="brand-card-flip"
            icon="swap"
            label="Gira la card per aggiungerla al Wallet"
            :expanded="flipped"
            :controls="backId"
            @click="onControl"
          />
        </div>
        <div v-if="hasPromotion" class="brand-card-body">
          <p v-if="isFull" class="brand-card-pill is-prize"><AppIcon name="gift-fill" :size="18" />Il prossimo è in omaggio</p>
          <p v-else class="brand-card-pill">{{ status }}</p>
          <div v-if="showStamps" class="brand-card-stamps" role="img" :aria-label="`${card.stampsCount} ${card.stampsCount === 1 ? 'timbro' : 'timbri'} su ${card.stampsRequired}`">
            <span v-for="n in card.stampsRequired" :key="n" class="brand-card-slot"><StampMark :state="stampState(n)" :index="n - 1" /></span>
          </div>
        </div>
      </div>
      <div v-if="card.saveUrl" :id="backId" class="brand-card-face brand-card-back" :inert="!flipped || undefined" :aria-hidden="flipped ? undefined : 'true'">
        <div class="brand-card-id brand-card-head">
          <img :src="card.branding.logoUrl" alt="" />
          <div class="brand-card-names">
            <p class="brand-card-name">{{ card.venueName }}</p>
            <p>Salva la card nel tuo Wallet</p>
          </div>
          <AppIconButton ref="backControl" class="brand-card-flip" icon="swap" label="Torna alla card" :expanded="flipped" :controls="backId" @click="onControl" />
        </div>
        <!-- The official button is a link (also for a card already saved: Google shows the existing one), on a light plate. -->
        <div class="brand-card-body brand-card-wallet">
          <GoogleWalletButton :href="card.saveUrl" class="wallet-button-center" />
        </div>
      </div>
    </div>
  </section>
</template>
