<!-- <script setup lang="ts">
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
</template> -->


<script setup lang="ts">
import AppIcon from '@/components/ui/AppIcon.vue'
import { ICONS } from '@/components/ui/icons'

const star = ICONS['star-fill'][0]
const gift = ICONS['gift-fill'][0]
</script>

<template>
  <div class="scan-hero" aria-hidden="true">
    <svg
      viewBox="0 0 326 200"
      width="100%"
      height="200"
      preserveAspectRatio="xMidYMid slice"
      focusable="false"
    >
      <!-- Aloni luminosi -->
      <circle cx="238" cy="100" r="85"
        fill="#fbf9f1" opacity=".10" />
      <circle cx="238" cy="100" r="62"
        fill="#fbf9f1" opacity=".10" />

      <!-- 1. Smartphone -->
      <g transform="translate(37 0) rotate(-9 61 105)">
        <rect x="17" y="35" width="72" height="130"
          rx="15" fill="#fbf9f1"
          stroke="#2b1408" stroke-width="3.5" />

        <rect x="23" y="53" width="60" height="96"
          rx="8" fill="#2b1408" />

        <rect x="40" y="42" width="25" height="4"
          rx="2" fill="#2b1408" />

        <!-- Timbro ottenuto -->
        <circle cx="53" cy="99" r="19" fill="#f16417" />

        <svg x="42" y="88" width="22" height="22"
          viewBox="0 0 256 256" fill="#2b1408">
          <path :d="star" />
        </svg>

        <rect x="34" y="129" width="38" height="6"
          rx="3" fill="#fbf9f1" opacity=".55" />
      </g>

      <!-- Simbolo NFC -->
      <g transform="translate(18.75 0)"
        fill="none"
        stroke="#2b1408"
        stroke-width="4"
        stroke-linecap="round"
        stroke-linejoin="round">

        <!-- Onde NFC interne -->
        <path d="M127 86 C138 94 138 106 127 114" />
        <path d="M137 79 C154 91 154 109 137 121" />
        <path d="M148 73 C170 89 170 111 148 127" />
      </g>

      <!-- 2. Premio finale -->
      <circle cx="238" cy="100" r="44"
        fill="#fbf9f1"
        stroke="#2b1408"
        stroke-width="3.5"
      />

      <circle cx="238" cy="100" r="35"
        fill="none"
        stroke="#2b1408"
        stroke-width="2"
        stroke-dasharray="2 6"
        stroke-linecap="round"
      />

      <!-- Regalo centrato -->
      <svg
        x="220"
        y="82"
        width="36"
        height="36"
        viewBox="0 0 256 256"
        fill="#2b1408"
      >
        <path :d="gift" />
      </svg>

      <!-- Decorazioni -->
      <!-- Puntini luminosi -->
      <circle cx="238" cy="22" r="3"
        fill="#fbf9f1" opacity=".8" />
      <circle cx="305" cy="128" r="4"
        fill="#fbf9f1" opacity=".8" />
      <circle cx="169" cy="46" r="2"
        fill="#fbf9f1" opacity=".8" />

      <circle cx="208" cy="47" r="2.5"
        fill="#fbf9f1" opacity=".65" />
      <circle cx="294" cy="57" r="2"
        fill="#fbf9f1" opacity=".75" />
      <circle cx="145" cy="151" r="2"
        fill="#fbf9f1" opacity=".6" />

      <!-- Piccole scintille -->
      <path d="M183 29 V39 M178 34 H188"
        stroke="#fbf9f1"
        stroke-width="2"
        stroke-linecap="round"
        opacity=".8" />

      <path d="M301 88 V98 M296 93 H306"
        stroke="#fbf9f1"
        stroke-width="2"
        stroke-linecap="round"
        opacity=".8" />
    </svg>
    
    <span class="scan-hero-chip">
      <AppIcon name="qr-code-fill" :size="20" />
      oppure inquadra il QR
    </span>
  </div>
</template>


