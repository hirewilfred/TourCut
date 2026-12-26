import { connection } from "next/server";
import { json } from "@/lib/http";

/**
 * Free customer preview renders are closed. Existing /preview/[slug] pages still
 * serve already-rendered films. Unauthenticated visitors cannot trigger a render.
 */
export async function POST() {
  await connection();
  return json(
    {
      error: "Free preview films are no longer offered. Order a 1080p film from your account.",
    },
    410,
  );
}

export async function GET() {
  await connection();
  return json(
    {
      error: "Free preview films are no longer offered. Order a 1080p film from your account.",
    },
    410,
  );
}
