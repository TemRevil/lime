import { describe, expect, it } from "vitest";
import { normalizeTagInput, tagInputSchema } from "./schema";

describe("tags schema", () => {
  it("accepts a name and a six-digit hex color", () => {
    const result = tagInputSchema.safeParse({ name: "React", color: "#61dafb" });
    expect(result.success).toBe(true);
  });

  it("rejects an empty name", () => {
    const result = tagInputSchema.safeParse({ name: "   ", color: "#cdff41" });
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
});
