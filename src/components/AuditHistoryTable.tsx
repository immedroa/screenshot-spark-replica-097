import { ArrowUpRight, BadgeCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { AuditReport } from "@/lib/mockAgent";

interface AuditHistoryTableProps {
  reports: AuditReport[];
  selectedId: string | null;
  onSelect: (report: AuditReport) => void;
}

function sourceHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function AuditHistoryTable({ reports, selectedId, onSelect }: AuditHistoryTableProps) {
  return (
    <section
      className="history-section dot-surface"
      id="audit-history"
      aria-labelledby="history-title"
      data-tour="audit-history"
    >
      <div className="history-heading">
        <div>
          <p className="section-eyebrow">PUBLIC AUDIT LEDGER</p>
          <h2 id="history-title">Recent verifications</h2>
        </div>
        <span className="history-count">{reports.length} VERIFIED AUDITS</span>
      </div>

      <div className="history-table">
        <div className="history-header" aria-hidden="true">
          <span>Target URL / program</span>
          <span>Extracted scope</span>
          <span>Score</span>
          <span>x402 fee</span>
          <span>Proof hash</span>
          <span>Status</span>
        </div>
        <div className="history-rows">
          {reports.map((report) => (
            <Button
              key={report.id}
              variant="ghost"
              className="history-row"
              onClick={() => onSelect(report)}
              aria-current={selectedId === report.id ? "true" : undefined}
              aria-label={`Load verified audit for ${report.program}, score ${report.score} out of 100`}
            >
              <span className="history-target history-cell">
                <strong>{report.program}</strong>
                <small>{sourceHost(report.targetUrl)}</small>
              </span>
              <span className="history-scope history-cell">{report.scope}</span>
              <span className="history-score history-cell">{report.score}<small>/100</small></span>
              <span className="history-fee history-cell">{report.fee} <small>USDC</small></span>
              <code className="history-hash history-cell">{report.reportHash}</code>
              <span className="history-status history-cell">
                <BadgeCheck size={14} aria-hidden="true" />
                Verified
                <ArrowUpRight className="history-arrow" size={14} aria-hidden="true" />
              </span>
            </Button>
          ))}
        </div>
      </div>
      <p className="history-disclaimer">
        Verified audits persisted in Supabase PostgreSQL with SHA-256 &amp; Solana Devnet proof.
      </p>
    </section>
  );
}