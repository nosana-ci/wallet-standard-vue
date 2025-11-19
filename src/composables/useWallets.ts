import { ref, computed, onMounted, onUnmounted } from 'vue';
import { getWallets } from '@wallet-standard/app';
import type { Wallet, WalletWithFeatures } from '@wallet-standard/base';
import type { UiWallet } from '@wallet-standard/ui-core';
import { StandardEvents, type StandardEventsFeature } from '@wallet-standard/features';
import { getOrCreateUiWalletForStandardWallet_DO_NOT_USE_OR_YOU_WILL_BE_FIRED } from '@wallet-standard/ui-registry';
import type { UseWalletsReturn } from '../types';

function walletHasStandardEventsFeature(
  wallet: Wallet
): wallet is WalletWithFeatures<StandardEventsFeature> {
  return StandardEvents in wallet.features;
}

export function useWallets(): UseWalletsReturn {
  const wallets = ref<ReadonlyArray<UiWallet>>([]);
  const walletsInstance = getWallets();
  // Map to store cleanup functions for wallet change event listeners
  const walletsToChangeListenerDisposeFn = new Map<Wallet, () => void>();

  const updateWallets = (): void => {
    const standardWallets = walletsInstance.get();

    wallets.value = standardWallets.map((wallet: Wallet) =>
      getOrCreateUiWalletForStandardWallet_DO_NOT_USE_OR_YOU_WILL_BE_FIRED(wallet)
    );
  };

  const subscribeToWalletEvents = (wallet: WalletWithFeatures<StandardEventsFeature>): void => {
    // Don't subscribe if we're already subscribed to this wallet
    if (walletsToChangeListenerDisposeFn.has(wallet)) {
      return;
    }

    const eventsFeature = wallet.features[StandardEvents];
    const dispose = eventsFeature.on('change', () => {
      // When a wallet's properties change (accounts, chains, features), update the wallets list
      // This ensures UI wallets reflect the latest state
      updateWallets();
    });
    walletsToChangeListenerDisposeFn.set(wallet, dispose);
  };

  const handleRegister = (...registeredWallets: Wallet[]): void => {
    // Subscribe to change events on newly registered wallets that support standard:events
    registeredWallets.filter(walletHasStandardEventsFeature).forEach(subscribeToWalletEvents);
    updateWallets();
  };

  const handleUnregister = (...unregisteredWallets: Wallet[]): void => {
    // Clean up event listeners for unregistered wallets
    unregisteredWallets.forEach((wallet) => {
      const dispose = walletsToChangeListenerDisposeFn.get(wallet);
      if (dispose) {
        dispose();
        walletsToChangeListenerDisposeFn.delete(wallet);
      }
    });
    updateWallets();
  };

  let unregisterOff: (() => void) | null = null;
  let unregisterUnregisterOff: (() => void) | null = null;

  onMounted(() => {
    updateWallets();
    // Subscribe to change events on existing wallets that support standard:events
    walletsInstance.get().filter(walletHasStandardEventsFeature).forEach(subscribeToWalletEvents);
    unregisterOff = walletsInstance.on('register', handleRegister);
    unregisterUnregisterOff = walletsInstance.on('unregister', handleUnregister);
  });

  onUnmounted(() => {
    if (unregisterOff) unregisterOff();
    if (unregisterUnregisterOff) unregisterUnregisterOff();
    // Clean up all wallet change event listeners
    walletsToChangeListenerDisposeFn.forEach((dispose) => dispose());
    walletsToChangeListenerDisposeFn.clear();
  });

  return {
    wallets: computed(() => wallets.value),
  };
}
