import type { ApplicantProfile, AuditPreview, AuditReport } from "@/lib/mockAgent";

export interface X402PaymentChallenge {
  recipient: string;
  mint: string;
  amount: number;
  network: string;
  providers: Array<"x402_direct" | "pollar">;
}

export interface ScrapeApiResponse {
  auditId: string;
  persisted: boolean;
  usedFallback: boolean;
  preview: AuditPreview;
}

export async function scrapeOpportunity(
  url: string,
  walletAddress?: string | null,
): Promise<ScrapeApiResponse> {
  const response = await fetch("/api/scrape", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, walletAddress }),
  });

  const data = (await response.json()) as ScrapeApiResponse & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || "Unable to scrape opportunity URL.");
  }
  return data;
}

export async function requestX402Challenge(auditId: string): Promise<X402PaymentChallenge> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ auditId }),
  });

  if (response.status === 402) {
    const data = (await response.json()) as { payment: X402PaymentChallenge };
    return data.payment;
  }

  const fallback = (await response.json().catch(() => ({}))) as { error?: string };
  throw new Error(fallback.error || "Expected HTTP 402 payment challenge.");
}

export async function submitAnalyzeWithPayment(params: {
  auditId: string;
  paymentTxSignature: string;
  paymentProvider: "x402_direct" | "pollar";
  walletAddress?: string | null;
  targetUrl?: string;
  preview?: AuditPreview;
  applicantProfile?: ApplicantProfile;
}): Promise<AuditReport> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const data = (await response.json()) as { report?: AuditReport; error?: string };
  if (!response.ok || !data.report) {
    throw new Error(data.error || "Compliance audit could not be completed.");
  }
  return data.report;
}

export async function fetchVerifiedAudits(): Promise<AuditReport[]> {
  const response = await fetch("/api/audits");
  if (!response.ok) return [];
  const data = (await response.json()) as { audits?: AuditReport[] };
  return Array.isArray(data.audits) ? data.audits : [];
}
