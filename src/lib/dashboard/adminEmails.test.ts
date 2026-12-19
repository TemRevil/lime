import { describe, expect, it } from "vitest";
import { adminEmails, isAdminEmail } from "./adminEmails";

describe("adminEmails", () => {
  it("defaults to the owner + spare inbox", () => {
    expect(adminEmails("")).toEqual(["mohandamged70m@gmail.com", "mohandamged70m@icloud.com"]);
    expect(isAdminEmail("MohandAmged70M@iCloud.com")).toBe(true);
    expect(isAdminEmail("mohandamged70m@gmail.com ")).toBe(true);
  });
  it("rejects everyone else", () => {
    expect(isAdminEmail("someone@else.com")).toBe(false);
    expect(isAdminEmail(null)).toBe(false);
    expect(isAdminEmail(undefined)).toBe(false);
    expect(isAdminEmail("")).toBe(false);
  });
  it("parses the env override", () => {
    expect(adminEmails("A@x.com, b@y.com,,")).toEqual(["a@x.com", "b@y.com"]);
  });
});
