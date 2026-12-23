import { describe, expect, it } from "vitest";
import type { Booking } from "@/lib/bookings/queries";
import {
  groupClients,
  mcpTokenFromHeaders,
  projectInputFromCreate,
  projectInputFromPatch,
  tokensMatch,
} from "./helpers";
import { emptyProjectInput } from "@/lib/projects/schema";

const booking = (overrides: Partial<Booking>): Booking => ({
  id: "1",
  name: "Mona",
  email: "mona@example.com",
  note: "",
  starts_at: "2026-12-24T10:00:00.000Z",
  ends_at: "2026-12-24T10:30:00.000Z",
  status: "pending",
  created_at: "2026-12-20T00:00:00.000Z",
  ...overrides,
});

describe("mcp token", () => {
  it("reads the bearer token, then the x-mcp-token header", () => {
    expect(mcpTokenFromHeaders(new Headers({ authorization: "Bearer abc" }))).toBe("abc");
    expect(mcpTokenFromHeaders(new Headers({ "x-mcp-token": "xyz" }))).toBe("xyz");
    expect(mcpTokenFromHeaders(new Headers())).toBe("");
  });

  it("matches only the exact token, and never when nothing is configured", () => {
    expect(tokensMatch("s3cret", "s3cret")).toBe(true);
    expect(tokensMatch("s3creu", "s3cret")).toBe(false);
    expect(tokensMatch("s3cret", "s3cret-longer")).toBe(false);
    expect(tokensMatch("anything", undefined)).toBe(false);
    expect(tokensMatch("", "s3cret")).toBe(false);
  });
});

describe("groupClients", () => {
  it("groups by email case-insensitively, newest name wins, next visit skips cancelled", () => {
    const now = new Date("2026-12-23T00:00:00.000Z");
    const clients = groupClients(
      [
        booking({ id: "a", name: "Mona A", email: "MONA@example.com", starts_at: "2026-12-24T09:00:00.000Z", ends_at: "2026-12-24T09:30:00.000Z", status: "cancelled" }),
        booking({ id: "b", name: "Mona Ali", email: "mona@example.com", starts_at: "2026-12-25T09:00:00.000Z", ends_at: "2026-12-25T09:30:00.000Z", status: "confirmed" }),
        booking({ id: "c", name: "Omar", email: "omar@example.com", starts_at: "2026-12-20T09:00:00.000Z", ends_at: "2026-12-20T09:30:00.000Z", status: "pending" }),
      ],
      now,
    );
    expect(clients).toHaveLength(2);
    const mona = clients.find((c) => c.email === "mona@example.com")!;
    expect(mona.name).toBe("Mona Ali");
    expect(mona).toMatchObject({ total: 2, pending: 0, confirmed: 1, cancelled: 1 });
    expect(mona.next_booking?.id).toBe("b");
    expect(clients.find((c) => c.email === "omar@example.com")?.next_booking).toBeNull();
  });
});

describe("project shaping", () => {
  it("create derives the slug from the title and fills dashboard defaults", () => {
    const input = projectInputFromCreate({ title: "My Cool App!", tagline: "Does things", tech: ["TS"] });
    expect(input.slug).toBe("my-cool-app");
    expect(input.category).toBe("web");
    expect(input.published).toBe(false);
    expect(input.gallery).toEqual([]);
  });

  it("create keeps a given slug and ignores undefined patch fields", () => {
    const input = projectInputFromCreate({ title: "My App", slug: "custom", tagline: "Hi", tech: ["TS"] });
    expect(input.slug).toBe("custom");
  });

  it("patch changes only what was sent", () => {
    const next = projectInputFromPatch(emptyProjectInput, { title: undefined, tagline: "New line" });
    expect(next.tagline).toBe("New line");
    expect(next.title).toBe("");
  });
});
