<template>
  <slot />
</template>

<script setup lang="ts">
import { provide } from 'vue';
import { provideWalletContext, WALLET_CONTEXT_KEY } from '../composables/useWallet';

const context = provideWalletContext();
provide(WALLET_CONTEXT_KEY, context);
</script>
