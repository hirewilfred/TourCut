export type PaidOrderJob = {
  id: string;
  tier: string;
  listing_url: string;
  host_email: string | null;
  photo_paths: string[];
  status: string;
};

export type PaidOrderPayload = {
  event: "paid_order";
  job_id: string;
  tier: string;
  listing_url: string;
  owner_email: string | null;
  photo_count: number;
  status: string;
};

export function shouldFulfilWithPivot(): boolean {
  return pivotWebhookUrl() !== null;
}

export function paidOrderPayload(job: PaidOrderJob): PaidOrderPayload {
  return {
    event: "paid_order",
    job_id: job.id,
    tier: job.tier,
    listing_url: job.listing_url,
    owner_email: job.host_email,
    photo_count: job.photo_paths.length,
    status: job.status,
  };
}

/** Grok Bot / Pivot webhook: JSON body, Bearer secret when configured. */
export function pivotWebhookHeaders(secret: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (secret) headers.Authorization = `Bearer ${secret}`;
  return headers;
}

function pivotWebhookUrl(): string | null {
  const url = process.env.PIVOT_WEBHOOK_URL?.trim() ?? "";
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return url;
  } catch {
    return null;
  }
}

/**
 * POSTs a paid_order event to Pivot. Transient failures return false so the
 * caller can leave the job queued and retry later.
 */
export async function postPaidOrder(payload: PaidOrderPayload): Promise<boolean> {
  const url = pivotWebhookUrl();
  if (!url) {
    console.error("Pivot paid-order webhook skipped: PIVOT_WEBHOOK_URL is missing or invalid");
    return false;
  }
  const secret = process.env.PIVOT_WEBHOOK_SECRET?.trim() ?? "";
  try {
    const response = await fetch(url, {
      method: "POST",
      redirect: "error",
      headers: pivotWebhookHeaders(secret),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error("Pivot paid-order webhook rejected", response.status, payload.job_id);
      return false;
    }
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.error("Pivot paid-order webhook request failed", payload.job_id, message);
    return false;
  }
}
