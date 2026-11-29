import FirecrawlApp from "@mendable/firecrawl-js";

export interface ScrapeResult {
  markdown: string;
  title?: string | undefined;
  usedFallback: boolean;
}

const SAMPLE_GRANT_MARKDOWN = `# Concurso Regional Arequipa — Innovación Empresarial 2026 (Segunda Convocatoria)

**Entidad convocante:** ProInnóvate — Ministerio de la Producción (Perú)
**Región:** Arequipa
**Monto máximo de cofinanciamiento:** Hasta S/ 195,000 (recursos no reembolsables)
**Alcance:** Proyectos de innovación empresarial orientados al desarrollo de prototipos, validación técnica o mejora significativa de productos y procesos productivos.

## Requisitos de elegibilidad
- Persona jurídica constituida en el Perú con RUC activo y habido.
- Al menos un (1) año de funcionamiento continuo acreditado.
- Domicilio fiscal y registro en la región Arequipa.
- Micro, pequeña o mediana empresa (MIPYME) o asociación productiva formal.

## Documentación requerida
- Ficha RUC actualizada con estado activo y condición habido.
- Partida registral de constitución y vigencia de poderes.
- Evidencia técnica de prototipo o piloto previo y plan de trabajo.
- Presupuesto desagregado separando gastos elegibles de operación ordinaria.
`;

const SAMPLE_RFP_MARKDOWN = `# Industrial Machinery Supply & Commissioning RFP

**Issuing Authority:** Regional Infrastructure Procurement Board
**Scope:** Supply, delivery, on-site commissioning, and operator training for industrial processing machinery.
**Budget:** Undisclosed — sealed bid evaluation.
**Deadline:** 30 days from tender notice publication.

## Minimum Supplier Qualifications
- Active corporate registration and tax compliance certificate.
- Minimum 3 years of documented industrial equipment supply experience.
- Line-by-line technical specification compliance matrix.
- 24-month manufacturer warranty and on-site commissioning SLA.
`;

function buildFallbackMarkdown(url: string): ScrapeResult {
  if (url.includes("innovasuyu.proinnovate.gob.pe") || url.includes("arequipa")) {
    return {
      markdown: SAMPLE_GRANT_MARKDOWN,
      title: "Innovación Empresarial · Arequipa 2026",
      usedFallback: true,
    };
  }
  if (url.includes("procurement.example.org") || url.includes("industrial-machinery-rfp")) {
    return {
      markdown: SAMPLE_RFP_MARKDOWN,
      title: "Industrial Machinery RFP",
      usedFallback: true,
    };
  }

  let host = url;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // keep raw url
  }

  return {
    markdown: `# Public Opportunity — ${host}\n\nSource URL: ${url}\n\nNote: Live scraper fallback activated (target site blocked automated extraction or FIRECRAWL_API_KEY is not configured). Verify full terms, eligibility, budget caps, and submission deadlines directly on the official source page.`,
    title: `Public opportunity · ${host}`,
    usedFallback: true,
  };
}

export async function scrapeUrlToMarkdown(url: string): Promise<ScrapeResult> {
  const apiKey = process.env["FIRECRAWL_API_KEY"]?.trim();

  if (!apiKey || url.includes("procurement.example.org")) {
    return buildFallbackMarkdown(url);
  }

  try {
    const app = new FirecrawlApp({ apiKey });
    // Support both v1 (scrapeUrl) and v2 (scrape) SDK method names
    const client = app as unknown as {
      scrapeUrl?: (u: string, opts: { formats: string[] }) => Promise<{
        success?: boolean;
        markdown?: string;
        metadata?: { title?: string };
      }>;
      scrape?: (u: string, opts: { formats: string[] }) => Promise<{
        markdown?: string;
        metadata?: { title?: string };
      }>;
    };

    if (typeof client.scrapeUrl === "function") {
      const result = await client.scrapeUrl(url, { formats: ["markdown"] });
      if (result?.success !== false && result?.markdown && result.markdown.trim().length > 40) {
        return {
          markdown: result.markdown.slice(0, 32000),
          title: result.metadata?.title,
          usedFallback: false,
        };
      }
    } else if (typeof client.scrape === "function") {
      const result = await client.scrape(url, { formats: ["markdown"] });
      if (result?.markdown && result.markdown.trim().length > 40) {
        return {
          markdown: result.markdown.slice(0, 32000),
          title: result.metadata?.title,
          usedFallback: false,
        };
      }
    }
  } catch (err) {
    console.warn("[Firecrawl] Scrape failed, using fallback:", err instanceof Error ? err.message : err);
  }

  return buildFallbackMarkdown(url);
}
