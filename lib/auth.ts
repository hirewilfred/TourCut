import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "tourcut_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function isPasscodeRequired(): boolean {
  return Boolean(process.env.STUDIO_PASSCODE);
}

export function passcodeMatches(input: string): boolean {
  const expected = process.env.STUDIO_PASSCODE;
  if (!expected) return true;
  const left = createHmac("sha256", "tourcut-passcode").update(input).digest();
  const right = createHmac("sha256", "tourcut-passcode")
    .update(expected)
    .digest();
  return timingSafeEqual(left, right);
}

export function sessionToken(): string | null {
  const passcode = process.env.STUDIO_PASSCODE;
  if (!passcode) return null;
  return createHmac("sha256", passcode)
    .update("tourcut-studio-session-v1")
    .digest("hex");
}

export async function isStudioUnlocked(): Promise<boolean> {
  if (!isPasscodeRequired()) return true;
  const expected = sessionToken();
  if (!expected) return true;
  const jar = await cookies();
  const actual = jar.get(SESSION_COOKIE)?.value;
  if (!actual || actual.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

export function sessionCookieOptions(request: Request) {
  const forwarded = request.headers.get("x-forwarded-proto");
  const protocol = (forwarded ?? new URL(request.url).protocol.replace(":", ""))
    .split(",")[0]
    ?.trim();

  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: protocol === "https",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
