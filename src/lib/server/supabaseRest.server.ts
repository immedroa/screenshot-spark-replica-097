export interface AuditDbRow {
  id: string;
  created_at: string;
  wallet_address: string | null;
  target_url: string;
  program_title: string | null;
  scraped_markdown: string | null;
  preview_summary: Record<string, unknown> | null;
  payment_tx_signature: string | null;
  payment_provider: string | null;
  amount_usdc: number;
  audit_report: Record<string, unknown> | null;
  report_sha256: string | null;
  memo_tx_signature: string | null;
  status: string;
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = (
    process.env["SUPABASE_URL"] ||
    process.env["VITE_SUPABASE_URL"] ||
    process.env["NEXT_PUBLIC_SUPABASE_URL"] ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  const key = (
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
    process.env["SUPABASE_PUBLISHABLE_KEY"] ||
    ""
  ).trim();

  if (!url || !key) return null;
  return { url, key };
}

function buildHeaders(key: string, extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    apikey: key,
    "Content-Type": "application/json",
    ...extra,
  };

  if (!key.startsWith("sb_secret_") && !key.startsWith("sb_publishable_")) {
    headers["Authorization"] = `Bearer ${key}`;
  }

  return headers;
}

export async function insertAuditPreview(
  row: Record<string, unknown>,
): Promise<{ id?: string; error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" };
  }

  const res = await fetch(`${cfg.url}/rest/v1/audits?select=id`, {
    method: "POST",
    headers: buildHeaders(cfg.key, { Prefer: "return=representation" }),
    body: JSON.stringify(row),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return { error: `Supabase POST ${res.status}: ${errText}` };
  }

  const data = (await res.json()) as Array<{ id?: string }>;
  const insertedId = data[0]?.id;
  return insertedId ? { id: insertedId } : {};
}

export async function getAuditById(
  auditId: string,
): Promise<{ data: AuditDbRow | null; error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { data: null, error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" };
  }

  const res = await fetch(
    `${cfg.url}/rest/v1/audits?id=eq.${encodeURIComponent(auditId)}&select=*&limit=1`,
    {
      method: "GET",
      headers: buildHeaders(cfg.key),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return { data: null, error: `Supabase GET ${res.status}: ${errText}` };
  }

  const rows = (await res.json()) as AuditDbRow[];
  return { data: rows[0] ?? null };
}

export async function updateAuditVerified(
  auditId: string,
  patch: Record<string, unknown>,
): Promise<{ error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" };
  }

  const res = await fetch(
    `${cfg.url}/rest/v1/audits?id=eq.${encodeURIComponent(auditId)}`,
    {
      method: "PATCH",
      headers: buildHeaders(cfg.key),
      body: JSON.stringify(patch),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return { error: `Supabase PATCH ${res.status}: ${errText}` };
  }

  return {};
}

export async function listVerifiedAudits(
  limit = 10,
): Promise<{ data: AuditDbRow[]; error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { data: [], error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" };
  }

  const res = await fetch(
    `${cfg.url}/rest/v1/audits?status=eq.verified&order=created_at.desc&limit=${limit}&select=*`,
    {
      method: "GET",
      headers: buildHeaders(cfg.key),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return { data: [], error: `Supabase GET ${res.status}: ${errText}` };
  }

  const rows = (await res.json()) as AuditDbRow[];
  return { data: Array.isArray(rows) ? rows : [] };
}
