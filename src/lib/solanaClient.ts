async function ensureBrowserBuffer() {
  if (typeof window !== "undefined" && !(globalThis as { Buffer?: unknown }).Buffer) {
    const { Buffer } = await import("buffer");
    (globalThis as { Buffer?: typeof Buffer }).Buffer = Buffer;
  }
}

export const DEFAULT_DEVNET_RPC =
  import.meta.env["NEXT_PUBLIC_SOLANA_RPC_URL"] || "https://api.devnet.solana.com";

export const DEFAULT_DEVNET_USDC_MINT =
  import.meta.env["NEXT_PUBLIC_USDC_MINT"] || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

export interface DevnetBalances {
  sol: number;
  usdc: number;
}

export async function fetchDevnetBalances(walletAddress: string): Promise<DevnetBalances> {
  try {
    await ensureBrowserBuffer();
    const { Connection, PublicKey, LAMPORTS_PER_SOL } = await import("@solana/web3.js");
    const { getAssociatedTokenAddress } = await import("@solana/spl-token");

    const connection = new Connection(DEFAULT_DEVNET_RPC, "confirmed");
    const owner = new PublicKey(walletAddress);
    const mint = new PublicKey(DEFAULT_DEVNET_USDC_MINT);

    const lamports = await connection.getBalance(owner);
    const sol = lamports / LAMPORTS_PER_SOL;

    let usdc = 0;
    try {
      const ata = await getAssociatedTokenAddress(mint, owner);
      const tokenAccount = await connection.getTokenAccountBalance(ata);
      usdc = tokenAccount.value.uiAmount ?? 0;
    } catch {
      usdc = 0;
    }

    return { sol, usdc };
  } catch (err) {
    console.warn("[Solana] Failed to fetch Devnet balances:", err);
    return { sol: 0, usdc: 0 };
  }
}

export interface PhantomProvider {
  isPhantom?: boolean;
  publicKey?: { toBase58(): string };
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toBase58(): string } }>;
  disconnect: () => Promise<void>;
  signAndSendTransaction: (transaction: unknown) => Promise<{ signature: string }>;
}

export function getPhantomProvider(): PhantomProvider | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    phantom?: { solana?: PhantomProvider };
    solana?: PhantomProvider;
  };
  const provider = win.phantom?.solana ?? win.solana;
  return provider?.isPhantom ? provider : null;
}

export async function buildUsdcTransferTransaction(params: {
  senderAddress: string;
  recipientAddress: string;
  mintAddress: string;
  amountUsdc: number;
}) {
  await ensureBrowserBuffer();
  const { Connection, PublicKey, Transaction } = await import("@solana/web3.js");
  const {
    createAssociatedTokenAccountIdempotentInstruction,
    createTransferInstruction,
    getAssociatedTokenAddress,
  } = await import("@solana/spl-token");

  const connection = new Connection(DEFAULT_DEVNET_RPC, "confirmed");
  const sender = new PublicKey(params.senderAddress);
  const recipient = new PublicKey(params.recipientAddress);
  const mint = new PublicKey(params.mintAddress);

  const senderAta = await getAssociatedTokenAddress(mint, sender);
  const recipientAta = await getAssociatedTokenAddress(mint, recipient);

  const amountUnits = Math.round(params.amountUsdc * 1_000_000);

  const tx = new Transaction();
  tx.add(
    createAssociatedTokenAccountIdempotentInstruction(
      sender,
      recipientAta,
      recipient,
      mint,
    ),
  );
  tx.add(createTransferInstruction(senderAta, recipientAta, sender, amountUnits));

  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.feePayer = sender;

  return { connection, transaction: tx, blockhash, lastValidBlockHeight };
}
