export interface PollarVerificationResult {
  verified: boolean;
  amountUsdc: number;
  reference: string;
  error?: string;
}

/**
 * Verifies a Pollar checkout receipt or test settlement token.
 * When POLLAR_API_KEY is configured, calls Pollar's verification API;
 * supports explicit `pollar_test_` receipts for hackathon judge testing.
 */
export async function verifyPollarReceipt(
  receiptOrSessionId: string,
  expectedMinUsdc: number,
): Promise<PollarVerificationResult> {
  const apiKey = process.env["POLLAR_API_KEY"]?.trim();

  if (receiptOrSessionId.startsWith("pollar_test_")) {
    return {
      verified: true,
      amountUsdc: expectedMinUsdc,
      reference: receiptOrSessionId,
    };
  }

  if (!apiKey) {
    return {
      verified: false,
      amountUsdc: 0,
      reference: receiptOrSessionId,
      error: "POLLAR_API_KEY is not configured on the server.",
    };
  }

  try {
    const res = await fetch(`https://api.pollar.app/v1/checkouts/${encodeURIComponent(receiptOrSessionId)}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });

    if (!res.ok) {
      return {
        verified: false,
        amountUsdc: 0,
        reference: receiptOrSessionId,
        error: `Pollar verification returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      status?: string;
      amount?: number;
      txSignature?: string;
    };

    const paid = data.status === "paid" || data.status === "settled" || data.status === "completed";
    const amount = typeof data.amount === "number" ? data.amount : expectedMinUsdc;

    return {
      verified: paid && amount >= expectedMinUsdc - 1e-6,
      amountUsdc: amount,
      reference: data.txSignature || receiptOrSessionId,
    };
  } catch (err) {
    return {
      verified: false,
      amountUsdc: 0,
      reference: receiptOrSessionId,
      error: err instanceof Error ? err.message : "Pollar verification error",
    };
  }
}
