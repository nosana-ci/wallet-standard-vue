import { ref, computed, inject, onUnmounted, type Ref } from 'vue';
import type { WalletAccount } from '@wallet-standard/base';
import type { UiWallet, UiWalletAccount } from '@wallet-standard/ui-core';
import { StandardConnect, StandardDisconnect, StandardEvents } from '@wallet-standard/features';
import type {
  StandardConnectFeature,
  StandardDisconnectFeature,
  StandardEventsFeature,
} from '@wallet-standard/features';
import { getWalletFeature } from '@wallet-standard/ui-features';
import {
  getOrCreateUiWalletAccountForStandardWalletAccount_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,
  getWalletForHandle_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,
} from '@wallet-standard/ui-registry';
import type { UseWalletReturn } from '../types';

const WALLET_CONTEXT_KEY = Symbol('wallet-context');

export interface WalletContext {
  wallet: Ref<UiWallet | null>;
  account: Ref<UiWalletAccount | null>;
  accounts: Ref<ReadonlyArray<UiWalletAccount>>;
  connecting: Ref<boolean>;
  connectingWallet: Ref<UiWallet | null>;
  setWallet: (w: UiWallet | null) => void;
  setAccount: (a: UiWalletAccount | null) => void;
  setAccounts: (accs: ReadonlyArray<UiWalletAccount>) => void;
  setConnecting: (c: boolean) => void;
  setConnectingWallet: (w: UiWallet | null) => void;
  connectionPromise: Ref<Promise<void> | null>;
  disconnectionPromise: Ref<Promise<void> | null>;
  autoConnect: boolean;
  localStorageKey: string;
  connect: (uiWallet: UiWallet) => Promise<void>;
}

export function provideWalletContext(): WalletContext {
  const wallet = ref<UiWallet | null>(null);
  const account = ref<UiWalletAccount | null>(null);
  const accounts = ref<ReadonlyArray<UiWalletAccount>>([]);
  const connecting = ref<boolean>(false);
  const connectingWallet = ref<UiWallet | null>(null);
  // Track connection and disconnect promises to prevent multiple simultaneous operations
  const connectionPromise = ref<Promise<void> | null>(null);
  const disconnectionPromise = ref<Promise<void> | null>(null);
  let eventsOff: (() => void) | null = null;

  // Define setter functions first
  const setWallet = (w: UiWallet | null) => {
    wallet.value = w;
    // Clean up previous event listener
    if (eventsOff) {
      eventsOff();
      eventsOff = null;
    }
    // Set up new event listener if wallet is connected
    if (w) {
      try {
        const eventsFeature = getWalletFeature(
          w,
          StandardEvents
        ) as StandardEventsFeature[typeof StandardEvents];
        const standardWallet = getWalletForHandle_DO_NOT_USE_OR_YOU_WILL_BE_FIRED(w);
        eventsOff = eventsFeature.on('change', (properties) => {
          if (properties.accounts !== undefined) {
            // Accounts changed - update our state
            if (properties.accounts.length === 0) {
              // Accounts became empty - clear accounts but keep wallet reference and listener
              // This allows the wallet to reconnect when accounts become available again
              // (e.g., when switching accounts in the wallet extension)
              account.value = null;
              accounts.value = [];
            } else {
              // Accounts updated - refresh the accounts list
              const uiAccounts = properties.accounts.map((acc: WalletAccount) =>
                getOrCreateUiWalletAccountForStandardWalletAccount_DO_NOT_USE_OR_YOU_WILL_BE_FIRED(
                  standardWallet,
                  acc
                )
              );
              accounts.value = uiAccounts;
              // Update selected account if it's still in the accounts list, otherwise select first account
              const currentAccount = account.value;
              const accountStillExists =
                currentAccount && uiAccounts.some((a) => a.address === currentAccount.address);
              account.value = accountStillExists ? currentAccount : uiAccounts[0];
            }
          }
        });
      } catch {
        // Wallet doesn't support standard:events feature, skip event listener setup
      }
    }
  };

  const setAccount = (a: UiWalletAccount | null) => {
    account.value = a;
  };

  const setAccounts = (a: ReadonlyArray<UiWalletAccount>) => {
    accounts.value = a;
  };

  const setConnecting = (c: boolean) => {
    connecting.value = c;
  };

  const setConnectingWallet = (w: UiWallet | null) => {
    connectingWallet.value = w;
  };

  // Create connect function that can be used directly from context
  const connectWallet = async (uiWallet: UiWallet): Promise<void> => {
    // If already connecting, return the existing promise
    if (connectionPromise.value) {
      return connectionPromise.value;
    }

    // Wait for any ongoing disconnection to complete before connecting
    if (disconnectionPromise.value) {
      await disconnectionPromise.value;
    }

    // Create new connection promise
    const promise = (async () => {
      try {
        setConnecting(true);
        setConnectingWallet(uiWallet);

        // Get the underlying standard wallet from the UI wallet
        const standardWallet = getWalletForHandle_DO_NOT_USE_OR_YOU_WILL_BE_FIRED(uiWallet);

        // Check if we're already connected to this wallet
        const isAlreadyConnected = wallet.value?.name === uiWallet.name && account.value !== null;

        if (isAlreadyConnected && standardWallet.accounts?.length > 0) {
          // Already connected to this wallet - just refresh accounts if needed
          const uiAccounts = standardWallet.accounts.map((account: WalletAccount) =>
            getOrCreateUiWalletAccountForStandardWalletAccount_DO_NOT_USE_OR_YOU_WILL_BE_FIRED(
              standardWallet,
              account
            )
          );
          // setWallet will set up the event listener (or update it if same wallet)
          setWallet(uiWallet);
          setAccount(uiAccounts[0]);
          setAccounts(uiAccounts);
        } else {
          // Not connected or reconnecting - always call connect to establish connection
          const connectFeature = getWalletFeature(
            uiWallet,
            StandardConnect
          ) as StandardConnectFeature[typeof StandardConnect];

          const result = await connectFeature.connect();
          if (!result?.accounts?.length) {
            throw new Error('No accounts returned');
          }

          const uiAccounts = result.accounts.map((account: WalletAccount) =>
            getOrCreateUiWalletAccountForStandardWalletAccount_DO_NOT_USE_OR_YOU_WILL_BE_FIRED(
              standardWallet,
              account
            )
          );
          // setWallet will set up the event listener (or update it if same wallet)
          setWallet(uiWallet);
          setAccount(uiAccounts[0]);
          setAccounts(uiAccounts);
        }
      } finally {
        setConnecting(false);
        setConnectingWallet(null);
        connectionPromise.value = null;
      }
    })();

    connectionPromise.value = promise;
    return promise;
  };

  const context: WalletContext = {
    wallet: wallet,
    account: account,
    accounts: accounts,
    connecting: connecting,
    connectingWallet: connectingWallet,
    autoConnect: false,
    localStorageKey: 'walletName',
    connect: connectWallet,
    setWallet: setWallet,
    setAccount: setAccount,
    setAccounts: setAccounts,
    setConnecting: setConnecting,
    setConnectingWallet: setConnectingWallet,
    connectionPromise,
    disconnectionPromise,
  };

  // Clean up event listener on unmount
  onUnmounted(() => {
    if (eventsOff) {
      eventsOff();
      eventsOff = null;
    }
  });

  return context;
}

export function useWallet(): UseWalletReturn {
  const context = inject<WalletContext>(WALLET_CONTEXT_KEY);

  if (!context) {
    throw new Error('useWallet must be used within WalletProvider');
  }

  const connect = async (uiWallet: UiWallet): Promise<void> => {
    return context.connect(uiWallet);
  };

  const disconnect = async (): Promise<void> => {
    // If already disconnecting, return the existing promise (matches React implementation)
    if (context.disconnectionPromise.value) {
      return context.disconnectionPromise.value;
    }

    const currentWallet = context.wallet.value;
    if (!currentWallet) {
      return;
    }

    // Create new disconnection promise
    const promise = (async () => {
      try {
        // Try to call the wallet's disconnect feature if it supports it
        try {
          const disconnectFeature = getWalletFeature(
            currentWallet,
            StandardDisconnect
          ) as StandardDisconnectFeature[typeof StandardDisconnect];
          await disconnectFeature.disconnect();
        } catch {
          // Wallet doesn't support standard:disconnect feature, that's okay
        }
      } finally {
        // Always clear state, even if disconnect feature fails
        // setWallet(null) will clean up the event listener
        context.setWallet(null);
        context.setAccount(null);
        context.setAccounts([]);
        context.disconnectionPromise.value = null;
      }
    })();

    context.disconnectionPromise.value = promise;
    return promise;
  };

  return {
    wallet: computed(() => context.wallet.value) as UseWalletReturn['wallet'],
    account: computed(() => context.account.value) as UseWalletReturn['account'],
    accounts: computed(() => context.accounts.value) as UseWalletReturn['accounts'],
    connecting: computed(() => context.connecting.value) as UseWalletReturn['connecting'],
    connected: computed(
      () => context.wallet.value !== null && context.account.value !== null
    ) as UseWalletReturn['connected'],
    connectingWallet: computed(
      () => context.connectingWallet.value
    ) as UseWalletReturn['connectingWallet'],
    connect,
    disconnect,
  };
}

export { WALLET_CONTEXT_KEY };
