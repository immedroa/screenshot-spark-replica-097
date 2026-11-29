import { createFileRoute } from "@tanstack/react-router";

import type { ApplicantProfile } from "@/lib/mockAgent";

const REQUIRED_USDC = 0.1;

interface AnalyzeRequestBody {
  auditId?: string;
  paymentTxSignature?: string;
  paymentProvider?: "x402_direct" | "pollar";
  walletAddress?: string | null;
  targetUrl?: string;
  preview?: {
    program?: string;
    scope?: string;
    entity?: string;
    maxFunding?: string;
    deadline?: string;
    eligibility?: string[];
  };
  applicantProfile?: ApplicantProfile;
}

async function sha256Hex(payload: string): Promise<string> {
  const bytes = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function x402PaymentRequiredResponse(reason?: string) {
  const recipient = process.env["NEXT_PUBLIC_TREASURY_WALLET"]?.trim() || "";
  const mint =
    process.env["NEXT_PUBLIC_USDC_MINT"]?.trim() ||
    "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

  return Response.json(
    {
      error: reason || "Payment Required",
      protocol: "x402",
      payment: {
        recipient,
        mint,
        amount: REQUIRED_USDC,
        network: "solana-devnet",
        providers: ["x402_direct", "pollar"],
      },
    },
    {
      status: 402,
      headers: {
        "X-Payment-Required": "true",
        "X-Payment-Network": "solana-devnet",
        "X-Payment-Amount": String(REQUIRED_USDC),
      },
    },
  );
}

export const Route = createFileRoute("/api/analyze")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as AnalyzeRequestBody;
          const auditId = body.auditId?.trim();
          const paymentTxSignature = body.paymentTxSignature?.trim();
          const paymentProvider = body.paymentProvider ?? "x402_direct";

          if (!paymentTxSignature) {
            return x402PaymentRequiredResponse(
              "HTTP 402 Payment Required: submit 0.10 Devnet USDC to unlock full compliance verdict.",
            );
          }

          if (!auditId) {
            return Response.json(
              { error: "Missing auditId. Run /api/scrape first." },
              { status: 400 },
            );
          }

          const [
            { verifyUsdcPayment, anchorMemoProof },
            { verifyPollarReceipt },
            { runComplianceAudit },
            { scrapeUrlToMarkdown },
            { supabaseAdmin },
          ] = await Promise.all([
            import("@/lib/server/solana.server"),
            import("@/lib/server/pollar.server"),
            import("@/lib/server/gemini.server"),
            import("@/lib/server/firecrawl.server"),
            import("@/integrations/supabase/client.server"),
          ]);

          // 1. Verify payment on-chain (Solana Devnet) or via Pollar
          let verifiedAmount = REQUIRED_USDC;
          let resolvedPaymentRef = paymentTxSignature;

          if (paymentProvider === "pollar") {
            const pollarRes = await verifyPollarReceipt(paymentTxSignature, REQUIRED_USDC);
            if (!pollarRes.verified) {
              return x402PaymentRequiredResponse(
                pollarRes.error || "Pollar payment verification failed.",
              );
            }
            verifiedAmount = pollarRes.amountUsdc;
            resolvedPaymentRef = pollarRes.reference;
          } else {
            const solRes = await verifyUsdcPayment(paymentTxSignature, REQUIRED_USDC);
            if (!solRes.verified) {
              return x402PaymentRequiredResponse(
                solRes.error || "Solana Devnet USDC payment could not be verified on-chain.",
              );
            }
            verifiedAmount = solRes.amountUsdc;
          }

          // 2. Load stored scraped markdown from Supabase (or fallback if DB not yet initialized)
          let targetUrl = body.targetUrl ?? "";
          let scrapedMarkdown = "";
          let programTitle = body.preview?.program ?? "Public Opportunity";
          let existingPreview = body.preview;

          try {
            const { data: row, error: fetchErr } = await supabaseAdmin
              .from("audits")
              .select("*")
              .eq("id", auditId)
              .maybeSingle();

            if (!fetchErr && row) {
              targetUrl = row.target_url || targetUrl;
              scrapedMarkdown = row.scraped_markdown || "";
              programTitle = row.program_title || programTitle;
              const summary = row.preview_summary as Record<string, unknown> | null;
              if (summary && !existingPreview) {
                existingPreview = {
                  program: programTitle,
                  scope: String(summary["scope"] ?? ""),
                  entity: String(summary["entity"] ?? ""),
                  maxFunding: String(summary["max_budget"] ?? ""),
                  deadline: String(summary["deadline"] ?? ""),
                  eligibility: Array.isArray(summary["eligibility_bullets"])
                    ? (summary["eligibility_bullets"] as string[])
                    : [],
                };
              }
            }
          } catch (dbErr) {
            console.warn("[/api/analyze] Supabase fetch warning:", dbErr);
          }

          if (!scrapedMarkdown && targetUrl) {
            const fallbackScrape = await scrapeUrlToMarkdown(targetUrl);
            scrapedMarkdown = fallbackScrape.markdown;
          }

          // 3. Run Autonomous Compliance & Risk Agent tailored to applicant dossier
          const verdict = await runComplianceAudit(
            targetUrl,
            scrapedMarkdown,
            { program_title: programTitle },
            body.applicantProfile,
          );

          // 4. Compute SHA-256 hash of generated JSON report
          const reportPayload = {
            auditId,
            targetUrl,
            program: programTitle,
            applicantCompany: body.applicantProfile?.companyName ?? null,
            applicantRegion: body.applicantProfile?.region ?? null,
            submittedDocs: body.applicantProfile?.documents?.map((d) => d.name) ?? [],
            score: verdict.score,
            fit_label: verdict.fit_label,
            red_flags: verdict.red_flags,
            missing_docs: verdict.missing_docs,
            recommendations: verdict.recommendations,
            paymentTx: resolvedPaymentRef,
            paymentProvider,
          };
          const reportSha256 = await sha256Hex(JSON.stringify(reportPayload));

          // 5. Anchor SHA-256 on Solana Devnet via Memo Program
          const memoResult = await anchorMemoProof(auditId, reportSha256);

          // 6. Update Supabase audits row to status: 'verified'
          try {
            const { error: updateErr } = await supabaseAdmin
              .from("audits")
              .update({
                wallet_address: body.walletAddress ?? null,
                payment_tx_signature: resolvedPaymentRef,
                payment_provider: paymentProvider,
                amount_usdc: verifiedAmount,
                audit_report: verdict as unknown as import("@/integrations/supabase/types").Json,
                report_sha256: reportSha256,
                memo_tx_signature: memoResult.memoTxSignature,
                status: "verified",
              })
              .eq("id", auditId);

            if (updateErr) {
              console.warn("[/api/analyze] Supabase update warning:", updateErr.message);
            }
          } catch (dbErr) {
            console.warn("[/api/analyze] Supabase update error:", dbErr);
          }

          const explorerBase = "https://explorer.solana.com/tx";
          const paymentExplorerUrl =
            paymentProvider === "x402_direct" && !resolvedPaymentRef.startsWith("pollar_test_")
              ? `${explorerBase}/${resolvedPaymentRef}?cluster=devnet`
              : null;
          const memoExplorerUrl = memoResult.memoTxSignature
            ? `${explorerBase}/${memoResult.memoTxSignature}?cluster=devnet`
            : null;

          return Response.json({
            auditId,
            status: "verified",
            report: {
              id: auditId,
              targetUrl,
              program: programTitle,
              scope: existingPreview?.scope ?? "Public grant or procurement specification",
              entity: existingPreview?.entity ?? "Eligible applicants per official bases",
              maxFunding: existingPreview?.maxFunding ?? "Confirm in official bases",
              deadline: existingPreview?.deadline ?? "Confirm in official call calendar",
              eligibility: existingPreview?.eligibility ?? [],
              score: verdict.score,
              scoreLabel: verdict.fit_label,
              redFlags: verdict.red_flags,
              missingDocuments: verdict.missing_docs,
              recommendations: verdict.recommendations,
              paymentTx: resolvedPaymentRef,
              paymentProvider,
              reportHash: reportSha256,
              memoTxSignature: memoResult.memoTxSignature,
              memoPayload: memoResult.memoPayload,
              fee: verifiedAmount.toFixed(2),
              paymentExplorerUrl,
              memoExplorerUrl,
            },
          });
        } catch (err) {
          console.error("[/api/analyze] Unexpected error:", err);
          return Response.json(
            {
              error:
                err instanceof Error ? err.message : "Unable to complete compliance audit.",
            },
            { status: 500 },
          );
        }
      },
    },
  },
});
