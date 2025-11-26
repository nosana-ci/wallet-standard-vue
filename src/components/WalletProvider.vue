<template>
  <div>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { provide, onMounted, watch, nextTick } from 'vue';
import { provideWalletContext, WALLET_CONTEXT_KEY } from '../composables/useWallet';
import { getWallets } from '@wallet-standard/app';
import { getOrCreateUiWalletForStandardWallet_DO_NOT_USE_OR_YOU_WILL_BE_FIRED } from '@wallet-standard/ui-registry';
import type { Wallet } from '@wallet-standard/base';
import type { UiWallet } from '@wallet-standard/ui-core';

interface Props {
  autoConnect?: boolean;
  localStorageKey?: string;
}

const props = withDefaults(defineProps<Props>(), {
  autoConnect: false,
  localStorageKey: 'walletName',
});

const context = provideWalletContext();
provide(WALLET_CONTEXT_KEY, context);

// Set autoConnect and localStorageKey in context
context.autoConnect = props.autoConnect;
context.localStorageKey = props.localStorageKey;

// Auto-connect logic - needs to run after context is provided and wallets are available
const attemptAutoConnect = async () => {
  if (!props.autoConnect) return;

  try {
    // Check if we're in a browser environment
    if (typeof globalThis === 'undefined' || !globalThis.localStorage) return;
    const storedWalletName = globalThis.localStorage.getItem(props.localStorageKey);
    if (!storedWalletName) return;

    // Wait for wallets to be registered and context to be available
    await nextTick();
    // Give wallets time to register (especially browser extension wallets)
    await new Promise<void>((resolve) => {
      if (typeof globalThis !== 'undefined' && globalThis.setTimeout) {
        globalThis.setTimeout(resolve, 100);
      } else {
        resolve();
      }
    });

    // Get wallets directly from the registry
    const walletsInstance = getWallets();
    const standardWallets = walletsInstance.get();
    const uiWallets = standardWallets.map((wallet: Wallet) =>
      getOrCreateUiWalletForStandardWallet_DO_NOT_USE_OR_YOU_WILL_BE_FIRED(wallet)
    );

    const walletToConnect = uiWallets.find((w: UiWallet) => w.name === storedWalletName);
    if (walletToConnect) {
      await context.connect(walletToConnect);
    }
  } catch (error) {
    // Silently fail auto-connect - user can manually connect if needed
    console.warn('Auto-connect failed:', error);
  }
};

// Store wallet name when wallet connects
watch(
  () => context.wallet.value,
  (newWallet) => {
    // Check if we're in a browser environment
    if (typeof globalThis === 'undefined' || !globalThis.localStorage) return;
    if (newWallet) {
      globalThis.localStorage.setItem(props.localStorageKey, newWallet.name);
    } else {
      // Clear stored wallet name on disconnect
      globalThis.localStorage.removeItem(props.localStorageKey);
    }
  }
);

onMounted(() => {
  attemptAutoConnect();
});
</script>
