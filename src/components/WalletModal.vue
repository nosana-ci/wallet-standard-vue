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
