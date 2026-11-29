import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { AgentConsoleCard, type ConsolePhase } from "@/components/AgentConsoleCard";
import { AuditHistoryTable } from "@/components/AuditHistoryTable";
import { AuditInputCard } from "@/components/AuditInputCard";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  MOCK_HISTORY,
  SAMPLE_GRANT_URL,
  X402_FEE_USDC,
  generateFullAudit,
  processX402Payment,
  reportAsMarkdown,
  scrapeUrlPreview,
  type AuditPreview,
  type AuditReport,
} from "@/lib/mockAgent";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VeriGrant x402 — Grant & Procurement Audit" },
      {
        name: "description",
        content:
          "Review public grant and tender requirements with a simulated autonomous audit workspace.",
      },
      { property: "og:title", content: "VeriGrant x402 — Grant & Procurement Audit" },
      {
        property: "og:description",
        content: "A high-clarity workspace for grant and procurement compliance reviews.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [targetUrl, setTargetUrl] = useState("");
  const [phase, setPhase] = useState<ConsolePhase>("ready");
  const [preview, setPreview] = useState<AuditPreview | null>(null);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [reports, setReports] = useState<AuditReport[]>(MOCK_HISTORY);
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const selectSample = (url: string) => {
    setTargetUrl(url);
    setMessage(null);
    document.getElementById("audit-url")?.focus();
  };

  const runPreview = async () => {
    setMessage(null);
    setReport(null);
    setPreview(null);
    setPhase("scraping");
    try {
      const nextPreview = await scrapeUrlPreview(targetUrl.trim());
      setPreview(nextPreview);
      setPhase("preview");
    } catch (error) {
      setPhase("ready");
      setMessage(error instanceof Error ? error.message : "Unable to prepare a preview.");
    }
  };

  const unlockReport = async () => {
    if (!preview) return;
    if (!walletConnected) {
      setWalletOpen(true);
      return;
    }

    setMessage(null);
    setPhase("paying");
    try {
      const receipt = await processX402Payment();
      setPhase("auditing");
      const nextReport = await generateFullAudit(preview, receipt);
      setReport(nextReport);
      setPreview(nextReport);
      setReports((current) => [nextReport, ...current.filter((item) => item.id !== nextReport.id)]);
      setPhase("report");
    } catch (error) {
      setPhase("preview");
      setMessage(error instanceof Error ? error.message : "The demo audit could not be completed.");
    }
  };

  const selectReport = (selected: AuditReport) => {
    setTargetUrl(selected.targetUrl);
    setPreview(selected);
    setReport(selected);
    setPhase("report");
    setMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const exportMarkdown = () => {
    if (!report) return;
    const markdown = reportAsMarkdown(report);
    const file = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const fileUrl = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = fileUrl;
    link.download = `${report.id}-demo-audit.md`;
    link.click();
    URL.revokeObjectURL(fileUrl);
  };

  const exportPdf = () => window.print();

  return (
    <div className="workspace-shell" id="top">
      <Navbar
        walletConnected={walletConnected}
        onLoadSample={() => selectSample(SAMPLE_GRANT_URL)}
        onOpenWallet={() => setWalletOpen(true)}
      />

      <main className="page-content">
        <div className="page-overline">
          <span>PROCUREMENT INTELLIGENCE</span>
          <span className="overline-divider" />
          <span>NO. 01 — AUDIT WORKSPACE</span>
        </div>

        <div className="workspace-grid" id="demo">
          <AuditInputCard
            targetUrl={targetUrl}
            message={message}
            isLoading={phase === "scraping"}
            onTargetUrlChange={setTargetUrl}
            onRunPreview={runPreview}
            onSelectSample={selectSample}
          />
          <AgentConsoleCard
            phase={phase}
            preview={preview}
            report={report}
            walletConnected={walletConnected}
            onUnlock={unlockReport}
            onOpenWallet={() => setWalletOpen(true)}
            onExportMarkdown={exportMarkdown}
            onExportPdf={exportPdf}
          />
        </div>

        <section className="how-section" id="how-it-works" aria-labelledby="how-title">
          <div className="section-heading-row">
            <div>
              <p className="section-eyebrow">A FOUR-PART REVIEW</p>
              <h2 id="how-title">From source to proof.</h2>
            </div>
            <span className="section-aside">PUBLIC REQUIREMENTS · PRIVATE DECISIONS</span>
          </div>
          <div className="process-steps">
            <article>
              <span className="process-index">01</span>
              <h3>Read the source</h3>
              <p>Extract program terms, tender scope, dates, and qualification language.</p>
            </article>
            <article>
              <span className="process-index">02</span>
              <h3>Unlock the verdict</h3>
              <p>Model an HTTP 402 micropayment before the deeper review begins.</p>
            </article>
            <article>
              <span className="process-index">03</span>
              <h3>Review the gaps</h3>
              <p>Compare requirements, missing evidence, and practical next steps.</p>
            </article>
            <article>
              <span className="process-index">04</span>
              <h3>Seal the receipt</h3>
              <p>Pair a report fingerprint with a payment reference for later review.</p>
            </article>
          </div>
        </section>

        <AuditHistoryTable
          reports={reports}
          selectedId={report?.id ?? null}
          onSelect={selectReport}
        />

        <section className="proof-section" id="proof" aria-labelledby="proof-title">
          <div className="proof-emblem" aria-hidden="true">
            <ShieldCheck size={22} />
          </div>
          <div className="proof-copy">
            <p className="section-eyebrow">MEMO PROOF · SOLANA DEVNET</p>
            <h2 id="proof-title">{report ? report.reportHash : "Proof begins with a completed audit."}</h2>
            <p>
              {report
                ? "A simulated receipt is ready for inspection. This preview submits no transaction."
                : "Receipt fields appear with a report. This demo submits no Solana transaction."}
            </p>
          </div>
          <div className="proof-network">
            <span>NETWORK</span>
            <strong><i aria-hidden="true" />Solana Devnet · simulated</strong>
            <a href="https://explorer.solana.com/?cluster=devnet" target="_blank" rel="noreferrer">
              Open explorer <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </section>

        <footer className="page-footer">
          <span>VERIGRANT x402</span>
          <span>DEMO ENVIRONMENT · NO LIVE AUDITS OR PAYMENTS</span>
        </footer>
      </main>

      <Dialog open={walletOpen} onOpenChange={setWalletOpen}>
        <DialogContent className="wallet-dialog">
          <DialogHeader>
            <p className="section-eyebrow">DEMO WALLET</p>
            <DialogTitle>{walletConnected ? "Wallet connected" : "Connect to VeriGrant"}</DialogTitle>
            <DialogDescription>
              Wallet interactions are simulated here. No provider request or transfer will be sent.
            </DialogDescription>
          </DialogHeader>

          {walletConnected ? (
            <div className="wallet-connected-state">
              <div className="wallet-status-row">
                <span className="wallet-green-dot" />
                <span>Devnet session active</span>
              </div>
              <div className="wallet-detail-row">
                <span>DEMO ADDRESS</span>
                <code>7xK9…4mP2</code>
              </div>
              <div className="wallet-detail-row">
                <span>DEMO BALANCE</span>
                <strong>12.50 USDC</strong>
              </div>
              <Button
                variant="outline"
                className="wallet-choice"
                onClick={() => {
                  setWalletConnected(false);
                  setWalletOpen(false);
                }}
              >
                Disconnect demo wallet
              </Button>
            </div>
          ) : (
            <div className="wallet-options">
              <Button
                className="wallet-choice wallet-choice-primary"
                onClick={() => {
                  setWalletConnected(true);
                  setWalletOpen(false);
                }}
              >
                <span className="wallet-option-icon">P</span>
                Connect Phantom
                <span className="wallet-option-note">DEVNET</span>
              </Button>
              <Button
                variant="outline"
                className="wallet-choice"
                onClick={() => {
                  setWalletConnected(true);
                  setWalletOpen(false);
                }}
              >
                <span className="wallet-option-icon wallet-email-icon">@</span>
                Continue with email
                <span className="wallet-option-note">PRIVY DEMO</span>
              </Button>
            </div>
          )}

          <div className="wallet-modal-footnote">
            <BadgeCheck size={14} aria-hidden="true" />
            Balance and address are sample values.
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
