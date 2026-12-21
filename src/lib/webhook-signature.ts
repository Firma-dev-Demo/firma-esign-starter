import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_AGE_SECONDS = 300; // reject deliveries signed more than 5 minutes ago (replay protection)

// Checks one header of the form "t=1707500000,v1=<hex>".
// Firma.dev signs `${t}.${rawBody}` with HMAC-SHA256, using the 64-character secret as is.
export function verifyFirmaSignature(rawBody: string, header: string | null, secret: string, now = Date.now()): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=", 2) as [string, string]));
  const t = parts.t;
  const v1 = parts.v1;
  if (!t || !v1) return false;
  const age = Math.floor(now / 1000) - Number(t);
  // Reject old and future-dated signatures (and a t that is not a number).
  if (!Number.isFinite(age) || Math.abs(age) > MAX_AGE_SECONDS) return false;

  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const a = Buffer.from(v1);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// After a secret rotation, Firma.dev also sends X-Firma-Signature-Old for 7 days.
export function verifyFirmaRequest(rawBody: string, headers: Headers, secret: string): boolean {
  return (
    verifyFirmaSignature(rawBody, headers.get("x-firma-signature"), secret) ||
    verifyFirmaSignature(rawBody, headers.get("x-firma-signature-old"), secret)
  );
}
