import { createFileRoute } from "@tanstack/react-router";

interface ScrapeRequestBody {
  url?: string;
  walletAddress?: string | null;
}

export const Route = createFileRoute("/api/scrape")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as ScrapeRequestBody;
          const rawUrl = body.url?.trim();

          if (!rawUrl) {
            return Response.json(
              { error: "Enter a complete public URL to create a preview." },
              { status: 400 },
            );
          }

          let parsedUrl: URL;
          try {
            parsedUrl = new URL(rawUrl);
          } catch {
            return Response.json(
              { error: "Enter a complete public URL to create a preview." },
              { status: 400 },
            );
          }

          if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
            return Response.json(
              { error: "Use an http or https address." },
              { status: 400 },
            );
          }

          const [{ scrapeUrlToMarkdown }, { extractPreviewMetadata }, { supabaseAdmin }] =
            await Promise.all([
              import("@/lib/server/firecrawl.server"),
              import("@/lib/server/gemini.server"),
              import("@/integrations/supabase/client.server"),
            ]);

          const scraped = await scrapeUrlToMarkdown(rawUrl);
          const metadata = await extractPreviewMetadata(
            rawUrl,
            scraped.markdown,
            scraped.title,
          );

          const previewSummary = {
            scope: metadata.scope,
            entity: metadata.entity,
            max_budget: metadata.max_budget,
            deadline: metadata.deadline,
            eligibility_bullets: metadata.eligibility_bullets,
            used_fallback: scraped.usedFallback,
          };

          let auditId: string = crypto.randomUUID();
          let persisted = false;

          try {
            const { data, error } = await supabaseAdmin
              .from("audits")
              .insert({
                id: auditId,
                wallet_address: body.walletAddress ?? null,
                target_url: rawUrl,
                program_title: metadata.program_title,
                scraped_markdown: scraped.markdown,
                preview_summary: previewSummary,
                status: "preview",
                amount_usdc: 0.1,
              })
              .select("id")
              .single();

            if (!error && data?.id) {
              auditId = data.id;
              persisted = true;
            } else if (error) {
              console.warn("[/api/scrape] Supabase insert warning:", error.message);
            }
          } catch (dbErr) {
            console.warn(
              "[/api/scrape] Supabase unavailable, continuing with ephemeral auditId:",
              dbErr instanceof Error ? dbErr.message : dbErr,
            );
          }

          return Response.json({
            auditId,
            persisted,
            usedFallback: scraped.usedFallback,
            preview: {
              id: auditId,
              targetUrl: rawUrl,
              program: metadata.program_title,
              scope: metadata.scope,
              entity: metadata.entity,
              maxFunding: metadata.max_budget,
              deadline: metadata.deadline,
              eligibility: metadata.eligibility_bullets,
            },
          });
        } catch (err) {
          console.error("[/api/scrape] Unexpected error:", err);
          return Response.json(
            {
              error:
                err instanceof Error
                  ? err.message
                  : "Unable to scrape and extract preview metadata.",
            },
            { status: 500 },
          );
        }
      },
    },
  },
});
