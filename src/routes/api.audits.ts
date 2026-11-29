import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/audits")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

          const { data, error } = await supabaseAdmin
            .from("audits")
            .select("*")
            .eq("status", "verified")
            .order("created_at", { ascending: false })
            .limit(10);

          if (error) {
            console.warn("[/api/audits] Supabase query warning:", error.message);
            return Response.json({ audits: [], warning: error.message });
          }

          const audits = (data ?? []).map((row) => {
            const summary = (row.preview_summary ?? {}) as Record<string, unknown>;
            const report = (row.audit_report ?? {}) as Record<string, unknown>;
            const paymentTx = row.payment_tx_signature ?? "";
            const memoTx = row.memo_tx_signature ?? null;

            return {
              id: row.id,
              targetUrl: row.target_url,
              program: row.program_title ?? "Verified Opportunity",
              scope: String(summary["scope"] ?? "Public grant or procurement specification"),
              entity: String(summary["entity"] ?? "Eligible applicants per official bases"),
              maxFunding: String(summary["max_budget"] ?? "Confirm in official bases"),
              deadline: String(summary["deadline"] ?? "Confirm in official call calendar"),
              eligibility: Array.isArray(summary["eligibility_bullets"])
                ? (summary["eligibility_bullets"] as string[])
                : [],
              score: typeof report["score"] === "number" ? report["score"] : 85,
              scoreLabel: String(report["fit_label"] ?? "Promising · review required"),
              redFlags: Array.isArray(report["red_flags"]) ? report["red_flags"] : [],
              missingDocuments: Array.isArray(report["missing_docs"]) ? report["missing_docs"] : [],
              recommendations: Array.isArray(report["recommendations"])
                ? report["recommendations"]
                : [],
              paymentTx,
              paymentProvider: row.payment_provider ?? "x402_direct",
              reportHash: row.report_sha256 ?? "",
              memoTxSignature: memoTx,
              fee: Number(row.amount_usdc ?? 0.1).toFixed(2),
              paymentExplorerUrl:
                paymentTx && !paymentTx.startsWith("pollar_test_")
                  ? `https://explorer.solana.com/tx/${paymentTx}?cluster=devnet`
                  : null,
              memoExplorerUrl: memoTx
                ? `https://explorer.solana.com/tx/${memoTx}?cluster=devnet`
                : null,
            };
          });

          return Response.json({ audits });
        } catch (err) {
          console.error("[/api/audits] Unexpected error:", err);
          return Response.json({
            audits: [],
            warning: err instanceof Error ? err.message : "Failed to fetch audits",
          });
        }
      },
    },
  },
});
