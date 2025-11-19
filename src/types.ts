import type { ComputedRef } from 'vue';
import type { UiWallet, UiWalletAccount } from '@wallet-standard/ui-core';

export interface UseWalletsReturn {
  wallets: ComputedRef<ReadonlyArray<UiWallet>>;
}

export interface UseWalletReturn {
  wallet: ComputedRef<UiWallet | null>;
  account: ComputedRef<UiWalletAccount | null>;
  accounts: ComputedRef<ReadonlyArray<UiWalletAccount>>;
  connecting: ComputedRef<boolean>;
  connected: ComputedRef<boolean>;
  connectingWallet: ComputedRef<UiWallet | null>;
  connect: (w: UiWallet) => Promise<void>;
  disconnect: () => Promise<void>;
}
