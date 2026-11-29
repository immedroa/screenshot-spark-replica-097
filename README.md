# VeriGrant x402 — Autonomous Grant & Procurement Compliance Auditor

**VeriGrant x402** turns any public grant call, RFP, or tender URL into a tamper-evident compliance audit powered by **Firecrawl**, **Gemini AI**, **HTTP 402 (`x402`) micropayments on Solana Devnet**, **Pollar**, and **Supabase PostgreSQL**.

Built for 5 hackathon tracks:
1. **Best App Overall on Solana** — End-to-end Phantom & Privy (embedded Solana Devnet wallet) UX with real SPL USDC transfers and on-chain Memo proofs.
2. **Best Agentic App on Solana (x402)** — True `HTTP 402 Payment Required` paywall gate (`POST /api/analyze`), on-chain Devnet USDC verification, and autonomous compliance & risk scoring.
3. **Firecrawl Track** — Real-time extraction of public grant/tender pages to clean Markdown (`POST /api/scrape`) with graceful fallback.
4. **Pollar Track** — USDC payment checkout / settlement verification (`x402_direct` and `pollar` providers, plus a 1-click Pollar Test Mode for judges).
5. **Supabase Track** — PostgreSQL persistence (`public.audits` with Row Level Security) and real-time public audit history (`GET /api/audits`).

---

## Architecture

1. **Free Scrape Preview (`POST /api/scrape`):**
   - Scrapes the target URL to Markdown via Firecrawl.
   - Extracts `program_title`, `scope`, `entity`, `max_budget`, `deadline`, and 3 eligibility checks via Gemini.
   - Stores the preview row in Supabase `public.audits` (`status = 'preview'`).
2. **HTTP 402 Gate & On-Chain Proof (`POST /api/analyze`):**
   - Calling `/api/analyze` without `paymentTxSignature` returns **HTTP `402 Payment Required`** with Solana Devnet recipient, Devnet USDC mint (`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`), and `0.10 USDC` fee.
   - After the user settles `0.10 USDC` via **Phantom / Privy** (SPL Token transfer) or **Pollar**, `/api/analyze` verifies the transaction on Solana Devnet (or Pollar receipt), runs the autonomous compliance agent (`score`, `fit_label`, `red_flags`, `missing_docs`, `recommendations`), computes the report's **SHA-256** hash, and anchors `VeriGrant-x402:<auditId>:<report_sha256>` on-chain via the **Solana Memo Program** (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`).
   - Updates Supabase `public.audits` to `status = 'verified'` and returns Solana Explorer Devnet links.
3. **Public Audit Ledger (`GET /api/audits`):**
   - Streams the latest 10 verified audits from Supabase into the **Recent verifications** ledger.

---

## Local Development

```sh
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Fill in NEXT_PUBLIC_TREASURY_WALLET, FIRECRAWL_API_KEY, GEMINI_API_KEY,
# NEXT_PUBLIC_PRIVY_APP_ID, POLLAR_API_KEY, and SUPABASE_SERVICE_ROLE_KEY

# 3. Apply database schema
# Run supabase/schema.sql in your Supabase SQL Editor

# 4. Start local dev server
npm run dev
```

### Verification Commands

```sh
npx tsc --noEmit
npm test
npm run build
```

---

## Lovable Workspace

Connected to [Lovable](https://lovable.dev/projects/286afd52-1c36-4655-8560-9da1269c8419).
