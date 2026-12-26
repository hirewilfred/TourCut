import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { canonicalAppUrl, checkoutOrigin, requestOrigin } from "./http.ts";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) delete process.env[key];
  }
  Object.assign(process.env, ORIGINAL_ENV);
});

function requestFor(url: string, headers: Record<string, string> = {}): Request {
  return new Request(url, { headers });
}

test("canonicalAppUrl prefers NEXT_PUBLIC_APP_URL and falls back to www.tourcut.app", () => {
  delete process.env.NEXT_PUBLIC_APP_URL;
  assert.equal(canonicalAppUrl(), "https://www.tourcut.app");

  process.env.NEXT_PUBLIC_APP_URL = "https://www.tourcut.app/";
  assert.equal(canonicalAppUrl(), "https://www.tourcut.app");
});

test("checkoutOrigin uses the configured app URL when set", () => {
  process.env.NEXT_PUBLIC_APP_URL = "https://www.tourcut.app";
  const request = requestFor("https://tourcut-hazel.vercel.app/api/host/order", {
    host: "tourcut-hazel.vercel.app",
    "x-forwarded-proto": "https",
  });
  assert.equal(checkoutOrigin(request), "https://www.tourcut.app");
});

test("checkoutOrigin maps the legacy Vercel host and apex domain to www.tourcut.app", () => {
  delete process.env.NEXT_PUBLIC_APP_URL;
  assert.equal(
    checkoutOrigin(
      requestFor("https://tourcut-hazel.vercel.app/api/host/order", {
        host: "tourcut-hazel.vercel.app",
        "x-forwarded-proto": "https",
      }),
    ),
    "https://www.tourcut.app",
  );
  assert.equal(
    checkoutOrigin(
      requestFor("https://tourcut.app/api/host/order", {
        host: "tourcut.app",
        "x-forwarded-proto": "https",
      }),
    ),
    "https://www.tourcut.app",
  );
});

test("checkoutOrigin keeps localhost and preview hosts, and falls back when origin is missing", () => {
  delete process.env.NEXT_PUBLIC_APP_URL;
  assert.equal(
    checkoutOrigin(
      requestFor("http://localhost:3000/api/host/order", {
        host: "localhost:3000",
      }),
    ),
    "http://localhost:3000",
  );
  assert.equal(
    checkoutOrigin(
      requestFor("https://tourcut-git-launch-hirewilfreds-projects.vercel.app/api/host/order", {
        host: "tourcut-git-launch-hirewilfreds-projects.vercel.app",
        "x-forwarded-proto": "https",
      }),
    ),
    "https://tourcut-git-launch-hirewilfreds-projects.vercel.app",
  );
  assert.equal(requestOrigin(requestFor("https://www.tourcut.app/account")), "https://www.tourcut.app");
});
