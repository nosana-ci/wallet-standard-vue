<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="isOpen" class="wallet-modal-overlay" @click.self="close">
        <div class="wallet-modal">
          <div class="wallet-modal-header">
            <h2 class="wallet-modal-title">Connect Wallet</h2>
            <button class="wallet-modal-close" @click="close" aria-label="Close">×</button>
          </div>

          <div class="wallet-modal-content">
            <div v-if="wallets.length === 0" class="wallet-modal-empty">
              <p>No wallets found. Please install a wallet extension.</p>
            </div>

            <div v-else class="wallet-list">
              <button
                v-for="wallet in wallets"
                :key="wallet.name"
                class="wallet-item"
                :class="{
                  'wallet-item-connecting': connecting && connectingWallet?.name === wallet.name,
                }"
                :disabled="connecting"
                @click="handleConnect(wallet)"
              >
                <div class="wallet-item-icon">
                  <img v-if="wallet.icon" :src="wallet.icon" :alt="wallet.name" />
                  <div v-else class="wallet-item-icon-placeholder">
                    {{ wallet.name.charAt(0).toUpperCase() }}
                  </div>
                </div>
                <div class="wallet-item-info">
                  <div class="wallet-item-name">{{ wallet.name }}</div>
                  <div v-if="wallet.version" class="wallet-item-version">v{{ wallet.version }}</div>
                </div>
                <div
                  v-if="connecting && connectingWallet?.name === wallet.name"
                  class="wallet-item-spinner"
                >
                  <div class="spinner"></div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, type Ref } from 'vue';
import { useWallets } from '../composables/useWallets';
import { useWallet } from '../composables/useWallet';
import type { UiWallet } from '@wallet-standard/ui-core';

interface Props {
  modelValue: boolean;
  /**
   * Optional list of wallets to display. If not provided, uses all available wallets from useWallets().
   */
  wallets?: Ref<ReadonlyArray<UiWallet>> | ReadonlyArray<UiWallet>;
}

interface Emits {
  'update:modelValue': [value: boolean];
}

const props = withDefaults(defineProps<Props>(), {
  wallets: undefined,
});

const emit = defineEmits<Emits>();

const allWallets = useWallets();
const { connect, connecting, connectingWallet } = useWallet();

// Use provided wallets prop or fall back to all wallets
const wallets = computed(() => {
  if (props.wallets) {
    return 'value' in props.wallets ? props.wallets.value : props.wallets;
  }
  return allWallets.wallets.value;
});

const isOpen = computed(() => props.modelValue);

const close = (): void => {
  emit('update:modelValue', false);
};

const handleConnect = async (wallet: UiWallet): Promise<void> => {
  try {
    await connect(wallet);
    close();
  } catch (error) {
    // Don't close modal on error - let user see the error and try again
    console.error('Failed to connect wallet:', error);
    // Re-throw so it can be handled by the UI if needed
    throw error;
  }
};
</script>

<style scoped>
.wallet-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.wallet-modal {
  background: white;
  border-radius: 12px;
  box-shadow:
    0 20px 25px -5px rgba(0, 0, 0, 0.1),
    0 10px 10px -5px rgba(0, 0, 0, 0.04);
  max-width: 400px;
  width: 100%;
  max-height: 90vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.wallet-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.5rem;
  border-bottom: 1px solid #e5e7eb;
}

.wallet-modal-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #111827;
}

.wallet-modal-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  color: #6b7280;
  cursor: pointer;
  padding: 0;
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem;
  transition: background-color 0.2s;
}

.wallet-modal-close:hover {
  background-color: #f3f4f6;
}

.wallet-modal-content {
  padding: 1rem;
  overflow-y: auto;
  flex: 1;
}

.wallet-modal-empty {
  padding: 2rem;
  text-align: center;
  color: #6b7280;
}

.wallet-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.wallet-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid #e5e7eb;
  border-radius: 0.5rem;
  background: white;
  cursor: pointer;
  transition: all 0.2s;
  text-align: left;
  width: 100%;
}

.wallet-item:hover:not(:disabled) {
  border-color: #3b82f6;
  background-color: #eff6ff;
}

.wallet-item:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.wallet-item-connecting {
  border-color: #3b82f6;
  background-color: #eff6ff;
}

.wallet-item-icon {
  width: 2.5rem;
  height: 2.5rem;
  flex-shrink: 0;
  border-radius: 0.5rem;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f3f4f6;
}

.wallet-item-icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.wallet-item-icon-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.25rem;
  font-weight: 600;
  color: #6b7280;
}

.wallet-item-info {
  flex: 1;
  min-width: 0;
}

.wallet-item-name {
  font-weight: 500;
  color: #111827;
  margin-bottom: 0.25rem;
}

.wallet-item-version {
  font-size: 0.875rem;
  color: #6b7280;
}

.wallet-item-spinner {
  flex-shrink: 0;
}

.spinner {
  width: 1.25rem;
  height: 1.25rem;
  border: 2px solid #e5e7eb;
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* Modal transition */
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s;
}

.modal-enter-active .wallet-modal,
.modal-leave-active .wallet-modal {
  transition:
    transform 0.2s,
    opacity 0.2s;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .wallet-modal,
.modal-leave-to .wallet-modal {
  transform: scale(0.95);
  opacity: 0;
}
</style>
