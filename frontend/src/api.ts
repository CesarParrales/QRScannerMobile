const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

export type SecurityVerdict = "safe" | "warning" | "danger";

export interface SecurityCheckResponse {
  url: string;
  domain: string;
  verdict: SecurityVerdict;
  reasons: string[];
}

export async function checkUrlSecurity(
  url: string
): Promise<SecurityCheckResponse | null> {
  try {
    const r = await fetch(`${BASE}/api/security/check-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

export interface ReportPayload {
  url: string;
  reason?: string;
}

export async function reportUrl(payload: ReportPayload): Promise<boolean> {
  try {
    const r = await fetch(`${BASE}/api/security/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return r.ok;
  } catch {
    return false;
  }
}
