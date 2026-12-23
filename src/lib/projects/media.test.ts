import { describe, expect, it } from "vitest";
import { isImageFile, libraryImages, planImageUpload, uploadFailureMessage } from "./media";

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

describe("planImageUpload", () => {
  it("keeps only the images that fit in the list", () => {
    const files = [file("a.png", "image/png"), file("b.png", "image/png"), file("c.png", "image/png")];
    const plan = planImageUpload(files, 10, 12);
    expect(plan.accepted.map((f) => f.name)).toEqual(["a.png", "b.png"]);
    expect(plan.overflow).toBe(1);
    expect(plan.rejected).toEqual([]);
  });

  it("sets aside non-images and reports the overflow", () => {
    const files = [file("a.png", "image/png"), file("notes.txt", "text/plain"), file("b.jpg", "image/jpeg")];
    const plan = planImageUpload(files, 12, 12);
    expect(plan.accepted).toEqual([]);
    expect(plan.overflow).toBe(2);
    expect(plan.rejected.map((f) => f.name)).toEqual(["notes.txt"]);
  });
});

describe("uploadFailureMessage", () => {
  it("turns an RLS rejection into an actionable setup hint", () => {
    const message = uploadFailureMessage("new row violates row-level security policy");
    expect(message).toMatch(/SUPABASE_SECRET_KEY/);
    expect(message).toMatch(/secret \(service role\) key/i);
  });

  it("explains oversized images and passes other errors through", () => {
    expect(uploadFailureMessage("Image is still too large after compression")).toMatch(/smaller file/i);
    expect(uploadFailureMessage("Network down")).toBe("Network down");
    expect(uploadFailureMessage("  ")).toBe("Upload failed. Try again.");
  });
});

describe("libraryImages", () => {
  const entry = (name: string, id: string | null = "file-id") => ({ name, id });
  const url = (name: string) => `https://cdn.example/${name}`;

  it("keeps real image files and gives each its public URL", () => {
    expect(libraryImages([entry("a.webp"), entry("b.png")], url)).toEqual([
      { name: "a.webp", url: "https://cdn.example/a.webp" },
      { name: "b.png", url: "https://cdn.example/b.png" },
    ]);
  });

  it("drops folder placeholders, storage bookkeeping and non-images", () => {
    const files = [entry("gallery", null), entry(".emptyFolderPlaceholder"), entry("notes.pdf"), entry("c.jpg")];
    expect(libraryImages(files, url).map((image) => image.name)).toEqual(["c.jpg"]);
  });

  it("keeps one entry per name", () => {
    expect(libraryImages([entry("a.webp"), entry("a.webp")], url)).toHaveLength(1);
  });
});
