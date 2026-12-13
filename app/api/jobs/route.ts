import { connection } from "next/server";
import { isPasscodeRequired, isStudioUnlocked } from "@/lib/auth";
import { validateCommission } from "@/lib/commission";
import { json } from "@/lib/http";
import { insertQueuedJobs, listJobs } from "@/lib/jobs";
import { triggerRender } from "@/lib/render";

async function lockResponse(): Promise<Response | null> {
  if (!isPasscodeRequired()) return null;
  if (await isStudioUnlocked()) return null;
  return json({ error: "Enter the studio passcode to continue." }, 401);
}

export async function GET() {
  await connection();
  const locked = await lockResponse();
  if (locked) return locked;

  const result = await listJobs();
  if (!result.ok) return json({ error: result.message }, 500);
  return json({ jobs: result.jobs });
}

export async function POST(request: Request) {
  await connection();
  const locked = await lockResponse();
  if (locked) return locked;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send the commission as JSON." }, 400);
  }

  const commission = validateCommission(body);
  if (!commission.ok) {
    return json(
      { error: commission.error, details: commission.details },
      400,
    );
  }

  const inserted = await insertQueuedJobs(commission.value);
  if (!inserted.ok) return json({ error: inserted.message }, 500);

  const { notice } = await triggerRender();
  return json({ jobs: inserted.jobs, notice }, 201);
}
