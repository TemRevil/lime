import { describe, expect, it } from "vitest";
import { isOwnerEmail, normalizeEmail } from "./owner";

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  Owner@Example.COM ")).toBe("owner@example.com");
    expect(normalizeEmail(null)).toBe("");
    expect(normalizeEmail(undefined)).toBe("");
  });
});

describe("isOwnerEmail", () => {
  it("accepts only the configured owner, case- and space-insensitively", () => {
    expect(isOwnerEmail("owner@example.com", "owner@example.com")).toBe(true);
    expect(isOwnerEmail(" Owner@Example.com ", "owner@example.com")).toBe(true);
    expect(isOwnerEmail("someone@example.com", "owner@example.com")).toBe(false);
    expect(isOwnerEmail("owner@example.com.evil.com", "owner@example.com")).toBe(false);
  });
  it("matches nobody when no owner is configured", () => {
    expect(isOwnerEmail("owner@example.com", "")).toBe(false);
    expect(isOwnerEmail("owner@example.com", undefined)).toBe(false);
    expect(isOwnerEmail(null, undefined)).toBe(false);
  });
});
