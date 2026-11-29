import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";

import {
  DEFAULT_DEVNET_RPC,
  buildUsdcTransferTransaction,
  fetchDevnetBalances,
  getPhantomProvider,
} from "@/lib/solanaClient";

export type WalletProviderType = "phantom" | "privy" | "pollar_test" | null;

export interface VeriGrantWalletState {
  connected: boolean;
  address: string | null;
  solBalance: number;
  usdcBalance: number;
  providerType: WalletProviderType;
  privyConfigured: boolean;
  isConnecting: boolean;
  connectPhantom: () => Promise<void>;
  connectEmailPrivy: () => Promise<void>;
  connectPollarTestMode: () => void;
  disconnect: () => Promise<void>;
  refreshBalances: () => Promise<void>;
  sendUsdcPayment: (params: {
    recipient: string;
    mint: string;
    amountUsdc: number;
  }) => Promise<{ txSignature: string; provider: "x402_direct" | "pollar" }>;
}

const WalletContext = createContext<VeriGrantWalletState | null>(null);

const PRIVY_APP_ID = (import.meta.env["NEXT_PUBLIC_PRIVY_APP_ID"] ?? "").trim();
const HAS_PRIVY = PRIVY_APP_ID.length > 6 && !PRIVY_APP_ID.includes("your-privy");

interface PrivyHooksBridge {
  ready: boolean;
  authenticated: boolean;
  login: () => void;
  logout: () => Promise<void>;
  solanaAddress: string | null;
  signAndSendPrivyTx: ((tx: unknown) => Promise<string>) | null;
}

function BaseWalletController({
  children,
  privyHooks,
}: {
  children: ReactNode;
  privyHooks?: PrivyHooksBridge;
}) {
  const [phantomAddress, setPhantomAddress] = useState<string | null>(null);
  const [pollarTestAddress, setPollarTestAddress] = useState<string | null>(null);
  const [solBalance, setSolBalance] = useState(0);
  const [usdcBalance, setUsdcBalance] = useState(0);
  const [isConnecting, setIsConnecting] = useState(false);

  const privyAddress = privyHooks?.authenticated ? privyHooks.solanaAddress : null;
  const address = privyAddress || phantomAddress || pollarTestAddress;

  const providerType: WalletProviderType = privyAddress
    ? "privy"
    : phantomAddress
      ? "phantom"
      : pollarTestAddress
        ? "pollar_test"
        : null;

  const refreshBalances = useCallback(async () => {
    if (!address || providerType === "pollar_test") {
      if (providerType === "pollar_test") {
        setSolBalance(1.5);
        setUsdcBalance(12.5);
      } else {
        setSolBalance(0);
        setUsdcBalance(0);
      }
      return;
    }

    const balances = await fetchDevnetBalances(address);
    setSolBalance(balances.sol);
    setUsdcBalance(balances.usdc);
  }, [address, providerType]);

  useEffect(() => {
    void refreshBalances();
  }, [refreshBalances]);

  // Auto-reconnect Phantom if already trusted
  useEffect(() => {
    const phantom = getPhantomProvider();
    if (!phantom) return;
    phantom
      .connect({ onlyIfTrusted: true })
      .then((res) => {
        if (res?.publicKey) {
          setPhantomAddress(res.publicKey.toBase58());
        }
      })
      .catch(() => {
        // Not trusted yet
      });
  }, []);

  const connectPhantom = useCallback(async () => {
    const phantom = getPhantomProvider();
    if (!phantom) {
      window.open("https://phantom.app/", "_blank", "noopener,noreferrer");
      throw new Error(
        "Phantom wallet extension not detected. Install Phantom or use Pollar Test Mode.",
      );
    }
    setIsConnecting(true);
    try {
      const res = await phantom.connect();
      setPollarTestAddress(null);
      setPhantomAddress(res.publicKey.toBase58());
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const connectEmailPrivy = useCallback(async () => {
    if (!HAS_PRIVY || !privyHooks) {
      throw new Error(
        "Privy App ID is not configured yet. Add NEXT_PUBLIC_PRIVY_APP_ID to .env.local or use Phantom / Pollar Test Mode.",
      );
    }
    privyHooks.login();
  }, [privyHooks]);

  const connectPollarTestMode = useCallback(() => {
    setPhantomAddress(null);
    setPollarTestAddress("7xK9TestModePollar4mP2");
  }, []);

  const disconnect = useCallback(async () => {
    if (providerType === "privy" && privyHooks) {
      await privyHooks.logout();
    }
    if (providerType === "phantom") {
      const phantom = getPhantomProvider();
      await phantom?.disconnect().catch(() => {});
    }
    setPhantomAddress(null);
    setPollarTestAddress(null);
    setSolBalance(0);
    setUsdcBalance(0);
  }, [privyHooks, providerType]);

  const sendUsdcPayment = useCallback(
    async ({
      recipient,
      mint,
      amountUsdc,
    }: {
      recipient: string;
      mint: string;
      amountUsdc: number;
    }): Promise<{ txSignature: string; provider: "x402_direct" | "pollar" }> => {
      if (!address) {
        throw new Error("Connect a Solana Devnet wallet or enable Pollar Test Mode first.");
      }

      if (providerType === "pollar_test") {
        const ref = `pollar_test_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        return { txSignature: ref, provider: "pollar" };
      }

      if (!recipient) {
        throw new Error(
          "NEXT_PUBLIC_TREASURY_WALLET is not configured on the server. Set it in .env.local or use Pollar Test Mode.",
        );
      }

      const { connection, transaction, blockhash, lastValidBlockHeight } =
        await buildUsdcTransferTransaction({
          senderAddress: address,
          recipientAddress: recipient,
          mintAddress: mint,
          amountUsdc,
        });

      let signature: string;

      if (providerType === "privy" && privyHooks?.signAndSendPrivyTx) {
        signature = await privyHooks.signAndSendPrivyTx(transaction);
      } else {
        const phantom = getPhantomProvider();
        if (!phantom) {
          throw new Error("Phantom wallet not available to sign transaction.");
        }
        const signed = await phantom.signAndSendTransaction(transaction);
        signature = signed.signature;
      }

      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        "confirmed",
      );
      void refreshBalances();
      return { txSignature: signature, provider: "x402_direct" };
    },
    [address, privyHooks, providerType, refreshBalances],
  );

  const value = useMemo<VeriGrantWalletState>(
    () => ({
      connected: Boolean(address),
      address,
      solBalance,
      usdcBalance,
      providerType,
      privyConfigured: HAS_PRIVY,
      isConnecting,
      connectPhantom,
      connectEmailPrivy,
      connectPollarTestMode,
      disconnect,
      refreshBalances,
      sendUsdcPayment,
    }),
    [
      address,
      solBalance,
      usdcBalance,
      providerType,
      isConnecting,
      connectPhantom,
      connectEmailPrivy,
      connectPollarTestMode,
      disconnect,
      refreshBalances,
      sendUsdcPayment,
    ],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

/**
 * Client-only Privy wrapper loaded dynamically so SSR / Vite ModuleRunner
 * never evaluates WalletConnect/Privy CJS bundles on the server.
 */
export function WalletProvider({ children }: { children: ReactNode }) {
  const [ClientPrivyWrapper, setClientPrivyWrapper] = useState<ComponentType<{
    children: ReactNode;
  }> | null>(null);

  useEffect(() => {
    if (!HAS_PRIVY || typeof window === "undefined") return;

    let mounted = true;
    Promise.all([
      import("@privy-io/react-auth"),
      import("@privy-io/react-auth/solana"),
      import("@scure/base"),
    ])
      .then(([privyAuth, privySolana, scureBase]) => {
        if (!mounted) return;
        const { PrivyProvider, usePrivy } = privyAuth;
        const { toSolanaWalletConnectors, useSignAndSendTransaction, useWallets } = privySolana;
        const solanaConnectors = toSolanaWalletConnectors();

        function PrivyBridge({ children: inner }: { children: ReactNode }) {
          const { ready, authenticated, login, logout } = usePrivy();
          const { wallets } = useWallets();
          const { signAndSendTransaction } = useSignAndSendTransaction();
          const activeWallet = wallets[0] ?? null;

          const signAndSendPrivyTx = useMemo(() => {
            if (!activeWallet) return null;
            return async (tx: unknown) => {
              const serialized = (
                tx as { serialize: (opts?: { requireAllSignatures?: boolean }) => Uint8Array }
              ).serialize({ requireAllSignatures: false });
              const result = await signAndSendTransaction({
                transaction: serialized,
                wallet: activeWallet,
                chain: "solana:devnet",
              });
              const sigBytes = (result as { signature?: Uint8Array | string }).signature;
              if (typeof sigBytes === "string") return sigBytes;
              if (sigBytes instanceof Uint8Array) {
                return scureBase.base58.encode(sigBytes);
              }
              return String(result);
            };
          }, [activeWallet, signAndSendTransaction]);

          return (
            <BaseWalletController
              privyHooks={{
                ready,
                authenticated,
                login,
                logout,
                solanaAddress: activeWallet?.address ?? null,
                signAndSendPrivyTx,
              }}
            >
              {inner}
            </BaseWalletController>
          );
        }

        function LoadedPrivyProvider({ children: inner }: { children: ReactNode }) {
          return (
            <PrivyProvider
              appId={PRIVY_APP_ID}
              config={{
                appearance: {
                  theme: "light",
                  accentColor: "#D91E2A",
                },
                loginMethods: ["email", "wallet"],
                embeddedWallets: {
                  solana: {
                    createOnLogin: "users-without-wallets",
                  },
                },
                externalWallets: {
                  solana: {
                    connectors: solanaConnectors,
                  },
                },
              }}
            >
              <PrivyBridge>{inner}</PrivyBridge>
            </PrivyProvider>
          );
        }

        setClientPrivyWrapper(() => LoadedPrivyProvider);
      })
      .catch((err) => {
        console.warn("[WalletProvider] Privy dynamic load failed, using Phantom/Test mode:", err);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (ClientPrivyWrapper) {
    return <ClientPrivyWrapper>{children}</ClientPrivyWrapper>;
  }

  return <BaseWalletController>{children}</BaseWalletController>;
}

export function useVeriGrantWallet(): VeriGrantWalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error("useVeriGrantWallet must be used inside <WalletProvider>");
  }
  return ctx;
}
