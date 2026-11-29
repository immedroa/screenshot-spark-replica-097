import { describe, expect, it } from "vitest";

import { X402_FEE_USDC, processX402Payment } from "@/lib/mockAgent";

describe("VeriGrant demo payment", () => {
  it("uses the requested 0.10 USDC x402 fee", async () => {
    const receipt = await processX402Payment();

    expect(X402_FEE_USDC).toBe("0.10");
    expect(receipt.fee).toBe("0.10");
  });
});