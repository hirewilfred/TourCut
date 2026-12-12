import { randomInt } from "node:crypto";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function randomSlugToken(length = 6): string {
  let token = "";
  for (let index = 0; index < length; index += 1) {
    token += ALPHABET[randomInt(ALPHABET.length)];
  }
  return token;
}

export function slugifyTitle(title: string | null | undefined): string | null {
  if (!title) return null;
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return slug.length > 0 ? slug : null;
}

export function createPreviewSlug(title: string | null): string {
  return slugifyTitle(title) ?? `stay${randomSlugToken()}`;
}

export function retryPreviewSlug(title: string | null): string {
  const token = randomSlugToken();
  const base = slugifyTitle(title);
  if (!base) return `stay${token}`;
  return `${base}-${token}`;
}
