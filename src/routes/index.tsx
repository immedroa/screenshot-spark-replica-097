import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { AgentConsoleCard, type ConsolePhase } from "@/components/AgentConsoleCard";
import { ApplicantProfileModal } from "@/components/ApplicantProfileModal";
import { AuditHistoryTable } from "@/components/AuditHistoryTable";
import { AuditInputCard } from "@/components/AuditInputCard";
import { InteractiveTour } from "@/components/InteractiveTour";
import { Navbar } from "@/components/Navbar";
import { useVeriGrantWallet } from "@/components/WalletProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  fetchVerifiedAudits,
  requestX402Challenge,
  scrapeOpportunity,
  submitAnalyzeWithPayment,
} from "@/lib/agentApi";
import {
  MOCK_HISTORY,
  SAMPLE_GRANT_URL,
  getDefaultApplicantProfile,
  reportAsMarkdown,
  type ApplicantProfile,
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
  const wallet = useVeriGrantWallet();
  const [targetUrl, setTargetUrl] = useState(SAMPLE_GRANT_URL);
  const [phase, setPhase] = useState<ConsolePhase>("ready");
  const [preview, setPreview] = useState<AuditPreview | null>(null);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [reports, setReports] = useState<AuditReport[]>(MOCK_HISTORY);
  const [walletOpen, setWalletOpen] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [applicantProfile, setApplicantProfile] = useState<ApplicantProfile>(() =>
    getDefaultApplicantProfile(SAMPLE_GRANT_URL),
  );
  const [dossierOpen, setDossierOpen] = useState(false);
  const [pendingProvider, setPendingProvider] = useState<"x402_direct" | "pollar">("x402_direct");

  useEffect(() => {
    try {
      if (!window.localStorage.getItem("verigrant_tour_seen_v1")) {
        setTourOpen(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const closeTour = () => {
    setTourOpen(false);
    try {
      window.localStorage.setItem("verigrant_tour_seen_v1", "1");
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    let active = true;
    fetchVerifiedAudits()
      .then((liveAudits) => {
        if (active && liveAudits.length > 0) {
          setReports(liveAudits);
        }
      })
      .catch(() => {
        // Keep initial history on network error
      });
    return () => {
      active = false;
    };
  }, []);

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
    const trimmedUrl = targetUrl.trim();
    setApplicantProfile(getDefaultApplicantProfile(trimmedUrl));
    try {
      const result = await scrapeOpportunity(trimmedUrl, wallet.address);
      setPreview(result.preview);
      setPhase("preview");
    } catch (error) {
      setPhase("ready");
      setMessage(error instanceof Error ? error.message : "Unable to prepare a preview.");
    }
  };

  const handleUnlockClick = (preferredProvider: "x402_direct" | "pollar" = "x402_direct") => {
    if (!preview) return;
    if (preferredProvider === "x402_direct" && !wallet.connected) {
      setWalletOpen(true);
      return;
    }
    setPendingProvider(preferredProvider);
    setDossierOpen(true);
  };

  const executeUnlockReport = async (
    preferredProvider: "x402_direct" | "pollar",
    profile: ApplicantProfile,
  ) => {
    if (!preview) return;
    setDossierOpen(false);
    setMessage(null);
    setPhase("paying");
    try {
      // 1. Trigger HTTP 402 Payment Required challenge
      const challenge = await requestX402Challenge(preview.id);

      // 2. Settle 0.10 USDC on Solana Devnet or via Pollar Checkout
      let txSignature: string;
      let provider: "x402_direct" | "pollar" = preferredProvider;

      if (preferredProvider === "pollar") {
        txSignature = `pollar_test_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      } else {
        const paymentResult = await wallet.sendUsdcPayment({
          recipient: challenge.recipient,
          mint: challenge.mint,
          amountUsdc: challenge.amount,
        });
        txSignature = paymentResult.txSignature;
        provider = paymentResult.provider;
      }

      // 3. Submit payment signature + applicant dossier to /api/analyze
      setPhase("auditing");
      const nextReport = await submitAnalyzeWithPayment({
        auditId: preview.id,
        paymentTxSignature: txSignature,
        paymentProvider: provider,
        walletAddress: wallet.address,
        targetUrl: preview.targetUrl,
        preview,
        applicantProfile: profile,
      });

      setReport(nextReport);
      setPreview(nextReport);
      setReports((current) => [nextReport, ...current.filter((item) => item.id !== nextReport.id)]);
      setPhase("report");
    } catch (error) {
      setPhase("preview");
      setMessage(error instanceof Error ? error.message : "The audit could not be completed.");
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
    link.download = `${report.id}-verigrant-audit.md`;
    link.click();
    URL.revokeObjectURL(fileUrl);
  };

  const exportPdf = () => window.print();

  return (
    <div className="workspace-shell" id="top">
      <Navbar
        walletConnected={wallet.connected}
        walletAddress={wallet.address}
        solBalance={wallet.solBalance}
        usdcBalance={wallet.usdcBalance}
        onLoadSample={() => selectSample(SAMPLE_GRANT_URL)}
        onOpenWallet={() => {
          setWalletError(null);
          setWalletOpen(true);
        }}
        onStartTour={() => setTourOpen(true)}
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
            walletConnected={wallet.connected}
            onUnlock={handleUnlockClick}
            onOpenWallet={() => {
              setWalletError(null);
              setWalletOpen(true);
            }}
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
                ? report.memoExplorerUrl
                  ? "Report SHA-256 is anchored on Solana Devnet via the Memo Program."
                  : "Report SHA-256 and payment reference are persisted in Supabase."
                : "Receipt fields appear once an audit is unlocked via HTTP 402."}
            </p>
          </div>
          <div className="proof-network">
            <span>NETWORK</span>
            <strong><i aria-hidden="true" />Solana Devnet · Live</strong>
            <a
              href={
                report?.memoExplorerUrl ||
                report?.paymentExplorerUrl ||
                "https://explorer.solana.com/?cluster=devnet"
              }
              target="_blank"
              rel="noreferrer"
            >
              Open explorer <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </section>

        <footer className="page-footer">
          <span>VERIGRANT x402</span>
          <span>SOLANA DEVNET · FIRECRAWL · POLLAR · SUPABASE</span>
        </footer>
      </main>

      <Dialog open={walletOpen} onOpenChange={setWalletOpen}>
        <DialogContent className="wallet-dialog">
          <DialogHeader>
            <p className="section-eyebrow">SOLANA DEVNET WALLET</p>
            <DialogTitle>{wallet.connected ? "Wallet connected" : "Connect to VeriGrant"}</DialogTitle>
            <DialogDescription>
              Connect Phantom or Privy embedded Solana Devnet wallet to pay 0.10 USDC via x402.
            </DialogDescription>
          </DialogHeader>

          {walletError ? (
            <p className="url-feedback" role="status">
              {walletError}
            </p>
          ) : null}

          {wallet.connected && wallet.address ? (
            <div className="wallet-connected-state">
              <div className="wallet-status-row">
                <span className="wallet-green-dot" />
                <span>
                  {wallet.providerType === "pollar_test"
                    ? "Pollar Test Mode active"
                    : wallet.providerType === "privy"
                      ? "Privy Devnet session active"
                      : "Phantom Devnet session active"}
                </span>
              </div>
              <div className="wallet-detail-row">
                <span>ADDRESS</span>
                <code>{wallet.address}</code>
              </div>
              <div className="wallet-detail-row">
                <span>DEVNET BALANCE</span>
                <strong>
                  {wallet.solBalance.toFixed(3)} SOL · {wallet.usdcBalance.toFixed(2)} USDC
                </strong>
              </div>
              <Button
                variant="outline"
                className="wallet-choice"
                onClick={async () => {
                  await wallet.disconnect();
                  setWalletOpen(false);
                }}
              >
                Disconnect wallet
              </Button>
            </div>
          ) : (
            <div className="wallet-options">
              <Button
                className="wallet-choice wallet-choice-primary"
                disabled={wallet.isConnecting}
                onClick={async () => {
                  setWalletError(null);
                  try {
                    await wallet.connectPhantom();
                    setWalletOpen(false);
                  } catch (err) {
                    setWalletError(err instanceof Error ? err.message : "Failed to connect Phantom.");
                  }
                }}
              >
                <span className="wallet-option-icon">P</span>
                Connect Phantom
                <span className="wallet-option-note">DEVNET</span>
              </Button>
              <Button
                variant="outline"
                className="wallet-choice"
                onClick={async () => {
                  setWalletError(null);
                  try {
                    await wallet.connectEmailPrivy();
                    setWalletOpen(false);
                  } catch (err) {
                    setWalletError(err instanceof Error ? err.message : "Privy login unavailable.");
                  }
                }}
              >
                <span className="wallet-option-icon wallet-email-icon">@</span>
                Continue with email
                <span className="wallet-option-note">PRIVY EMBEDDED</span>
              </Button>
            </div>
          )}

          <div className="mt-2 rounded-md border border-black/10 bg-[#F6F5F1] p-3 text-xs text-neutral-700">
            <p className="font-semibold text-neutral-900">Devnet Faucet / Test Mode (Judges)</p>
            <p className="mt-1">
              Need Devnet tokens?{" "}
              <a
                href="https://faucet.solana.com/"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Solana SOL Faucet
              </a>{" "}
              ·{" "}
              <a
                href="https://faucet.circle.com/"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Circle Devnet USDC
              </a>
            </p>
            {!wallet.connected ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2 w-full bg-white text-xs"
                onClick={() => {
                  wallet.connectPollarTestMode();
                  setWalletError(null);
                  setWalletOpen(false);
                }}
              >
                Enable Pollar Test Mode (0.10 USDC Judge Bypass)
              </Button>
            ) : null}
          </div>

          <div className="wallet-modal-footnote">
            <BadgeCheck size={14} aria-hidden="true" />
            Solana Devnet · SPL USDC Mint 4zMM…ncDU
          </div>
        </DialogContent>
      </Dialog>

      <ApplicantProfileModal
        open={dossierOpen}
        provider={pendingProvider}
        profile={applicantProfile}
        onChange={setApplicantProfile}
        onClose={() => setDossierOpen(false)}
        onConfirm={() => void executeUnlockReport(pendingProvider, applicantProfile)}
      />

      <InteractiveTour
        open={tourOpen}
        phase={phase}
        walletConnected={wallet.connected}
        onClose={closeTour}
      />
    </div>
  );
}
