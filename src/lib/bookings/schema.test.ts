import { describe, expect, it } from "vitest";
import { normalizeBookingRequest } from "./schema";

const now = new Date("2026-12-23T08:00:00Z");

const good = {
  slot: "2026-12-23T09:00:00.000Z",
  name: "  Mohand ",
  email: "m@example.com",
  note: " Hi ",
  website: "",
};

describe("normalizeBookingRequest", () => {
  it("trims and derives the end from the slot", () => {
    expect(normalizeBookingRequest(good, 30, now)).toEqual({
      ok: true,
      value: {
        starts_at: "2026-12-23T09:00:00.000Z",
        ends_at: "2026-12-23T09:30:00.000Z",
        name: "Mohand",
        email: "m@example.com",
        note: "Hi",
      },
    });
  });

  it("rejects a filled honeypot", () => {
    expect(normalizeBookingRequest({ ...good, website: "spam" }, 30, now)).toMatchObject({ ok: false });
  });

  it("names the field that is wrong", () => {
    expect(normalizeBookingRequest({ ...good, email: "not-an-email" }, 30, now)).toMatchObject({
      ok: false,
      issues: { email: expect.any(String) },
    });
    expect(normalizeBookingRequest({ ...good, name: "  " }, 30, now)).toMatchObject({
      ok: false,
      issues: { name: expect.any(String) },
    });
  });

  it("rejects a slot in the past or not a date", () => {
    expect(normalizeBookingRequest({ ...good, slot: "2026-12-23T07:00:00.000Z" }, 30, now)).toMatchObject({
      ok: false,
    });
    expect(normalizeBookingRequest({ ...good, slot: "tomorrow" }, 30, now)).toMatchObject({ ok: false });
  });

  it("caps the note", () => {
    const result = normalizeBookingRequest({ ...good, note: "x".repeat(3000) }, 30, now);
    expect(result.ok && result.value.note.length).toBe(2000);
  });
});
