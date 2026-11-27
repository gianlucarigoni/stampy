<script setup lang="ts">
// /scan (D14): the customer's home. One gesture (phone next to a tag / a QR) and three steps. UI only.
import ScanHero from '@/components/ScanHero.vue'
import AppCard from '@/components/ui/AppCard.vue'
</script>

<template>
  <div class="page-stack">
    <ScanHero />
    <h1 class="scan-title">Avvicina il telefono al tag o inquadra il QR</h1>
    <AppCard>
      <ol class="steps-list steps-timeline">
        <li class="step"><span class="step-n" aria-hidden="true">1</span><span class="step-text"><b>Avvicina il telefono al tag</b> del locale</span></li>
        <li class="step"><span class="step-n" aria-hidden="true">2</span><span class="step-text"><b>Entra con la tua email</b></span></li>
        <li class="step"><span class="step-n" aria-hidden="true">3</span><span class="step-text"><b>Chiedi il timbro</b> e salvalo in Google Wallet</span></li>
      </ol>
    </AppCard>
  </div>
</template>
