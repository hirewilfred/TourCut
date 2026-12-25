import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  paidOrderPayload,
  pivotWebhookHeaders,
  postPaidOrder,
  shouldFulfilWithPivot,
} from "./pivot.ts";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) delete process.env[key];
  }
  Object.assign(process.env, ORIGINAL_ENV);
});

test("paid order payload includes the fields Pivot needs", () => {
  const payload = paidOrderPayload({
    id: "job-1",
    tier: "full",
    listing_url: "https://www.airbnb.com/rooms/1",
    host_email: "host@example.com",
    photo_paths: ["a.jpg", "b.jpg", "c.jpg"],
    status: "queued",
  });
  assert.deepEqual(payload, {
    event: "paid_order",
    job_id: "job-1",
    tier: "full",
    listing_url: "https://www.airbnb.com/rooms/1",
    owner_email: "host@example.com",
    photo_count: 3,
    status: "queued",
  });
});

test("webhook headers send JSON and a Bearer secret when configured", () => {
  assert.deepEqual(pivotWebhookHeaders("pivot-secret"), {
    Authorization: "Bearer pivot-secret",
    "Content-Type": "application/json",
    Accept: "application/json",
  });
});

test("webhook headers omit Authorization when the secret is unset", () => {
  assert.deepEqual(pivotWebhookHeaders(""), {
    "Content-Type": "application/json",
    Accept: "application/json",
  });
});

test("paid jobs go to Pivot when PIVOT_WEBHOOK_URL is set", () => {
  process.env.PIVOT_WEBHOOK_URL = "https://pivot.example/webhook";
  assert.equal(shouldFulfilWithPivot(), true);
  delete process.env.PIVOT_WEBHOOK_URL;
  assert.equal(shouldFulfilWithPivot(), false);
});

test("postPaidOrder posts the payload with the Bearer secret", async () => {
  process.env.PIVOT_WEBHOOK_URL = "https://pivot.example/hooks/tourcut";
  process.env.PIVOT_WEBHOOK_SECRET = "pivot-secret";
  const calls: { url: string; init: RequestInit }[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response("{}", { status: 200 });
  }) as typeof fetch;

  try {
    const ok = await postPaidOrder({
      event: "paid_order",
      job_id: "job-1",
      tier: "full",
      listing_url: "https://www.airbnb.com/rooms/1",
      owner_email: "host@example.com",
      photo_count: 3,
      status: "queued",
    });
    assert.equal(ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, "https://pivot.example/hooks/tourcut");
    const headers = new Headers(calls[0]?.init.headers);
    assert.equal(headers.get("Authorization"), "Bearer pivot-secret");
    assert.equal(headers.get("Content-Type"), "application/json");
    assert.equal(
      calls[0]?.init.body,
      JSON.stringify({
        event: "paid_order",
        job_id: "job-1",
        tier: "full",
        listing_url: "https://www.airbnb.com/rooms/1",
        owner_email: "host@example.com",
        photo_count: 3,
        status: "queued",
      }),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("postPaidOrder logs and returns false on a transient webhook error", async () => {
  process.env.PIVOT_WEBHOOK_URL = "https://pivot.example/hooks/tourcut";
  process.env.PIVOT_WEBHOOK_SECRET = "pivot-secret";
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error("network down");
  }) as typeof fetch;
  try {
    const ok = await postPaidOrder({
      event: "paid_order",
      job_id: "job-1",
      tier: "photos",
      listing_url: "https://www.airbnb.com/rooms/1",
      owner_email: "host@example.com",
      photo_count: 4,
      status: "queued",
    });
    assert.equal(ok, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
