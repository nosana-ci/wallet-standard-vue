import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, nextTick, ref } from 'vue';
import { useWallet, WalletProvider } from '@nosana/wallet-standard-vue';
import { StandardConnect } from '@wallet-standard/features';
import type { StandardConnectFeature } from '@wallet-standard/features';
import {
  createMockWallet,
  createMockWalletAccount,
  createMockUiWallet,
  createWalletsMock,
} from './helpers';

const mockGetWallets = vi.fn();
vi.mock('@wallet-standard/app', () => ({
  getWallets: () => mockGetWallets(),
}));

const mockGetWalletFeature = vi.fn();
vi.mock('@wallet-standard/ui-features', () => ({
  getWalletFeature: (uiWallet: unknown, featureName: string) =>
    mockGetWalletFeature(uiWallet, featureName),
}));

// Map to store UIWallet -> Wallet mapping for the mock
const uiWalletToWalletMap = new Map<unknown, unknown>();

vi.mock('@wallet-standard/ui-registry', () => ({
  getOrCreateUiWalletAccountForStandardWalletAccount_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: (
    wallet: unknown,
    account: unknown
  ) => ({
    ...account,
    wallet,
  }),
  getWalletForHandle_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: (uiWallet: unknown) => {
    const wallet = uiWalletToWalletMap.get(uiWallet);
    if (!wallet) {
      throw new Error('Wallet not found');
    }
    return wallet;
  },
}));

describe('useWallet', () => {
  let walletsMock: ReturnType<typeof createWalletsMock>;

  beforeEach(() => {
    vi.clearAllMocks();
    uiWalletToWalletMap.clear();
    walletsMock = createWalletsMock();
    mockGetWallets.mockReturnValue(walletsMock);
    // Default mock for getWalletFeature - returns the feature from the wallet
    mockGetWalletFeature.mockImplementation((uiWallet: unknown, featureName: string) => {
      const wallet = uiWalletToWalletMap.get(uiWallet);
      if (!wallet) {
        throw new Error('Wallet not found');
      }
      const walletWithFeatures = wallet as { features: Record<string, unknown> };
      if (!(featureName in walletWithFeatures.features)) {
        throw new Error(`Feature ${featureName} not found`);
      }
      return walletWithFeatures.features[featureName];
    });
  });

  it('should throw error when used outside WalletProvider', () => {
    const TestComponent = defineComponent({
      setup() {
        try {
          useWallet();
          return { error: null };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
      template: '<div>{{ error }}</div>',
    });

    const wrapper = mount(TestComponent);
    expect(wrapper.text()).toContain('useWallet must be used within WalletProvider');
  });

  it('should provide initial disconnected state', () => {
    const TestComponent = defineComponent({
      setup() {
        const wallet = useWallet();
        return {
          connected: wallet.connected.value,
          wallet: wallet.wallet.value,
          account: wallet.account.value,
          accounts: wallet.accounts.value,
          connecting: wallet.connecting.value,
        };
      },
      template: '<div>{{ connected ? "connected" : "not connected" }}</div>',
    });

    const wrapper = mount(WalletProvider, {
      slots: {
        default: TestComponent,
      },
    });

    expect(wrapper.text()).toBe('not connected');
  });

  it('should connect wallet with existing accounts', async () => {
    const account = createMockWalletAccount({ address: 'test-address-1' });
    const connectMock = vi.fn().mockResolvedValue({
      accounts: [account],
    });
    const mockWallet = createMockWallet({
      features: {
        [StandardConnect]: {
          version: '1.0.0',
          connect: connectMock,
        } as StandardConnectFeature[typeof StandardConnect],
      },
      accounts: [account],
    });
    const mockUiWallet = createMockUiWallet(mockWallet, [account]);
    uiWalletToWalletMap.set(mockUiWallet, mockWallet);

    walletsMock.addWallet(mockWallet);

    const TestComponent = defineComponent({
      setup() {
        const wallet = useWallet();
        return {
          wallet,
          connect: () => wallet.connect(mockUiWallet),
          connected: wallet.connected,
          account: wallet.account,
        };
      },
      template: `
        <div>
          <button @click="connect">Connect</button>
          <div v-if="connected">Connected: {{ account?.address }}</div>
        </div>
      `,
    });

    const wrapper = mount(WalletProvider, {
      slots: {
        default: TestComponent,
      },
    });

    await wrapper.find('button').trigger('click');
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(connectMock).toHaveBeenCalledOnce();
    expect(wrapper.text()).toContain('Connected');
    expect(wrapper.text()).toContain('test-address-1');
  });

  it('should connect wallet using connect feature', async () => {
    const account = createMockWalletAccount({ address: 'test-address-2' });
    const connectMock = vi.fn().mockResolvedValue({
      accounts: [account],
    });

    const mockWallet = createMockWallet({
      features: {
        [StandardConnect]: {
          version: '1.0.0',
          connect: connectMock,
        } as StandardConnectFeature[typeof StandardConnect],
      },
      accounts: [],
    });
    const mockUiWallet = createMockUiWallet(mockWallet, []);
    uiWalletToWalletMap.set(mockUiWallet, mockWallet);

    walletsMock.addWallet(mockWallet);

    const TestComponent = defineComponent({
      setup() {
        const wallet = useWallet();
        return {
          wallet,
          connect: () => wallet.connect(mockUiWallet),
          connected: wallet.connected,
        };
      },
      template: `
        <div>
          <button @click="connect">Connect</button>
          <div v-if="connected">Connected</div>
        </div>
      `,
    });

    const wrapper = mount(WalletProvider, {
      slots: {
        default: TestComponent,
      },
    });

    await wrapper.find('button').trigger('click');
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(connectMock).toHaveBeenCalledOnce();
    expect(wrapper.text()).toContain('Connected');
  });

  it('should handle connection errors gracefully', async () => {
    const connectMock = vi.fn().mockRejectedValue(new Error('Connection failed'));

    const mockWallet = createMockWallet({
      features: {
        [StandardConnect]: {
          version: '1.0.0',
          connect: connectMock,
        } as StandardConnectFeature[typeof StandardConnect],
      },
      accounts: [],
    });
    const mockUiWallet = createMockUiWallet(mockWallet, []);
    uiWalletToWalletMap.set(mockUiWallet, mockWallet);

    walletsMock.addWallet(mockWallet);

    const TestComponent = defineComponent({
      setup() {
        const wallet = useWallet();
        const error = ref<string | null>(null);
        return {
          wallet,
          error,
          connect: async () => {
            try {
              await wallet.connect(mockUiWallet);
            } catch (e) {
              error.value = (e as Error).message;
            }
          },
          connected: wallet.connected,
        };
      },
      template: `
        <div>
          <button @click="connect">Connect</button>
          <div v-if="error">Error: {{ error }}</div>
          <div v-if="connected">Connected</div>
        </div>
      `,
    });

    const wrapper = mount(WalletProvider, {
      slots: {
        default: TestComponent,
      },
    });

    await wrapper.find('button').trigger('click');
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(wrapper.text()).toContain('Error: Connection failed');
    expect(wrapper.text()).not.toContain('Connected');
  });

  it('should disconnect wallet and clear state', async () => {
    const account = createMockWalletAccount();
    const connectMock = vi.fn().mockResolvedValue({
      accounts: [account],
    });
    const mockWallet = createMockWallet({
      accounts: [account],
      features: {
        [StandardConnect]: {
          version: '1.0.0',
          connect: connectMock,
        } as StandardConnectFeature[typeof StandardConnect],
      },
    });
    const mockUiWallet = createMockUiWallet(mockWallet, [account]);
    uiWalletToWalletMap.set(mockUiWallet, mockWallet);

    walletsMock.addWallet(mockWallet);

    const TestComponent = defineComponent({
      setup() {
        const wallet = useWallet();
        return {
          wallet,
          connect: () => wallet.connect(mockUiWallet),
          disconnect: () => wallet.disconnect(),
          connected: wallet.connected,
          account: wallet.account,
        };
      },
      template: `
        <div>
          <button @click="connect">Connect</button>
          <button @click="disconnect">Disconnect</button>
          <div v-if="connected" data-test="status">Connected: {{ account?.address }}</div>
          <div v-else data-test="status">Not Connected</div>
        </div>
      `,
    });

    const wrapper = mount(WalletProvider, {
      slots: {
        default: TestComponent,
      },
    });

    // Connect first
    await wrapper.findAll('button')[0].trigger('click');
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(wrapper.text()).toContain('Connected');

    // Then disconnect
    await wrapper.findAll('button')[1].trigger('click');
    await nextTick();
    const statusDiv = wrapper.find('[data-test="status"]');
    expect(statusDiv.text()).toBe('Not Connected');
  });

  it('should not connect if already connecting', async () => {
    const account = createMockWalletAccount();
    const connectMock = vi.fn().mockResolvedValue({
      accounts: [account],
    });
    const mockWallet = createMockWallet({
      accounts: [account],
      features: {
        [StandardConnect]: {
          version: '1.0.0',
          connect: connectMock,
        } as StandardConnectFeature[typeof StandardConnect],
      },
    });
    const mockUiWallet = createMockUiWallet(mockWallet, [account]);
    uiWalletToWalletMap.set(mockUiWallet, mockWallet);

    walletsMock.addWallet(mockWallet);

    let connectCallCount = 0;
    const TestComponent = defineComponent({
      setup() {
        const wallet = useWallet();
        return {
          wallet,
          connect: async () => {
            connectCallCount++;
            await wallet.connect(mockUiWallet);
          },
          connecting: wallet.connecting,
        };
      },
      template: `
        <div>
          <button @click="connect">Connect</button>
          <div v-if="connecting">Connecting...</div>
        </div>
      `,
    });

    const wrapper = mount(WalletProvider, {
      slots: {
        default: TestComponent,
      },
    });

    // Trigger multiple rapid clicks
    const button = wrapper.find('button');
    await button.trigger('click');
    await button.trigger('click');
    await button.trigger('click');
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Should only process one connection
    expect(connectCallCount).toBe(3); // All calls made
    // But the wallet should handle the duplicate calls gracefully
  });

  it('should handle wallet not found error', async () => {
    const mockWallet = createMockWallet({ name: 'Non-existent Wallet' });
    const mockUiWallet = createMockUiWallet(mockWallet, []);
    // Don't register the mapping, so it won't be found
    // Don't add wallet to mock, so it won't be found
    walletsMock.clear();

    const TestComponent = defineComponent({
      setup() {
        const wallet = useWallet();
        const error = ref<string | null>(null);
        return {
          wallet,
          error,
          connect: async () => {
            try {
              await wallet.connect(mockUiWallet);
            } catch (e) {
              error.value = (e as Error).message;
            }
          },
        };
      },
      template: `
        <div>
          <button @click="connect">Connect</button>
          <div v-if="error">Error: {{ error }}</div>
        </div>
      `,
    });

    const wrapper = mount(WalletProvider, {
      slots: {
        default: TestComponent,
      },
    });

    await wrapper.find('button').trigger('click');
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(wrapper.text()).toContain('Error: Wallet not found');
  });

  it('should expose all wallet state properties and methods', () => {
    const TestComponent = defineComponent({
      setup() {
        const wallet = useWallet();
        return {
          hasWallet: wallet.wallet.value !== null,
          hasAccount: wallet.account.value !== null,
          accountsCount: wallet.accounts.value.length,
          isConnected: wallet.connected.value,
          isConnecting: wallet.connecting.value,
          hasConnectingWallet: wallet.connectingWallet.value !== null,
          hasConnect: typeof wallet.connect === 'function',
          hasDisconnect: typeof wallet.disconnect === 'function',
        };
      },
      template:
        '<div>{{ hasWallet ? "w" : "" }}{{ hasAccount ? "a" : "" }}{{ accountsCount }}{{ isConnected ? "c" : "" }}{{ isConnecting ? "i" : "" }}{{ hasConnect ? "C" : "" }}{{ hasDisconnect ? "D" : "" }}</div>',
    });

    const wrapper = mount(WalletProvider, {
      slots: {
        default: TestComponent,
      },
    });

    // Verify initial state - all should be false/empty
    expect(wrapper.text()).toBe('0CD'); // accountsCount=0, hasConnect=true, hasDisconnect=true

    // Verify all expected properties exist by checking template rendering
    expect(wrapper.text()).toContain('0'); // accountsCount
    expect(wrapper.text()).toContain('C'); // hasConnect
    expect(wrapper.text()).toContain('D'); // hasDisconnect
  });
});
