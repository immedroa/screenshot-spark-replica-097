import { ArrowLeft, ArrowRight, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";

import type { ConsolePhase } from "@/components/AgentConsoleCard";
import { Button } from "@/components/ui/button";

interface TourStep {
  id: string;
  target: string;
  fallbackTarget?: string;
  badge: string;
  title: string;
  description: string;
  requirements?: string[];
  hint: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "wallet",
    target: '[data-tour="wallet-btn"]',
    badge: "STEP 01 / 05",
    title: "Connect Wallet or Pollar Test Mode",
    description:
      "Start by connecting Phantom, continuing with email via Privy, or activating Pollar Test Mode in the modal.",
    requirements: [
      "Network: Solana Devnet (enable Testnet Mode in Phantom)",
      "Gas: ≥ 0.002 Devnet SOL (faucet.solana.com)",
      "x402 Fee: ≥ 0.10 Devnet USDC (mint 4zMM…ncDU · faucet.circle.com)",
      "No Devnet tokens? Use 'Enable Pollar Test Mode' inside the modal.",
    ],
    hint: "Connect any option to continue automatically.",
  },
  {
    id: "scrape",
    target: '[data-tour="scrape-btn"]',
    badge: "STEP 02 / 05",
    title: "Run Free Firecrawl Scrape",
    description:
      "The grant URL is already pre-loaded. Click here so Firecrawl scrapes the public call to Markdown and Gemini extracts the free eligibility preview.",
    hint: "Click the highlighted button to auto-advance.",
  },
  {
    id: "unlock",
    target: '[data-tour="unlock-btn"]',
    fallbackTarget: '[data-tour="agent-console"]',
    badge: "STEP 03 / 05",
    title: "Unlock Verdict via HTTP 402 (x402)",
    description:
      "Click 'Unlock Full Verdict — Pay 0.10 USDC (x402)' or 'Pay with Pollar Checkout'. Our backend triggers an HTTP 402 challenge, verifies payment on Devnet, and runs the AI compliance audit.",
    hint: "Trigger payment to unlock the full audit report.",
  },
  {
    id: "proof",
    target: '[data-tour="proof-receipt"]',
    fallbackTarget: '[data-tour="agent-console"]',
    badge: "STEP 04 / 05",
    title: "Verify On-Chain Solana Memo Proof",
    description:
      "Every report is hashed with SHA-256 and anchored to the Solana Memo Program on Devnet. Inspect both Explorer links right inside the proof receipt.",
    hint: "Click Next to inspect the public ledger.",
  },
  {
    id: "history",
    target: '[data-tour="audit-history"]',
    badge: "STEP 05 / 05",
    title: "Supabase Public Audit Ledger",
    description:
      "All verified audits persist in Supabase PostgreSQL with Row Level Security and appear here in real time. Click any row to reload its verified receipt.",
    hint: "You're ready — click Finish to explore freely.",
  },
];

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface InteractiveTourProps {
  open: boolean;
  phase: ConsolePhase;
  walletConnected: boolean;
  onClose: () => void;
}

export function InteractiveTour({
  open,
  phase,
  walletConnected,
  onClose,
}: InteractiveTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  const currentStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0]!;

  // Reset to step 0 whenever the tour opens
  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open]);

  // Auto-advance based on live app state
  useEffect(() => {
    if (!open) return;
    if (stepIndex === 0 && walletConnected) {
      setStepIndex(phase === "report" ? 3 : phase === "preview" ? 2 : 1);
    } else if (stepIndex === 1 && (phase === "preview" || phase === "report")) {
      setStepIndex(phase === "report" ? 3 : 2);
    } else if (stepIndex === 2 && phase === "report") {
      setStepIndex(3);
    }
  }, [open, stepIndex, phase, walletConnected]);

  const measureTarget = useCallback(() => {
    if (!open || typeof window === "undefined") return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    const el =
      document.querySelector<HTMLElement>(currentStep.target) ||
      (currentStep.fallbackTarget
        ? document.querySelector<HTMLElement>(currentStep.fallbackTarget)
        : null);

    if (!el) {
      setRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const pad = 8;
    setRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: r.height + pad * 2,
    });
  }, [open, currentStep]);

  // Scroll highlighted element smoothly into view on step change
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const el =
      document.querySelector<HTMLElement>(currentStep.target) ||
      (currentStep.fallbackTarget
        ? document.querySelector<HTMLElement>(currentStep.fallbackTarget)
        : null);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const timer = window.setTimeout(measureTarget, 220);
    return () => window.clearTimeout(timer);
  }, [open, stepIndex, currentStep, measureTarget]);

  useLayoutEffect(() => {
    if (!open || typeof window === "undefined") return;
    measureTarget();
    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);
    return () => {
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [open, phase, walletConnected, measureTarget]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const cardWidth = Math.min(360, viewport.width - 24);
  const estimatedCardHeight = currentStep.requirements ? 320 : 230;

  let cardTop = Math.max(16, (viewport.height - estimatedCardHeight) / 2);
  let cardLeft = Math.max(12, (viewport.width - cardWidth) / 2);

  if (rect) {
    const spaceBelow = viewport.height - (rect.top + rect.height);
    const spaceAbove = rect.top;

    if (spaceBelow >= estimatedCardHeight + 20) {
      cardTop = rect.top + rect.height + 14;
    } else if (spaceAbove >= estimatedCardHeight + 20) {
      cardTop = rect.top - estimatedCardHeight - 14;
    } else {
      cardTop = Math.max(16, viewport.height - estimatedCardHeight - 16);
    }

    const preferredLeft = rect.left + rect.width / 2 - cardWidth / 2;
    cardLeft = Math.max(12, Math.min(preferredLeft, viewport.width - cardWidth - 12));
  }

  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div aria-live="polite">
      {rect ? (
        <div
          className="tour-spotlight-ring"
          style={{
            top: `${rect.top}px`,
            left: `${rect.left}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
          }}
          aria-hidden="true"
        />
      ) : (
        <div className="tour-backdrop-fallback" aria-hidden="true" />
      )}

      <aside
        className="tour-tooltip-card"
        role="dialog"
        aria-label={currentStep.title}
        style={{
          top: `${cardTop}px`,
          left: `${cardLeft}px`,
          width: `${cardWidth}px`,
        }}
      >
        <div className="tour-tooltip-top">
          <span className="tour-step-badge">
            <Sparkles size={12} aria-hidden="true" />
            {currentStep.badge}
          </span>
          <button
            type="button"
            className="tour-close-btn"
            onClick={onClose}
            aria-label="Close guided demo"
          >
            <X size={15} />
          </button>
        </div>

        <h3 className="tour-tooltip-title">{currentStep.title}</h3>
        <p className="tour-tooltip-desc">{currentStep.description}</p>
        {currentStep.requirements && currentStep.requirements.length > 0 ? (
          <ul className="mt-2.5 space-y-1 rounded-lg border border-black/10 bg-[#F6F5F1] px-3 py-2 text-[11px] leading-snug text-neutral-700">
            {currentStep.requirements.map((req) => (
              <li key={req} className="flex items-start gap-1.5">
                <span className="mt-[2px] text-[#D91E2A]" aria-hidden="true">
                  •
                </span>
                <span>{req}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="tour-tooltip-hint">{currentStep.hint}</p>

        <div className="tour-tooltip-actions">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-xs text-neutral-500 hover:text-neutral-900"
          >
            Skip
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="rounded-full text-xs"
            >
              <ArrowLeft size={13} aria-hidden="true" />
              Back
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
                }
              }}
              className="rounded-full bg-[#D91E2A] text-xs font-bold text-white hover:bg-[#b91822]"
            >
              {isLast ? "Finish" : "Next"}
              {!isLast ? <ArrowRight size={13} aria-hidden="true" /> : null}
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}
