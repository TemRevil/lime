import { describe, expect, it } from "vitest";
import { createSessionToken, passwordMatches, verifySessionToken } from "./session";

const SECRET = "a-long-random-password";

describe("session token", () => {
  it("round-trips a fresh token", () => {
    expect(verifySessionToken(createSessionToken(SECRET, 1000), SECRET, 2000)).toBe(true);
  });
  it("rejects tampered, wrong-secret, expired and malformed tokens", () => {
    const token = createSessionToken(SECRET, 1000);
    const [expiry, sig] = token.split(".");
    expect(verifySessionToken(`${expiry}.${sig}x`, SECRET, 2000)).toBe(false);
    expect(verifySessionToken(token, "other-secret", 2000)).toBe(false);
    expect(verifySessionToken(token, SECRET, Number(expiry) + 1)).toBe(false);
    expect(verifySessionToken("garbage", SECRET, 2000)).toBe(false);
    expect(verifySessionToken(undefined, SECRET, 2000)).toBe(false);
    expect(verifySessionToken(token, "", 2000)).toBe(false);
  });
});

describe("passwordMatches", () => {
  it("accepts only the exact password", () => {
    expect(passwordMatches(SECRET, SECRET)).toBe(true);
    expect(passwordMatches("nope", SECRET)).toBe(false);
    expect(passwordMatches("", SECRET)).toBe(false);
    expect(passwordMatches(SECRET, "")).toBe(false);
  });
});
