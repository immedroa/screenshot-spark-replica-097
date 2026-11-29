import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";

export const SOLANA_MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
);

export const DEFAULT_DEVNET_USDC_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

export function getSolanaRpcUrl(): string {
  return process.env["NEXT_PUBLIC_SOLANA_RPC_URL"]?.trim() || "https://api.devnet.solana.com";
}

export function getTreasuryWallet(): string {
  return process.env["NEXT_PUBLIC_TREASURY_WALLET"]?.trim() || "";
}

export function getUsdcMint(): string {
  return process.env["NEXT_PUBLIC_USDC_MINT"]?.trim() || DEFAULT_DEVNET_USDC_MINT;
}

export interface PaymentVerificationResult {
  verified: boolean;
  amountUsdc: number;
  sender?: string | undefined;
  error?: string;
}

export async function verifyUsdcPayment(
  txSignature: string,
  expectedMinUsdc: number,
): Promise<PaymentVerificationResult> {
  const rpcUrl = getSolanaRpcUrl();
  const treasury = getTreasuryWallet();
  const usdcMint = getUsdcMint();

  if (!txSignature || txSignature.length < 32) {
    return { verified: false, amountUsdc: 0, error: "Invalid Solana transaction signature." };
  }

  const connection = new Connection(rpcUrl, "confirmed");
  const tx = await connection.getParsedTransaction(txSignature, {
    maxSupportedTransactionVersion: 0,
    commitment: "confirmed",
  });

  if (!tx) {
    return {
      verified: false,
      amountUsdc: 0,
      error: "Transaction not found on Solana Devnet yet. Please wait a moment and retry.",
    };
  }

  if (tx.meta?.err) {
    return {
      verified: false,
      amountUsdc: 0,
      error: `Transaction failed on-chain: ${JSON.stringify(tx.meta.err)}`,
    };
  }

  // Check SPL Token balance delta for treasury wallet & Devnet USDC mint
  const preBalances = tx.meta?.preTokenBalances ?? [];
  const postBalances = tx.meta?.postTokenBalances ?? [];

  let receivedAmount = 0;

  for (const post of postBalances) {
    if (post.mint !== usdcMint) continue;
    if (treasury && post.owner !== treasury) continue;

    const pre = preBalances.find((p) => p.accountIndex === post.accountIndex);
    const preUi = pre?.uiTokenAmount?.uiAmount ?? 0;
    const postUi = post.uiTokenAmount?.uiAmount ?? 0;
    const delta = postUi - preUi;
    if (delta > 0) {
      receivedAmount += delta;
    }
  }

  // Fallback: inspect parsed SPL transfer instructions if token balances didn't match owner
  if (receivedAmount < expectedMinUsdc - 1e-6) {
    for (const ix of tx.transaction.message.instructions) {
      if ("parsed" in ix && ix.program === "spl-token") {
        const parsed = ix.parsed as {
          type?: string;
          info?: { amount?: string; tokenAmount?: { uiAmount?: number }; mint?: string };
        };
        if (parsed.type === "transferChecked" && parsed.info?.mint === usdcMint) {
          const uiAmt = parsed.info.tokenAmount?.uiAmount ?? 0;
          receivedAmount = Math.max(receivedAmount, uiAmt);
        } else if (parsed.type === "transfer" && parsed.info?.amount) {
          const uiAmt = Number(parsed.info.amount) / 1_000_000;
          receivedAmount = Math.max(receivedAmount, uiAmt);
        }
      }
    }
  }

  if (receivedAmount < expectedMinUsdc - 1e-6) {
    return {
      verified: false,
      amountUsdc: receivedAmount,
      error: `Expected at least ${expectedMinUsdc} USDC to treasury, observed ${receivedAmount.toFixed(4)} USDC.`,
    };
  }

  const feePayer = tx.transaction.message.accountKeys[0]?.pubkey?.toBase58();
  return {
    verified: true,
    amountUsdc: receivedAmount,
    sender: feePayer,
  };
}

export interface MemoAnchorResult {
  memoTxSignature: string | null;
  memoPayload: string;
  simulated: boolean;
}

function parseServerSignerKeypair(): Keypair | null {
  const raw = process.env["SOLANA_MEMO_SIGNER_SECRET_KEY"]?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as number[];
    if (Array.isArray(parsed) && parsed.length === 64) {
      return Keypair.fromSecretKey(Uint8Array.from(parsed));
    }
  } catch {
    // Ignore invalid format
  }
  return null;
}

export async function anchorMemoProof(
  auditId: string,
  reportSha256: string,
): Promise<MemoAnchorResult> {
  const memoPayload = `VeriGrant-x402:${auditId}:${reportSha256}`;
  const signer = parseServerSignerKeypair();

  if (!signer) {
    return {
      memoTxSignature: null,
      memoPayload,
      simulated: true,
    };
  }

  try {
    const connection = new Connection(getSolanaRpcUrl(), "confirmed");
    const instruction = new TransactionInstruction({
      keys: [{ pubkey: signer.publicKey, isSigner: true, isWritable: true }],
      programId: SOLANA_MEMO_PROGRAM_ID,
      data: Buffer.from(memoPayload, "utf-8"),
    });

    const transaction = new Transaction().add(instruction);
    const signature = await sendAndConfirmTransaction(connection, transaction, [signer], {
      commitment: "confirmed",
    });

    return {
      memoTxSignature: signature,
      memoPayload,
      simulated: false,
    };
  } catch (err) {
    console.warn(
      "[Solana Memo] Could not anchor memo on-chain (check signer SOL balance):",
      err instanceof Error ? err.message : err,
    );
    return {
      memoTxSignature: null,
      memoPayload,
      simulated: true,
    };
  }
}
