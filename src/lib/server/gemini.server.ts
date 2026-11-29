import { GoogleGenAI } from "@google/genai";

import type { ApplicantProfile, AuditFlag } from "@/lib/mockAgent";

export interface PreviewMetadata {
  program_title: string;
  scope: string;
  entity: string;
  max_budget: string;
  deadline: string;
  eligibility_bullets: string[];
}

export interface ComplianceAuditOutput {
  score: number;
  fit_label: string;
  red_flags: AuditFlag[];
  missing_docs: string[];
  recommendations: string[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env["GEMINI_API_KEY"]?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function fallbackPreview(url: string, markdown: string, title?: string): PreviewMetadata {
  const isArequipa = url.includes("innovasuyu.proinnovate.gob.pe") || markdown.includes("Arequipa");
  if (isArequipa) {
    return {
      program_title: "Innovación Empresarial · Arequipa 2026",
      scope: "Prototype-stage product or process innovation",
      entity: "Peruvian micro, small, or medium business; productive associations",
      max_budget: "Up to S/ 195,000",
      deadline: "See official ProInnóvate call calendar",
      eligibility_bullets: [
        "Peruvian legal entity with active, valid tax registration (RUC activo y habido)",
        "At least one year of continuous operation",
        "Fiscal address and registration in the Arequipa region",
      ],
    };
  }

  let host = url;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // keep raw
  }

  const firstHeading = markdown
    .split("\n")
    .find((line) => line.startsWith("# "))
    ?.replace(/^#\s+/, "")
    .trim();

  return {
    program_title: title || firstHeading || `Public opportunity · ${host}`,
    scope: "Extracted public grant or procurement specification",
    entity: "Eligible legal entities / qualified suppliers per source notice",
    max_budget: markdown.match(/(?:S\/|USD|\$|EUR)\s?[\d,]+(?:\.\d+)?/i)?.[0] ?? "Confirm in official bases",
    deadline: "Confirm in official call calendar",
    eligibility_bullets: [
      "Active legal registration and valid tax standing",
      "Documented operational track record matching tender scope",
      "Compliance with regional, technical, and submission deadlines",
    ],
  };
}

function fallbackAudit(
  markdown: string,
  applicantProfile?: ApplicantProfile | null,
): ComplianceAuditOutput {
  const isArequipa = markdown.includes("Arequipa") || markdown.includes("ProInnóvate");
  const company = applicantProfile?.companyName?.trim() || "Applicant company";
  const region = applicantProfile?.region?.trim() || "";
  const docs = applicantProfile?.documents ?? [];
  const regionalMismatch =
    isArequipa && region.length > 0 && !region.toLowerCase().includes("arequipa");

  let score = isArequipa ? 92 : 85;
  if (regionalMismatch) score -= 24;
  if (docs.length === 0) score -= 12;
  score = Math.max(35, Math.min(98, score));

  const red_flags: AuditFlag[] = [];
  if (regionalMismatch) {
    red_flags.push({
      title: `Regional domicile mismatch (${region} vs. Arequipa)`,
      detail: `${company} lists fiscal address in "${region}", whereas the call requires registration and fiscal domicile in Arequipa.`,
      severity: "high",
    });
  } else {
    red_flags.push({
      title: `Verify incorporation & tax standing for ${company}`,
      detail: `Confirm active RUC and ${applicantProfile?.yearsOperating || "continuous operating"} records match the portal submission date.`,
      severity: "high",
    });
  }

  red_flags.push({
    title:
      docs.length > 0
        ? `Cross-check ${docs[0]?.name} against rubric`
        : "No supporting technical dossier attached",
    detail:
      docs.length > 0
        ? `Submitted dossier (${docs.map((d) => d.name).join(", ")}) must align milestones and budget caps with official bases.`
        : "Upload pitch deck, financial ratios, and technical evidence before submission.",
    severity: "review",
  });

  const missing_docs = [
    "Current tax registration certificate (Ficha RUC activo y habido)",
    "Company registry record / vigencia de poderes",
    ...(docs.some((d) => d.fileType === "XLSX")
      ? ["Signed budget & co-financing affidavit"]
      : ["Financial ratios & disaggregated budget spreadsheet (.xlsx)"]),
  ];

  return {
    score,
    fit_label:
      score >= 88
        ? "High competitive fit"
        : score >= 70
          ? "Promising · review required"
          : "High compliance risk",
    red_flags,
    missing_docs,
    recommendations: [
      `Tailor ${company}'s work packages (${applicantProfile?.projectStage || "project scope"}) directly to the evaluation rubric.`,
      "Separate eligible capital/development costs from routine operating expenses.",
      "Assemble legal, tax, and technical evidence 72 hours before the portal closes.",
    ],
  };
}

export async function extractPreviewMetadata(
  url: string,
  markdown: string,
  title?: string,
): Promise<PreviewMetadata> {
  const ai = getGeminiClient();
  if (!ai) {
    return fallbackPreview(url, markdown, title);
  }

  try {
    const prompt = `You are a procurement and grant intelligence analyst. Extract structured preview metadata from the following scraped webpage Markdown.
URL: ${url}
${title ? `Page Title: ${title}` : ""}

Return ONLY valid JSON matching this exact schema:
{
  "program_title": "concise program or tender name",
  "scope": "1-sentence summary of what is funded or procured",
  "entity": "who is eligible to apply",
  "max_budget": "maximum funding or budget mentioned, or 'Confirm in official bases'",
  "deadline": "submission deadline if stated, or 'Confirm in official call calendar'",
  "eligibility_bullets": ["bullet 1", "bullet 2", "bullet 3"]
}

Markdown content:
${markdown.slice(0, 14000)}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text?.trim();
    if (text) {
      const parsed = JSON.parse(text) as Partial<PreviewMetadata>;
      if (parsed.program_title && Array.isArray(parsed.eligibility_bullets)) {
        return {
          program_title: parsed.program_title,
          scope: parsed.scope || "Public grant or procurement opportunity",
          entity: parsed.entity || "Eligible applicants per official bases",
          max_budget: parsed.max_budget || "Confirm in official bases",
          deadline: parsed.deadline || "Confirm in official call calendar",
          eligibility_bullets: parsed.eligibility_bullets.slice(0, 3),
        };
      }
    }
  } catch (err) {
    console.warn("[Gemini] Preview extraction failed, using fallback:", err instanceof Error ? err.message : err);
  }

  return fallbackPreview(url, markdown, title);
}

export async function runComplianceAudit(
  url: string,
  markdown: string,
  preview?: Partial<PreviewMetadata> | null,
  applicantProfile?: ApplicantProfile | null,
): Promise<ComplianceAuditOutput> {
  const ai = getGeminiClient();
  if (!ai) {
    return fallbackAudit(markdown, applicantProfile);
  }

  const applicantSection = applicantProfile
    ? `
Applicant Dossier:
- Company / Founder: ${applicantProfile.companyName}
- Region / Fiscal Address: ${applicantProfile.region}
- Operating History & Tax Status: ${applicantProfile.yearsOperating}
- Project / Prototype Stage: ${applicantProfile.projectStage}
- Submitted Supporting Documents: ${
        applicantProfile.documents.length > 0
          ? applicantProfile.documents.map((d) => `${d.name} (${d.fileType}, ${d.category})`).join("; ")
          : "None uploaded yet"
      }
`
    : "";

  try {
    const prompt = `You are VeriGrant x402, an Autonomous Compliance & Risk Auditing Agent for public grants and procurement tenders.
Evaluate how well the applicant matches the following opportunity and produce a rigorous, personalized technical compliance verdict.

URL: ${url}
Program: ${preview?.program_title ?? "Unknown"}
${applicantSection}
Instructions:
- Score the applicant (0-100) honestly based on geographic/regional match, operating history, prototype/project stage, and the supporting documents already provided vs. what the call requires.
- Reference the applicant's company name and submitted documents where relevant, and only list documents in "missing_docs" that are NOT already covered by the submitted files.

Return ONLY valid JSON matching this exact schema:
{
  "score": 85,
  "fit_label": "High competitive fit" | "Promising · review required" | "High compliance risk",
  "red_flags": [
    { "title": "short risk title", "detail": "specific actionable explanation", "severity": "high" | "review" }
  ],
  "missing_docs": ["document 1", "document 2", "document 3"],
  "recommendations": ["recommendation 1", "recommendation 2", "recommendation 3"]
}

Markdown content:
${markdown.slice(0, 20000)}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text?.trim();
    if (text) {
      const parsed = JSON.parse(text) as Partial<ComplianceAuditOutput>;
      if (typeof parsed.score === "number" && Array.isArray(parsed.red_flags)) {
        return {
          score: Math.max(0, Math.min(100, Math.round(parsed.score))),
          fit_label:
            parsed.fit_label ||
            (parsed.score >= 88 ? "High competitive fit" : "Promising · review required"),
          red_flags: parsed.red_flags.slice(0, 5).map((f) => ({
            title: f.title || "Compliance check",
            detail: f.detail || "Verify requirement against applicant documentation.",
            severity: f.severity === "high" ? "high" : "review",
          })),
          missing_docs: (parsed.missing_docs ?? []).slice(0, 5),
          recommendations: (parsed.recommendations ?? []).slice(0, 5),
        };
      }
    }
  } catch (err) {
    console.warn("[Gemini] Compliance audit failed, using fallback:", err instanceof Error ? err.message : err);
  }

  return fallbackAudit(markdown, applicantProfile);
}
