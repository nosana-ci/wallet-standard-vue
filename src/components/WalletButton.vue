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

<style scoped>
.wallet-button-container {
  display: inline-block;
}

.wallet-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  font-size: 1rem;
  font-weight: 500;
  border-radius: 0.5rem;
  border: none;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.wallet-button-connect {
  background-color: #3b82f6;
  color: white;
}

.wallet-button-connect:hover:not(:disabled) {
  background-color: #2563eb;
}

.wallet-button-connect:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.wallet-button-connected {
  display: inline-block;
}

.wallet-button-disconnect {
  background-color: white;
  color: #111827;
  border: 1px solid #e5e7eb;
  padding: 0.5rem 1rem;
}

.wallet-button-disconnect:hover:not(:disabled) {
  background-color: #f9fafb;
  border-color: #d1d5db;
}

.wallet-button-disconnect:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.wallet-button-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.wallet-button-icon {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 0.25rem;
  object-fit: contain;
}

.wallet-button-icon-placeholder {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 0.25rem;
  background-color: #f3f4f6;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  font-weight: 600;
  color: #6b7280;
}

.wallet-button-text {
  font-weight: 500;
}

.wallet-button-address {
  font-size: 0.875rem;
  color: #6b7280;
  font-family: monospace;
}

.wallet-button-disconnect-icon {
  font-size: 1.25rem;
  color: #6b7280;
  line-height: 1;
  margin-left: 0.5rem;
}

.wallet-button-spinner {
  display: flex;
  align-items: center;
}

.spinner {
  width: 1rem;
  height: 1rem;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

.wallet-button-disconnect .spinner {
  border-color: #e5e7eb;
  border-top-color: #3b82f6;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
