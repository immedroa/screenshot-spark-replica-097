-- VeriGrant x402 — Supabase PostgreSQL Schema
-- Run this in the Supabase SQL Editor (Project: uckyxsvfpemelrrelkaz)

create extension if not exists "pgcrypto";

create table if not exists public.audits (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  wallet_address text,
  target_url text not null,
  program_title text,
  scraped_markdown text,
  preview_summary jsonb,
  payment_tx_signature text unique,
  payment_provider text check (payment_provider in ('x402_direct', 'pollar')),
  amount_usdc numeric not null default 0.10,
  audit_report jsonb,
  report_sha256 text,
  memo_tx_signature text,
  status text not null default 'preview' check (status in ('preview', 'paid', 'verified'))
);

create index if not exists audits_status_created_at_idx
  on public.audits (status, created_at desc);

create index if not exists audits_wallet_address_idx
  on public.audits (wallet_address);

-- Row Level Security
alter table public.audits enable row level security;

-- Public read access ONLY for verified audits (Audit History ledger)
drop policy if exists "Public can read verified audits" on public.audits;
create policy "Public can read verified audits"
  on public.audits
  for select
  to anon, authenticated
  using (status = 'verified');

-- Server-side service_role bypasses RLS for inserts and updates.
-- Explicit policy for authenticated service_role clarity:
drop policy if exists "Service role has full access to audits" on public.audits;
create policy "Service role has full access to audits"
  on public.audits
  for all
  to service_role
  using (true)
  with check (true);
