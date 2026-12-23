import { describe, expect, it } from "vitest";
import { emptyTagInput, normalizeTagInput, tagInputSchema, tagToInput, type Tag } from "./schema";

const row: Tag = {
  id: "t1",
  name: "Next.js",
  color: "#c7d8f5",
  sort_order: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("tags schema", () => {
  it("accepts a name and a six-digit hex color", () => {
    const result = tagInputSchema.safeParse({ name: "React", color: "#61dafb" });
    expect(result.success).toBe(true);
  });

  it("rejects an empty name", () => {
    const result = tagInputSchema.safeParse({ ...emptyTagInput, name: "   " });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe("Give the tag a name");
  });

  it("rejects anything that is not six-digit hex", () => {
    for (const color of ["", "red", "#123", "#12345g", "61dafb"]) {
      expect(tagInputSchema.safeParse({ name: "React", color }).success).toBe(false);
    }
  });

  it("trims the name and settles the color on lowercase hex before saving", () => {
    expect(normalizeTagInput({ name: "  Next.js ", color: "#C7D8F5" })).toEqual({
      name: "Next.js",
      color: "#c7d8f5",
    });
  });

  it("maps a row back to the form's input", () => {
    expect(tagToInput(row)).toEqual({ name: "Next.js", color: "#c7d8f5" });
  });
});
