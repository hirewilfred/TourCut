import {
  DEFAULT_OFFER_PRICE,
  MAX_HOST_EMAIL,
  MAX_HOST_NAME,
  MAX_OFFER_PRICE,
  MAX_PITCH_NOTES,
} from "@/lib/constants";

const EMAIL_PATTERN =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export type ApproveFields = {
  host_name: string | null | undefined;
  host_email: string | null | undefined;
  offer_price: string | undefined;
  pitch_notes: string | null | undefined;
};

export type ApproveValidation =
  | { ok: true; value: ApproveFields }
  | { ok: false; error: string };

export function isHostEmail(value: string): boolean {
  if (value.length > MAX_HOST_EMAIL) return false;
  if (value.startsWith(".") || value.endsWith(".") || value.includes("..")) {
    return false;
  }
  const at = value.indexOf("@");
  if (at <= 0 || at !== value.lastIndexOf("@")) return false;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (local.length > 64 || domain.length > 253) return false;
  return EMAIL_PATTERN.test(value);
}

function hasOwn(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function optionalText(
  record: Record<string, unknown>,
  key: string,
  label: string,
  max: number,
): { ok: true; value: string | null | undefined } | { ok: false; error: string } {
  if (!hasOwn(record, key)) return { ok: true, value: undefined };
  const value = record[key];
  if (value === null) return { ok: true, value: null };
  if (typeof value !== "string") {
    return { ok: false, error: `${label} must be text.` };
  }
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.length > max) {
    return { ok: false, error: `${label} must be ${max} characters or fewer.` };
  }
  return { ok: true, value: trimmed };
}

export function validateApprove(body: unknown): ApproveValidation {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Send the approval as JSON." };
  }

  const record = body as Record<string, unknown>;
  const hostName = optionalText(record, "host_name", "Host name", MAX_HOST_NAME);
  if (!hostName.ok) return hostName;
  const hostEmail = optionalText(
    record,
    "host_email",
    "Host email",
    MAX_HOST_EMAIL,
  );
  if (!hostEmail.ok) return hostEmail;
  if (hostEmail.value && !isHostEmail(hostEmail.value)) {
    return {
      ok: false,
      error: "Enter a valid host email, or leave it blank.",
    };
  }
  const pitchNotes = optionalText(
    record,
    "pitch_notes",
    "Pitch notes",
    MAX_PITCH_NOTES,
  );
  if (!pitchNotes.ok) return pitchNotes;

  let offerPrice: string | undefined;
  if (hasOwn(record, "offer_price")) {
    const value = record.offer_price;
    if (value !== null && typeof value !== "string") {
      return { ok: false, error: "Offer price must be text." };
    }
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed.length > MAX_OFFER_PRICE) {
      return {
        ok: false,
        error: `Offer price must be ${MAX_OFFER_PRICE} characters or fewer.`,
      };
    }
    offerPrice = trimmed || undefined;
  }

  return {
    ok: true,
    value: {
      host_name: hostName.value,
      host_email: hostEmail.value,
      offer_price: offerPrice,
      pitch_notes: pitchNotes.value,
    },
  };
}

export function resolveOfferPrice(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  return trimmed || DEFAULT_OFFER_PRICE;
}
