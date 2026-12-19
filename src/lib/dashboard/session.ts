import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Owner session token: `<expiry>.<hmac(secret, expiry)>` in an httpOnly cookie.
 * The signing secret is DASHBOARD_PASSWORD itself, so rotating the password
 * invalidates every outstanding session. Verification is local HMAC only —
 * no network call, which is what makes sign-in instant.
 */
export const SESSION_COOKIE = "lime_dashboard_session";
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function sign(expiry: number, secret: string): string {
  return createHmac("sha256", secret).update(String(expiry)).digest("base64url");
}

export function createSessionToken(secret: string, now = Date.now()): string {
  const expiry = now + SESSION_MAX_AGE_MS;
  return `${expiry}.${sign(expiry, secret)}`;
}

export function verifySessionToken(token: string | undefined, secret: string, now = Date.now()): boolean {
  if (!token || !secret) return false;
  const [expiryRaw, signature, ...rest] = token.split(".");
  if (rest.length > 0 || !expiryRaw || !signature) return false;
  const expiry = Number(expiryRaw);
  if (!Number.isFinite(expiry) || expiry <= now) return false;
  const expected = sign(expiry, secret);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Constant-time password check (hash both sides so length cannot leak through timing). */
export function passwordMatches(candidate: string, expected: string): boolean {
  if (!candidate || !expected) return false;
  const a = createHmac("sha256", "lime-dashboard").update(candidate).digest();
  const b = createHmac("sha256", "lime-dashboard").update(expected).digest();
  return timingSafeEqual(a, b);
}
