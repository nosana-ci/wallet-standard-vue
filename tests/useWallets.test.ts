import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, nextTick } from 'vue';
import { useWallets } from '@laurensv/wallet-standard-vue';
import { getWallets } from '@wallet-standard/app';
import { createMockWallet, createWalletsMock } from './helpers';

vi.mock('@wallet-standard/app');
vi.mock('@wallet-standard/ui-registry', () => ({
  getOrCreateUiWalletForStandardWallet_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: (wallet: unknown) => ({
    ...wallet,
    accounts: [],
  }),
}));

describe('useWallets', () => {
  let walletsMock: ReturnType<typeof createWalletsMock>;

  beforeEach(() => {
    vi.clearAllMocks();
    walletsMock = createWalletsMock();
    vi.mocked(getWallets).mockReturnValue(walletsMock as never);
  });

  it('should return empty array when no wallets are available', () => {
    const TestComponent = defineComponent({
      setup() {
        const { wallets } = useWallets();
        return { wallets };
      },
      template: '<div>{{ wallets.length }}</div>',
    });

    const wrapper = mount(TestComponent);
    expect(wrapper.text()).toBe('0');
  });

  it('should return wallets when available', async () => {
    const mockWallet = createMockWallet();
    walletsMock.addWallet(mockWallet);

    const TestComponent = defineComponent({
      setup() {
        const { wallets } = useWallets();
        return { wallets };
      },
      template: '<div>{{ wallets.length }}</div>',
    });

    const wrapper = mount(TestComponent);
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(wrapper.text()).toBe('1');
  });

  it('should update wallets when register event is emitted', async () => {
    const TestComponent = defineComponent({
      setup() {
        const { wallets } = useWallets();
        return { wallets };
      },
      template: '<div>{{ wallets.length }}</div>',
    });

    const wrapper = mount(TestComponent);
    await nextTick();

    expect(wrapper.text()).toBe('0');

    // Add a wallet and trigger register event
    const newWallet = createMockWallet({ name: 'New Wallet' });
    walletsMock.addWallet(newWallet);

    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(wrapper.text()).toBe('1');
  });

  it('should update wallets when unregister event is emitted', async () => {
    const wallet1 = createMockWallet({ name: 'Wallet 1' });
    const wallet2 = createMockWallet({ name: 'Wallet 2' });
    walletsMock.addWallet(wallet1);
    walletsMock.addWallet(wallet2);

    const TestComponent = defineComponent({
      setup() {
        const { wallets } = useWallets();
        return { wallets };
      },
      template: '<div>{{ wallets.length }}</div>',
    });

    const wrapper = mount(TestComponent);
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(wrapper.text()).toBe('2');

    walletsMock.removeWallet(wallet1);
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(wrapper.text()).toBe('1');
  });

  it('should return reactive wallets array', async () => {
    const TestComponent = defineComponent({
      setup() {
        const { wallets } = useWallets();
        return { wallets };
      },
      template: '<div>{{ wallets.map(w => w.name).join(",") }}</div>',
    });

    const wrapper = mount(TestComponent);
    await nextTick();

    const wallet1 = createMockWallet({ name: 'Wallet A' });
    const wallet2 = createMockWallet({ name: 'Wallet B' });

    walletsMock.addWallet(wallet1);
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(wrapper.text()).toBe('Wallet A');

    walletsMock.addWallet(wallet2);
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(wrapper.text()).toBe('Wallet A,Wallet B');
  });
});
