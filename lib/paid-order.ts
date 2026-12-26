import { paidOrderPayload, postPaidOrder, shouldFulfilWithPivot } from "@/lib/pivot";
import { triggerRender } from "@/lib/render";
import { createAdminSupabase } from "@/lib/supabase";

type PaidJobRow = {
  id: string;
  tier: string;
  listing_url: string;
  host_email: string | null;
  photo_paths: string[] | null;
  status: string;
  fulfilment_channel: string | null;
  pivot_notified_at: string | null;
};

/**
 * Starts fulfilment for a paid job. When PIVOT_WEBHOOK_URL is set, Pivot is
 * notified and the GitHub Actions worker is left alone. Webhook errors are
 * logged; the job stays queued so a later Stripe retry can notify Pivot again.
 */
export async function startPaidFulfilment(jobId: string): Promise<void> {
  const admin = createAdminSupabase();
  if (!admin) {
    console.error("paid fulfilment skipped: SUPABASE_SERVICE_ROLE_KEY is not set", jobId);
    return;
  }

  const { data, error } = await admin
    .from("listing_video_jobs")
    .select("id, tier, listing_url, host_email, photo_paths, status, fulfilment_channel, pivot_notified_at")
    .eq("id", jobId)
    .maybeSingle();
  if (error || !data) {
    console.error("paid fulfilment could not read job", jobId, error?.message);
    if (!shouldFulfilWithPivot()) await triggerRender();
    return;
  }

  const job = data as PaidJobRow;
  if (!shouldFulfilWithPivot()) {
    await triggerRender();
    return;
  }

  await admin
    .from("listing_video_jobs")
    .update({ fulfilment_channel: "pivot", updated_at: new Date().toISOString() })
    .eq("id", jobId);

  if (job.pivot_notified_at) return;

  const { data: claimed, error: claimError } = await admin.rpc("claim_pivot_notify", { p_job_id: jobId });
  if (claimError) {
    console.error("claim_pivot_notify failed", jobId, claimError.message);
    return;
  }
  if (!claimed) return;

  const ok = await postPaidOrder(
    paidOrderPayload({
      id: job.id,
      tier: job.tier,
      listing_url: job.listing_url,
      host_email: job.host_email,
      photo_paths: Array.isArray(job.photo_paths) ? job.photo_paths : [],
      status: job.status,
    }),
  );

  if (ok) {
    const { error: markError } = await admin.rpc("mark_pivot_notified", { p_job_id: jobId });
    if (markError) console.error("mark_pivot_notified failed", jobId, markError.message);
    return;
  }

  const { error: releaseError } = await admin.rpc("release_pivot_notify", { p_job_id: jobId });
  if (releaseError) console.error("release_pivot_notify failed", jobId, releaseError.message);
  console.error("paid job remains queued after Pivot webhook failure", jobId);
}
