<template>
  <div class="wallet-button-container">
    <button
      v-if="!connected"
      class="wallet-button wallet-button-connect"
      :disabled="connecting"
      @click="openModal"
    >
      <span v-if="connecting && connectingWallet">
        Connecting to {{ connectingWallet.name }}...
      </span>
      <span v-else>Connect Wallet</span>
      <div v-if="connecting" class="wallet-button-spinner">
        <div class="spinner"></div>
      </div>
    </button>

    <div v-else class="wallet-button-connected">
      <button
        class="wallet-button wallet-button-disconnect"
        :disabled="disconnecting"
        @click="handleDisconnect"
      >
        <div class="wallet-button-info">
          <img
            v-if="wallet?.icon"
            :src="wallet.icon"
            :alt="wallet.name"
            class="wallet-button-icon"
          />
          <div v-else-if="wallet" class="wallet-button-icon-placeholder">
            {{ wallet.name.charAt(0).toUpperCase() }}
          </div>
          <span v-if="account" class="wallet-button-address">
            {{ formatAddress(account.address) }}
          </span>
        </div>
        <span v-if="disconnecting" class="wallet-button-spinner">
          <div class="spinner"></div>
        </span>
        <span v-else class="wallet-button-disconnect-icon">×</span>
      </button>
    </div>

    <WalletModal v-model="isModalOpen" :wallets="props.wallets" />
  </div>
</template>

<script setup lang="ts">
import { ref, type Ref } from 'vue';
import { useWallet } from '../composables/useWallet';
import WalletModal from './WalletModal.vue';
import type { UiWallet } from '@wallet-standard/ui-core';

interface Props {
  /**
   * Optional list of wallets to display in the modal. If not provided, uses all available wallets.
   */
  wallets?: Ref<ReadonlyArray<UiWallet>> | ReadonlyArray<UiWallet>;
}

const props = withDefaults(defineProps<Props>(), {
  wallets: undefined,
});

const { wallet, account, connected, connecting, connectingWallet, disconnect } = useWallet();

const isModalOpen = ref(false);
const disconnecting = ref(false);

const openModal = (): void => {
  // Don't open modal if currently connecting or disconnecting
  if (!connecting.value && !disconnecting.value) {
    isModalOpen.value = true;
  }
};

const handleDisconnect = async (): Promise<void> => {
  if (disconnecting.value) return;

  try {
    disconnecting.value = true;
    await disconnect();
  } catch (error) {
    console.error('Failed to disconnect wallet:', error);
  } finally {
    disconnecting.value = false;
  }
};

const formatAddress = (address: string): string => {
  if (address.length <= 10) return address;
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
};
</script>
