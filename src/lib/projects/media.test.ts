import { describe, expect, it } from "vitest";
import { isImageFile, planGalleryUpload, uploadFailureMessage } from "./media";

const file = (name: string, type: string) => new File(["x"], name, { type });

describe("isImageFile", () => {
  it("accepts image MIME types", () => {
    expect(isImageFile(file("shot.webp", "image/webp"))).toBe(true);
    expect(isImageFile(file("shot.png", "image/png"))).toBe(true);
  });

  it("falls back to the extension when the type is empty", () => {
    expect(isImageFile(file("shot.JPG", ""))).toBe(true);
    expect(isImageFile(file("notes.pdf", ""))).toBe(false);
  });

  it("rejects non-images even with an image-like name", () => {
    expect(isImageFile(file("not-an-image.png", "application/pdf"))).toBe(false);
  });
});

describe("planGalleryUpload", () => {
  it("keeps only the images that fit in the gallery", () => {
    const files = [file("a.png", "image/png"), file("b.png", "image/png"), file("c.png", "image/png")];
    const plan = planGalleryUpload(files, 10, 12);
    expect(plan.accepted.map((f) => f.name)).toEqual(["a.png", "b.png"]);
    expect(plan.overflow).toBe(1);
    expect(plan.rejected).toEqual([]);
  });

  it("sets aside non-images and reports the overflow", () => {
    const files = [file("a.png", "image/png"), file("notes.txt", "text/plain"), file("b.jpg", "image/jpeg")];
    const plan = planGalleryUpload(files, 12, 12);
    expect(plan.accepted).toEqual([]);
    expect(plan.overflow).toBe(2);
    expect(plan.rejected.map((f) => f.name)).toEqual(["notes.txt"]);
  });
});

describe("uploadFailureMessage", () => {
  it("turns an RLS rejection into an actionable setup hint", () => {
    const message = uploadFailureMessage("new row violates row-level security policy");
    expect(message).toMatch(/latest dashboard migration/i);
    expect(message).toMatch(/DASHBOARD_OWNER_SECRET/);
  });

  it("explains oversized images and passes other errors through", () => {
    expect(uploadFailureMessage("Image is still too large after compression")).toMatch(/smaller file/i);
    expect(uploadFailureMessage("Network down")).toBe("Network down");
    expect(uploadFailureMessage("  ")).toBe("Upload failed. Try again.");
  });
});
