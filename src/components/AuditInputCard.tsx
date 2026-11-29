import { ArrowRight, BadgeCheck, LoaderCircle, Sparkles } from "lucide-react";
import type { FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SAMPLE_GRANT_URL, SAMPLE_RFP_URL } from "@/lib/mockAgent";

interface AuditInputCardProps {
  targetUrl: string;
  message: string | null;
  isLoading: boolean;
  onTargetUrlChange: (value: string) => void;
  onRunPreview: () => void;
  onSelectSample: (url: string) => void;
}

export function AuditInputCard({
  targetUrl,
  message,
  isLoading,
  onTargetUrlChange,
  onRunPreview,
  onSelectSample,
}: AuditInputCardProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onRunPreview();
  };

  return (
    <section className="audit-input-card dot-surface" aria-labelledby="page-title">
      <div className="input-card-topline">
        <span className="protocol-pill">
          <Sparkles size={14} aria-hidden="true" />
          Firecrawl + Solana x402 agent
        </span>
        <span className="quiet-index">01 / 04</span>
      </div>

      <div className="input-card-copy">
        <p className="section-eyebrow">AUTONOMOUS GRANT &amp; PROCUREMENT AUDITOR</p>
        <h1 id="page-title">
          Turn any grant or tender URL into a <span>verified audit.</span>
        </h1>
        <p className="intro-copy">
          Paste a public grant call, RFP, or supplier specification. Surface eligibility, spot gaps,
          and create a tamper-evident report receipt.
        </p>
      </div>

      <form className="url-form" onSubmit={handleSubmit}>
        <label className="field-label" htmlFor="audit-url">
          PUBLIC OPPORTUNITY URL
        </label>
        <div className="url-field-wrap">
          <Input
            id="audit-url"
            type="url"
            value={targetUrl}
            onChange={(event) => onTargetUrlChange(event.target.value)}
            placeholder="https://…"
            autoComplete="url"
            required
            aria-describedby={message ? "url-feedback" : undefined}
          />
          <Button
            type="submit"
            disabled={isLoading}
            className="run-audit-button"
            data-tour="scrape-btn"
          >
            {isLoading ? (
              <LoaderCircle className="spin-icon" size={17} aria-hidden="true" />
            ) : (
              <ArrowRight size={17} aria-hidden="true" />
            )}
            {isLoading ? "Reading source…" : "Run free scrape preview"}
          </Button>
        </div>
        {message ? (
          <p id="url-feedback" className="url-feedback" role="status">
            {message}
          </p>
        ) : null}
      </form>

      <div className="sample-options" aria-label="Sample opportunities">
        <span className="sample-caption">TRY A SAMPLE</span>
        <Button
          type="button"
          variant="secondary"
          className="sample-chip"
          onClick={() => onSelectSample(SAMPLE_GRANT_URL)}
        >
          <BadgeCheck size={14} aria-hidden="true" />
          ProInnóvate · Arequipa 2026
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="sample-chip sample-chip-muted"
          onClick={() => onSelectSample(SAMPLE_RFP_URL)}
        >
          Industrial machinery RFP · demo
        </Button>
      </div>

      <div className="input-card-footer">
        <p>“Proposals aren’t won by luck—they’re won with zero structural errors.”</p>
        <span className="quality-indicator">
          <i aria-hidden="true" />0% structural flaws
        </span>
      </div>
    </section>
  );
}