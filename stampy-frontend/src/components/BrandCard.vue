<script setup lang="ts">
// The customer's card of one venue, with the venue's real branding as in Google Wallet (D16, P5, B30). Branding
// only here, in the Profile: the card shown during a request stays the same for everyone. The text color is picked
// from the background's luminance; the dots use the same two colors (reverse), so any venue color stays legible.
import { computed } from 'vue'
import GoogleWalletButton from '@/components/GoogleWalletButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { MyCard } from '@/api/endpoints'
import { textColorOn } from '@/utils/color'

const props = defineProps<{ card: MyCard }>()

const hasPromotion = computed(() => props.card.stampsRequired > 0)
const showDots = computed(() => hasPromotion.value && props.card.stampsRequired <= 20)
const cols = computed(() => Math.ceil(props.card.stampsRequired / Math.ceil(props.card.stampsRequired / 5)))
const missing = computed(() => Math.max(0, props.card.stampsRequired - props.card.stampsCount))
const style = computed(() => ({ '--brand-bg': props.card.branding.backgroundColor, '--brand-ink': textColorOn(props.card.branding.backgroundColor), '--cols': cols.value }))
</script>

<template>
  <section class="card app-card brand-card" :style="style" :aria-labelledby="`wallet-card-${card.venueId}`">
    <div class="brand-card-top">
      <div class="brand-card-id">
        <img :src="card.branding.logoUrl" alt="" />
        <div class="min-w-0">
          <h3 :id="`wallet-card-${card.venueId}`">{{ card.venueName }}</h3>
          <p>Carta fedeltà</p>
        </div>
      </div>
      <template v-if="hasPromotion">
        <p class="brand-card-big">{{ card.stampsCount }}<span> su {{ card.stampsRequired }}</span></p>
        <p class="brand-card-missing">{{ missing === 0 ? 'card piena' : `ne mancano ${missing}` }}</p>
        <div v-if="showDots" class="brand-card-dots" role="img" :aria-label="`${card.stampsCount} ${card.stampsCount === 1 ? 'timbro' : 'timbri'} su ${card.stampsRequired}`">
          <span v-for="n in card.stampsRequired" :key="n" class="brand-dot" :class="{ 'is-on': n <= card.stampsCount }">
            <AppIcon v-if="n <= card.stampsCount" name="star-fill" :size="20" />
          </span>
        </div>
      </template>
    </div>
    <!-- The official button is a link, always visible (also for a card already saved: Google shows the existing one). -->
    <div v-if="card.saveUrl" class="brand-card-bottom"><GoogleWalletButton :href="card.saveUrl" class="wallet-button-center" /></div>
  </section>
</template>
