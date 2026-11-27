<script setup lang="ts">
// /scan (D14): phone + NFC waves + the stamp, on the orange panel. Decorative: the text next to it says everything.
import AppIcon from '@/components/ui/AppIcon.vue'
import { ICONS } from '@/components/ui/icons'
const star = ICONS['star-fill'][0]
</script>

<template>
  <div class="scan-hero" aria-hidden="true">
    <svg viewBox="0 0 326 200" width="100%" height="200" preserveAspectRatio="xMidYMid slice" focusable="false">
      <circle cx="238" cy="104" r="64" fill="#fbf9f1" opacity=".16" />
      <circle cx="238" cy="104" r="88" fill="#fbf9f1" opacity=".1" />
      <g transform="rotate(-9 96 110)">
        <rect x="52" y="22" width="90" height="168" rx="18" fill="#fbf9f1" stroke="#2b1408" stroke-width="4" />
        <rect x="60" y="46" width="74" height="122" rx="9" fill="#2b1408" />
        <rect x="83" y="31" width="28" height="6" rx="3" fill="#2b1408" />
        <circle cx="97" cy="104" r="22" fill="#f16417" />
        <svg x="83" y="90" width="28" height="28" viewBox="0 0 256 256" fill="#2b1408"><path :d="star" /></svg>
        <rect x="72" y="140" width="50" height="8" rx="4" fill="#fbf9f1" opacity=".55" />
      </g>
      <path d="M164.7 93.7 A18 18 0 0 1 164.7 114.3" fill="none" stroke="#2b1408" stroke-width="5" stroke-linecap="round" />
      <path d="M176.2 85.6 A32 32 0 0 1 176.2 122.4" fill="none" stroke="#2b1408" stroke-width="5" stroke-linecap="round" opacity=".78" />
      <path d="M187.7 77.6 A46 46 0 0 1 187.7 130.4" fill="none" stroke="#2b1408" stroke-width="5" stroke-linecap="round" opacity=".56" />
      <circle cx="240" cy="104" r="44" fill="#fbf9f1" stroke="#2b1408" stroke-width="4" />
      <circle cx="240" cy="104" r="35" fill="none" stroke="#2b1408" stroke-width="2.5" stroke-dasharray="2 6" stroke-linecap="round" />
      <svg x="222" y="86" width="36" height="36" viewBox="0 0 256 256" fill="#2b1408"><path :d="star" /></svg>
    </svg>
    <span class="scan-hero-chip"><AppIcon name="qr-code-fill" :size="20" />oppure inquadra il QR</span>
  </div>
</template>
