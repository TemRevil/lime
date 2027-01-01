import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { ownerCredentials, SESSION_TTL_SECONDS } from "./config";

const DIGEST = (value: string) => createHash("sha256").update(value).digest();

function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(DIGEST(a), DIGEST(b));
}

function signingKey(creds: { email: string; password: string }): Buffer {
  const secret = process.env.DASHBOARD_SESSION_SECRET || process.env.SUPABASE_SECRET_KEY || "";
  // Including the credentials in the key invalidates existing sessions whenever `.env.local` changes.
  return DIGEST(["lime-dashboard-session-v1", secret, creds.email.toLowerCase(), creds.password].join("\0"));
}

/** Verifies the email and password from the sign-in form against `.env.local` in constant time. */
export function verifyOwnerCredentials(
  email: string,
  password: string,
): { ok: true; email: string } | { ok: false; reason: "unconfigured" | "invalid" } {
  const expected = ownerCredentials();
  if (!expected) return { ok: false, reason: "unconfigured" };
  const emailMatch = safeEqual(email.trim().toLowerCase(), expected.email.toLowerCase());
  const passwordMatch = safeEqual(password, expected.password);
  return emailMatch && passwordMatch ? { ok: true, email: expected.email } : { ok: false, reason: "invalid" };
}

/** Creates a signed session token for the configured owner, or null when credentials are missing. */
export function createSessionToken(now = Date.now()): string | null {
  const creds = ownerCredentials();
  if (!creds) return null;
  const payload = Buffer.from(
    JSON.stringify({ email: creds.email, exp: Math.floor(now / 1000) + SESSION_TTL_SECONDS }),
    "utf8",
  ).toString("base64url");
  const signature = createHmac("sha256", signingKey(creds)).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

/** Verifies a session cookie token against the current `.env.local` owner credentials and expiry. */
export function verifySessionToken(token: string | undefined, now = Date.now()): { email: string } | null {
  const creds = ownerCredentials();
  if (!creds || !token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0 || dot === token.length - 1 || token.indexOf(".", dot + 1) !== -1) return null;
  const payload = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expectedSig = createHmac("sha256", signingKey(creds)).update(payload).digest("base64url");
  if (!safeEqual(signature, expectedSig)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      email?: unknown;
      exp?: unknown;
    };
    if (typeof decoded.email !== "string" || typeof decoded.exp !== "number" || !Number.isFinite(decoded.exp)) {
      return null;
    }
    if (decoded.exp <= Math.floor(now / 1000)) return null;
    if (!safeEqual(decoded.email.trim().toLowerCase(), creds.email.toLowerCase())) return null;
    return { email: creds.email };
  } catch {
    return null;
  }
}
