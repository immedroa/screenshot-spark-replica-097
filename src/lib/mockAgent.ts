export const X402_FEE_USDC = "0.10";

export const SAMPLE_GRANT_URL =
  "https://innovasuyu.proinnovate.gob.pe/concursos-regionales-2026-arequipa-innovacion-empresarial-segundaconvocatoria/";

export const SAMPLE_RFP_URL = "https://procurement.example.org/tenders/industrial-machinery-rfp";

export interface AuditPreview {
  id: string;
  targetUrl: string;
  program: string;
  scope: string;
  entity: string;
  maxFunding: string;
  deadline: string;
  eligibility: string[];
}

export interface AuditFlag {
  title: string;
  detail: string;
  severity: "high" | "review";
}

export interface UploadedDocument {
  id: string;
  name: string;
  fileType: "PDF" | "PPTX" | "XLSX";
  category: string;
  sizeLabel: string;
}

export interface ApplicantProfile {
  companyName: string;
  region: string;
  yearsOperating: string;
  projectStage: string;
  documents: UploadedDocument[];
}

export function getDefaultApplicantProfile(targetUrl: string): ApplicantProfile {
  const isRfp =
    targetUrl.includes("procurement.example.org") ||
    targetUrl.toLowerCase().includes("machinery");

  if (isRfp) {
    return {
      companyName: "Maquinaria Industrial del Sur S.A.",
      region: "Lima, Perú",
      yearsOperating: "6 años · RUC activo · ISO 9001",
      projectStage: "Suministro y puesta en marcha llave en mano",
      documents: [
        {
          id: "doc-rfp-1",
          name: "Metodologia_de_Ejecucion_Comisionamiento.pdf",
          fileType: "PDF",
          category: "Execution Methodology",
          sizeLabel: "1.8 MB",
        },
        {
          id: "doc-rfp-2",
          name: "Ratios_Operativos_y_Matriz_Tecnica.xlsx",
          fileType: "XLSX",
          category: "Financial & Technical Ratios",
          sizeLabel: "520 KB",
        },
      ],
    };
  }

  return {
    companyName: "Andes AgroTech S.A.C.",
    region: "Arequipa, Perú",
    yearsOperating: "2.5 años · RUC activo y habido",
    projectStage: "Prototipo validado (TRL 5)",
    documents: [
      {
        id: "doc-grant-1",
        name: "Pitch_Deck_AndesAgroTech_2026.pptx",
        fileType: "PPTX",
        category: "Pitch Deck",
        sizeLabel: "2.4 MB",
      },
      {
        id: "doc-grant-2",
        name: "Ratios_Financieros_Segmentacion_Mercado.xlsx",
        fileType: "XLSX",
        category: "Ratios & Market Segmentation",
        sizeLabel: "410 KB",
      },
    ],
  };
}

export interface PaymentReceipt {
  fee: string;
  txHash: string;
}

export interface AuditReport extends AuditPreview {
  score: number;
  scoreLabel: string;
  redFlags: AuditFlag[];
  missingDocuments: string[];
  recommendations: string[];
  paymentTx: string;
  reportHash: string;
  fee: string;
  paymentProvider?: "x402_direct" | "pollar";
  memoTxSignature?: string | null;
  memoPayload?: string;
  paymentExplorerUrl?: string | null;
  memoExplorerUrl?: string | null;
}

export const SAMPLE_GRANT_PREVIEW: AuditPreview = {
  id: "arequipa-innovation-2026",
  targetUrl: SAMPLE_GRANT_URL,
  program: "Innovación Empresarial · Arequipa",
  scope: "Prototype-stage product or process innovation",
  entity: "Peruvian micro, small, or medium business; productive associations",
  maxFunding: "Up to S/ 195,000",
  deadline: "See the official call page",
  eligibility: [
    "Peruvian legal entity with active, valid tax registration",
    "At least one year of continuous operation",
    "Fiscal address and registration in the Arequipa region",
  ],
};

export const SAMPLE_RFP_PREVIEW: AuditPreview = {
  id: "machinery-rfp-demo",
  targetUrl: SAMPLE_RFP_URL,
  program: "Industrial Machinery RFP · Sample",
  scope: "Supply, commissioning, and operator training",
  entity: "Qualified industrial equipment suppliers",
  maxFunding: "Budget not stated in sample",
  deadline: "Confirm in the tender package",
  eligibility: [
    "Supplier registration and legal standing to be confirmed",
    "Technical specifications require line-by-line review",
    "Warranty and commissioning terms should be verified",
  ],
};

const samplePayment: PaymentReceipt = {
  fee: X402_FEE_USDC,
  txHash: "5x9a-demo-8kL2",
};

const demoFlags: AuditFlag[] = [
  {
    title: "Regional incorporation needs confirmation",
    detail: "The call requires a regional legal and fiscal presence; verify both against applicant records.",
    severity: "high",
  },
  {
    title: "Prototype evidence is not included",
    detail: "The public call describes prototype or pilot-stage projects. Add technical evidence before submission.",
    severity: "review",
  },
];

const demoDocuments = [
  "Current tax registration showing active and valid status",
  "Company registry record and incorporation details",
  "Prototype or pilot evidence with a concise technical plan",
];

const demoRecommendations = [
  "Map each proposed work package to a stated regional priority sector.",
  "Separate eligible project costs from routine operating expenses.",
  "Collect incorporation, tax, and prototype evidence before drafting the budget narrative.",
];

function demoReport(
  preview: AuditPreview,
  score: number,
  paymentTx: string,
  reportHash: string,
): AuditReport {
  return {
    ...preview,
    score,
    scoreLabel: score >= 90 ? "High competitive fit" : "Promising · review required",
    redFlags: demoFlags,
    missingDocuments: demoDocuments,
    recommendations: demoRecommendations,
    paymentTx,
    reportHash,
    fee: X402_FEE_USDC,
  };
}

export const MOCK_HISTORY: AuditReport[] = [
  demoReport(SAMPLE_GRANT_PREVIEW, 92, "5x9a-demo-8kL2", "8f94e2…c10a"),
  demoReport(
    {
      id: "machinery-rfp-demo",
      targetUrl: SAMPLE_RFP_URL,
      program: "Industrial Machinery RFP · Sample",
      scope: "Supply, commissioning, and operator training",
      entity: "Qualified industrial equipment suppliers",
      maxFunding: "Budget not stated in sample",
      deadline: "Confirm in the tender package",
      eligibility: SAMPLE_RFP_PREVIEW.eligibility,
    },
    81,
    "4w2c-demo-9dA1",
    "1c62a9…91de",
  ),
  demoReport(
    {
      id: "regional-innovation-demo",
      targetUrl: SAMPLE_GRANT_URL,
      program: "Regional Innovation Call · Sample",
      scope: "Applied research and market validation",
      entity: "Early-stage research-led businesses",
      maxFunding: "Confirm in official bases",
      deadline: "Confirm in the call calendar",
      eligibility: SAMPLE_GRANT_PREVIEW.eligibility,
    },
    88,
    "3m7p-demo-2nB4",
    "a24d0f…7b31",
  ),
];

const pause = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

export async function scrapeUrlPreview(targetUrl: string): Promise<AuditPreview> {
  await pause(900);

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    throw new Error("Enter a complete public URL to create a preview.");
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("Use an http or https address.");
  }

  if (targetUrl.includes("innovasuyu.proinnovate.gob.pe/concursos-regionales-2026-arequipa")) {
    return { ...SAMPLE_GRANT_PREVIEW, targetUrl };
  }

  if (parsedUrl.hostname === "procurement.example.org") {
    return { ...SAMPLE_RFP_PREVIEW, targetUrl };
  }

  const sourceName = parsedUrl.hostname.replace(/^www\./, "");
  return {
    id: `preview-${Date.now()}`,
    targetUrl,
    program: `Public opportunity · ${sourceName}`,
    scope: "Source content is represented by a simulated preview",
    entity: "Applicant requirements need to be confirmed from the source",
    maxFunding: "Not identified in this demo preview",
    deadline: "Review the source page",
    eligibility: [
      "Confirm applicant type and legal standing from the source",
      "Verify location and registration requirements",
      "Check the official deadline and submission route",
    ],
  };
}

export async function processX402Payment(): Promise<PaymentReceipt> {
  await pause(850);
  return { ...samplePayment };
}

export async function generateFullAudit(
  preview: AuditPreview,
  payment: PaymentReceipt,
): Promise<AuditReport> {
  await pause(950);
  return demoReport(preview, 92, payment.txHash, "8f94e2b61a70…c10a");
}

export function reportAsMarkdown(report: AuditReport): string {
  return [
    `# ${report.program}`,
    "",
    `- Source: ${report.targetUrl}`,
    `- Scope: ${report.scope}`,
    `- Eligibility score: ${report.score}/100 — ${report.scoreLabel}`,
    `- x402 fee: ${report.fee} USDC (${report.paymentProvider === "pollar" ? "Pollar" : "Solana Devnet"})`,
    "",
    "## Key eligibility checks",
    ...report.eligibility.map((item) => `- ${item}`),
    "",
    "## Risks to resolve",
    ...report.redFlags.map((flag) => `- **${flag.title}:** ${flag.detail}`),
    "",
    "## Missing documents",
    ...report.missingDocuments.map((item) => `- [ ] ${item}`),
    "",
    "## Recommendations",
    ...report.recommendations.map((item) => `- ${item}`),
    "",
    "## On-chain & cryptographic proof receipt",
    `- Payment reference: ${report.paymentTx}`,
    ...(report.paymentExplorerUrl ? [`- Payment Explorer: ${report.paymentExplorerUrl}`] : []),
    `- Report SHA-256: ${report.reportHash}`,
    ...(report.memoTxSignature ? [`- Solana Memo TX: ${report.memoTxSignature}`] : []),
    ...(report.memoExplorerUrl ? [`- Memo Explorer: ${report.memoExplorerUrl}`] : []),
    "- Generated by VeriGrant x402 on Solana Devnet (informational compliance audit, not legal advice).",
  ].join("\n");
}

export const MOCK_PAYMENT_REFERENCE = samplePayment.txHash;