import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSessionToken, verifyOwnerCredentials, verifySessionToken } from "./token";

const ORIGINAL_ENV = { ...process.env };

describe("env.local owner auth", () => {
  beforeEach(() => {
    process.env.LOCAL_OWNER_EMAIL = "owner@example.com";
    process.env.LOCAL_OWNER_PASSWORD = "correct-horse-battery-staple";
    process.env.SUPABASE_SECRET_KEY = "test-secret";
    delete process.env.DASHBOARD_SESSION_SECRET;
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("reports unconfigured when LOCAL_OWNER_EMAIL or LOCAL_OWNER_PASSWORD is missing", () => {
    delete process.env.LOCAL_OWNER_EMAIL;
    expect(verifyOwnerCredentials("owner@example.com", "correct-horse-battery-staple")).toEqual({
      ok: false,
      reason: "unconfigured",
    });
    expect(createSessionToken()).toBeNull();
  });

  it("verifies email case-insensitively with whitespace trimmed, and checks exact password", () => {
    expect(verifyOwnerCredentials("  OWNER@example.com ", "correct-horse-battery-staple")).toEqual({
      ok: true,
      email: "owner@example.com",
    });
    expect(verifyOwnerCredentials("other@example.com", "correct-horse-battery-staple")).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(verifyOwnerCredentials("owner@example.com", "wrong-password")).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("signs and verifies a session token until it expires", () => {
    const now = 1_700_000_000_000;
    const token = createSessionToken(now);
    expect(token).toBeTruthy();
    expect(verifySessionToken(token!, now + 60_000)).toEqual({ email: "owner@example.com" });
    expect(verifySessionToken(token!, now + 8 * 24 * 60 * 60 * 1000)).toBeNull();
  });

  it("rejects tampered tokens and invalidates sessions when credentials change", () => {
    const now = 1_700_000_000_000;
    const token = createSessionToken(now)!;
    const [payload, sig] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ email: "owner@example.com", exp: Math.floor(now / 1000) + 999_999 }),
    ).toString("base64url");

    expect(verifySessionToken(undefined, now)).toBeNull();
    expect(verifySessionToken("malformed", now)).toBeNull();
    expect(verifySessionToken(`${tamperedPayload}.${sig}`, now)).toBeNull();
    expect(verifySessionToken(`${payload}.wrong-signature`, now)).toBeNull();

    process.env.LOCAL_OWNER_PASSWORD = "rotated-password";
    expect(verifySessionToken(token, now)).toBeNull();
  });
});
