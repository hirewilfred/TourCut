import { connection } from "next/server";
import { validateApprove } from "@/lib/approve";
import { isPasscodeRequired, isStudioUnlocked } from "@/lib/auth";
import { checkoutOrigin, json } from "@/lib/http";
import { approveAndPitch } from "@/lib/jobs";

const JOB_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function lockResponse(): Promise<Response | null> {
  if (!isPasscodeRequired()) return null;
  if (await isStudioUnlocked()) return null;
  return json({ error: "Enter the studio passcode to continue." }, 401);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();
  const locked = await lockResponse();
  if (locked) return locked;

  const { id } = await params;
  if (!JOB_ID.test(id)) {
    return json({ error: "That film is not in the queue." }, 404);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send the approval as JSON." }, 400);
  }

  const approval = validateApprove(body);
  if (!approval.ok) return json({ error: approval.error }, 400);

  const result = await approveAndPitch(id, approval.value, checkoutOrigin(request));
  if (!result.ok) return json({ error: result.message }, result.status);

  return json({
    job: result.job,
    previewUrl: result.previewUrl,
    webhookDispatched: result.webhookDispatched,
    ...(result.notice ? { notice: result.notice } : {}),
  });
}
