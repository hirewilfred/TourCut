import { connection } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  isPasscodeRequired,
  isStudioUnlocked,
  passcodeMatches,
  sessionCookieOptions,
  sessionToken,
} from "@/lib/auth";
import { json } from "@/lib/http";

export async function GET() {
  await connection();
  const required = isPasscodeRequired();
  const unlocked = await isStudioUnlocked();
  return json({ required, unlocked });
}

export async function POST(request: Request) {
  await connection();
  if (!isPasscodeRequired()) {
    return json({ required: false, unlocked: true });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const passcode =
    body &&
    typeof body === "object" &&
    "passcode" in body &&
    typeof body.passcode === "string"
      ? body.passcode
      : "";

  if (!passcodeMatches(passcode)) {
    return json(
      { error: "That passcode does not open the studio." },
      401,
    );
  }

  const token = sessionToken();
  if (!token) {
    return json({ required: false, unlocked: true });
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, sessionCookieOptions(request));
  return json({ required: true, unlocked: true });
}

export async function DELETE() {
  await connection();
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  return json({ required: isPasscodeRequired(), unlocked: !isPasscodeRequired() });
}
