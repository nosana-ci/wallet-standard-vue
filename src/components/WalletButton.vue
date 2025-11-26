<template>
  <div class="wallet-button-container">
    <button
      v-if="!connected"
      class="wallet-button wallet-button-connect"
      :disabled="connecting"
      @click="openModal"
    >
      <slot name="connect-content" :connecting="connecting" :connectingWallet="connectingWallet">
        <span v-if="connecting && connectingWallet">
          {{ connectingText.replace('{name}', connectingWallet.name) }}
        </span>
        <span v-else>{{ connectText }}</span>
      </slot>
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
        <slot
          name="connected-content"
          :wallet="wallet"
          :account="account"
          :formattedAddress="account ? formatAddress(account.address) : ''"
          :disconnecting="disconnecting"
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
          <span v-else class="wallet-button-disconnect-icon">{{ props.disconnectIcon }}</span>
        </slot>
      </button>
    </div>

    <WalletModal
      v-model="isModalOpen"
      :wallets="props.wallets"
      :title="props.modalTitle"
      :empty-message="props.modalEmptyMessage"
      :show-close-button="props.modalShowCloseButton"
      :close-button-icon="props.modalCloseButtonIcon"
      :close-button-label="props.modalCloseButtonLabel"
    >
      <template v-if="$slots['modal-title']" #title>
        <slot name="modal-title"></slot>
      </template>
      <template v-if="$slots['modal-empty']" #empty>
        <slot name="modal-empty"></slot>
      </template>
      <template v-if="$slots['modal-wallet-item']" #wallet-item="slotProps">
        <slot name="modal-wallet-item" v-bind="slotProps"></slot>
      </template>
      <template v-if="$slots['modal-close-icon']" #close-icon>
        <slot name="modal-close-icon"></slot>
      </template>
    </WalletModal>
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
  /**
   * Text shown on the connect button when not connected.
   * @default "Connect Wallet"
   */
  connectText?: string;
  /**
   * Text shown on the connect button when connecting. Use {name} as a placeholder for the wallet name.
   * @default "Connecting to {name}..."
   */
  connectingText?: string;
  /**
   * Icon/text shown on the disconnect button.
   * @default "×"
   */
  disconnectIcon?: string;
  /**
   * Number of characters to show at the start and end of the address when formatting.
   * @default 4
   */
  addressChars?: number;
  /**
   * Modal title. Can also be customized using the `modal-title` slot.
   * @default "Connect Wallet"
   */
  modalTitle?: string;
  /**
   * Modal empty state message. Can also be customized using the `modal-empty` slot.
   * @default "No wallets found. Please install a wallet extension."
   */
  modalEmptyMessage?: string;
  /**
   * Whether to show the close button in the modal header.
   * @default true
   */
  modalShowCloseButton?: boolean;
  /**
   * Modal close button icon/text. Can also be customized using the `modal-close-icon` slot.
   * @default "×"
   */
  modalCloseButtonIcon?: string;
  /**
   * Modal close button aria-label for accessibility.
   * @default "Close"
   */
  modalCloseButtonLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  wallets: undefined,
  connectText: 'Connect Wallet',
  connectingText: 'Connecting to {name}...',
  disconnectIcon: '×',
  addressChars: 4,
  modalTitle: 'Connect Wallet',
  modalEmptyMessage: 'No wallets found. Please install a wallet extension.',
  modalShowCloseButton: true,
  modalCloseButtonIcon: '×',
  modalCloseButtonLabel: 'Close',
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
  if (address.length <= props.addressChars * 2) return address;
  return `${address.slice(0, props.addressChars)}...${address.slice(-props.addressChars)}`;
};
</script>
