import {
  ArrowUpRight,
  Check,
  CircleAlert,
  CircleCheck,
  Clock3,
  Coins,
  Download,
  FileCheck2,
  FileText,
  Globe2,
  LockKeyhole,
  Network,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { AuditPreview, AuditReport } from "@/lib/mockAgent";
import { X402_FEE_USDC } from "@/lib/mockAgent";

export type ConsolePhase = "ready" | "scraping" | "preview" | "paying" | "auditing" | "report";

interface AgentConsoleCardProps {
  phase: ConsolePhase;
  preview: AuditPreview | null;
  report: AuditReport | null;
  walletConnected: boolean;
  onUnlock: () => void;
  onOpenWallet: () => void;
  onExportMarkdown: () => void;
  onExportPdf: () => void;
}

const steps = [
  { label: "Firecrawl web extraction", detail: "Public source · markdown", Icon: Globe2 },
  { label: "HTTP 402 micropayment", detail: `${X402_FEE_USDC} USDC · simulated`, Icon: Coins },
  { label: "AI compliance & risk scoring", detail: "Eligibility · gaps · fit", Icon: Sparkles },
  { label: "Solana memo hash proof", detail: "Devnet · simulated receipt", Icon: Network },
];

function stepProgress(phase: ConsolePhase, index: number, hasReport: boolean) {
  if (hasReport) return "complete";
  if (phase === "scraping") return index === 0 ? "active" : "waiting";
  if (phase === "paying") return index === 1 ? "active" : index === 0 ? "complete" : "waiting";
  if (phase === "auditing") return index < 2 ? "complete" : index === 2 ? "active" : "waiting";
  if (phase === "preview") return index === 0 ? "complete" : index === 1 ? "ready" : "waiting";
  return index === 0 ? "ready" : "waiting";
}

function sourceHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function AgentConsoleCard({
  phase,
  preview,
  report,
  walletConnected,
  onUnlock,
  onOpenWallet,
  onExportMarkdown,
  onExportPdf,
}: AgentConsoleCardProps) {
  const handleUnlock = () => {
    if (!walletConnected) {
      onOpenWallet();
      return;
    }
    onUnlock();
  };

  return (
    <section className="agent-console" aria-labelledby="console-title">
      <div className="console-accent" />
      <div className="console-heading">
        <div>
          <p className="console-overline">AUTONOMOUS EXECUTION</p>
          <h2 id="console-title">Agent console</h2>
        </div>
        <span className="devnet-status">
          <i aria-hidden="true" />
          DEVNET RPC
        </span>
      </div>

      <div className="console-body">
        <div className="console-state-line">
          <span className="console-state-label">
            {report ? "AUDIT COMPLETE" : preview ? "PREVIEW UNLOCKED" : "READY TO AUDIT"}
          </span>
          <span className="console-demo-tag">SIMULATED FLOW</span>
        </div>

        <ol className="pipeline-list" aria-label="Autonomous audit pipeline">
          {steps.map(({ label, detail, Icon }, index) => {
            const state = stepProgress(phase, index, report !== null);
            return (
              <li className={`pipeline-step pipeline-${state}`} key={label}>
                <span className="pipeline-icon" aria-hidden="true">
                  {state === "complete" ? <Check size={15} /> : <Icon size={15} />}
                </span>
                <span className="pipeline-copy">
                  <span className="pipeline-label">{label}</span>
                  <span className="pipeline-detail">{detail}</span>
                </span>
                <span className="pipeline-number">0{index + 1}</span>
              </li>
            );
          })}
        </ol>

        {phase === "scraping" ? (
          <div className="console-progress" role="status">
            <span className="loading-pulse" />
            <span>Reading public opportunity source…</span>
          </div>
        ) : null}

        {phase === "paying" || phase === "auditing" ? (
          <div className="console-progress" role="status">
            <span className="loading-pulse" />
            <span>{phase === "paying" ? "Preparing demo payment…" : "Scoring requirements…"}</span>
          </div>
        ) : null}

        {preview && !report ? (
          <div className="preview-result">
            <div className="result-source-line">
              <span className="result-type">SIMULATED SOURCE PREVIEW</span>
              <span className="source-domain">{sourceHost(preview.targetUrl)}</span>
            </div>
            <h3 className="preview-program">{preview.program}</h3>
            <p className="preview-scope">{preview.scope}</p>

            <div className="preview-facts">
              <div>
                <span>ELIGIBLE ENTITY</span>
                <strong>{preview.entity}</strong>
              </div>
              <div>
                <span>MAX FUNDING / BUDGET</span>
                <strong>{preview.maxFunding}</strong>
              </div>
              <div>
                <span>DEADLINE</span>
                <strong>{preview.deadline}</strong>
              </div>
            </div>

            <div className="eligibility-block">
              <p className="console-section-label">KEY ELIGIBILITY CHECKS</p>
              <ul>
                {preview.eligibility.map((item) => (
                  <li key={item}>
                    <CircleCheck size={15} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="locked-verdict">
              <div className="locked-verdict-blur" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <div className="locked-verdict-content">
                <span className="locked-label">
                  <LockKeyhole size={14} aria-hidden="true" />
                  FULL VERDICT LOCKED
                </span>
                <p>Risk flags, missing documents &amp; recommendations</p>
                <Button className="unlock-button" onClick={handleUnlock}>
                  {walletConnected ? "Unlock full verdict" : "Connect wallet to unlock"}
                  <span className="unlock-fee">{X402_FEE_USDC} USDC</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {report ? (
          <div className="full-report">
            <div className="report-intro">
              <div>
                <span className="result-type">SIMULATED AUDIT REPORT</span>
                <h3>{report.program}</h3>
              </div>
              <span className="report-score" aria-label={`Score ${report.score} out of 100`}>
                <strong>{report.score}</strong>
                <span>/100</span>
              </span>
            </div>
            <p className="report-fit">{report.scoreLabel}</p>
            <div className="score-track" aria-label={`Competitive fit score: ${report.score} out of 100`}>
              <span className={`score-fill score-fill-${report.score}`} />
            </div>

            <div className="report-section">
              <p className="console-section-label">RISK FLAGS</p>
              <div className="finding-list">
                {report.redFlags.map((flag) => (
                  <article className={`finding-item finding-${flag.severity}`} key={flag.title}>
                    <span className="finding-icon" aria-hidden="true">
                      {flag.severity === "high" ? <ShieldAlert size={16} /> : <CircleAlert size={16} />}
                    </span>
                    <div>
                      <h4>{flag.title}</h4>
                      <p>{flag.detail}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div className="report-columns">
              <div className="report-section">
                <p className="console-section-label">MISSING DOCUMENTS</p>
                <ul className="document-list">
                  {report.missingDocuments.map((item) => (
                    <li key={item}>
                      <FileCheck2 size={15} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="report-section">
                <p className="console-section-label">RECOMMENDATIONS</p>
                <ul className="recommendation-list">
                  {report.recommendations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="proof-receipt" id="proof">
              <div className="receipt-heading">
                <div>
                  <span className="receipt-label">ON-CHAIN PROOF RECEIPT</span>
                  <span className="receipt-demo">SIMULATED · NOT ON-CHAIN</span>
                </div>
                <Network size={17} aria-hidden="true" />
              </div>
              <div className="receipt-data">
                <div>
                  <span>PAYMENT TX</span>
                  <code>{report.paymentTx}</code>
                </div>
                <div>
                  <span>REPORT SHA-256</span>
                  <code>{report.reportHash}</code>
                </div>
              </div>
              <a
                className="explorer-link"
                href="https://explorer.solana.com/?cluster=devnet"
                target="_blank"
                rel="noreferrer"
              >
                View on Solana Explorer (Devnet) <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>

            <div className="export-actions">
              <Button variant="outline" className="export-button" onClick={onExportPdf}>
                <Download size={15} aria-hidden="true" />
                Export PDF
              </Button>
              <Button variant="ghost" className="export-button" onClick={onExportMarkdown}>
                <FileText size={15} aria-hidden="true" />
                Markdown
              </Button>
              <span className="report-generated">
                <Clock3 size={13} aria-hidden="true" />
                DEMO RECORD
              </span>
            </div>
          </div>
        ) : null}

        {!preview && phase !== "scraping" && phase !== "paying" && phase !== "auditing" ? (
          <div className="console-ready-note">
            <span className="ready-symbol" aria-hidden="true">
              <FileText size={17} />
            </span>
            <p>Waiting for a public call or tender URL.</p>
          </div>
        ) : null}

        <div className="console-footnote">
          <span>
            <CircleAlert size={13} aria-hidden="true" />
            Demo data · not legal advice
          </span>
          <span>HTTP 402 · x402</span>
        </div>
      </div>
    </section>
  );
}