import { connection } from "next/server";
import { isHostEmail } from "@/lib/approve";
import { MAX_HOST_NAME, MIN_PASSWORD_LENGTH } from "@/lib/constants";
import { json } from "@/lib/http";
import { createAdminSupabase } from "@/lib/supabase";

/**
 * Creates a host account (email + password). Accounts are created already
 * confirmed, so sign-up does not depend on Supabase's email sender; the browser
 * signs in right after with the same password.
 */
export async function POST(request: Request) {
  await connection();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send the sign-up as JSON." }, 400);
  }
  const record = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  // Honeypot: real visitors never see or fill this field.
  if (typeof record.website === "string" && record.website.trim() !== "") {
    return json({ error: "Something went wrong. Try again in a moment." }, 400);
  }

  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const password = typeof record.password === "string" ? record.password : "";
  const name = typeof record.name === "string" ? record.name.trim().slice(0, MAX_HOST_NAME) : "";

  if (!isHostEmail(email)) {
    return json({ error: "Enter a valid email address." }, 400);
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 72) {
    return json({ error: `Use a password of at least ${MIN_PASSWORD_LENGTH} characters.` }, 400);
  }

  const admin = createAdminSupabase();
  if (!admin) {
    console.error("host sign-up unavailable: SUPABASE_SERVICE_ROLE_KEY is not set");
    return json(
      { error: "Sign-ups are paused for a few minutes. Please try again shortly." },
      503,
    );
  }

  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: name ? { first_name: name } : {},
  });

  if (error) {
    const exists =
      error.code === "email_exists" ||
      error.code === "user_already_exists" ||
      /already (been )?registered|already exists/i.test(error.message);
    if (exists) {
      return json({ error: "There's already an account with that email. Log in instead.", code: "exists" }, 409);
    }
    if (error.code === "weak_password") {
      return json({ error: "Choose a stronger password." }, 400);
    }
    console.error("host sign-up failed", error.code, error.message);
    return json({ error: "We couldn't create your account. Try again in a moment." }, 500);
  }

  return json({ ok: true }, 201);
}
